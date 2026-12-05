/*
 * /api/auth-signup.js — 注册（服务端用 service role 创建用户，自动确认邮箱）
 * 绕过 Supabase "Confirm email" 开关：无论后台开没开，注册即确认、可直接登录。
 * POST { email, password } → { ok: true } 或 { error, code }
 */
'use strict';
var supabase = require('../lib/supabase.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var body = req.body || {};
  var email = String(body.email || '').trim().toLowerCase();
  var password = String(body.password || '');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Valid email required' });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  var db = supabase.getClient();
  if (!db) { return res.status(503).json({ error: 'Not configured' }); }

  try {
    var r = await db.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true
    });
    if (r && r.error) {
      var msg = r.error.message || '';
      if (/already|registered|exists|duplicate|unique/i.test(msg)) {
        return res.status(409).json({ error: 'This email is already registered. Please sign in instead.', code: 'exists' });
      }
      throw r.error;
    }
    return res.status(200).json({ ok: true, email: email });
  } catch (err) {
    console.error('[auth-signup]', err && err.message);
    return res.status(500).json({ error: 'Signup failed. Please try again.' });
  }
};
