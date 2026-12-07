/*
 * /api/diag.js — 只读诊断（不泄露完整密钥）
 */
'use strict';

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  var RAW_KEY = process.env.OPENAI_API_KEY || '';
  var URL = (process.env.OPENAI_BASE_URL || 'https://api.deepseek.com/v1/chat/completions').replace(/\s+/g, '');
  var MODEL = (process.env.OPENAI_MODEL || 'deepseek-chat').trim();
  var KEY = RAW_KEY.replace(/\s+/g, '');

  var out = {
    codeTag: 'hardened-2a926bf',
    keyPresent: !!RAW_KEY,
    keyLenRaw: RAW_KEY.length,
    keyLenClean: KEY.length,
    hadWhitespace: RAW_KEY.length !== KEY.length,
    keyLooksValid: /^sk-[A-Za-z0-9]{10,}$/.test(KEY),
    model: MODEL,
    url: URL
  };

  if (!KEY) {
    out.ping = 'skipped: no key';
    return res.status(200).json(out);
  }

  try {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 20000);
    var r = await fetch(URL, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + KEY },
      body: JSON.stringify({ model: MODEL, max_tokens: 5, messages: [{ role: 'user', content: 'hi' }] })
    });
    clearTimeout(timer);
    var txt = await r.text();
    out.ping = 'HTTP ' + r.status;
    out.pingBody = txt.slice(0, 200);
  } catch (e) {
    out.ping = 'ERR ' + (e && e.message);
  }

  return res.status(200).json(out);
};
