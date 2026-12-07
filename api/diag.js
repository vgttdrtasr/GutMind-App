/*
 * /api/diag.js — 只读诊断（不泄露完整密钥）
 * ?mode=report  会按 report.js 的方式真实调用一次模型，返回上游状态与解析结果
 */
'use strict';

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  var RAW_KEY = process.env.OPENAI_API_KEY || '';
  var URL = (process.env.OPENAI_BASE_URL || 'https://api.deepseek.com/v1/chat/completions').replace(/\s+/g, '');
  var MODEL = (process.env.OPENAI_MODEL || 'deepseek-chat').trim();
  var KEY = RAW_KEY.replace(/\s+/g, '');
  var mode = (req.query && req.query.mode) || '';

  var out = {
    codeTag: 'diag-2-report-mode',
    keyPresent: !!RAW_KEY,
    keyLen: KEY.length,
    keyLooksValid: /^sk-[A-Za-z0-9]{10,}$/.test(KEY),
    model: MODEL,
    url: URL,
    mode: mode || 'basic'
  };

  if (!KEY) { out.error = 'no key'; return res.status(200).json(out); }

  var messages = [{ role: 'user', content: 'hi' }];
  var maxTokens = 5;

  if (mode === 'report') {
    // 复刻 report.js 的真实调用参数
    var report = require('./report.js');
    var prompt = report.__SYSTEM_PROMPT || '';
    messages = [
      { role: 'system', content: prompt },
      { role: 'user', content: 'A 34 year old woman. Sleep 5-6 hours. Feels cold. Bloating after meals. Low energy. Irritable. Not thirsty. Yellow greasy tongue coat.' }
    ];
    maxTokens = 700;
    out.promptLen = prompt.length;
  }

  try {
    var r = await fetch(URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + KEY },
      body: JSON.stringify({ model: MODEL, temperature: 0.5, max_tokens: maxTokens, messages: messages })
    });
    out.upstreamStatus = r.status;
    var txt = await r.text();
    out.upstreamLen = txt.length;

    if (!r.ok) {
      out.upstreamBody = txt.slice(0, 400);
      return res.status(200).json(out);
    }

    var data;
    try { data = JSON.parse(txt); } catch (e) { out.error = 'outer json parse failed'; out.upstreamBody = txt.slice(0, 200); return res.status(200).json(out); }

    var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    out.finishReason = data && data.choices && data.choices[0] && data.choices[0].finish_reason;
    out.contentLen = content ? content.length : 0;
    out.contentTail = content ? content.slice(-120) : '';

    if (!content) { out.error = 'empty content'; return res.status(200).json(out); }

    var cleaned = content.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```\s*$/, '').trim();
    try {
      JSON.parse(cleaned);
      out.parseOk = true;
    } catch (e) {
      out.parseOk = false;
      out.parseError = e.message;
      out.contentHead = content.slice(0, 300);
    }
  } catch (e) {
    out.error = 'fetch failed: ' + (e && e.message);
  }

  return res.status(200).json(out);
};
