/*
 * /api/checkout.js — 一次性付款（$2.99 解锁报告 12 小时）
 * 前端只调这里拿 PayPal 跳转链接。
 * POST {} → { configured, url, orderId } 或 { configured:false, demo:true }
 *
 * 用 PayPal Orders API（intent=CAPTURE），不是 Subscriptions。
 * 用户在 PayPal 完成付款后跳回 return_url，前端再调 /api/paywall-capture 完成扣款 + 登记 12 小时有效期。
 */
'use strict';

var PRICE = '2.99';
var RETURN_URL = 'https://www.getgutmind.com/?checkout=success';
var CANCEL_URL = 'https://www.getgutmind.com/?checkout=cancel';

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

// Vercel 粘贴密钥常带尾随空白，这里统一去掉（PayPal 凭据本身不含空白）
function cleanEnv(v) { return String(v || '').replace(/\s+/g, ''); }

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

// 创建一次性订单（$2.99），返回 { url, orderId }
async function createOrder() {
  var token = await paypalToken();
  if (!token) { return { url: '', orderId: '' }; }

  var payload = JSON.stringify({
    intent: 'CAPTURE',
    purchase_units: [{
      description: 'GutMind report unlock - 12 hours',
      amount: { currency_code: 'USD', value: PRICE }
    }],
    application_context: {
      brand_name: 'GutMind',
      user_action: 'PAY_NOW',
      shipping_preference: 'NO_SHIPPING',
      return_url: RETURN_URL,
      cancel_url: CANCEL_URL
    }
  });

  var r = await httpsJson('api-m.paypal.com', '/v2/checkout/orders', 'POST', {
    'Authorization': 'Bearer ' + token,
    'Content-Type': 'application/json'
  }, payload);

  if (r.status === 201 && r.body && r.body.links) {
    var approve = null;
    for (var i = 0; i < r.body.links.length; i++) {
      if (r.body.links[i].rel === 'approve') { approve = r.body.links[i].href; break; }
    }
    if (approve) { return { url: approve, orderId: r.body.id || '' }; }
  }
  return { url: '', orderId: '' };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  try {
    var p = await createOrder();
    if (!p.url) { return res.status(200).json({ configured: false, provider: 'paypal', demo: true }); }
    return res.status(200).json({ configured: true, provider: 'paypal', url: p.url, orderId: p.orderId });
  } catch (err) {
    console.error('[checkout]', err && err.message);
    return res.status(500).json({ error: 'Checkout failed' });
  }
};
