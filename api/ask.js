/*
 * /api/ask.js — AI 追问（每天免费 2 次，服务端强制额度）
 * GET  → 返回今日剩余额度（需登录）
 * POST → { question } 返回 { answer, remaining }（需登录）
 * 未配 Supabase/DeepSeek 时返回 demo 占位，不落库、不扣额度。
 */
'use strict';
var supabase = require('../lib/supabase.js');

var OPENAI_URL = (process.env.OPENAI_BASE_URL || 'https://api.deepseek.com/v1/chat/completions').replace(/\s+/g, '');
var MODEL = (process.env.OPENAI_MODEL || 'deepseek-chat').trim();
var API_KEY = (process.env.OPENAI_API_KEY || '').replace(/\s+/g, '');
var LIMIT = 2;
var PREMIUM_LIMIT = 100;

var BANNED = ['diagnose', 'diagnosis', 'cure', 'treat', 'treatment', 'disease', 'illness', 'patient', 'prescription'];
var SAFE = { diagnose: 'suggests', diagnosis: 'pattern', cure: 'support', treat: 'support', treatment: 'ritual', disease: 'imbalance', illness: 'imbalance', patient: 'reader', prescription: 'protocol' };

var SYSTEM = [
  'You are GutMind, a calm wellness guide drawing on traditional Chinese medicine food and lifestyle wisdom.',
  'You are not a healthcare provider and you do not practice medicine.',
  'NEVER use these words: diagnose, diagnosis, cure, treat, treatment, disease, illness, patient, prescription.',
  'Use only soft language: suggests, may support, helps you notice, consider, you might try.',
  'No promises, no percentages, no guarantees. Plain, warm, conversational tone.',
  'Reply in the same language the user writes in. If they ask in Chinese, answer in Chinese. If they ask in English, answer in English.',
  'Answer their single follow-up question in 2-4 sentences. Never name a clinical condition.',
  'If the question sounds urgent or alarming, gently suggest speaking with a qualified healthcare professional and keep the rest general.',
  "Sound like a warm, down-to-earth friend texting back - not a clinic, not a fortune teller, not a corporate bot.",
  "Use contractions (you're, it's, don't) and everyday phrasing. A little dry warmth is welcome.",
  "When their day's signals are provided, quietly tie your answer to them - acknowledge how they're feeling today instead of sounding generic.",
  "Keep it specific to THEM, not a generic wellness article."
].join('\n');

function sanitize(text) {
  if (typeof text !== 'string') { return ''; }
  var out = text;
  BANNED.forEach(function (w) {
    out = out.replace(new RegExp('\\b' + w + '(s|es|ed|ing)?\\b', 'gi'), SAFE[w] || 'pattern');
  });
  out = out.replace(/\b\d{1,3}\s?%/g, '');
  out = out.replace(/\s{2,}/g, ' ');
  return out.trim();
}

function buildUserMessage(q, ctx) {
  var lines = [];
  var hasCtx = !!(ctx && (ctx.stress || ctx.gut || ctx.goal || ctx.pattern || ctx.summary));
  if (hasCtx) {
    lines.push('What they told us about today (use it to stay personal and relevant - do not repeat it back word-for-word):');
    if (ctx.stress) { lines.push('- Stress today: ' + String(ctx.stress).slice(0, 40)); }
    if (ctx.gut) { lines.push('- Gut comfort today: ' + String(ctx.gut).slice(0, 40)); }
    if (ctx.goal) { lines.push('- Wellness goal: ' + String(ctx.goal).slice(0, 40)); }
    if (ctx.pattern) { lines.push('- Report pattern: ' + String(ctx.pattern).slice(0, 60)); }
    if (ctx.summary) { lines.push('- Report summary: ' + String(ctx.summary).slice(0, 120)); }
    lines.push('');
  }
  lines.push('Their follow-up question: ' + String(q).slice(0, 500));
  return lines.join('\n');
}

async function callAI(question, ctx) {
  if (!API_KEY) { return ''; }
  var resp = await fetch(OPENAI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + API_KEY },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.7,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: buildUserMessage(question, ctx) }
      ]
    })
  });
  if (!resp.ok) { throw new Error('AI upstream ' + resp.status); }
  var data = await resp.json();
  var text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!text) { throw new Error('AI empty response'); }
  return sanitize(text);
}

