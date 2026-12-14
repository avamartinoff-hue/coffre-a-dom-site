/* =========================================================
   Netlify Function — « Mon Coffre » : recherche de carte cotée (collection)
   Authentifie le client (jeton de session) puis cherche une carte et renvoie
   sa cote Cardmarket convertie en CHF (taux de revente du Coffre).
   POST { game?: 'pokemon'|'onepiece', name, number?, set?, page? }
   ========================================================= */
const cards = require('./_cards.js');
const A = require('./_account.js');
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, b) => ({ statusCode: c, headers: H, body: JSON.stringify(b) });
const round2 = (n) => Math.round(Number(n) * 100) / 100;

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false, error: 'JSON invalide.' }); }
  const user = await A.getUser(A.tokenFrom(event, body));
  if (!user) return json(401, { ok: false, error: 'Session invalide. Reconnectez-vous.' });

  const dbi = A.db();
  const rate = dbi.ok ? await A.getRate(dbi) : 0.93;
  const res = await cards.search(body);
  if (!res.ok) return json(res.status || 502, { ok: false, error: res.error });
  const out = res.cards.map((c) => ({
    id: c.id, game: c.game, name: c.name, number: c.number, setName: c.setName, setId: c.setId,
    rarity: c.rarity, img: c.img, cmUrl: c.cmUrl,
    marketEur: c.trendEur != null ? round2(c.trendEur) : null,
    marketChf: c.trendEur != null ? round2(c.trendEur * rate) : null,
  }));
  return json(200, { ok: true, cards: out, total: res.total, page: res.page, game: res.game, rate });
};
