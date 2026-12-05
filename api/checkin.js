/*
 * /api/checkin.js — 每日签到（喂小熊猫）
 * POST（需登录 token）；服务端判定今天是否已签
 * Key 未配时返回 demo 数据
 */
'use strict';
var supabase = require('../lib/supabase.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var db = supabase.getClient();
  if (!db) {
    return res.status(200).json({ configured: false, streak: 1, checkedIn: true, demo: true });
  }

  var authHeader = req.headers.authorization || '';
  var token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) { return res.status(401).json({ error: 'Not authenticated' }); }

  try {
    var { data: userData, error: userErr } = await db.auth.getUser(token);
    if (userErr || !userData || !userData.user) { return res.status(401).json({ error: 'Invalid token' }); }
    var userId = userData.user.id;

    var body = req.body || {};
    var today = String(body.date || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) { today = new Date().toISOString().slice(0, 10); }
    var { data: panda } = await db.from('panda').select('*').eq('user_id', userId).maybeSingle();

    var last = panda && panda.last_check_in ? String(panda.last_check_in).slice(0, 10) : null;
    if (last === today) {
      return res.status(200).json({ configured: true, already: true, streak: panda.streak });
    }

    var streak = 1;
    if (last) {
      var diff = Math.round((new Date(today) - new Date(last)) / 86400000);
      streak = diff === 1 ? (panda.streak + 1) : 1;
    }

    var row = {
      user_id: userId,
      streak: streak,
      last_check_in: today,
      total_checks: (panda ? panda.total_checks : 0) + 1,
      updated_at: new Date().toISOString()
    };

    var { error } = panda
      ? await db.from('panda').update(row).eq('user_id', userId)
      : await db.from('panda').insert(row);
    if (error) { throw error; }

    return res.status(200).json({ configured: true, already: false, streak: streak });
  } catch (err) {
    console.error('[checkin]', err && err.message);
    return res.status(500).json({ error: 'Check-in failed' });
  }
};
