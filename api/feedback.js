/*
 * /api/feedback.js — 报告结尾反馈 + 首页"用户怎么说"
 * POST { rating: 'good'|'ok'|'bad', comment?, share_ok? }  → 存 feedback 表
 * GET  → 返回已授权匿名展示的正面留言（供首页 testimonials 使用）
 * 兼容：若 comment/share_ok 字段尚未添加，自动降级为只存 rating，不影响用户
 */
'use strict';
var supabase = require('../lib/supabase.js');

function clean(s, max) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max); }

// 简易垃圾过滤：过滤链接/联系方式/辱骂类
function isSpam(text) {
  if (!text) { return true; }
  if (/https?:\/\/|www\.|@[a-z0-9.-]+\.[a-z]{2,}|\+?\d{8,}/i.test(text)) { return true; }
  if (text.length < 8) { return true; }
  return false;
}

module.exports = async function handler(req, res) {
  var db = supabase.getClient();

  // ---------- GET：返回可展示的留言 ----------
  if (req.method === 'GET') {
    if (!db) { return res.status(200).json({ configured: false, comments: [] }); }
    try {
      var { data, error } = await db.from('feedback')
        .select('comment, created_at')
        .eq('share_ok', true)
        .eq('rating', 'good')
        .order('created_at', { ascending: false })
        .limit(6);
      if (error) { throw error; }
      var list = (data || [])
        .map(function (r) { return clean(r.comment, 140); })
        .filter(function (t) { return !isSpam(t); });
      return res.status(200).json({ configured: true, comments: list });
    } catch (err) {
      // 字段未加/表异常：静默返回空，不打断首页
      return res.status(200).json({ configured: true, comments: [] });
    }
  }

  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  // ---------- POST：保存反馈 ----------
  var body = req.body || {};
  var rating = String(body.rating || '').trim();
  if (['good', 'ok', 'bad'].indexOf(rating) === -1) { rating = 'ok'; }
  var comment = clean(body.comment, 140);
  var shareOk = body.share_ok === true;

  if (!db) { return res.status(200).json({ configured: false, ok: true, demo: true }); }

  try {
    var { error } = await db.from('feedback').insert({
      rating: rating,
      comment: comment || null,
      share_ok: shareOk
    });
    if (error) { throw error; }
    return res.status(200).json({ configured: true, ok: true });
  } catch (err) {
    // 降级：字段还没加时，只存 rating（并把 comment 拼进去，兼容老结构）
    try {
      var fallback = comment ? rating + '||' + comment : rating;
      var r2 = await db.from('feedback').insert({ rating: fallback });
      if (r2 && r2.error) { throw r2.error; }
      return res.status(200).json({ configured: true, ok: true, fallback: true });
    } catch (e2) {
      console.error('[feedback]', (e2 && e2.message) || (err && err.message));
      return res.status(500).json({ error: 'Failed to save' });
    }
  }
};
