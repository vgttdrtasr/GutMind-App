/*
 * /api/paypal-webhook.js — 接收 PayPal 订阅事件，更新订阅状态
 * 事件：BILLING.SUBSCRIPTION.ACTIVATED → status='active'
 *      BILLING.SUBSCRIPTION.CANCELLED / EXPIRED / SUSPENDED → status='cancelled'
 * 关联用户：先用 PayPal 订阅 ID（存于 stripe_sub 字段）匹配，再用 subscriber.email 匹配。
 * 注意：PayPal 订阅 ID 复用 stripe_sub 字段存储（老库无 paypal_subscription_id/updated_at，避免 ALTER）。
 * 配置：PayPal 开发者后台 → Webhooks → 指向 https://www.getgutmind.com/api/paypal-webhook
 */
'use strict';
var supabase = require('../lib/supabase.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var db = supabase.getClient();
  if (!db) { return res.status(200).json({ received: true, configured: false }); }

  var body = req.body || {};
  var eventType = String(body.event_type || '');
  var resource = body.resource || {};
  var subId = String(resource.id || resource.subscription_id || '').slice(0, 80);
  var subscriber = resource.subscriber || {};
  var email = String(subscriber.email || '').trim().toLowerCase();

  // 防伪造（轻量）：PayPal webhook 一定带传输头；缺了就拒。完整证书验签待后续加（需 raw body）。
  var transId = String((req.headers && req.headers['paypal-transmission-id']) || '');
  var transSig = String((req.headers && req.headers['paypal-transmission-sig']) || '');
  if (!transId || !transSig) {
    return res.status(401).json({ received: false, error: 'missing PayPal transmission headers' });
  }

  try {
    if (!eventType) { return res.status(200).json({ received: true, skipped: 'no event_type' }); }

    var isActivate = eventType.indexOf('SUBSCRIPTION.ACTIVATED') >= 0;
    var isCancel = eventType.indexOf('SUBSCRIPTION.CANCELLED') >= 0 ||
      eventType.indexOf('SUBSCRIPTION.EXPIRED') >= 0 ||
      eventType.indexOf('SUBSCRIPTION.SUSPENDED') >= 0;

    if (!isActivate && !isCancel) {
      return res.status(200).json({ received: true, skipped: eventType });
    }

    // 激活必须有合法的 PayPal 订阅 ID（I- 开头），否则拒绝（防伪造"已付款"）
    if (isActivate && !/^I-[A-Z0-9]+$/.test(subId)) {
      console.log('[paypal-webhook] 拒绝非法订阅 ID: ' + subId);
      return res.status(200).json({ received: true, skipped: 'invalid subscription id' });
    }

    // 1) 用 PayPal 订阅 ID（存 stripe_sub）匹配
    var matchedUserId = null;
    if (subId) {
      var { data: bySub } = await db.from('subscription').select('user_id').eq('stripe_sub', subId).maybeSingle();
      if (bySub && bySub.user_id) { matchedUserId = bySub.user_id; }
    }

    // 2) 用 subscriber email 匹配（在 auth 用户表里找；自定义 user_profile 表当前为空，不能依赖它）
    if (!matchedUserId && email) {
      try {
        var { data: au } = await db.auth.admin.getUserByEmail(email);
        if (au && au.user) { matchedUserId = au.user.id; }
      } catch (e2) {
        console.log('[paypal-webhook] email 查找失败: ' + (e2 && e2.message));
      }
    }

    if (!matchedUserId) {
      console.log('[paypal-webhook] 未匹配到用户: event=' + eventType + ' sub=' + subId + ' email=' + email);
      return res.status(200).json({ received: true, matched: false });
    }

    if (isActivate) {
      await db.from('subscription').upsert({
        user_id: matchedUserId,
        plan: 'annual',
        status: 'active',
        stripe_sub: subId || null
      }, { onConflict: 'user_id' });
    } else if (isCancel) {
      await db.from('subscription').update({
        status: 'cancelled', stripe_sub: subId || null
      }).eq('user_id', matchedUserId);
    }

    return res.status(200).json({ received: true, matched: true, action: isActivate ? 'activated' : 'cancelled' });
  } catch (err) {
    console.error('[paypal-webhook]', err && err.message);
    return res.status(200).json({ received: true, error: 'processed with errors' });
  }
};
