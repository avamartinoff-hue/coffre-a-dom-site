/* =========================================================
   Moteur de recherche/cotation de cartes — PARTAGÉ.
   Pokémon → pokemontcg.io (gratuit, ~30/min). One Piece → PokéWallet.
   Prix de référence = tendance Cardmarket (€). Renvoie des objets simples
   { ok, cards, ... } (pas de réponse HTTP), réutilisables côté serveur.
   Env : POKEMONTCG_API_KEY (option.), POKEWALLET_API_KEY (One Piece).
   ========================================================= */

function buildQuery({ name, number, set }) {
  const parts = [];
  if (name) {
    const n = String(name).trim().replace(/"/g, '');
    const words = n.split(/\s+/).filter(Boolean);
    parts.push(words.length <= 1 ? `name:${n.toLowerCase()}` : `name:"${n}"`);
  }
  if (number) parts.push(`number:"${String(number).trim().replace(/"/g, '')}"`);
  if (set) parts.push(`set.id:"${String(set).trim().replace(/"/g, '')}"`);
  return parts.join(' ');
}

async function fetchJson(url, headers, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms || 9000);
  try { return await fetch(url, { headers, signal: ctrl.signal }); }
  finally { clearTimeout(t); }
}

function slim(c) {
  const cm = (c.cardmarket && c.cardmarket.prices) || {};
  const trend = cm.trendPrice != null ? cm.trendPrice
    : cm.averageSellPrice != null ? cm.averageSellPrice
      : cm.avg7 != null ? cm.avg7 : null;
  return {
    id: c.id, game: 'pokemon', name: c.name, number: c.number || '',
    setName: (c.set && c.set.name) || '', setId: (c.set && c.set.id) || '',
    rarity: c.rarity || '', img: (c.images && c.images.small) || '',
    cmUrl: (c.cardmarket && c.cardmarket.url) || '', trendEur: trend,
  };
}

function slimOP(c) {
  const cm = (c.cardmarket && c.cardmarket.prices) || {};
  const trend = cm.trend != null ? cm.trend : cm.avg != null ? cm.avg : cm.low != null ? cm.low : null;
  const num = c.card_number || '';
  const setCode = num.indexOf('-') > 0 ? num.slice(0, num.indexOf('-')) : '';
  const img = num ? `https://en.onepiece-cardgame.com/images/cardlist/card/${encodeURIComponent(num)}.png` : '';
  return {
    id: c.id, game: 'onepiece', name: c.name, number: num,
    setName: [c.card_type, c.rarity].filter(Boolean).join(' · ') || setCode, setId: setCode,
    rarity: c.rarity || '', img, cmUrl: (c.cardmarket && c.cardmarket.product_url) || '', trendEur: trend,
  };
}

async function searchPokemon(body) {
  const q = buildQuery(body);
  if (!q) return { ok: false, status: 400, error: 'Indiquez au moins un nom de carte.' };
  const page = Math.max(1, parseInt(body.page, 10) || 1);
  const url = `https://api.pokemontcg.io/v2/cards?q=${encodeURIComponent(q)}&page=${page}&pageSize=24&orderBy=-set.releaseDate`;
  const headers = { 'User-Agent': 'Mozilla/5.0 (CoffreADom)' };
  if (process.env.POKEMONTCG_API_KEY) headers['X-Api-Key'] = process.env.POKEMONTCG_API_KEY;
  try {
    let r = await fetchJson(url, headers);
    if (!r.ok && r.status >= 500) { await new Promise((res) => setTimeout(res, 900)); r = await fetchJson(url, headers); }
    if (!r.ok) return { ok: false, status: 502, error: `Source de prix momentanément indisponible (${r.status}). Réessayez dans quelques secondes.` };
    const d = await r.json();
    const cards = Array.isArray(d.data) ? d.data.map(slim) : [];
    return { ok: true, cards, total: d.totalCount || cards.length, page, game: 'pokemon' };
  } catch (e) {
    return { ok: false, status: 502, error: e && e.name === 'AbortError' ? 'Délai dépassé (source lente).' : 'Erreur réseau vers la source de prix.' };
  }
}

async function searchOnePiece(body) {
  const key = process.env.POKEWALLET_API_KEY;
  if (!key) return { ok: false, status: 400, error: 'Source One Piece non configurée (POKEWALLET_API_KEY).' };
  const q = String(body.name || body.number || '').trim();
  if (q.length < 2) return { ok: false, status: 400, error: 'Indiquez au moins 2 caractères.' };
  const page = Math.max(1, parseInt(body.page, 10) || 1);
  const url = `https://api.pokewallet.io/op/search?q=${encodeURIComponent(q)}&page=${page}&limit=24`;
  try {
    let r = await fetchJson(url, { 'X-API-Key': key });
    if (!r.ok && r.status >= 500) { await new Promise((res) => setTimeout(res, 900)); r = await fetchJson(url, { 'X-API-Key': key }); }
    if (!r.ok) {
      if (r.status === 401) return { ok: false, status: 502, error: 'Clé One Piece invalide.' };
      if (r.status === 429) return { ok: false, status: 502, error: 'Limite One Piece atteinte, patientez un peu.' };
      return { ok: false, status: 502, error: `Source One Piece indisponible (${r.status}).` };
    }
    const d = await r.json();
    const cards = Array.isArray(d.data) ? d.data.map(slimOP) : [];
    return { ok: true, cards, total: d.total || cards.length, page, game: 'onepiece' };
  } catch (e) {
    return { ok: false, status: 502, error: e && e.name === 'AbortError' ? 'Délai dépassé (source One Piece lente).' : 'Erreur réseau vers la source One Piece.' };
  }
}

async function search(body) {
  return (body && body.game === 'onepiece') ? searchOnePiece(body) : searchPokemon(body);
}

// Recote UNE carte connue → { ok, trendEur } (pour rafraîchir une collection).
async function priceOne({ game, card_ref, number, name }) {
  try {
    if (game === 'onepiece') {
      const r = await searchOnePiece({ name: name, number: number });
      if (!r.ok || !r.cards.length) return { ok: false };
      const hit = number ? (r.cards.find((c) => c.number === number) || r.cards[0]) : r.cards[0];
      return { ok: true, trendEur: hit.trendEur, img: hit.img };
    }
    // Pokémon : lecture directe par id (1 appel).
    if (card_ref) {
      const headers = { 'User-Agent': 'Mozilla/5.0 (CoffreADom)' };
      if (process.env.POKEMONTCG_API_KEY) headers['X-Api-Key'] = process.env.POKEMONTCG_API_KEY;
      const r = await fetchJson(`https://api.pokemontcg.io/v2/cards/${encodeURIComponent(card_ref)}`, headers);
      if (!r.ok) return { ok: false };
      const d = await r.json();
      if (!d || !d.data) return { ok: false };
      const s = slim(d.data);
      return { ok: true, trendEur: s.trendEur, img: s.img };
    }
    const r = await searchPokemon({ name: name, number: number });
    if (!r.ok || !r.cards.length) return { ok: false };
    return { ok: true, trendEur: r.cards[0].trendEur, img: r.cards[0].img };
  } catch (e) { return { ok: false }; }
}

module.exports = { buildQuery, slim, slimOP, searchPokemon, searchOnePiece, search, priceOne };
