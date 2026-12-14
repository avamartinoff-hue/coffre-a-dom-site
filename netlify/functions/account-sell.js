/* =========================================================
   Netlify Function — « Mon Coffre » : demande de revente d'une carte
   Le client clique « je souhaite la vendre » → on enregistre la demande et
   on prévient Coffradom par e-mail (avec sa cote estimée). Confirmation au client.
   POST { item_id?, game, card_name, number?, set_name?, qty?, market_chf?, buy_price_chf?, note?, lang? }
   ========================================================= */
const A = require('./_account.js');
const brevo = require('./_brevo.js');
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, b) => ({ statusCode: c, headers: H, body: JSON.stringify(b) });
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const chf = (n) => (n == null ? '—' : 'CHF ' + Number(n).toFixed(2));

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false, error: 'JSON invalide.' }); }
  const user = await A.getUser(A.tokenFrom(event, body));
  if (!user) return json(401, { ok: false, error: 'Session invalide. Reconnectez-vous.' });

  const cardName = String(body.card_name || '').trim();
  if (!cardName) return json(400, { ok: false, error: 'Carte manquante.' });
  const dbi = A.db();
  if (!dbi.ok) return json(500, { ok: false, error: 'Service indisponible.' });

  const clientName = (user.user_metadata && user.user_metadata.full_name) || '';
  const qty = Math.max(1, Math.min(999, parseInt(body.qty, 10) || 1));
  const row = {
    user_id: user.id,
    item_id: body.item_id || null,
    game: body.game || null,
    card_name: cardName.slice(0, 200),
    number: body.number ? String(body.number).slice(0, 40) : null,
    set_name: body.set_name ? String(body.set_name).slice(0, 120) : null,
    qty,
    market_chf: body.market_chf != null ? Number(body.market_chf) : null,
    buy_price_chf: body.buy_price_chf != null ? Number(body.buy_price_chf) : null,
    client_email: String(user.email).toLowerCase(),
    client_name: clientName,
    note: body.note ? String(body.note).slice(0, 1000) : null,
    status: 'new',
  };

  let created = null;
  try { const r = await dbi.post('sell_requests', row); created = Array.isArray(r) ? r[0] : r; }
  catch (e) { return json(502, { ok: false, error: 'Enregistrement impossible. Réessayez.' }); }

  // Notification Coffradom (ne bloque jamais la réponse).
  const notifyTo = process.env.ORDER_NOTIFY_EMAIL || process.env.BREVO_SENDER_EMAIL || 'coffreadom@hotmail.com';
  const details = `<p><b>${esc(cardName)}</b>${row.number ? ' · ' + esc(row.number) : ''}${row.set_name ? ' · ' + esc(row.set_name) : ''}` +
    ` · ×${qty}</p><p>Cote estimée : <b>${esc(chf(row.market_chf))}</b>${row.buy_price_chf != null ? ' · prix d\'achat client : ' + esc(chf(row.buy_price_chf)) : ''}</p>` +
    `<p>Client : ${esc(clientName || '—')} · ${esc(row.client_email)}</p>${row.note ? '<p>Note : ' + esc(row.note) + '</p>' : ''}`;
  try {
    await brevo.sendEmail({ to: notifyTo, subject: `Demande de revente — ${cardName}`, html: `<h2>Nouvelle demande de revente</h2>${details}`, replyTo: row.client_email, tag: 'sell-request' });
    await brevo.sendEmail({ to: row.client_email, toName: clientName, subject: 'Votre demande de revente — Coffre à Dom', html: `<p>Bonjour${clientName ? ' ' + esc(clientName.split(' ')[0]) : ''},</p><p>Nous avons bien reçu votre demande de revente pour <b>${esc(cardName)}</b>. Notre équipe revient vers vous rapidement avec une offre.</p><p>À bientôt,<br>Coffre à Dom</p>`, tag: 'sell-ack' });
  } catch (e) { /* e-mail best-effort */ }

  return json(200, { ok: true, id: created && created.id });
};
