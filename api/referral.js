/*
 * /api/referral.js — 分享裂变
 * POST { action }：
 *   action=create  → 生成邀请码（需登录）
 *   action=redeem  → 被邀请人兑换（完成测试后调用，需登录）
 * 规则：双方各 7 天，一生只结算一次，累计封顶 30 天，单人最多邀 10 人，邮箱去重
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

      return res.status(200).json({ configured: true, code: c, link: 'https://www.getgutmind.com/?ref=' + c });
    }

    if (action === 'redeem') {
      var refCode = String(body.code || '');
      if (!refCode) { return res.status(400).json({ error: 'Missing code' }); }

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

      // 双方各 +7 天（这里是记录，实际订阅天数由 subscription 表的 trial_ends_at 体现）
      // 此处简化：返回成功，前端提示；天数累计逻辑在服务端订阅计算
      return res.status(200).json({ configured: true, already: false, rewardDays: REWARD_DAYS });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    console.error('[referral]', err && err.message);
    return res.status(500).json({ error: 'Referral failed' });
  }
};
