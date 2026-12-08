/*
 * /api/referral.js - referral (share link)
 * POST { action }:
 *   action=create  -> generate an invite code (login required)
 *   action=redeem  -> record that an invitee signed up (login required)
 *   action=me      -> return my invite code + invited count (login required)
 * Rules: the share link still works and is tracked, but no free days are awarded.
 *        Free access has been removed entirely - paid plans are the only unlock.
 */
'use strict';
var supabase = require('../lib/supabase.js');
var crypto = require('crypto');

var MAX_INVITES = 10;

function code() { return crypto.randomBytes(6).toString('hex'); }

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { return res.status(405).json({ error: 'Method not allowed' }); }

  var db = supabase.getClient();
  if (!db) {
    return res.status(200).json({ configured: false, demo: true });
  }

  var token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) { return res.status(401).json({ error: 'Not authenticated' }); }

  var body = req.body || {};
  var action = body.action || 'create';

  try {
    var { data: userData, error: userErr } = await db.auth.getUser(token);
    if (userErr || !userData || !userData.user) { return res.status(401).json({ error: 'Invalid token' }); }
    var userId = userData.user.id;

    if (action === 'create') {
      var { data: existingRef } = await db.from('referral')
        .select('code')
        .eq('inviter_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existingRef && existingRef.code) {
        return res.status(200).json({ configured: true, code: existingRef.code, link: 'https://www.getgutmind.com/?ref=' + existingRef.code, reused: true });
      }

      var { count, error: cErr } = await db.from('referral')
        .select('*', { count: 'exact', head: true }).eq('inviter_id', userId);
      if (cErr) { throw cErr; }
      if (count >= MAX_INVITES) {
        return res.status(400).json({ error: 'Invite limit reached' });
      }

      var c = code();
      var { error } = await db.from('referral').insert({
        inviter_id: userId, invitee_email: '', code: c, status: 'pending'
      });
      if (error) { throw error; }

      return res.status(200).json({ configured: true, code: c, link: 'https://www.getgutmind.com/?ref=' + c, reused: false });
    }

    if (action === 'me') {
      var { data: myPending } = await db.from('referral')
        .select('code').eq('inviter_id', userId).eq('status', 'pending')
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      var { count: rewardedCount } = await db.from('referral')
        .select('*', { count: 'exact', head: true })
        .eq('inviter_id', userId).eq('status', 'rewarded');
      var n = rewardedCount || 0;
      return res.status(200).json({
        configured: true,
        code: myPending ? myPending.code : '',
        link: myPending ? 'https://www.getgutmind.com/?ref=' + myPending.code : '',
        invitedCount: n
      });
    }

    if (action === 'redeem') {
      var refCode = String(body.code || '');
      if (!refCode) { return res.status(400).json({ error: 'Missing code' }); }

      var { data: ref } = await db.from('referral').select('*').eq('code', refCode).maybeSingle();
      if (!ref) { return res.status(404).json({ error: 'Invalid code' }); }
      var inviterId = ref.inviter_id;
      if (inviterId === userId) { return res.status(400).json({ error: 'Cannot invite yourself' }); }

      var { count: alreadyRewarded } = await db.from('referral')
        .select('*', { count: 'exact', head: true })
        .eq('invitee_id', userId).eq('status', 'rewarded');
      if (alreadyRewarded > 0) {
        return res.status(200).json({ configured: true, already: true });
      }

      var { error: insErr } = await db.from('referral').insert({
        inviter_id: inviterId, invitee_id: userId, invitee_email: '', code: code(), status: 'rewarded'
      });
      if (insErr) { throw insErr; }

      return res.status(200).json({ configured: true, already: false, inviterRewarded: false });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    console.error('[referral]', err && err.message);
    return res.status(500).json({ error: 'Referral failed' });
  }
};
