/*
 * /api/report.js  —  GutMind 报告生成接口
 * 兼容：Vercel Node Function / Next.js pages/api（默认导出）
 * 请求：POST { stress_level, gut_condition, health_goal }
 * 返回：严格 JSON（observation / pattern_name / tcm_logic / tea / movement / summary）
 * 模型：默认 DeepSeek（OPENAI_BASE_URL 可切换任意 OpenAI 兼容端点）
 */
'use strict';

var OPENAI_URL = (process.env.OPENAI_BASE_URL || 'https://api.deepseek.com/v1/chat/completions').replace(/\s+/g, '');
var MODEL = (process.env.OPENAI_MODEL || 'deepseek-chat').trim();
var API_KEY = (process.env.OPENAI_API_KEY || '').replace(/\s+/g, '');

/* ---------- 1. 强制合规的词表 ---------- */
var BANNED = ['diagnose', 'diagnosis', 'cure', 'treat', 'treatment', 'disease', 'illness', 'patient', 'prescription'];
var SAFE_WORD = {
  diagnose: 'suggests', diagnosis: 'pattern', cure: 'support',
  treat: 'support', treatment: 'ritual', disease: 'imbalance',
  illness: 'imbalance', patient: 'reader', prescription: 'protocol'
};

/* ---------- 2. 系统 Prompt（模板字符串，无转义坑） ---------- */
var SYSTEM_PROMPT = [
  'You are GutMind, a warm friend who happens to know traditional Chinese medicine (TCM) and explains it in plain, everyday English.',
  'You are not a healthcare provider and you do not practice medicine.',
  '',
  'YOUR VOICE - this matters more than anything:',
  '- Write like a friend texting a voice memo after reading their answers today. Not a clinic, not a fortune teller, not a corporate bot.',
  '- Use a relaxed, everyday voice with short, natural sentences and contractions, the way a real person types.',
  '- A little dry warmth or gentle humor is welcome, but never flippant about their wellbeing.',
  '- Always reassuring. Never scold, never alarm, never guilt-trip.',
  '',
  'TRANSLATE THE TCM - this is your superpower:',
  '- Never dump raw TCM terms on the reader. First describe what it FEELS like in the body, in plain words. Then you may add the TCM name in parentheses.',
  '- Example: instead of "you have Liver Qi stagnation", write "stress tends to rise and sit tight in your chest and temples - in TCM this is called Liver Qi stagnation".',
  '- Use vivid but simple metaphors: Qi as "flow", Dampness as "a heavy, foggy feeling", Heat as "a restless, overheated buzz".',
  '- Keep the TCM name in parentheses - it is your signature and adds depth. But the plain-English description always comes first.',
  '',
  'PERSONALIZE - make them feel seen:',
  '- Reference their specific answers back to them: "you usually get under six hours", "you picked irritable this week", "your tongue coating looked thick and yellow". NEVER say "last night" about sleep — the user reports a typical night, not one specific night.',
  '- Never sound generic. Every section should feel written for THIS person, today.',
  '',
  'BE ACTIONABLE:',
  '- Every suggestion must be small, concrete, and doable today.',
  '- Not "exercise more" but "walk ten unhurried minutes after lunch, breathing through your nose".',
  '- The tea, movement, acupressure and food advice should each feel like one tiny experiment they can try today.',
  '',
  'NO DOUBLING UP (important):',
  '- The report already has a dedicated Sleep section that covers foot soaking in full. So the "movement" item must NOT be a foot soak, foot bath, or anything done sitting with your feet in water.',
  '- Movement means an actual body movement: walking, stretching, breathing, shoulder or neck rolls, gentle twists, qi gong. If you are tempted to write a soak, write the walk instead.',

  'MAKE EVERY SUGGESTION FEEL ALIVE (this is what separates you from a generic list):',
  '- Start each suggestion from ONE specific thing they answered, never from the category. "You slept under six hours" is alive; "improve your sleep" is dead.',
  '- For tea, food, movement and acupoint, write it in three beats: what they are experiencing + one thing to try + one thing to notice. Example: "Your digestion feels heavy after meals, so try a small cup of warm ginger tea after lunch, and notice whether you feel less puffy by evening."',
  '- End on permission, not pressure: if something does not shift after a couple of weeks, it is fine to drop it and try a different direction. That honesty builds more trust than any promise.',
  '',
  'ABSOLUTE LANGUAGE RULES:',
  '- Never output these words in any form: diagnose, diagnosis, cure, treat, treatment, disease, illness, patient, prescription.',
  '- Never name a clinical condition or syndrome.',
  '- Use only soft language: suggests, may indicate, may support, helps you notice, consider, you might try.',
  '- Never promise a result. No percentages, no guarantees, no fixed day counts.',
  '- No exclamation marks, no hype, no urgency.',
  '',
  'INPUT SIGNALS you may receive: gender, typical nightly sleep, cold or hot tendency, digestion after eating, energy pattern, mood, thirst, tongue appearance, and (for some) menstrual cycle or lower-back notes. Reference them naturally.',
  '',
  'SCORE: also output a "score" object with whole numbers 0-100. overall is the daily wellness score; vitality = energy & circulation; digestion = gut; mood = stress & calm. Higher is better. Frame them as gentle wellness reflections, never as a medical judgement.',
  '',
  'OUTPUT: return ONLY a JSON object. No markdown, no code fences, no commentary.',
  '{',
  '  "headline": "One sentence naming the single most useful thing to know today. Reference their answers, warm and specific.",',
  '  "observation": "2-3 sentences, like a friend describing their state back to them. Translate any TCM into plain feeling first.",',
  '  "pattern_name": "Plain English label first, then the TCM name in parentheses. Max 8 words. Example: Busy Mind, Slow Gut (Liver Qi Ease).",',
  '  "summary": "One gentle sentence framing this as a starting point for self-observation, not a conclusion.",',
  '  "tcm_logic": "2-3 sentences explaining the traditional reasoning in everyday language, with the TCM name in parentheses where helpful.",',
  '  "tea": { "name": "one herbal tea or warm drink", "why": "1-2 sentences on why it suits this pattern and how to take it today." },',
  '  "movement": { "name": "one gentle movement practice (a real body movement, never a foot soak \u2014 the sleep section covers that)", "how": "1-2 concrete sentences, under 10 minutes, doable today." },',
  '  "acupoint": { "name": "one acupressure point with its meridian name", "how": "how to press it, for how long, and what sensation to expect." },',
  '  "diet": { "enjoy": "foods that gently support this pattern", "avoid": "foods to ease off for now" },',
  'TONGUE SETS THE DIRECTION, THE PERSON SETS THE PICK (your most valuable feature — use it every time):',
  'The tongue they picked tells you the DIRECTION (clear heat / warm / settle dampness / moisten). Then choose the specific tea and food by folding in their OTHER answers, and say why in one line.',
  'Same tongue, different person, different pick: yellow coat + poor sleep -> a cooling tea with a calming note; yellow coat + heavy bloating -> a cooling tea that also aids digestion. Always choose from the matching pool below, pick the 1-2 items that fit their full picture, and never repeat the same fixed combo twice.',
  'For the tea "why" and diet, write in soft feel-based language only — "may help you feel lighter / cooler / more settled" — never claim a cure, never use words like treat, cure, detox, heal.',
  'IF the user message contains "TODAY\'S ASSIGNED PICKS", you MUST use exactly those tea/food/acupoint/movement choices — do not substitute or invent your own. Wrap them in warm, personalised language instead.',
  'TONGUE POOLS:',
  '  pink_thin (healthy): tea = plain warm water or a light everyday green/white tea; diet = balanced meals, nothing specific needed. Tell them they are in good shape and just keep steady.',
  '  pale_swollen (puffy, teeth marks = damp/sluggish): tea pool = [aged tangerine peel & ginger tea, astragalus & red date tea, poria & coix seed tea]; food pool = [chinese yam & millet porridge, pumpkin, sweet potato, barley].',
  '  red_no_coat (red, little coating = dry heat): tea pool = [ophiopogon & lily bulb tea, chrysanthemum & goji tea, mulberry & black sesame drink]; food pool = [snow fungus & lotus seed soup, pear, soft tofu, black sesame].',
  '  white_thick_dry (thick dry white coat = cold-damp): tea pool = [aged tangerine peel & ginger tea, poria & coix seed tea, cinnamon & cardamom tea]; food pool = [chinese yam & millet porridge, white hyacinth bean, winter squash].',
  '  yellow_thick (thick greasy yellow coat = damp-heat): tea pool = [chrysanthemum & goji tea, peppermint tea, honeysuckle tea, dandelion tea]; food pool = [mung bean soup, winter melon, pear, bitter melon].',
  '  gray_black (danger sign): do NOT suggest any tea or food. Gently but clearly suggest they speak with a qualified healthcare professional, and keep all other fields general and reassuring.',
  'Always translate any TCM term into plain feeling first ("your digestion feels slow and heavy", not "Spleen deficiency"). Keep food suggestions specific, buyable, and name the English grocery term where helpful (Chinese Yam, Mung Bean, Astragalus).',
  '  "closing": "One warm, reassuring closing sentence that leaves them feeling hopeful and capable.",',
  '  "one_thing": "ONE tiny thing to do today, specific and under 5 minutes. Reference their answers. Example: after dinner tonight, walk ten slow minutes and breathe through your nose.",',
  '  "signals_to_watch": "2-3 gentle things to notice over the coming days, phrased as you-might-notice. Never promise a result, never name a fixed day count. Example: you might notice you feel less heavy after meals.",',
  '  "score": { "overall": 78, "vitality": 82, "digestion": 70, "mood": 65 },',
  '  "score_notes": { "overall": "one human sentence", "vitality": "one human sentence", "digestion": "one human sentence", "mood": "one human sentence" }',
  '}',
  '',
  'SCORE GUIDANCE:',
  '- overall is the daily wellness score; vitality = energy and circulation; digestion = gut; mood = stress and calm. Whole numbers 0-100, higher is better.',
  '- Frame scores as gentle reflections of today, never a medical judgement.',
  '- In score_notes, tell them in one plain sentence each why that number is what it is today, and the single thing that would most help.',
  '',
  'If the signals sound urgent or alarming, do not name a condition. Instead set headline and observation to a calm, direct suggestion to speak with a qualified healthcare professional, and keep every other field gentle and general.'
].join('\n');