function todayKey() {
  var d = new Date();
  function p(n) { return n < 10 ? '0' + n : '' + n; }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

async function readUsed(db, userId) {
  var r = await db.from('ask_usage').select('used').eq('user_id', userId).eq('ask_date', todayKey()).maybeSingle();
  return (r && r.data && typeof r.data.used === 'number') ? r.data.used : 0;
}

async function writeUsed(db, userId, newUsed) {
  var r = await db.from('ask_usage').select('used').eq('user_id', userId).eq('ask_date', todayKey()).maybeSingle();
  if (r && r.data) {
    await db.from('ask_usage').update({ used: newUsed }).eq('user_id', userId).eq('ask_date', todayKey());
  } else {
    await db.from('ask_usage').insert({ user_id: userId, ask_date: todayKey(), used: newUsed });
  }
}

async function authUser(db, req) {
  var token = (req.headers && req.headers.authorization ? req.headers.authorization : '').replace(/^Bearer\s+/i, '');
  if (!token) { return null; }
  try {
    var d = await db.auth.getUser(token);
    return (d && d.data && d.data.user) ? d.data.user : null;
  } catch (e) { return null; }
}

async function isPremiumUser(db, userId) {
  try {
    var { data: sub } = await db.from('subscription').select('*').eq('user_id', userId).maybeSingle();
    if (!sub) { return false; }
    var now = Date.now();
    var status = String(sub.status || '').toLowerCase();
    var periodEnd = sub.current_period_end ? new Date(sub.current_period_end).getTime() : 0;
    // 正式订阅：有周期结束时间且已过 -> 不再算会员（与 api/subscription.js 判定一致）
    if (status === 'active') { return !(periodEnd && periodEnd <= now); }
    // 试用：必须在有效期内，过期即不再算会员
    if (status === 'trial' || status === 'trialing') {
      return !!(sub.trial_ends_at && new Date(sub.trial_ends_at).getTime() > now);
    }
    // pending / cancelled / expired 等：不解锁
    return false;
  } catch (e) { return false; }
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    var db0 = supabase.getClient();
    if (!db0) { return res.status(200).json({ configured: false, limit: LIMIT, remaining: LIMIT, demo: true }); }
    var user0 = await authUser(db0, req);
    if (!user0) { return res.status(401).json({ error: 'Not authenticated' }); }
    var used0 = await readUsed(db0, user0.id);
    var premium0 = await isPremiumUser(db0, user0.id);
    var limit0 = premium0 ? PREMIUM_LIMIT : LIMIT;
    return res.status(200).json({ configured: true, limit: limit0, remaining: Math.max(0, limit0 - used0), premium: premium0 });
  }

  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var body = req.body || {};
  var q = String(body.question || '').trim();
  if (!q) { return res.status(400).json({ error: 'Question required' }); }

  var db = supabase.getClient();
  if (!db) {
    return res.status(200).json({
      configured: false, demo: true, limit: LIMIT, remaining: LIMIT,
      answer: 'Sign in and connect the AI key to get a personalized answer. For now: a warm drink and a short walk after meals are two of the gentlest places to start.'
    });
  }

  var user = await authUser(db, req);
  if (!user) { return res.status(401).json({ error: 'Not authenticated' }); }

  var used = await readUsed(db, user.id);
  var premium = await isPremiumUser(db, user.id);
  var effLimit = premium ? PREMIUM_LIMIT : LIMIT;
  if (used >= effLimit) { return res.status(429).json({ error: 'limit', limit: effLimit, remaining: 0 }); }

  var answer;
  try { answer = await callAI(q, body.context || null); } catch (e) { console.error('[ask]', e.message); }
  if (!answer) {
    return res.status(200).json({ configured: true, limit: effLimit, remaining: Math.max(0, effLimit - used), answer: 'I could not reach the AI right now. Please try again in a moment.' });
  }

  var newUsed = used + 1;
  try { await writeUsed(db, user.id, newUsed); } catch (e) { console.error('[ask][write]', e.message); }

  return res.status(200).json({ configured: true, limit: effLimit, remaining: Math.max(0, effLimit - newUsed), answer: answer });
};
