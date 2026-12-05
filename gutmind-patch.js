/*!
 * GutMind · 外科手术式补丁 v1.0
 * 用法：在 index.html 的 </body> 之前加一行：
 *   <script src="gutmind-patch.js"></script>
 * 不改动任何现有 HTML 结构与 CSS 视觉，所有新增元素由本文件运行时注入。
 */
(function () {
  'use strict';
  if (window.__GM_PATCH__) { return; }
  window.__GM_PATCH__ = true;

  /* ================= 0. 工具 ================= */
  function $(id) { return document.getElementById(id); }
  function qs(s, r) { return (r || document).querySelector(s); }
  function qsa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function todayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function gapDays(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000); }
  function txt(id, v) { var el = $(id); if (el) { el.textContent = v; } }
  var store = {
    get: function (k, fb) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? fb : v; } catch (e) { return fb; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ================= 1. 样式（仅新增元素） ================= */
  var CSS = [
    '.gm-toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,16px);background:#003F3C;color:#fff;padding:14px 22px;border-radius:14px;font-size:14px;line-height:1.5;max-width:min(90vw,460px);text-align:center;box-shadow:0 14px 34px rgba(0,63,60,.28);opacity:0;pointer-events:none;transition:all .32s ease;z-index:9999}',
    '.gm-toast.gm-toast--show{opacity:1;transform:translate(-50%,0)}',
    '.gm-panda{display:flex;flex-direction:row;align-items:center;justify-content:center;gap:12px;margin:0 0 10px}',
    '.gm-panda svg{width:80px;height:80px;display:block;overflow:visible}',
    '.gm-panda:hover svg{animation:gmPerk .5s ease-in-out}',
    '.gm-panda .gm-panda-body{animation:gmBreathe 3.2s ease-in-out infinite}',
    '.gm-panda .gm-panda-blink{animation:gmBlink 4.4s infinite;transform-box:fill-box;transform-origin:center}',
    '.gm-panda .gm-panda-label{font-size:12.5px;color:#003F3C;font-weight:600;letter-spacing:.2px;text-align:left;line-height:1.4;max-width:180px}',
    '.gm-panda[data-state="hungry"] .gm-panda-label{color:#B45309}',
    '.gm-panda[data-state="full"] .gm-panda-label{color:#6B7280;font-weight:500}',
    '.gm-panda--eating .gm-panda-body{animation:gmNom .4s ease-in-out infinite}',
    '.gm-panda--excited .gm-panda-body{animation:gmHop .55s ease-in-out infinite}',
    '@keyframes gmBreathe{0%,100%{transform:translateY(0)}50%{transform:translateY(-2.5px)}}',
    '@keyframes gmBlink{0%,90%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}}',
    '@keyframes gmNom{0%,100%{transform:translateY(0)}50%{transform:translateY(2px)}}',
    '@keyframes gmHop{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}',
    '@keyframes gmLive{0%{transform:translateY(0)}8%{transform:translateY(-4px)}16%{transform:translateY(0)}24%{transform:translateY(-4px)}32%{transform:translateY(0)}40%{transform:translateY(-4px)}48%{transform:translateY(0)}56%{transform:translateY(-4px)}64%{transform:translateY(0)}72%{transform:translateY(-4px)}80%{transform:translateY(0)}88%{transform:translateY(-12px)}94%{transform:translateY(0)}100%{transform:translateY(0)}}',
    '@keyframes gmPerk{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}',
    '.gm-bamboo-scene{position:relative;display:flex;align-items:flex-end;justify-content:center;gap:2px;width:100%;max-width:420px;margin:0 auto 10px;padding:8px 6px 0;border-radius:16px;background:linear-gradient(180deg,#EDF7E5 0%,#F8FCF4 78%,#DFF0CB 100%)}',
    '.gm-bamboo-side{display:flex;align-items:flex-end;gap:0;flex:0 1 auto}',
    '.gm-bamboo{display:block;width:auto;flex:0 0 auto}',
    '.gm-bamboo-shoot{display:block;width:22px;height:22px;flex:0 0 auto;align-self:flex-end;margin:0 1px}',
    '.gm-panda-center{flex:0 0 auto;align-self:flex-end;display:flex;flex-direction:column;align-items:center;z-index:2}',
    '.gm-panda-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;margin:8px 0 2px}',
    '.gm-panda-stage{font-size:12px;color:#B45309;font-weight:700;letter-spacing:.3px}',
    '.gm-panda-leaves{font-size:12px;color:#166534;font-weight:700}',
    '.gm-shop-open{display:none}',
    '.gm-shop-open:hover{background:#005a56}',
    '.gm-shop{position:fixed;inset:0;background:rgba(0,0,0,.45);display:none;align-items:center;justify-content:center;padding:20px;z-index:10000}',
    '.gm-shop-card{position:relative;background:#fff;border-radius:18px;padding:22px 18px;max-width:560px;width:100%;max-height:84vh;overflow:auto;box-shadow:0 24px 60px rgba(0,0,0,.25)}',
    '.gm-shop-card h3{font-size:18px;color:#003F3C;margin:0 0 4px;text-align:center}',
    '.gm-shop-sub{font-size:12.5px;color:#6B7280;text-align:center;margin:0 0 12px;line-height:1.5}',
    '.gm-shop-balance{text-align:center;font-size:13px;font-weight:700;color:#166534;margin-bottom:14px}',
    '.gm-shop-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}',
    '.gm-shop-item{border:1px solid #E9E5D9;border-radius:14px;padding:12px 8px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;background:#FFFCF8}',
    '.gm-shop-preview{width:66px;height:66px}',
    '.gm-shop-preview svg{width:100%;height:100%}',
    '.gm-shop-name{font-size:12.5px;color:#003F3C;font-weight:600}',
    '.gm-shop-btn{width:100%;padding:8px;border-radius:10px;border:none;background:#003F3C;color:#fff;font-size:12px;font-weight:600;cursor:pointer}',
    '.gm-shop-btn--buy{background:#D4A373}',
    '.gm-shop-btn--on{background:#166534}',
    '.gm-shop-btn--locked{background:#F3F4F6;color:#9CA3AF;cursor:not-allowed}',
    '@media(max-width:520px){.gm-shop-grid{grid-template-columns:repeat(2,1fr)}}',
    '.gm-consent{display:flex;gap:10px;align-items:flex-start;margin:14px 0 4px;font-size:12.5px;line-height:1.5;color:#6B7280;cursor:pointer}',
    '.gm-consent input{margin-top:2px;width:16px;height:16px;accent-color:#003F3C;flex:0 0 auto;cursor:pointer}',
    '.gm-consent.gm-shake{animation:gmShake .4s}',
    '@keyframes gmShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}',
    '.btn-analyze.is-disabled,.btn-analyze:disabled{opacity:.45;filter:grayscale(1);cursor:not-allowed;animation:none!important;box-shadow:none}',
    '.gm-gate{position:relative;margin-top:6px;border-radius:12px;overflow:hidden}',
    '.gm-premium{transition:filter .35s ease}',
    '.gm-premium.gm-blurred{filter:blur(5px);pointer-events:none;user-select:none}',
    '.gm-overlay .gm-lock{font-size:26px;margin-bottom:6px}',
    '.gm-overlay .gm-overlay-title{font-size:17px;color:#003F3C;margin-bottom:4px}',
    '.gm-overlay .gm-overlay-sub{font-size:12.5px;color:#6B7280;margin-bottom:14px;max-width:340px;line-height:1.5}',
    '.gm-plans{display:flex;flex-direction:column;gap:9px;width:100%;max-width:330px}',
    '.gm-plan{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:14px 16px;border-radius:12px;cursor:pointer;font-family:inherit;transition:transform .2s,box-shadow .2s,border-color .2s}',
    '.gm-plan--annual{background:#003F3C;color:#fff;border:2px solid #D4A373;box-shadow:0 8px 22px rgba(0,63,60,.28);padding-top:18px}',
    '.gm-plan--annual:hover{transform:translateY(-2px);box-shadow:0 12px 26px rgba(0,63,60,.36)}',
    '.gm-plan--monthly{background:#fff;color:#003F3C;border:1.5px solid #D4A373;padding:13px 16px;font-size:13px;font-weight:700}',
    '.gm-plan--monthly:hover{border-color:#003F3C;transform:translateY(-2px);box-shadow:0 8px 18px rgba(0,63,60,.15)}',
    '.gm-ribbon{position:absolute;top:-11px;left:50%;transform:translateX(-50%);background:#D4A373;color:#fff;font-size:10.5px;font-weight:700;letter-spacing:.4px;padding:3px 12px;border-radius:20px;white-space:nowrap;text-transform:uppercase}',
    '.gm-plan-price{font-size:19px;font-weight:700;letter-spacing:-.3px}',
    '.gm-plan--monthly .gm-plan-price{font-size:14px;font-weight:600}',
    '.gm-plan-per{font-size:12px;font-weight:500;opacity:.8;margin-left:2px}',
    '.gm-plan-sub{font-size:11px;opacity:.75}',
    '.gm-compare{display:flex;gap:12px;align-items:stretch;margin-top:26px}',
    '.gm-compare-col{flex:1;border-radius:12px;padding:16px 18px;font-size:13.5px;line-height:1.65}',
    '.gm-compare-col ul{list-style:none;margin:8px 0 0;padding:0}',
    '.gm-compare-col li{padding-left:16px;position:relative;margin-bottom:4px}',
    '.gm-compare-col li::before{content:"•";position:absolute;left:0;opacity:.6}',
    '.gm-compare-label{font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;opacity:.8}',
    '.gm-compare-col--current{background:#FEF2F2;border:1px solid #FECACA;color:#991B1B}',
    '.gm-compare-col--target{background:#F0FDF4;border:1px solid #BBF7D0;color:#166534}',
    '.gm-compare-arrow{align-self:center;font-size:18px;color:#D4A373}',
    '.gm-score-card{background:linear-gradient(135deg,#FFFCF8 0%,#F0F7EA 100%);border:1px solid #E9E5D9;border-radius:14px;padding:16px 18px;margin-bottom:20px}',
    '.gm-score-head{display:flex;align-items:center;gap:10px;margin-bottom:12px}',
    '.gm-score-overall{font-size:34px;font-weight:800;color:#003F3C;line-height:1}',
    '.gm-score-label{font-size:12px;color:#6B7280;font-weight:600}',
    '.gm-score-grade{font-size:13px;font-weight:700;margin-left:auto}',
    '.gm-score-bars{display:flex;flex-direction:column;gap:9px}',
    '.gm-score-bar-row{display:flex;align-items:center;gap:8px}',
    '.gm-score-bar-name{font-size:12px;color:#6B7280;width:64px;flex:0 0 auto}',
    '.gm-score-track{flex:1;height:9px;background:#E9E5D9;border-radius:6px;overflow:hidden}',
    '.gm-score-fill{height:100%;border-radius:6px;transition:width .6s ease}',
    '.gm-score-bar-val{font-size:12px;font-weight:700;color:#003F3C;width:26px;text-align:right;flex:0 0 auto}',
    '.gm-greeting{font-size:15px;color:#003F3C;font-weight:600;margin:0 0 14px;text-align:left}',
    '.gm-score-note{font-size:12.5px;color:#6B7280;margin:12px 0 0;text-align:left;line-height:1.5}',
    '.gm-trend{width:100%;height:auto;margin-top:12px}',
    '.gm-share-btn{display:block;width:100%;padding:13px;background:#D4A373;color:#fff;border:none;border-radius:12px;font-size:14px;font-weight:700;cursor:pointer;margin:0 0 16px;text-decoration:none;text-align:center}',
    '.gm-share-btn:hover{background:#c08a2c}',
    '.gm-share-modal{position:fixed;inset:0;background:rgba(0,0,0,.6);display:none;align-items:center;justify-content:center;padding:20px;z-index:10000}',
    '.gm-share-modal img{max-width:90vw;max-height:64vh;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.35)}',
    '.gm-share-actions{display:flex;gap:10px;justify-content:center;margin-top:14px}',
    '.gm-reporting > *:not(.result-section){display:none !important}',
    '.gm-reporting .result-section{display:block !important}',
    '.gm-section{background:#fff;border:1px solid #E9E5D9;border-radius:14px;padding:18px 20px;margin-bottom:16px;text-align:left}',
    '.gm-section-title{font-size:12px;font-weight:700;color:#B45309;letter-spacing:.6px;text-transform:uppercase;margin-bottom:8px}',
    '.gm-pattern-name{font-size:18px;color:#003F3C;margin:0 0 6px}',
    '.gm-section p{font-size:14px;color:#374151;line-height:1.7;margin:0}',
    '.gm-section h4{font-size:15px;color:#003F3C;margin:0 0 6px}',
    '.gm-diet{display:flex;flex-direction:column;gap:10px}',
    '.gm-diet-col{border-radius:10px;padding:12px 14px}',
    '.gm-diet-enjoy{background:#F0F7EA;border:1px solid #D7E8C8}',
    '.gm-diet-avoid{background:#FEF2F2;border:1px solid #F5CFCF}',
    '.gm-diet-label{font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;margin-bottom:6px;display:block}',
    '.gm-diet-enjoy .gm-diet-label{color:#166534}',
    '.gm-diet-avoid .gm-diet-label{color:#C62828}',
    '.gm-diet p{font-size:13.5px;color:#374151;line-height:1.6;margin:0}',
    '.gm-view-quiz .daily-tracker,.gm-view-quiz .testimonials-section,.gm-view-quiz .insights-section,.gm-view-quiz .result-section{display:none !important}',
    '.gm-view-report .daily-tracker,.gm-view-report .testimonials-section,.gm-view-report .insights-section{display:none !important}',
    '.gm-quiz{max-width:520px;margin:0 auto;text-align:left}',
    '.gm-quiz-progress{height:6px;background:#E9E5D9;border-radius:6px;overflow:hidden;margin-bottom:22px}',
    '.gm-quiz-bar{height:100%;background:linear-gradient(90deg,#D4A373,#003F3C);border-radius:6px;transition:width .3s ease}',
    '.gm-quiz-q{font-size:21px;color:#003F3C;font-weight:700;margin:0 0 6px}',
    '.gm-quiz-sub{font-size:13px;color:#6B7280;margin:0 0 20px}',
    '.gm-quiz-opts{display:flex;flex-direction:column;gap:10px}',
    '.gm-quiz-opt{display:flex;align-items:center;gap:12px;padding:15px 16px;background:#fff;border:1.5px solid #E9E5D9;border-radius:12px;cursor:pointer;font-family:inherit;font-size:15px;color:#003F3C;text-align:left;transition:all .2s}',
    '.gm-quiz-opt:hover{border-color:#D4A373;background:#FFFCF8;transform:translateY(-1px)}',
    '.gm-quiz-emoji{font-size:20px}',
    '.gm-quiz-tongues{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}',
    '.gm-quiz-tongue{display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 8px;background:#fff;border:1.5px solid #E9E5D9;border-radius:12px;cursor:pointer;font-family:inherit;transition:all .2s}',
    '.gm-quiz-tongue:hover{border-color:#D4A373;background:#FFFCF8}',
    '.gm-quiz-tongue svg{width:48px;height:64px}',
    '.gm-quiz-tongue span{font-size:12px;color:#374151;text-align:center;line-height:1.35}',
    '.gm-quiz-consent{display:flex;gap:10px;align-items:flex-start;font-size:13px;color:#6B7280;line-height:1.5;margin:18px 0 14px;cursor:pointer}',
    '.gm-quiz-consent input{margin-top:2px;width:16px;height:16px;accent-color:#003F3C;flex:0 0 auto;cursor:pointer}',
    '.gm-quiz-submit{width:100%;padding:15px;background:#003F3C;color:#fff;border:none;border-radius:12px;font-size:15px;font-weight:700;cursor:pointer;transition:opacity .2s}',
    '.gm-quiz-submit:disabled{opacity:.45;cursor:not-allowed}',
    '.gm-premium-content{transition:filter .4s ease,opacity .4s ease}',
    '.gm-premium-locked{filter:blur(7px);pointer-events:none;user-select:none;opacity:.45}',
    '.gm-closing{background:linear-gradient(135deg,#FFFCF8,#F5EEDC);border:1px solid #E9E5D9;border-radius:14px;padding:16px 20px;font-size:14px;color:#003F3C;line-height:1.7;font-style:italic;margin-bottom:16px;text-align:left}',
    '.gm-ask{margin-top:28px;padding:22px;border:1px solid #E9E5D9;border-radius:14px;background:#FFFCF8}',
    '.gm-ask h4{font-size:15px;color:#003F3C;margin-bottom:12px}',
    '.gm-ask-row{display:flex;gap:8px}',
    '.gm-ask-row input{flex:1;padding:11px 14px;border:1px solid #E9E5D9;border-radius:10px;font-size:13.5px;outline:none;background:#fff;color:#003F3C}',
    '.gm-ask-row input:focus{border-color:#003F3C}',
    '.gm-ask-row button{padding:0 18px;background:#D4A373;color:#fff;border:none;border-radius:10px;font-weight:700;font-size:13.5px;cursor:pointer}',
    '.gm-ask-hint{font-size:11.5px;color:#9CA3AF;margin-top:8px}',
    '.gm-ask-thread{margin-top:12px;display:flex;flex-direction:column;gap:8px}',
    '.gm-bubble{font-size:13px;line-height:1.6;padding:10px 13px;border-radius:10px;max-width:92%}',
    '.gm-bubble--me{align-self:flex-end;background:#003F3C;color:#fff}',
    '.gm-bubble--ai{align-self:flex-start;background:#F3F4F6;color:#374151}',
    '.gm-footer-disclaimer{max-width:760px;margin:40px auto 0;padding:0 20px 30px;font-size:10.5px;line-height:1.7;color:#9CA3AF;text-align:center}',
    '.gm-modal{position:fixed;inset:0;background:rgba(0,0,0,.42);display:none;align-items:center;justify-content:center;padding:20px;z-index:10000}',
    '.gm-modal.gm-modal--open{display:flex}',
    '.gm-modal-card{position:relative;background:#fff;border-radius:18px;padding:30px 24px 22px;max-width:360px;width:100%;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.22);animation:gmPop .25s ease-out}',
    '.gm-modal-close{position:absolute;top:8px;right:12px;background:none;border:none;font-size:22px;color:#9CA3AF;cursor:pointer;line-height:1}',
    '@keyframes gmPop{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:scale(1)}}',
    '@media(max-width:768px){.gm-compare{flex-direction:column}.gm-compare-arrow{transform:rotate(90deg);align-self:center}}',
    '.photo-hint{display:block;margin-top:10px;font-size:11.5px;color:#9CA3AF;line-height:1.5}',
    '.gm-back-top{display:inline-block;margin:0 0 18px;padding:10px 20px;background:#FFFCF8;color:#003F3C;border:1px solid #E9E5D9;border-radius:22px;font-size:13.5px;font-weight:600;cursor:pointer;transition:all .2s}',
    '.gm-back-top:hover{border-color:#003F3C;background:#003F3C;color:#fff}'
  ].join('');

  function injectStyles() {
    if ($('gm-patch-style')) { return; }
    var s = document.createElement('style');
    s.id = 'gm-patch-style';
    s.appendChild(document.createTextNode(CSS));
    document.head.appendChild(s);
  }

  /* ================= 2. Toast ================= */
  var toastTimer = null;
  function showToast(msg) {
    var el = $('gmToast');
    if (!el) { el = document.createElement('div'); el.id = 'gmToast'; document.body.appendChild(el); }
    el.textContent = msg;
    el.className = 'gm-toast gm-toast--show';
    if (toastTimer) { clearTimeout(toastTimer); }
    toastTimer = setTimeout(function () { el.className = 'gm-toast'; }, 3400);
  }

  /* ================= 3. 模块一：小熊猫签到 ================= */
  var PANDA_KEY = 'gutmind_panda_v1';

  function pandaLoad() {
    var s = store.get(PANDA_KEY, null);
    if (s && typeof s.streak === 'number') { return { lastDate: s.lastDate || null, streak: s.streak, total: (typeof s.total === 'number' ? s.total : 0), leaves: (typeof s.leaves === 'number' ? s.leaves : 0) }; }
    return { lastDate: null, streak: 0, total: 0, leaves: 0 };
  }
  function pandaSave(s) { store.set(PANDA_KEY, s); }

  function pandaStatus() {
    var s = pandaLoad();
    if (!s.lastDate) { return { key: 'new', state: s }; }
    var gap = gapDays(s.lastDate, todayKey());
    if (gap <= 0) { return { key: 'full', state: s }; }
    if (gap === 1) { return { key: 'healthy', state: s }; }
    return { key: 'hungry', state: s };
  }

  var PANDA_LOOK = {
    new:     { label: "Hi, I\u2019m your Panda! Feed me my first bamboo and I\u2019ll keep you company every day.", btn: "Feed the Panda \u{1F38B}", off: false },
    healthy: { label: "You came back! I missed you a little.", btn: "Feed the Panda \u{1F38B}", off: false },
    hungry:  { label: "I got a little hungry waiting\u2026 come feed me?", btn: "Feed the Panda \u{1F38B}", off: false },
    full:    { label: "I\u2019m full and cozy. See you tomorrow!", btn: "Panda is full today! \u{1F38B}", off: true }
  };

  var PANDA_LINES = {
    new: [
      "Hi, I'm Panda! Feed me my first bamboo?",
      "You found me! I've been waiting.",
      "A little bamboo and I'll be yours forever.",
      "New here? So am I. Let's be friends."
    ],
    healthy: [
      "You came back! I missed you a little.",
      "Welcome home. I was just thinking about you.",
      "There you are. Today feels better already.",
      "Back again? I like having you around."
    ],
    hungry: [
      "I got a little hungry waiting... come feed me?",
      "Where were you yesterday? I saved you a spot.",
      "My tummy's rumbling. Feed me?",
      "I waited by the bamboo all day..."
    ],
    full: [
      "I'm full and cozy. See you tomorrow!",
      "That was delicious. Thanks for today.",
      "Cozy, warm, and full. Goodnight!",
      "Mmm. Now I'll nap until tomorrow."
    ]
  };

  function pickLine(key) {
    var lines = PANDA_LINES[key] || PANDA_LINES.new;
    var d = todayKey();
    var seed = 0;
    for (var i = 0; i < d.length; i++) { seed += d.charCodeAt(i); }
    seed += (key.length * 7);
    return lines[seed % lines.length];
  }

  var PANDA_FACES = {
    new: '' +
      '<g class="gm-panda-blink">' +
      '<circle cx="79" cy="78" r="6.5" fill="#fff"/>' +
      '<circle cx="79" cy="78" r="3.8" fill="#1c1c1e"/>' +
      '<circle cx="80.6" cy="76.3" r="1.4" fill="#fff"/>' +
      '<circle cx="121" cy="78" r="6.5" fill="#fff"/>' +
      '<circle cx="121" cy="78" r="3.8" fill="#1c1c1e"/>' +
      '<circle cx="122.6" cy="76.3" r="1.4" fill="#fff"/>' +
      '</g>' +
      '<ellipse cx="100" cy="101" rx="3.5" ry="4.2" fill="#1c1c1e"/>',
    healthy: '' +
      '<g class="gm-panda-blink" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round">' +
      '<path d="M70 75 Q79 82 88 75"/>' +
      '<path d="M112 75 Q121 82 130 75"/>' +
      '</g>' +
      '<path d="M89 100 Q100 109 111 100" stroke="#1c1c1e" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="64" cy="90" rx="7" ry="4" fill="#ffb3c1" opacity="0.5"/>' +
      '<ellipse cx="136" cy="90" rx="7" ry="4" fill="#ffb3c1" opacity="0.5"/>',
    hungry: '' +
      '<g class="gm-panda-blink" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round">' +
      '<path d="M71 74 Q79 81 87 78"/>' +
      '<path d="M113 78 Q121 81 129 74"/>' +
      '</g>' +
      '<path d="M87 84 Q89 90 87 95 Q85 90 87 84" fill="#9ecbf0"/>' +
      '<path d="M90 107 Q100 99 110 107" stroke="#1c1c1e" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
    full: '' +
      '<g fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round">' +
      '<path d="M71 78 Q79 73 87 78"/>' +
      '<path d="M113 78 Q121 73 129 78"/>' +
      '</g>' +
      '<path d="M89 100 Q100 109 111 100" stroke="#1c1c1e" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M96 103 Q100 107 104 103" fill="#ff8a9e"/>' +
      '<ellipse cx="64" cy="90" rx="7" ry="4" fill="#ffb3c1" opacity="0.6"/>' +
      '<ellipse cx="136" cy="90" rx="7" ry="4" fill="#ffb3c1" opacity="0.6"/>'
  };

  var STAGE_SCALE = { infant: 0.72, teen: 0.86, adolescent: 0.95, adult: 1.0 };
  var STAGE_NAME = { infant: 'Baby', teen: 'Young', adolescent: 'Growing up', adult: 'Grown-up' };

  function pandaStage(total) {
    total = total || 0;
    if (total < 16) { return 'infant'; }
    if (total < 61) { return 'teen'; }
    if (total < 151) { return 'adolescent'; }
    return 'adult';
  }

  var EQUIP_KEY = 'gutmind_panda_equip_v1';
  function equipLoad() {
    var s = store.get(EQUIP_KEY, null);
    if (s && s.owned && s.owned.length) { return { owned: s.owned, equipped: s.equipped || null }; }
    return { owned: [], equipped: null };
  }
  function equipSave(e) { store.set(EQUIP_KEY, e); }

  var ACCESSORIES = {
    bow:    { name: 'Bow', price: 10, svg: "<g class='gm-acc'><path d='M84 30 Q70 14 84 22 Z' fill='#e2607a'/><path d='M116 30 Q130 14 116 22 Z' fill='#e2607a'/><circle cx='100' cy='26' r='5' fill='#c94b63'/></g>" },
    scarf:  { name: 'Scarf', price: 12, svg: "<g class='gm-acc'><path d='M70 118 Q100 134 130 118 L132 134 Q100 150 68 134 Z' fill='#d9a441'/><path d='M72 120 L66 156 L80 156 L82 134 Z' fill='#d9a441'/><rect x='66' y='156' width='14' height='5' rx='2' fill='#c08a2c'/></g>" },
    beanie: { name: 'Beanie', price: 15, svg: "<g class='gm-acc'><path d='M50 52 Q50 16 100 16 Q150 16 150 52 Z' fill='#8aa87b'/><rect x='44' y='48' width='112' height='15' rx='7' fill='#6f8f63'/><circle cx='100' cy='14' r='6' fill='#8aa87b'/></g>" },
    cap:    { name: 'Baseball Cap', price: 15, svg: "<g class='gm-acc'><path d='M52 46 Q50 20 100 20 Q150 20 148 46 Z' fill='#3a5a78'/><path d='M146 46 Q162 44 170 50 Q150 54 144 50 Z' fill='#3a5a78'/><circle cx='100' cy='22' r='3' fill='#3a5a78'/></g>" },
    shades: { name: 'Sunglasses', price: 15, svg: "<g class='gm-acc'><rect x='58' y='72' width='30' height='20' rx='7' fill='#141416'/><rect x='112' y='72' width='30' height='20' rx='7' fill='#141416'/><path d='M88 80 Q100 74 112 80' stroke='#141416' stroke-width='4' fill='none'/><path d='M58 80 L50 75 M142 80 L150 75' stroke='#141416' stroke-width='3' fill='none'/></g>" },
    bunny:  { name: 'Bunny Ears', price: 15, svg: "<g class='gm-acc'><ellipse cx='82' cy='16' rx='10' ry='24' fill='#f7f0e6' transform='rotate(-8 82 16)'/><ellipse cx='82' cy='16' rx='5' ry='16' fill='#ffb3c1' transform='rotate(-8 82 16)'/><ellipse cx='118' cy='16' rx='10' ry='24' fill='#f7f0e6' transform='rotate(8 118 16)'/><ellipse cx='118' cy='16' rx='5' ry='16' fill='#ffb3c1' transform='rotate(8 118 16)'/></g>" },
    flower: { name: 'Flower Crown', price: 20, svg: "<g class='gm-acc'><circle cx='70' cy='38' r='7' fill='#f2a7b9'/><circle cx='70' cy='38' r='3' fill='#f7d06b'/><circle cx='94' cy='30' r='7' fill='#f7d06b'/><circle cx='94' cy='30' r='3' fill='#f2a7b9'/><circle cx='118' cy='30' r='7' fill='#a7c4f2'/><circle cx='118' cy='30' r='3' fill='#f7d06b'/><circle cx='138' cy='38' r='7' fill='#f2a7b9'/><circle cx='138' cy='38' r='3' fill='#f7d06b'/></g>" },
    party:  { name: 'Party Hat', price: 10, svg: "<g class='gm-acc'><path d='M60 46 L100 2 L140 46 Z' fill='#5aa0c4'/><path d='M60 46 L100 2 L100 46 Z' fill='#f2a7b9'/><circle cx='100' cy='4' r='6' fill='#f7d06b'/><ellipse cx='100' cy='46' rx='40' ry='5' fill='#f2a7b9'/></g>" },
    top:    { name: 'Top Hat', price: 25, svg: "<g class='gm-acc'><rect x='78' y='4' width='44' height='36' rx='3' fill='#26262a'/><ellipse cx='100' cy='40' rx='46' ry='9' fill='#26262a'/><rect x='78' y='20' width='44' height='6' fill='#d9a441'/></g>" },
    crown:  { name: 'Crown', price: 30, svg: "<g class='gm-acc'><path d='M70 40 L76 20 L92 36 L100 14 L108 36 L124 20 L130 40 Z' fill='#e6b84c'/><rect x='68' y='40' width='64' height='8' rx='2' fill='#e6b84c'/><circle cx='100' cy='14' r='3' fill='#e6b84c'/></g>" },
    halo:   { name: 'Halo', price: 25, svg: "<g class='gm-acc'><ellipse cx='100' cy='14' rx='28' ry='6' fill='none' stroke='#e6b84c' stroke-width='5'/></g>" },
    santa:  { name: 'Santa Hat', price: 30, svg: "<g class='gm-acc'><path d='M52 50 L100 4 L148 50 Q148 58 100 58 Q52 58 52 50 Z' fill='#d8483f'/><rect x='46' y='50' width='108' height='13' rx='6' fill='#f7f0e6'/><circle cx='100' cy='6' r='8' fill='#f7f0e6'/></g>" },
    witch:  { name: 'Witch Hat', price: 30, svg: "<g class='gm-acc'><ellipse cx='100' cy='52' rx='60' ry='10' fill='#26262a'/><path d='M60 50 Q66 4 100 4 Q134 4 140 50 Z' fill='#26262a'/><rect x='94' y='18' width='12' height='20' rx='2' fill='#d9a441'/></g>" },
    cloak:  { name: 'Halloween Cloak', price: 30, svg: "<g class='gm-acc'><path d='M62 118 Q60 192 100 196 Q140 192 138 118 Q120 116 100 116 Q80 116 62 118 Z' fill='#5b3a8a'/><path d='M92 118 Q100 128 108 118 L108 132 Q100 140 92 132 Z' fill='#46306b'/></g>" },
    horns:  { name: 'Devil Horns', price: 30, svg: "<g class='gm-acc'><path d='M74 34 Q66 10 82 8 Q76 24 84 30 Z' fill='#d8483f'/><path d='M126 34 Q134 10 118 8 Q124 24 116 30 Z' fill='#d8483f'/></g>" }
  };

  function pandaSVG(state, total, accKey) {
    var base = "" +
      "<ellipse cx=\"100\" cy=\"165\" rx=\"55\" ry=\"32\" fill=\"#1c1c1e\"/>" +
      "<ellipse cx=\"55\" cy=\"150\" rx=\"16\" ry=\"20\" fill=\"#1c1c1e\" transform=\"rotate(20 55 150)\"/>" +
      "<ellipse cx=\"145\" cy=\"150\" rx=\"16\" ry=\"20\" fill=\"#1c1c1e\" transform=\"rotate(-20 145 150)\"/>" +
      "<ellipse cx=\"72\" cy=\"189\" rx=\"18\" ry=\"10\" fill=\"#1c1c1e\"/>" +
      "<ellipse cx=\"128\" cy=\"189\" rx=\"18\" ry=\"10\" fill=\"#1c1c1e\"/>" +
      "<ellipse cx=\"100\" cy=\"158\" rx=\"40\" ry=\"25\" fill=\"#f7f7f7\"/>" +
      "<circle cx=\"57\" cy=\"38\" r=\"17\" fill=\"#1c1c1e\"/>" +
      "<circle cx=\"143\" cy=\"38\" r=\"17\" fill=\"#1c1c1e\"/>" +
      "<circle cx=\"57\" cy=\"38\" r=\"9\" fill=\"#414146\"/>" +
      "<circle cx=\"143\" cy=\"38\" r=\"9\" fill=\"#414146\"/>" +
      "<circle cx=\"100\" cy=\"80\" r=\"50\" fill=\"#ffffff\"/>" +
      "<ellipse cx=\"80\" cy=\"82\" rx=\"14\" ry=\"17\" fill=\"#1c1c1e\" transform=\"rotate(-12 80 82)\"/>" +
      "<ellipse cx=\"120\" cy=\"82\" rx=\"14\" ry=\"17\" fill=\"#1c1c1e\" transform=\"rotate(12 120 82)\"/>" +
      "<ellipse cx=\"100\" cy=\"95\" rx=\"6.5\" ry=\"4.5\" fill=\"#1c1c1e\"/>";
    var face = PANDA_FACES[state] || PANDA_FACES.new;
    var acc = (accKey && ACCESSORIES[accKey]) ? ACCESSORIES[accKey].svg : "";
    var sc = STAGE_SCALE[pandaStage(total)] || 1;
    return "<svg viewBox=\"0 0 200 200\" role=\"img\" aria-label=\"Panda\">" +
      "<g transform=\"translate(100 100) scale(" + sc + ") translate(-100 -100)\">" +
        "<g class=\"gm-panda-body\">" + base + face + "</g>" +
        acc +
      "</g>" +
    "</svg>";
  }

  var PANDA_IMGS = {
    new: 'panda-baby.jpg',
    healthy: 'panda-normal.jpg',
    hungry: 'panda-hungry.jpg',
    full: 'panda-full.jpg'
  };

  function pandaIMG(state) {
    var src = PANDA_IMGS[state] || PANDA_IMGS.new;
    return '<img class="gm-panda-img" src="' + src + '" alt="Panda">';
  }

  function pandaRender() {
    var st = pandaStatus();
    var look = PANDA_LOOK[st.key];
    var mood = $("pandaMood");
    if (mood) {
      mood.innerHTML = pandaSVG(st.key, st.state.total) + "<span class=\"gm-panda-label\">" + pickLine(st.key) + "</span>";
      mood.setAttribute("data-state", st.key);
    }
    txt("streakBadge", "\u{1F525} " + st.state.streak + " Day Streak");
    var btn = $("checkInBtn");
    if (btn && btn.dataset.busy !== "1") {
      btn.disabled = look.off;
      btn.textContent = look.btn;
      btn.classList.toggle("is-disabled", look.off);
      if (look.off) { btn.classList.remove("pulse-btn"); } else { btn.classList.add("pulse-btn"); }
    }
  }

  function syncCheckInCloud(localState) {
    var auth = window.GutMindAuth;
    if (!auth || !auth.isLoggedIn || !auth.isLoggedIn()) { return; }
    auth.getToken().then(function (t) {
      if (!t) { return; }
      fetch('/api/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t },
        body: '{}'
      }).then(function (r) { return r.json(); })
        .then(function (d) {
          if (d && d.configured && typeof d.streak === 'number') {
            var s = pandaLoad();
            s.streak = d.streak;
            s.lastDate = todayKey();
            pandaSave(s);
    pandaRender();
            if (d.already) { showToast('Panda already fed today - streak synced across your devices. ' + d.streak + ' day streak.'); }
          }
        })
        .catch(function () {});
    });
  }

  function checkInWithPanda() {
    var btn = $("checkInBtn");
    var mood = $("pandaMood");
    var st = pandaStatus();
    if (st.key === "full") { pandaRender(); showToast("Panda is full today! Come back tomorrow."); return; }
    if (btn && btn.dataset.busy === "1") { return; }
    if (btn) { btn.dataset.busy = "1"; btn.disabled = true; btn.textContent = "Feeding Panda\u2026"; }
    if (mood) { mood.classList.add("gm-panda--eating"); }
    setTimeout(function () {
      var prev = pandaLoad();
      var today = todayKey();
      var gap = prev.lastDate ? gapDays(prev.lastDate, today) : null;
      var next = { lastDate: today, streak: gap === 1 ? prev.streak + 1 : 1, total: (prev.total || 0) + 1, leaves: (prev.leaves || 0) + 5 };
      pandaSave(next);
      if (btn) { btn.dataset.busy = "0"; }
      if (mood) { mood.classList.remove("gm-panda--eating"); mood.classList.add("gm-panda--excited"); }
      pandaRender();
      if (typeof window.dailyCheckIn === "function") { window.dailyCheckIn(); }
      pandaRender();
      syncCheckInCloud(next);
      syncCheckInCloud(next);
      showToast("Your Panda says: Great job! Qi is balanced. " + next.streak + " day streak.");
      setTimeout(function () { if (mood) { mood.classList.remove("gm-panda--excited"); } }, 1400);
    }, 900);
  }

  /* ================= 4. 模块二：合规勾选 + 提交 ================= */
  function fieldValue() {
    for (var i = 0; i < arguments.length; i++) {
      var el = $(arguments[i]);
      if (el && el.value) { return el.value; }
    }
    return '';
  }

  function showLoading() {
    var ls = $('loadingScreen');
    if (ls) { ls.style.display = 'flex'; }
    var mw = $('mainWorkspace');
    if (mw) { mw.style.display = 'none'; }
    // 逐屏点亮 4 行文字，制造"AI 正在逐步分析"的过程感
    ['loadText1', 'loadText2', 'loadText3', 'loadText4'].forEach(function (id, i) {
      var el = $(id);
      if (el) {
        el.style.opacity = '0';
        setTimeout(function () { el.style.opacity = '1'; }, 200 + i * 550);
      }
    });
  }
  function hideLoading() {
    var ls = $('loadingScreen'); if (ls) { ls.style.display = 'none'; }
    var mw = $('mainWorkspace'); if (mw) { mw.style.display = ''; }
  }

  /* ================= 分步问卷引擎 ================= */
  var GM_QUIZ_QUESTIONS = [
    { key: 'gender', q: 'First — a little about you', sub: 'This helps GutMind personalize your report.', opts: [
      { v: 'female', label: 'Female', emoji: '\uD83D\uDC69' },
      { v: 'male', label: 'Male', emoji: '\uD83D\uDC68' },
      { v: 'other', label: 'Prefer not to say', emoji: '\uD83C\uDF3F' }
    ]},
    { key: 'sleep', q: 'How did you sleep last night?', opts: [
      { v: 'under6', label: 'Less than 6 hours' },
      { v: 's6_7', label: '6–7 hours' },
      { v: 's7_8', label: '7–8 hours' },
      { v: 'over8', label: 'More than 8 hours' }
    ]},
    { key: 'hotcold', q: 'Do you tend to run cold or hot?', opts: [
      { v: 'cold_hands', label: 'Cold hands & feet' },
      { v: 'hot_sweat', label: 'Hot & sweaty' },
      { v: 'hot_palms', label: 'Warm palms at night' },
      { v: 'normal', label: 'Comfortable / neither' }
    ]},
    { key: 'digestion', q: 'How does your stomach feel after eating?', opts: [
      { v: 'bloated', label: 'Bloated & full' },
      { v: 'acid', label: 'Acid & heartburn' },
      { v: 'loose', label: 'Loose & urgent' },
      { v: 'normal', label: 'Comfortable' }
    ]},
    { key: 'energy', q: 'When do you usually hit the wall?', opts: [
      { v: 'morning', label: 'Tired all day \u2014 low from morning to night' },
      { v: 'afternoon', label: '2–4 pm slump' },
      { v: 'night_owl', label: 'Wired at night' },
      { v: 'steady', label: 'Steady all day' }
    ]},
    { key: 'mood', q: 'Which sounds most like you this week?', opts: [
      { v: 'irritable', label: 'Irritable, quick to snap' },
      { v: 'low', label: 'Low, no drive' },
      { v: 'racing', label: 'Mind won\u2019t switch off' },
      { v: 'calm', label: 'Mostly calm' }
    ]},
    { key: 'thirst', q: 'How thirsty are you — and what do you reach for?', opts: [
      { v: 'cold_drink', label: 'Thirsty, crave cold drinks' },
      { v: 'warm_drink', label: 'Thirsty, prefer warm' },
      { v: 'no_thirst', label: 'Rarely thirsty' },
      { v: 'normal', label: 'Normal' }
    ]},
    { key: 'tongue', q: 'Quick look in the mirror — which tongue is closest?', tongue: true, opts: [
      { v: 'pink_thin', label: 'Pale pink, thin white coat', base: '#f2a9a0', coat: '#f5ede0' },
      { v: 'pale_swollen', label: 'Pale & puffy, teeth marks', base: '#f0d5cc', coat: null },
      { v: 'red_no_coat', label: 'Red, little coating', base: '#e26565', coat: null },
      { v: 'white_thick_dry', label: 'White, thick & dry coat', base: '#f2d9c9', coat: '#f5f0e6' },
      { v: 'yellow_thick', label: 'Yellow, thick & greasy coat', base: '#e8c8a8', coat: '#e0c066' },
      { v: 'gray_black', label: 'Gray or black coat', base: '#c9bfb5', coat: '#6e6a66' }
    ]}
  ];
  var GM_QUIZ_FEMALE = [
    { key: 'period', q: 'How is your menstrual cycle?', opts: [
      { v: 'regular', label: 'Regular' },
      { v: 'early', label: 'Often early' },
      { v: 'late', label: 'Often late' },
      { v: 'irregular', label: 'Irregular' }
    ]},
    { key: 'period_discomfort', q: 'Any discomfort around your period?', opts: [
      { v: 'cramps', label: 'Cramps' },
      { v: 'pms', label: 'Mood swings before' },
      { v: 'light', label: 'Very light flow' },
      { v: 'none', label: 'Nothing notable' }
    ]}
  ];
  var GM_QUIZ_MALE = [
    { key: 'lower_back', q: 'Do you get lower-back or knee weakness?', opts: [
      { v: 'often', label: 'Often' },
      { v: 'sometimes', label: 'Sometimes' },
      { v: 'never', label: 'Rarely / never' }
    ]}
  ];

  var __gmAnswers = {};
  var __gmStep = 0;
  var __gmFlow = [];

  function tongueSVG(base, coat, label) {
    var c = coat ? '<ellipse cx="30" cy="44" rx="18" ry="26" fill="' + coat + '" opacity="0.6"/>' : '';
    return '<svg viewBox="0 0 60 80" role="img" aria-label="' + label + '"><path d="M30 6 Q46 6 50 24 Q53 42 47 58 Q43 72 30 72 Q17 72 13 58 Q7 42 10 24 Q14 6 30 6 Z" fill="' + base + '"/>' + c + '</svg>';
  }

  function buildQuiz() {
    var form = qs('.form-section');
    if (!form || $('gmQuizRoot')) { return; }
    form.innerHTML = '<div class="gm-quiz" id="gmQuizRoot">' +
      '<div class="gm-quiz-progress"><div class="gm-quiz-bar" id="gmQuizBar"></div></div>' +
      '<div class="gm-quiz-body" id="gmQuizBody"></div>' +
      '</div>';
    resetQuiz();
  }

  function resetQuiz() {
    __gmAnswers = {};
    __gmStep = 0;
    __gmFlow = GM_QUIZ_QUESTIONS.slice();
    renderQuizStep();
  }

  function renderQuizStep() {
    var body = $('gmQuizBody');
    var bar = $('gmQuizBar');
    if (!body) { return; }
    if (__gmStep >= __gmFlow.length) { renderConsent(); return; }
    var item = __gmFlow[__gmStep];
    if (bar) { bar.style.width = Math.round((__gmStep / (__gmFlow.length + 1)) * 100) + '%'; }
    var html = '<h3 class="gm-quiz-q">' + item.q + '</h3>';
    if (item.sub) { html += '<p class="gm-quiz-sub">' + item.sub + '</p>'; }
    if (item.tongue) {
      html += '<div class="gm-quiz-tongues">';
      item.opts.forEach(function (o) {
        html += '<button type="button" class="gm-quiz-tongue" data-v="' + o.v + '">' + tongueSVG(o.base, o.coat, o.label) + '<span>' + o.label + '</span></button>';
      });
      html += '</div>';
    } else {
      html += '<div class="gm-quiz-opts">';
      item.opts.forEach(function (o) {
        html += '<button type="button" class="gm-quiz-opt" data-v="' + o.v + '">' + (o.emoji ? '<span class="gm-quiz-emoji">' + o.emoji + '</span>' : '') + '<span>' + o.label + '</span></button>';
      });
      html += '</div>';
    }
    body.innerHTML = html;
    qsa('button[data-v]', body).forEach(function (b) {
      b.addEventListener('click', function () {
        __gmAnswers[item.key] = b.getAttribute('data-v');
        if (item.key === 'gender') {
          var g = b.getAttribute('data-v');
          var flow = GM_QUIZ_QUESTIONS.slice();
          if (g === 'female') { flow = flow.concat(GM_QUIZ_FEMALE); }
          else if (g === 'male') { flow = flow.concat(GM_QUIZ_MALE); }
          __gmFlow = flow;
        }
        __gmStep++;
        renderQuizStep();
      });
    });
  }

  function renderConsent() {
    var body = $('gmQuizBody');
    var bar = $('gmQuizBar');
    if (!body) { return; }
    if (bar) { bar.style.width = '100%'; }
    body.innerHTML = '<h3 class="gm-quiz-q">One last thing</h3>' +
      '<label class="gm-quiz-consent"><input type="checkbox" id="gmQuizConsent"><span>I understand this is for wellness tracking, not medical diagnosis.</span></label>' +
      '<button type="button" class="gm-quiz-submit" id="gmQuizSubmit" disabled>Generate my report</button>';
    var cb = $('gmQuizConsent');
    var btn = $('gmQuizSubmit');
    if (cb) { cb.addEventListener('change', function () { btn.disabled = !cb.checked; }); }
    if (btn) {
      btn.addEventListener('click', function () {
        if (!cb.checked) { showToast('Please confirm this is for wellness tracking.'); return; }
        window.__GM_ANSWERS = __gmAnswers;
        handleAnalyze();
      });
    }
  }

  function handleAnalyze() {
    var ans = window.__GM_ANSWERS || {};
    var payload = {
      gender: ans.gender || '',
      sleep_hours: ans.sleep || '',
      hot_cold: ans.hotcold || '',
      gut_condition: ans.digestion || '',
      energy_level: ans.energy || '',
      mood: ans.mood || '',
      thirst: ans.thirst || '',
      tongue: ans.tongue || '',
      period: ans.period || '',
      period_discomfort: ans.period_discomfort || '',
      lower_back: ans.lower_back || ''
    };
    showLoading();
    var started = Date.now();
    function settle(fn) {
      var wait = Math.max(0, 2200 - (Date.now() - started));
      setTimeout(function () { hideLoading(); fn(); }, wait);
    }
    fetch('/api/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.json(); })
      .then(function (data) {
        settle(function () {
          document.body.classList.remove('gm-view-quiz');
          document.body.classList.add('gm-view-report');
          renderReport(data);
        });
      })
      .catch(function (err) {
        console.warn('[GutMind] /api/report unavailable, using local fallback.', err);
        settle(function () {
          document.body.classList.remove('gm-view-quiz');
          document.body.classList.add('gm-view-report');
          if (typeof window.generateReport === 'function') { window.generateReport(); }
          softCleanCopy();
          applyPaywall();
          markReportView();
          ensureBackButton();
          scrollReport();
        });
      });
  }

  /* 把遗留的 Diagnosis 医疗措辞软化成养生措辞 */
  function softCleanCopy() {
    var t = $('diagnosisTitle');
    if (t && t.textContent) { t.textContent = t.textContent.replace(/^\s*Diagnosis\s*:\s*/i, 'Your Pattern: '); }
    var v = qs('.visual-findings b');
    if (v && /diagnostic/i.test(v.textContent)) { v.textContent = 'What your scan suggests:'; }
    var badge = $('badgeStatus');
    if (badge && /imbalance|detected/i.test(badge.textContent)) { badge.textContent = 'Pattern Identified'; }
  }

  /* 跳过拍照后：面诊栏换成问卷观察 + 一行轻小字 */
  function finalizeSkippedPhoto() {
    var skipped = false;
    try { skipped = !!window.__GM_SKIPPED_PHOTO || localStorage.getItem('gutmind_skipped_photo') === '1'; } catch (e) {}
    if (!skipped) { return; }
    var box = qs('.visual-findings');
    if (!box) { return; }
    var label = qs('.visual-findings b');
    if (label) { label.textContent = 'Based on your answers:'; }
    var span = $('visualText');
    if (span) {
      var t = span.textContent || '';
      if (/tongue|face|lip|cheek|complexion|under-eye|jawline|skin texture|eyes/i.test(t)) {
        var diag = $('diagnosisText');
        span.textContent = diag && diag.textContent ? diag.textContent : 'Your answers suggest a few gentle things worth noticing this week.';
      }
    }
    if (!box.querySelector('.photo-hint')) {
      var hint = document.createElement('span');
      hint.className = 'photo-hint';
      hint.textContent = 'Add a photo to see facial and tongue detail.';
      box.appendChild(hint);
    }
  }

  function normalize(r) {
    r = r || {};
    var tea = r.tea, mv = r.movement;
    function pick(x, k1, k2, k3) {
      if (typeof x === 'string') { return x; }
      if (x && typeof x === 'object') { return x[k1] || x[k2] || x[k3] || ''; }
      return '';
    }
    return {
      observation: r.observation || r.visual || 'Your signals suggest a few gentle things worth noticing this week.',
      pattern_name: r.pattern_name || r.pattern || 'Balanced Flow',
      tcm_logic: r.tcm_logic || r.logic || '',
      summary: r.summary || '',
      teaName: pick(tea, 'name', 'title', 'tea') || 'Warm Ginger Tea',
      teaWhy: pick(tea, 'why', 'description', 'desc') || 'A warm cup may help you slow down and settle after meals.',
      moveName: pick(mv, 'name', 'title', 'movement') || 'Gentle After-Meal Walk',
      moveHow: pick(mv, 'how', 'description', 'text') || 'Ten unhurried minutes outside, breathing through your nose.',
      acuName: pick(r.acupoint, 'name', 'title', 'point') || '',
      acuHow: pick(r.acupoint, 'how', 'description', 'method') || '',
      dietEnjoy: pick(r.diet, 'enjoy', 'eat_well', 'eat') || '',
      dietAvoid: pick(r.diet, 'avoid', 'skip', 'reduce') || '',
      closing: r.closing || r.ending || '',
      score: r.score || null
    };
  }

  function scoreGrade(n) {
    if (n >= 85) { return { text: 'Looking great', emoji: '🌿', color: '#166534' }; }
    if (n >= 70) { return { text: 'Doing well', emoji: '🙂', color: '#2E7D32' }; }
    if (n >= 55) { return { text: 'A little tired', emoji: '🍃', color: '#B45309' }; }
    return { text: 'Rest up', emoji: '💧', color: '#C62828' };
  }

  function scoreBar(name, val) {
    var g = scoreGrade(val);
    return '<div class="gm-score-bar-row">' +
      '<span class="gm-score-bar-name">' + name + '</span>' +
      '<div class="gm-score-track"><div class="gm-score-fill" style="width:' + val + '%;background:' + g.color + '"></div></div>' +
      '<span class="gm-score-bar-val">' + val + '</span>' +
    '</div>';
  }

  function ensureShareButton() {
    if ($('gmShareBtn')) { return; }
    var rs = $('resultSection');
    if (!rs) { return; }
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'gmShareBtn';
    btn.className = 'gm-share-btn';
    btn.textContent = 'Share my wellness card';
    btn.addEventListener('click', generateShareCard);
    var closing = $('gmClosing');
    if (closing && closing.parentNode) { closing.parentNode.insertBefore(btn, closing.nextSibling); }
    else { rs.appendChild(btn); }
  }

  function generateShareCard() {
    var overall = 78;
    var hist = store.get(SCORE_HISTORY_KEY, []);
    if (hist && hist.length) { overall = hist[hist.length - 1].score; }
    var pattern = '';
    var t = $('diagnosisTitle');
    if (t) { pattern = t.textContent || ''; }
    var g = scoreGrade(overall);

    var c = document.createElement('canvas');
    c.width = 600; c.height = 800;
    var x = c.getContext('2d');
    x.fillStyle = '#003F3C'; x.fillRect(0, 0, 600, 800);
    x.fillStyle = '#D4A373'; x.fillRect(0, 0, 600, 6); x.fillRect(0, 794, 600, 6);
    x.fillStyle = '#fff'; x.font = 'bold 44px sans-serif'; x.textAlign = 'center';
    x.fillText('GutMind', 300, 90);
    x.fillStyle = '#D4A373'; x.font = '20px sans-serif';
    x.fillText('Wellness Score', 300, 130);
    x.fillStyle = '#fff'; x.font = 'bold 160px sans-serif';
    x.fillText(String(overall), 300, 320);
    x.fillStyle = '#D4A373'; x.font = 'bold 40px sans-serif';
    x.fillText(g.emoji + ' ' + g.text, 300, 390);
    x.fillStyle = '#fff'; x.font = '28px sans-serif';
    x.fillText(pattern || 'Balanced Flow', 300, 480);
    x.strokeStyle = 'rgba(212,163,115,.5)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(150, 540); x.lineTo(450, 540); x.stroke();
    x.fillStyle = '#D4A373'; x.font = '26px sans-serif';
    x.fillText('getgutmind.com', 300, 700);

    var modal = $('gmShareModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'gmShareModal';
      modal.className = 'gm-share-modal';
      document.body.appendChild(modal);
    }
    var img = document.createElement('img');
    img.src = c.toDataURL('image/png');
    modal.innerHTML = '';
    modal.appendChild(img);
    var actions = document.createElement('div');
    actions.className = 'gm-share-actions';
    var dl = document.createElement('a');
    dl.href = img.src; dl.download = 'gutmind-wellness.png'; dl.textContent = 'Download'; dl.className = 'gm-share-btn'; dl.style.width = 'auto'; dl.style.padding = '10px 24px'; dl.style.margin = '0';
    actions.appendChild(dl);
    var close = document.createElement('button');
    close.textContent = 'Close'; close.className = 'gm-share-btn'; close.style.width = 'auto'; close.style.padding = '10px 24px'; close.style.background = '#6B7280'; close.style.margin = '0';
    close.addEventListener('click', function () { modal.style.display = 'none'; });
    actions.appendChild(close);
    modal.appendChild(actions);
    modal.style.display = 'flex';
    modal.onclick = function (e) { if (e.target === modal) { modal.style.display = 'none'; } };
  }

  function greetingName() {
    var auth = window.GutMindAuth;
    if (auth && auth.getUser && auth.getUser()) {
      var em = auth.getUser().email || '';
      var name = em.split('@')[0];
      if (name && name.length > 20) { name = name.slice(0, 20); }
      return name || 'friend';
    }
    return 'friend';
  }

  function renderGreeting() {
    var box = $('gmGreeting');
    if (!box) {
      box = document.createElement('div');
      box.id = 'gmGreeting';
      box.className = 'gm-greeting';
      var header = qs('#resultSection .report-header');
      if (header && header.parentNode) { header.parentNode.insertBefore(box, header); }
    }
    box.textContent = 'Hey ' + greetingName() + ', here is how your body is doing today.';
  }

  function lowestBar(score) {
    var v = score.vitality || 0, d = score.digestion || 0, m = score.mood || 0;
    var min = Math.min(v, d, m);
    if (d === min) { return 'Digestion'; }
    if (m === min) { return 'Mood'; }
    return 'Vitality';
  }

  var SCORE_HISTORY_KEY = 'gutmind_score_history_v1';
  function saveScoreHistory(overall) {
    try {
      var arr = store.get(SCORE_HISTORY_KEY, []);
      var today = todayKey();
      arr = arr.filter(function (x) { return x.date !== today; });
      arr.push({ date: today, score: overall });
      if (arr.length > 30) { arr = arr.slice(arr.length - 30); }
      store.set(SCORE_HISTORY_KEY, arr);
      return arr;
    } catch (e) { return []; }
  }

  function scoreTrendSVG() {
    var arr = store.get(SCORE_HISTORY_KEY, []);
    if (!arr || arr.length < 2) { return ''; }
    var w = 300, h = 56, pad = 10;
    var lo = 40, hi = 100;
    var pts = arr.map(function (x, i) {
      var px = pad + (w - pad * 2) * (i / (arr.length - 1));
      var sc = Math.max(lo, Math.min(hi, x.score));
      var py = pad + (h - pad * 2) * (1 - (sc - lo) / (hi - lo));
      return px.toFixed(1) + ',' + py.toFixed(1);
    });
    var line = pts.join(' ');
    var last = pts[pts.length - 1];
    return '<svg class="gm-trend" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
      '<polyline points="' + line + '" fill="none" stroke="#2E7D32" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + last.split(',')[0] + '" cy="' + last.split(',')[1] + '" r="3" fill="#2E7D32"/>' +
      '</svg>';
  }

  function renderScore(score) {
    var box = $('gmScoreCard');
    if (!score) { if (box) { box.style.display = 'none'; } return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'gmScoreCard';
      box.className = 'gm-score-card';
      var header = qs('#resultSection .report-header');
      if (header && header.parentNode) { header.parentNode.insertBefore(box, header.nextSibling); }
      else { var rs = $('resultSection'); if (rs) { rs.insertBefore(box, rs.firstChild); } }
    }
    box.style.display = 'block';
    var overall = typeof score.overall === 'number' ? score.overall : Math.round(((score.vitality || 0) + (score.digestion || 0) + (score.mood || 0)) / 3);
    var g = scoreGrade(overall);
    saveScoreHistory(overall);
    box.innerHTML =
      '<div class="gm-score-head">' +
        '<span class="gm-score-overall">' + overall + '</span>' +
        '<span class="gm-score-label">Wellness Score</span>' +
        '<span class="gm-score-grade" style="color:' + g.color + '">' + g.emoji + ' ' + g.text + '</span>' +
      '</div>' +
      '<div class="gm-score-bars">' +
        scoreBar('Vitality', score.vitality) +
        scoreBar('Digestion', score.digestion) +
        scoreBar('Mood', score.mood) +
      '</div>' +
      '<p class="gm-score-note">' + lowestBar(score) + ' is your main focus today.</p>' +
      scoreTrendSVG();
  }

  function renderReport(raw) {
    var r = normalize(raw);
    if (LAST_REPORT) { LAST_REPORT.pattern = r.pattern_name || ''; LAST_REPORT.summary = r.summary || r.tcm_logic || ''; }
    var box = $('resultSection');
    if (box) { box.style.display = 'block'; }
    txt('badgeStatus', 'Pattern Identified');
    renderGreeting();
    renderScore(r.score);
    txt('visualText', r.observation);
    txt('diagnosisTitle', r.pattern_name);
    txt('diagnosisText', r.summary || 'This is a starting point for self-observation, not a medical result.');
    txt('diagnosisLogic', r.tcm_logic);
    txt('teaName', r.teaName);
    txt('teaDesc', r.teaWhy);
    txt('moveName', r.moveName);
    txt('moveText', r.moveHow);
    txt('acuPointName', r.acuName);
    txt('acuPointHow', r.acuHow);
    txt('dietEnjoy', r.dietEnjoy);
    txt('dietAvoid', r.dietAvoid);
    txt('gmClosing', r.closing);
    ensureShareButton();
    applyPaywall();
    updateAskCounter();
    finalizeSkippedPhoto();
    markReportView();
    ensureBackButton();
    scrollReport();
  }

  function scrollReport() {
    var box = $('resultSection');
    if (box && box.scrollIntoView) { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }

  function enterReportView() {
    var container = qs('.container');
    if (container) { container.classList.add('gm-reporting'); }
  }

  function exitReportView() {
    var container = qs('.container');
    if (container) { container.classList.remove('gm-reporting'); }
    var rs = $('resultSection');
    if (rs) { rs.style.display = 'none'; }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function markReportView() {
    if (window.__GM_VIEW === 'report') { return; }
    window.__GM_VIEW = 'report';
    enterReportView();
    try { window.history.pushState({ gmView: 'report' }, ''); } catch (e) {}
  }

  function backToCheckin() {
    window.__GM_VIEW = window.__GM_SKIPPED_PHOTO ? 'questions' : 'initial';
    exitReportView();
    if (window.__GM_SKIPPED_PHOTO && typeof window.showQuestionsView === 'function') { window.showQuestionsView(); }
    else if (typeof window.showInitialView === 'function') { window.showInitialView(); }
  }

  function ensureBackButton() {
    if ($('gmBackTop')) { return; }
    var box = $('resultSection');
    if (!box) { return; }
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'gmBackTop';
    btn.className = 'gm-back-top';
    btn.textContent = '\u2190 Back to check-in';
    btn.addEventListener('click', backToCheckin);
    box.insertBefore(btn, box.firstChild);
  }

  /* ================= 5. 模块三：付费墙 ================= */
  function planHTML() {
    return '' +
      '<div class="gm-plans">' +
        '<button type="button" class="gm-plan gm-plan--annual" data-plan="annual">' +
          '<span class="gm-ribbon">Save 50% \u00b7 Best Value</span>' +
          '<span class="gm-plan-price">$59.90<span class="gm-plan-per">/year</span></span>' +
          '<span class="gm-plan-sub">Just $4.99/month \u00b7 billed yearly</span>' +
        '</button>' +
        '<button type="button" class="gm-plan gm-plan--monthly" data-plan="monthly">' +
          '<span class="gm-plan-price">$9.90<span class="gm-plan-per">/month</span></span>' +
          '<span class="gm-plan-sub">Cancel anytime</span>' +
        '</button>' +
      '</div>' +
      '<div class="trust-badges" style="margin-top:12px"><span>\u{1F512} Secure by Stripe</span> | <span>\u{1F6E1}\u{FE0F} GDPR Compliant</span></div>';
  }

  function overlayHTML() {
    return '<div class="gm-lock">\u{1F512}</div>' +
      '<h3 class="gm-overlay-title">Unlock your full wellness plan</h3>' +
      '<p class="gm-overlay-sub">Track your scores over time, get unlimited AI guidance, and keep every check-in you make.</p>' +
      planHTML();
  }

  function applyPaywall() {
    var content = $('gmPremiumContent');
    if (!content) { return; }
    if (content.classList.contains('gm-unlocked')) { return; }
    content.classList.add('gm-premium-locked');
    var plans = $('gmPaywallPlans');
    if (plans && !plans.children.length) {
      plans.innerHTML = planHTML();
    }
  }

  function unlockPremium(plan) {
    var content = $('gmPremiumContent');
    if (content) { content.classList.remove('gm-premium-locked'); content.classList.add('gm-unlocked'); }
    var pw = $('gmPaywallSection');
    if (pw) { pw.style.display = 'none'; }
    store.set('gutmind_premium', { plan: plan || 'annual', at: Date.now() });
  }

  var PAYPAL_PLANS = {
    annual: 'https://www.paypal.com/webapps/billing/subscriptions?plan_id=P-1KY60987PN998254TNMJR02I',
    monthly: 'https://www.paypal.com/webapps/billing/subscriptions?plan_id=P-1YJ931972E9361330NMJRV7I'
  };

  function startCheckout(plan) {
    var url = PAYPAL_PLANS[plan] || PAYPAL_PLANS.monthly;
    showToast('Redirecting to PayPal for secure checkout...');
    setTimeout(function () { window.location.href = url; }, 600);
  }

  /* ================= 6. 模块三：AI 追问（每天 2 次） ================= */
  var ASK_KEY = 'gutmind_ask_v1';
  var ASK_LIMIT = 2;
  var ASK_CLOUD_REMAINING = null;
  var LAST_REPORT = null; // { stress, gut, goal, pattern, summary }
  var IN_REPORT = false;
  var CANNED = [
    'Think of it as a nudge rather than a rule: warm, cooked food and a five-minute walk after meals tend to sit easier than cold drinks and long sitting.',
    'Your report hints at a busy mind and a slow gut. Try two minutes of slow breathing (in for four, out for six) right before lunch \u2014 smallest useful experiment.',
    'Try swapping one iced drink a day for something warm, and notice how the next morning feels. Small, boring, repeatable beats dramatic.'
  ];

  function askState() {
    var s = store.get(ASK_KEY, null);
    if (s && s.date === todayKey()) { return s; }
    return { date: todayKey(), used: 0 };
  }
  function askSave(s) { store.set(ASK_KEY, s); }

  function updateAskCounter() {
    var auth = window.GutMindAuth;
    var loggedIn = !!(auth && auth.isLoggedIn && auth.isLoggedIn());
    var left;
    if (loggedIn && ASK_CLOUD_REMAINING !== null) {
      left = ASK_CLOUD_REMAINING;
    } else {
      var s = askState();
      left = Math.max(0, ASK_LIMIT - s.used);
    }
    txt('askCounter', left + ' of ' + ASK_LIMIT + ' free questions left today');
    var btn = $('askSend');
    if (btn) { btn.classList.toggle('is-disabled', left === 0); }
  }

  function bubble(kind, text) {
    var thread = $('askThread');
    if (!thread) { return null; }
    var d = document.createElement('div');
    d.className = 'gm-bubble gm-bubble--' + kind;
    d.textContent = text;
    thread.appendChild(d);
    thread.scrollTop = thread.scrollHeight;
    return d;
  }

  function askCloud(q, input) {
    var auth = window.GutMindAuth;
    if (!auth || !auth.getToken) { return; }
    auth.getToken().then(function (t) {
      if (!t) { updateAskCounter(); return; }
      input.value = '';
      bubble('me', q);
      var pending = bubble('ai', 'GutMind AI is thinking...');
      fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t },
        body: JSON.stringify({ question: q, context: LAST_REPORT })
      }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          var d = res.d;
          if (res.ok && d && d.answer) {
            if (pending) { pending.textContent = d.answer; }
            if (typeof d.remaining === 'number') { ASK_CLOUD_REMAINING = d.remaining; }
            updateAskCounter();
            if (d.remaining === 0) { showToast('That was your last free question today. Upgrade for unlimited.'); }
          } else if (d && d.error === 'limit') {
            if (pending) { pending.remove(); }
            openPaywallModal();
          } else if (d && d.error === 'Not authenticated') {
            if (pending) { pending.textContent = 'Please sign in again to continue.'; }
            ASK_CLOUD_REMAINING = null; updateAskCounter();
          } else {
            if (pending) { pending.textContent = 'Something went wrong. Please try again in a moment.'; }
          }
        })
        .catch(function () {
          if (pending) { pending.textContent = 'Network hiccup - please try again.'; }
        });
    });
  }

  function fetchAskQuota() {
    var auth = window.GutMindAuth;
    if (!auth || !auth.isLoggedIn || !auth.isLoggedIn()) { ASK_CLOUD_REMAINING = null; updateAskCounter(); return; }
    auth.getToken().then(function (t) {
      if (!t) { return; }
      fetch('/api/ask', { headers: { 'Authorization': 'Bearer ' + t } })
        .then(function (r) { if (!r.ok) { throw new Error('http'); } return r.json(); })
        .then(function (d) { if (d && typeof d.remaining === 'number') { ASK_CLOUD_REMAINING = d.remaining; updateAskCounter(); } })
        .catch(function () {});
    });
  }

  function askAI() {
    var input = $('askInput');
    var q = input ? input.value.trim() : '';
    if (!q) { showToast('Type a question first.'); return; }
    var auth = window.GutMindAuth;
    if (auth && auth.isLoggedIn && auth.isLoggedIn()) { askCloud(q, input); return; }
    var s = askState();
    if (s.used >= ASK_LIMIT) { openPaywallModal(); return; }
    s.used += 1; askSave(s); updateAskCounter();
    input.value = '';
    bubble('me', q);
    var pending = bubble('ai', 'GutMind AI is thinking...');
    setTimeout(function () {
      var answer = CANNED[(s.used - 1) % CANNED.length];
      if (pending) { pending.textContent = answer; }
      if (s.used >= ASK_LIMIT) { showToast('That was your last free question today. Upgrade for unlimited.'); }
    }, 900);
  }

  function openPaywallModal() {
    var m = $('gmPaywallModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'gmPaywallModal';
      m.className = 'gm-modal';
      m.innerHTML = '<div class="gm-modal-card">' +
        '<button type="button" class="gm-modal-close" id="gmModalClose" aria-label="Close">\u00d7</button>' +
        '<div class="gm-lock" style="font-size:26px;margin-bottom:6px">\u{1F512}</div>' +
        '<h3 class="gm-overlay-title" style="font-size:17px;color:#003F3C;margin-bottom:4px">You used your 2 free questions today</h3>' +
        '<p class="gm-overlay-sub" style="font-size:12.5px;color:#6B7280;margin:0 auto 14px;max-width:300px;line-height:1.5">Go unlimited and keep asking about your own report.</p>' +
        planHTML() +
      '</div>';
      document.body.appendChild(m);
      m.addEventListener('click', function (e) { if (e.target === m) { closeModal(); } });
      var c = $('gmModalClose');
      if (c) { c.addEventListener('click', closeModal); }
    }
    m.classList.add('gm-modal--open');
  }
  function closeModal() { var m = $('gmPaywallModal'); if (m) { m.classList.remove('gm-modal--open'); } }

  /* ================= 7. DOM 注入 ================= */
  function bambooStalk(h) {
    var segs = '';
    for (var y = 26; y < h - 12; y += 34) { segs += '<rect x="11" y="' + y + '" width="8" height="2.5" fill="#5B8C2A"/>'; }
    return '<svg viewBox="0 0 30 ' + h + '" style="height:' + h + 'px" class="gm-bamboo"><rect x="12" y="0" width="6" height="' + h + '" rx="3" fill="#8BC34A"/>' + segs + '<ellipse cx="15" cy="8" rx="14" ry="5" fill="#7CB342" transform="rotate(-30 15 8)"/><ellipse cx="15" cy="20" rx="12" ry="4.5" fill="#9CCC65" transform="rotate(26 15 20)"/></svg>';
  }
  function bambooShoot() {
    return '<svg viewBox="0 0 24 24" class="gm-bamboo-shoot"><path d="M12 2 L19 16 L12 21 L5 16 Z" fill="#C5E1A5"/><path d="M12 6 L16 16" stroke="#A5D6A7" stroke-width="1.2"/><path d="M12 6 L8 16" stroke="#A5D6A7" stroke-width="1.2"/></svg>';
  }
  function buildBambooScene() {
    var mood = $('pandaMood');
    var tracker = qs('.daily-tracker');
    if (!mood || !tracker || $('gmBambooScene')) { return; }
    var scene = document.createElement('div');
    scene.id = 'gmBambooScene';
    scene.className = 'gm-bamboo-scene';
    scene.innerHTML = '<div class="gm-bamboo-side gm-bamboo-side--left"></div><div class="gm-panda-center" id="gmPandaCenter"></div><div class="gm-bamboo-side gm-bamboo-side--right"></div>';
    tracker.insertBefore(scene, mood);
    scene.querySelector('#gmPandaCenter').appendChild(mood);
  }
  function renderBamboo() {
    var scene = $('gmBambooScene');
    if (!scene) { return; }
    var total = pandaLoad().total || 0;
    var count = Math.min(2 + total, 12);
    var left = scene.querySelector('.gm-bamboo-side--left');
    var right = scene.querySelector('.gm-bamboo-side--right');
    if (!left || !right) { return; }
    var lCount = Math.floor(count / 2);
    var rCount = count - lCount;
    var hs = [120, 152, 136, 162, 145, 128, 156, 140];
    var lh = '', rh = '';
    for (var i = 0; i < lCount; i++) { lh += bambooStalk(hs[i % hs.length]); }
    for (var j = 0; j < rCount; j++) { rh += bambooStalk(hs[(j + 3) % hs.length]); }
    left.innerHTML = lh + bambooShoot();
    right.innerHTML = bambooShoot() + rh;
  }

  function buildPanda() {
    var tracker = qs('.daily-tracker');
    if (!tracker) { return; }
    var btn = qs('.daily-tracker .btn-analyze');
    if (btn) {
      btn.id = 'checkInBtn';
      btn.onclick = checkInWithPanda;
    }
    if (!$('pandaMood')) {
      var mood = document.createElement('div');
      mood.id = 'pandaMood';
      mood.className = 'gm-panda';
      var badge = $('streakBadge');
      tracker.insertBefore(mood, badge || tracker.firstChild);
    }
    pandaRender();
  }

  function leafBalance() { return pandaLoad().leaves || 0; }

  function openShop() {
    buildShop();
    renderShop();
    var m = $('gmShopModal');
    if (m) { m.style.display = 'flex'; }
  }

  function buildShop() {
    if ($('gmShopModal')) { return; }
    var m = document.createElement('div');
    m.id = 'gmShopModal';
    m.className = 'gm-shop';
    m.innerHTML = '<div class="gm-shop-card">' +
      '<button type="button" class="gm-modal-close" id="gmShopClose" aria-label="Close">&times;</button>' +
      '<h3>Panda Shop</h3>' +
      '<p class="gm-shop-sub">Dress Panda in something cute. Spend the bamboo leaves you earn from daily check-ins.</p>' +
      '<div class="gm-shop-balance" id="gmShopBalance"></div>' +
      '<div class="gm-shop-grid" id="gmShopGrid"></div>' +
      '</div>';
    document.body.appendChild(m);
    m.addEventListener('click', function (e) { if (e.target === m) { m.style.display = 'none'; } });
    var c = $('gmShopClose');
    if (c) { c.addEventListener('click', function () { m.style.display = 'none'; }); }
  }

  function renderShop() {
    var eq = equipLoad();
    var bal = leafBalance();
    var balEl = $('gmShopBalance');
    if (balEl) { balEl.textContent = '🍃 ' + bal + ' bamboo leaves'; }
    var grid = $('gmShopGrid');
    if (!grid) { return; }
    var html = '';
    Object.keys(ACCESSORIES).forEach(function (k) {
      var a = ACCESSORIES[k];
      var owned = eq.owned.indexOf(k) >= 0;
      var equipped = eq.equipped === k;
      var canAfford = bal >= a.price;
      var btn;
      if (equipped) { btn = '<button type="button" class="gm-shop-btn gm-shop-btn--on" data-k="' + k + '">Wearing</button>'; }
      else if (owned) { btn = '<button type="button" class="gm-shop-btn" data-k="' + k + '">Wear</button>'; }
      else if (canAfford) { btn = '<button type="button" class="gm-shop-btn gm-shop-btn--buy" data-k="' + k + '">Buy · 🍃' + a.price + '</button>'; }
      else { btn = '<button type="button" class="gm-shop-btn gm-shop-btn--locked" data-k="' + k + '">🍃 ' + a.price + '</button>'; }
      html += '<div class="gm-shop-item" data-k="' + k + '">' +
        '<div class="gm-shop-preview">' + pandaIMG('healthy') + '</div>' +
        '<div class="gm-shop-name">' + a.name + '</div>' +
        btn +
        '</div>';
    });
    grid.innerHTML = html;
  }

  function buyAccessory(k) {
    var a = ACCESSORIES[k];
    if (!a) { return; }
    var eq = equipLoad();
    if (eq.owned.indexOf(k) >= 0) { return; }
    var p = pandaLoad();
    if ((p.leaves || 0) < a.price) { showToast('Not enough bamboo leaves yet. Keep checking in!'); return; }
    p.leaves = (p.leaves || 0) - a.price;
    pandaSave(p);
    eq.owned.push(k);
    eq.equipped = k;
    equipSave(eq);
    pandaRender();
    renderShop();
    showToast(a.name + ' unlocked and worn!');
  }

  function wearAccessory(k) {
    var eq = equipLoad();
    if (eq.owned.indexOf(k) < 0) { return; }
    eq.equipped = k;
    equipSave(eq);
    pandaRender();
    renderShop();
    showToast('Panda is wearing the ' + ACCESSORIES[k].name + '!');
  }

  function buildConsent() {
    var form = qs('.form-section');
    if (!form) { return; }
    var btn = qs('.btn-analyze', form);
    if (!$('wellnessConsent')) {
      var label = document.createElement('label');
      label.className = 'gm-consent';
      label.innerHTML = '<input type="checkbox" id="wellnessConsent"><span>I understand this is for wellness tracking, not medical diagnosis.</span>';
      if (btn) { form.insertBefore(label, btn); } else { form.appendChild(label); }
    }
    if (btn) {
      btn.onclick = handleAnalyze;
      btn.textContent = 'Analyze with AI';
    }
  }

  function buildGate() {
    var plan = qs('.action-plan');
    if (!plan || $('gmPremium')) { return; }

    var items = qsa('.action-item', plan);
    var gate = document.createElement('div');
    gate.className = 'gm-gate';
    var wrap = document.createElement('div');
    wrap.id = 'gmPremium';
    wrap.className = 'gm-premium';
    items.forEach(function (it) { wrap.appendChild(it); });
    gate.appendChild(wrap);

    var ov = document.createElement('div');
    ov.id = 'gmPaywallOverlay';
    ov.className = 'paywall-overlay gm-overlay';
    ov.style.display = 'none';
    ov.innerHTML = overlayHTML();
    gate.appendChild(ov);
    plan.appendChild(gate);

    var legacy = qs('.paywall-section');
    if (legacy) {
      var extra = qs('.paywall-blur', legacy);
      if (extra) {
        extra.classList.remove('paywall-blur');
        extra.style.filter = 'none';
        extra.style.opacity = '1';
        extra.style.textAlign = 'left';
        extra.style.marginTop = '18px';
        wrap.appendChild(extra);
      }
      legacy.style.display = 'none';
    }
  }

  function buildCompare() {
    var result = $('resultSection');
    if (!result || $('gmCompare')) { return; }
    var box = document.createElement('div');
    box.id = 'gmCompare';
    box.className = 'gm-compare';
    box.innerHTML = '' +
      '<div class="gm-compare-col gm-compare-col--current">' +
        '<span class="gm-compare-label">Current</span>' +
        '<ul><li>Brain fog</li><li>Bloating after meals</li><li>3 PM energy crash</li></ul>' +
      '</div>' +
      '<div class="gm-compare-arrow">\u2192</div>' +
      '<div class="gm-compare-col gm-compare-col--target">' +
        '<span class="gm-compare-label">Target</span>' +
        '<ul><li>Mental clarity</li><li>Lightness after eating</li><li>Steady daily energy</li></ul>' +
      '</div>';
    var footer = qs('.footer-links', result);
    if (footer) { result.insertBefore(box, footer); } else { result.appendChild(box); }
  }

  function buildAsk() {
    var result = $('resultSection');
    if (!result || $('gmAskBox')) { return; }
    var box = document.createElement('div');
    box.id = 'gmAskBox';
    box.className = 'gm-ask';
    box.innerHTML = '' +
      '<h4>Ask GutMind AI anything about your report</h4>' +
      '<div class="gm-ask-row">' +
        '<input id="askInput" type="text" placeholder="Ask GutMind AI anything about your report..." autocomplete="off">' +
        '<button type="button" id="askSend">Ask</button>' +
      '</div>' +
      '<p class="gm-ask-hint" id="askCounter">2 of 2 free questions left today</p>' +
      '<div class="gm-ask-thread" id="askThread"></div>';
    result.appendChild(box);
    var btn = $('askSend');
    if (btn) { btn.addEventListener('click', askAI); }
    var input = $('askInput');
    if (input) { input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { askAI(); } }); }
    updateAskCounter();
  }

  var TESTIMONIALS = [
    {
      text: 'I came for the skin stuff and stayed because it called out my 3pm slump before I said a word about it. It asked two questions, then basically described my whole afternoon. I still think about that.',
      name: 'Maya R.', role: 'Barista, Portland OR'
    },
    {
      text: 'I downloaded this to check my tongue and now I have a fake panda I am emotionally responsible for. Missed a day last week and it looked so sad I actually felt bad. Twelve days in. Not sorry.',
      name: 'Devin L.', role: 'Nurse, Chicago'
    },
    {
      text: 'Honestly I rolled my eyes at the panda thing. Tried it anyway, and the tea suggestion was the exact thing my grandmother used to make. Annoyingly specific. Fine. I am subscribed.',
      name: 'Tom W.', role: 'Engineer, Seattle'
    }
  ];

  function buildTestimonials() {
    var cards = qsa('.testimonial-card');
    if (!cards.length) { return; }
    cards.forEach(function (card, i) {
      var t = TESTIMONIALS[i % TESTIMONIALS.length];
      var p = qs('.testimonial-text', card);
      if (p) { p.textContent = '\u201c' + t.text + '\u201d'; }
      var h = qs('.user-details h4', card);
      if (h) { h.textContent = t.name; }
      var r = qs('.user-details p', card);
      if (r) { r.textContent = t.role; }
    });
  }

  function buildFooter() {
    if ($('gmFooterDisclaimer')) { return; }
    var container = qs('.container');
    if (!container) { return; }
    var d = document.createElement('div');
    d.id = 'gmFooterDisclaimer';
    d.className = 'gm-footer-disclaimer';
    d.textContent = 'GutMind provides wellness insights for educational and self-reflection purposes only. It is not a medical device and does not diagnose, treat, or cure any condition. Information here is not a substitute for professional medical advice, and you should always consult a qualified healthcare provider about symptoms that concern you.';
    container.appendChild(d);
  }

  /* ================= 8. 初始化 ================= */
  function init() {
    injectStyles();
    document.body.classList.add('gm-view-quiz');
    buildPanda();
    buildQuiz();
    buildGate();
    buildCompare();
    buildAsk();
    buildTestimonials();
    buildFooter();
    softCleanCopy();

    document.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== document) {
        if (t.classList && t.classList.contains('gm-plan')) { startCheckout(t.getAttribute('data-plan')); return; }
        t = t.parentNode;
      }
    });

    document.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== document) {
        if (t.classList && t.classList.contains('gm-shop-btn')) {
          var k = t.getAttribute('data-k');
          var eq = equipLoad();
          if (eq.owned.indexOf(k) >= 0) { wearAccessory(k); } else { buyAccessory(k); }
          return;
        }
        t = t.parentNode;
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { pandaRender(); updateAskCounter(); }
    });

    document.addEventListener('gm:auth', function () {
      fetchAskQuota();
    pandaRender();
    });

    window.addEventListener('popstate', function (e) {
      var st = (e && e.state && e.state.gmView) || 'initial';
      exitReportView();
      if (st === 'questions') {
        if (typeof window.showQuestionsView === 'function') { window.showQuestionsView(); }
      } else {
        if (typeof window.showInitialView === 'function') { window.showInitialView(); }
      }
    });

    fetchAskQuota();
  }

  window.checkInWithPanda = checkInWithPanda;
  window.handleAnalyze = handleAnalyze;
  window.startAnalysis = handleAnalyze;
  window.renderReport = renderReport;
  window.unlockPremium = unlockPremium;
  window.askAI = askAI;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();