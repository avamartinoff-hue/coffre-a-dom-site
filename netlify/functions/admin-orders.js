/* =========================================================
   Netlify Function — back office commandes (protégé)
   Auth : en-tête x-admin-password === ADMIN_PASSWORD
   GET  : liste des commandes (+ lignes)
   POST : { action:'set-status', orderId, status }  (paid|pending|failed|cancelled)
          → sur "paid" : paid_at + décrément du stock suivi.
   Env : SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_PASSWORD
   ========================================================= */
const notify = require('./_notify.js');
const E = require('./_emails.js');
const brevo = require('./_brevo.js');
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, x-admin-password', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (code, body) => ({ statusCode: code, headers: H, body: JSON.stringify(body) });

function sb() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  return {
    async get(p) { const r = await fetch(`${url}/rest/v1/${p}`, { headers }); if (!r.ok) throw new Error(`GET ${p} ${r.status}`); return r.json(); },
    async post(p, body, prefer = 'return=representation') { const r = await fetch(`${url}/rest/v1/${p}`, { method: 'POST', headers: { ...headers, Prefer: prefer }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(`POST ${p} ${r.status} ${await r.text()}`); return prefer.includes('representation') ? r.json() : null; },
    async patch(p, body) { const r = await fetch(`${url}/rest/v1/${p}`, { method: 'PATCH', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(`PATCH ${p} ${r.status}`); },
    async del(p) { const r = await fetch(`${url}/rest/v1/${p}`, { method: 'DELETE', headers }); if (!r.ok) throw new Error(`DELETE ${p} ${r.status}`); },
    async rpc(fn, args) { const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args) }); if (!r.ok) throw new Error(`RPC ${fn} ${r.status} ${await r.text()}`); return r.json(); },
  };
}

// Rend au stock les unités réservées d'une commande (annulation / échec), une seule fois.
async function releaseStock(db, order) {
  if (!order.stock_reserved) return;
  const items = await db.get(`order_items?select=product_slug,qty&order_id=eq.${order.id}`);
  for (const it of items) {
    if (!it.product_slug) continue;
    try { await db.rpc('release_stock', { p_slug: it.product_slug, p_qty: it.qty }); } catch (e) { /* ignore */ }
  }
  await db.patch(`orders?id=eq.${order.id}`, { stock_reserved: false }).catch(() => {});
}