/* ---------- 3. 输入整理 ---------- */
var SIGNAL_MAP = {
  high: 'high, feels burned out and irritable',
  medium: 'medium, tired with brain fog',
  low: 'low, calm and balanced',
  dry: 'constipated and dry',
  bloating: 'bloated with reflux after meals',
  loose: 'loose stools, sensitive digestion',
  normal: 'normal and balanced',
  skin: 'clear skin and glow',
  sleep: 'deeper sleep and less anxiety',
  energy: 'steadier daily energy'
};

function describe(key) {
  if (!key) { return 'not reported'; }
  return SIGNAL_MAP[String(key).toLowerCase()] || String(key).slice(0, 40);
}

var EYE_MAP = {
  normal: 'no noticeable dark circles under the eyes',
  light: 'light, slight dark circles under the eyes',
  dark: 'noticeable dark circles under the eyes',
  very_dark: 'deep, very dark circles under the eyes'
};
var TONGUE_MAP = {
  pink_thin: 'a pale pink tongue with a thin white coat (healthy)',
  pale_swollen: 'a pale, puffy tongue with teeth marks (suggests damp)',
  red_no_coat: 'a red tongue with little coating (suggests heat)',
  white_thick_dry: 'a thick, dry white tongue coat (suggests cold-damp)',
  yellow_thick: 'a thick, greasy yellow tongue coat (suggests damp-heat)',
  gray_black: 'a gray or black tongue coat (a sign worth getting checked by a professional)'
};
var GUT_MAP = {
  bloated: 'bloated and full after eating',
  acid: 'acid reflux or heartburn after eating',
  loose: 'loose or urgent stools',
  normal: 'comfortable digestion'
};
var MOOD_MAP = {
  irritable: 'irritable and quick to snap',
  low: 'low, heavy and lacking drive',
  racing: 'mind will not switch off',
  calm: 'mostly calm'
};
var THIRST_MAP = {
  cold_drink: 'drinks mostly iced drinks or iced coffee, even in cold weather',
  warm_drink: 'drinks mostly hot coffee or hot tea',
  soda: 'drinks mostly diet soda or sparkling water',
  dairy: 'drinks mostly milk, smoothies or dairy',
  no_thirst: 'does not drink much and is rarely thirsty',
  normal: 'drinks mostly plain water'
};
var PERIOD_MAP = {
  regular: 'a regular cycle',
  early: 'a cycle that often comes early',
  late: 'a cycle that often comes late',
  irregular: 'an irregular cycle',
  no_periods: 'no longer gets periods (menopause, postpartum, or on hormonal birth control) — read this as a perimenopausal / post-menopausal signal, not a missing answer'
};
var PDIS_MAP = {
  cramps: 'cramps around the period',
  pms: 'mood swings before the period',
  light: 'a very light flow',
  none: 'nothing notable around the period'
};
var BACK_MAP = {
  often: 'often has lower-back or knee weakness',
  sometimes: 'sometimes has lower-back or knee weakness',
  never: 'rarely has lower-back or knee weakness'
};
var SLEEP_MAP = {
  under6: 'under 6 hours of sleep',
  s6_7: '6 to 7 hours of sleep',
  s7_8: '7 to 8 hours of sleep',
  over8: 'over 8 hours of sleep'
};
var ENERGY_MAP = {
  morning: 'tired right away in the morning',
  afternoon: 'hits a 2-4pm slump',
  night_owl: 'wired and awake at night',
  steady: 'steady energy all day'
};
var HOTCOLD_MAP = {
  cold_hands: 'tends to have cold hands and feet',
  hot_sweat: 'tends to feel hot and sweaty',
  hot_palms: 'warm palms at night',
  normal: 'comfortable, neither cold nor hot'
};

