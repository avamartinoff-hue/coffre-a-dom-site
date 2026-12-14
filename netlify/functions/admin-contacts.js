/* =========================================================
   Netlify Function — back office : annuaire clients agrégé (protégé)
   Pour l'autocomplétion de la saisie de commande : reconnaît un client même
   s'il n'a jamais commandé, en croisant plusieurs sources.
   Sources (toutes facultatives, ignorées si la table manque) :
     • orders           → clients ayant déjà commandé (nom, e-mail, tél)
     • profiles         → comptes « Mon Coffre » (nom, e-mail, tél), cf. accounts.sql
     • abandoned_carts  → paniers laissés (e-mail seul), cf. emails.sql
   Auth : en-tête x-admin-password === ADMIN_PASSWORD
   Retour : { ok, contacts: [{ name, email, phone }] } dédupliqué par e-mail.
   Env : SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_PASSWORD
   ========================================================= */
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, x-admin-password', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, b) => ({ statusCode: c, headers: H, body: JSON.stringify(b) });

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  const pwd = event.headers['x-admin-password'] || event.headers['X-Admin-Password'];
  if (!process.env.ADMIN_PASSWORD || pwd !== process.env.ADMIN_PASSWORD) return json(401, { ok: false, error: 'Non autorisé.' });
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return json(500, { ok: false, error: 'Service indisponible.' });

  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  // GET tolérant : renvoie [] si la table n'existe pas / erreur (source facultative).
  async function get(p) {
    try { const r = await fetch(`${url}/rest/v1/${p}`, { headers }); if (!r.ok) return []; const d = await r.json(); return Array.isArray(d) ? d : []; }
    catch (e) { return []; }
  }

  try {
    const [orders, profiles, carts] = await Promise.all([
      get('orders?select=full_name,email,phone&order=created_at.desc&limit=8000'),
      get('profiles?select=full_name,email,phone&limit=8000'),
      get('abandoned_carts?select=email&recovered_at=is.null&limit=4000'),
    ]);

    // Dédup par e-mail ; l'ordre d'ajout (commandes → comptes → paniers) fait que
    // les sources les plus riches (nom + tél) priment, les autres comblent les trous.
    const map = new Map();
    const add = (name, email, phone) => {
      email = String(email || '').trim();
      if (!email || email.indexOf('@') === -1) return;
      const k = email.toLowerCase();
      const cur = map.get(k);
      if (!cur) { map.set(k, { name: String(name || '').trim(), email, phone: String(phone || '').trim() }); return; }
      if (!cur.name && name) cur.name = String(name).trim();
      if (!cur.phone && phone) cur.phone = String(phone).trim();
    };
    orders.forEach((o) => add(o.full_name, o.email, o.phone));
    profiles.forEach((p) => add(p.full_name, p.email, p.phone));
    carts.forEach((c) => add('', c.email, ''));

    const contacts = Array.from(map.values())
      .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email, 'fr'))
      .slice(0, 6000);
    return json(200, { ok: true, contacts });
  } catch (e) {
    return json(500, { ok: false, error: String((e && e.message) || e) });
  }
};
