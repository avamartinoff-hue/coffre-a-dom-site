/* =========================================================
   Netlify Function — back office : module comptabilité (protégé)
   Aide-mémoire pour la fiduciaire. Taux de la dette fiscale nette (TDFN).
   Les rachats de cartes (buyback_offers acceptés/payés) comptent comme achats.

   Auth : en-tête x-admin-password === ADMIN_PASSWORD
   POST { action } :
     'summary'      { year, semester }  → CA, TVA, achats, charges, résultat, listes
     'expenses'     { year, semester }  → liste des dépenses de la période
     'expense-add'  { date, kind, category, label, supplier, amount }
     'expense-del'  { id }
     'params'                           → { tdfn_rate, company, ide }
     'save-params'  { tdfn_rate, company, ide }
   Env : SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_PASSWORD
   ========================================================= */
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, x-admin-password', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, b) => ({ statusCode: c, headers: H, body: JSON.stringify(b) });

function sb() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  return {
    async get(p) { const r = await fetch(`${url}/rest/v1/${p}`, { headers }); if (!r.ok) throw new Error(`GET ${p} ${r.status}`); return r.json(); },
    async post(p, b, prefer = 'return=representation') { const r = await fetch(`${url}/rest/v1/${p}`, { method: 'POST', headers: { ...headers, Prefer: prefer }, body: JSON.stringify(b) }); if (!r.ok) throw new Error(`POST ${p} ${r.status} ${await r.text()}`); return prefer.includes('representation') ? r.json() : null; },
    async patch(p, b) { const r = await fetch(`${url}/rest/v1/${p}`, { method: 'PATCH', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(b) }); if (!r.ok) throw new Error(`PATCH ${p} ${r.status}`); },
    async del(p) { const r = await fetch(`${url}/rest/v1/${p}`, { method: 'DELETE', headers }); if (!r.ok) throw new Error(`DELETE ${p} ${r.status}`); },
  };
}
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const DEF = { tdfn_rate: 0.021, company: 'Coffre à Dom Sàrl', ide: 'CHE-142.573.696' };

// Fenêtre de dates [from, to) pour une période (semester : 1, 2, ou 0 = année entière).
function periodRange(year, semester) {
  const y = parseInt(year, 10) || new Date().getUTCFullYear();
  const s = [0, 1, 2].includes(Number(semester)) ? Number(semester) : 0;
  let from, to, label;
  if (s === 1) { from = `${y}-01-01`; to = `${y}-07-01`; label = `1ᵉʳ semestre ${y}`; }
  else if (s === 2) { from = `${y}-07-01`; to = `${y + 1}-01-01`; label = `2ᵉ semestre ${y}`; }
  else { from = `${y}-01-01`; to = `${y + 1}-01-01`; label = `Année ${y}`; }
  return { year: y, semester: s, from, to, label };
}
const inRange = (iso, from, to) => { const d = (iso || '').slice(0, 10); return d && d >= from && d < to; };