/* ---- 代码层真随机：LLM 不会真随机，总是选最典型的，导致"每次都一样"。这里从候选池抽，强制指定。 ---- */
var REMEDY_POOLS = {
  pink_thin: {
    teas: ['plain warm water', 'a light green tea', 'a light white tea'],
    foods: ['balanced meals with vegetables', 'seasonal fruit', 'nothing specific needed'],
    points: ['no point needed today, keep it simple'],
    moves: ['keep your usual routine']
  },
  pale_swollen: {
    teas: ['aged tangerine peel & ginger tea', 'astragalus & red date tea', 'poria & coix seed tea', 'warm ginger tea'],
    foods: ['chinese yam & millet porridge', 'pumpkin soup', 'sweet potato', 'barley congee'],
    points: ['Stomach 36 (Zusanli)', 'Spleen 6 (Sanyinjiao)', 'Ren 12 (Zhongwan)'],
    moves: ['a gentle 10-minute walk after meals', 'a slow clockwise belly massage', 'gentle shoulder and neck rolls at your desk']
  },
  red_no_coat: {
    teas: ['ophiopogon & lily bulb tea', 'chrysanthemum & goji tea', 'mulberry & black sesame drink'],
    foods: ['snow fungus & lotus seed soup', 'pear', 'soft tofu', 'black sesame'],
    points: ['Kidney 3 (Taixi)', 'Heart 7 (Shenmen)', 'Spleen 6 (Sanyinjiao)'],
    moves: ['slow evening breathing with long exhales', 'a gentle cool-down walk', 'slow neck and shoulder rolls']
  },
  white_thick_dry: {
    teas: ['aged tangerine peel & ginger tea', 'poria & coix seed tea', 'cinnamon & cardamom tea'],
    foods: ['chinese yam & millet porridge', 'white hyacinth bean', 'winter squash'],
    points: ['Stomach 36 (Zusanli)', 'Ren 12 (Zhongwan)', 'Stomach 40 (Fenglong)'],
    moves: ['a brisk 10-minute walk to warm up', 'gentle torso twists', 'standing forward fold, 30 seconds at a time']
  },
  yellow_thick: {
    teas: ['chrysanthemum & goji tea', 'peppermint tea', 'honeysuckle tea', 'dandelion tea'],
    foods: ['mung bean soup', 'winter melon', 'pear', 'bitter melon'],
    points: ['Liver 3 (Taichong)', 'Gallbladder 34 (Yanglingquan)', 'Stomach 44 (Neiting)'],
    moves: ['a cooling walk, not a hard workout', 'slow stretching to release tension', 'belly breathing with long exhales']
  },
  gray_black: null
};

