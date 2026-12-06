/*!
 * GutMind Track — 每日快照 + 变化反馈 (v1.0)
 * 独立模块，配合 gutmind-patch.js 使用，在它之后加载。
 * 数据存 localStorage（匿名可打卡），登录过户后续再做。
 */
(function () {
  'use strict';
  if (window.__GM_TRACK__) { return; }
  window.__GM_TRACK__ = true;

  /* ============ 1. 工具 ============ */
  var KEY = 'gutmind_track_v1';
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function todayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function $id(id) { return document.getElementById(id); }
  function load() {
    try { var v = JSON.parse(localStorage.getItem(KEY)); return v || { baseline: null, checks: [] }; }
    catch (e) { return { baseline: null, checks: [] }; }
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

  /* ============ 2. 计分 ============ */
  var SCORE_MAP = {
    sleep: { good: 100, mid: 60, bad: 25 },
    energy: { high: 100, mid: 60, low: 25 },
    digestion: { good: 100, mid: 60, bad: 25 },
    mood: { calm: 100, mid: 60, bad: 25 }
  };
  function computeScore(answers) {
    var v = Math.round(((SCORE_MAP.sleep[answers.sleep] || 60) + (SCORE_MAP.energy[answers.energy] || 60)) / 2);
    var d = SCORE_MAP.digestion[answers.digestion] || 60;
    var m = SCORE_MAP.mood[answers.mood] || 60;
    var overall = Math.round((v + d + m) / 3);
    return { vitality: v, digestion: d, mood: m, overall: overall, tongue: answers.tongue || '' };
  }
  function streak(s) {
    var checks = s.checks || [];
    if (!checks.length) { return 0; }
    var set = {};
    checks.forEach(function (c) { set[c.date] = true; });
    var cur = todayKey();
    if (!set[cur]) {
      var y = new Date(cur + 'T00:00:00'); y.setDate(y.getDate() - 1);
      cur = todayKey(y);
    }
    var n = 0;
    while (set[cur]) {
      n++;
      var d = new Date(cur + 'T00:00:00'); d.setDate(d.getDate() - 1);
      cur = todayKey(d);
    }
    return n;
  }

  /* ============ 3. 舌象 ============ */
  var TONGUE_OPTS = window.__GM_TONGUE_OPTS || [];
  var TONGUE_HEALTH = { gray_black: 0, yellow_thick: 1, white_thick_dry: 2, pale_swollen: 3, red_no_coat: 3, pink_thin: 5 };
  function tongueSVG(base, coat, label) { return window.__GM_tongueSVG(base, coat, label); }

  /* ============ 4. 快照题目 ============ */
  var QUESTIONS = [
    { key: 'sleep', emoji: '\u{1F634}', q: 'How did you sleep last night?', opts: [
      { v: 'good', label: 'Slept well' }, { v: 'mid', label: 'Okay' }, { v: 'bad', label: 'Poorly' }
    ]},
    { key: 'energy', emoji: '\u26A1', q: 'How is your energy today?', opts: [
      { v: 'high', label: 'Strong' }, { v: 'mid', label: 'Okay' }, { v: 'low', label: 'Drained' }
    ]},
    { key: 'digestion', emoji: '\u{1F35A}', q: 'How is your digestion today?', opts: [
      { v: 'good', label: 'Smooth' }, { v: 'mid', label: 'Okay' }, { v: 'bad', label: 'Bloated / loose' }
    ]},
    { key: 'mood', emoji: '\u{1F9D8}', q: 'How is your mood today?', opts: [
      { v: 'calm', label: 'Calm' }, { v: 'mid', label: 'Okay' }, { v: 'bad', label: 'Irritable / low' }
    ]}
  ];

  /* ============ 5. 变化反馈 ============ */
  function arrow(delta) {
    if (delta >= 4) { return { sym: '\u2191', cls: 'up' }; }
    if (delta <= -4) { return { sym: '\u2193', cls: 'down' }; }
    return { sym: '\u2192', cls: 'flat' };
  }
  function feedback(overallDelta, tongueDelta) {
    var msg;
    if (overallDelta >= 5) { msg = 'You are trending up today — keep doing what you are doing.'; }
    else if (overallDelta <= -5) { msg = 'A bit lower today — this can just be a rough night. See how tomorrow feels.'; }
    else { msg = 'Steady. Wellness is slow work — steady is real progress.'; }
    if (tongueDelta >= 2) { msg += ' Your tongue coating also looks lighter — a good sign.'; }
    else if (tongueDelta <= -1) { msg += ' Your tongue looks a little more coated than before — worth watching.'; }
    return msg;
  }

  /* ============ 6. 样式 ============ */
  var CSS = [
    '.gm-track-card{background:#fff;border:1px solid #E9E5D9;border-radius:16px;padding:18px 20px;margin:18px 0;display:flex;align-items:center;gap:16px;box-shadow:0 6px 18px rgba(0,63,60,.05)}',
    '.gm-track-ring{flex:0 0 auto;width:52px;height:52px;border-radius:50%;border:3px solid #E9E5D9;display:flex;align-items:center;justify-content:center;font-size:20px;color:#9CA3AF;background:#FFFCF8}',
    '.gm-track-ring.is-done{background:#2E7D32;border-color:#2E7D32;color:#fff}',
    '.gm-track-info{flex:1 1 auto;min-width:0}',
    '.gm-track-title{font-size:15px;font-weight:700;color:#003F3C;margin:0 0 2px}',
    '.gm-track-sub{font-size:12.5px;color:#6B7280;margin:0}',
    '.gm-track-streak{font-size:12px;color:#B45309;font-weight:600;margin-top:3px}',
    '.gm-track-deltas{display:flex;gap:10px;flex-wrap:wrap;margin-top:6px}',
    '.gm-track-delta{font-size:12px;font-weight:600}',
    '.gm-track-delta.up{color:#2E7D32}',
    '.gm-track-delta.down{color:#C62828}',
    '.gm-track-delta.flat{color:#6B7280}',
    '.gm-track-btn{flex:0 0 auto;background:#003F3C;color:#fff;border:none;border-radius:22px;padding:11px 20px;font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit}',
    '.gm-track-btn:hover{background:#005a56}',
    '.gm-track-overlay{position:fixed;inset:0;background:rgba(0,0,0,.42);display:none;align-items:center;justify-content:center;padding:20px;z-index:10001}',
    '.gm-track-overlay.is-open{display:flex}',
    '.gm-track-modal{position:relative;background:#fff;border-radius:18px;padding:28px 22px 22px;max-width:400px;width:100%;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.22);animation:gmTrackPop .22s ease-out}',
    '@keyframes gmTrackPop{from{transform:scale(.96);opacity:0}to{transform:scale(1);opacity:1}}',
    '.gm-track-close{position:absolute;top:8px;right:12px;background:none;border:none;font-size:22px;color:#9CA3AF;cursor:pointer;line-height:1}',
    '.gm-track-q-emoji{font-size:34px;margin-bottom:6px}',
    '.gm-track-q{font-size:19px;font-weight:700;color:#003F3C;margin:0 0 4px}',
    '.gm-track-step{font-size:12px;color:#9CA3AF;margin-bottom:16px}',
    '.gm-track-opts{display:flex;flex-direction:column;gap:10px}',
    '.gm-track-opt{display:flex;align-items:center;gap:10px;padding:13px 16px;background:#FFFCF8;border:1.5px solid #E9E5D9;border-radius:12px;cursor:pointer;font-family:inherit;font-size:15px;color:#003F3C;text-align:left;transition:all .15s}',
    '.gm-track-opt:hover{border-color:#D4A373;background:#fff}',
    '.gm-track-tongues{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}',
    '.gm-track-tongue{display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 8px;background:#FFFCF8;border:1.5px solid #E9E5D9;border-radius:12px;cursor:pointer;font-family:inherit;transition:all .15s}',
    '.gm-track-tongue:hover{border-color:#D4A373;background:#fff}',
    '.gm-track-tongue svg{width:44px;height:58px}',
    '.gm-track-tongue span{font-size:11.5px;color:#374151;text-align:center;line-height:1.35}',
    '.gm-track-score{font-size:52px;font-weight:800;color:#003F3C;line-height:1}',
    '.gm-track-fb{font-size:13.5px;color:#6B7280;line-height:1.55;margin:12px auto 4px;max-width:300px}',
    '.gm-track-done-btn{margin-top:16px;background:#003F3C;color:#fff;border:none;border-radius:22px;padding:12px 26px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit}',
    '.gm-track-tongue-box{display:flex;align-items:center;gap:12px;margin:14px auto 0;max-width:320px;padding:12px 14px;background:#FFFCF8;border:1px solid #E9E5D9;border-radius:12px;text-align:left}',
    '.gm-track-tongue-box svg{width:40px;height:52px;flex:0 0 auto}',
    '.gm-track-tongue-info{flex:1 1 auto;min-width:0}',
    '.gm-track-tongue-info b{color:#003F3C;font-size:13px;display:block;margin-bottom:2px}',
    '.gm-track-tongue-info p{color:#6B7280;font-size:12px;line-height:1.4;margin:0}',
    '.gm-track-timeline{margin:14px auto 0;max-width:320px;text-align:center}',
    '.gm-tl-row{display:flex;gap:6px;justify-content:center;align-items:flex-end;margin-top:6px}',
    '.gm-tl-item{display:flex;flex-direction:column;align-items:center;gap:3px}',
    '.gm-tl-item svg{width:28px;height:38px}',
    '.gm-tl-item span{font-size:10px;color:#9CA3AF}',
    '.gm-welcome-back{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#FFFCF8;border:1.5px solid #D4A373;border-radius:14px;padding:14px 16px;margin-bottom:18px;font-size:14px;color:#003F3C}',
    '.gm-welcome-btn{flex:0 0 auto;background:#003F3C;color:#fff;border:none;border-radius:20px;padding:9px 16px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap}',
    '.gm-welcome-btn:hover{background:#005a56}',
    '.gm-track-trend-box{margin:14px auto 0;max-width:320px;text-align:center}',
    '.gm-track-trend-title{font-size:12px;font-weight:700;color:#003F3C;letter-spacing:.5px;text-transform:uppercase;margin-bottom:6px}',
    '.gm-track-trend{width:100%;height:56px;display:block}',
    '.gm-track-upgrade{display:block;width:100%;max-width:320px;margin:14px auto 0;background:#FFF3E0;border:1.5px dashed #D4A373;border-radius:12px;padding:12px 16px;font-size:13px;color:#B45309;cursor:pointer;font-family:inherit;font-weight:600}',
    '.gm-track-upgrade:hover{background:#FFF8E1}',
    '.gm-track-upgrade-link{background:none;border:none;padding:0;font-size:12px;color:#B45309;cursor:pointer;font-family:inherit;font-weight:600;text-decoration:underline;margin-top:4px}',
    '.gm-upgrade-plans{display:flex;flex-direction:column;gap:10px;margin-top:4px}',
    '.gm-plan{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px 14px;border-radius:14px;border:1.5px solid #E9E5D9;background:#FFFCF8;cursor:pointer;font-family:inherit;position:relative;width:100%;box-sizing:border-box}',
    '.gm-plan:hover{border-color:#D4A373}',
    '.gm-plan--monthly{border-color:#003F3C}',
    '.gm-ribbon{position:absolute;top:-10px;left:50%;transform:translateX(-50%);background:#D4A373;color:#fff;font-size:10.5px;font-weight:700;padding:3px 12px;border-radius:12px;white-space:nowrap}',
    '.gm-plan-price{font-size:24px;font-weight:800;color:#003F3C}',
    '.gm-plan-per{font-size:13px;font-weight:500;color:#6B7280}',
    '.gm-plan-sub{font-size:12px;color:#6B7280;margin-top:2px}'
  ].join('');

  function injectStyles() {
    if ($id('gm-track-style')) { return; }
    var s = document.createElement('style');
    s.id = 'gm-track-style';
    s.appendChild(document.createTextNode(CSS));
    document.head.appendChild(s);
  }

  /* ============ 7. 快照流程 ============ */
  var __answers = {};
  var __step = 0;

  function ensureOverlay() {
    var o = $id('gmTrackOverlay');
    if (o) { return o; }
    o = document.createElement('div');
    o.id = 'gmTrackOverlay';
    o.className = 'gm-track-overlay';
    o.innerHTML = '<div class="gm-track-modal">' +
      '<button type="button" class="gm-track-close" id="gmTrackClose" aria-label="Close">\u00d7</button>' +
      '<div class="gm-track-body" id="gmTrackBody"></div>' +
      '</div>';
    document.body.appendChild(o);
    o.addEventListener('click', function (e) { if (e.target === o) { closeOverlay(); } });
    var c = $id('gmTrackClose');
    if (c) { c.addEventListener('click', closeOverlay); }
    return o;
  }
  function closeOverlay() {
    var o = $id('gmTrackOverlay');
    if (o) { o.classList.remove('is-open'); }
  }
  function openSnapshot() {
    ensureOverlay();
    __answers = {};
    __step = 0;
    var o = $id('gmTrackOverlay');
    o.classList.add('is-open');
    renderStep();
  }
  function renderStep() {
    var body = $id('gmTrackBody');
    if (!body) { return; }
    var s = load();
    var isFemale = s.baseline && s.baseline.gender === 'female';
    var extraStep = isFemale ? 1 : 0;
    var totalSteps = QUESTIONS.length + extraStep + 1;

    if (__step < QUESTIONS.length) {
      var item = QUESTIONS[__step];
      var html = '<div class="gm-track-q-emoji">' + item.emoji + '</div>' +
        '<h3 class="gm-track-q">' + item.q + '</h3>' +
        '<p class="gm-track-step">' + (__step + 1) + ' of ' + totalSteps + '</p>' +
        '<div class="gm-track-opts">';
      item.opts.forEach(function (o) {
        html += '<button type="button" class="gm-track-opt" data-v="' + o.v + '">' + o.label + '</button>';
      });
      html += '</div>';
      body.innerHTML = html;
      var buttons = body.querySelectorAll('button[data-v]');
      Array.prototype.forEach.call(buttons, function (b) {
        b.addEventListener('click', function () {
          __answers[item.key] = b.getAttribute('data-v');
          __step++;
          renderStep();
        });
      });
    } else if (isFemale && __step === QUESTIONS.length) {
      var ph = '<div class="gm-track-q-emoji">🌸</div>' +
        '<h3 class="gm-track-q">Is today during your period?</h3>' +
        '<p class="gm-track-step">' + (__step + 1) + ' of ' + totalSteps + '</p>' +
        '<div class="gm-track-opts">' +
          '<button type="button" class="gm-track-opt" data-v="no">No</button>' +
          '<button type="button" class="gm-track-opt" data-v="yes">Yes</button>' +
        '</div>';
      body.innerHTML = ph;
      var pb = body.querySelectorAll('button[data-v]');
      Array.prototype.forEach.call(pb, function (b) {
        b.addEventListener('click', function () {
          __answers.period = b.getAttribute('data-v');
          __step++;
          renderStep();
        });
      });
    } else {
      var th = '<div class="gm-track-q-emoji">👅</div>' +
        '<h3 class="gm-track-q">Quick look — which tongue is closest?</h3>' +
        '<p class="gm-track-step">' + (__step + 1) + ' of ' + totalSteps + '</p>' +
        '<div class="gm-track-tongues">';
      TONGUE_OPTS.forEach(function (o) {
        th += '<button type="button" class="gm-track-tongue" data-v="' + o.v + '">' + tongueSVG(o.base, o.coat, o.label) + '<span>' + o.label + '</span></button>';
      });
      th += '</div>';
      body.innerHTML = th;
      var tb = body.querySelectorAll('button[data-v]');
      Array.prototype.forEach.call(tb, function (b) {
        b.addEventListener('click', function () {
          __answers.tongue = b.getAttribute('data-v');
          finishSnapshot();
        });
      });
    }
  }

  /* ============ 8. 结算 ============ */
  function finishSnapshot() {
    try { if (window.gmTrack) { window.gmTrack('check_in'); } } catch (e) {}
    var s = load();
    var score = computeScore(__answers);
    var today = todayKey();

    // 对比：昨天快照，否则基线
    var prev = null;
    var checks = s.checks || [];
    if (checks.length) {
      var last = checks[checks.length - 1];
      if (last.date !== today) { prev = last; }
    }
    if (!prev) { prev = s.baseline ? { overall: s.baseline.overall, vitality: s.baseline.vitality, digestion: s.baseline.digestion, mood: s.baseline.mood, tongue: '' } : null; }

    // 存入今日快照（当天覆盖）
    var filtered = checks.filter(function (c) { return c.date !== today; });
    filtered.push({ date: today, vitality: score.vitality, digestion: score.digestion, mood: score.mood, overall: score.overall, tongue: score.tongue, period: __answers.period || '' });
    s.checks = filtered;
    save(s);

    // 计算变化
    var overallDelta = prev ? score.overall - prev.overall : 0;
    var tongueDelta = 0;
    if (prev && prev.tongue) {
      tongueDelta = (TONGUE_HEALTH[score.tongue] || 3) - (TONGUE_HEALTH[prev.tongue] || 3);
    } else if (s.baseline && s.baseline.tongue) {
      tongueDelta = (TONGUE_HEALTH[score.tongue] || 3) - (TONGUE_HEALTH[s.baseline.tongue] || 3);
    }

    renderResult(score, prev, overallDelta, tongueDelta);
  }

  function renderResult(score, prev, overallDelta, tongueDelta) {
    var body = $id('gmTrackBody');
    if (!body) { return; }
    var aV = arrow(prev ? score.vitality - prev.vitality : 0);
    var aD = arrow(prev ? score.digestion - prev.digestion : 0);
    var aM = arrow(prev ? score.mood - prev.mood : 0);
    var fb = feedback(overallDelta, tongueDelta);
    var periodNote = '';
    if (__answers.period === 'yes') { periodNote = '<p style="font-size:12px;color:#B45309;margin:4px auto 0;max-width:300px">🌸 Period day noted — energy & mood dips are normal and won’t count against your trend.</p>'; }

    // 舌象：当天舌象图 + 对比
    var tongueOpt = null;
    for (var ti = 0; ti < TONGUE_OPTS.length; ti++) { if (TONGUE_OPTS[ti].v === score.tongue) { tongueOpt = TONGUE_OPTS[ti]; } }
    var tongueHtml = '';
    if (tongueOpt) {
      var tongueNote = '';
      if (tongueDelta >= 2) { tongueNote = 'Tongue coating lighter than before — a good sign.'; }
      else if (tongueDelta <= -1) { tongueNote = 'Tongue coating a bit heavier than before — worth watching.'; }
      else { tongueNote = 'Tongue looks steady — keep it up.'; }
      tongueHtml = '<div class="gm-track-tongue-box">' + tongueSVG(tongueOpt.base, tongueOpt.coat, tongueOpt.label) + '<div class="gm-track-tongue-info"><b>' + tongueOpt.label + '</b><p>' + tongueNote + '</p></div></div>';
    }

    // 趋势 + 舌象时间线（付费/试用）
    var trendHtml = '';
    if (window.gmIsPremium && window.gmIsPremium()) {
      var svg = trendSVG();
      if (svg) { trendHtml += '<div class="gm-track-trend-box"><p class="gm-track-trend-title">Your trend</p>' + svg + '</div>'; }
      var s = load();
      var checks = s.checks || [];
      if (checks.length >= 2) {
        var items = '';
        checks.forEach(function (c) {
          var o = null;
          for (var i = 0; i < TONGUE_OPTS.length; i++) { if (TONGUE_OPTS[i].v === c.tongue) { o = TONGUE_OPTS[i]; } }
          if (o) { items += '<div class="gm-tl-item">' + tongueSVG(o.base, o.coat, o.label) + '<span>' + (c.date || '').slice(5) + '</span></div>'; }
        });
        trendHtml += '<div class="gm-track-timeline"><p class="gm-track-trend-title">Your tongue timeline</p><div class="gm-tl-row">' + items + '</div></div>';
      }
    } else {
      trendHtml = '<button type="button" class="gm-track-upgrade" id="gmTrackUpgrade">🔒 Unlock your full trend & tongue timeline</button>';
    }

    body.innerHTML =
      '<p class="gm-track-step">Today’s snapshot</p>' +
      '<div class="gm-track-score">' + score.overall + '</div>' +
      '<p style="font-size:12px;color:#9CA3AF;margin:2px 0 10px">wellness score</p>' +
      '<div class="gm-track-deltas" style="justify-content:center">' +
        '<span class="gm-track-delta ' + aV.cls + '">' + aV.sym + ' QI & Blood</span>' +
        '<span class="gm-track-delta ' + aD.cls + '">' + aD.sym + ' Digestion</span>' +
        '<span class="gm-track-delta ' + aM.cls + '">' + aM.sym + ' Mood</span>' +
      '</div>' +
      tongueHtml +
      '<p class="gm-track-fb">' + fb + '</p>' +
      periodNote +
      '<p class="gm-track-streak" style="text-align:center">🔥 ' + streak(load()) + '-day streak</p>' +
      trendHtml +
      '<button type="button" class="gm-track-done-btn" id="gmTrackDone">Done</button>';

    var done = $id('gmTrackDone');
    if (done) {
      done.addEventListener('click', function () {
        closeOverlay();
        refresh();
      });
    }
    var up = $id('gmTrackUpgrade');
    if (up) {
      up.addEventListener('click', function () {
        closeOverlay();
        openUpgradeModal();
      });
    }
  }

  /* ============ 9. 快照卡 ============ */
  function buildCard() {
    var s = load();
    var card = $id('gmTrackCard');
    var inReport = document.body.classList.contains('gm-view-report');

    // 今日卡只在报告页显示，问卷页不显示（避免问卷+得分卡并存）
    if (!s.baseline || !inReport) {
      if (card) { card.style.display = 'none'; }
      return;
    }
    if (!card) {
      card = document.createElement('div');
      card.id = 'gmTrackCard';
      card.className = 'gm-track-card';
      var mw = $id('mainWorkspace');
      if (mw && mw.parentNode) { mw.parentNode.insertBefore(card, mw); }
      else { document.body.insertBefore(card, document.body.firstChild); }
    }
    card.style.display = 'flex';

    var today = todayKey();
    var todayCheck = (s.checks || []).filter(function (c) { return c.date === today; })[0];
    var st = streak(s);

    if (todayCheck) {
      // 报告页里，分数由报告评分卡展示；快照卡退化为轻量打卡状态，不重复显示第二个大分数
      var trendLink = '';
      if (window.gmIsPremium && window.gmIsPremium()) {
        var svg2 = trendSVG();
        if (svg2) { trendLink = '<div style="width:100%;max-width:220px;margin-top:6px">' + svg2 + '</div>'; }
      } else {
        trendLink = '<button type="button" class="gm-track-upgrade-link" id="gmTrackUpgradeLink">🔒 See your full trend</button>';
      }
      card.innerHTML =
        '<div class="gm-track-ring is-done">✓</div>' +
        '<div class="gm-track-info">' +
          '<p class="gm-track-title">Checked in today</p>' +
          '<p class="gm-track-streak">🔥 ' + st + '-day streak</p>' +
          trendLink +
        '</div>' +
        '<button type="button" class="gm-track-btn" id="gmTrackView">View</button>';
      var vb = $id('gmTrackView');
      if (vb) { vb.addEventListener('click', function () { showTodayResult(todayCheck); }); }
      var ul = $id('gmTrackUpgradeLink');
      if (ul) { ul.addEventListener('click', openUpgradeModal); }
    } else {
      card.innerHTML =
        '<div class="gm-track-ring">💭</div>' +
        '<div class="gm-track-info">' +
          '<p class="gm-track-title">How are you today?</p>' +
          '<p class="gm-track-sub">30-second check-in to see your progress.</p>' +
          '<p class="gm-track-streak">🔥 ' + st + '-day streak</p>' +
        '</div>' +
        '<button type="button" class="gm-track-btn" id="gmTrackStart">Check in</button>';
      var btn = $id('gmTrackStart');
      if (btn) { btn.addEventListener('click', openSnapshot); }
    }
  }

  /* ============ 9.5 趋势 + 欢迎回来 + 升级 ============ */
  function trendSVG() {
    var s = load();
    var checks = s.checks || [];
    if (checks.length < 2) { return ''; }
    var w = 300, h = 60, pad = 10;
    var lo = 40, hi = 100;
    var pts = checks.map(function (x, i) {
      var px = pad + (w - pad * 2) * (i / (checks.length - 1));
      var sc = Math.max(lo, Math.min(hi, x.overall));
      var py = pad + (h - pad * 2) * (1 - (sc - lo) / (hi - lo));
      return px.toFixed(1) + ',' + py.toFixed(1);
    });
    return '<svg class="gm-track-trend" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
      '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#2E7D32" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '</svg>';
  }

  function showTodayResult(check) {
    ensureOverlay();
    var o = $id('gmTrackOverlay');
    o.classList.add('is-open');
    var s = load();
    var checks = s.checks || [];
    var idx = -1;
    for (var i = 0; i < checks.length; i++) { if (checks[i].date === check.date) { idx = i; } }
    var prev = null;
    if (idx > 0) { prev = checks[idx - 1]; }
    else if (s.baseline) { prev = { vitality: s.baseline.vitality, digestion: s.baseline.digestion, mood: s.baseline.mood, overall: s.baseline.overall, tongue: s.baseline.tongue }; }
    var score = { vitality: check.vitality, digestion: check.digestion, mood: check.mood, overall: check.overall, tongue: check.tongue };
    var overallDelta = prev ? score.overall - prev.overall : 0;
    var tongueDelta = 0;
    if (prev && prev.tongue && score.tongue) {
      tongueDelta = (TONGUE_HEALTH[score.tongue] || 3) - (TONGUE_HEALTH[prev.tongue] || 3);
    }
    renderResult(score, prev, overallDelta, tongueDelta);
  }

  function openUpgradeModal() {
    var m = $id('gmUpgradeModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'gmUpgradeModal';
      m.className = 'gm-track-overlay';
      m.innerHTML = '<div class="gm-track-modal">' +
        '<button type="button" class="gm-track-close" id="gmUpgradeClose" aria-label="Close">×</button>' +
        '<div style="font-size:26px;margin-bottom:6px">🔒</div>' +
        '<h3 style="font-size:17px;color:#003F3C;margin:0 0 4px">Unlock your full wellness picture</h3>' +
        '<p style="font-size:12.5px;color:#6B7280;margin:0 auto 14px;max-width:300px;line-height:1.5">See your trend over time, tongue timeline, and weekly AI insights.</p>' +
        '<div class="gm-upgrade-plans">' +
          '<button type="button" class="gm-plan gm-plan--monthly" data-plan="monthly">' +
            '<span class="gm-ribbon">Start here</span>' +
            '<span class="gm-plan-price">$9.90<span class="gm-plan-per">/month</span></span>' +
            '<span class="gm-plan-sub">Cancel anytime</span>' +
          '</button>' +
          '<button type="button" class="gm-plan gm-plan--annual" data-plan="annual">' +
            '<span class="gm-plan-price">$59.90<span class="gm-plan-per">/year</span></span>' +
            '<span class="gm-plan-sub">Save 50% · just $4.99/month</span>' +
          '</button>' +
        '</div>' +
        '<div style="margin-top:10px;font-size:11px;color:#9CA3AF">🔒 Secure checkout · GDPR compliant</div>' +
      '</div>';
      document.body.appendChild(m);
      m.addEventListener('click', function (e) { if (e.target === m) { m.classList.remove('is-open'); } });
      var c = $id('gmUpgradeClose');
      if (c) { c.addEventListener('click', function () { m.classList.remove('is-open'); }); }
      var plans = m.querySelectorAll('button[data-plan]');
      Array.prototype.forEach.call(plans, function (b) {
        b.addEventListener('click', function () {
          var plan = b.getAttribute('data-plan');
          if (window.gmStartCheckout) { window.gmStartCheckout(plan); }
        });
      });
    }
    m.classList.add('is-open');
  }

  /* ============ 10. 对外接口 ============ */
  function recordBaseline(score) {
    if (!score) { return; }
    var s = load();
    if (s.baseline) { return; } // 基线只记一次
    var tongue = '';
    try { if (window.__GM_ANSWERS && window.__GM_ANSWERS.tongue) { tongue = window.__GM_ANSWERS.tongue; } } catch (e) {}
    var gender = '';
    try { if (window.__GM_ANSWERS && window.__GM_ANSWERS.gender) { gender = window.__GM_ANSWERS.gender; } } catch (e) {}
    var overall = typeof score.overall === 'number' ? score.overall : Math.round(((score.vitality || 0) + (score.digestion || 0) + (score.mood || 0)) / 3);
    s.baseline = {
      overall: overall,
      vitality: score.vitality || 0,
      digestion: score.digestion || 0,
      mood: score.mood || 0,
      tongue: tongue,
      gender: gender
    };
    // 问卷 = 第一天打卡：把基线同时写入今天的快照记录
    var today = todayKey();
    s.checks = [{ date: today, vitality: s.baseline.vitality, digestion: s.baseline.digestion, mood: s.baseline.mood, overall: overall, tongue: tongue, period: '' }];
    save(s);
  }

  function refresh() { buildCard(); }
  function reset() { try { localStorage.removeItem(KEY); } catch (e) {} }

  window.GutMindTrack = {
    recordBaseline: recordBaseline,
    refresh: refresh,
    reset: reset
  };

  /* ============ 11. 初始化 ============ */
  function init() {
    injectStyles();
    buildCard();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
