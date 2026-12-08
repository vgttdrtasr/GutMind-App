/*
 * /api/auth-signup.js — 注册（服务端用 service role 创建用户并标记邮箱已确认）
 *
 * 为什么这么做：
 * Supabase 免费版自带发信服务额度极小（每小时几封），开启"Confirm email"后
 * 新用户注册会在第 3 个人左右开始报 "email rate limit exceeded"，
 * 拉真人测试时直接卡死。等接入自有 SMTP（如 Brevo）后，可以改回走确认邮件流程。
 *
 * POST { email, password } → { ok: true } 或 { error, code }
 */
'use strict';
var supabase = require('../lib/supabase.js');

// 明显的一次性邮箱域名（可继续补充）
var BLOCKED_DOMAINS = [
  'mailinator.com', 'guerrillamail.com', '10minutemail.com', 'temp-mail.org',
  'throwawaymail.com', 'yopmail.com', 'sharklasers.com', 'getnada.com',
  'trashmail.com', 'tempmail.com'
];

function isBlockedDomain(email) {
  var domain = String(email).split('@')[1] || '';
  domain = domain.toLowerCase();
  for (var i = 0; i < BLOCKED_DOMAINS.length; i++) {
    if (domain === BLOCKED_DOMAINS[i] || domain.slice(-(BLOCKED_DOMAINS[i].length + 1)) === '.' + BLOCKED_DOMAINS[i]) {
      return true;
    }
  }
  return false;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var body = req.body || {};
  var email = String(body.email || '').trim().toLowerCase();
  var password = String(body.password || '');

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.', code: 'invalid_email' });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.', code: 'weak_password' });
  }
  if (isBlockedDomain(email)) {
    return res.status(400).json({ error: 'Please use a permanent email address, not a temporary one.', code: 'disposable' });
  }

  var db = supabase.getClient();
  if (!db) { return res.status(503).json({ error: 'Not configured', code: 'not_configured' }); }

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
      if (/rate limit|too many/i.test(msg)) {
        return res.status(429).json({ error: 'Too many attempts. Please try again in a few minutes.', code: 'rate_limit' });
      }
      console.error('[auth-signup] createUser:', msg);
      return res.status(400).json({ error: 'Could not create the account. Please try again.', code: 'create_failed' });
    }
    return res.status(200).json({ ok: true, email: email });
  } catch (err) {
    console.error('[auth-signup]', err && err.message);
    return res.status(500).json({ error: 'Signup failed. Please try again.', code: 'server_error' });
  }
};
