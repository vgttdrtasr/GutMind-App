C:\Users\Administrator\Desktop\GutMind\gutmindapp\lib\supabase.js:
/*
 * lib/supabase.js — 共享 Supabase 客户端（服务端）
 * 依赖：@supabase/supabase-js
 * 环境变量（新版 key 格式）：NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY(=sb_secret)
 */
'use strict';

var SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
var ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function available() {
  return !!(process.env.NEXT_PUBLIC_SUPABASE_URL && SERVICE_KEY);
}

var _client = null;
function getClient() {
  if (!available()) { return null; }
  if (_client) { return _client; }
  var createClient = require('@supabase/supabase-js').createClient;
  _client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  return _client;
}

function publicConfig() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    anonKey: ANON_KEY || '',
    configured: available()
  };
}

module.exports = { getClient, available, publicConfig };

