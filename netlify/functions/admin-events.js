/* =========================================================
   Netlify Function — back office : événements / agenda (protégé)
   CRUD de la table `events` (gérée en base, lue par le site au build).
   Auth : en-tête x-admin-password === ADMIN_PASSWORD
   POST { action } :
     'list'                         → tous les événements (visibles ou non)
     'create' { event }             → crée (slug auto depuis le titre)
     'update' { slug, fields }      → modifie
     'delete' { slug }              → supprime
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
const slugify = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

const FIELDS = ['title', 'date', 'time', 'place', 'cover', 'excerpt', 'description', 'price', 'link', 'visible', 'position'];
function clean(f) {
  const out = {};
  FIELDS.forEach((k) => { if (k in f) out[k] = f[k]; });
  if ('title' in out) out.title = String(out.title || '').trim().slice(0, 200);
  if ('date' in out) out.date = /^\d{4}-\d{2}-\d{2}$/.test(out.date) ? out.date : null;
  ['time', 'place', 'cover', 'excerpt', 'description', 'price', 'link'].forEach((k) => { if (k in out) out[k] = out[k] ? String(out[k]).trim().slice(0, k === 'description' ? 4000 : 300) : null; });
  if ('visible' in out) out.visible = !!out.visible;
  if ('position' in out) out.position = parseInt(out.position, 10) || 0;
  out.updated_at = new Date().toISOString();
  return out;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  const pwd = event.headers['x-admin-password'] || event.headers['X-Admin-Password'];
  if (!process.env.ADMIN_PASSWORD || pwd !== process.env.ADMIN_PASSWORD) return json(401, { ok: false, error: 'Non autorisé.' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return json(500, { ok: false, error: 'Service indisponible.' });

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false, error: 'JSON invalide.' }); }
  const db = sb();
  const action = body.action || 'list';

  try {
    if (action === 'list') {
      let events;
      try { events = await db.get('events?select=*&order=date.desc'); }
      catch (e) { return json(200, { ok: false, error: 'Table events absente. As-tu joué supabase/events.sql ?' }); }
      return json(200, { ok: true, events });
    }

    if (action === 'create') {
      const e = body.event || {};
      if (!e.title) return json(400, { ok: false, error: 'Titre requis.' });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) return json(400, { ok: false, error: 'Date requise (AAAA-MM-JJ).' });
      let slug = slugify(e.slug || e.title);
      if (!slug) slug = 'evenement';
      const ex = await db.get(`events?select=slug&slug=eq.${encodeURIComponent(slug)}`);
      if (ex.length) slug = slug + '-' + Math.floor(Math.random() * 9000 + 1000);
      const row = clean(e); row.slug = slug;
      if (!('visible' in row)) row.visible = true;
      if (!row.cover) row.cover = '📅';
      const [created] = await db.post('events', row);
      return json(200, { ok: true, event: created });
    }

    if (action === 'registrations') {
      // Inscrits (RSVP). Optionnel : ?slug pour un seul événement.
      let regs;
      try {
        const flt = body.slug ? `&event_slug=eq.${encodeURIComponent(body.slug)}` : '';
        regs = await db.get(`event_registrations?select=*&order=created_at.desc${flt}`);
      } catch (e) { return json(200, { ok: false, error: 'Table event_registrations absente. As-tu joué supabase/account-events.sql ?' }); }
      // Coordonnées depuis profiles
      const ids = [...new Set(regs.map((r) => r.user_id).filter(Boolean))];
      let profById = {};
      if (ids.length) {
        try {
          const list = ids.map((i) => `"${i}"`).join(',');
          const profs = await db.get(`profiles?select=id,email,full_name,phone&id=in.(${list})`);
          profs.forEach((p) => { profById[p.id] = p; });
        } catch (e) { /* profiles facultatif */ }
      }
      const rows = regs.map((r) => { const p = profById[r.user_id] || {}; return { ...r, email: p.email || null, full_name: p.full_name || null, phone: p.phone || null }; });
      const counts = {};
      regs.forEach((r) => { counts[r.event_slug] = (counts[r.event_slug] || 0) + (r.seats || 1); });
      return json(200, { ok: true, registrations: rows, counts });
    }

    if (action === 'update') {
      if (!body.slug) return json(400, { ok: false, error: 'slug requis.' });
      await db.patch(`events?slug=eq.${encodeURIComponent(body.slug)}`, clean(body.fields || {}));
      return json(200, { ok: true });
    }

    if (action === 'delete') {
      if (!body.slug) return json(400, { ok: false, error: 'slug requis.' });
      await db.del(`events?slug=eq.${encodeURIComponent(body.slug)}`);
      return json(200, { ok: true });
    }

    return json(400, { ok: false, error: 'Action inconnue.' });
  } catch (e) {
    return json(500, { ok: false, error: String((e && e.message) || e) });
  }
};
