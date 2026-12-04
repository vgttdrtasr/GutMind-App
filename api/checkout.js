/*
 * /api/checkout.js — Stripe 结算（订阅 + 竹子钱包充值）
 * POST { mode: 'subscription'|'wallet', plan: 'annual'|'monthly' } → 返回 checkout url
 * POST { mode: 'wallet', coins } → 充值
 * 依赖：STRIPE_SECRET_KEY
 */
'use strict';

var STRIPE_KEY = process.env.STRIPE_SECRET_KEY;

var PRICES = {
  annual: 'price_annual_5990',   // 上线前在 Stripe 后台替换为真实 price id
  monthly: 'price_monthly_990'
};

function getStripe() {
  if (!STRIPE_KEY) { return null; }
  var stripe = require('stripe');
  return stripe(STRIPE_KEY);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var stripe = getStripe();
  if (!stripe) {
    return res.status(200).json({ configured: false, demo: true });
  }

  var body = req.body || {};
  var mode = body.mode || 'subscription';

  try {
    if (mode === 'subscription') {
      var plan = body.plan === 'annual' ? 'annual' : 'monthly';
      var session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        line_items: [{ price: PRICES[plan], quantity: 1 }],
        subscription_data: { trial_period_days: 7 },  // 绑卡 $0 验证的 7 天试用
        success_url: 'https://www.getgutmind.com/?checkout=success',
        cancel_url: 'https://www.getgutmind.com/?checkout=cancel'
      });
      return res.status(200).json({ configured: true, url: session.url });
    }

    if (mode === 'wallet') {
      var coins = parseInt(body.coins || '500', 10);
      // 1 coin = $0.01；充 $5 = 500 币
      var amount = coins;
      var session = await stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: [{
          price_data: {
            currency: 'usd',
            product_data: { name: 'GutMind Bamboo Coins' },
            unit_amount: amount
          },
          quantity: 1
        }],
        success_url: 'https://www.getgutmind.com/?wallet=success',
        cancel_url: 'https://www.getgutmind.com/?wallet=cancel'
      });
      return res.status(200).json({ configured: true, url: session.url });
    }

    return res.status(400).json({ error: 'Unknown mode' });
  } catch (err) {
    console.error('[checkout]', err && err.message);
    return res.status(500).json({ error: 'Checkout failed' });
  }
};
