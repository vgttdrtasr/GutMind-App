/*
 * /api/paypal-webhook.js — PayPal 事件回调
 *
 * ① PAYMENT.CAPTURE.COMPLETED（新，$2.99 一次性）
 *    → 登记 paywall_order，解锁 12 小时。
 *    这样即使用户付完款就关了浏览器、没跳回站点，也能解锁。
 *
 * ② BILLING.SUBSCRIPTION.*（旧，兼容历史订阅用户）
 *    → 更新 subscription 表。
 *
 * 安全：不信任事件内容，收到后用 PayPal 官方 API 回查订单，
 *      status 必须是 COMPLETED 且金额 >= 2.98 才登记。
 *      伪造的 webhook 请求会因查不到订单被拒绝。
 */
'use strict';
var supabase = require('../lib/supabase.js');

var UNLOCK_HOURS = 12;
var MIN_AMOUNT = 2.98;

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

async function getOrder(orderId) {
  var token = await paypalToken();
  if (!token) { return null; }
  var r = await httpsJson('api-m.paypal.com', '/v2/checkout/orders/' + orderId, 'GET', {
    'Authorization': 'Bearer ' + token
  });
  if (r.status === 200 && r.body && typeof r.body === 'object') { return r.body; }
  return null;
}

function capturedAmount(order) {
  try {
    var cap = order.purchase_units[0].payments.captures[0];
    return Number(cap.amount.value);
  } catch (e) { return 0; }
}

async function unlockOrder(orderId, amount) {
  var db = supabase.getClient();
  if (!db) { return { ok: false, error: 'no db' }; }
  try {
    var { data: existing } = await db.from('paywall_order')
      .select('expires_at').eq('paypal_order_id', orderId).maybeSingle();
    if (existing) { return { ok: true, already: true, expiresAt: existing.expires_at }; }

    var expiresAt = new Date(Date.now() + UNLOCK_HOURS * 3600000).toISOString();
    var ins = await db.from('paywall_order').insert({
      paypal_order_id: orderId, amount: amount || 2.99, status: 'paid', expires_at: expiresAt
    });
    if (ins.error) { return { ok: false, error: ins.error.message }; }
    return { ok: true, expiresAt: expiresAt };
  } catch (e) {
    return { ok: false, error: String(e && e.message) };
  }
}

// 旧订阅事件：按订阅 ID 或 email 找到用户，更新 subscription
async function handleSubscriptionEvent(eventType, resource) {
  var db = supabase.getClient();
  if (!db) { return { ok: false, error: 'no db' }; }

  var subId = String(resource.id || resource.subscription_id || '').slice(0, 80);
  var subscriber = resource.subscriber || {};
  var email = String(subscriber.email || '').trim().toLowerCase();
  var isActivate = eventType.indexOf('SUBSCRIPTION.ACTIVATED') >= 0;
  var isCancel = eventType.indexOf('SUBSCRIPTION.CANCELLED') >= 0 ||
    eventType.indexOf('SUBSCRIPTION.EXPIRED') >= 0 ||
    eventType.indexOf('SUBSCRIPTION.SUSPENDED') >= 0;

  if (!isActivate && !isCancel) { return { ok: true, skipped: eventType }; }
  if (isActivate && !/^I-[A-Z0-9]+$/.test(subId)) { return { ok: true, skipped: 'invalid sub id' }; }

  var userId = null;
  if (subId) {
    var { data: bySub } = await db.from('subscription').select('user_id').eq('stripe_sub', subId).maybeSingle();
    if (bySub && bySub.user_id) { userId = bySub.user_id; }
  }
  if (!userId && email) {
    try {
      var r = await db.auth.admin.getUserByEmail(email);
      if (r && r.data && r.data.user) { userId = r.data.user.id; }
    } catch (e) {}
  }
  if (!userId) { return { ok: true, matched: false }; }

  if (isActivate) {
    await db.from('subscription').upsert({
      user_id: userId, plan: 'annual', status: 'active', stripe_sub: subId || null
    }, { onConflict: 'user_id' });
  } else {
    await db.from('subscription').update({ status: 'cancelled', stripe_sub: subId || null }).eq('user_id', userId);
  }
  return { ok: true, matched: true };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }

  var eventType = String(body.event_type || '');
  var resource = body.resource || {};

  // ---------- ① 一次性付款完成 ----------
  if (eventType.indexOf('PAYMENT.CAPTURE') >= 0) {
    var orderId = '';
    try {
      orderId = String(resource.supplementary_data.related_ids.order_id || '');
    } catch (e) {}
    if (!orderId) { orderId = String(resource.id || ''); }

    if (!/^[A-Z0-9-]{10,80}$/.test(orderId)) {
      return res.status(200).json({ received: true, skipped: 'bad order id' });
    }

    // 以 PayPal 官方数据为准，不信任事件本身
    var order = await getOrder(orderId);
    if (!order) {
      console.log('[paypal-webhook] 拒绝：PayPal 查无此订单 ' + orderId);
      return res.status(200).json({ received: true, skipped: 'order not found' });
    }
    if (String(order.status) !== 'COMPLETED') {
      return res.status(200).json({ received: true, skipped: 'order status ' + order.status });
    }
    var amount = capturedAmount(order);
    if (!(amount >= MIN_AMOUNT)) {
      return res.status(200).json({ received: true, skipped: 'amount too low ' + amount });
    }

    var out = await unlockOrder(orderId, amount);
    console.log('[paypal-webhook] 解锁 ' + orderId + ' amount=' + amount + ' ok=' + out.ok);
    return res.status(200).json({ received: true, action: 'unlocked', ok: !!out.ok, expiresAt: out.expiresAt || null });
  }

  // ---------- ② 旧订阅事件 ----------
  // 轻量防伪造：PayPal webhook 一定带传输头
  var transId = String((req.headers && req.headers['paypal-transmission-id']) || '');
  var transSig = String((req.headers && req.headers['paypal-transmission-sig']) || '');
  if (!transId || !transSig) {
    return res.status(401).json({ received: false, error: 'missing transmission headers' });
  }

  if (!eventType) { return res.status(200).json({ received: true, skipped: 'no event_type' }); }

  try {
    var r2 = await handleSubscriptionEvent(eventType, resource);
    return res.status(200).json({ received: true, action: 'subscription', result: r2 });
  } catch (err) {
    console.error('[paypal-webhook]', err && err.message);
    return res.status(200).json({ received: true, error: 'processed with errors' });
  }
};
