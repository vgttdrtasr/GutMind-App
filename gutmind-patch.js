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
    '.gm-score-grade{font-size:13px;font-weight:700;margin-left:auto}',
    '.gm-score-bars{display:flex;flex-direction:column;gap:9px}',
    '.gm-score-bar-row{display:flex;align-items:center;gap:8px}',
    '.gm-score-bar-name{font-size:11.5px;color:#6B7280;width:110px;flex:0 0 auto;white-space:nowrap}',
    '.gm-score-track{flex:1;height:6px;background:#F0EFEA;border-radius:4px;overflow:hidden}',
    '.gm-score-fill{height:100%;border-radius:6px;transition:width .6s ease}',
    '.gm-score-bar-val{font-size:12px;font-weight:700;color:#003F3C;width:26px;text-align:right;flex:0 0 auto}',
    '.gm-greeting{font-size:15px;color:#003F3C;font-weight:600;margin:0 0 14px;text-align:left}',
    '.gm-score-note{font-size:12.5px;color:#6B7280;margin:12px 0 0;text-align:left;line-height:1.5}',
    '.gm-sharebox{margin-top:28px;padding:22px;border:1px solid #E9E5D9;border-radius:14px;background:#FFFCF8;text-align:left}',
    '.gm-sharebox h4{font-size:15px;color:#003F3C;margin:0 0 8px}',
    '.gm-sharebox p{font-size:13px;color:#374151;line-height:1.6;margin:0 0 14px}',
    '.gm-share-one{display:block;width:100%;padding:12px 16px;background:#fff;color:#003F3C;border:1.5px solid #003F3C;border-radius:12px;font-size:14px;font-weight:600;font-family:inherit;cursor:pointer;transition:background .2s,color .2s}',
    '.gm-share-one:hover{background:#003F3C;color:#fff}',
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
    '.gm-premium-locked{display:none}',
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
    '.gm-plan7-value{font-size:13px;color:#003F3C;background:#FFF7ED;border-left:3px solid #D4A373;padding:9px 12px;border-radius:6px;margin:8px 0;line-height:1.55;font-style:italic}',
    '.gm-plan7-forbid{font-size:13px;color:#B42318;line-height:1.55;margin:6px 0}',
    '.gm-plan7-recipe{font-size:13px;color:#5B4636;background:#F5F0E6;border-radius:6px;padding:9px 12px;margin:8px 0;line-height:1.55}',
    '.gm-plan7-basket{background:#F7F5EF;border:1px solid #E9E5D9;border-radius:10px;padding:10px 12px;margin:10px 0;font-size:13px;color:#374151;line-height:1.6}',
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
    '.gm-summary-list{margin:10px 0 0;padding-left:22px}',
    '.gm-summary-list li{font-size:15px;color:#003F3C;line-height:1.6;margin-bottom:8px}',
    '.gm-save-reminder{background:#FFFCF8}',
    '.gm-save-pdf{display:block;width:100%;padding:15px 16px;background:#003F3C;color:#fff;border:none;border-radius:12px;font-size:15px;font-weight:700;font-family:inherit;cursor:pointer;margin-top:14px;transition:background .2s,transform .15s}',
    '.gm-save-pdf:hover{background:#005a56;transform:translateY(-1px)}',
    '.gm-unlock-timer{font-size:12.5px;color:#9A6B3F;background:#FFF7ED;border:1px solid #FED7AA;border-radius:10px;padding:9px 12px;margin:0 0 12px;text-align:center;line-height:1.5}',
    '@media print{body *{visibility:hidden}#resultSection,#resultSection *{visibility:visible}#resultSection{position:absolute;left:0;top:0;width:100%;border:none;box-shadow:none}#gmBackTop,#gmAskBox,#gmShareBox,.lead-gen-box,.footer-links,#gmFeedbackBar,#gmPaywallSection,#gmSaveReminder,#gmUnlockTimer,#gmUpdatePlan,.gm-plan-status{display:none !important}#gmPremiumContent{filter:none !important;opacity:1 !important;display:block !important}}',
    '@media(max-width:520px){.gm-plan-price{line-height:1.3}.gm-plan-per{display:block;font-size:12px;margin-left:0;margin-top:5px;opacity:.85}}',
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
  /* 7 天饮食计划专用的体质映射：6 套，比睡眠方案更细（白厚腻按寒热拆两套） */
  function dietPoolFor(a) {
    var tongue = a && a.tongue ? a.tongue : '';
    var hotcold = a && a.hotcold ? a.hotcold : '';
    if (tongue === 'gray_black') { return 'flag'; }
    if (tongue === 'pink_thin') { return 'steady'; }
    if (tongue === 'pale_swollen') { return 'cold_tired'; }
    if (tongue === 'red_no_coat') { return 'dry_hot'; }
    if (tongue === 'yellow_thick') { return 'hot_foggy'; }
    if (tongue === 'white_thick_dry') {
      if (hotcold === 'cold_hands') { return 'cold_damp'; }
      return 'damp_heat';
    }
    if (hotcold === 'cold_hands') { return 'cold_tired'; }
    if (hotcold === 'hot_sweat') { return 'hot_foggy'; }
    if (hotcold === 'hot_palms') { return 'dry_hot'; }
    return 'steady';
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
    cold_damp: {
      intro: 'Your tongue is thick and white with a cold feel. In Chinese medicine that is cold dampness sitting in the middle — heavy, wet, and putting out the fire. This week is not about eating less. It is about eating the right things and cutting the ones that feed it.',
      basket: ['pumpkin', 'sweet potato or Chinese yam', 'fresh ginger', 'ground turmeric', 'black pepper', 'spinach', 'kale', 'garlic', 'bone broth', 'pearl barley', 'oat or almond milk', 'brown rice'],
      days: [
        { t: 'The dampness audit', value: 'Your bloating is probably not from eating too much. It is from eating things that create dampness — and most people do it at every meal without knowing.', forbid: 'Dairy, raw salad, and iced drinks. All three today, none of them.', do: 'Warm cooked vegetables. Swap the raw spinach for sauteed spinach. Swap cow’s milk for oat or almond milk.', why: 'In Chinese medicine, dampness is heaviness the body cannot fully process. Dairy, cold raw food and ice are the classic three that keep it coming back.', watch: 'Does your stomach feel less heavy after lunch than usual?' },
        { t: 'Ignite the stomach fire', value: 'If you drink iced drinks most days, the fire that cooks your food runs low. Food then sits instead of being processed — and that sitting is the gas.', recipe: 'Golden ginger-turmeric tea: a few slices of fresh ginger, a small spoon of turmeric, a pinch of black pepper, hot water. Drink it before breakfast.', do: 'This replaces your morning coffee for one day. Food can come after.', why: 'Ginger is the traditional warming root — it disperses cold. Turmeric moves the blood and warms the middle. Black pepper helps the body take up the turmeric, which is why it goes in.', watch: 'Do you feel warmth in your stomach within the first hour?' },
        { t: 'The Spleen Qi bowl', value: 'You do not need a Chinese herbal shop. Two things you can find at any Whole Foods do the work.', do: 'For dinner, a pumpkin and yam soup — sweet potato if you cannot find yam. Blended smooth, warm, with a little fresh ginger.', why: 'In Chinese medicine, yellow foods enter the Spleen, and the Spleen is the organ that turns food into energy. Pumpkin and yam are the two gentlest, most grounding yellow foods there are.', watch: 'Is your tongue coating a little thinner tomorrow morning?' },
        { t: 'The 30-chew rule', value: 'Digestion starts in your mouth. Most people chew about ten times a bite — the body does better with closer to thirty.', do: 'Eat normally, but chew every mouthful about 30 times. Then walk for ten minutes — slow and easy, not a workout.', why: 'In Chinese medicine, food that arrives half-chewed sits and ferments. The walk after eating helps the middle move it along instead of stagnating.', watch: 'Is there less bloating an hour after your largest meal?' },
        { t: 'The warm salad swap', value: 'You do not have to give up salad. You just have to cook it.', do: 'Take the cold kale or spinach salad and saute it instead — olive oil, a little garlic, a few shreds of fresh ginger. Warm, still green, still a salad in spirit.', why: 'Raw greens are cold and hard to process; cooked greens with ginger are warm and easy. The ginger is the trick — it takes the chill off the vegetables.', watch: 'Does dinner feel lighter than your usual salad?' },
        { t: 'The liquid dinner', value: 'There is an old Chinese line: when the Stomach is unsettled, sleep is unsettled. Dinner is where that starts.', do: 'Tonight, skip the steak or the burger. A bowl of bone broth, or a soft congee, and finish eating by 7pm.', why: 'A light, warm, liquid dinner lets the middle rest overnight instead of working. That rest is what makes the next morning feel clear.', watch: 'Do you wake less heavy and less puffy tomorrow?' },
        { t: 'The tongue check', value: 'This is the day you get to see whether it worked — with your own eyes, not mine.', do: 'First thing tomorrow, before you eat or drink, look at your tongue in the mirror. Compare the coating to what it was on Day 1. Then come back to getgutmind.com and retake the check — your tongue is the score.', why: 'In Chinese medicine, the tongue is the clearest daily readout of digestion. A thinner, cleaner coat is the signal that the dampness is moving.', watch: 'If it looks thinner, the week worked. If not, that is information too — go back to the dairy and the ice first.' }
      ]
    },
    cold_tired: {
      intro: 'Your tongue is pale with a little puffiness and tooth marks. In Chinese medicine that means the Spleen’s fire is running low — it needs warmth and regular meals to do its work. This week is about feeding that fire, not starving it.',
      basket: ['oatmeal', 'eggs', 'dates', 'fresh ginger', 'chicken thighs', 'beef stew meat', 'sweet potato', 'spinach', 'bone broth', 'brown rice', 'almonds', 'orange'],
      days: [
        { t: 'The fuel audit', value: 'Feeling cold and tired all day is often not a lack of sleep. It is a lack of warm, regular fuel — and most people skip breakfast and drink iced coffee instead.', forbid: 'Skipped meals, iced coffee, and cold cereal. None of them today.', do: 'Three meals at roughly the same hours, all of them warm. Nothing straight from the fridge.', why: 'In Chinese medicine, the Spleen is the body’s cook. A low fire cannot run on cold fuel and missed meals — regularity is half the medicine.', watch: 'Do you feel warmer by mid-morning than you usually do?' },
        { t: 'The ginger-date tea', value: 'This is the one cup that does more for a cold, tired body than any coffee — and it costs almost nothing.', recipe: 'Ginger-date tea: three slices of fresh ginger, two pitted dates, hot water. Steep ten minutes. Sip it through the morning.', do: 'This is your morning drink. Coffee can come after food, never instead of it.', why: 'Ginger is warming and moves the cold out; dates are the traditional sweet food that builds energy. Together they wake a low fire without a caffeine spike and crash.', watch: 'Do your hands feel warmer by the afternoon?' },
        { t: 'The warm breakfast anchor', value: 'The body clock gives the Stomach its strongest hour between 7 and 9 in the morning. That is the one window to feed a low fire well.', do: 'Cooked oatmeal with dates, or two eggs on toast. Protein and warmth in the same meal.', why: 'A warm breakfast at the Stomach’s peak hour does double duty — it feeds the fire and sets the rhythm for the whole day.', watch: 'Are you hungry at noon instead of starving?' },
        { t: 'Protein at every meal', value: 'A tired body is often a body running on carbohydrates alone. Protein is what makes warmth last.', do: 'Add one palm-sized portion of protein to each meal — eggs, chicken, beef, or lentils. Not a mountain, just a palm.', why: 'In Chinese terms, protein is the fuel that holds the fire steady rather than letting it flare and die. Steady beats spiky.', watch: 'Is the afternoon dip less steep than usual?' },
        { t: 'The 3pm crash fix', value: 'The 3pm crash is not a coffee problem. It is the fire running out — and the usual fix makes it worse.', do: 'At 3pm, instead of coffee or sugar, have a small handful of almonds and a cup of warm water with a slice of orange.', why: 'In the body clock, the afternoon is when a low fire dips lowest. Slow, warming food steadies it; caffeine and sugar borrow energy you do not have.', watch: 'Do you get through the late afternoon without a second coffee?' },
        { t: 'The soup dinner', value: 'A cold body sleeps badly on a cold, heavy dinner. Warmth at night is the cheapest sleep aid there is.', do: 'Tonight, a chicken and root-vegetable soup, or a beef stew with carrots and sweet potato. Finish by 7pm.', why: 'A slow-cooked, warm dinner delivers heat and nourishment at once, and lets the middle rest overnight instead of working through it.', watch: 'Do you fall asleep faster and wake less cold?' },
        { t: 'The energy check', value: 'You are not measuring this by feelings alone — you are measuring it by your tongue and your hands.', do: 'Tomorrow morning, look at your tongue: is it a little less pale and puffy? Are your hands warmer? Then retake the check at getgutmind.com and compare.', why: 'In Chinese medicine, a pale, puffy tongue is the clearest sign of a weak fire. A pinker, tighter tongue is the sign it is coming back.', watch: 'If nothing has shifted, look at the skipped breakfast and the iced drinks before anything else.' }
      ]
    },
    dry_hot: {
      intro: 'Your tongue is red with little coating. In Chinese medicine that is the body’s moisture — its yin — running low while the fire burns high. This week is about replenishing and cooling, gently, without going iced.',
      basket: ['pears', 'honey', 'oats', 'cucumber', 'zucchini', 'spinach', 'plain yogurt', 'white fish', 'sesame seeds', 'watermelon (in season)', 'brown rice', 'almonds'],
      days: [
        { t: 'The moisture audit', value: 'Dry mouth, hot palms and a red tongue are not just “running warm”. In Chinese medicine they mean the body’s cooling moisture is low — and spicy, fried and alcohol burn what is left.', forbid: 'Spicy food, fried food, and alcohol. All three for one day.', do: 'Soft, moist, cooked food. Soup, steamed vegetables, porridge — nothing dry and nothing charred.', why: 'In Chinese medicine, dryness and heat feed each other. Every spicy or fried meal uses up moisture you cannot easily get back.', watch: 'Does your mouth feel less dry by tonight?' },
        { t: 'The pear-honey ritual', value: 'This is the classic Chinese remedy for a dry, heated body — and it tastes like dessert.', recipe: 'Stewed pear: one pear, cubed, simmered ten minutes in a little water with rock sugar or honey. Eat it warm.', do: 'One bowl in the evening, or in the morning if your throat feels dry.', why: 'Pears are the traditional moistening fruit — cooling without being cold, and gentle on the throat. Honey adds moisture of its own.', watch: 'Is your throat less scratchy by the next morning?' },
        { t: 'The moist breakfast', value: 'A dry body does worst with a dry breakfast. Toast and coffee first thing is the least helpful start you can give it.', do: 'Soft oats with pear, or plain yogurt with a little honey. Nothing dry, nothing fried.', why: 'The morning is when the body is most open to moisture. A soft, wet breakfast restores what the night used up.', watch: 'Are your lips less dry by mid-morning?' },
        { t: 'Cooked, not raw', value: 'For a hot, dry body, cooked food is gentler than a raw salad — it arrives with water already in it.', do: 'Lightly steamed or quick-sauteed vegetables — zucchini, spinach, cucumber in a soup — rather than a big raw salad or anything fried.', why: 'Water-rich vegetables, lightly cooked, deliver moisture without adding heat. Fried and charred food does the opposite.', watch: 'Does your tongue look a little less red by day 5?' },
        { t: 'Hydration without ice', value: 'Iced water feels cooling, but it is not the same as moisture — and in Chinese medicine it shocks the middle.', do: 'Room-temperature water all day, with cucumber or pear slices if you like. Skip the iced drinks.', why: 'A dry, heated body needs gentle replenishment, not a shock. Cool-but-not-iced fluids soak in; ice mostly passes through.', watch: 'Do you feel less thirsty through the day?' },
        { t: 'The light dinner', value: 'Heat that sleeps badly becomes heat that wakes you at 3am. Dinner is the lever.', do: 'Steamed white fish with zucchini and a little rice, or a vegetable soup. Light, warm, moist. Finish by 7pm.', why: 'A light, moist dinner lets the fire settle before bed instead of stoking it through the night.', watch: 'Do you sleep through the night without waking hot?' },
        { t: 'The tongue check', value: 'The tongue tells you what your feelings cannot: whether the dryness is actually easing.', do: 'Tomorrow morning, look at your tongue in the mirror. Is the coating coming back a little? Is it less red? Then retake the check at getgutmind.com.', why: 'In Chinese medicine, a red tongue with no coating is the sign of low moisture. A little coating returning is the sign it is rebuilding.', watch: 'If nothing has shifted, look at coffee, spice and alcohol before anything else.' }
      ]
    },
    damp_heat: {
      intro: 'Your tongue is thick and coated with a warm, heavy feel. In Chinese medicine that is dampness with heat behind it — sticky and steamy. This week is about clearing and lightening, without going raw or iced.',
      basket: ['pearl barley', 'cucumber', 'celery', 'arugula', 'lentils', 'white fish', 'chicken breast', 'green tea', 'peppermint tea', 'pears', 'leafy greens', 'lemon'],
      days: [
        { t: 'The grease audit', value: 'A heavy, foggy feeling after meals is often not quantity — it is grease. Rich, fried and creamy food is what damp-heat feeds on.', forbid: 'Fried food, cream and cheese sauces, and sugary drinks. All three today.', do: 'Steamed, grilled or lightly sauteed food. Lean protein, lots of greens, no heavy sauces.', why: 'In Chinese medicine, damp-heat is a sticky, steamy heaviness. Grease and sugar are its favourite fuel — cut them and it starts to clear.', watch: 'Does your mouth taste cleaner by tonight?' },
        { t: 'The barley water', value: 'This is the traditional Chinese drink for damp-heat — and it is just a grain boiled in water.', recipe: 'Pearl barley water: a handful of pearl barley simmered in a litre of water for 25 minutes. Strain, drink warm or at room temperature through the day.', do: 'This replaces sweet drinks and iced tea for one day.', why: 'Barley is the classic grain for draining dampness gently. It is not a medicine — it is a food that helps the body let go of what it is holding.', watch: 'Does your mouth feel less sticky by the afternoon?' },
        { t: 'Bitter greens', value: 'Bitter is a flavour most Western diets have lost — and it is exactly what clears heat.', do: 'Add one bitter green to a meal: arugula, dandelion greens, or a little endive. Lightly dressed with lemon, not cream.', why: 'In Chinese medicine, bitter flavours clear heat and dry dampness. A little bitterness at one meal is enough.', watch: 'Is your tongue coating a little thinner by day 5?' },
        { t: 'The 30-chew rule', value: 'Food that is not chewed well sits and ferments — and that stagnation is exactly what damp-heat runs on.', do: 'Chew each mouthful about 30 times, sitting down, no screens. Then a slow ten-minute walk.', why: 'Thorough chewing starves the stagnation. The walk helps the middle move things along instead of holding them.', watch: 'Is there less bloating an hour after eating?' },
        { t: 'The alcohol pause', value: 'Alcohol is the single strongest fuel for damp-heat. One week off does more than any tea.', do: 'No alcohol for the rest of this week. If you usually drink in the evening, swap it for sparkling water with lemon.', why: 'In Chinese medicine, alcohol is described as damp and heating at once — precisely the pattern your tongue is showing. Removing it is the fastest lever.', watch: 'Is your mouth less bitter and your head clearer by day 6?' },
        { t: 'The light dinner', value: 'A clean, light dinner lets the middle clear overnight. A heavy one means you wake up foggy.', do: 'Steamed fish with greens and a little rice, or a clear vegetable-and-lentil soup. Finish by 7pm.', why: 'A light dinner gives damp-heat nothing to build on overnight, which is when the clearing happens.', watch: 'Do you wake less groggy?' },
        { t: 'The tongue check', value: 'This is the day you look, not guess.', do: 'Tomorrow morning, before eating, look at your tongue. Is the coating thinner? Less yellow? Then retake the check at getgutmind.com and compare.', why: 'In Chinese medicine, a thick yellow or greasy coat is damp-heat. A thinner, cleaner coat is the sign it is clearing.', watch: 'If nothing has shifted, look at alcohol and fried food first — they matter more than any tea.' }
      ]
    },
    hot_foggy: {
      intro: 'Your tongue has a yellow, greasy coat. In Chinese medicine that is damp-heat running high — often fed by alcohol and rich, greasy food. This week is about clearing the fire and cutting the grease that feeds it.',
      basket: ['chrysanthemum tea', 'green tea', 'mung beans or lentils', 'cucumber', 'arugula', 'zucchini', 'white fish', 'chicken breast', 'brown rice', 'pears', 'lemon', 'leafy greens'],
      days: [
        { t: 'The fire audit', value: 'A bitter taste in the morning and a yellow coat are not “just how you are”. They are the clearest signs of damp-heat, and alcohol and grease are what keep it there.', forbid: 'Alcohol, fried food, and anything very sweet. All three today.', do: 'Warm or room-temperature drinks, steamed or grilled food, and no alcohol this week.', why: 'In Chinese medicine, a yellow greasy coat is damp-heat, and its two favourite fuels are alcohol and grease. Cutting both gives the fire nothing to burn.', watch: 'Does your mouth taste less bitter by day 3?' },
        { t: 'The chrysanthemum morning', value: 'Chrysanthemum is the traditional cooling tea for exactly this pattern — and it is the most “authentic” thing in this whole plan.', recipe: 'Chrysanthemum tea: a small handful of dried chrysanthemum flowers, hot water, steep five minutes. Add a little goji if you have it.', do: 'This replaces your morning coffee for one day. Cool to warm, never iced.', why: 'Chrysanthemum clears heat and settles the head. In the body clock, the morning is when the fire is easiest to calm before the day stokes it.', watch: 'Is your head clearer and your mouth less bitter by mid-morning?' },
        { t: 'The clean breakfast', value: 'A greasy, sugary breakfast feeds the yellow coat you are trying to clear. A clean one starves it.', do: 'Cooked grains with a little fruit, or eggs with greens. No fried, no pastry, no sweet cereal.', why: 'A clean, light start gives the damp-heat nothing to build on through the morning.', watch: 'Is your tongue less yellow in the morning?' },
        { t: 'The bitter and cool rule', value: 'Bitter greens and water-rich vegetables are the traditional tools for clearing this pattern — and they are all in a normal supermarket.', do: 'Steamed or lightly sauteed arugula, cucumber or zucchini, with a squeeze of lemon instead of cheese or cream.', why: 'Bitter flavours clear heat; water-rich vegetables drain dampness. Together they are the classic clearing pair.', watch: 'Does your tongue look a little cleaner by day 5?' },
        { t: 'The 3pm reset', value: 'Mid-afternoon is when damp-heat peaks. The right cup here changes the second half of your day.', do: 'At 3pm, chrysanthemum tea or green tea, instead of coffee or sugar.', why: 'In the body clock, the afternoon is when the heat rises highest. Chrysanthemum settles it; coffee stokes it.', watch: 'Does the afternoon feel less heavy and less hot?' },
        { t: 'The clean dinner', value: 'The less you give the fire before bed, the less foggy you wake.', do: 'Steamed white fish with greens and rice, or a lentil and vegetable soup. Light, clean, finish by 7pm.', why: 'A clean, light dinner lets the heat settle overnight instead of burning through your sleep.', watch: 'Do you wake less hot and less groggy?' },
        { t: 'The tongue check', value: 'The tongue is the scoreboard. Look at it, do not guess.', do: 'Tomorrow morning, before eating, look at your tongue. Is the yellow coat thinner? Is the greasy feel less? Then retake the check at getgutmind.com.', why: 'In Chinese medicine, a yellow greasy coat is damp-heat at its most visible. It clears from the edges inward, so compare the edges.', watch: 'If nothing has shifted, alcohol and fried food are the first things to check — they matter more than any tea.' }
      ]
    },
    steady: {
      intro: 'Your tongue is pale pink with a thin white coat — the classic sign of a balanced middle. In Chinese medicine there is nothing to fix. This week is about keeping the rhythm that already works, so it stays that way.',
      basket: ['oatmeal', 'eggs', 'bananas', 'apples', 'carrots', 'broccoli', 'spinach', 'chicken breast', 'salmon', 'brown rice', 'Greek yogurt', 'almonds'],
      days: [
        { t: 'The rhythm audit', value: 'If you already feel fine, the biggest risk is drift — meals at random hours, coffee instead of breakfast. Rhythm is what keeps a good middle good.', forbid: 'Nothing drastic — just no skipped meals this week.', do: 'Three meals at roughly the same hours each day, breakfast included.', why: 'In Chinese medicine, the Spleen runs on rhythm. A steady body stays steady when its fuel arrives at predictable times.', watch: 'Is your energy more even through the day by day 3?' },
        { t: 'The warm start', value: 'A warm drink before anything cold is the simplest way to keep a good digestion good.', recipe: 'Warm water with a slice of lemon, or a light green tea. Nothing iced before breakfast.', do: 'This is your morning routine for the week. Coffee can follow, after food.', why: 'In Chinese medicine, warmth at the start of the day gently wakes the middle instead of shocking it with cold.', watch: 'Do you feel less heavy if you normally have a cold drink first?' },
        { t: 'The warm breakfast', value: 'The body clock gives the Stomach its strongest hour from 7 to 9 in the morning. Meeting it with a cooked breakfast is the easiest way to keep the balance.', do: 'Oatmeal with banana and almond butter, or two eggs on whole-grain toast. Cooked, not cold.', why: 'A warm breakfast at the Stomach’s peak hour sets a steady line for the whole day, and costs you nothing.', watch: 'Are you hungry at noon instead of starving?' },
        { t: 'The 20-chew habit', value: 'Chewing well is the oldest free health habit there is, and nobody does it.', do: 'Eat normally, but chew each mouthful about 20 times, phone face-down.', why: 'In Chinese thinking, the Spleen does the digesting — the less your teeth do, the more it has to. Chewing well is quiet insurance.', watch: 'Do you notice the moment you are full, rather than only after?' },
        { t: 'One cooked vegetable a day', value: 'The single smallest habit that keeps a good digestion good: one cooked vegetable with dinner.', do: 'Add one cooked green or orange vegetable — steamed broccoli, roasted carrots, sauteed spinach.', why: 'Cooked vegetables are gentle on the middle and give it fiber without asking it to work hard on cold raw food.', watch: 'Does your belly feel lighter the next morning?' },
        { t: 'The one-pot dinner', value: 'A warm, single-pot meal is the classic way to end the day — one soft, complete thing instead of many.', do: 'A simple chicken and rice soup, or lentil soup with carrots. Warm, cooked, filling. Finish around 7-8pm.', why: 'One warm, complete meal lets the middle rest overnight. Nothing to fight, nothing to sort out.', watch: 'Do you sleep well and wake steady?' },
        { t: 'The tongue check', value: 'A steady tongue staying steady is the win. This week you are keeping a good thing good.', do: 'Tomorrow morning, look at your tongue. Pale pink, thin white coat? Then retake the check at getgutmind.com to see your score hold or improve.', why: 'In Chinese medicine, a pale pink tongue with a thin coat is the picture of balance. Your job this week was to not disturb it.', watch: 'If it has changed, something in the week pushed it — find what, and drop it.' }
      ]
    }
  };

  function build7DayPlan(raw) {
    var poolKey = dietPoolFor(window.__GM_ANSWERS || {});
    if (poolKey === 'flag') { return null; }
    var pool = PLAN7[poolKey] || PLAN7.steady;
    return { pool: poolKey, intro: pool.intro, basket: pool.basket, days: pool.days };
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
        (d.value ? '<div class="gm-plan7-value">' + d.value + '</div>' : '') +
        (d.forbid ? '<div class="gm-plan7-forbid"><b>Skip today:</b> ' + d.forbid + '</div>' : '') +
        '<div class="gm-plan7-do"><b>Eat:</b> ' + d.do + '</div>' +
        (d.recipe ? '<div class="gm-plan7-recipe"><b>Recipe:</b> ' + d.recipe + '</div>' : '') +
        (d.why ? '<div class="gm-plan7-why"><b>Why:</b> ' + d.why + '</div>' : '') +
        (d.watch ? '<div class="gm-plan7-why"><b>Watch:</b> ' + d.watch + '</div>' : '') +
      '</div>';
    });

    var basketHtml = (plan.basket && plan.basket.length)
      ? '<div class="gm-plan7-basket"><b>This week\'s basket:</b> ' + plan.basket.join(' \u00B7 ') + '</div>'
      : '';

    box.innerHTML =
      '<h3 class="gm-section-title"><span class="gm-section-icon">\u{1F4C5}</span>Your 7-Day Eating Plan</h3>' +
      '<p class="gm-sleep-why">' + plan.intro + '</p>' +
      basketHtml +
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
      '<h3 class="gm-section-title"><span class="gm-section-icon">\u{1F340}</span>Your Daily Wellness Tips</h3>' +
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
    if (lock && lock.sleep && lock.fp === answerFingerprint()) { return lock; }
    // 答案变了（重测）或没有锁：生成新计划并锁死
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
    // 7 天计划一次性生成并锁死，不再提供 Update 按钮。
    // 重测（12 小时内一次）会重新答题；答案变了 currentPlan 会自动生成新计划。
    return;
  }

  function buildSaveReminder() {
    var host = $('gmPremiumContent');
    if (!host || $('gmSaveReminder')) { return; }
    var box = document.createElement('div');
    box.id = 'gmSaveReminder';
    box.className = 'gm-section gm-save-reminder';
    box.innerHTML =
      '<h3 class="gm-section-title"><span class="gm-section-icon">📄</span>Save your plan</h3>' +
      '<p>This plan is stored in this browser for 12 hours. Save a copy now so you can keep it after it locks.</p>' +
      '<button type="button" class="gm-save-pdf" id="gmSavePdf">Save as PDF</button>';
    // 放在底部（回访提示之前）：读完内容再提醒保存，而不是一解锁就催
    var anchor = $('gmNextCheck');
    if (anchor && anchor.parentNode === host) { host.insertBefore(box, anchor); }
    else { host.appendChild(box); }
    var btn = $('gmSavePdf');
    if (btn) { btn.addEventListener('click', function () { try { window.print(); } catch (e) {} }); }
  }

  /* 本周三件事总结卡：把散落的建议浓缩成可记住的三行 */
  function buildSummaryCard(r) {
    var rs = $('resultSection');
    if (!rs || $('gmSummaryCard')) { return; }
    var tea = r.teaName || '';
    var move = r.moveName || '';
    var eat = String(r.dietEnjoy || '').split(/[.;]/)[0].trim();
    var items = [tea, move, eat].filter(function (x) { return x && x.length > 2; });
    if (items.length < 2) { return; }
    var box = document.createElement('div');
    box.id = 'gmSummaryCard';
    box.className = 'gm-section';
    var listHtml = items.map(function (x) { return '<li>' + x + '</li>'; }).join('');
    box.innerHTML =
      '<h3 class="gm-section-title"><span class="gm-section-icon">\u2705</span>This week, just three things</h3>' +
      '<ol class="gm-summary-list">' + listHtml + '</ol>';
    var anchor = qs('.gm-redflags', rs);
    if (anchor && anchor.parentNode === rs) { rs.insertBefore(box, anchor); }
    else { rs.appendChild(box); }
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
    buildSaveReminder();
    renderUpdateButton(raw);
    buildSummaryCard(r);
    var _nc = $('gmNextCheck');
    if (_nc) {
      var _d = new Date(); _d.setDate(_d.getDate() + 7);
      var _m = ['January','February','March','April','May','June','July','August','September','October','November','December'][_d.getMonth()];
      _nc.textContent = 'Come back around ' + _m + ' ' + _d.getDate() + ' and answer again — you will see whether your tongue and digestion have shifted. That change over time is the whole point.';
    }
    applyPaywall();
    updateAskCounter();
    finalizeSkippedPhoto();
    markReportView();
    ensureBackButton();
    scrollReport();
    if (window.GutMindTrack && window.GutMindTrack.refresh) { window.GutMindTrack.refresh(); }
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
        '<button type="button" class="gm-plan gm-plan--annual" data-plan="report">' +
          '<span class="gm-plan-price">$2.99<span class="gm-plan-per"> · one-time charge · no subscription</span></span>' +
          '<span class="gm-plan-sub">Unlock now · keep a copy forever</span>' +
        '</button>' +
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

  /* ===== 一次性解锁（$2.99 · 12 小时）===== */
  var PAYWALL_RECEIPT_KEY = 'gutmind_paywall_receipt_v1';
  var RECEIPT_VALID = false;
  var RECEIPT_EXPIRES = null;
  var unlockTimerId = null;

  function getReceipt() {
    try { return localStorage.getItem(PAYWALL_RECEIPT_KEY) || ''; } catch (e) { return ''; }
  }

  function hasValidReceipt() { return RECEIPT_VALID; }

  function fetchPaywallStatus() {
    var receipt = getReceipt();
    if (!receipt) { RECEIPT_VALID = false; return Promise.resolve(false); }
    return fetch('/api/paywall-status?receipt=' + encodeURIComponent(receipt))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        RECEIPT_VALID = !!(d && d.unlocked);
        RECEIPT_EXPIRES = d && d.expiresAt ? d.expiresAt : null;
        return RECEIPT_VALID;
      })
      .catch(function () { RECEIPT_VALID = false; return false; });
  }

  function showUnlockTimer() {
    var el = $('gmUnlockTimer');
    var host = $('gmPremiumContent') || $('resultSection');
    if (!host) { return; }
    if (!el) {
      el = document.createElement('div');
      el.id = 'gmUnlockTimer';
      el.className = 'gm-unlock-timer';
      host.insertBefore(el, host.firstChild);
    }
    var endAt = RECEIPT_EXPIRES ? new Date(RECEIPT_EXPIRES).getTime() : (Date.now() + 12 * 60 * 60 * 1000);
    function tick() {
      var left = endAt - Date.now();
      if (left <= 0) {
        el.textContent = 'Your unlock has ended.';
        RECEIPT_VALID = false;
        try { localStorage.removeItem(PAYWALL_RECEIPT_KEY); } catch (e) {}
        applyPaywall();
        return;
      }
      var h = Math.floor(left / 3600000);
      var m = Math.floor((left % 3600000) / 60000);
      el.textContent = 'Plan unlocked — ' + h + 'h ' + m + 'm remaining. Save a copy before it ends.';
    }
    tick();
    if (unlockTimerId) { clearInterval(unlockTimerId); }
    unlockTimerId = setInterval(tick, 60000);
  }

  function hideUnlockTimer() {
    if (unlockTimerId) { clearInterval(unlockTimerId); unlockTimerId = null; }
    var el = $('gmUnlockTimer');
    if (el && el.parentNode) { el.parentNode.removeChild(el); }
  }

  function applyPaywall() {
    var content = $('gmPremiumContent');
    if (!content) { return; }

    // 1) 一次性解锁：12 小时内有有效收据
    if (hasValidReceipt()) {
      content.classList.remove('gm-premium-locked');
      content.classList.add('gm-unlocked');
      var pwA = $('gmPaywallSection');
      if (pwA) { pwA.style.display = 'none'; }
      showUnlockTimer();
      return;
    }

    // 2) 旧订阅（测试号 / 老会员）仍解锁
    if (isPremium() || cachedPremium()) {
      content.classList.remove('gm-premium-locked');
      content.classList.add('gm-unlocked');
      var pwB = $('gmPaywallSection');
      if (pwB) { pwB.style.display = 'none'; }
      hideUnlockTimer();
      return;
    }

    // 3) 到期用户：报告可读，付费墙显示（老订阅遗留）
    if (isExpired()) {
      content.classList.remove('gm-premium-locked');
      content.classList.add('gm-unlocked');
      var pwC = $('gmPaywallSection');
      if (pwC) { pwC.style.display = 'none'; }
      renderEndedNote();
      hideUnlockTimer();
      return;
    }

    // 4) 默认：锁
    removeEndedNote();
    hideUnlockTimer();
    content.classList.remove('gm-unlocked');
    content.classList.add('gm-premium-locked');
    var pw = $('gmPaywallSection');
    if (pw) { pw.style.display = ''; }
    var plans = $('gmPaywallPlans');
    if (plans) { plans.innerHTML = planHTML(); }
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
    var orderId = params.get('token') || params.get('subscription_id') || params.get('ba_token');
    if (!state && orderId) { state = 'success'; }
    if (!state) { return; }

    try {
      var u = new URL(location.href);
      ['checkout', 'token', 'subscription_id', 'ba_token', 'PayerID'].forEach(function (k) { u.searchParams.delete(k); });
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}

    if (state === 'cancel') {
      showNotice('No charge was made — you can unlock anytime.', 'info');
      autoHideNotice(9000);
      return;
    }
    if (state !== 'success') { return; }

    if (!orderId) {
      showNotice('Your payment is being confirmed — if it does not unlock shortly, please try again.', 'info');
      autoHideNotice(12000);
      return;
    }

    showNotice('Confirming your payment…', 'info');
    fetch('/api/paywall-capture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: orderId })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok) {
        try { localStorage.setItem(PAYWALL_RECEIPT_KEY, orderId); } catch (e) {}
        RECEIPT_VALID = true;
        RECEIPT_EXPIRES = d.expiresAt || null;
        applyPaywall();
        showNotice('Your plan is unlocked for 12 hours. Save a copy now — it stays on this device.', 'ok');
        autoHideNotice(16000);
        try { if (window.gmTrack) { window.gmTrack('purchase_complete', {}); } } catch (e) {}
      } else {
        showNotice('We could not confirm your payment yet. Please wait a moment and refresh.', 'info');
        autoHideNotice(12000);
      }
    }).catch(function () {
      showNotice('We could not confirm your payment yet. Please wait a moment and refresh.', 'info');
      autoHideNotice(12000);
    });
  }

  function startCheckout() {
    try { if (window.gmTrack) { window.gmTrack('begin_checkout', {}); } } catch (e) {}
    showToast('Opening secure checkout...');
    fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    }).then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.url) { window.location.href = d.url; }
        else { showToast('Checkout is temporarily unavailable. Please try again later.'); }
      })
      .catch(function () { showToast('Checkout is temporarily unavailable. Please try again later.'); });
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
    // 放到「Not ready for a subscription?」留邮箱框正上方；找不到锚点则退回末尾
    var lead = qs('.lead-gen-box', result);
    if (lead && lead.parentNode === result) { result.insertBefore(box, lead); }
    else { result.appendChild(box); }
    var btn = $('askSend');
    if (btn) { btn.addEventListener('click', askAI); }
    var input = $('askInput');
    if (input) { input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { askAI(); } }); }
    updateAskCounter();
  }

  /* 分享板块：插在 AI 提问与留邮箱框之间 */
  function buildShareBox() {
    var result = $('resultSection');
    if (!result || $('gmShareBox')) { return; }
    var box = document.createElement('div');
    box.id = 'gmShareBox';
    box.className = 'gm-sharebox';
    box.innerHTML = '' +
      '<h4>Share the good</h4>' +
      '<p>Sharing your health with family and friends is a small thing that helps.</p>' +
      '<button type="button" class="gm-share-one" id="gmShareOne">\u{1F517} Share with a friend</button>';
    var lead = qs('.lead-gen-box', result);
    if (lead && lead.parentNode === result) { result.insertBefore(box, lead); }
    else { result.appendChild(box); }
    var btn = $('gmShareOne');
    if (btn) { btn.addEventListener('click', shareSite); }
  }

  // 分享内容固定为「测一测你的健康 + 域名」
  function shareSite() {
    var url = 'https://www.getgutmind.com/';
    // 一行：测一测你的健康 + 完整链接（域名只出现一次）
    var text = 'Check your health in 2 minutes \u2014 ' + url;
    var nav = window.navigator || {};
    var ua = '';
    try { ua = nav.userAgent || ''; } catch (e) {}
    var isMobile = /Android|iPhone|iPad|iPod|Windows Phone|Mobile/i.test(ua);
    if (isMobile && nav.share) {
      nav.share({ title: 'GutMind', text: text }).catch(function () {});
      return;
    }
    if (nav.clipboard && nav.clipboard.writeText) {
      nav.clipboard.writeText(text).then(function () { showToast('Copied \u2014 ready to paste to a friend!'); })
        .catch(function () { showToast('Share this: ' + text); });
      return;
    }
    showToast('Share this: ' + text);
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
    buildShareBox();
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
    fetchPaywallStatus().then(function () { applyPaywall(); });
      fetchSubscription().then(function () { applyPaywall(); });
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
  }

  window.handleAnalyze = handleAnalyze;
  window.startAnalysis = handleAnalyze;
  window.renderReport = renderReport;
  window.unlockPremium = unlockPremium;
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