/* =========================================================
   Netlify Function — back office : statistiques clients (protégé)
   Agrégats anonymes sur les comptes « Mon Coffre » :
   nb de comptes, activation, valeur & plus-value des collections,
   nb de cartes, inscrits newsletter (best-effort Brevo).
   Auth : en-tête x-admin-password === ADMIN_PASSWORD
   Env : SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_PASSWORD
        (+ BREVO_API_KEY, BREVO_LIST_ID pour la newsletter — facultatif)
   ========================================================= */
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, x-admin-password', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, b) => ({ statusCode: c, headers: H, body: JSON.stringify(b) });
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  const pwd = event.headers['x-admin-password'] || event.headers['X-Admin-Password'];
  if (!process.env.ADMIN_PASSWORD || pwd !== process.env.ADMIN_PASSWORD) return json(401, { ok: false, error: 'Non autorisé.' });
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return json(500, { ok: false, error: 'Service indisponible.' });

  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const get = async (p) => { const r = await fetch(`${url}/rest/v1/${p}`, { headers }); if (!r.ok) throw new Error(`GET ${p} ${r.status}`); return r.json(); };

  try {
    // Comptes
    let profiles = [];
    try { profiles = await get('profiles?select=id,created_at&limit=100000'); } catch (e) { profiles = []; }
    const totalAccounts = profiles.length;
    const now = new Date();
    const firstOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const newThisMonth = profiles.filter((p) => (p.created_at || '') >= firstOfMonth).length;

    // Collections (agrégées par client)
    let items = [];
    try { items = await get('collection_items?select=user_id,qty,market_chf,buy_price_chf&limit=100000'); } catch (e) { items = []; }
    const byUser = {};
    let totalCards = 0, totalValue = 0, totalBuy = 0;
    items.forEach((it) => {
      const q = Math.max(1, num(it.qty) || 1);
      const uid = it.user_id || '—';
      byUser[uid] = true;
      totalCards += q;
      if (it.market_chf != null) totalValue += num(it.market_chf) * q;
      if (it.buy_price_chf != null) totalBuy += num(it.buy_price_chf) * q;
    });
    const activeAccounts = Object.keys(byUser).length;
    const avgValue = activeAccounts ? totalValue / activeAccounts : 0;
    const avgCards = activeAccounts ? totalCards / activeAccounts : 0;
    const gain = totalValue - totalBuy;
    const activationRate = totalAccounts ? Math.round((activeAccounts / totalAccounts) * 100) : 0;

    // Inscrits newsletter (best-effort, Brevo)
    let newsletter = null;
    try {
      const bk = process.env.BREVO_API_KEY, lid = process.env.BREVO_LIST_ID;
      if (bk && lid) {
        const r = await fetch(`https://api.brevo.com/v3/contacts/lists/${lid}`, { headers: { 'api-key': bk, accept: 'application/json' } });
        if (r.ok) { const d = await r.json(); newsletter = num(d.uniqueSubscribers != null ? d.uniqueSubscribers : d.totalSubscribers); }
      }
    } catch (e) { newsletter = null; }

    return json(200, {
      ok: true,
      totalAccounts, newThisMonth, activeAccounts, activationRate,
      totalCards, avgCards: Math.round(avgCards * 10) / 10,
      totalValue: Math.round(totalValue * 100) / 100,
      avgValue: Math.round(avgValue * 100) / 100,
      gain: Math.round(gain * 100) / 100,
      newsletter,
    });
  } catch (e) {
    return json(500, { ok: false, error: String((e && e.message) || e) });
  }
};
