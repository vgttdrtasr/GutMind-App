/*
 * /api/checkout.js — 统一收款入口（解耦支付方式）
 * 前端只调这里拿跳转链接；用 PayPal 还是 Stripe 由环境变量 PAYMENT_PROVIDER 决定。
 *   PAYMENT_PROVIDER=paypal (默认) → 用 PayPal Subscriptions API 创建订阅，返回 approve 链接
 *   PAYMENT_PROVIDER=stripe           → 用 Stripe 创建 Checkout Session 返回 url
 * POST { plan: 'annual'|'monthly' } → { configured, provider, url } 或 { configured:false, demo:true }
 *
 * 为什么用 API 创建订阅：新版 PayPal 后台把订阅计划的 return_url 锁死了，无法在计划里配置。
 * 所以这里改为调用 Subscriptions API，在请求体里显式带
 *   application_context.return_url / cancel_url
 * 用户批准后，PayPal 会带着 subscription_id 跳回 return_url，前端据此登记并解锁。
 */
'use strict';

var PLAN_FALLBACK = {
  annual: 'P-1KY60987PN998254TNMJRO2I',
  monthly: 'P-1YJ931972E9361330NMJRV7I'
};

var RETURN_URL = 'https://www.getgutmind.com/?checkout=success';
var CANCEL_URL = 'https://www.getgutmind.com/?checkout=cancel';

function provider() {
  return String(process.env.PAYMENT_PROVIDER || 'paypal').toLowerCase();
}

function planId(plan) {
  var id = plan === 'annual' ? process.env.PAYPAL_PLAN_ANNUAL : process.env.PAYPAL_PLAN_MONTHLY;
  return (typeof id === 'string' && id.trim()) ? id.trim() : PLAN_FALLBACK[plan];
}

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
  var cid = process.env.PAYPAL_CLIENT_ID;
  var sec = process.env.PAYPAL_SECRET;
  if (!cid || !sec) { return null; }
  var auth = Buffer.from(cid + ':' + sec).toString('base64');
  var r = await httpsJson('api-m.paypal.com', '/v1/oauth2/token', 'POST', {
    'Authorization': 'Basic ' + auth,
    'Content-Type': 'application/x-www-form-urlencoded'
  }, 'grant_type=client_credentials');
  if (r.status !== 200 || !r.body.access_token) { return null; }
  return r.body.access_token;
}

// 用 API 创建订阅，返回 { url, subId }。application_context 里显式带 return/cancel URL。
async function paypalApproval(plan) {
  var pid = planId(plan);
  if (!pid) { return { url: '', subId: '' }; }
  var fallback = { url: 'https://www.paypal.com/webapps/billing/subscriptions?plan_id=' + pid, subId: '' };

  var token = await paypalToken();
  if (!token) { return fallback; } // 没配 Client ID/Secret，退回旧的 plan link 兜底

  var payload = JSON.stringify({
    plan_id: pid,
    application_context: {
      brand_name: 'GutMind',
      user_action: 'SUBSCRIBE_NOW',
      shipping_preference: 'NO_SHIPPING',
      return_url: RETURN_URL,
      cancel_url: CANCEL_URL
    }
  });

  var r = await httpsJson('api-m.paypal.com', '/v1/billing/subscriptions', 'POST', {
    'Authorization': 'Bearer ' + token,
    'Content-Type': 'application/json'
  }, payload);

  if (r.status === 201 && r.body && r.body.links) {
    var approve = null;
    for (var i = 0; i < r.body.links.length; i++) {
      if (r.body.links[i].rel === 'approve') { approve = r.body.links[i].href; break; }
    }
    if (approve) { return { url: approve, subId: r.body.id || '' }; }
  }
  return fallback; // 创建失败，退回 plan link 兜底
}

async function stripeUrl(plan) {
  var key = process.env.STRIPE_SECRET_KEY;
  if (!key) { return ''; }
  var prices = {
    annual: process.env.STRIPE_PRICE_ANNUAL,
    monthly: process.env.STRIPE_PRICE_MONTHLY
  };
  if (!prices[plan]) { return ''; }
  var stripe = require('stripe')(key);
  var session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price: prices[plan], quantity: 1 }],
    subscription_data: { trial_period_days: 7 },
    success_url: 'https://www.getgutmind.com/?checkout=success',
    cancel_url: 'https://www.getgutmind.com/?checkout=cancel'
  });
  return session.url || '';
}

// 登录用户发起付费时，记录一条 pending 订阅（付款成功后由 webhook/激活接口置为 active）
// paypalSubId 是刚创建的订阅 ID，存进 stripe_sub 字段，webhook 直接用它能匹配到人。
async function recordPendingSubscription(req, plan, paypalSubId) {
  var supabase = require('../lib/supabase.js');
  var db = supabase.getClient();
  if (!db) { return; }
  var token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) { return; }
  try {
    var { data: ud, error: ue } = await db.auth.getUser(token);
    if (ue || !ud || !ud.user) { return; }
    var userId = ud.user.id;
    var patch = { plan: plan, status: 'pending', stripe_sub: paypalSubId || null };
    var { data: existing } = await db.from('subscription').select('id').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (existing) {
      await db.from('subscription').update(patch).eq('user_id', userId);
    } else {
      await db.from('subscription').insert(Object.assign({ user_id: userId }, patch));
    }
  } catch (e) {
    console.error('[checkout][record]', e && e.message);
  }
}

module.exports = async function handler(req, res) {
  // 临时诊断（查完即删）
  if (req.query && String(req.query.diag) === '1') {
    var cidRaw = String(process.env.PAYPAL_CLIENT_ID || '');
    var secRaw = String(process.env.PAYPAL_SECRET || '');
    var tk = null, tkErr = '';
    try { tk = await paypalToken(); } catch (e) { tkErr = e && e.message; }
    return res.status(200).json({
      diag: true,
      hasCid: !!cidRaw, cidLen: cidRaw.length, cidHasSpace: /\s/.test(cidRaw),
      hasSec: !!secRaw, secLen: secRaw.length, secHasSpace: /\s/.test(secRaw),
      tokenOk: !!tk, tokenErr: tkErr,
      annualPlan: planId('annual'),
      nodeEnv: process.env.VERCEL_ENV || null
    });
  }
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var body = req.body || {};
  var plan = body.plan === 'annual' ? 'annual' : 'monthly';
  var prov = provider();

  try {
    var url = '';
    var subId = '';
    if (prov === 'stripe') {
      url = await stripeUrl(plan);
    } else {
      var p = await paypalApproval(plan);
      url = p.url;
      subId = p.subId;
    }

    if (!url) { return res.status(200).json({ configured: false, provider: prov, demo: true }); }

    // 记录订阅意图（仅登录用户；失败不影响跳转）
    await recordPendingSubscription(req, plan, subId).catch(function () {});

    return res.status(200).json({ configured: true, provider: prov, url: url });
  } catch (err) {
    console.error('[checkout]', err && err.message);
    return res.status(500).json({ error: 'Checkout failed' });
  }
};
