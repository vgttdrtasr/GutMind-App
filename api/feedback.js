/*
 * /api/feedback.js — 报告结尾反馈 + 首页"用户怎么说"
 *
 * POST { rating: 'good'|'ok'|'bad', comment?, share_ok? }
 * GET  → 返回已授权匿名展示的正面留言
 *
 * ⚠️ 存储方案（编码，不依赖新字段）：
 *   数据库 feedback 表只有 id / user_id / report_id / rating / created_at。
 *   为免去用户必须进 Supabase 后台跑 ALTER，这里把内容编码进 rating 字段：
 *     rating                     -> 只有表情，没留言
 *     rating||comment||1         -> 有留言，允许匿名展示
 *     rating||comment||0         -> 有留言，不展示
 *   兼容旧数据（纯 rating）。
 */
'use strict';
var supabase = require('../lib/supabase.js');

function clean(s, max) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
}

// 编码进 rating 字段
function encode(rating, comment, shareOk) {
  var r = String(rating || 'ok');
  var c = clean(comment, 500).replace(/\|\|/g, '|');
  if (!c) { return r; }
  return r + '||' + c + '||' + (shareOk ? '1' : '0');
}

// 从 rating 字段解析
function decode(raw) {
  var parts = String(raw == null ? '' : raw).split('||');
  return {
    rating: parts[0] || 'ok',
    comment: parts[1] || '',
    share: parts[2] === '1'
  };
}

// 简易垃圾过滤（链接/联系方式/过短）
function isSpam(text) {
  if (!text) { return true; }
  if (/https?:\/\/|www\.|@[a-z0-9.-]+\.[a-z]{2,}|\+?\d{8,}/i.test(text)) { return true; }
  if (text.length < 3) { return true; }
  return false;
}

module.exports = async function handler(req, res) {
  var db = supabase.getClient();

  /* ---------- GET：返回可展示的留言 ---------- */
  if (req.method === 'GET') {
    if (!db) { return res.status(200).json({ configured: false, comments: [] }); }
    try {
      var r = await db.from('feedback').select('rating')
        .order('created_at', { ascending: false })
        .limit(80);
      if (r && r.error) { throw r.error; }
      var rows = (r && r.data) || [];
      var out = [];
      for (var i = 0; i < rows.length && out.length < 6; i++) {
        var d = decode(rows[i].rating);
        if (d.share && d.rating === 'good' && !isSpam(d.comment)) {
          out.push(d.comment);
        }
      }
      return res.status(200).json({ configured: true, comments: out });
    } catch (err) {
      console.error('[feedback][get]', err && err.message);
      return res.status(200).json({ configured: true, comments: [] });
    }
  }

  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  /* ---------- POST：保存反馈 ---------- */
  var body = req.body || {};
  var rating = String(body.rating || '').trim();
  if (['good', 'ok', 'bad'].indexOf(rating) === -1) { rating = 'ok'; }
  var comment = clean(body.comment, 500);
  var shareOk = body.share_ok === true;

  if (!db) { return res.status(200).json({ configured: false, ok: true, demo: true }); }

  try {
    var ins = await db.from('feedback').insert({ rating: encode(rating, comment, shareOk) });
    if (ins && ins.error) { throw ins.error; }
    return res.status(200).json({ configured: true, ok: true });
  } catch (err) {
    console.error('[feedback][post]', err && err.message);
    return res.status(500).json({ error: 'Failed to save' });
  }
};
