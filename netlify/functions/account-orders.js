/* =========================================================
   Netlify Function — « Mon Coffre » : historique de commandes
   Authentifie l'utilisateur via son jeton de session Supabase (Supabase Auth),
   puis renvoie les commandes liées à son e-mail (vérifié). Lecture seule.
   Env : SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_PUBLISHABLE_KEY
   ========================================================= */
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, b) => ({ statusCode: c, headers: H, body: JSON.stringify(b) });

// Valide le jeton d'accès Supabase et renvoie l'utilisateur (e-mail vérifié).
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
  if (!token) { try { token = (JSON.parse(event.body || '{}').access_token || '').trim(); } catch (e) {} }

  const user = await getUser(token);
  if (!user) return json(401, { ok: false, error: 'Session invalide. Reconnectez-vous.' });
  // Supabase ne renvoie email_confirmed_at que si l'e-mail a été vérifié.
  if (!user.email_confirmed_at && !user.confirmed_at) return json(403, { ok: false, error: 'E-mail non vérifié.' });

  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return json(500, { ok: false, error: 'Service indisponible.' });
  try {
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
    const email = String(user.email).toLowerCase();
    const sel = 'order_number,created_at,payment_status,shipping_mode,total,tracking_number,order_items(name,qty,line_total)';
    const r = await fetch(`${url}/rest/v1/orders?select=${sel}&email=eq.${encodeURIComponent(email)}&order=created_at.desc&limit=100`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!r.ok) throw new Error('orders ' + r.status);
    const orders = await r.json();
    const out = (Array.isArray(orders) ? orders : []).map((o) => ({
      number: o.order_number, date: o.created_at, status: o.payment_status, mode: o.shipping_mode,
      total: Number(o.total) || 0, tracking: o.tracking_number || null,
      items: (o.order_items || []).map((it) => ({ name: it.name, qty: it.qty, total: Number(it.line_total) || 0 })),
    }));
    return json(200, { ok: true, email, orders: out });
  } catch (e) {
    return json(502, { ok: false, error: 'Impossible de charger vos commandes. Réessayez.' });
  }
};
