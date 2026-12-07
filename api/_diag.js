/*
 * /api/_diag.js — 只读诊断（不泄露密钥）
 * 用途：确认 Vercel 环境变量是否生效 + DeepSeek 是否可调通
 */
'use strict';

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  var RAW_KEY = process.env.OPENAI_API_KEY || '';
  var URL = (process.env.OPENAI_BASE_URL || 'https://api.deepseek.com/v1/chat/completions').replace(/\s+/g, '');
  var MODEL = (process.env.OPENAI_MODEL || 'deepseek-chat').trim();
  var KEY = RAW_KEY.replace(/\s+/g, '');

  var out = {
    keyPresent: !!RAW_KEY,
    keyLenRaw: RAW_KEY.length,
    keyLenClean: KEY.length,
    hadWhitespace: RAW_KEY.length !== KEY.length,
    keyPrefix: KEY ? KEY.slice(0, 3) : '',
    keySuffix: KEY ? KEY.slice(-4) : '',
    model: MODEL,
    url: URL,
    commitTag: 'hardened-2a926bf'
  };

  // 真调一次 DeepSeek（只要 5 个 token，几乎零成本）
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
    out.pingBody = txt.slice(0, 300);
  } catch (e) {
    out.ping = 'ERR ' + (e && e.message);
  }

  return res.status(200).json(out);
};
