/*
 * /api/feedback.js — 报告结尾表情反馈条
 * POST { rating: 'good'|'ok'|'bad', comment? }
 * rating 存表情值，comment 可选（无独立字段，拼进 rating 用 || 分隔，避免 ALTER）
 * 未登录也可提交（user_id 留空），容错：表不存在/未配 Supabase 时返回 demo
 */
'use strict';
var supabase = require('../lib/supabase.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var body = req.body || {};
  var rating = String(body.rating || '').trim();
  if (!rating) { return res.status(400).json({ error: 'Rating required' }); }
  if (['good', 'ok', 'bad'].indexOf(rating) === -1) { rating = 'ok'; }
  var comment = String(body.comment || '').slice(0, 500).trim();

  var db = supabase.getClient();
  if (!db) { return res.status(200).json({ configured: false, ok: true, demo: true }); }

  try {
    // 无 comment 独立字段：拼进 rating 用 || 分隔，避免 ALTER 表（用户进不去 Supabase 后台）
    var ratingVal = comment ? rating + '||' + comment : rating;
    var { error } = await db.from('feedback').insert({ rating: ratingVal });
    if (error) { throw error; }
    return res.status(200).json({ configured: true, ok: true });
  } catch (err) {
    console.error('[feedback]', err && err.message);
    return res.status(500).json({ error: 'Failed to save' });
  }
};
