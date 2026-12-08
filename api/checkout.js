/*
 * /api/checkout.js — 统一收款入口（解耦支付方式）
 * 前端只调这里拿跳转链接；用 PayPal 还是 Stripe 由环境变量 PAYMENT_PROVIDER 决定。
 *   PAYMENT_PROVIDER=paypal (默认) → 返回 PayPal 订阅链接
 *   PAYMENT_PROVIDER=stripe           → 用 Stripe 创建 Checkout Session 返回 url
 * POST { plan: 'annual'|'monthly' } → { configured, provider, url } 或 { configured:false, demo:true }
 * 换收款方式：只需改 PAYMENT_PROVIDER + 配对应密钥，前端代码零改动。
 */
'use strict';

var PAYPAL_BASE = 'https://www.paypal.com/webapps/billing/subscriptions?plan_id=';

function provider() {
  return String(process.env.PAYMENT_PROVIDER || 'paypal').toLowerCase();
}

// 兜底 plan_id（环境变量没配时用它，保证收款不断线；配了环境变量则优先用环境变量）
var PLAN_FALLBACK = {
  annual: 'P-1KY60987PN998254TNMJR02I',
  monthly: 'P-1YJ931972E9361330NMJRV7I'
};

function paypalUrl(plan) {
  var id = plan === 'annual' ? process.env.PAYPAL_PLAN_ANNUAL : process.env.PAYPAL_PLAN_MONTHLY;
  id = (typeof id === 'string' && id.trim()) ? id.trim() : PLAN_FALLBACK[plan];
  return id ? PAYPAL_BASE + id : '';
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
async function recordPendingSubscription(req, plan) {
  var supabase = require('../lib/supabase.js');
  var db = supabase.getClient();
  if (!db) { return; }
  var token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) { return; }
  try {
    var { data: ud, error: ue } = await db.auth.getUser(token);
    if (ue || !ud || !ud.user) { return; }
    var userId = ud.user.id;
    var { data: existing } = await db.from('subscription').select('id').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (existing) {
      await db.from('subscription').update({ plan: plan, status: 'pending', updated_at: new Date().toISOString() }).eq('user_id', userId);
    } else {
      await db.from('subscription').insert({ user_id: userId, plan: plan, status: 'pending' });
    }
  } catch (e) {
    console.error('[checkout][record]', e && e.message);
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var body = req.body || {};
  var plan = body.plan === 'annual' ? 'annual' : 'monthly';
  var prov = provider();

  try {
    var url = '';
    if (prov === 'stripe') { url = await stripeUrl(plan); }
    else { url = paypalUrl(plan); }

    if (!url) { return res.status(200).json({ configured: false, provider: prov, demo: true }); }

    // 记录订阅意图（仅登录用户；失败不影响跳转）
    await recordPendingSubscription(req, plan).catch(function () {});

    return res.status(200).json({ configured: true, provider: prov, url: url });
  } catch (err) {
    console.error('[checkout]', err && err.message);
    return res.status(500).json({ error: 'Checkout failed' });
  }
};
