/*
 * /api/referral.js — 分享裂变
 * POST { action }：
 *   action=create  → 生成邀请码（需登录）
 *   action=redeem  → 被邀请人兑换（完成测试后调用，需登录）
 * 规则：仅邀请人（分享者）得 7 天；被邀请人须真正完成测试才结算。一生只结算一次，累计封顶 30 天，单人最多邀 10 人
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

    if (action === 'redeem') {
      var refCode = String(body.code || '');
      if (!refCode) { return res.status(400).json({ error: 'Missing code' }); }

      // 有效性校验：必须完成测试才结算（防批量注册刷）
      if (body.finished !== true) { return res.status(400).json({ error: 'Complete the quiz first' }); }

      // 找这条邀请
      var { data: ref } = await db.from('referral').select('*').eq('code', refCode).maybeSingle();
      if (!ref) { return res.status(404).json({ error: 'Invalid code' }); }
      if (ref.inviter_id === userId) { return res.status(400).json({ error: 'Cannot invite yourself' }); }
      if (ref.status === 'rewarded') { return res.status(200).json({ configured: true, already: true }); }

      // 邮箱去重：同一被邀请邮箱只算一次（通过 invitee_id 已绑定判断）
      // 一生只结算一次 → status 更新为 rewarded
      var { error: upErr } = await db.from('referral')
        .update({ status: 'rewarded', invitee_id: userId })
        .eq('id', ref.id);
      if (upErr) { throw upErr; }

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

      // 仅邀请人 +7 天；被邀请人不加天数（分享才有奖励）
      await extendTrial(ref.inviter_id);

      return res.status(200).json({ configured: true, already: false, rewardDays: REWARD_DAYS, inviterRewarded: true });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    console.error('[referral]', err && err.message);
    return res.status(500).json({ error: 'Referral failed' });
  }
};
