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
    /* ---- 7 天微生态重置：高端诊所排版 ---- */
    '.gm-reset{padding:26px 24px}',
    '.gm-reset-eyebrow{font-size:10px;font-weight:800;letter-spacing:2.2px;text-transform:uppercase;color:#B45309;margin-bottom:18px}',
    '.gm-reset-label{font-size:9.5px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:#A8A29E;margin-bottom:7px}',
    '.gm-reset-name{font-size:22px;font-weight:700;color:#003F3C;line-height:1.22;letter-spacing:-.3px;margin-bottom:4px}',
    '.gm-reset-cn{font-size:12px;color:#D4A373;letter-spacing:3px;margin-bottom:14px}',
    '.gm-reset-explain{font-size:14.5px;color:#4B5563;line-height:1.75;margin:0}',
    '.gm-reset-divider{height:1px;background:#E9E5D9;margin:22px 0 20px}',
    '.gm-reset-inf{display:flex;gap:10px;align-items:flex-start;font-size:14px;color:#374151;line-height:1.65;margin-bottom:11px}',
    '.gm-reset-inf b{color:#003F3C;font-weight:700}',
    '.gm-reset-sun,.gm-reset-moon{flex:0 0 auto;font-size:14px;line-height:1.5;color:#D4A373}',
    '.gm-reset-basket{margin-top:16px;padding:13px 15px;background:#F7F5EF;border-radius:9px;font-size:12.5px;color:#5B4636;line-height:1.65}',
    '.gm-reset-basket .gm-reset-k{display:block;margin-bottom:4px}',
    '.gm-reset-toggle{display:block;width:100%;text-align:center;padding:14px;margin:20px 0 0;background:#003F3C;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer;letter-spacing:.2px;transition:background .2s}',
    '.gm-reset-toggle:hover{background:#005a56}',
    '.gm-reset-body{margin-top:6px}',
    '.gm-reset-day{padding:24px 0;border-top:1px solid #F0EFEA}',
    '.gm-reset-day-head{font-size:16.5px;font-weight:700;color:#003F3C;line-height:1.3;margin-bottom:14px;letter-spacing:-.2px}',
    '.gm-reset-row{display:grid;grid-template-columns:128px 1fr;gap:14px;margin-bottom:12px;align-items:start}',
    '.gm-reset-k{font-size:9.5px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#A8A29E;padding-top:4px;line-height:1.4}',
    '.gm-reset-v{font-size:14px;color:#374151;line-height:1.7}',
    '.gm-reset-v--quote{color:#5B4636;font-style:italic}',
    '.gm-reset-row--watch .gm-reset-v{color:#003F3C;font-weight:600}',
    '.gm-reset-vagal{margin:8px 0 0;padding:20px 0 0;border-top:2px solid #003F3C}',
    '.gm-reset-vagal-point{font-size:16px;font-weight:700;color:#003F3C;margin-bottom:8px}',
    '.gm-reset-vagal p{font-size:14px;color:#4B5563;line-height:1.7;margin:0}',
    '@media(max-width:768px){.gm-reset{padding:20px 16px}.gm-reset-name{font-size:19px}.gm-reset-row{grid-template-columns:1fr;gap:4px}.gm-reset-k{padding-top:0}.gm-reset-day-head{font-size:15.5px}}',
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
      name: 'Spleen-Qi Deficiency with Dampness',
      cn: '\u813e\u865a\u6e7f\u76db',
      explain: 'Your Spleen-Qi is running thin, so food is only partly transformed and what is left becomes Dampness \u2014 the heavy, waterlogged fog behind your bloating. In modern terms this reads as a sluggish migrating motor complex and an under-fuelled mucosal lining, so fermentable carbohydrate reaches the lower gut only partly broken down, gas builds, and loose stools show a gut moving too fast to absorb.',
      morning: 'Ginger & Turmeric Infusion \u2014 fresh ginger, ground turmeric, cracked black pepper, hot water. Empty stomach, before food.',
      evening: 'Chamomile & Rosebud Tea \u2014 dried chamomile, a few rosebuds, 90\u00b0C water, five minutes. One hour before bed.',
      vagalPoint: 'CV12 (Zhongwan)',
      vagalAlt: 'PC6 (Neiguan)',
      vagalHow: 'Four finger-widths above the navel, on the midline. Two minutes of firm, steady pressure with two fingers, breathing out twice as long as you inhale. Traditionally for a heavy, unsettled stomach; in modern terms the long exhale is what lifts vagal tone.',
      basket: ['pumpkin', 'sweet potato', 'fresh ginger', 'ground turmeric', 'spinach', 'kale', 'garlic', 'fennel', 'bone broth', 'pearl barley', 'oat or almond milk', 'pumpkin seeds'],
      days: [
        { t: 'The No-Ice Audit', protocol: 'Remove every cold and raw input for 24 hours \u2014 no iced drinks, no cold water with meals, no raw salad. Room temperature or warm only.', recipe: 'Cinnamon-Roasted Pumpkin \u2014 kabocha or butternut cubed, coconut oil, cinnamon, sea salt, 200\u00b0C for 25 minutes.', wisdom: 'Cold and raw food douses the Spleen\u2019s fire \u2014 the digestive heat that transforms food into Qi.', watch: 'Whether bloating after lunch is measurably lighter than a normal day.' },
        { t: 'The Digestive Fire Ignition', protocol: 'Morning infusion on an empty stomach, then delay your first food by 20 minutes. No coffee before food.', recipe: 'Ginger-Pear Oat Bowl \u2014 soft-cooked oats, grated fresh ginger, diced pear, a spoon of almond butter.', wisdom: 'Ginger disperses cold and wakes the Spleen; a soft warm bowl gives it something to work on, not something to fight.', watch: 'A warmth in the upper abdomen within the first hour.' },
        { t: 'The Spleen-Qi Bowl', protocol: 'One warm, single-bowl dinner. No sides, nothing cold beside it. Finish by 7pm.', recipe: 'Pumpkin & Sweet Potato Bisque \u2014 blended pumpkin, sweet potato, fresh ginger, olive oil, toasted pumpkin seeds.', wisdom: 'Yellow, sweet, grounding foods are said to enter the Spleen \u2014 gentle fuel that rebuilds Qi without taxing it.', watch: 'Stool form tomorrow morning \u2014 aiming for Bristol 3 to 4, no longer 6 to 7.' },
        { t: 'The Thirty-Chew Protocol', protocol: 'Every mouthful chewed 30 times, fork set down between bites. Follow with a slow ten-minute walk, not a workout.', recipe: 'Braised Chicken Thighs with Carrots & Fennel \u2014 one pot, low heat, 40 minutes, finished with fresh thyme.', wisdom: 'Digestion begins with the teeth; the Spleen is left to do the work your teeth leave undone.', watch: 'Bloating sixty minutes after the meal.' },
        { t: 'The Warm Salad Swap', protocol: 'Replace every raw salad with a cooked one for the rest of the week.', recipe: 'Sauteed Kale & Spinach with Ginger \u2014 olive oil, sliced garlic, julienned ginger, two minutes in the pan, still bright green.', wisdom: 'Raw greens are cold and damp-forming; cooked greens with ginger take the chill off and keep the fibre.', watch: 'Less gurgling and gas in the evening.' },
        { t: 'The Liquid Dinner', protocol: 'One liquid dinner only. Nothing solid after 7pm, then a twelve-hour overnight fast until breakfast.', recipe: 'Bone Broth with Soft Egg & Pearl Barley \u2014 simmered broth, a soft-boiled egg, a spoon of cooked pearl barley, sea salt.', wisdom: 'When the Stomach is unsettled, sleep is unsettled \u2014 a light warm dinner lets the middle rest through the night.', watch: 'Sleep depth, and how your tongue looks on waking.' },
        { t: 'The Tongue Audit', protocol: 'Before eating or drinking, photograph your tongue in natural light and compare it to Day 1. Then retake the GutMind check and compare your score.', recipe: 'Date & Ginger Congee \u2014 rice or oats cooked long and soft with two pitted dates and a slice of fresh ginger.', wisdom: 'The tongue is the body\u2019s daily readout of the Spleen \u2014 the one instrument you already own.', watch: 'A thinner, less greasy coating and fewer tooth marks at the edges.' }
      ]
    },
    cold_tired: {
      name: 'Spleen and Kidney Yang Deficiency',
      cn: '\u813e\u80be\u9633\u865a',
      explain: 'Your Spleen and Kidney Yang are low, so the fire that warms the body and drives digestion is banked \u2014 food arrives and nothing cooks it. In modern terms that mirrors a low resting metabolic rate and blunted gastric acid secretion, so meals sit heavy, energy drops by mid-morning, and cold hands and feet are the body pulling blood inward to keep its core warm.',
      morning: 'Ginger, Date & Cinnamon Decoction \u2014 fresh ginger, two pitted dates, a cinnamon stick, simmered ten minutes.',
      evening: 'Astragalus & Goji Tea \u2014 sliced astragalus root and goji berries, simmered fifteen minutes. Both in the supplement aisle.',
      vagalPoint: 'KI1 (Yongquan)',
      vagalAlt: 'PC6 (Neiguan)',
      vagalHow: 'On the sole of the foot, one third of the way down from the toes, in the hollow that forms when the foot curls. Thumb pressure for two minutes per foot. Traditionally the point that draws warmth back into the body; in modern terms the pressure plus slow exhale calms the sympathetic drive that keeps hands cold.',
      basket: ['steel-cut oats', 'dates', 'fresh ginger', 'cinnamon', 'eggs', 'rye bread', 'chicken thighs', 'stewing beef', 'parsnip', 'butternut squash', 'bone broth', 'walnuts'],
      days: [
        { t: 'The Cold Audit', protocol: 'No iced drinks, no skipped meals, no cold cereal for 24 hours. Three warm meals at fixed hours.', recipe: 'Cinnamon & Apple Oatmeal \u2014 steel-cut oats, diced apple, cinnamon, toasted walnuts.', wisdom: 'A low fire cannot run on cold fuel or missed meals \u2014 regularity is half the medicine.', watch: 'Warmer hands by mid-afternoon.' },
        { t: 'The Kindling Protocol', protocol: 'Morning decoction on an empty stomach, then protein within an hour. No coffee on an empty stomach.', recipe: 'Soft-Boiled Eggs on Rye with Avocado \u2014 two eggs, dark rye, half an avocado, sea salt.', wisdom: 'Warmth plus protein holds the fire steady instead of letting it flare and die.', watch: 'Whether the mid-morning dip disappears.' },
        { t: 'The Yang Bowl', protocol: 'One slow-cooked dinner, root vegetables only. Finish by 7pm.', recipe: 'Beef & Root Vegetable Stew \u2014 stewing beef, carrot, parsnip, sweet potato, bay leaf, low heat two hours.', wisdom: 'Slow-cooked roots and meat are the classic Yang-building meal \u2014 heat that lasts.', watch: 'Whether you wake less cold in the night.' },
        { t: 'The Thirty-Chew Protocol', protocol: 'Chew each mouthful 30 times, then ten minutes of easy walking \u2014 not exercise.', recipe: 'Roast Chicken with Squash & Thyme \u2014 chicken thighs, butternut, olive oil, thyme, 200\u00b0C for 35 minutes.', wisdom: 'A tired Spleen works for every mouthful; chewing is the cheapest way to lighten that load.', watch: 'Heaviness after meals.' },
        { t: 'The Warm Drink Swap', protocol: 'Replace every cold drink with a warm one for the rest of the week \u2014 including at meals.', recipe: 'Golden Milk \u2014 warm oat milk, turmeric, cinnamon, black pepper, a little honey.', wisdom: 'Warmth at the middle is the fastest way to move cold out to the extremities.', watch: 'Whether your feet are warmer in bed.' },
        { t: 'The Early Night', protocol: 'Light or liquid dinner only, finished by 7pm, then a twelve-hour fast. Lights out by 11.', recipe: 'Chicken Bone Broth with Soft Vegetables \u2014 broth, carrot, celery, a spoon of rice.', wisdom: 'Yang is rebuilt in deep sleep, not in stimulants \u2014 the evening is when the fire is banked.', watch: 'Sleep depth and how warm you feel on waking.' },
        { t: 'The Constitution Audit', protocol: 'Photograph your tongue in natural light and compare it to Day 1. Retake the GutMind check for your score.', recipe: 'Ginger & Date Congee \u2014 rice cooked long with two dates, a slice of ginger, a pinch of salt.', wisdom: 'A pale, puffy tongue is the clearest sign of a weak fire; a pinker, firmer tongue is it returning.', watch: 'Tongue colour and puffiness against Day 1.' }
      ]
    },
    dry_hot: {
      name: 'Stomach and Kidney Yin Deficiency',
      cn: '\u80c3\u80be\u9634\u865a',
      explain: 'Your Yin \u2014 the body\u2019s cooling, moistening reserve \u2014 is low while the fire burns high, so the system runs hot and dry. In modern terms this looks like low-grade dehydration at the mucosal level plus a sympathetic bias that keeps core temperature up, which is why the mouth is dry, the palms are hot at night, and sleep breaks around three in the morning.',
      morning: 'Pear & Chrysanthemum Infusion \u2014 sliced fresh pear and dried chrysanthemum, hot water, ten minutes.',
      evening: 'Chamomile & Goji Tea \u2014 chamomile flowers and a few goji berries, 90\u00b0C water, five minutes.',
      vagalPoint: 'KI3 (Taixi)',
      vagalAlt: 'PC6 (Neiguan)',
      vagalHow: 'In the hollow between the inner ankle bone and the Achilles tendon. Steady thumb pressure for two minutes per ankle. Traditionally the point that anchors rising heat; in modern terms slow pressure here plus long exhales lowers the arousal that keeps you warm and wakeful.',
      basket: ['pears', 'honey', 'rolled oats', 'cucumber', 'zucchini', 'spinach', 'plain yoghurt', 'cod', 'salmon', 'sesame oil', 'tofu', 'chrysanthemum tea'],
      days: [
        { t: 'The Moisture Audit', protocol: 'Remove all spicy, fried and alcoholic input for 24 hours. Soft cooked food only.', recipe: 'Stewed Pear with Honey \u2014 one pear cubed, simmered ten minutes, finished with honey.', wisdom: 'Dryness and heat feed each other; every spicy meal spends moisture you cannot easily replace.', watch: 'Whether your mouth is less dry by evening.' },
        { t: 'The Rehydration Protocol', protocol: 'Room-temperature water only, sipped steadily \u2014 no iced drinks, no gulping.', recipe: 'Soft Oat & Pear Bowl \u2014 oats cooked loose, diced pear, a spoon of almond butter.', wisdom: 'A dry heated body needs gentle replenishment, not a shock of ice.', watch: 'Lip and throat dryness by mid-morning.' },
        { t: 'The Yin Bowl', protocol: 'One moist, steamed dinner \u2014 no grilling, no frying. Finish by 7pm.', recipe: 'Steamed Cod with Zucchini & Ginger \u2014 cod fillet, courgette ribbons, ginger, sesame oil.', wisdom: 'Steamed, water-rich food replenishes Yin without adding fire.', watch: 'Whether you wake less thirsty at night.' },
        { t: 'The Slow-Chew Protocol', protocol: 'Thirty chews a mouthful, no screens, then ten slow minutes of walking.', recipe: 'Poached Chicken with Cucumber & Sesame \u2014 poached breast, cucumber, sesame seeds, rice vinegar.', wisdom: 'Well-chewed food means less work, and less heat, for a dry digestion.', watch: 'Burning or discomfort after eating.' },
        { t: 'The Cool Swap', protocol: 'Replace coffee after noon with a cooling infusion for the rest of the week.', recipe: 'Chilled Cucumber & Mint Soup \u2014 cucumber, mint, yoghurt, lemon, blended, served cool not iced.', wisdom: 'Cool-but-not-iced is the whole art of clearing heat without dousing the middle.', watch: 'Palms and soles at night.' },
        { t: 'The Light Evening', protocol: 'Light dinner only, finished by 7pm, then nothing but water until morning.', recipe: 'Vegetable & Tofu Broth \u2014 clear broth, soft tofu, spinach, a slice of ginger.', wisdom: 'Heat that sleeps badly becomes heat that wakes you at three in the morning.', watch: 'Whether you sleep through without waking hot.' },
        { t: 'The Tongue Audit', protocol: 'Photograph your tongue before eating and compare with Day 1. Retake the GutMind check.', recipe: 'Pear & Oat Congee \u2014 rice and oats cooked soft with diced pear.', wisdom: 'A red tongue with little coating is low moisture; a little coating returning is it rebuilding.', watch: 'Whether any coating has returned to the centre.' }
      ]
    },
    damp_heat: {
      name: 'Damp-Heat in the Middle Jiao',
      cn: '\u4e2d\u7126\u6e7f\u70ed',
      explain: 'Dampness and heat are stuck together in the middle \u2014 sticky, steamy, and slow to clear. In modern terms that is a gut holding fermentable residue with a low-grade inflammatory tone, so meals sit heavily, the head fogs after eating, and the tongue coat turns thick because the system is not clearing what it should.',
      morning: 'Pearl Barley Water \u2014 pearl barley simmered 25 minutes, strained, drunk warm.',
      evening: 'Peppermint & Chrysanthemum Tea \u2014 a few fresh mint leaves and dried chrysanthemum, five minutes.',
      vagalPoint: 'SP9 (Yinlingquan)',
      vagalAlt: 'PC6 (Neiguan)',
      vagalHow: 'On the inner lower leg, in the hollow just below the inner knee bone. Firm pressure for two minutes per leg. Traditionally the point for draining dampness; in modern terms the slow pressure and long exhale calm the gut-brain loop that keeps a heavy stomach feeling heavy.',
      basket: ['pearl barley', 'arugula', 'cucumber', 'celery', 'green lentils', 'sea bass', 'chicken breast', 'zucchini', 'broccoli', 'tofu', 'lemons', 'peppermint tea'],
      days: [
        { t: 'The Grease Audit', protocol: 'Remove fried food, cream sauces and sugary drinks for 24 hours.', recipe: 'Steamed Sea Bass with Greens \u2014 sea bass, pak choi, ginger, lemon.', wisdom: 'Damp-heat is a sticky steamy heaviness, and grease and sugar are its favourite fuel.', watch: 'Whether your mouth tastes cleaner by evening.' },
        { t: 'The Bitter Protocol', protocol: 'Add one bitter green to one meal today. No creamy dressing.', recipe: 'Arugula, Cucumber & Lemon Salad \u2014 arugula, cucumber, lemon, olive oil, no cheese.', wisdom: 'Bitter flavours clear heat and dry dampness \u2014 a flavour the Western diet has lost.', watch: 'Tongue coating by day five.' },
        { t: 'The Clear Bowl', protocol: 'One light, clean dinner \u2014 steamed or grilled only.', recipe: 'Grilled Chicken with Zucchini & Barley \u2014 chicken breast, courgette, cooked pearl barley, lemon.', wisdom: 'A light clean dinner lets the middle clear overnight instead of piling more on.', watch: 'Morning grogginess.' },
        { t: 'The Thirty-Chew Protocol', protocol: 'Thirty chews a mouthful, then a slow ten-minute walk.', recipe: 'Lentil & Celery Soup \u2014 green lentils, celery, carrot, bay leaf, blended smooth.', wisdom: 'Food that is not chewed well sits and ferments \u2014 and that stagnation is what damp-heat runs on.', watch: 'Bloating an hour after eating.' },
        { t: 'The Alcohol Pause', protocol: 'No alcohol for the rest of the week. Sparkling water with lemon in its place.', recipe: 'Steamed Tofu with Broccoli & Ginger \u2014 silken tofu, broccoli, ginger, sesame oil.', wisdom: 'Alcohol is described as damp and heating at once \u2014 exactly the pattern your tongue is showing.', watch: 'Bitter taste and head clarity.' },
        { t: 'The Liquid Evening', protocol: 'One liquid dinner, nothing solid after 7pm, twelve-hour fast.', recipe: 'Clear Vegetable & Barley Broth \u2014 broth, celery, carrot, cooked barley.', wisdom: 'A light dinner gives damp-heat nothing to build on overnight.', watch: 'Whether you wake less foggy.' },
        { t: 'The Tongue Audit', protocol: 'Photograph your tongue before eating, compare with Day 1, retake the check.', recipe: 'Barley & Pumpkin Porridge \u2014 pearl barley and pumpkin cooked soft.', wisdom: 'A thick greasy coat clears from the edges inward \u2014 compare the edges first.', watch: 'Whether the coating at the edges has thinned.' }
      ]
    },
    hot_foggy: {
      name: 'Damp-Heat with Liver Fire',
      cn: '\u809d\u80c6\u6e7f\u70ed',
      explain: 'Damp-heat has climbed into the Liver channel, so the heat rises and the head carries it \u2014 a bitter taste in the morning, a yellow greasy coat, and a short fuse by the afternoon. In modern terms this is a liver under load with a low-grade inflammatory tone, and cortisol that peaks early then leaves you flat.',
      morning: 'Chrysanthemum & Goji Infusion \u2014 dried chrysanthemum flowers with a few goji berries, five minutes.',
      evening: 'Mint & Rosebud Tea \u2014 fresh mint and dried rosebuds, 90\u00b0C water, five minutes.',
      vagalPoint: 'LI11 (Quchi)',
      vagalAlt: 'PC6 (Neiguan)',
      vagalHow: 'At the outer end of the elbow crease, where it meets the arm. Firm pressure for two minutes per arm, breathing out long. Traditionally the point that clears heat from the upper body; in modern terms it is a reliable spot to press while you slow your exhale and drop the shoulders.',
      basket: ['chrysanthemum tea', 'green tea', 'mung beans', 'cucumber', 'arugula', 'celery', 'cod', 'salmon', 'chicken breast', 'asparagus', 'pears', 'lemons'],
      days: [
        { t: 'The Fire Audit', protocol: 'No alcohol, no fried food, nothing very sweet for 24 hours.', recipe: 'Steamed Cod with Bitter Greens \u2014 cod, dandelion or arugula, lemon.', wisdom: 'A yellow greasy coat is damp-heat, and alcohol and grease are its two favourite fuels.', watch: 'Whether your mouth tastes less bitter by day three.' },
        { t: 'The Clearing Protocol', protocol: 'One bitter or water-rich vegetable with every meal today.', recipe: 'Cucumber, Celery & Mint Salad \u2014 cucumber, celery, mint, lemon, olive oil.', wisdom: 'Bitter and water-rich foods are the traditional pair for clearing heat and draining dampness.', watch: 'Head clarity by mid-morning.' },
        { t: 'The Clean Bowl', protocol: 'One clean dinner \u2014 steamed fish and greens only.', recipe: 'Steamed Salmon with Asparagus \u2014 salmon, asparagus, lemon, no butter.', wisdom: 'The less you give the fire before bed, the less foggy you wake.', watch: 'Morning grogginess and tongue colour.' },
        { t: 'The Thirty-Chew Protocol', protocol: 'Thirty chews a mouthful, no screens, then ten minutes of walking.', recipe: 'Chicken & Arugula Bowl \u2014 grilled chicken, arugula, cucumber, lemon, brown rice.', wisdom: 'A heated coated middle has to burn through everything it is given; chewing means less to burn.', watch: 'Fullness after meals.' },
        { t: 'The Three PM Reset', protocol: 'At three in the afternoon, chrysanthemum or green tea instead of coffee or sugar.', recipe: 'Chilled Cucumber & Pear Soup \u2014 cucumber, pear, mint, blended, served cool.', wisdom: 'Mid-afternoon is when damp-heat peaks; the right cup settles it, coffee stokes it.', watch: 'Afternoon heaviness and heat.' },
        { t: 'The Early Finish', protocol: 'Light dinner only, finished by 7pm, twelve-hour fast.', recipe: 'Clear Fish Broth with Greens \u2014 white fish, spinach, ginger, clear broth.', wisdom: 'A clean light dinner lets the heat settle overnight instead of burning through sleep.', watch: 'Whether you wake less hot.' },
        { t: 'The Tongue Audit', protocol: 'Photograph your tongue before eating, compare with Day 1, retake the check.', recipe: 'Mung Bean & Pumpkin Soup \u2014 mung beans and pumpkin simmered soft. Mung beans are in the bulk aisle.', wisdom: 'A yellow greasy coat is damp-heat at its most visible; it clears slowly, from the edges inward.', watch: 'Yellow tint at the edges.' }
      ]
    },
    steady: {
      name: 'Balanced Spleen-Qi',
      cn: '\u813e\u6c14\u5e73\u548c',
      explain: 'Your tongue reads pale pink with a thin white coat \u2014 in Chinese medicine the picture of a middle that is doing its job. In modern terms, nothing is flagging: motility, acid and mucosal turnover are roughly where they should be. This week has nothing to fix; it is about keeping a good rhythm good.',
      morning: 'Warm Lemon Water, then a Light Green Tea \u2014 nothing iced before food.',
      evening: 'Chamomile Tea \u2014 dried chamomile, 90\u00b0C water, five minutes.',
      vagalPoint: 'PC6 (Neiguan)',
      vagalAlt: 'CV12 (Zhongwan)',
      vagalHow: 'Two finger-widths above the inner wrist crease, between the tendons. Firm thumb pressure for two minutes per wrist, exhaling twice as long as you inhale. A simple daily reset for anyone \u2014 traditionally for an unsettled stomach, and in modern terms a reliable way to raise vagal tone.',
      basket: ['rolled oats', 'bananas', 'almond butter', 'eggs', 'sourdough', 'spinach', 'salmon', 'broccoli', 'chicken thighs', 'green lentils', 'carrots', 'chamomile tea'],
      days: [
        { t: 'The Rhythm Audit', protocol: 'No skipped meals. Three meals at roughly the same hours, breakfast included.', recipe: 'Oatmeal with Banana & Almond Butter \u2014 rolled oats, banana, almond butter, cinnamon.', wisdom: 'The Spleen runs on rhythm; a steady body stays steady when fuel arrives at predictable times.', watch: 'Whether energy is more even by day three.' },
        { t: 'The Warm Start', protocol: 'A warm drink before anything cold, every morning this week. Coffee after food, never instead of it.', recipe: 'Soft-Boiled Eggs on Sourdough \u2014 two eggs, sourdough, spinach, olive oil.', wisdom: 'Warmth at the start of the day wakes the middle gently instead of shocking it with cold.', watch: 'Heaviness, if you usually start with a cold drink.' },
        { t: 'The Single Bowl', protocol: 'One warm, single-bowl dinner tonight \u2014 nothing cold beside it.', recipe: 'Chicken & Rice Soup with Carrot \u2014 chicken, rice, carrot, celery, thyme.', wisdom: 'One warm complete meal lets the middle rest overnight \u2014 nothing to fight, nothing to sort out.', watch: 'Sleep quality and morning steadiness.' },
        { t: 'The Twenty-Chew Habit', protocol: 'Twenty chews a mouthful, phone face-down, then a short walk.', recipe: 'Salmon with Roasted Broccoli \u2014 salmon fillet, broccoli, olive oil, lemon.', wisdom: 'The less your teeth do, the more the Spleen has to \u2014 chewing well is quiet insurance.', watch: 'Whether you notice fullness earlier.' },
        { t: 'The Cooked Vegetable Rule', protocol: 'One cooked vegetable with dinner every remaining day this week.', recipe: 'Sauteed Spinach with Garlic & Olive Oil \u2014 spinach, garlic, olive oil, lemon.', wisdom: 'Cooked vegetables are gentle on the middle and give fibre without asking it to work hard on cold raw food.', watch: 'Belly lightness the next morning.' },
        { t: 'The Early Finish', protocol: 'Finish dinner by 7pm and leave twelve hours before breakfast.', recipe: 'Lentil & Carrot Soup \u2014 green lentils, carrot, celery, bay leaf, blended.', wisdom: 'A long overnight rest is when the middle repairs itself \u2014 the cheapest upgrade there is.', watch: 'Morning hunger and sleep depth.' },
        { t: 'The Tongue Audit', protocol: 'Photograph your tongue before eating and compare with Day 1. Retake the check to see your score hold.', recipe: 'Date & Oat Congee \u2014 oats cooked soft with two dates and a pinch of cinnamon.', wisdom: 'A pale pink tongue with a thin coat is the picture of balance; your job this week was not to disturb it.', watch: 'Whether the tongue still reads the same.' }
      ]
    }
  };

  function build7DayPlan(raw) {
    var poolKey = dietPoolFor(window.__GM_ANSWERS || {});
    if (poolKey === 'flag') { return null; }
    var pool = PLAN7[poolKey] || PLAN7.steady;
    return { pool: poolKey, name: pool.name, cn: pool.cn, explain: pool.explain,
      morning: pool.morning, evening: pool.evening,
      vagalPoint: pool.vagalPoint, vagalAlt: pool.vagalAlt, vagalHow: pool.vagalHow,
      basket: pool.basket, days: pool.days };
  }

  function renderPlan7(plan, raw) {
    var content = $('gmPremiumContent');
    var host = content || $('resultSection');
    if (!host) { return; }
    var existing = $('gmPlan7');
    if (existing) { existing.parentNode.removeChild(existing); }
    if (!plan) { return; }

    var box = document.createElement('div');
    box.id = 'gmPlan7';
    box.className = 'gm-section gm-reset';

    // 迷走神经点：若与报告里已有的穴位重复，自动换备用点
    var vagalPoint = plan.vagalPoint || 'PC6 (Neiguan)';
    var repsAcu = '';
    try {
      var rr = normalize(raw || window.__GM_LAST_RAW || {});
      repsAcu = String(rr.acuName || '');
    } catch (e) {}
    if (repsAcu && vagalPoint && repsAcu.toLowerCase().indexOf(vagalPoint.split(' ')[0].toLowerCase()) >= 0) {
      vagalPoint = plan.vagalAlt || vagalPoint;
    }

    var daysHtml = '';
    plan.days.forEach(function (d, i) {
      daysHtml += '<div class="gm-reset-day">' +
        '<div class="gm-reset-day-head">Day ' + (i + 1) + ' \u2014 ' + d.t + '</div>' +
        '<div class="gm-reset-row"><span class="gm-reset-k">Protocol</span><div class="gm-reset-v">' + d.protocol + '</div></div>' +
        '<div class="gm-reset-row"><span class="gm-reset-k">Supermarket recipe</span><div class="gm-reset-v">' + d.recipe + '</div></div>' +
        '<div class="gm-reset-row"><span class="gm-reset-k">Ancient wisdom</span><div class="gm-reset-v gm-reset-v--quote">' + d.wisdom + '</div></div>' +
        '<div class="gm-reset-row gm-reset-row--watch"><span class="gm-reset-k">Signal to watch</span><div class="gm-reset-v">' + d.watch + '</div></div>' +
      '</div>';
    });

    var basket = (plan.basket && plan.basket.length)
      ? '<div class="gm-reset-basket"><span class="gm-reset-k">This week\u2019s basket</span>' + plan.basket.join(' \u00b7 ') + '</div>'
      : '';

    box.innerHTML =
      '<div class="gm-reset-eyebrow">7-Day Microbiome Reset Protocol</div>' +
      '<div class="gm-reset-label">Your constitution</div>' +
      '<div class="gm-reset-name">' + plan.name + '</div>' +
      '<div class="gm-reset-cn">' + plan.cn + '</div>' +
      '<p class="gm-reset-explain">' + plan.explain + '</p>' +
      '<div class="gm-reset-divider"></div>' +
      '<div class="gm-reset-label">Your daily infusions</div>' +
      '<div class="gm-reset-inf"><span class="gm-reset-sun">\u2600</span><div><b>Morning.</b> ' + plan.morning + '</div></div>' +
      '<div class="gm-reset-inf"><span class="gm-reset-moon">\u263E</span><div><b>Evening.</b> ' + plan.evening + '</div></div>' +
      basket +
      '<button type="button" class="gm-reset-toggle" id="gmPlan7Toggle">Open the 7-day protocol \u25BE</button>' +
      '<div class="gm-reset-body" id="gmPlan7Body" style="display:none">' + daysHtml +
        '<div class="gm-reset-vagal">' +
          '<div class="gm-reset-label">Vagal nerve reset</div>' +
          '<div class="gm-reset-vagal-point">' + vagalPoint + '</div>' +
          '<p>' + plan.vagalHow + '</p>' +
        '</div>' +
      '</div>';

    var anchor = $('gmClosing');
    if (anchor && anchor.parentNode === host) { host.insertBefore(box, anchor); }
    else { host.appendChild(box); }

    var toggle = $('gmPlan7Toggle');
    var body = $('gmPlan7Body');
    if (toggle && body) {
      toggle.addEventListener('click', function () {
        var open = body.style.display !== 'none';
        body.style.display = open ? 'none' : 'block';
        toggle.textContent = open ? 'Open the 7-day protocol \u25BE' : 'Close the protocol \u25B4';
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
    renderPlan7(raw._plan7, raw);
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