async function loadParams(db) {
  try { const rows = await db.get('accounting_config?id=eq.1&select=tdfn_rate,company,ide'); const d = rows[0] || {}; return { tdfn_rate: Number(d.tdfn_rate) || DEF.tdfn_rate, company: d.company || DEF.company, ide: d.ide || DEF.ide }; }
  catch (e) { return { ...DEF }; }
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  const pwd = event.headers['x-admin-password'] || event.headers['X-Admin-Password'];
  if (!process.env.ADMIN_PASSWORD || pwd !== process.env.ADMIN_PASSWORD) return json(401, { ok: false, error: 'Non autorisé.' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return json(500, { ok: false, error: 'Service indisponible.' });

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false, error: 'JSON invalide.' }); }
  const db = sb();
  const action = body.action || 'summary';

  try {
    if (action === 'params') return json(200, { ok: true, params: await loadParams(db) });

    if (action === 'save-params') {
      const cur = await loadParams(db);
      const next = {
        tdfn_rate: (body.tdfn_rate != null && !isNaN(Number(body.tdfn_rate))) ? Math.max(0, Number(body.tdfn_rate)) : cur.tdfn_rate,
        company: (body.company || cur.company).toString().slice(0, 160),
        ide: (body.ide || cur.ide).toString().slice(0, 40),
      };
      await db.post('accounting_config', { id: 1, ...next, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal');
      return json(200, { ok: true, params: next });
    }

    if (action === 'expense-add') {
      const amount = r2(body.amount);
      const label = String(body.label || '').trim().slice(0, 200);
      if (!label) return json(400, { ok: false, error: 'Libellé requis.' });
      if (!(amount > 0)) return json(400, { ok: false, error: 'Montant invalide.' });
      const kind = body.kind === 'achat' ? 'achat' : 'charge';
      const date = /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : new Date().toISOString().slice(0, 10);
      const [row] = await db.post('expenses', {
        date, kind, label, amount_chf: amount,
        category: (body.category || '').toString().trim().slice(0, 80) || null,
        supplier: (body.supplier || '').toString().trim().slice(0, 120) || null,
        note: (body.note || '').toString().trim().slice(0, 500) || null,
      });
      return json(200, { ok: true, expense: row });
    }

    if (action === 'expense-del') {
      if (!body.id) return json(400, { ok: false, error: 'id manquant.' });
      await db.del(`expenses?id=eq.${encodeURIComponent(body.id)}`);
      return json(200, { ok: true });
    }

    const P = periodRange(body.year, body.semester);

    if (action === 'expenses') {
      const rows = await db.get(`expenses?select=*&date=gte.${P.from}&date=lt.${P.to}&order=date.desc`);
      return json(200, { ok: true, period: P, expenses: rows });
    }

    // ---- summary ----
    const params = await loadParams(db);

    // CA TTC = commandes payées de la période (date = paiement, sinon création)
    let orders = [];
    try { orders = await db.get('orders?select=total,payment_status,paid_at,created_at&payment_status=eq.paid&order=created_at.desc&limit=10000'); } catch (e) { orders = []; }
    let caTtc = 0, nbOrders = 0;
    orders.forEach((o) => { const d = o.paid_at || o.created_at; if (inRange(d, P.from, P.to)) { caTtc += Number(o.total) || 0; nbOrders++; } });
    caTtc = r2(caTtc);
    const tvaDue = r2(caTtc * (Number(params.tdfn_rate) || 0));

    // Rachats (achats de marchandise) : offres acceptées/payées de la période
    let bbItems = [], bbTotal = 0;
    try {
      const offers = await db.get('buyback_offers?select=offer_number,created_at,client_name,status,valeur_rachat_chf&order=created_at.desc&limit=10000');
      offers.forEach((o) => {
        if (['accepted', 'paid'].includes(o.status) && inRange(o.created_at, P.from, P.to)) {
          bbTotal += Number(o.valeur_rachat_chf) || 0;
          bbItems.push({ date: (o.created_at || '').slice(0, 10), number: o.offer_number, client: o.client_name || '', amount: r2(o.valeur_rachat_chf) });
        }
      });
    } catch (e) { /* table absente */ }
    bbTotal = r2(bbTotal);

    // Dépenses manuelles de la période
    let expItems = [], expAchats = 0, expCharges = 0;
    try {
      expItems = await db.get(`expenses?select=*&date=gte.${P.from}&date=lt.${P.to}&order=date.desc`);
      expItems.forEach((e) => { const a = Number(e.amount_chf) || 0; if (e.kind === 'achat') expAchats += a; else expCharges += a; });
    } catch (e) { /* table absente */ }
    expAchats = r2(expAchats); expCharges = r2(expCharges);

    const totalAchats = r2(bbTotal + expAchats);
    const totalCharges = expCharges;
    const resultat = r2(caTtc - totalAchats - totalCharges - tvaDue);

    return json(200, {
      ok: true, period: P, company: params.company, ide: params.ide, rate: params.tdfn_rate,
      ca: { ttc: caTtc, orders: nbOrders },
      tva_due: tvaDue,
      buyback: { total: bbTotal, count: bbItems.length, items: bbItems },
      expenses: { achats: expAchats, charges: expCharges, items: expItems },
      totals: { achats: totalAchats, charges: totalCharges, resultat },
    });
  } catch (e) {
    return json(500, { ok: false, error: String((e && e.message) || e) });
  }
};
