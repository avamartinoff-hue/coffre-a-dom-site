/* =========================================================
   « Mon Coffre » — helpers serveur PARTAGÉS (auth + REST + taux).
   • getUser(token) : valide le jeton de session Supabase (e-mail vérifié).
   • db() : accès REST Supabase avec la clé secrète (service_role, bypass RLS).
   • getRate(db) : taux EUR→CHF de revente (buyback_config), défaut 0.93.
   Env : SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_PUBLISHABLE_KEY.
   ========================================================= */
async function getUser(accessToken) {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !anon || !accessToken) return null;
  try {
    const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: `Bearer ${accessToken}` } });
    if (!r.ok) return null;
    const u = await r.json();
    if (!u || !u.id || !u.email) return null;
    if (!u.email_confirmed_at && !u.confirmed_at) return null; // e-mail non vérifié
    return u;
  } catch (e) { return null; }
}

// Extrait le jeton Bearer (en-tête Authorization, sinon body.access_token).
function tokenFrom(event, body) {
  const auth = event.headers['authorization'] || event.headers['Authorization'] || '';
  let t = auth.replace(/^Bearer\s+/i, '').trim();
  if (!t && body && body.access_token) t = String(body.access_token).trim();
  return t;
}

function db() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  return {
    url, ok: !!(url && key),
    async get(p) { const r = await fetch(`${url}/rest/v1/${p}`, { headers }); if (!r.ok) throw new Error(`GET ${p} ${r.status}`); return r.json(); },
    async post(p, b, prefer = 'return=representation') { const r = await fetch(`${url}/rest/v1/${p}`, { method: 'POST', headers: { ...headers, Prefer: prefer }, body: JSON.stringify(b) }); if (!r.ok) throw new Error(`POST ${p} ${r.status} ${await r.text()}`); return prefer.includes('representation') ? r.json() : null; },
    async patch(p, b) { const r = await fetch(`${url}/rest/v1/${p}`, { method: 'PATCH', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(b) }); if (!r.ok) throw new Error(`PATCH ${p} ${r.status}`); },
    async del(p) { const r = await fetch(`${url}/rest/v1/${p}`, { method: 'DELETE', headers }); if (!r.ok) throw new Error(`DELETE ${p} ${r.status}`); },
  };
}

// Taux EUR→CHF appliqué à la REVENTE (valeur de marché), depuis buyback_config.
async function getRate(dbi) {
  try {
    const rows = await dbi.get('buyback_config?id=eq.1&select=data');
    const d = (rows && rows[0] && rows[0].data) || {};
    const rate = Number(d.eur_chf_sell != null ? d.eur_chf_sell : d.eur_chf);
    return (rate && rate > 0) ? rate : 0.93;
  } catch (e) { return 0.93; }
}

module.exports = { getUser, tokenFrom, db, getRate };
