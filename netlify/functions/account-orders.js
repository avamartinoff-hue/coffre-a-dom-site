/* =========================================================
   Netlify Function — « Mon Coffre » : historique de commandes
   Valide le token signé (magic link) et renvoie les commandes de l'e-mail.
   Lecture seule, aucune action possible.
   Env : SUPABASE_URL, SUPABASE_SECRET_KEY, (ACCOUNT_SECRET)
   ========================================================= */
const crypto = require('crypto');
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, b) => ({ statusCode: c, headers: H, body: JSON.stringify(b) });
const SECRET = () => process.env.ACCOUNT_SECRET || process.env.SUPABASE_SECRET_KEY || 'coffre-a-dom';

function verifyToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SECRET()).update(payload).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let data;
  try { data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch (e) { return null; }
  if (!data || !data.e || !data.x || Date.now() > Number(data.x)) return null;
  return String(data.e).toLowerCase();
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false, error: 'JSON invalide.' }); }
  const email = verifyToken(body.token);
  if (!email) return json(401, { ok: false, error: 'Lien invalide ou expiré. Redemandez un lien d’accès.' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return json(500, { ok: false, error: 'Service indisponible.' });

  try {
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
    const sel = 'order_number,created_at,payment_status,shipping_mode,total,tracking_number,order_items(name,qty,line_total)';
    const r = await fetch(`${url}/rest/v1/orders?select=${sel}&email=eq.${encodeURIComponent(email)}&order=created_at.desc&limit=50`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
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
