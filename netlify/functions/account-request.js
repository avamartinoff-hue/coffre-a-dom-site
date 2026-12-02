/* =========================================================
   Netlify Function — « Mon Coffre » : demande de lien d'accès (magic link)
   Le client saisit son e-mail ; s'il a des commandes, on lui envoie un lien
   signé (sans mot de passe) vers son espace. Réponse toujours générique
   (on ne révèle pas si l'e-mail existe).
   Env : SUPABASE_URL, SUPABASE_SECRET_KEY, (ACCOUNT_SECRET), SITE_URL, Brevo
   ========================================================= */
const crypto = require('crypto');
const brevo = require('./_brevo.js');
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, b) => ({ statusCode: c, headers: H, body: JSON.stringify(b) });
const SECRET = () => process.env.ACCOUNT_SECRET || process.env.SUPABASE_SECRET_KEY || 'coffre-a-dom';

function makeToken(email) {
  const payload = Buffer.from(JSON.stringify({ e: email, x: Date.now() + 30 * 24 * 3600 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET()).update(payload).digest('base64url');
  return payload + '.' + sig;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false, error: 'JSON invalide.' }); }
  const email = String(body.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { ok: false, error: 'E-mail invalide.' });

  const GENERIC = { ok: true, message: 'Si des commandes sont associées à cette adresse, un lien d’accès vient d’être envoyé par e-mail.' };
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return json(200, GENERIC);

  try {
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
    const r = await fetch(`${url}/rest/v1/orders?select=id,full_name&email=eq.${encodeURIComponent(email)}&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    const rows = r.ok ? await r.json() : [];
    if (Array.isArray(rows) && rows.length) {
      const SITE = process.env.SITE_URL || 'https://coffreadom.ch';
      const link = `${SITE}/mon-compte/?t=${makeToken(email)}`;
      const name = (rows[0].full_name || '').split(' ')[0] || '';
      const html = `<div style="font-family:Arial,sans-serif;color:#222;max-width:520px;margin:auto">
        <h2 style="color:#b8860b">Votre espace Coffre à Dom</h2>
        <p>Bonjour${name ? ' ' + name : ''},</p>
        <p>Voici votre lien d'accès sécurisé à votre espace « Mon Coffre » (historique de commandes) :</p>
        <p style="margin:24px 0"><a href="${link}" style="background:#eaa300;color:#1a1a1a;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">Accéder à mon espace</a></p>
        <p style="color:#666;font-size:13px">Ce lien est personnel et valable 30 jours. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>
        <p style="color:#888;font-size:12px">Coffre à Dom · Le Bouveret</p></div>`;
      try { await brevo.sendEmail({ to: email, toName: rows[0].full_name || '', subject: 'Votre accès à « Mon Coffre » — Coffre à Dom', html, tag: 'account-magic-link' }); } catch (e) { /* non bloquant */ }
    }
    return json(200, GENERIC);
  } catch (e) {
    return json(200, GENERIC); // ne jamais divulguer d'info
  }
};
