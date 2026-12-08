/*
 * /api/referral.js — 分享裂变
 * POST { action }：
 *   action=create  → 生成邀请码（需登录）
 *   action=redeem  → 被邀请人兑换（注册成功后立即调用，需登录）
 *   action=me      → 查询我的邀请码 + 已获得天数（需登录）
 * 规则：仅邀请人（分享者）得 7 天；被邀请人注册成功即结算（不要求完成测试）。
 *       分享者的链接永久有效、可反复给不同朋友用；每个新用户一生只触发一次奖励；
 *       分享者累计封顶 30 天（约 4 人）、最多 10 人。
 */
'use strict';
var supabase = require('../lib/supabase.js');
var crypto = require('crypto');

var REWARD_DAYS = 7;
var MAX_TOTAL = 30;
var MAX_INVITES = 10;

function code() { return crypto.randomBytes(6).toString('hex'); }

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var db = supabase.getClient();
  if (!db) {
    return res.status(200).json({ configured: false, demo: true, rewardDays: REWARD_DAYS });
  }

  var token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) { return res.status(401).json({ error: 'Not authenticated' }); }

  var body = req.body || {};
  var action = body.action || 'create';

  try {
    var { data: userData, error: userErr } = await db.auth.getUser(token);
    if (userErr || !userData || !userData.user) { return res.status(401).json({ error: 'Invalid token' }); }
    var userId = userData.user.id;

    if (action === 'create') {
      // 复用已有的待用邀请码：重复点击不再插新行、也不会撞上限额
      var { data: existingRef } = await db.from('referral')
        .select('code')
        .eq('inviter_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existingRef && existingRef.code) {
        return res.status(200).json({ configured: true, code: existingRef.code, link: 'https://www.getgutmind.com/?ref=' + existingRef.code, reused: true });
      }

      // 单人最多邀 10 人
      var { count, error: cErr } = await db.from('referral')
        .select('*', { count: 'exact', head: true }).eq('inviter_id', userId);
      if (cErr) { throw cErr; }
      if (count >= MAX_INVITES) {
        return res.status(400).json({ error: 'Invite limit reached' });
      }

      var c = code();
      var { error } = await db.from('referral').insert({
        inviter_id: userId, invitee_email: '', code: c, status: 'pending'
      });
      if (error) { throw error; }

      return res.status(200).json({ configured: true, code: c, link: 'https://www.getgutmind.com/?ref=' + c, reused: false });
    }

    if (action === 'me') {
      var { data: myPending } = await db.from('referral')
        .select('code').eq('inviter_id', userId).eq('status', 'pending')
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      var { count: rewardedCount } = await db.from('referral')
        .select('*', { count: 'exact', head: true })
        .eq('inviter_id', userId).eq('status', 'rewarded');
      var { data: mySub } = await db.from('subscription')
        .select('trial_ends_at,status').eq('user_id', userId)
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      var n = rewardedCount || 0;
      return res.status(200).json({
        configured: true,
        code: myPending ? myPending.code : '',
        link: myPending ? 'https://www.getgutmind.com/?ref=' + myPending.code : '',
        invitedCount: n,
        daysEarned: n * REWARD_DAYS,
        trialEndsAt: mySub ? mySub.trial_ends_at : null
      });
    }

    if (action === 'redeem') {
      var refCode = String(body.code || '');
      if (!refCode) { return res.status(400).json({ error: 'Missing code' }); }

      // 结算时机：被邀请人注册成功后立即结算
      // （旧逻辑要求"完成测试"，但多数人注册后不做题，导致邀请人永远拿不到 7 天 → 失信）

      // 找分享者的常驻邀请码
      var { data: ref } = await db.from('referral').select('*').eq('code', refCode).maybeSingle();
      if (!ref) { return res.status(404).json({ error: 'Invalid code' }); }
      var inviterId = ref.inviter_id;
      if (inviterId === userId) { return res.status(400).json({ error: 'Cannot invite yourself' }); }

      // 每个新用户一生只能触发一次奖励（防止同一个人反复兑换）
      var { count: alreadyRewarded } = await db.from('referral')
        .select('*', { count: 'exact', head: true })
        .eq('invitee_id', userId).eq('status', 'rewarded');
      if (alreadyRewarded > 0) {
        return res.status(200).json({ configured: true, already: true });
      }

      // 分享者奖励上限：最多 10 人，且总天数不超过 MAX_TOTAL（30 天 = 约 4 人）
      var { count: rewardedCount } = await db.from('referral')
        .select('*', { count: 'exact', head: true })
        .eq('inviter_id', inviterId).eq('status', 'rewarded');
      var capByDays = Math.floor(MAX_TOTAL / REWARD_DAYS);
      var cap = Math.min(MAX_INVITES, capByDays > 0 ? capByDays : MAX_INVITES);
      if ((rewardedCount || 0) >= cap) {
        return res.status(200).json({ configured: true, capped: true, rewardDays: 0, limit: cap * REWARD_DAYS });
      }

      // 只给邀请人（分享者）加 7 天试用（落地到 subscription.trial_ends_at）
      var nowMs = Date.now();
      function addDays(baseTs) {
        var start = (baseTs && new Date(baseTs).getTime() > nowMs) ? new Date(baseTs).getTime() : nowMs;
        return new Date(start + REWARD_DAYS * 24 * 60 * 60 * 1000).toISOString();
      }
      async function extendTrial(uid) {
        var { data: sub } = await db.from('subscription').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(1).maybeSingle();
        var newEnd = addDays(sub ? sub.trial_ends_at : null);
        if (sub) {
          await db.from('subscription').update({ trial_ends_at: newEnd, status: 'trial' }).eq('user_id', uid);
        } else {
          await db.from('subscription').insert({ user_id: uid, plan: 'annual', status: 'trial', trial_ends_at: newEnd });
        }
      }

      // 记一条"已奖励"记录（新行），保持分享者的常驻码不变 —— 同一个链接可以反复给不同朋友用
      var { error: insErr } = await db.from('referral').insert({
        inviter_id: inviterId, invitee_id: userId, invitee_email: '', code: code(), status: 'rewarded'
      });
      if (insErr) { throw insErr; }

      await extendTrial(inviterId);

      return res.status(200).json({ configured: true, already: false, rewardDays: REWARD_DAYS, inviterRewarded: true });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    console.error('[referral]', err && err.message);
    return res.status(500).json({ error: 'Referral failed' });
  }
};
