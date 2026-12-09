/*
 * /api/paywall-capture.js — 完成一次性付款并登记 12 小时有效期
 * POST { orderId } → 调 PayPal capture，成功后写 paywall_order 表。
 * 幂等：同一个 orderId 重复请求不会重复登记。
 */
'use strict';
var supabase = require('../lib/supabase.js');

function cleanEnv(v) { return String(v || '').replace(/\s+/g, ''); }

function httpsJson(hostname, path, method, headers, body) {
  return new Promise(function (resolve, reject) {
    var https = require('https');
    var data = body ? Buffer.from(body) : null;
    var opts = { hostname: hostname, path: path, method: method || 'GET', headers: headers || {} };
    if (data) { opts.headers['Content-Length'] = data.length; }
    var r = https.request(opts, function (res) {
      var chunks = [];
      res.on('data', function (c) { chunks.push(c); });
      res.on('end', function () {
        var text = Buffer.concat(chunks).toString('utf8');
        var json;
        try { json = JSON.parse(text); } catch (e) { json = text; }
        resolve({ status: res.statusCode, body: json });
      });
    });
    r.on('error', reject);
    if (data) { r.write(data); }
    r.end();
  });
}

async function paypalToken() {
  var cid = cleanEnv(process.env.PAYPAL_CLIENT_ID);
  var sec = cleanEnv(process.env.PAYPAL_SECRET);
  if (!cid || !sec) { return null; }
  var auth = Buffer.from(cid + ':' + sec).toString('base64');
  var r = await httpsJson('api-m.paypal.com', '/v1/oauth2/token', 'POST', {
    'Authorization': 'Basic ' + auth,
    'Content-Type': 'application/x-www-form-urlencoded'
  }, 'grant_type=client_credentials');
  if (r.status !== 200 || !r.body.access_token) { return null; }
  return r.body.access_token;
}

async function captureOrder(orderId) {
  var token = await paypalToken();
  if (!token) { return { ok: false, error: 'no token' }; }
  var r = await httpsJson('api-m.paypal.com', '/v2/checkout/orders/' + orderId + '/capture', 'POST', {
    'Authorization': 'Bearer ' + token,
    'Content-Type': 'application/json'
  }, '{}');
  if (r.status === 201 && r.body && r.body.status === 'COMPLETED') {
    return { ok: true };
  }
  return { ok: false, status: r.status, detail: (r.body && r.body.message) || '' };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ ok: false, error: 'Method not allowed' }); }

  var body = req.body || {};
  var orderId = String(body.orderId || '').slice(0, 80);
  if (!/^[A-Z0-9-]{10,80}$/.test(orderId)) { return res.status(400).json({ ok: false, error: 'invalid orderId' }); }

  var db = supabase.getClient();
  if (!db) { return res.status(503).json({ ok: false, error: 'not configured' }); }

  // 幂等：已登记过直接返回成功
  try {
    var { data: existing } = await db.from('paywall_order').select('expires_at').eq('paypal_order_id', orderId).maybeSingle();
    if (existing) { return res.status(200).json({ ok: true, expiresAt: existing.expires_at, alreadyCaptured: true }); }
  } catch (e) {}

  var cap = await captureOrder(orderId);
  if (!cap.ok) {
    return res.status(200).json({ ok: false, error: 'capture failed', detail: cap.detail || '' });
  }

  var expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
  try {
    var ins = await db.from('paywall_order').insert({ paypal_order_id: orderId, amount: 2.99, status: 'paid', expires_at: expiresAt });
    if (ins.error) { return res.status(200).json({ ok: false, error: 'db failed', detail: ins.error.message }); }
  } catch (e) {
    return res.status(200).json({ ok: false, error: 'db failed', detail: String(e && e.message) });
  }

  return res.status(200).json({ ok: true, expiresAt: expiresAt });
};
