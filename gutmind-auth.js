/*!
 * GutMind · Auth 模块（邮箱+密码，直连 Supabase GoTrue，不依赖 CDN）
 * 在 gutmind-patch.js 之前加载。
 * 暴露 window.GutMindAuth = { isLoggedIn, getUser, getToken, signIn, signUp, signOut, open, configured }
 * /api/config 返回 configured=false 时（Vercel 环境变量未配）静默隐藏登录入口，全站走 demo。
 */
(function () {
  'use strict';
  if (window.__GM_AUTH__) { return; }
  window.__GM_AUTH__ = true;

  var KEY = 'gutmind_auth_v1';
  var URL = '', ANON = '', CONFIGURED = false;
  var session = null; // { access_token, refresh_token, user, at }

  function isLoggedIn() { return !!(session && session.access_token); }

  function loadSession() {
    try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; }
  }
  function saveSession(s) {
    session = s;
    try { if (s) { localStorage.setItem(KEY, JSON.stringify(s)); } else { localStorage.removeItem(KEY); } } catch (e) {}
    emit();
  }
  var _lastEmitted = null; // 上次广播的登录状态：只在真正变化时广播，避免 getToken→saveSession→gm:auth 无限循环
  function emit() {
    renderBtn();
    var _now = isLoggedIn();
    if (_now === _lastEmitted) { return; }
    _lastEmitted = _now;
    try { document.dispatchEvent(new CustomEvent('gm:auth', { detail: { loggedIn: _now } })); } catch (e) {}
  }

  /* ---- toast（内联样式，不依赖补丁 CSS） ---- */
  function toast(msg) {
    var el = document.getElementById('gmAuthToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gmAuthToast';
      el.setAttribute('style', 'position:fixed;left:50%;bottom:28px;transform:translate(-50%,16px);background:#003F3C;color:#fff;padding:14px 22px;border-radius:14px;font-size:14px;line-height:1.5;max-width:min(90vw,460px);text-align:center;box-shadow:0 14px 34px rgba(0,63,60,.28);opacity:0;pointer-events:none;transition:all .32s ease;z-index:99999');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    el.style.transform = 'translate(-50%,0)';
    if (el.__t) { clearTimeout(el.__t); }
    el.__t = setTimeout(function () { el.style.opacity = '0'; el.style.transform = 'translate(-50%,16px)'; }, 3600);
  }

  /* ---- GoTrue 直连 ---- */
  function gotrue(path, opts) {
    opts = opts || {};
    var headers = { 'apikey': ANON, 'Content-Type': 'application/json' };
    if (opts.token) { headers['Authorization'] = 'Bearer ' + opts.token; }
    return fetch(URL + '/auth/v1' + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.msg || d.error_description || d.message || ('HTTP ' + r.status)); e.code = d.error_code || ('' + r.status); throw e; }
        return d;
      });
    });
  }

  var _refreshing = null; // 防并发刷新：Supabase refresh_token 是一次性的，并发刷新会导致登录态丢失
  function refresh(s) {
    if (_refreshing) { return _refreshing; }
    _refreshing = gotrue('/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } })
      .then(function (d) {
        var ns = { access_token: d.access_token, refresh_token: d.refresh_token || s.refresh_token, user: d.user || s.user, at: Date.now() };
        _refreshing = null;
        return ns;
      })
      .catch(function (e) {
        _refreshing = null;
        throw e;
      });
    return _refreshing;
  }

  // 区分"token 真失效(401)"和"网络抖动"：只有前者才刷新/掉线，网络失败保留现状，避免误掉线
  function isAuthError(err) {
    var s = String((err && (err.code || err.message)) || '');
    return /401|invalid|expired|jwt|bad_jwt|token not found/i.test(s) && !/failed to fetch|networkerror|network error|timeout/i.test(s);
  }

  function validateAndRestore() {
    var s = loadSession();
    if (!s || !s.access_token) { saveSession(null); return Promise.resolve(null); }
    return gotrue('/user', { token: s.access_token })
      .then(function (u) { s.user = u; saveSession(s); return s; })
      .catch(function (err) {
        if (!isAuthError(err)) { return s; } // 网络抖动：保留现状，乐观认为 token 仍有效
        if (!s.refresh_token) { saveSession(null); return Promise.resolve(null); }
        return refresh(s).then(function (ns) { saveSession(ns); return ns; })
          .catch(function (err2) { if (!isAuthError(err2)) { return s; } saveSession(null); return null; });
      });
  }

  function saveSessionSilent(s) {
    session = s;
    try { if (s) { localStorage.setItem(KEY, JSON.stringify(s)); } else { localStorage.removeItem(KEY); } } catch (e) {}
  }

  function getToken() {
    if (!session || !session.access_token) { return Promise.resolve(null); }
    return gotrue('/user', { token: session.access_token })
      .then(function (u) { session.user = u; saveSessionSilent(session); return session.access_token; })
      .catch(function (err) {
        if (!isAuthError(err)) { return session.access_token; } // 网络抖动：乐观返回现有 token
        if (!session.refresh_token) { saveSession(null); return null; }
        return refresh(session).then(function (ns) { session = ns; saveSession(ns); return ns.access_token; })
          .catch(function (err2) { if (!isAuthError(err2)) { return session.access_token; } saveSession(null); return null; });
      });
  }

  /* ---- UI ---- */
  function ensureUI() {
    if (document.getElementById('gmAuthBtn')) { return; }
    var header = document.querySelector('.header');
    if (!header) { return; }
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'gmAuthBtn';
    btn.setAttribute('style', 'display:none;position:fixed;top:16px;right:16px;z-index:9998;padding:8px 16px;background:#003F3C;color:#fff;border:1px solid #003F3C;border-radius:20px;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 4px 14px rgba(0,63,60,.15);transition:all .2s');
    header.appendChild(btn);
    btn.addEventListener('click', function () {
      if (isLoggedIn()) { signOut(); } else { openModal(); }
    });
    renderBtn();
    buildModal();
  }

  function renderBtn() {
    var btn = document.getElementById('gmAuthBtn');
    if (!btn) { return; }
    if (!CONFIGURED) { btn.style.display = 'none'; return; }
    btn.style.display = 'inline-block';
    var narrow = false;
    try { narrow = window.innerWidth <= 600; } catch (e) {}
    if (session && session.user && session.user.email) {
      var em = session.user.email;
      var name = em.split('@')[0];
      var maxLen = narrow ? 10 : 16;
      if (name.length > maxLen) { name = name.slice(0, maxLen) + '\u2026'; }
      btn.textContent = narrow ? 'Sign out' : (name + ' \u00b7 Sign out');
      btn.style.background = '#fff';
      btn.style.color = '#003F3C';
    } else {
      btn.textContent = narrow ? 'Sign in' : 'Sign in \u00b7 Save your progress';
      btn.style.background = '#003F3C';
      btn.style.color = '#fff';
    }
  }

  function buildModal() {
    if (document.getElementById('gmAuthModal')) { return; }
    var m = document.createElement('div');
    m.id = 'gmAuthModal';
    m.setAttribute('style', 'position:fixed;inset:0;background:rgba(0,0,0,.42);display:none;align-items:center;justify-content:center;padding:20px;z-index:10001');
    m.innerHTML =
      '<div style="position:relative;background:#fff;border-radius:18px;padding:30px 24px 22px;max-width:360px;width:100%;text-align:left;box-shadow:0 24px 60px rgba(0,0,0,.22)">' +
        '<button type="button" id="gmAuthClose" aria-label="Close" style="position:absolute;top:8px;right:12px;background:none;border:none;font-size:22px;color:#9CA3AF;cursor:pointer;line-height:1">&times;</button>' +
        '<h3 id="gmAuthTitle" style="font-size:17px;color:#003F3C;margin:0 0 4px">Welcome back</h3>' +
        '<p id="gmAuthSub" style="font-size:12.5px;color:#6B7280;margin:0 0 16px">Sign in to save your daily check-ins across devices and unlock AI follow-ups.</p>' +
        '<label style="display:block;font-size:12.5px;color:#6B7280;margin:0 0 6px">Email</label>' +
        '<input id="gmAuthEmail" type="email" autocomplete="email" style="width:100%;padding:11px 14px;border:1px solid #E9E5D9;border-radius:10px;font-size:14px;outline:none;margin-bottom:12px;box-sizing:border-box" placeholder="you@example.com">' +
        '<label style="display:block;font-size:12.5px;color:#6B7280;margin:0 0 6px">Password</label>' +
        '<input id="gmAuthPass" type="password" autocomplete="current-password" style="width:100%;padding:11px 14px;border:1px solid #E9E5D9;border-radius:10px;font-size:14px;outline:none;margin-bottom:6px;box-sizing:border-box" placeholder="At least 6 characters">' +
        '<p id="gmAuthErr" style="min-height:16px;font-size:12px;color:#E57373;margin:4px 0 8px"></p>' +
        '<button type="button" id="gmAuthSubmit" style="width:100%;padding:13px;background:#003F3C;color:#fff;border:none;border-radius:10px;font-weight:700;font-size:14px;cursor:pointer">Sign in</button>' +
        '<p id="gmAuthSwitch" style="font-size:12.5px;color:#6B7280;text-align:center;margin:14px 0 0;cursor:pointer">New here? Create a free account</p>' +
      '</div>';
    document.body.appendChild(m);
    m.addEventListener('click', function (e) { if (e.target === m) { closeModal(); } });
    var c = document.getElementById('gmAuthClose');
    if (c) { c.addEventListener('click', closeModal); }
    var sub = document.getElementById('gmAuthSubmit');
    if (sub) { sub.addEventListener('click', submit); }
    var sw = document.getElementById('gmAuthSwitch');
    if (sw) { sw.addEventListener('click', toggleMode); }
    var pass = document.getElementById('gmAuthPass');
    if (pass) { pass.addEventListener('keydown', function (e) { if (e.key === 'Enter') { submit(); } }); }
  }

  var MODE = 'in'; // 'in' | 'up'
  function setMode(m) {
    MODE = m;
    var t = document.getElementById('gmAuthTitle');
    var sub = document.getElementById('gmAuthSubmit');
    var sw = document.getElementById('gmAuthSwitch');
    if (t) { t.textContent = MODE === 'in' ? 'Welcome back' : 'Create your free account'; }
    if (sub) { sub.textContent = MODE === 'in' ? 'Sign in' : 'Create account'; }
    if (sw) { sw.textContent = MODE === 'in' ? 'New here? Create a free account' : 'Already have an account? Sign in'; }
    setErr('');
  }
  function toggleMode() { setMode(MODE === 'in' ? 'up' : 'in'); }

  function setErr(msg) { var el = document.getElementById('gmAuthErr'); if (el) { el.textContent = msg || ''; } }
  function openModal() {
    if (!CONFIGURED) { toast('Account sync is being connected. Check back soon.'); return; }
    ensureUI();
    var m = document.getElementById('gmAuthModal');
    if (m) { m.style.display = 'flex'; }
  }
  function closeModal() { var m = document.getElementById('gmAuthModal'); if (m) { m.style.display = 'none'; } }

  function submit() {
    if (!CONFIGURED) { toast('Account sync is being connected. Check back soon.'); return; }
    var emailEl = document.getElementById('gmAuthEmail');
    var passEl = document.getElementById('gmAuthPass');
    var email = emailEl ? emailEl.value.trim().toLowerCase() : '';
    var pass = passEl ? passEl.value : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr('Please enter a valid email.'); return; }
    if (!pass || pass.length < 6) { setErr('Password must be at least 6 characters.'); return; }
    setErr('');
    var btn = document.getElementById('gmAuthSubmit');
    if (btn) { btn.disabled = true; btn.textContent = MODE === 'in' ? 'Signing in...' : 'Creating account...'; }
    var p = MODE === 'in' ? signIn(email, pass) : signUp(email, pass);
    p.then(function (result) {
      closeModal();
      setMode('in');
      if (result && result.needsConfirm) {
        toast('Account created! Check your inbox (and spam folder) to confirm your email, then sign in.');
      } else {
        toast('Signed in. Your streak is now saved to the cloud.');
      }
      if (emailEl) { emailEl.value = ''; }
      if (passEl) { passEl.value = ''; }
    }).catch(function (e) {
      var msg = e && e.message ? e.message : 'Something went wrong.';
      if (/already registered|already exists|already been registered|user_already_exists/i.test(msg)) {
        setErr('This email is already registered. Sign in instead.');
        setMode('in');
      } else if (/not confirmed|confirm your email|email not confirmed/i.test(msg)) {
        setErr('Please confirm your email first (check your inbox).');
      } else if (/rate limit|too many|over_email_send_rate_limit|exceeded/i.test(msg)) {
        setErr('Too many sign-up emails were sent in the last hour. Please try again later, or sign in if you already have an account.');
      } else {
        setErr(msg);
      }
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = MODE === 'in' ? 'Sign in' : 'Create account'; }
    });
  }

  function signUp(email, pass) {
    // 优先走服务端注册：自动确认邮箱，不发确认信、不受 Supabase 发信限额影响
    // （后台开了 "Confirm email" 时，免费版发信额度只有几封/小时，第 3 个用户就卡住）
    return fetch('/api/auth-signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: pass })
    }).then(function (r) {
      return r.json().then(function (d) { return { status: r.status, d: d }; })
        .catch(function () { return { status: r.status, d: {} }; });
    }).then(function (res) {
      if (res.status === 200 && res.d && res.d.ok) {
        return signIn(email, pass).then(function () { return { signedIn: true }; });
      }
      // 接口不存在/未配置时，回落到标准发信流程
      if (res.status === 404 || res.status === 503) {
        return gotrue('/signup', { method: 'POST', body: { email: email, password: pass } }).then(function (d) {
          if (d && d.session && d.session.access_token) {
            saveSession({ access_token: d.session.access_token, refresh_token: d.session.refresh_token, user: d.session.user || d.user, at: Date.now() });
            return { signedIn: true };
          }
          return { needsConfirm: true };
        });
      }
      var e = new Error((res.d && res.d.error) || 'Signup failed. Please try again.');
      if (res.d && res.d.code) { e.code = res.d.code; }
      throw e;
    });
  }
  function signIn(email, pass) {
    return gotrue('/token?grant_type=password', { method: 'POST', body: { email: email, password: pass } })
      .then(function (d) {
        saveSession({ access_token: d.access_token, refresh_token: d.refresh_token, user: d.user, at: Date.now() });
        return d;
      });
  }
  function signOut() {
    var s = session;
    saveSession(null);
    if (s && s.access_token) { gotrue('/logout', { method: 'POST', token: s.access_token }).catch(function () {}); }
    toast('Signed out.');
  }

  /* ---- 邮箱确认回跳：点邮件链接后自动登录，不用再登一次 ---- */
  function handleEmailConfirmation() {
    var hash = '';
    try { hash = location.hash || ''; } catch (e) { return false; }

    // 错误回跳（链接过期/已被使用）
    var errRaw = hash + '&' + (location.search || '');
    var em = /error_description=([^&]+)/.exec(errRaw);
    if (em) {
      try { toast('This confirmation link has expired or was already used. Please sign in.'); } catch (e) {}
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      return false;
    }

    if (hash.indexOf('access_token=') < 0) { return false; }

    var p = {};
    hash.replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) { p[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); }
    });
    if (!p.access_token) { return false; }

    saveSession({ access_token: p.access_token, refresh_token: p.refresh_token || '', user: null, at: Date.now() });
    // 清掉地址栏里的 token，避免刷新重复处理、也避免 token 留在历史记录
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    return true;
  }

  /* ---- 初始化 ---- */
  function init() {
    ensureUI();
    fetch('/api/config')
      .then(function (r) { return r.json(); })
      .then(function (cfg) {
        if (cfg && cfg.configured && cfg.supabaseUrl && cfg.supabaseAnonKey) {
          URL = String(cfg.supabaseUrl).trim().replace(/\/$/, '');
          ANON = String(cfg.supabaseAnonKey).trim();
          CONFIGURED = true;
          var _justConfirmed = handleEmailConfirmation();
          return validateAndRestore().then(function (s) {
            if (_justConfirmed && s) {
              try { toast('Email confirmed — you are signed in. Welcome!'); } catch (e) {}
            }
            return s;
          });
        }
        CONFIGURED = false;
        return null;
      })
      .then(function () { renderBtn(); })
      .catch(function () { CONFIGURED = false; renderBtn(); });
  }

  window.GutMindAuth = {
    isLoggedIn: isLoggedIn,
    getUser: function () { return session ? session.user : null; },
    getToken: getToken,
    signIn: signIn,
    signUp: signUp,
    signOut: signOut,
    open: openModal,
    configured: function () { return CONFIGURED; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
