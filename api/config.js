/*
 * /api/config.js — 下发前端公开配置（Supabase URL + anon key）
 * 注意：anon key 是公开的（publishable），可安全下发；secret/service role key 绝不下发。
 */
'use strict';
var supabase = require('../lib/supabase.js');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  var cfg = supabase.publicConfig();
  var configured = !!(cfg.url && cfg.anonKey);
  return res.status(200).json({
    configured: configured,
    supabaseUrl: cfg.url,
    supabaseAnonKey: cfg.anonKey
  });
};
