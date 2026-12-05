/*
 * /api/paypal-webhook.js — 接收 PayPal 订阅事件，更新订阅状态
 * 事件：BILLING.SUBSCRIPTION.ACTIVATED → status='active'
 *      BILLING.SUBSCRIPTION.CANCELLED / EXPIRED / SUSPENDED → status='cancelled'
 * 关联用户：先用 paypal_subscription_id 匹配，再用 subscriber.email 匹配（邮箱大小写不敏感）。
 * 注意：生产环境应验证 PayPal 签名（PAYPAL-TRANSMISSION-* 头 + 证书），此处为 MVP 基础版。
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

  try {
    if (!eventType) { return res.status(200).json({ received: true, skipped: 'no event_type' }); }

    var isActivate = eventType.indexOf('SUBSCRIPTION.ACTIVATED') >= 0;
    var isCancel = eventType.indexOf('SUBSCRIPTION.CANCELLED') >= 0 ||
      eventType.indexOf('SUBSCRIPTION.EXPIRED') >= 0 ||
      eventType.indexOf('SUBSCRIPTION.SUSPENDED') >= 0;

    if (!isActivate && !isCancel) {
      return res.status(200).json({ received: true, skipped: eventType });
    }

    // 1) 用 paypal_subscription_id 匹配
    var matchedUserId = null;
    if (subId) {
      var { data: bySub } = await db.from('subscription').select('user_id').eq('paypal_subscription_id', subId).maybeSingle();
      if (bySub && bySub.user_id) { matchedUserId = bySub.user_id; }
    }

    // 2) 用 subscriber email 匹配（email 可能对不上，尽力而为）
    if (!matchedUserId && email) {
      var { data: byEmail } = await db.from('user_profile').select('id').eq('email', email).maybeSingle();
      if (byEmail && byEmail.id) { matchedUserId = byEmail.id; }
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
        paypal_subscription_id: subId || null,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' });
    } else if (isCancel) {
      await db.from('subscription').update({
        status: 'cancelled', paypal_subscription_id: subId || null, updated_at: new Date().toISOString()
      }).eq('user_id', matchedUserId);
    }

    return res.status(200).json({ received: true, matched: true, action: isActivate ? 'activated' : 'cancelled' });
  } catch (err) {
    console.error('[paypal-webhook]', err && err.message);
    return res.status(200).json({ received: true, error: 'processed with errors' });
  }
};
