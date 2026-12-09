/*
 * /api/subscription.js — 订阅状态（付费墙权威来源）
 * GET（需登录）→ 返回服务端记录的订阅状态。前端解锁只信这个，localStorage 绕过无效。
 *   { premium, plan, status, trialEndsAt }
 * POST（需登录）{ action: 'activate', paypal_subscription_id } → 手动登记激活（webhook 兜底）
 * 逻辑：status='active' 或 trial_ends_at 在未来 → premium=true
 * 注意：PayPal 订阅 ID 复用 stripe_sub 字段存储（老库无 paypal_subscription_id/updated_at 字段，
 *      用户用 GitHub 登录 Supabase 被墙进不去后台，故不做 ALTER，代码层兼容老库）
 */
'use strict';
var supabase = require('../lib/supabase.js');

function authUser(db, req) {
  var token = (req.headers && req.headers.authorization ? req.headers.authorization : '').replace(/^Bearer\s+/i, '');
  if (!token) { return Promise.resolve(null); }
  return db.auth.getUser(token).then(function (d) {
    return (d && d.data && d.data.user) ? d.data.user : null;
  }).catch(function () { return null; });
}

// 订阅状态判定
// premium=true  → 完整权限
// expired=true  → 曾经有方案但已结束：旧报告可读，更新/复测需续费
// 两者都为 false → 从未订阅（正常付费墙）
function evaluate(sub) {
  if (!sub) { return { premium: false, expired: false }; }
  var now = Date.now();
  var status = String(sub.status || '').toLowerCase();
  var trialEnd = sub.trial_ends_at ? new Date(sub.trial_ends_at).getTime() : 0;
  var periodEnd = sub.current_period_end ? new Date(sub.current_period_end).getTime() : 0;

  // 试用：只认时间，不认状态字面值（老数据 status 可能一直停在 trial）
  if (status === 'trial' || status === 'trialing') {
    if (trialEnd && trialEnd > now) { return { premium: true, expired: false }; }
    return { premium: false, expired: true };
  }

  // 正式订阅：有明确的周期结束时间且已过 → 视为到期（webhook 迟到时的兜底）
  if (status === 'active') {
    if (periodEnd && periodEnd <= now) { return { premium: false, expired: true }; }
    return { premium: true, expired: false };
  }

  // 付款确认中：既不解锁也不当作已到期
  if (status === 'pending') { return { premium: false, expired: false }; }

  // cancelled / expired / suspended / 其他：只有曾经付过费或试用过才算"到期"
  var hadPlan = !!(sub.stripe_sub || trialEnd || periodEnd);
  return { premium: false, expired: hadPlan };
}

module.exports = async function handler(req, res) {
  var db = supabase.getClient();
  if (!db) { return res.status(200).json({ configured: false, premium: false, demo: true }); }

  var user = await authUser(db, req);
  if (!user) { return res.status(401).json({ error: 'Not authenticated' }); }
  var userId = user.id;

  if (req.method === 'GET') {
    try {
      var { data: sub } = await db.from('subscription').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle();
      var ev = evaluate(sub);
      return res.status(200).json({
        configured: true,
        premium: ev.premium,
        expired: ev.expired,
        plan: sub ? sub.plan : null,
        status: sub ? sub.status : null,
        trialEndsAt: sub ? sub.trial_ends_at : null,
        currentPeriodEnd: sub ? sub.current_period_end : null
      });
    } catch (err) {
      console.error('[subscription]', err && err.message);
      return res.status(500).json({ error: 'Failed to load subscription' });
    }
  }

  if (req.method === 'POST') {
    var body = req.body || {};
    var action = body.action || 'activate';
    var paypalSubId = String(body.paypal_subscription_id || '').slice(0, 80);
    try {
      if (action === 'start_trial') {
        // 激活 3 天免费试用（服务端计时，清缓存/换设备都无法重置）
        var { data: trialSub } = await db.from('subscription').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (trialSub && trialSub.trial_ends_at) {
          // 已经试用过（或试用中），不重复给
          var evT = evaluate(trialSub);
          return res.status(200).json({ configured: true, premium: evT.premium, expired: evT.expired, status: trialSub.status, trialEndsAt: trialSub.trial_ends_at, alreadyTrialed: true });
        }
        var trialEnd = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
        if (trialSub) {
          await db.from('subscription').update({ trial_ends_at: trialEnd, status: 'trial' }).eq('user_id', userId);
        } else {
          await db.from('subscription').insert({ user_id: userId, plan: 'annual', status: 'trial', trial_ends_at: trialEnd });
        }
        return res.status(200).json({ configured: true, premium: true, status: 'trial', trialEndsAt: trialEnd });
      }
      if (action === 'activate' && paypalSubId) {
        // 登记激活（webhook 未配置时的兜底；webhook 配置后由 webhook 权威更新）
        var { data: existing } = await db.from('subscription').select('id').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (existing) {
          await db.from('subscription').update({
            status: 'active', stripe_sub: paypalSubId
          }).eq('user_id', userId);
        } else {
          await db.from('subscription').insert({
            user_id: userId, plan: 'annual', status: 'active', stripe_sub: paypalSubId
          });
        }
        return res.status(200).json({ configured: true, premium: true, status: 'active' });
      }
      return res.status(400).json({ error: 'Missing paypal_subscription_id' });
    } catch (err) {
      console.error('[subscription][activate]', err && err.message);
      return res.status(500).json({ error: 'Failed to activate' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
