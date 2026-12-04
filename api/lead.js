/*
 * /api/lead.js — 邮箱留资（免费 7 天导览）
 * POST { email, source }，无登录也可
 */
'use strict';
var supabase = require('../lib/supabase.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var body = req.body || {};
  var email = String(body.email || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Valid email required' });
  }
  // 临时邮箱黑名单
  var disposable = /(mailinator|tempmail|guerrillamail|10minutemail|throwaway|yopmail|trashmail|getnada)\./i;
  if (disposable.test(email)) {
    return res.status(400).json({ error: 'Please use a real email address' });
  }

  var db = supabase.getClient();
  if (!db) {
    return res.status(200).json({ configured: false, ok: true, demo: true });
  }

  try {
    var { error } = await db.from('lead').insert({
      email: email,
      source: String(body.source || 'guide').slice(0, 20)
    });
    if (error) { throw error; }
    return res.status(200).json({ configured: true, ok: true });
  } catch (err) {
    console.error('[lead]', err && err.message);
    return res.status(500).json({ error: 'Failed to save' });
  }
};
