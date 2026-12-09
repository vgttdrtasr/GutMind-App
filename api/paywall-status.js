/*
 * /api/paywall-status.js — 校验一次性解锁是否有效（12 小时内）
 * GET ?receipt=<paypal_order_id> → { unlocked, expiresAt, expired }
 */
'use strict';
var supabase = require('../lib/supabase.js');

module.exports = async function handler(req, res) {
  var orderId = String((req.query && req.query.receipt) || '').slice(0, 80);
  if (!orderId) { return res.status(200).json({ unlocked: false }); }
  var db = supabase.getClient();
  if (!db) { return res.status(200).json({ unlocked: false, configured: false }); }
  try {
    var { data: o } = await db.from('paywall_order').select('status,expires_at').eq('paypal_order_id', orderId).maybeSingle();
    if (!o) { return res.status(200).json({ unlocked: false }); }
    var expired = !o.expires_at || new Date(o.expires_at).getTime() <= Date.now();
    return res.status(200).json({ unlocked: o.status === 'paid' && !expired, expiresAt: o.expires_at, expired: expired });
  } catch (e) {
    return res.status(200).json({ unlocked: false });
  }
};
