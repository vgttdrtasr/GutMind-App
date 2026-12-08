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

  /* ============================================================
   * 模块目录（改代码前先看这里定位，配合 Ctrl+F 搜索编号）
   *   1. 工具函数      $(id) qs qsa store
   *   2. 样式注入      CSS injectStyles
   *   3. Toast 提示     showToast
   *   4. 分步问卷引擎  GM_QUIZ_QUESTIONS buildQuiz handleAnalyze
   *   5. 报告渲染      normalize renderScore renderReport
   *   6. 付费墙        planHTML applyPaywall startCheckout
   *   7. AI 追问       askAI fetchAskQuota
   *   8. DOM 注入      buildAsk buildFooter
   *   9. 初始化        init
   * ============================================================ */

  /* ============ 1. 工具函数 ============ */
  function $(id) { return document.getElementById(id); }
  function qs(s, r) { return (r || document).querySelector(s); }
  function qsa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function todayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function txt(id, v) { var el = $(id); if (el) { el.textContent = v; } }
  var store = {
    get: function (k, fb) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? fb : v; } catch (e) { return fb; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ============ 2. 样式注入 ============ */
  var CSS = [
    '.gm-toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,16px);background:#003F3C;color:#fff;padding:14px 22px;border-radius:14px;font-size:14px;line-height:1.5;max-width:min(90vw,460px);text-align:center;box-shadow:0 14px 34px rgba(0,63,60,.28);opacity:0;pointer-events:none;transition:all .32s ease;z-index:9999}',
    '.gm-toast.gm-toast--show{opacity:1;transform:translate(-50%,0)}',
    '@keyframes gmHop{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}',
    '@keyframes gmLive{0%{transform:translateY(0)}8%{transform:translateY(-4px)}16%{transform:translateY(0)}24%{transform:translateY(-4px)}32%{transform:translateY(0)}40%{transform:translateY(-4px)}48%{transform:translateY(0)}56%{transform:translateY(-4px)}64%{transform:translateY(0)}72%{transform:translateY(-4px)}80%{transform:translateY(0)}88%{transform:translateY(-12px)}94%{transform:translateY(0)}100%{transform:translateY(0)}}',
    '@keyframes gmPerk{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}',
    '@media(max-width:520px){.gm-shop-grid{grid-template-columns:repeat(2,1fr)}}',
    '@keyframes gmShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}',
    '.btn-analyze.is-disabled,.btn-analyze:disabled{opacity:.45;filter:grayscale(1);cursor:not-allowed;animation:none!important;box-shadow:none}',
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
    '.gm-score-card{background:#fff;border:1px solid #E9E5D9;border-radius:16px;padding:20px;margin-bottom:20px;box-shadow:0 2px 10px rgba(0,63,60,.04)}',
    '.gm-score-layout{display:flex;align-items:center;gap:20px}',
    '.gm-ring{width:110px;height:110px;flex:0 0 auto}',
    '.gm-ring-num{font-size:30px;font-weight:800;fill:#003F3C}',
    '.gm-ring-sub{font-size:9px;fill:#6B7280;font-weight:600;letter-spacing:.5px}',
    '.gm-score-side{flex:1;min-width:0}',
    '.gm-score-side .gm-score-grade{font-size:15px;font-weight:700;margin:0 0 10px;display:block}',
    '.gm-score-head{display:flex;align-items:center;gap:10px;margin-bottom:12px}',
    '.gm-score-overall{font-size:34px;font-weight:800;color:#003F3C;line-height:1}',
    '.gm-score-label{font-size:12px;color:#6B7280;font-weight:600}',
    '.gm-score-grade{font-size:13px;font-weight:700;margin-left:auto}',
    '.gm-score-bars{display:flex;flex-direction:column;gap:9px}',
    '.gm-score-bar-row{display:flex;align-items:center;gap:8px}',
    '.gm-score-bar-name{font-size:11.5px;color:#6B7280;width:110px;flex:0 0 auto;white-space:nowrap}',
    '.gm-score-track{flex:1;height:6px;background:#F0EFEA;border-radius:4px;overflow:hidden}',
    '.gm-score-fill{height:100%;border-radius:6px;transition:width .6s ease}',
    '.gm-score-bar-val{font-size:12px;font-weight:700;color:#003F3C;width:26px;text-align:right;flex:0 0 auto}',
    '.gm-greeting{font-size:15px;color:#003F3C;font-weight:600;margin:0 0 14px;text-align:left}',
    '.gm-score-note{font-size:12.5px;color:#6B7280;margin:12px 0 0;text-align:left;line-height:1.5}',
    '.gm-trend{width:100%;height:auto;margin-top:12px}',
    '.gm-share-btn{display:block;width:100%;padding:13px;background:#D4A373;color:#fff;border:none;border-radius:12px;font-size:14px;font-weight:700;cursor:pointer;margin:0 0 16px;text-decoration:none;text-align:center}',
    '.gm-share-btn:hover{background:#c08a2c}',
    '.gm-share-modal{position:fixed;inset:0;background:rgba(0,0,0,.6);display:none;align-items:center;justify-content:center;padding:20px;z-index:10000}',
    '.gm-share-modal img{max-width:90vw;max-height:64vh;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.35)}',
    '.gm-share-actions{display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap}',
    '.gm-view-report .main-workspace{display:none !important}',
    '.gm-section{background:#fff;border:1px solid #E9E5D9;border-radius:12px;padding:12px 14px;margin-bottom:10px;text-align:left}',
    '.gm-section-title{display:flex;align-items:center;gap:7px;font-size:10.5px;font-weight:700;color:#B45309;letter-spacing:.8px;text-transform:uppercase;margin-bottom:8px}',
    '.gm-section-icon{font-size:15px;line-height:1}',
    '.gm-pattern-name{font-size:16px;color:#003F3C;margin:0 0 4px}',
    '.gm-section p{font-size:13px;color:#374151;line-height:1.6;margin:0}',
    '.gm-section h4{font-size:14px;color:#003F3C;margin:0 0 4px}',
    '.gm-diet{display:flex;flex-direction:column;gap:10px}',
    '.gm-diet-col{border-radius:10px;padding:12px 14px}',
    '.gm-diet-enjoy{background:#F0F7EA;border:1px solid #D7E8C8}',
    '.gm-diet-avoid{background:#FEF2F2;border:1px solid #F5CFCF}',
    '.gm-diet-label{font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;margin-bottom:6px;display:block}',
    '.gm-diet-enjoy .gm-diet-label{color:#166534}',
    '.gm-diet-avoid .gm-diet-label{color:#C62828}',
    '.gm-diet p{font-size:13.5px;color:#374151;line-height:1.6;margin:0}',
    '.gm-view-quiz .daily-tracker,.gm-view-quiz .insights-section,.gm-view-quiz .result-section{display:none !important}',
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
    '.gm-back-top:hover{border-color:#003F3C;background:#003F3C;color:#fff}',
        '.gm-tongue-reading{display:flex;align-items:center;gap:14px;margin-top:14px;padding:14px;background:#FFFCF8;border:1px solid #E9E5D9;border-radius:12px}',
    '.gm-tongue-svg{flex:0 0 auto;width:48px;height:64px}',
    '.gm-tongue-svg svg{width:48px;height:64px;display:block}',
    '.gm-tongue-text{flex:1 1 auto;min-width:0}',
    '.gm-tongue-text b{color:#003F3C;font-size:13.5px;display:block;margin-bottom:3px}',
    '.gm-tongue-text p{color:#6B7280;font-size:12.5px;line-height:1.5;margin:0}',
    '.gm-feedback-bar{display:flex;align-items:center;justify-content:center;gap:14px;margin:26px 0 4px;padding:16px;background:#FFFCF8;border:1px solid #E9E5D9;border-radius:14px;flex-wrap:wrap}',
    '.gm-feedback-q{font-size:14px;color:#003F3C;font-weight:600}',
    '.gm-feedback-emojis{display:flex;gap:8px}',
    '.gm-feedback-emojis button{font-size:24px;background:none;border:none;cursor:pointer;padding:4px 8px;border-radius:10px;transition:all .15s}',
    '.gm-feedback-emojis button:hover{background:#F0EFEA;transform:scale(1.1)}',
    '.gm-feedback-emojis button.gm-selected{background:#FFF3E0;border:1px solid #D4A373}',
    '.gm-feedback-thanks{font-size:13.5px;color:#2E7D32;font-weight:600}',
    '.gm-feedback-bar{flex-direction:column;align-items:stretch;gap:10px}',
    '.gm-feedback-row1{display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap}',
    '.gm-feedback-extra{display:none;flex-direction:column;gap:8px;margin-top:4px}',
    '.gm-feedback-extra.is-open{display:flex}',
    '.gm-feedback-input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #E9E5D9;border-radius:10px;font-size:13.5px;font-family:inherit;color:#003F3C;background:#fff;outline:none}',
    '.gm-feedback-input:focus{border-color:#D4A373}',
    '.gm-feedback-share{display:flex;align-items:center;gap:7px;font-size:12.5px;color:#6B7280;cursor:pointer}',
    '.gm-feedback-share input{width:15px;height:15px;accent-color:#003F3C;cursor:pointer}',
    '.gm-feedback-send{align-self:flex-start;background:#003F3C;color:#fff;border:none;border-radius:20px;padding:9px 20px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit}',
    '.gm-feedback-send:hover{background:#005a56}',
    '.gm-feedback-skip{align-self:flex-start;background:none;border:none;color:#9CA3AF;font-size:12px;cursor:pointer;padding:2px;font-family:inherit;text-decoration:underline}',
    /* ---- 手机端：分数卡改为上下排列，避免量表被挤成一坨 ---- */
    '@media (max-width:768px){' +
      '.gm-score-layout{flex-direction:column;align-items:stretch;gap:14px}' +
      '.gm-ring{width:84px;height:84px;align-self:center}' +
      '.gm-score-side{width:100%}' +
      '.gm-score-grade{text-align:center;margin:0 0 12px;display:block}' +
      '.gm-score-bars{gap:11px}' +
      '.gm-score-bar-row{gap:7px}' +
      '.gm-score-bar-name{width:92px;font-size:10.5px;line-height:1.25;white-space:normal}' +
      '.gm-score-bar-val{width:24px;font-size:11.5px}' +
      '.gm-score-card{padding:16px}' +
      '.gm-score-note{font-size:12px;line-height:1.6}' +
      '.gm-share-modal img{max-height:54vh}' +
    '}',
    /* ---- 睡眠板块 ---- */
    '.gm-sleep-timeline{background:#F7F5EF;border:1px solid #E9E5D9;border-radius:12px;padding:12px 14px;margin:10px 0;display:flex;flex-direction:column;gap:8px}',
    '.gm-sleep-step{display:flex;gap:10px;align-items:baseline;font-size:13px;color:#003F3C;line-height:1.5}',
    '.gm-sleep-step b{color:#D4A373;font-variant-numeric:tabular-nums;white-space:nowrap;font-weight:700}',
    '.gm-sleep-fit{font-size:13.5px;color:#003F3C;font-weight:600;margin:0 0 6px}',
    '.gm-sleep-why{font-size:12.5px;color:#6B7280;margin:0 0 4px;line-height:1.55}',
    '.gm-sleep-nights{font-size:12px;color:#6B7280;margin:10px 0 0;line-height:1.55}',
    '.gm-sleep-safety{font-size:11.5px;color:#9A6B3F;margin:10px 0 0;line-height:1.5;padding-top:8px;border-top:1px dashed #E9E5D9}',
    /* ---- 7 天调理计划 ---- */
    '.gm-plan7-toggle{display:block;width:100%;text-align:center;padding:10px 12px;margin:10px 0 4px;background:#F7F5EF;border:1px solid #E9E5D9;border-radius:10px;font-size:13px;font-weight:600;color:#003F3C;cursor:pointer;font-family:inherit}',
    '.gm-plan7-toggle:hover{border-color:#D4A373}',
    '.gm-plan7-day{padding:12px 0;border-bottom:1px dashed #F0EFEA}',
    '.gm-plan7-day:last-child{border-bottom:none}',
    '.gm-plan7-head{font-size:13.5px;font-weight:700;color:#003F3C;margin-bottom:4px}',
    '.gm-plan7-do{font-size:13px;color:#374151;line-height:1.55}',
    '.gm-plan7-why{font-size:12.5px;color:#6B7280;line-height:1.55;margin-top:4px}',
    '.gm-plan7-why b{color:#D4A373;font-weight:700}',
    '.gm-plan7-nothing{font-size:12px;color:#9A6B3F;line-height:1.5;margin-top:3px}',
    '.gm-plan7-nothing b{font-weight:700}',
    '.gm-tip-fix{display:flex;align-items:flex-start;gap:10px;margin-top:12px}',
    '.gm-tip-fix .gm-tip-emoji{font-size:22px;line-height:1.2}',
    '.gm-tip-fix .gm-tip-body{flex:1;min-width:0}',
    '.gm-tip-title{font-size:15px;font-weight:700;color:#003F3C;line-height:1.3}',
    '.gm-tip-do{font-size:13px;color:#D4A373;margin-top:3px;line-height:1.5}',
    '.gm-tip-why{font-size:12.5px;color:#6B7280;margin-top:5px;line-height:1.55}',
    '.gm-tip-watch{font-size:12px;color:#9A6B3F;margin-top:5px;line-height:1.5}',
    
    '.gm-update-btn{display:inline-block;padding:6px 16px;background:#003F3C;color:#fff;border:none;border-radius:16px;font-size:12.5px;font-weight:600;cursor:pointer;font-family:inherit}',
    '.gm-update-btn:disabled{opacity:.45;cursor:default}',
    '.gm-update-hint{font-size:11px;color:#9CA3AF;margin-top:6px;line-height:1.5}',
    '.gm-plan-status{border:1px solid #E9E5D9;background:#FBF9F3;border-radius:12px;padding:10px 14px;margin-bottom:18px}',
    '.gm-plan-status-row{display:flex;align-items:center;justify-content:space-between;gap:10px}',
    '.gm-plan-status-label{font-size:12.5px;font-weight:600;color:#003F3C;line-height:1.4}',
    '.gm-plan-status .gm-update-hint{margin-top:4px}',
    '.gm-ended-note{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#FFF7ED;border:1px solid #FED7AA;border-radius:12px;padding:12px 14px;margin:0 0 16px;font-size:13px;color:#9A3412;line-height:1.5}',
    '.gm-ended-note span{flex:1;min-width:190px}',
    '.gm-ended-note button{background:#003F3C;color:#fff;border:0;border-radius:20px;padding:8px 16px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap}',
    '.gm-notice{position:fixed;top:0;left:0;right:0;z-index:10000;display:flex;align-items:flex-start;gap:12px;padding:12px 16px;font-size:13.5px;line-height:1.5;box-shadow:0 2px 14px rgba(0,0,0,.1);transform:translateY(-110%);transition:transform .35s ease}',
    '.gm-notice.is-open{transform:translateY(0)}',
    '.gm-notice--ok{background:#ECFDF5;color:#065F46;border-bottom:1px solid #A7F3D0}',
    '.gm-notice--info{background:#FFF7ED;color:#9A3412;border-bottom:1px solid #FED7AA}',
    '.gm-notice-txt{flex:1;min-width:0}',
    '.gm-notice-x{background:none;border:0;color:inherit;font-size:20px;line-height:1;padding:0 2px;cursor:pointer;opacity:.55;font-family:inherit}',
    '.gm-notice-x:hover{opacity:.9}',
    'body.gm-notice-open{padding-top:82px !important}',
    '.gm-pending-note{font-size:12px;color:#9A6B3F;background:#FFF7ED;border:1px solid #FED7AA;border-radius:10px;padding:9px 12px;margin:0 0 12px;text-align:center;line-height:1.5}',
  ].join('');

  function injectStyles() {
    if ($('gm-patch-style')) { return; }
    var s = document.createElement('style');
    s.id = 'gm-patch-style';
    s.appendChild(document.createTextNode(CSS));
    document.head.appendChild(s);
  }

  /* ============ 3. Toast 提示 ============ */
  var toastTimer = null;
  function showToast(msg) {
    var el = $('gmToast');
    if (!el) { el = document.createElement('div'); el.id = 'gmToast'; document.body.appendChild(el); }
    el.textContent = msg;
    el.className = 'gm-toast gm-toast--show';
    if (toastTimer) { clearTimeout(toastTimer); }
    toastTimer = setTimeout(function () { el.className = 'gm-toast'; }, 3400);
  }

  /* ============ 4. 分步问卷引擎 ============ */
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

  var GM_TONGUE_OPTS = [
    { v: 'pink_thin', label: 'Pale pink, thin white coat', base: '#f2a9a0', coat: '#f5ede0' },
    { v: 'pale_swollen', label: 'Pale & puffy, teeth marks', base: '#f0d5cc', coat: null },
    { v: 'red_no_coat', label: 'Red, little coating', base: '#e26565', coat: null },
    { v: 'white_thick_dry', label: 'White, thick & dry coat', base: '#f2d9c9', coat: '#f5f0e6' },
    { v: 'yellow_thick', label: 'Yellow, thick & greasy coat', base: '#e8c8a8', coat: '#e0c066' },
    { v: 'gray_black', label: 'Gray or black coat', base: '#c9bfb5', coat: '#6e6a66' }
  ];

  var GM_TONGUE_READING = {
    pink_thin: 'A healthy balance — pale pink with a thin white coat is the classic sign of steady Qi and digestion.',
    pale_swollen: 'Pale and puffy with teeth marks often points to a Spleen that needs a little support — warm, cooked food and regular meals help.',
    red_no_coat: 'Red with little coating suggests inner heat and dryness — hydrate well and ease off spicy or fried food.',
    white_thick_dry: 'A thick, dry white coat can signal cold-dampness or sluggish digestion — warm fluids and light movement help.',
    yellow_thick: 'A yellow, greasy coat is a classic sign of damp-heat — cut back on rich, greasy food and alcohol.',
    gray_black: 'A gray or black coat is worth taking seriously — please check in with a healthcare professional.'
  };

  var GM_QUIZ_QUESTIONS = [
    { key: 'gender', q: 'First — a little about you', sub: 'This helps GutMind personalize your report.', opts: [
      { v: 'female', label: 'Female', emoji: '\uD83D\uDC69' },
      { v: 'male', label: 'Male', emoji: '\uD83D\uDC68' },
      { v: 'other', label: 'Prefer not to say', emoji: '\uD83C\uDF3F' }
    ]},
    { key: 'sleep', q: 'On a typical night, how much do you sleep?', opts: [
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
      { key: 'thirst', q: 'On a typical day, what do you drink most?', opts: [
    { v: 'cold_drink', label: 'Iced drinks or iced coffee \u2014 even in cold weather' },
    { v: 'warm_drink', label: 'Hot coffee or hot tea' },
    { v: 'soda', label: 'Diet soda or sparkling water' },
    { v: 'dairy', label: 'Milk, smoothies or dairy' },
    { v: 'no_thirst', label: 'I don\u2019t drink much \u2014 I\u2019m rarely thirsty' },
    { v: 'normal', label: 'Mostly plain water' }
  ]},
    { key: 'tongue', q: 'Quick look in the mirror — which tongue is closest?', tongue: true, opts: GM_TONGUE_OPTS }
  ];
  var GM_QUIZ_FEMALE = [
    { key: 'period', q: 'How is your menstrual cycle?', opts: [
      { v: 'regular', label: 'Regular' },
      { v: 'early', label: 'Often early' },
      { v: 'late', label: 'Often late' },
      { v: 'irregular', label: 'Irregular' },
      { v: 'no_periods', label: 'I no longer get periods \u2014 menopause, after a baby, or on hormonal birth control' }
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
  var __gmStarted = false;

  function tongueSVG(base, coat, label) {
    var c = coat ? '<ellipse cx="30" cy="44" rx="18" ry="26" fill="' + coat + '" opacity="0.6"/>' : '';
    return '<svg viewBox="0 0 60 80" role="img" aria-label="' + label + '"><path d="M30 6 Q46 6 50 24 Q53 42 47 58 Q43 72 30 72 Q17 72 13 58 Q7 42 10 24 Q14 6 30 6 Z" fill="' + base + '"/>' + c + '</svg>';
  }

  function renderTongueInReport() {
    var tongue = '';
    try { if (window.__GM_ANSWERS && window.__GM_ANSWERS.tongue) { tongue = window.__GM_ANSWERS.tongue; } } catch (e) {}
    if (!tongue) {
      try { var tk = JSON.parse(localStorage.getItem('gutmind_track_v1') || 'null'); if (tk && tk.baseline && tk.baseline.tongue) { tongue = tk.baseline.tongue; } } catch (e) {}
    }
    if (!tongue) { return; }
    var opt = null;
    for (var i = 0; i < GM_TONGUE_OPTS.length; i++) { if (GM_TONGUE_OPTS[i].v === tongue) { opt = GM_TONGUE_OPTS[i]; } }
    if (!opt) { return; }
    var vf = $('visualText');
    if (!vf || !vf.parentNode) { return; }
    var existing = $('gmTongueReading');
    if (existing) { existing.parentNode.removeChild(existing); }
    var box = document.createElement('div');
    box.id = 'gmTongueReading';
    box.className = 'gm-tongue-reading';
    box.innerHTML = '<div class="gm-tongue-svg">' + tongueSVG(opt.base, opt.coat, opt.label) + '</div>' +
      '<div class="gm-tongue-text"><b>Your tongue: ' + opt.label + '</b><p>' + (GM_TONGUE_READING[tongue] || '') + '</p></div>';
    vf.parentNode.insertBefore(box, vf.nextSibling);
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
    __gmStarted = false;
    __gmFlow = GM_QUIZ_QUESTIONS.slice();
    renderQuizStep();
  }

  function renderQuizStep() {
    var body = $('gmQuizBody');
    var bar = $('gmQuizBar');
    if (!body) { return; }
    if (!__gmStarted) {
      if (bar) { bar.style.width = '0%'; }
      body.innerHTML = '<h3 class="gm-quiz-q">Ready to see what your body is saying?</h3>' +
        '<p class="gm-quiz-sub">2 minutes, a few gentle questions, no camera, no sign-up.</p>' +
        '<button type="button" class="gm-quiz-submit" id="gmQuizStart">Start free check</button>';
      var sb = $('gmQuizStart');
      if (sb) { sb.addEventListener('click', function () { __gmStarted = true; renderQuizStep(); }); }
      return;
    }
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
        // 没有月经的人不该被问"经期不适"——四个选项对她全是错的，跳过
        if (item.key === 'period' && b.getAttribute('data-v') === 'no_periods') {
          __gmFlow = __gmFlow.filter(function (x) { return x.key !== 'period_discomfort'; });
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

  function localFallbackReport(ans) {
    ans = ans || {};
    return {
      observation: 'Your answers suggest a few gentle things worth noticing this week. We could not reach the AI just now, so here is a simple starting point.',
      pattern_name: 'Balanced Flow',
      summary: 'These are signals worth noticing, not a conclusion.',
      tcm_logic: 'In traditional thinking, balance comes from small, consistent habits: warm food, steady sleep, and unhurried movement.',
      tea: { name: 'Warm Ginger Tea', why: 'A soft, warming cup that may help you settle after meals.' },
      movement: { name: 'Ten Minute Walk', how: 'A short, unhurried walk after a meal, breathing through your nose.' },
      acupoint: { name: 'Neiguan (PC6)', how: 'On the inner wrist, three fingers from the crease. Press gently for a minute.' },
      diet: { enjoy: 'Warm, cooked, simple meals.', avoid: 'Very cold drinks and heavy, greasy food.' },
      closing: 'Start small and notice what changes. If something does not shift in a couple of weeks, it is fine to drop it and try a different direction — that is how balance is built.',
      headline: 'Here is a gentle starting point to notice today.',
      one_thing: 'Tonight, take ten slow minutes after dinner to walk and breathe through your nose.',
      signals_to_watch: 'Notice whether you feel less heavy after meals, and whether your tongue coating looks lighter over the next several days.',
      score: { overall: 78, vitality: 80, digestion: 75, mood: 78 },
      score_notes: {
        overall: 'A calm, steady baseline to begin from.',
        vitality: 'Energy looks steady enough to build on.',
        digestion: 'Warm, simple meals will serve your stomach well.',
        mood: 'A quiet mind tends to follow a quiet stomach.'
      }
    };
  }

  function handleAnalyze() {
    // 到期用户不可以开新一轮检查（复测需续费）
    if (isExpired()) {
      showToast('Your plan has ended \u2014 renew to take a new check.');
      openPaywallModal('renew');
      return;
    }
    // 每天最多 3 次报告（首次 + 2 次重测），防止无限刷 AI
    var RETAKE_KEY = 'gutmind_analyze_v1';
    var RETAKE_LIMIT = 3;
    var _rc = 0;
    try { var _rs = JSON.parse(localStorage.getItem(RETAKE_KEY) || 'null'); if (_rs && _rs.date === todayKey()) { _rc = _rs.count || 0; } } catch (e) {}
    if (_rc >= RETAKE_LIMIT) {
      showToast('You have used all your checks today \u2014 come back tomorrow to check in again.');
      return;
    }
    try { localStorage.setItem(RETAKE_KEY, JSON.stringify({ date: todayKey(), count: _rc + 1 })); } catch (e) {}

    var ans = window.__GM_ANSWERS || {};
    try { localStorage.setItem('gutmind_answers_v1', JSON.stringify(ans || {})); } catch (e) {}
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
          renderReport(localFallbackReport(ans));
          softCleanCopy();
          applyPaywall();
          markReportView();
          ensureBackButton();
          scrollReport();
        });
      });
  }

  /* ============ 5. 报告渲染 ============ */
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
      headline: r.headline || '',
      one_thing: r.one_thing || '',
      signals_to_watch: r.signals_to_watch || '',
      score: r.score || null,
      score_notes: r.score_notes || null
    };
  }

  function scoreGrade(n) {
    if (n >= 85) { return { text: 'Qi flows freely', emoji: '🌿', color: '#166534' }; }
    if (n >= 70) { return { text: 'Qi is steady', emoji: '🙂', color: '#2E7D32' }; }
    if (n >= 55) { return { text: 'Qi feels stuck', emoji: '🍃', color: '#B45309' }; }
    return { text: 'Qi is low — rest & restore', emoji: '💧', color: '#C62828' };
  }

  function scoreRing(score) {
    var g = scoreGrade(score);
    var r = 52, c = 2 * Math.PI * r;
    var frac = Math.max(0, Math.min(1, score / 100));
    var off = c * (1 - frac);
    return '<svg viewBox="0 0 120 120" class="gm-ring">' +
      '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#F0EFEA" stroke-width="10"/>' +
      '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + g.color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="56" text-anchor="middle" class="gm-ring-num">' + score + '</text>' +
      '<text x="60" y="76" text-anchor="middle" class="gm-ring-sub">WELLNESS</text>' +
    '</svg>';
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
    try { var tk = JSON.parse(localStorage.getItem('gutmind_track_v1') || 'null'); if (tk && tk.checks && tk.checks.length) { overall = tk.checks[tk.checks.length - 1].overall; } } catch (e) {}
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

    // 微信 / QQ / 微博等内置浏览器会拦截下载，直接点"Download"会弹"可在浏览器打开此网页来下载文件"
    var _ua = '';
    try { _ua = navigator.userAgent || ''; } catch (e) {}
    var _inApp = /MicroMessenger|QQ\/|Weibo|AlipayClient|DingTalk|baiduboxapp/i.test(_ua);

    if (_inApp) {
      var hint = document.createElement('p');
      hint.textContent = 'Long-press the image above and choose "Save Image" to keep it.';
      hint.style.cssText = 'color:#fff;font-size:13px;line-height:1.6;margin:0 0 10px;text-align:center;max-width:280px';
      modal.appendChild(hint);
      var dl2 = document.createElement('a');
      dl2.href = img.src; dl2.download = 'gutmind-wellness.png'; dl2.textContent = 'Open image'; dl2.className = 'gm-share-btn';
      dl2.style.width = 'auto'; dl2.style.padding = '10px 24px'; dl2.style.margin = '0';
      actions.appendChild(dl2);
    } else {
      var dl = document.createElement('a');
      dl.href = img.src; dl.download = 'gutmind-wellness.png'; dl.textContent = 'Download'; dl.className = 'gm-share-btn'; dl.style.width = 'auto'; dl.style.padding = '10px 24px'; dl.style.margin = '0';
      actions.appendChild(dl);
    }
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
    box.textContent = 'Hey ' + greetingName() + ', here is what your body\u2019s signals say today.';
  }

  function renderHeadline(h) {
    var box = $('gmHeadline');
    if (!h) { if (box) { box.style.display = 'none'; } return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'gmHeadline';
      box.style.cssText = 'font-size:17px;color:#003F3C;font-weight:700;margin:0 0 14px;text-align:left;line-height:1.5';
      var greeting = $('gmGreeting');
      var rs = $('resultSection');
      var ref = greeting || (rs ? rs.firstChild : null);
      if (ref && ref.parentNode) { ref.parentNode.insertBefore(box, ref.nextSibling); }
      else if (rs) { rs.insertBefore(box, rs.firstChild); }
    }
    box.textContent = h;
    box.style.display = 'block';
  }

  function renderScoreNotes(notes) {
    var box = $('gmScoreCard');
    if (!box || $('gmScoreNotes')) { return; }
    var el = document.createElement('div');
    el.id = 'gmScoreNotes';
    var parts = [];
    if (notes) {
      if (notes.overall) { parts.push(notes.overall); }
      if (notes.vitality) { parts.push('<strong>QI &amp; Blood:</strong> ' + notes.vitality); }
      if (notes.digestion) { parts.push('<strong>Spleen-Stomach:</strong> ' + notes.digestion); }
      if (notes.mood) { parts.push('<strong>Shen &middot; Mind:</strong> ' + notes.mood); }
    }
    el.innerHTML = parts.map(function (p) { return '<p class="gm-score-note">' + p + '</p>'; }).join('');
    el.innerHTML += '<a href="how-score-works.html" style="display:inline-block;margin-top:10px;font-size:11.5px;color:#D4A373;text-decoration:underline;">How this score works →</a>';
    box.appendChild(el);
  }

  function lowestBar(score) {
    var v = score.vitality || 0, d = score.digestion || 0, m = score.mood || 0;
    var min = Math.min(v, d, m);
    if (d === min) { return 'Spleen-Stomach'; }
    if (m === min) { return 'Shen · Mind'; }
    return 'QI & Blood';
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
    if (window.GutMindTrack && window.GutMindTrack.recordBaseline) { window.GutMindTrack.recordBaseline(score); }
    box.innerHTML =
      '<div class="gm-score-layout">' +
        scoreRing(overall) +
        '<div class="gm-score-side">' +
          '<span class="gm-score-grade" style="color:' + g.color + '">' + g.emoji + ' ' + g.text + '</span>' +
          '<div class="gm-score-bars">' +
            scoreBar('\u{1FA78} QI & Blood', score.vitality) +
            scoreBar('\u{1F33E} Spleen-Stomach', score.digestion) +
            scoreBar('\u{1F4AB} Shen · Mind', score.mood) +
          '</div>' +
        '</div>' +
      '</div>' +
      '<p class="gm-score-note">' + lowestBar(score) + ' is your main focus today.</p>';
  }

  /* ============ 睡眠板块：按体质选池，池内随机（代码抽，AI 不参与） ============ */
  var SLEEP_POOLS = {
    warming: {
      title: 'Warmth before sleep',
      fit: 'You tend to run cold — warm the feet and let the heat rise.',
      why: [
        'Warm water at your feet pulls blood away from a busy head and helps your core cool down — that drop in core temperature is one of the strongest signals your body uses to start sleep.',
        'Heat at the feet relaxes the small blood vessels there and lets your whole body let go of the day — and the letting-go is what carries you into sleep.'
      ],
      items: [
        { name: '5–6 slices of fresh ginger', note: 'warming from the inside' },
        { name: '1 cinnamon stick, broken in half', note: 'steady, slow warmth' },
        { name: 'a small sprig of fresh rosemary', note: 'warming and clearing' },
        { name: 'fresh ginger + a pinch of black pepper', note: 'a stronger kick of heat' },
        { name: 'fresh ginger + 3 whole cloves', note: 'deep, slow warmth' }
      ],
      salt: true, temps: [102, 103, 104], mins: [15, 20]
    },
    cooling: {
      title: 'A cool, fresh soak',
      fit: 'You tend to run warm — keep the water a touch cooler and stop before you sweat.',
      why: [
        'For a body that runs warm, a slightly cooler soak settles the heat without pushing you to sweat — sweating too hard actually drains you.',
        'Mint and sage give a clean, cooling feel that tells an overheated body to ease down toward sleep.'
      ],
      items: [
        { name: 'a handful of fresh mint leaves', note: 'cooling and clearing' },
        { name: '1–2 tsp dried sage', note: 'traditionally used for night sweats' },
        { name: 'a handful of lemon balm', note: 'cooling and calming' },
        { name: 'half a cup of apple cider vinegar', note: 'fresh and astringent' },
        { name: 'a few cucumber slices + mint', note: 'light and cooling' }
      ],
      salt: false, temps: [100], mins: [10, 15]
    },
    neutral: {
      title: 'A quiet wind-down',
      fit: 'Your pattern is steadier — use this as a simple nightly signal to slow down.',
      why: [
        'The warm water is mostly ceremony: it gives you 15 quiet minutes while your body starts its nightly drop toward sleep.',
        'A warm soak about an hour before bed is one of the best-supported, zero-cost ways to fall asleep a little faster.'
      ],
      items: [
        { name: '2 chamomile tea bags', note: 'soft and soothing' },
        { name: 'a handful of dried lavender', note: 'the classic sleep scent' },
        { name: '2 passionflower tea bags', note: 'for a busy, wakeful mind' },
        { name: 'dried rose petals + 2 chamomile tea bags', note: 'gentle and pretty' },
        { name: 'lemon balm + a few drops of lavender oil', note: 'calming and fresh' }
      ],
      salt: true, temps: [102, 103, 104], mins: [15, 20]
    },
    plain: {
      title: 'Plain warm water — nothing added',
      fit: 'Your body tends toward inner dryness and heat, so keep it simple and short.',
      why: [
        'For your pattern, heat and herbs work against you — plain, mildly warm water settles you without adding more heat.',
        'You do not need a stronger soak; a short, lukewarm one does the job without pulling more moisture out of you.'
      ],
      items: [
        { name: 'plain warm water — no herbs, no salt', note: 'that is the whole point' }
      ],
      salt: false, temps: [100], mins: [10]
    }
  };

  function sleepPoolFor(a) {
    var tongue = a && a.tongue ? a.tongue : '';
    var hotcold = a && a.hotcold ? a.hotcold : '';
    if (tongue === 'gray_black') { return 'flag'; }
    if (tongue === 'red_no_coat') { return 'plain'; }
    if (tongue === 'yellow_thick') { return 'cooling'; }
    if (tongue === 'pale_swollen') { return 'warming'; }
    if (hotcold === 'hot_palms') { return 'plain'; }
    if (hotcold === 'hot_sweat') { return 'cooling'; }
    if (hotcold === 'cold_hands') { return 'warming'; }
    return 'neutral';
  }

  function rpick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function buildSleepPlan() {
    var a = window.__GM_ANSWERS || {};
    var poolKey = sleepPoolFor(a);
    if (poolKey === 'flag') { return { pool: 'flag' }; }
    var pool = SLEEP_POOLS[poolKey];
    var item = rpick(pool.items);
    var salt = pool.salt && Math.random() < 0.5;
    return {
      pool: poolKey,
      title: pool.title,
      fit: pool.fit,
      why: rpick(pool.why),
      item: item.name,
      note: item.note,
      salt: salt,
      temp: rpick(pool.temps),
      mins: rpick(pool.mins)
    };
  }

  function renderSleepSection(plan) {
    var content = $('gmPremiumContent');
    var host = content || $('resultSection');
    if (!host) { return; }
    var existing = $('gmSleepSection');
    if (existing) { existing.parentNode.removeChild(existing); }
    var anchor = $('gmClosing');

    var box = document.createElement('div');
    box.id = 'gmSleepSection';
    box.className = 'gm-section';

    var inner;
    if (!plan || plan.pool === 'flag') {
      inner = '<h3 class="gm-section-title"><span class="gm-section-icon">🌙</span>Sleep & Your Pattern</h3>' +
        '<p class="gm-sleep-fit">Your tongue points to something worth checking with a professional first.</p>' +
        '<p class="gm-sleep-why">Skip the foot soaks for now — the note at the bottom is the part that matters for you.</p>';
    } else {
      inner = '<h3 class="gm-section-title"><span class="gm-section-icon">🛁</span>Sleep · ' + plan.title + '</h3>' +
        '<p class="gm-sleep-fit">' + plan.fit + '</p>' +
        '<p class="gm-sleep-why">' + plan.why + '</p>' +
        '<div class="gm-sleep-timeline">' +
          '<div class="gm-sleep-step"><b>21:45</b><span>Soak ' + plan.mins + ' min · ' + plan.temp + '°F · ' + plan.item + (plan.salt ? ' + half a cup of Epsom salt' : '') + '</span></div>' +
          '<div class="gm-sleep-step"><b>22:10</b><span>Dry your feet, put on socks</span></div>' +
          '<div class="gm-sleep-step"><b>23:00</b><span>Lights out</span></div>' +
        '</div>' +
        '<p class="gm-sleep-nights">Give it 3 nights. If nothing shifts by night 7, this is not your lever — look at caffeine after 2pm, then alcohol.</p>' +
        '<p class="gm-sleep-safety">Test the water with your elbow, not your foot. Skip this if you are pregnant, have varicose veins, open skin, or diabetes with numb feet — or check with your doctor first.</p>';
    }

    box.innerHTML = inner;
    if (anchor && anchor.parentNode === host) { host.insertBefore(box, anchor); }
    else { host.appendChild(box); }
  }

  /* ============ 7 天调理计划：按池给渐进步骤，每天一行 ============ */
  var PLAN7 = {
    warming: {
      intro: 'Why this order: warm from the inside first, then move, then warm the outside. The foot soak comes late because it works best once the middle is already warm \u2014 not as first aid.',
      days: [
        { t: 'Take one thing out', do: 'Pick the one that happens most days: iced drinks before 4pm, a meal after 9pm, or the phone in bed. Remove only that one.', why: 'Nothing gets added today. You cannot warm a body that is being cooled faster than you can warm it. The modern version agrees for a different reason: most 7-day plans fail because they add eight things and remove none.', watch: 'Which of the three did you notice most today? That one has the most leverage.', nothing: 'Expected. Day one should feel almost invisible.' },
        { t: 'Warm breakfast', do: 'Within an hour of waking: oatmeal, congee, or scrambled eggs on toast. Nothing iced, nothing straight from the fridge.', why: 'In TCM the Spleen \u201Ccooks\u201D your food and works best with warmth. The modern echo: a warm meal with some protein at breakfast blunts the mid-morning crash.', watch: 'Whether you feel hungry by noon. Hunger at the right time is a sign digestion is moving.', nothing: 'If you do not eat breakfast, skip this one \u2014 just move the warm meal to your first meal of the day.' },
        { t: 'Eat at the same times', do: 'Three meals at roughly the same hours, and pick one fixed wake-up time. Keep it even on a weekend.', why: 'The Spleen runs on rhythm. Modern sleep science says the same thing from the other side: a fixed wake-up time does more for your sleep than any tea.', watch: 'Whether your energy now has a shape \u2014 a clear morning, a dip, an evening \u2014 instead of a fog.', nothing: 'If meal times drift, fix the wake-up time first. It anchors the rest.' },
        { t: 'Ten unhurried minutes after your largest meal', do: 'Walk, do not march. Swing your arms, phone in your pocket.', why: 'Food is arriving warm now, so give digestion some mechanical help. A short walk after a meal helps it move through. Habit-stack it: do it right after you clear the table.', watch: 'Whether the after-lunch fog lifts and your belly is flatter by evening.', nothing: 'Try walking before the meal instead. Some people do better that way.' },
        { t: 'The foot soak, 9:45pm', do: '104\u00B0F, 15 minutes. A few slices of fresh ginger and half a cup of Epsom salt if you like. Feet dry, socks on by 10:10pm. Lights out 11pm.', why: 'Four days of warming from inside, now warm from outside \u2014 at the one hour where it changes something. Warm water widens the vessels in your feet, blood moves away from your core, and your core temperature drops. That drop is your body\u2019s signal to start sleep. The timing matters more than what goes in the water.', watch: 'How long it takes to fall asleep, and whether your feet stay warm under the covers.', nothing: 'Check the timing first \u2014 soaking within 30 minutes of bed leaves you too warm to drop.' },
        { t: 'Do not lose the warmth during the day', do: 'Socks indoors. Keep your lower back covered. A warm drink instead of a cold one at your desk.', why: 'You warmed the feet at night; this stops the daytime leak. Ankles and lower back have little fat and a lot of surface blood flow, so they lose heat first.', watch: 'How often you reach for a sweater this week compared to last.', nothing: 'Missed a day? The 2-day rule: missing once is fine, just do not miss twice in a row.' },
        { t: 'Add nothing. Look back, then measure', do: 'Three questions: are your hands warmer during the day? Is the morning less heavy? Is the after-lunch bloat smaller?', why: 'Change shows up in small signals before it shows up in a score. Naming what shifted makes it real \u2014 and tells you what to keep.', watch: 'Rate your energy this evening, 1 to 10. One number. It is worth more than a journal.', nothing: 'A missed day is data, not failure. Note what got in the way.' }
      ]
    },
    cooling: {
      intro: 'Why this order: clear heat and dampness first, then steady the rhythm. Nothing here should make you sweat harder \u2014 sweating too hard is the exact thing to avoid.',
      days: [
        { t: 'Take one thing out', do: 'Pick the one that happens most days: iced drinks before 4pm, a meal after 9pm, or the phone in bed. Remove only that one.', why: 'Nothing gets added today. Most 7-day plans fail because they add eight things and remove none.', watch: 'Which of the three did you notice most today? That one has the most leverage.', nothing: 'Expected. Day one should feel almost invisible.' },
        { t: 'Breakfast, cool not iced', do: 'Plain yogurt with fruit, or eggs with a side of vegetables. Skip the extra sugar.', why: 'A warm pattern does not need iced food \u2014 it needs the heat turned down without adding cold. Sugar keeps the heat up.', watch: 'Whether your mouth tastes less bitter in the morning.', nothing: 'If yogurt does not suit you, eggs are just as good.' },
        { t: 'Move dinner earlier', do: 'Same meal times, but finish dinner three hours before bed.', why: 'Late, rich meals keep core temperature up all night. Digestion runs while you are trying to sleep.', watch: 'Whether you wake up less hot, and whether sleep comes faster.', nothing: 'If dinner is late because of work, make it the smallest meal of the day.' },
        { t: 'Walk in the cooler part of the day', do: 'Easy pace, ten minutes. Stop before you sweat hard.', why: 'Movement helps move dampness out, but hard sweating drains you. A gentle walk is the right amount.', watch: 'Whether your tongue coating looks less yellow, and whether the 3pm crash is milder.', nothing: 'Evening is usually cooler \u2014 try then.' },
        { t: 'The foot soak, 100\u00B0F', do: '10\u201315 minutes. A handful of fresh mint, or 1\u20132 teaspoons of dried sage. Stop before sweating.', why: 'Mint and sage give a cooling feel. Sage is the traditional herb for night sweats and hot flashes. The water is a touch cooler because heat works against you here.', watch: 'Whether you fall asleep without feeling hot, and whether you wake less.', nothing: 'If sage is hard to find, plain mint is enough.' },
        { t: 'Cool the room, not just yourself', do: 'Bedroom a couple of degrees cooler. Swap one sweet or alcoholic drink for water or mint tea.', why: 'Alcohol helps you fall asleep and wrecks the second half of the night. A cooler room does more than any herb.', watch: 'Whether you wake less at 2\u20134am.', nothing: 'A fan on low, pointed away from you, is usually enough.' },
        { t: 'Add nothing. Look back, then measure', do: 'Three questions: is your tongue coating less yellow? Do you wake less hot? Is the 3pm crash softer?', why: 'Heat and dampness clear slowly \u2014 the trend is the message, not any single day.', watch: 'Rate your energy this evening, 1 to 10. One number.', nothing: 'If nothing has shifted, look at alcohol and late meals before blaming the herbs.' }
      ]
    },
    plain: {
      intro: 'Why this order: for a dry, warm pattern, less is more. Plain water, short soaks, and never pushing yourself to sweat.',
      days: [
        { t: 'Take one thing out', do: 'Pick the one that happens most days: iced drinks before 4pm, a meal after 9pm, or the phone in bed. Remove only that one.', why: 'Nothing gets added today. Most 7-day plans fail because they add eight things and remove none.', watch: 'Which of the three did you notice most today?', nothing: 'Expected. Day one should feel almost invisible.' },
        { t: 'Warm, not hot, breakfast', do: 'Congee, or soft-cooked oatmeal. Water alongside, not coffee.', why: 'A dry pattern needs moisture, not heat. Warm food soothes without adding the dryness that coffee and spice bring.', watch: 'Whether your mouth feels less dry in the morning.', nothing: 'If coffee is non-negotiable, have it after food, not before.' },
        { t: 'Water at every meal', do: 'Room temperature or warm. Nothing iced.', why: 'Dry heat drinks up your fluids. Iced water feels cool but the body has to warm it first \u2014 warm water does the job without the work.', watch: 'Whether your lips and throat feel less dry through the day.', nothing: 'Add a slice of pear or a little honey if plain water feels like a chore.' },
        { t: 'A gentle walk, no sweating', do: 'Ten easy minutes. Stop before you feel warm all over.', why: 'Movement is good, but sweating drains the little moisture you have. Gentle is the whole method here.', watch: 'Whether your palms feel less hot at night.', nothing: 'Try after dinner, when the air is cooler.' },
        { t: 'The foot soak, plain water, 100\u00B0F', do: '10 minutes. No ginger, no herbs, no salt. Get out before you feel warm all over.', why: 'This is the one pattern where the advice is to do less. Heat and herbs work against you here; plain lukewarm water settles you without pulling out more moisture.', watch: 'Whether your tongue looks less red the next morning.', nothing: 'If you feel warm after ten minutes, make it seven.' },
        { t: 'Skip one spicy or fried meal this week', do: 'Just one. Replace it with something steamed or gently cooked.', why: 'Spice and fried food add heat and use up moisture. One swap is enough to notice.', watch: 'Whether the hot-palms feeling eases that evening.', nothing: 'Do not go fully bland \u2014 one swap a week is the goal.' },
        { t: 'Add nothing. Look back, then measure', do: 'Three questions: is your mouth less dry in the morning? Does your tongue look less red? Are your palms cooler at night?', why: 'Dryness changes slowly and quietly. The small signals are the ones that matter.', watch: 'Rate how you feel this evening, 1 to 10. One number.', nothing: 'If nothing shifts, look at coffee and screen time before anything else.' }
      ]
    },
    neutral: {
      intro: 'Why this order: steady the rhythm first, then layer one habit at a time. Nothing dramatic \u2014 that is the point.',
      days: [
        { t: 'Take one thing out', do: 'Pick the one that happens most days: iced drinks before 4pm, a meal after 9pm, or the phone in bed. Remove only that one.', why: 'Nothing gets added today. Most 7-day plans fail because they add eight things and remove none.', watch: 'Which of the three did you notice most today?', nothing: 'Expected. Day one should feel almost invisible.' },
        { t: 'Eat at roughly the same times', do: 'Including breakfast. Same hours each day.', why: 'A steady pattern does not need a big fix, just rhythm. The Spleen runs on it, and so does your energy.', watch: 'Whether your energy has a clearer shape through the day.', nothing: 'If breakfast does not happen, anchor lunch instead.' },
        { t: 'One fixed wake-up time', do: 'Pick a time and keep it, even on a weekend.', why: 'Of all the sleep habits, this one has the most evidence behind it.', watch: 'Whether you wake before your alarm, and how long it takes to fall asleep.', nothing: 'If you slept badly, get up at the same time anyway. It is the fix.' },
        { t: 'Screens off 45 minutes before bed', do: 'Not dimmed \u2014 off. Lights low.', why: 'Bright light at night delays the melatonin signal that starts sleep. Forty-five minutes is enough for most people to notice.', watch: 'Whether you feel sleepier at the same hour each night.', nothing: 'If you must use a screen, night mode and a dim lamp help a little.' },
        { t: 'The foot soak, 104\u00B0F', do: '15 minutes. Two chamomile tea bags and half a cup of Epsom salt if you like. Dry, socks on, bed by 11pm.', why: 'Warm water moves blood to your feet and drops your core temperature afterward \u2014 the signal your body uses to start sleep. The herbs are mostly ceremony; the timing does the work.', watch: 'How long it takes to fall asleep.', nothing: 'Check the timing \u2014 an hour before bed is the window.' },
        { t: 'Ten minutes after your largest meal', do: 'A slow walk, or a few unhurried chores on your feet.', why: 'Gentle movement after eating helps digestion and stops the post-meal slump.', watch: 'Whether you feel less heavy after lunch.', nothing: 'Standing and walking in place counts.' },
        { t: 'Add nothing. Look back, then measure', do: 'Three questions: do you fall asleep faster? Is the afternoon crash softer? Do you feel steadier overall?', why: 'A steady pattern changes quietly. Naming what shifted keeps you going.', watch: 'Rate your energy this evening, 1 to 10. One number.', nothing: 'Missed a day? Do not miss two in a row.' }
      ]
    }
  };

  function build7DayPlan(raw) {
    var poolKey = sleepPoolFor(window.__GM_ANSWERS || {});
    if (poolKey === 'flag') { return null; }
    var pool = PLAN7[poolKey] || PLAN7.neutral;
    return { pool: poolKey, intro: pool.intro, days: pool.days };
  }

  function renderPlan7(plan) {
    var content = $('gmPremiumContent');
    var host = content || $('resultSection');
    if (!host) { return; }
    var existing = $('gmPlan7');
    if (existing) { existing.parentNode.removeChild(existing); }
    if (!plan) { return; }

    var box = document.createElement('div');
    box.id = 'gmPlan7';
    box.className = 'gm-section';

    var daysHtml = '';
    plan.days.forEach(function (d, i) {
      daysHtml += '<div class="gm-plan7-day">' +
        '<div class="gm-plan7-head">Day ' + (i + 1) + ' \u00B7 ' + d.t + '</div>' +
        '<div class="gm-plan7-do">' + d.do + '</div>' +
        (d.why ? '<div class="gm-plan7-why"><b>Why:</b> ' + d.why + '</div>' : '') +
        (d.watch ? '<div class="gm-plan7-why"><b>Watch:</b> ' + d.watch + '</div>' : '') +
        (d.nothing ? '<div class="gm-plan7-nothing"><b>Nothing yet?</b> ' + d.nothing + '</div>' : '') +
      '</div>';
    });

    box.innerHTML =
      '<h3 class="gm-section-title"><span class="gm-section-icon">\u{1F4C5}</span>Your 7-Day Plan</h3>' +
      '<p class="gm-sleep-why">' + plan.intro + '</p>' +
      '<button type="button" class="gm-plan7-toggle" id="gmPlan7Toggle">Tap to open your full plan \u25BE</button>' +
      '<div class="gm-plan7-body" id="gmPlan7Body" style="display:none">' + daysHtml + '</div>';

    var anchor = $('gmClosing');
    if (anchor && anchor.parentNode === host) { host.insertBefore(box, anchor); }
    else { host.appendChild(box); }

    var toggle = $('gmPlan7Toggle');
    var body = $('gmPlan7Body');
    if (toggle && body) {
      toggle.addEventListener('click', function () {
        var open = body.style.display !== 'none';
        body.style.display = open ? 'none' : 'block';
        toggle.textContent = open ? 'Tap to open your full plan \u25BE' : 'Tap to close \u25B4';
      });
    }
  }

  /* ============ 随机小妙招：按体质选池、池内随机，生成可保存的牌子图 ============ */
  var TIP_CARDS = {
    warming: [
      { title: 'Ten Minutes of Morning Light', do: '9\u201310am \u00b7 on your back, sleeves up', watch: 'Watch: sleepier by your usual hour', why: 'Morning light sets your body clock better than any supplement.' },
      { title: 'Socks Before the Cold Floor', do: 'Dry, socks on \u2014 before you walk anywhere', watch: 'Watch: warmer feet under the covers', why: 'Feet lose heat through a cold floor faster than through air.' },
      { title: 'Eat the Warm Part First', do: 'Hot food first, salad last', watch: 'Watch: less bloat after mixed meals', why: 'Warmth arriving first helps the middle do its work.' },
      { title: 'Keep the Draft Off Your Neck', do: 'Scarf, or sleep with the air on your back', watch: 'Watch: a looser neck in the morning', why: 'Cold air on the neck makes the muscles guard all night.' },
      { title: 'Cover Neck and Ankles First', do: 'The first two layers when it gets cold', watch: 'Watch: fewer chills this week', why: 'Both spots have thin skin and lose heat fastest.' },
      { title: 'Morning Light, Then Warm Water', do: '10 min of sun, then a warm glass', watch: 'Watch: energy that holds until noon', why: 'Light and warmth together set the day\u2019s rhythm.' }
    ],
    cooling: [
      { title: 'Stand Two Minutes After Eating', do: 'Clear a plate, rinse a cup \u2014 then sit', watch: 'Watch: a smaller 3pm bloat', why: 'Sitting immediately slows the stomach emptying.' },
      { title: 'Barley Water for the 3pm Cup', do: 'Pearl barley, simmered, room temperature', watch: 'Watch: waking less at 2\u20134am', why: 'Something to sip at 3pm that is not caffeine.' },
      { title: 'Bedroom One Degree Cooler', do: 'Fan on low, pointed away from your face', watch: 'Watch: waking less hot', why: 'Core temperature has to fall for sleep to start.' },
      { title: 'Phone Sleeps in Another Room', do: 'Charge it in the kitchen, cheap alarm clock', watch: 'Watch: falling asleep faster', why: 'The phone is the biggest reason lights stay on late.' }
    ],
    plain: [
      { title: 'A Shorter, Cooler Shower', do: '5 minutes, lukewarm, 30 sec cool at the end', watch: 'Watch: less tight skin, less dry mouth', why: 'Hot water strips the skin\u2019s oils and adds heat.' },
      { title: 'Water at the Table, Not After', do: 'A warm glass, sipped through the meal', watch: 'Watch: a less dry throat by evening', why: 'Fluids with food are easier for the body to use.' },
      { title: 'Skip One Spicy or Fried Meal', do: 'One swap this week \u2014 steamed instead', watch: 'Watch: cooler palms that night', why: 'Spice and fried food add heat and use up moisture.' },
      { title: 'Moisture for the Bedroom', do: 'Humidifier at 40\u201350%, cleaned weekly', watch: 'Watch: no dry mouth on waking', why: 'Dry air pulls moisture out of your skin all night.' },
      { title: 'A Few Drops of Olive Oil', do: 'On damp skin, arms and legs, not the face', watch: 'Watch: skin less tight by evening', why: 'It traps the water already on your skin.' },
      { title: 'Steam for a Scratchy Nose', do: '5 minutes over hot water, not boiling', watch: 'Watch: a clearer nose after', why: 'Moisture settles the dry feeling in the nose.' }
    ],
    neutral: [
      { title: 'Chew Each Bite Twenty Times', do: 'Fork down between bites, first 5 minutes', watch: 'Watch: feeling full sooner', why: 'Slower eating is one of the few reliable de-bloaters.' },
      { title: 'Two Minutes Every Fifty', do: 'Stand, roll shoulders back five times', watch: 'Watch: lighter legs by evening', why: 'Long sitting pools blood in the legs.' },
      { title: 'A Warm Cloth on Your Eyes', do: '5 minutes, eyes closed, contacts out', watch: 'Watch: less gritty eyes next morning', why: 'Warmth relaxes the muscles around the eyes.' },
      { title: 'Wall Sit, Five Minutes Total', do: '30\u201360 sec \u00d7 3 rounds, breathe normally', watch: 'Watch: a looser lower back', why: 'It builds the legs and takes load off the back.' },
      { title: 'Three or Four Prunes, Morning', do: 'With a glass of water, first thing', watch: 'Watch: things moving easier in days', why: 'Sorbitol plus fibre \u2014 a well-supported food fix.' },
      { title: 'Legs Up for Ten Minutes', do: 'On your back, legs up the wall', watch: 'Watch: lighter calves by evening', why: 'It helps blood return from legs that feel heavy.' },
      { title: 'Dry Between Your Toes', do: 'After a shower, between each toe', watch: 'Watch: less itching or flaking', why: 'Moisture between the toes is where skin problems start.' },
      { title: 'Warm Salt Water Gargle', do: 'Half a teaspoon in warm water, 30 sec', watch: 'Watch: a settled throat', why: 'One of the few traditional rinses with modern support.' }
    ],
    female: [
      { title: 'Warmth on the Lower Belly', do: 'Hot water bottle, over clothing, 15\u201320 min', watch: 'Watch: cramping that eases', why: 'Heat is one of the better-supported non-drug helps for cramps.' }
    ]
  };

  function buildTipCard() {
    var a = window.__GM_ANSWERS || {};
    var poolKey = sleepPoolFor(a);
    if (poolKey === 'flag') { return null; }
    var pool = TIP_CARDS[poolKey] || TIP_CARDS.neutral;
    var candidates = pool.slice();
    if (a.gender === 'female') { candidates = candidates.concat(TIP_CARDS.female); }
    var card = candidates[Math.floor(Math.random() * candidates.length)];
    return { pool: poolKey, title: card.title, doLine: card.do, watchLine: card.watch, why: card.why };
  }

  function renderTipCard(tip) {
    var content = $('gmPremiumContent');
    var host = content || $('resultSection');
    if (!host) { return; }
    var existing = $('gmTipCard');
    if (existing) { existing.parentNode.removeChild(existing); }
    if (!tip) { return; }

    var box = document.createElement('div');
    box.id = 'gmTipCard';
    box.className = 'gm-section';

    box.innerHTML =
      '<h3 class="gm-section-title"><span class="gm-section-icon">\u{1F340}</span>Your Daily Little Fix</h3>' +
      '<div class="gm-tip-fix">' +
        '<span class="gm-tip-emoji">\u{2728}</span>' +
        '<div class="gm-tip-body">' +
          '<div class="gm-tip-title">' + tip.title + '</div>' +
          '<div class="gm-tip-do">' + tip.doLine + '</div>' +
          '<div class="gm-tip-why">' + tip.why + '</div>' +
          '<div class="gm-tip-watch">' + tip.watchLine + '</div>' +
        '</div>' +
      '</div>';

    var anchor = $('gmClosing');
    if (anchor && anchor.parentNode === host) { host.insertBefore(box, anchor); }
    else { host.appendChild(box); }
  }

  /* 动作区不许出现泡脚 —— 睡眠板块已经专门讲了，否则同一份报告教两遍 */
  var MOVE_FALLBACKS = [
    { name: 'A Ten-Minute Walk', how: 'Walk at an easy pace for ten minutes after your largest meal. Arms swinging, phone in your pocket. Notice whether your belly feels less tight afterward.' },
    { name: 'Shoulder and Neck Rolls', how: 'Sit tall and roll your shoulders slowly back five times, then your neck gently side to side three times each way. Unhurried is the point.' },
    { name: 'Long-Exhale Breathing', how: 'Six slow breaths: in for four counts, out for six. Let your shoulders drop on each exhale.' },
    { name: 'Gentle Torso Twists', how: 'Stand with feet hip-width apart and twist slowly left and right, letting your arms swing loose. Five each side, no forcing.' }
  ];

  function sanitizeMovement(name, how) {
    var combined = String(name || '') + ' ' + String(how || '');
    if (!/soak|foot ?bath|\u6ce1\u811a|\u6d78\u6ce1/i.test(combined)) {
      return { name: name, how: how };
    }
    var picked = MOVE_FALLBACKS[Math.floor(Math.random() * MOVE_FALLBACKS.length)];
    return { name: picked.name, how: picked.how };
  }

  /* ============ 方案锁：睡眠/7天计划/妙招 默认锁死，只有点"Update my plan"才换 ============ */
  var PLAN_LOCK_KEY = 'gutmind_plan_lock_v1';

  function answerFingerprint() {
    var a = window.__GM_ANSWERS || {};
    var keys = ['gender', 'sleep', 'hotcold', 'digestion', 'energy', 'mood', 'thirst', 'tongue', 'period', 'period_discomfort', 'lower_back'];
    var parts = [];
    for (var i = 0; i < keys.length; i++) { parts.push(keys[i] + '=' + (a[keys[i]] || '')); }
    return parts.join('|');
  }

  function loadPlanLock() {
    try { return JSON.parse(localStorage.getItem(PLAN_LOCK_KEY) || 'null'); } catch (e) { return null; }
  }

  function savePlanLock(lock) {
    try { localStorage.setItem(PLAN_LOCK_KEY, JSON.stringify(lock)); } catch (e) {}
  }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function buildAndLockPlan(raw, markUpdated) {
    var sleep = buildSleepPlan();
    var plan7 = build7DayPlan(raw);
    var tip = buildTipCard();
    // 首次生成不占"当天更新额度"，只有用户主动点"Update"才算
    var _prev = loadPlanLock();
    var lock = { fp: answerFingerprint(), sleep: sleep, plan7: plan7, tip: tip, updatedAt: markUpdated ? todayStr() : '', createdAt: (_prev && _prev.createdAt) || todayStr() };
    savePlanLock(lock);
    return lock;
  }

  function currentPlan(raw) {
    var lock = loadPlanLock();
    if (lock && lock.sleep) { return lock; }
    return buildAndLockPlan(raw, false);
  }

  function formatPlanDate(d) {
    var p = String(d || '').split('-');
    if (p.length !== 3) { return ''; }
    var m = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(p[1], 10) - 1];
    if (!m) { return ''; }
    return m + ' ' + p[2];
  }

  function renderUpdateButton(raw) {
    // 不判断 isPremium：整块在付费内容区里，非付费时被模糊锁住，天然不可见
    var content = $('gmPremiumContent');
    var host = content || $('resultSection');
    if (!host) { return; }
    var existing = $('gmUpdatePlan');
    if (existing) { existing.parentNode.removeChild(existing); }

    // 到期用户：报告仍可读，但更新/复测需要续费
    if (isExpired()) {
      var boxE = document.createElement('div');
      boxE.id = 'gmUpdatePlan';
      boxE.className = 'gm-plan-status';
      boxE.innerHTML =
        '<div class="gm-plan-status-row">' +
          '<span class="gm-plan-status-label">\u{1F504} Your plan</span>' +
          '<button type="button" class="gm-update-btn" id="gmUpdatePlanBtn">Renew</button>' +
        '</div>' +
        '<p class="gm-update-hint">Your plan has ended \u2014 renew to update this plan or take a new check.</p>';
      var anchorE = $('gmSleepSection');
      if (anchorE && anchorE.parentNode === host) { host.insertBefore(boxE, anchorE); }
      else { host.appendChild(boxE); }
      var btnE = $('gmUpdatePlanBtn');
      if (btnE) { btnE.addEventListener('click', function () { openPaywallModal('renew'); }); }
      return;
    }

    var lock = loadPlanLock();
    if (!lock || !lock.sleep) { return; }

    var usedToday = lock.updatedAt === todayStr();
    var changed = lock.fp !== answerFingerprint();
    var dateStr = formatPlanDate(lock.updatedAt || lock.createdAt);

    var label = '\u{1F504} Your plan';
    if (usedToday) { label += ' \u00b7 updated today'; }
    else if (dateStr) { label += ' \u00b7 set ' + dateStr; }

    var hintText = usedToday
      ? 'Once per day \u2014 you can update again tomorrow.'
      : (changed ? 'Your answers changed \u2014 update to match them.' : 'Updates your sleep plan, 7-day plan and daily fix together.');

    var box = document.createElement('div');
    box.id = 'gmUpdatePlan';
    box.className = 'gm-plan-status';
    box.innerHTML =
      '<div class="gm-plan-status-row">' +
        '<span class="gm-plan-status-label">' + label + '</span>' +
        '<button type="button" class="gm-update-btn" id="gmUpdatePlanBtn"' + (usedToday ? ' disabled' : '') + '>' +
          (usedToday ? 'Updated today' : 'Update') +
        '</button>' +
      '</div>' +
      '<p class="gm-update-hint">' + hintText + '</p>';

    // 放在睡眠板块上方（睡眠/7天计划/妙招 三块的共同状态条）
    var anchor = $('gmSleepSection');
    if (anchor && anchor.parentNode === host) { host.insertBefore(box, anchor); }
    else { host.appendChild(box); }

    var btn = $('gmUpdatePlanBtn');
    if (btn && !usedToday) {
      btn.addEventListener('click', function () {
        var newLock = buildAndLockPlan(raw, true);
        renderSleepSection(newLock.sleep);
        renderPlan7(newLock.plan7);
        renderTipCard(newLock.tip);
        renderUpdateButton(raw);
        try { if (window.gmTrack) { window.gmTrack('plan_updated', {}); } } catch (e) {}
      });
    }
  }

  function renderReport(raw) {
    window.__GM_LAST_RAW = raw;
    var r = normalize(raw);
    var _lock = currentPlan(raw);
    try { raw._sleep = _lock.sleep; raw._plan7 = _lock.plan7; raw._tip = _lock.tip; } catch (e) {}
    try { store.set('gutmind_last_report', { t: Date.now(), report: raw }); } catch (e) {}
    if (LAST_REPORT) { LAST_REPORT.pattern = r.pattern_name || ''; LAST_REPORT.summary = r.summary || r.tcm_logic || ''; }
    var box = $('resultSection');
    if (box) { box.style.display = 'block'; }
    renderGreeting();
    renderHeadline(r.headline);
    renderScore(r.score);
    renderScoreNotes(r.score_notes);
    txt('visualText', r.observation);
    txt('oneThing', r.one_thing);
    txt('signalsToWatch', r.signals_to_watch);
    renderTongueInReport();
    txt('diagnosisTitle', r.pattern_name);
    txt('diagnosisText', r.summary || 'This is a starting point for self-observation, not a medical result.');
    txt('diagnosisLogic', r.tcm_logic);
    txt('teaName', r.teaName);
    txt('teaDesc', r.teaWhy);
    var _mv = sanitizeMovement(r.moveName, r.moveHow);
    txt('moveName', _mv.name);
    txt('moveText', _mv.how);
    txt('acuPointName', r.acuName);
    txt('acuPointHow', r.acuHow);
    txt('dietEnjoy', r.dietEnjoy);
    txt('dietAvoid', r.dietAvoid);
    txt('gmClosing', r.closing);
    renderSleepSection(raw._sleep);
    renderPlan7(raw._plan7);
    renderTipCard(raw._tip);
    renderUpdateButton(raw);
    var _nc = $('gmNextCheck');
    if (_nc) {
      var _d = new Date(); _d.setDate(_d.getDate() + 7);
      var _m = ['January','February','March','April','May','June','July','August','September','October','November','December'][_d.getMonth()];
      _nc.textContent = 'Come back around ' + _m + ' ' + _d.getDate() + ' and answer again — you will see whether your tongue and digestion have shifted. That change over time is the whole point.';
    }
    ensureShareButton();
    applyPaywall();
    updateAskCounter();
    finalizeSkippedPhoto();
    markReportView();
    ensureBackButton();
    scrollReport();
    if (window.GutMindTrack && window.GutMindTrack.refresh) { window.GutMindTrack.refresh(); }
    redeemReferral();
    renderInviteStats();
    buildFeedbackBar();
    try { if (window.gmTrack) { window.gmTrack('report_generated', { pattern: r.pattern_name || '' }); } } catch (e) {}
  }

  function scrollReport() {
    var box = $('resultSection');
    if (box && box.scrollIntoView) { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else { window.scrollTo({ top: 0, behavior: 'smooth' }); }
  }

  function exitReportView() {
    document.body.classList.remove('gm-view-report');
    document.body.classList.add('gm-view-quiz');
    var rs = $('resultSection');
    if (rs) { rs.style.display = 'none'; }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function markReportView() {
    if (window.__GM_VIEW === 'report') { return; }
    window.__GM_VIEW = 'report';
    try { window.history.pushState({ gmView: 'report' }, ''); } catch (e) {}
  }

  function backToCheckin() {
    if (isExpired()) {
      showToast('Your plan has ended \u2014 renew to take a new check.');
      openPaywallModal('renew');
      return;
    }
    try { localStorage.removeItem('gutmind_last_report'); } catch (e) {}
    exitReportView();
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

  /* ============ 6. 付费墙 ============ */
  function planHTML() {
    return '' +
      '<div class="gm-plans">' +
        '<button type="button" class="gm-plan gm-plan--monthly" data-plan="monthly">' +
          '<span class="gm-ribbon">Start here</span>' +
          '<span class="gm-plan-price">$9.90<span class="gm-plan-per">/month</span></span>' +
          '<span class="gm-plan-sub">Cancel anytime · unlock everything</span>' +
        '</button></div>' +
        '<button type="button" class="gm-plan gm-plan--annual" data-plan="annual">' +
          '<span class="gm-plan-price">$59.90<span class="gm-plan-per">/year</span></span>' +
          '<span class="gm-plan-sub">About $5 a month · billed yearly</span>' +
        '</button></div>' +
      '</div>' +
      '<div class="trust-badges" style="margin-top:12px"><span>🔒 Secure checkout</span> | <span>🛡️ GDPR Compliant</span></div>';
  }

  var PREMIUM_CACHED = null; // { premium, plan, status } — 服务端订阅状态缓存
  var SUB_CACHE_KEY = 'gutmind_sub_cache_v1';

  // 本地是否有登录 session 缓存（auth 模块可能尚未完成恢复）
  function hasSessionCache() {
    try {
      var s = JSON.parse(localStorage.getItem('gutmind_auth_v1') || 'null');
      return !!(s && s.access_token);
    } catch (e) { return false; }
  }

  // 本地订阅缓存：上次成功拿到的 premium 状态（30 分钟内有效）
  // 用于刷新时订阅/登录尚未加载完成前，乐观保持解锁，避免付费墙闪烁
  function cachedPremium() {
    try {
      var c = JSON.parse(localStorage.getItem(SUB_CACHE_KEY) || 'null');
      return !!(c && c.premium && (Date.now() - c.t) < 30 * 60 * 1000);
    } catch (e) { return false; }
  }

  function fetchSubscription() {
    var auth = window.GutMindAuth;
    if (!auth || !auth.isLoggedIn || !auth.isLoggedIn()) { PREMIUM_CACHED = null; return Promise.resolve(null); }
    return auth.getToken().then(function (t) {
      if (!t) { return null; }
      return fetch('/api/subscription', { headers: { 'Authorization': 'Bearer ' + t } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          PREMIUM_CACHED = d;
          // 成功后写本地缓存（刷新时乐观解锁用）
          try {
            if (d) { localStorage.setItem(SUB_CACHE_KEY, JSON.stringify({ t: Date.now(), premium: !!d.premium, status: d.status, expired: !!d.expired })); }
          } catch (e) {}
          return d;
        })
        .catch(function () { return null; }); // 失败保留 PREMIUM_CACHED，不置 null 避免误锁
    });
  }

  function buildFeedbackBar() {
    var rs = $('resultSection');
    if (!rs || $('gmFeedbackBar')) { return; }
    var bar = document.createElement('div');
    bar.id = 'gmFeedbackBar';
    bar.className = 'gm-feedback-bar';
    bar.innerHTML =
      '<div class="gm-feedback-row1">' +
        '<span class="gm-feedback-q">Was this report helpful?</span>' +
        '<div class="gm-feedback-emojis">' +
          '<button type="button" data-rating="good" title="Helpful">🙂</button>' +
          '<button type="button" data-rating="ok" title="Okay">😐</button>' +
          '<button type="button" data-rating="bad" title="Not helpful">🙁</button>' +
        '</div>' +
      '</div>' +
      '<div class="gm-feedback-extra" id="gmFeedbackExtra">' +
        '<input type="text" class="gm-feedback-input" id="gmFeedbackComment" maxlength="500" placeholder="Optional: leave a line for other users">' +
        '<label class="gm-feedback-share"><input type="checkbox" id="gmFeedbackShare" checked> OK to share anonymously</label>' +
        '<button type="button" class="gm-feedback-send" id="gmFeedbackSend">Send</button>' +
      '</div>';
    rs.appendChild(bar);

    var btns = bar.querySelectorAll('button[data-rating]');
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(btns, function (x) { x.classList.remove('gm-selected'); });
        b.classList.add('gm-selected');
        bar.setAttribute('data-current-rating', b.getAttribute('data-rating'));
        var extra = $('gmFeedbackExtra');
        if (extra) { extra.classList.add('is-open'); }
        var input = $('gmFeedbackComment');
        if (input) { input.focus(); }
      });
    });

    var send = $('gmFeedbackSend');
    if (send) {
      send.addEventListener('click', function () {
        var rating = bar.getAttribute('data-current-rating') || 'good';
        var input = $('gmFeedbackComment');
        var shareBox = $('gmFeedbackShare');
        submitFeedback(rating, input ? input.value : '', !!(shareBox && shareBox.checked), bar);
      });
    }
  }

  function submitFeedback(rating, comment, shareOk, bar) {
    fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating: rating, comment: comment || '', share_ok: !!shareOk })
    }).then(function (r) { return r.json(); }).then(function () {
      var shareOkSaved = !!shareOk && (comment || '').trim().length >= 8;
      bar.innerHTML = '<span class="gm-feedback-thanks">' +
        (shareOkSaved ? 'Thank you! Your note helps us improve.' : 'Thanks! Your feedback helps us improve.') +
        '</span>';
    }).catch(function () {
      bar.innerHTML = '<span class="gm-feedback-thanks">Thanks for the feedback!</span>';
    });
  }

  // 订阅已到期（曾经有方案，现在不再有效）——报告可读，但更新/复测需续费
  function cachedExpired() {
    try {
      var c = JSON.parse(localStorage.getItem(SUB_CACHE_KEY) || 'null');
      return !!(c && c.expired && (Date.now() - c.t) < 30 * 60 * 1000);
    } catch (e) { return false; }
  }

  function isPremium() {
    return !!(PREMIUM_CACHED && PREMIUM_CACHED.premium);
  }

  function isExpired() {
    if (PREMIUM_CACHED) { return !!PREMIUM_CACHED.expired; }
    return cachedExpired();
  }

  function renderEndedNote() {
    var rs = $('resultSection');
    if (!rs || $('gmEndedNote')) { return; }
    var box = document.createElement('div');
    box.id = 'gmEndedNote';
    box.className = 'gm-ended-note';
    box.innerHTML =
      '<span>Your plan has ended \u2014 your report stays yours to read. Renew to keep updating.</span>' +
      '<button type="button" id="gmEndedRenew">Renew</button>';
    rs.insertBefore(box, rs.firstChild);
    var b = $('gmEndedRenew');
    if (b) { b.addEventListener('click', function () { openPaywallModal('renew'); }); }
  }

  function removeEndedNote() {
    var n = $('gmEndedNote');
    if (n && n.parentNode) { n.parentNode.removeChild(n); }
  }

  function applyPaywall() {
    var content = $('gmPremiumContent');
    if (!content) { return; }

    // 到期用户：已生成的报告继续可读；只是不能再更新/复测，顶部给一句温和的续费提示
    if (isExpired()) {
      content.classList.remove('gm-premium-locked');
      content.classList.add('gm-unlocked');
      var pwE = $('gmPaywallSection');
      if (pwE) { pwE.style.display = 'none'; }
      renderEndedNote();
      renderUpdateButton(window.__GM_LAST_RAW || null);
      return;
    }
    removeEndedNote();

    var auth = window.GutMindAuth;
    var loggedIn = !!(auth && auth.isLoggedIn && auth.isLoggedIn());
    // 解锁：服务端确认 premium；或（本地有登录缓存 + 订阅缓存显示 premium）——刷新时乐观解锁，避免闪烁
    if (isPremium() || ((loggedIn || hasSessionCache()) && cachedPremium())) {
      content.classList.remove('gm-premium-locked');
      content.classList.add('gm-unlocked');
      var pw0 = $('gmPaywallSection');
      if (pw0) { pw0.style.display = 'none'; }
      return;
    }
    content.classList.remove('gm-unlocked');
    content.classList.add('gm-premium-locked');
    var pw = $('gmPaywallSection');
    if (pw) { pw.style.display = ''; }
    // 付费墙始终显示真实内容（标题/副标题/三项清单是 HTML 写死的，这里不再覆盖）
    // 只把按钮区换成真实价格；未登录点购买时才在 startCheckout 里提示登录
    var plans = $('gmPaywallPlans');
    if (plans) {
      plans.innerHTML = planHTML();
      var st = PREMIUM_CACHED && PREMIUM_CACHED.status;
      if (st === 'pending') {
        plans.innerHTML = '<p class="gm-pending-note">Your payment is being confirmed — this usually takes a minute. Refresh to check.</p>' + plans.innerHTML;
      }
    }
  }
  function unlockPremium() {
    // 服务端是权威：重新拉取订阅状态，premium 才解锁（不再只信浏览器本地标记）
    fetchSubscription().then(function () { applyPaywall(); });
  }

  /* ---- 付款返回后的确认提示（付完钱跳回站上，必须明确告诉他"开通了"） ---- */
  var noticeTimer = null;
  function showNotice(msg, kind) {
    var el = $('gmNotice');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gmNotice';
      el.innerHTML = '<span class="gm-notice-txt"></span><button type="button" class="gm-notice-x" aria-label="Dismiss">&times;</button>';
      document.body.appendChild(el);
      el.querySelector('.gm-notice-x').addEventListener('click', hideNotice);
    }
    el.className = 'gm-notice gm-notice--' + (kind || 'info');
    var t = el.querySelector('.gm-notice-txt');
    if (t) { t.textContent = msg; }
    void el.offsetWidth;
    el.classList.add('is-open');
    document.body.classList.add('gm-notice-open');
    if (noticeTimer) { clearTimeout(noticeTimer); noticeTimer = null; }
  }
  function hideNotice() {
    var el = $('gmNotice');
    if (el) { el.classList.remove('is-open'); }
    document.body.classList.remove('gm-notice-open');
    if (noticeTimer) { clearTimeout(noticeTimer); noticeTimer = null; }
  }
  function autoHideNotice(ms) {
    if (noticeTimer) { clearTimeout(noticeTimer); }
    noticeTimer = setTimeout(hideNotice, ms || 10000);
  }

  function handleCheckoutReturn() {
    var params;
    try { params = new URLSearchParams(location.search); } catch (e) { return; }
    var state = params.get('checkout');
    var subId = params.get('subscription_id') || params.get('ba_token');
    if (!state && subId) { state = 'success'; }
    if (!state) { return; }

    // 立刻清掉 URL 参数，刷新时不再重复提示
    try {
      var u = new URL(location.href);
      ['checkout', 'subscription_id', 'ba_token', 'PayerID'].forEach(function (k) { u.searchParams.delete(k); });
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}

    if (state === 'cancel') {
      showNotice('No charge was made — you can subscribe anytime.', 'info');
      autoHideNotice(9000);
      return;
    }
    if (state !== 'success') { return; }

    showNotice('Confirming your subscription…', 'info');
    var waitTries = 0, premiumTries = 0, MAX_PREMIUM = 15; // 15 次 x 4 秒 ≈ 1 分钟
    var subIdSent = false;
    var poll = function () {
      var a = window.GutMindAuth;
      if (!a || !a.isLoggedIn || !a.isLoggedIn()) {
        waitTries++;
        if (waitTries <= 8) { setTimeout(poll, 1500); return; } // 等登录态恢复，最多约 12 秒
        showNotice('Thanks for subscribing! Sign in with the same email to unlock your plan.', 'info');
        autoHideNotice(14000);
        return;
      }
      // 关键：把 PayPal 订阅号登记到账户上，后续续费/取消都靠它关联
      if (subId && !subIdSent) {
        subIdSent = true;
        a.getToken().then(function (t) {
          var h = { 'Content-Type': 'application/json' };
          if (t) { h['Authorization'] = 'Bearer ' + t; }
          return fetch('/api/subscription', { method: 'POST', headers: h, body: JSON.stringify({ action: 'activate', paypal_subscription_id: subId }) });
        }).catch(function () {});
      }
      fetchSubscription().then(function () {
        if (isPremium()) {
          applyPaywall();
          showNotice('Welcome to Premium — your plan is active and everything is unlocked.', 'ok');
          try { if (window.gmTrack) { window.gmTrack('purchase_complete', {}); } } catch (e) {}
          autoHideNotice(14000);
          return;
        }
        premiumTries++;
        if (premiumTries < MAX_PREMIUM) { setTimeout(poll, 4000); return; }
        applyPaywall();
        showNotice('Payment received. Your access unlocks within a few minutes — refresh in a minute.', 'info');
        autoHideNotice(20000);
      }, function () {
        premiumTries++;
        if (premiumTries < MAX_PREMIUM) { setTimeout(poll, 4000); return; }
        showNotice('Payment received. Refresh the page in a minute to unlock.', 'info');
        autoHideNotice(20000);
      });
    };
    poll();
  }

  function startCheckout(plan) {
    try { if (window.gmTrack) { window.gmTrack('begin_checkout', { plan: plan || 'annual' }); } } catch (e) {}
    var auth = window.GutMindAuth;
    if (auth && auth.isLoggedIn && auth.isLoggedIn()) {
      auth.getToken().then(function (t) {
        showToast('Opening secure checkout...');
        var headers = { 'Content-Type': 'application/json' };
        if (t) { headers['Authorization'] = 'Bearer ' + t; }
        fetch('/api/checkout', {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({ plan: plan || 'annual' })
        }).then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.url) { window.location.href = d.url; }
            else { showToast('Checkout is temporarily unavailable. Please try again later.'); }
          })
          .catch(function () { showToast('Checkout is temporarily unavailable. Please try again later.'); });
      });
    } else {
      showToast('Sign in to subscribe and save your plan to your account.');
      if (auth && auth.open) { auth.open(); }
    }
  }

  /* ============ 7. AI 追问 ============ */
  var ASK_KEY = 'gutmind_ask_v1';
  var ASK_LIMIT = 2;
  var ASK_PREMIUM_LIMIT = 50;
  var ASK_CLOUD_REMAINING = null;
  var LAST_REPORT = null; // { stress, gut, goal, pattern, summary }
  var IN_REPORT = false;
  function askState() {
    var s = store.get(ASK_KEY, null);
    if (s && s.date === todayKey()) { return s; }
    return { date: todayKey(), used: 0 };
  }
  function askSave(s) { store.set(ASK_KEY, s); }

  function updateAskCounter() {
    var auth = window.GutMindAuth;
    var loggedIn = !!(auth && auth.isLoggedIn && auth.isLoggedIn());
    // 试用期 / 会员：无限提问，不显示剩余次数
    if (isPremium()) {
      var label = 'Unlimited questions — Premium';
      txt('askCounter', label);
      var b0 = $('askSend');
      if (b0) { b0.classList.remove('is-disabled'); }
      return;
    }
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

  var __askBusy = false;
  function setAskBusy(b) {
    __askBusy = b;
    var btn = $('askSend');
    if (btn) {
      btn.disabled = b;
      btn.textContent = b ? 'Thinking…' : 'Ask';
    }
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
    setAskBusy(true);
    auth.getToken().then(function (t) {
      if (!t) { setAskBusy(false); updateAskCounter(); return; }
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
            if (d.remaining === 0) {
              if (isPremium()) { showToast('Daily limit reached — come back tomorrow.'); }
              else { showToast('That was your last free question today. Upgrade for unlimited.'); }
            }
          } else if (d && d.error === 'limit') {
            if (pending) { pending.remove(); }
            if (isPremium()) { showToast('Daily limit reached — come back tomorrow.'); }
            else { openPaywallModal(); }
          } else if (d && d.error === 'Not authenticated') {
            if (pending) { pending.textContent = 'Please sign in again to continue.'; }
            ASK_CLOUD_REMAINING = null; updateAskCounter();
          } else {
            if (pending) { pending.textContent = 'Something went wrong. Please try again in a moment.'; }
          }
          setAskBusy(false);
        })
        .catch(function () {
          if (pending) { pending.textContent = 'Network hiccup - please try again.'; }
          setAskBusy(false);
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
    if (__askBusy) { return; }
    var input = $('askInput');
    var q = input ? input.value.trim() : '';
    if (!q) { showToast('Type a question first.'); return; }
    var auth = window.GutMindAuth;
    if (auth && auth.isLoggedIn && auth.isLoggedIn()) { askCloud(q, input); return; }
    // 未登录：引导登录。登录后追问走真 AI（试用期无限、免费每天2次）。
    showToast('Sign in to ask GutMind AI.');
    if (auth && auth.open) { auth.open(); }
  }

  function openPaywallModal(reason) {
    var renew = reason === 'renew';
    var titleTxt = renew ? 'Resume your plan' : 'You used your 2 free questions today';
    var subTxt = renew
      ? 'Your plan has ended. Renew to keep updating your report and taking new checks.'
      : 'Go unlimited and keep asking about your own report.';
    var m = $('gmPaywallModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'gmPaywallModal';
      m.className = 'gm-modal';
      m.innerHTML = '<div class="gm-modal-card">' +
        '<button type="button" class="gm-modal-close" id="gmModalClose" aria-label="Close">\u00d7</button>' +
        '<div class="gm-lock" style="font-size:26px;margin-bottom:6px">\u{1F512}</div>' +
        '<h3 class="gm-overlay-title" style="font-size:17px;color:#003F3C;margin-bottom:4px">' + titleTxt + '</h3>' +
        '<p class="gm-overlay-sub" style="font-size:12.5px;color:#6B7280;margin:0 auto 14px;max-width:300px;line-height:1.5">' + subTxt + '</p>' +
        planHTML() +
      '</div>';
      document.body.appendChild(m);
      m.addEventListener('click', function (e) { if (e.target === m) { closeModal(); } });
      var c = $('gmModalClose');
      if (c) { c.addEventListener('click', closeModal); }
    }
    var tEl = m.querySelector('.gm-overlay-title');
    if (tEl) { tEl.textContent = titleTxt; }
    var sEl = m.querySelector('.gm-overlay-sub');
    if (sEl) { sEl.textContent = subTxt; }
    m.classList.add('gm-modal--open');
  }
  function closeModal() { var m = $('gmPaywallModal'); if (m) { m.classList.remove('gm-modal--open'); } }

  /* ============ 8. DOM 注入 ============ */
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

  /* ============ 9. 初始化 ============ */
  function init() {
    injectStyles();
    document.body.classList.add('gm-view-quiz');
    buildQuiz();
    buildAsk();
    buildFooter();
    softCleanCopy();

    // 恢复上次答题（刷新后睡眠板块仍能按体质判池，方子不变）
    try {
      var _savedAnswers = JSON.parse(localStorage.getItem('gutmind_answers_v1') || 'null');
      if (_savedAnswers && (!window.__GM_ANSWERS || !window.__GM_ANSWERS.tongue)) {
        window.__GM_ANSWERS = _savedAnswers;
        __gmAnswers = _savedAnswers;
      }
    } catch (e) {}

    var __retake = false;
    try { __retake = /[?&]retake=1/.test(location.search); } catch (e) {}
    if (__retake && isExpired()) { __retake = false; } // 到期用户不要清掉旧报告
    if (__retake) {
      try { localStorage.removeItem('gutmind_last_report'); } catch (e) {}
      if (window.GutMindTrack && window.GutMindTrack.reset) { window.GutMindTrack.reset(); }
      // 修复：清掉 URL 里的 retake，否则每次刷新都会再次触发"清报告重测"，导致报告丢失回主页
      try {
        var _u = new URL(location.href);
        _u.searchParams.delete('retake');
        history.replaceState(null, '', _u.pathname + _u.search + _u.hash);
      } catch (e) {}
    }
    var __saved = __retake ? null : store.get('gutmind_last_report');
    if (__saved && __saved.report) {
      document.body.classList.remove('gm-view-quiz');
      document.body.classList.add('gm-view-report');
      renderReport(__saved.report);
    }

    document.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== document) {
        if (t.classList && t.classList.contains('gm-plan')) {
          var _plan = t.getAttribute('data-plan');
          if (_plan) { startCheckout(_plan); }
          return;
        }
        t = t.parentNode;
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { updateAskCounter(); }
    });

    var _lastAuthRun = 0;
    document.addEventListener('gm:auth', function () {
      var _t = Date.now();
      if (_t - _lastAuthRun < 1500) { return; } // 防抖：1.5 秒内重复广播直接忽略
      _lastAuthRun = _t;
      fetchAskQuota();
      fetchSubscription().then(function () { applyPaywall(); });
      // 邀请：登录/注册成功后立即结算（不要求先做完测试）
      redeemReferral();
      renderInviteStats();
    });

    window.addEventListener('popstate', function (e) {
      var saved = store.get('gutmind_last_report');
      var showingReport = document.body.classList.contains('gm-view-report');
      if (saved && saved.report) {
        if (!showingReport) {
          document.body.classList.remove('gm-view-quiz');
          document.body.classList.add('gm-view-report');
          renderReport(saved.report);
        }
      } else if (showingReport) {
        exitReportView();
      }
    });

    fetchAskQuota();
    fetchSubscription().then(function () { applyPaywall(); });
    handleCheckoutReturn();
    // 邀请链接进来先存下邀请码（哪怕还没登录/还没做测试），避免中途跳走丢失
    try { if (/[?&]ref=/.test(location.search)) { redeemReferral(); } } catch (e) {}
  }

  window.handleAnalyze = handleAnalyze;
  window.startAnalysis = handleAnalyze;
  window.renderReport = renderReport;
  window.unlockPremium = unlockPremium;
  // ---- 邀请兑换：被邀请人完成测试后，给"分享的人"加 7 天（被邀请人不加）----
  var REF_PENDING_KEY = 'gutmind_ref_pending';
  function redeemReferral() {
    try {
      var m = location.search.match(/[?&]ref=([a-zA-Z0-9]+)/);
      var code = '';
      if (m) {
        code = m[1];
        try { localStorage.setItem(REF_PENDING_KEY, code); } catch (e) {}
      } else {
        try { code = localStorage.getItem(REF_PENDING_KEY) || ''; } catch (e) {}
      }
      if (!code) { return; }
      var auth = window.GutMindAuth;
      // 未登录：邀请码已存本地，等登录后由 gm:auth 再结算
      if (!auth || !auth.isLoggedIn || !auth.isLoggedIn()) { return; }
      auth.getToken().then(function (t) {
        if (!t) { return; }
        fetch("/api/referral", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + t },
          body: JSON.stringify({ action: "redeem", code: code, finished: true })
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (!d || d.error) { return; }
          try { localStorage.removeItem(REF_PENDING_KEY); } catch (e) {}
          // 被邀请人本身不获得天数（奖励只给分享者），所以这里不弹"你获得了"的提示
          renderInviteStats();
        }).catch(function () {});
      });
    } catch (e) {}
  }

  // 分享区显示"已获得多少天"——让奖励可见、可验证（避免用户以为没给）
  function renderInviteStats() {
    var el = $('inviteStats');
    if (!el) { return; }
    var auth = window.GutMindAuth;
    if (!auth || !auth.isLoggedIn || !auth.isLoggedIn()) {
      el.textContent = 'Sign in to get your personal invite link and start earning free days.';
      return;
    }
    auth.getToken().then(function (t) {
      if (!t) { return; }
      fetch('/api/referral', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t },
        body: JSON.stringify({ action: 'me' })
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || d.error) { return; }
        if (d.invitedCount > 0) {
          el.textContent = '\u2705 ' + d.invitedCount + ' friend' + (d.invitedCount === 1 ? '' : 's') + ' joined through your link.';
          el.style.color = '#15803D';
        } else {
          el.textContent = 'Share your link — every new member helps GutMind grow.';
        }
      }).catch(function () {});
    });
  }

  window.askAI = askAI;
  window.gmIsPremium = isPremium;
  window.gmStartCheckout = startCheckout;
  window.__GM_tongueSVG = tongueSVG;
  window.__GM_TONGUE_OPTS = GM_TONGUE_OPTS;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();