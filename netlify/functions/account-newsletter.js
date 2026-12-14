/* =========================================================
   Netlify Function — « Mon Coffre » : newsletter (statut + inscription)
   Authentifie l'utilisateur via son jeton de session Supabase, puis gère
   son inscription à la newsletter Brevo (sur SON e-mail vérifié uniquement).
   POST { action: 'status' | 'subscribe' | 'unsubscribe', lang? }
   Env : SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, BREVO_API_KEY, BREVO_LIST_ID
   ========================================================= */
const brevo = require('./_brevo.js');
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, b) => ({ statusCode: c, headers: H, body: JSON.stringify(b) });

async function getUser(accessToken) {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !anon || !accessToken) return null;
  try {
    const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: `Bearer ${accessToken}` } });
    if (!r.ok) return null;
    const u = await r.json();
    return (u && u.id && u.email) ? u : null;
  } catch (e) { return null; }
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  const auth = event.headers['authorization'] || event.headers['Authorization'] || '';
  let token = auth.replace(/^Bearer\s+/i, '').trim();
  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) {}
  if (!token && body.access_token) token = String(body.access_token).trim();

  const user = await getUser(token);
  if (!user) return json(401, { ok: false, error: 'Session invalide. Reconnectez-vous.' });
  if (!user.email_confirmed_at && !user.confirmed_at) return json(403, { ok: false, error: 'E-mail non vérifié.' });
  if (!brevo.hasKey()) return json(200, { ok: true, unavailable: true, subscribed: false });

  const email = String(user.email).toLowerCase();
  const action = body.action || 'status';
  const lang = ['fr', 'en', 'it', 'de'].indexOf(body.lang) !== -1 ? body.lang : 'fr';

  try {
    if (action === 'subscribe') {
      const r = await brevo.addContact({ email, attributes: { LANG: lang.toUpperCase(), SOURCE: 'mon-coffre' } });
      if (!r.ok) return json(502, { ok: false, error: 'Inscription impossible. Réessayez.' });
      return json(200, { ok: true, subscribed: true });
    }
    if (action === 'unsubscribe') {
      const r = await brevo.removeFromNewsletter(email);
      if (!r.ok) return json(502, { ok: false, error: 'Désinscription impossible. Réessayez.' });
      return json(200, { ok: true, subscribed: false });
    }
    // status
    const st = await brevo.getContactStatus(email);
    return json(200, { ok: true, subscribed: !!st.subscribed });
  } catch (e) {
    return json(502, { ok: false, error: 'Service indisponible. Réessayez.' });
  }
};