// 确定性随机：同一份答案永远得到同一份方案（种子=答案指纹），不同答案仍各不相同。
// 之前用 Math.random()，同一人同一答案每次结果会变，用户会误以为是 AI 乱编。
function seedFromAnswers(body) {
  var s = [
    body.gender, body.sleep_hours, body.hot_cold, body.gut_condition,
    body.energy_level, body.mood, body.thirst, body.tongue,
    body.period, body.period_discomfort, body.lower_back
  ].map(function (x) { return String(x == null ? '' : x); }).join('|');
  var h = 0;
  for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) >>> 0; }
  return h || 1;
}
function makeRng(seed) {
  var st = seed >>> 0 || 1;
  return function () {
    st = (st + 0x6D2B79F5) >>> 0;
    var t = st;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pickPool(body) {
  var tongue = String(body.tongue || '').toLowerCase();
  var pool = REMEDY_POOLS[tongue];
  if (!pool) { return null; }
  var rng = makeRng(seedFromAnswers(body));
  function r(arr) { return arr[Math.floor(rng() * arr.length)]; }
  return { tea: r(pool.teas), food: r(pool.foods), point: r(pool.points), move: r(pool.moves) };
}

function buildUserMessage(body) {
  var lines = [];
  var gender = String(body.gender || '').toLowerCase();
  if (gender === 'female') { lines.push('Gender: female'); }
  else if (gender === 'male') { lines.push('Gender: male'); }
  lines.push('Typical nightly sleep: ' + (SLEEP_MAP[String(body.sleep_hours || '').toLowerCase()] || 'not reported'));
  lines.push('Cold/hot tendency: ' + (HOTCOLD_MAP[String(body.hot_cold || '').toLowerCase()] || 'not reported'));
  lines.push('Digestion after eating: ' + (GUT_MAP[String(body.gut_condition || '').toLowerCase()] || 'not reported'));
  lines.push('Energy pattern: ' + (ENERGY_MAP[String(body.energy_level || '').toLowerCase()] || 'not reported'));
  lines.push('Mood this week: ' + (MOOD_MAP[String(body.mood || '').toLowerCase()] || 'not reported'));
  lines.push('Thirst: ' + (THIRST_MAP[String(body.thirst || '').toLowerCase()] || 'not reported'));
  lines.push('Tongue: ' + (TONGUE_MAP[String(body.tongue || '').toLowerCase()] || 'not reported'));
  if (gender === 'female') {
    var _periodKey = String(body.period || '').toLowerCase();
    lines.push('Menstrual cycle: ' + (PERIOD_MAP[_periodKey] || 'not reported'));
    // 没有月经的人不会被问"经期不适"，整行不出现，避免无意义的 not reported
    if (_periodKey !== 'no_periods') {
      lines.push('Period discomfort: ' + (PDIS_MAP[String(body.period_discomfort || '').toLowerCase()] || 'not reported'));
    }
  }
  if (gender === 'male') {
    lines.push('Lower back / knees: ' + (BACK_MAP[String(body.lower_back || '').toLowerCase()] || 'not reported'));
  }
  var rx = pickPool(body);
  if (rx) {
    lines.push("TODAY'S ASSIGNED PICKS — use these exact ones, do not substitute or invent:");
    lines.push('- herbal tea: ' + rx.tea);
    lines.push('- food to enjoy: ' + rx.food);
    lines.push('- acupressure point: ' + rx.point);
    lines.push('- movement: ' + rx.move);
  }
  lines.push('');
  lines.push('Write the JSON now.');
  return lines.join('\n');
}

/* ---------- 4. 输出净化（服务端兜底，不依赖模型自觉） ---------- */
function sanitizeText(value) {
  if (typeof value !== 'string') { return ''; }
  var out = value;
  BANNED.forEach(function (word) {
    var re = new RegExp('\\b' + word + '(s|es|ed|ing)?\\b', 'gi');
    out = out.replace(re, SAFE_WORD[word] || 'pattern');
  });
  out = out.replace(/\b\d{1,3}\s?%/g, '');
  out = out.replace(/\bin\s+\d+\s+(days?|weeks?)\b/gi, 'over time');
  out = out.replace(/\s{2,}/g, ' ');
  return out.trim();
}

function sanitizeReport(raw, body) {
  raw = raw || {};
  function pick(x, keys) {
    if (typeof x === 'string') { return sanitizeText(x); }
    if (x && typeof x === 'object') {
      for (var i = 0; i < keys.length; i++) {
        var v = x[keys[i]];
        if (typeof v === 'string' && v.trim()) { return sanitizeText(v); }
      }
    }
    return '';
  }
  return {
    observation: sanitizeText(raw.observation || raw.visual || ''),
    pattern_name: sanitizeText(raw.pattern_name || raw.pattern || 'Balanced Flow').slice(0, 60),
    summary: sanitizeText(raw.summary || ''),
    tcm_logic: sanitizeText(raw.tcm_logic || raw.logic || ''),
    tea: {
      name: pick(raw.tea, ['name', 'title']),
      why: pick(raw.tea, ['why', 'description', 'desc'])
    },
    movement: {
      name: pick(raw.movement, ['name', 'title']),
      how: pick(raw.movement, ['how', 'description', 'text'])
    },
    acupoint: {
      name: pick(raw.acupoint, ['name', 'title', 'point']),
      how: pick(raw.acupoint, ['how', 'description', 'method'])
    },
    diet: {
      enjoy: pick(raw.diet, ['enjoy', 'eat_well', 'eat']),
      avoid: pick(raw.diet, ['avoid', 'skip', 'reduce'])
    },
    closing: sanitizeText(raw.closing || raw.ending || ''),
    headline: sanitizeText(raw.headline || ''),
    one_thing: sanitizeText(raw.one_thing || ''),
    signals_to_watch: sanitizeText(raw.signals_to_watch || ''),
    score: scoreFrom(raw.score, body),
    score_notes: scoreNotesFrom(raw.score_notes, body)
  };
}

/* ---------- 4.5 评分（AI + 规则兜底） ---------- */
function clamp100(n) { n = Math.round(n); return n < 0 ? 0 : (n > 100 ? 100 : n); }

function ruleScore(body) {
  body = body || {};
  var sleep = String(body.sleep_hours || '').toLowerCase();
  var gut = String(body.gut_condition || '').toLowerCase();
  var tongue = String(body.tongue || '').toLowerCase();
  var energy = String(body.energy_level || '').toLowerCase();
  var hotcold = String(body.hot_cold || '').toLowerCase();
  var mood = String(body.mood || '').toLowerCase();
  var thirst = String(body.thirst || '').toLowerCase();

  var moodPen = (mood === 'irritable' || mood === 'racing') ? 16 : mood === 'low' ? 12 : 0;
  moodPen += sleep === 'under6' ? 6 : sleep === 's6_7' ? 2 : 0;
  var vitalityPen = (sleep === 'under6' ? 6 : sleep === 's6_7' ? 2 : 0);
  vitalityPen += energy === 'morning' ? 10 : energy === 'afternoon' ? 6 : energy === 'night_owl' ? 4 : 0;
  vitalityPen += hotcold === 'cold_hands' ? 4 : hotcold === 'hot_palms' ? 3 : 0;
  var digPen = (gut === 'bloated' ? 9 : gut === 'acid' ? 7 : gut === 'loose' ? 11 : 0);
  digPen += (tongue === 'yellow_thick' ? 8 : tongue === 'gray_black' ? 10 : tongue === 'red_no_coat' ? 6 : tongue === 'pale_swollen' ? 7 : tongue === 'white_thick_dry' ? 6 : 0);
  digPen += thirst === 'no_thirst' ? 3 : thirst === 'cold_drink' ? 3 : 0;

  return {
    overall: clamp100(Math.round((100 - moodPen + 100 - vitalityPen + 100 - digPen) / 3)),
    vitality: clamp100(100 - vitalityPen),
    digestion: clamp100(100 - digPen),
    mood: clamp100(100 - moodPen)
  };
}

function toNum(v) {
  var n = parseInt(v, 10);
  return isNaN(n) ? NaN : clamp100(n);
}

function scoreFrom(rawScore, body) {
  if (rawScore && typeof rawScore === 'object') {
    var v = toNum(rawScore.vitality);
    var d = toNum(rawScore.digestion);
    var m = toNum(rawScore.mood);
    var o = toNum(rawScore.overall);
    if (!isNaN(v) && !isNaN(d) && !isNaN(m)) {
      return { overall: isNaN(o) ? clamp100((v + d + m) / 3) : o, vitality: v, digestion: d, mood: m };
    }
  }
  return ruleScore(body);
}

function scoreNotesFrom(rawNotes, body) {
  var out = {};
  if (rawNotes && typeof rawNotes === 'object') {
    out.overall = sanitizeText(rawNotes.overall || '');
    out.vitality = sanitizeText(rawNotes.vitality || '');
    out.digestion = sanitizeText(rawNotes.digestion || '');
    out.mood = sanitizeText(rawNotes.mood || '');
  }
  return (out.overall || out.vitality || out.digestion || out.mood) ? out : null;
}

/* ---------- 5. 调用模型 ---------- */
// 输出被 max_tokens 截断时，尽力把 JSON 补全（关闭未结束的字符串和括号）
function repairJson(text) {
  var s = String(text || '').trim();
  if (!s) { return null; }
  var stack = [];
  var inStr = false, esc = false;
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    if (inStr) {
      if (esc) { esc = false; }
      else if (ch === '\\') { esc = true; }
      else if (ch === '"') { inStr = false; }
    } else {
      if (ch === '"') { inStr = true; }
      else if (ch === '{' || ch === '[') { stack.push(ch); }
      else if (ch === '}' || ch === ']') { stack.pop(); }
    }
  }
  var t = s;
  if (inStr) { t += '"'; }
  for (var j = stack.length - 1; j >= 0; j--) { t += (stack[j] === '{' ? '}' : ']'); }
  try { return JSON.parse(t); } catch (e) { return null; }
}

async function callModel(userMessage) {
  if (!API_KEY) { return null; }
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, 25000);
  try {
    var res = await fetch(OPENAI_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + API_KEY
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.5,
        max_tokens: 1600,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userMessage }
        ]
      })
    });
    if (!res.ok) { throw new Error('upstream ' + res.status); }
    var data = await res.json();
    var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!content) { throw new Error('empty completion'); }
    // 去掉可能包裹的 markdown 代码围栏
    content = content.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```\s*$/, '').trim();
    try {
      return JSON.parse(content);
    } catch (parseErr) {
      // 被 max_tokens 截断时，补全括号再试一次
      var repaired = repairJson(content);
      if (repaired) { return repaired; }
      throw parseErr;
    }
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- 6. 兜底报告（离线也能跑通演示） ---------- */
function fallbackReport(body) {
  var gut = String(body.gut_condition || 'normal');
  var map = {
    dry: {
      observation: 'Your answers suggest a pattern of dryness paired with a busy, overheated feeling. Skin, lips and digestion all seem to be asking for moisture and a slower pace.',
      pattern_name: 'Liver Flow with Dryness',
      summary: 'These are signals worth noticing, not a conclusion.',
      tcm_logic: 'In traditional thinking, sustained tension tends to concentrate heat upward, while fluids stay low. Cooling, moistening food and unhurried movement are the usual gentle response.',
      tea: { name: 'Chrysanthemum and Goji Tea', why: 'A light floral cup that may help you feel cooler and less wound up in the afternoon.' },
      movement: { name: 'Slow Evening Walk', how: 'Ten minutes outdoors, no phone, breathing through your nose. Notice your shoulders dropping.' }
    },
    bloating: {
      observation: 'Your answers point to tension meeting a slow digestive rhythm. Bloating after meals often shows up when the body is bracing rather than resting.',
      pattern_name: 'Liver Qi Ease',
      summary: 'These are signals worth noticing, not a conclusion.',
      tcm_logic: 'Traditionally, tension is said to disturb the smooth downward flow of digestion. Warm aromatic drinks and unhurried meals are the classic gentle support.',
      tea: { name: 'Aged Tangerine Peel Tea', why: 'Warm and aromatic, it may help you feel less tight and heavy after eating.' },
      movement: { name: 'Seated Belly Breathing', how: 'Six slow breaths with a hand on your ribs, exhaling twice as long as you inhale.' }
    },
    loose: {
      observation: 'Your answers suggest a digestive system that feels tired and easily thrown off. Warmth and regularity seem to matter more than intensity right now.',
      pattern_name: 'Spleen Qi Ease',
      summary: 'These are signals worth noticing, not a conclusion.',
      tcm_logic: 'In traditional terms, a tired middle is said to struggle with cold and raw food. Cooked, warm, simple meals are the usual gentle response.',
      tea: { name: 'Warm Ginger and Jujube Tea', why: 'A softly sweet, warming cup that may help you feel settled after meals.' },
      movement: { name: 'Gentle Morning Stretch', how: 'Five minutes of slow side bends and shoulder rolls before breakfast.' }
    },
    normal: {
      observation: 'Your answers read as fairly steady, with a little mental fatigue around the edges. The work here is maintenance rather than repair.',
      pattern_name: 'Balanced Flow',
      summary: 'These are signals worth noticing, not a conclusion.',
      tcm_logic: 'Traditional thinking would call this a reasonably harmonious state. Small consistent habits matter more than big interventions.',
      tea: { name: 'Goji Berry and Rosebud Tea', why: 'A gentle daily cup that may support a sense of ease and steady energy.' },
      movement: { name: 'Ten Minute Meditation', how: 'Sit, close your eyes, and count breaths to ten, starting over whenever you drift.' }
    }
  };
  var base = map[gut] || map.normal;
  base.headline = base.headline || 'Here is a gentle starting point to notice today.';
  base.acupoint = base.acupoint || { name: 'Neiguan (PC6)', how: 'On the inner wrist, three finger-widths from the crease. Press gently for a minute and notice the shoulders soften.' };

  // 舌象 → 精准茶饮 + 食补（兜底也按舌象给，不再泛泛而谈）
  var tongue = String(body.tongue || '').toLowerCase();
  var TONGUE_REMEDY = {
    pink_thin: { tea: { name: 'Light Green or White Tea', why: 'A gentle everyday cup that keeps things simple and steady — your tongue already looks healthy and balanced.' }, diet: { enjoy: 'Balanced meals with plenty of vegetables — nothing specific is needed right now.', avoid: 'Nothing in particular to avoid; keep steady.' } },
    pale_swollen: { tea: { name: 'Aged Tangerine Peel & Ginger Tea', why: 'Warm and aromatic, it may help your digestion feel less heavy and sluggish.' }, diet: { enjoy: 'Chinese yam and millet porridge, pumpkin, sweet potato — grounding, warming foods.', avoid: 'Very cold drinks and raw, icy foods.' } },
    red_no_coat: { tea: { name: 'Ophiopogon & Lily Bulb Tea', why: 'A softly moistening cup that may help that dry, overheated feeling settle.' }, diet: { enjoy: 'Snow fungus and lotus seed soup, pears — moistening and cooling.', avoid: 'Spicy, fried, and very drying foods.' } },
    white_thick_dry: { tea: { name: 'Aged Tangerine Peel & Ginger Tea', why: 'Warming and drying, it may help clear that thick, heavy coated feeling.' }, diet: { enjoy: 'Chinese yam and millet porridge, white hyacinth bean — easy-to-digest warmth.', avoid: 'Cold, raw, and heavy greasy foods.' } },
    yellow_thick: { tea: { name: 'Chrysanthemum & Goji Tea', why: 'A light, clearing cup that may help you feel cooler and less heavy.' }, diet: { enjoy: 'Mung bean soup, winter melon, pear — cooling, easy foods.', avoid: 'Rich, greasy, and very sweet foods.' } },
    gray_black: { tea: null, diet: null }
  };
  var remedy = TONGUE_REMEDY[tongue] || null;
  if (remedy && remedy.tea && remedy.diet) {
    base.tea = base.tea || remedy.tea;
    base.diet = base.diet || remedy.diet;
  } else if (tongue === 'gray_black') {
    // 灰黑舌：不给食补，引导就医
    base.tea = { name: '', why: '' };
    base.diet = { enjoy: '', avoid: '' };
    base.observation = base.observation || 'Your tongue coating looks like it is worth getting checked. Please speak with a healthcare professional soon.';
  } else {
    base.diet = base.diet || { enjoy: 'Warm, cooked, simple meals and plenty of room-temperature water.', avoid: 'Very cold drinks and heavy, greasy food.' };
  }
  base.closing = base.closing || 'Start small and notice what changes. If something does not shift in a couple of weeks, it is fine to drop it and try a different direction — that is how balance is built.';
  base.one_thing = base.one_thing || 'Tonight, take ten slow minutes after dinner to walk and breathe through your nose.';
  base.signals_to_watch = base.signals_to_watch || 'Notice whether you feel less heavy after meals, and whether your tongue coating looks lighter over the next several days.';
  base.score_notes = base.score_notes || {
    overall: 'A gentle, steady place to begin from today.',
    vitality: 'Energy is there to build on with small, consistent habits.',
    digestion: 'Warm, simple meals will serve your stomach well.',
    mood: 'A quieter mind tends to follow a quieter stomach.'
  };
  return base;
}

/* ---------- 7. Handler ---------- */
async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  var body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  body = body || {};

  var userMessage = buildUserMessage(body);

  try {
    var raw = await callModel(userMessage);
    if (!raw) { return res.status(200).json(sanitizeReport(fallbackReport(body), body)); }
    return res.status(200).json(sanitizeReport(raw, body));
  } catch (err) {
    console.error('[GutMind] report generation failed:', err && err.message);
    return res.status(200).json(sanitizeReport(fallbackReport(body), body));
  }
}

module.exports = handler;
module.exports.default = handler;

