/* =========================================================
   Netlify Function — « Mon Coffre » : collection (recotation + instantané)
   Authentifie le client (jeton de session). Deux actions :
     • 'snapshot' → calcule la valeur totale à partir des valeurs stockées et
        enregistre l'instantané du jour (rapide, sans appel externe).
     • 'reprice'  → rafraîchit la cote de chaque carte (borné), puis instantané.
   La lecture des cartes se fait côté client via supabase-js (RLS).
   ========================================================= */
const A = require('./_account.js');
const cardsEngine = require('./_cards.js');
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, b) => ({ statusCode: c, headers: H, body: JSON.stringify(b) });
const round2 = (n) => Math.round(Number(n || 0) * 100) / 100;

async function writeSnapshot(dbi, userId, items) {
  let market = 0, buy = 0;
  items.forEach((it) => {
    const q = Math.max(1, Number(it.qty) || 1);
    if (it.market_chf != null) market += Number(it.market_chf) * q;
    if (it.buy_price_chf != null) buy += Number(it.buy_price_chf) * q;
  });
  const row = { user_id: userId, snap_date: new Date().toISOString().slice(0, 10), total_market_chf: round2(market), total_buy_chf: round2(buy), item_count: items.length };
  await dbi.post('collection_snapshots', row, 'resolution=merge-duplicates,return=minimal');
  return row;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false, error: 'JSON invalide.' }); }
  const user = await A.getUser(A.tokenFrom(event, body));
  if (!user) return json(401, { ok: false, error: 'Session invalide. Reconnectez-vous.' });
  const dbi = A.db();
  if (!dbi.ok) return json(500, { ok: false, error: 'Service indisponible.' });

  const action = body.action || 'snapshot';
  try {
    let items = await dbi.get(`collection_items?user_id=eq.${user.id}&select=id,game,card_ref,card_name,number,qty,buy_price_chf,market_eur,market_chf&order=created_at.asc`);
    if (!Array.isArray(items)) items = [];

    if (action === 'reprice' && items.length) {
      const rate = await A.getRate(dbi);
      const CAP = 40; const start = Date.now();
      for (let i = 0; i < items.length && i < CAP; i++) {
        if (Date.now() - start > 8000) break; // garde-fou anti-timeout
        const it = items[i];
        const p = await cardsEngine.priceOne({ game: it.game, card_ref: it.card_ref, number: it.number, name: it.card_name });
        if (p && p.ok && p.trendEur != null) {
          const mEur = round2(p.trendEur), mChf = round2(p.trendEur * rate);
          try { await dbi.patch(`collection_items?id=eq.${it.id}`, { market_eur: mEur, market_chf: mChf, priced_at: new Date().toISOString() }); } catch (e) {}
          it.market_eur = mEur; it.market_chf = mChf; // reflète en mémoire pour l'instantané
        }
      }
    }

    const snap = await writeSnapshot(dbi, user.id, items);
    return json(200, { ok: true, snapshot: snap, repriced: action === 'reprice' });
  } catch (e) {
    return json(502, { ok: false, error: 'Mise à jour impossible. Réessayez.' });
  }
};
