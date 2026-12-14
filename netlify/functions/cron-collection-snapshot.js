/* =========================================================
   Netlify Scheduled Function — instantané quotidien des collections
   Enregistre, pour chaque client ayant une collection, la valeur totale du jour
   (à partir des valeurs déjà stockées : rapide, sans appel externe). Le graphique
   « Mon Coffre » a ainsi un point par jour même sans connexion du client.
   Planifié dans netlify.toml. Clé secrète (service_role).
   ========================================================= */
const A = require('./_account.js');
const round2 = (n) => Math.round(Number(n || 0) * 100) / 100;

exports.handler = async () => {
  const dbi = A.db();
  if (!dbi.ok) return { statusCode: 200, body: 'no-db' };
  try {
    const items = await dbi.get('collection_items?select=user_id,qty,market_chf,buy_price_chf&limit=100000');
    const by = {};
    (Array.isArray(items) ? items : []).forEach((it) => {
      const u = it.user_id; if (!u) return;
      if (!by[u]) by[u] = { user_id: u, market: 0, buy: 0, count: 0 };
      const q = Math.max(1, Number(it.qty) || 1);
      if (it.market_chf != null) by[u].market += Number(it.market_chf) * q;
      if (it.buy_price_chf != null) by[u].buy += Number(it.buy_price_chf) * q;
      by[u].count += 1;
    });
    const today = new Date().toISOString().slice(0, 10);
    const rows = Object.keys(by).map((u) => ({
      user_id: u, snap_date: today,
      total_market_chf: round2(by[u].market), total_buy_chf: round2(by[u].buy), item_count: by[u].count,
    }));
    if (rows.length) await dbi.post('collection_snapshots', rows, 'resolution=merge-duplicates,return=minimal');
    return { statusCode: 200, body: `snapshots: ${rows.length}` };
  } catch (e) {
    return { statusCode: 200, body: 'error: ' + String((e && e.message) || e) };
  }
};