function orderNumber() {
  const t = Date.now().toString(36).toUpperCase().slice(-6);
  const r = Math.floor(Math.random() * 46656).toString(36).toUpperCase().padStart(3, '0');
  return `CAD-${t}${r}`;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  const pwd = event.headers['x-admin-password'] || event.headers['X-Admin-Password'];
  if (!process.env.ADMIN_PASSWORD || pwd !== process.env.ADMIN_PASSWORD) return json(401, { ok: false, error: 'Non autorisé.' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return json(500, { ok: false, error: 'Service indisponible.' });

  const db = sb();
  try {
    if (event.httpMethod === 'GET') {
      const cols = 'id,order_number,email,phone,full_name,shipping_mode,shipping_address,payment_method,payment_status,subtotal,shipping_fee,total,note,created_at,paid_at,discount,promo_code,lang,confirmation_sent_at,fulfilled_at,tracking_number,label_generated_at';
      const qs = event.queryStringParameters || {};
      const limit = Math.min(10000, Math.max(1, parseInt(qs.limit, 10) || 400));
      let flt = '';
      if (qs.from) flt += '&created_at=gte.' + encodeURIComponent(qs.from);
      if (qs.to) flt += '&created_at=lte.' + encodeURIComponent(qs.to);
      const orders = await db.get('orders?select=' + cols + ',order_items(name,qty,unit_price,line_total)&order=created_at.desc' + flt + '&limit=' + limit);
      return json(200, { ok: true, orders });
    }
    if (event.httpMethod === 'POST') {
      const { action, orderId, status } = JSON.parse(event.body || '{}');
      if (action === 'set-status') {
        const allowed = ['paid', 'pending', 'failed', 'cancelled'];
        if (!orderId || !allowed.includes(status)) return json(400, { ok: false, error: 'Paramètres invalides.' });
        const [order] = await db.get(`orders?select=*&id=eq.${encodeURIComponent(orderId)}`);
        if (!order) return json(404, { ok: false, error: 'Commande introuvable.' });
        const patch = { payment_status: status, paid_at: status === 'paid' ? new Date().toISOString() : null };
        await db.patch(`orders?id=eq.${orderId}`, patch);

        if (status === 'paid') {
          // Le stock est réservé dès la création de la commande → pas de décrément ici.
          const items = await db.get(`order_items?select=product_slug,qty,name,line_total&order_id=eq.${orderId}`);
          // confirmation + notif + Brevo (validation manuelle depuis le back office), une seule fois
          if (!order.confirmation_sent_at) {
            await notify.afterPaid({ ...order, payment_status: 'paid' }, items);
            await db.patch(`orders?id=eq.${orderId}`, { confirmation_sent_at: new Date().toISOString() }).catch(() => {});
          }
        } else if (status === 'cancelled' || status === 'failed') {
          // Annulation → on rend le stock réservé au catalogue.
          await releaseStock(db, order);
          await notify.afterCancelled(order);
        }
        return json(200, { ok: true });
      }
      if (action === 'get-items') {
        if (!orderId) return json(400, { ok: false, error: 'orderId requis.' });
        const items = await db.get(`order_items?select=product_slug,name,unit_price,qty,line_total&order_id=eq.${encodeURIComponent(orderId)}`);
        return json(200, { ok: true, items });
      }
      if (action === 'update-order') {
        const f = JSON.parse(event.body || '{}').fields || {};
        if (!orderId) return json(400, { ok: false, error: 'orderId requis.' });
        const patch = {};
        if (typeof f.full_name === 'string' && f.full_name.trim()) patch.full_name = f.full_name.trim();
        if (typeof f.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) patch.email = f.email.trim().toLowerCase();
        if ('phone' in f) patch.phone = f.phone ? String(f.phone).trim() : null;
        if (f.shipping_mode === 'poste' || f.shipping_mode === 'retrait') patch.shipping_mode = f.shipping_mode;
        if ('shipping_address' in f) {
          const a = f.shipping_address;
          patch.shipping_address = (a && (a.rue || a.localite)) ? { rue: String(a.rue || '').trim(), numero: String(a.numero || '').trim(), npa: String(a.npa || '').trim(), localite: String(a.localite || '').trim(), pays: 'CH' } : null;
        }
        if ('note' in f) patch.note = f.note ? String(f.note).trim() : null;

        // --- Édition des articles (recalcule sous-total/total + réconcilie le stock réservé) ---
        if (Array.isArray(f.items)) {
          const [ord] = await db.get(`orders?select=id,shipping_fee,discount,stock_reserved&id=eq.${encodeURIComponent(orderId)}`);
          if (!ord) return json(404, { ok: false, error: 'Commande introuvable.' });
          const newLines = []; let subtotal = 0;
          for (const it of f.items) {
            const name = String(it.name || '').trim().slice(0, 200);
            if (!name) continue;
            const qty = Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1));
            const price = Math.max(0, Math.round((Number(it.unit_price) || 0) * 100) / 100);
            const slug = it.product_slug ? String(it.product_slug).trim() : null;
            const line = Math.round(price * qty * 100) / 100;
            subtotal += line;
            newLines.push({ product_slug: slug, name, unit_price: price, qty, line_total: line });
          }
          if (!newLines.length) return json(400, { ok: false, error: 'La commande doit garder au moins un article.' });
          subtotal = Math.round(subtotal * 100) / 100;

          // Réconciliation du stock réservé, par produit, sur la différence de quantité.
          if (ord.stock_reserved) {
            const oldItems = await db.get(`order_items?select=product_slug,qty&order_id=eq.${encodeURIComponent(orderId)}`);
            const oldMap = {}; oldItems.forEach((it) => { if (it.product_slug) oldMap[it.product_slug] = (oldMap[it.product_slug] || 0) + Number(it.qty || 0); });
            const newMap = {}; newLines.forEach((l) => { if (l.product_slug) newMap[l.product_slug] = (newMap[l.product_slug] || 0) + l.qty; });
            for (const slug of new Set([...Object.keys(oldMap), ...Object.keys(newMap)])) {
              const delta = (newMap[slug] || 0) - (oldMap[slug] || 0);
              if (delta > 0) { try { await db.rpc('reserve_stock', { p_slug: slug, p_qty: delta }); } catch (e) { /* best-effort */ } }
              else if (delta < 0) { try { await db.rpc('release_stock', { p_slug: slug, p_qty: -delta }); } catch (e) { /* ignore */ } }
            }
          }

          // Remplace les lignes.
          await db.del(`order_items?order_id=eq.${encodeURIComponent(orderId)}`);
          await db.post('order_items', newLines.map((l) => ({ ...l, order_id: orderId })), 'return=minimal');

          const shippingFee = (f.shipping_fee != null && f.shipping_fee !== '') ? Math.max(0, Math.round(Number(f.shipping_fee) * 100) / 100) : Number(ord.shipping_fee || 0);
          const discount = (f.discount != null && f.discount !== '') ? Math.max(0, Math.round(Number(f.discount) * 100) / 100) : Number(ord.discount || 0);
          patch.subtotal = subtotal;
          patch.shipping_fee = shippingFee;
          patch.discount = discount;
          patch.total = Math.max(0, Math.round((subtotal + shippingFee - discount) * 100) / 100);
        } else if (f.total != null && f.total !== '' && !isNaN(Number(f.total))) {
          // Ancien mode : total saisi à la main (sous-total déduit).
          const [o] = await db.get(`orders?select=shipping_fee&id=eq.${encodeURIComponent(orderId)}`);
          patch.total = Math.round(Number(f.total) * 100) / 100;
          patch.subtotal = Math.max(0, Math.round((patch.total - Number((o && o.shipping_fee) || 0)) * 100) / 100);
        }
        if (!Object.keys(patch).length) return json(400, { ok: false, error: 'Rien à modifier.' });
        await db.patch(`orders?id=eq.${encodeURIComponent(orderId)}`, patch);
        return json(200, { ok: true, subtotal: patch.subtotal, total: patch.total });
      }
      if (action === 'resend-email') {
        if (!orderId) return json(400, { ok: false, error: 'orderId requis.' });
        const [order] = await db.get(`orders?select=*&id=eq.${encodeURIComponent(orderId)}`);
        if (!order) return json(404, { ok: false, error: 'Commande introuvable.' });
        if (!order.email) return json(400, { ok: false, error: 'Cette commande n’a pas d’e-mail.' });
        const items = await db.get(`order_items?select=name,qty,line_total&order_id=eq.${encodeURIComponent(orderId)}`);
        const m = E.orderConfirmation(order, items);
        const r = await brevo.sendEmail({ to: order.email, toName: order.full_name, subject: m.subject, html: m.html, tag: 'order-confirmation-resend' });
        if (r && r.ok === false) return json(502, { ok: false, error: 'Envoi refusé.', detail: r.detail || r.error });
        return json(200, { ok: true, sentTo: order.email });
      }
      if (action === 'send-payment-link') {
        if (!orderId) return json(400, { ok: false, error: 'orderId requis.' });
        const [order] = await db.get(`orders?select=*&id=eq.${encodeURIComponent(orderId)}`);
        if (!order) return json(404, { ok: false, error: 'Commande introuvable.' });
        if (order.payment_status === 'paid') return json(400, { ok: false, error: 'Commande déjà payée.' });
        if (!order.email) return json(400, { ok: false, error: 'Cette commande n’a pas d’e-mail.' });
        const items = await db.get(`order_items?select=name,qty,line_total&order_id=eq.${encodeURIComponent(orderId)}`);
        const r = await notify.sendPaymentLink(order, items);
        if (!r.ok) return json(502, { ok: false, error: 'Envoi refusé.', detail: r.detail });
        const SITE = process.env.SITE_URL || 'https://coffreadom-ch.netlify.app';
        return json(200, { ok: true, sentTo: order.email, payUrl: `${SITE}/payer/?o=${order.id}` });
      }
      if (action === 'create-manual') {
        const b = JSON.parse(event.body || '{}');
        const c = b.customer || {};
        // Canal : boutique (vente comptoir) | retrait (en ligne, retiré) | poste (en ligne, expédié).
        const mode = ['boutique', 'poste', 'retrait'].includes(c.mode) ? c.mode : 'retrait';
        // Nom : requis en ligne ; au comptoir on tolère un nom vide (vente anonyme).
        let fullName = String(c.nom || '').trim();
        if (!fullName) {
          if (mode === 'boutique') fullName = 'Vente comptoir';
          else return json(400, { ok: false, error: 'Nom du client requis.' });
        }
        const email = String(c.email || '').trim().toLowerCase();
        const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        // pay-link : commande en attente + lien de paiement en ligne (e-mail obligatoire).
        const wantPayLink = b.status === 'pay-link';
        if (wantPayLink && !emailValid) return json(400, { ok: false, error: 'E-mail requis pour envoyer le lien de paiement.' });
        // Sinon : e-mail envoyé seulement si demandé ET valide (pas d'erreur au comptoir sans e-mail).
        const wantEmail = wantPayLink ? true : (b.sendEmail !== false && emailValid);

        const rawItems = Array.isArray(b.items) ? b.items : [];
        if (!rawItems.length) return json(400, { ok: false, error: 'Ajoutez au moins un article.' });

        // Articles catalogue (prix depuis la base) + articles manuels (prix saisi, de confiance = back office).
        const catItems = rawItems.filter((i) => i.slug);
        const manualItems = rawItems.filter((i) => !i.slug && i.name);
        let bySlug = {};
        const slugs = [...new Set(catItems.map((i) => String(i.slug || '').trim()).filter(Boolean))];
        if (slugs.length) {
          const inList = slugs.map((s) => `"${s.replace(/"/g, '')}"`).join(',');
          // on_sale + sale_price : pour appliquer le prix promo (repli si colonne absente).
          let prods;
          try { prods = await db.get(`products?select=slug,name,price,on_sale,sale_price&slug=in.(${encodeURIComponent(inList)})`); }
          catch (e) { prods = await db.get(`products?select=slug,name,price&slug=in.(${encodeURIComponent(inList)})`); }
          bySlug = Object.fromEntries(prods.map((p) => [p.slug, p]));
        }
        // Prix de vente effectif : prix promo si l'article est en promotion, sinon prix normal.
        const effPrice = (p) => (p && p.on_sale && p.sale_price != null && Number(p.sale_price) > 0) ? Number(p.sale_price) : Number(p.price);
        const lines = []; let subtotal = 0;
        for (const it of catItems) {
          const p = bySlug[String(it.slug || '').trim()];
          if (!p) continue;
          const qty = Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1));
          const unit = effPrice(p);
          const line = Math.round(unit * qty * 100) / 100;
          subtotal += line;
          lines.push({ product_slug: p.slug, name: p.name, unit_price: unit, qty, line_total: line });
        }
        for (const it of manualItems) {
          const name = String(it.name || '').trim().slice(0, 200);
          if (!name) continue;
          const qty = Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1));
          const price = Math.max(0, Math.round((Number(it.price) || 0) * 100) / 100);
          const line = Math.round(price * qty * 100) / 100;
          subtotal += line;
          lines.push({ product_slug: null, name, unit_price: price, qty, line_total: line });
        }
        if (!lines.length) return json(400, { ok: false, error: 'Aucun article valide.' });
        subtotal = Math.round(subtotal * 100) / 100;

        // Réservation atomique du stock : uniquement pour les articles du catalogue (les manuels n'ont pas de stock suivi).
        const reservedM = [];
        let allReserved = true;
        for (const l of lines) {
          if (!l.product_slug) continue;
          let val;
          try { val = await db.rpc('reserve_stock', { p_slug: l.product_slug, p_qty: l.qty }); } catch (e) { val = -1; }
          if (Number(val) === -1) allReserved = false;
          else if (Number(val) !== 999999) reservedM.push({ slug: l.product_slug, qty: l.qty });
        }
        async function releaseM() { for (const rv of reservedM) { try { await db.rpc('release_stock', { p_slug: rv.slug, p_qty: rv.qty }); } catch (e) { /* ignore */ } } reservedM.length = 0; }
        if (!allReserved) await releaseM();
        const stockReserved = allReserved && reservedM.length > 0;

        const shipping = mode === 'poste' ? Number(process.env.SHIPPING_POSTE_FEE || 8.9) : 0;
        const total = Math.max(0, Math.round((subtotal + shipping) * 100) / 100);
        const status = (wantPayLink || b.status === 'pending') ? 'pending' : 'paid';
        // Vente directe en boutique payée = encaissée ET remise immédiatement → commande terminée.
        const fulfilledAt = (mode === 'boutique' && status === 'paid') ? new Date().toISOString() : null;
        // Encaissement : pour une vente boutique, on enregistre le moyen choisi (espèces/TWINT/carte)
        // pour les stats de caisse. Sinon 'manuel' (le paiement en ligne posera twint/sumup à la confirmation).
        const payChoices = ['especes', 'twint', 'sumup'];
        const payMethod = (mode === 'boutique' && payChoices.includes(b.paymethod)) ? b.paymethod : 'manuel';
        const num = orderNumber();

        let order;
        try {
          [order] = await db.post('orders', {
            order_number: num, email: email || null, phone: c.telephone ? String(c.telephone).trim() : null,
            full_name: fullName, shipping_mode: mode, payment_method: payMethod, lang: c.lang || 'fr',
            subtotal, shipping_fee: shipping, total, discount: 0, stock_reserved: stockReserved,
            note: c.remarque ? String(c.remarque).trim() : (mode === 'boutique' ? 'Vente directe en boutique' : 'Commande créée au back office'),
            payment_status: status, paid_at: status === 'paid' ? new Date().toISOString() : null,
            fulfilled_at: fulfilledAt,
            confirmation_sent_at: (status === 'paid' && wantEmail) ? new Date().toISOString() : null,
            shipping_address: mode === 'poste' ? { rue: String(c.rue || '').trim(), numero: String(c.numero || '').trim(), npa: String(c.npa || '').trim(), localite: String(c.localite || '').trim(), pays: 'CH' } : null,
          });
        } catch (e) { await releaseM(); throw e; }
        try {
          await db.post('order_items', lines.map((l) => ({ ...l, order_id: order.id })), 'return=minimal');
        } catch (e) {
          await fetch(`${process.env.SUPABASE_URL}/rest/v1/orders?id=eq.${order.id}`, { method: 'DELETE', headers: { apikey: process.env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}` } }).catch(() => {});
          await releaseM();
          throw e;
        }
        // pay-link → lien de paiement au client ; sinon confirmation si payé.
        let payLinkSent = false;
        if (wantPayLink) {
          const r = await notify.sendPaymentLink({ ...order }, lines).catch(() => ({ ok: false }));
          payLinkSent = !!(r && r.ok);
        } else if (status === 'paid' && wantEmail) {
          await notify.afterPaid({ ...order }, lines).catch(() => {});
        }
        const SITE = process.env.SITE_URL || 'https://coffreadom-ch.netlify.app';
        return json(200, { ok: true, orderId: order.id, orderNumber: num, total, status, payUrl: `${SITE}/payer/?o=${order.id}`, payLinkSent });
      }
      if (action === 'set-fulfillment') {
        const { fulfilled } = JSON.parse(event.body || '{}');
        if (!orderId) return json(400, { ok: false, error: 'orderId requis.' });
        await db.patch(`orders?id=eq.${orderId}`, { fulfilled_at: fulfilled ? new Date().toISOString() : null });
        if (fulfilled) {
          const [order] = await db.get(`orders?select=*&id=eq.${encodeURIComponent(orderId)}`);
          if (order) await notify.afterShipped(order);
        }
        return json(200, { ok: true });
      }
      return json(400, { ok: false, error: 'Action inconnue.' });
    }
    return json(405, { ok: false, error: 'Méthode non autorisée.' });
  } catch (e) {
    return json(502, { ok: false, error: 'Erreur back office.', detail: String(e.message || e) });
  }
};
