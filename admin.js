/* =========================================================
   COFFRE À DOM, Back office (tableau de bord, commandes, produits)
   ========================================================= */
(function () {
  'use strict';
  var login = document.querySelector('[data-admin-login]');
  if (!login) return;
  document.documentElement.classList.add('is-admin'); // marque le back office (cf. styles.css)

  /* Flèches dorées sur les champs numériques (prix, quantité, stock…) : on remplace
     le stepper natif par des boutons ▲▼ dorés (cf. styles.css .numspin). Couvre aussi
     les champs créés dynamiquement (modales, tableaux re-rendus) via un MutationObserver. */
  function numStep(inp, dir) {
    try { dir > 0 ? inp.stepUp() : inp.stepDown(); }
    catch (e) { var s = parseFloat(inp.step) || 1, v = parseFloat(inp.value) || 0; inp.value = v + dir * s; }
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function numBtn(dir) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'numspin__btn'; b.tabIndex = -1;
    b.setAttribute('aria-label', dir > 0 ? 'Augmenter' : 'Diminuer');
    b.innerHTML = dir > 0
      ? '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 6.5l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 3.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return b;
  }
  function numWrap(inp) {
    if (inp.getAttribute('data-gold') || inp.closest('.numspin')) return;
    inp.setAttribute('data-gold', '1');
    var w = document.createElement('span'); w.className = 'numspin';
    inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    var btns = document.createElement('span'); btns.className = 'numspin__btns';
    var up = numBtn(1), dn = numBtn(-1); btns.appendChild(up); btns.appendChild(dn); w.appendChild(btns);
    up.addEventListener('click', function () { numStep(inp, 1); });
    dn.addEventListener('click', function () { numStep(inp, -1); });
  }
  function numEnhance(scope) {
    var list = (scope || document).querySelectorAll('input[type=number]:not([data-gold])');
    for (var i = 0; i < list.length; i++) numWrap(list[i]);
  }
  numEnhance(document);
  new MutationObserver(function (muts) {
    for (var m = 0; m < muts.length; m++) {
      var added = muts[m].addedNodes;
      for (var n = 0; n < added.length; n++) {
        var node = added[n]; if (node.nodeType !== 1) continue;
        if (node.matches && node.matches('input[type=number]')) numWrap(node);
        else if (node.querySelector) numEnhance(node);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
  var KEY = 'cad_admin_pwd';
  var SHIP_POSTE = 8.9; // affichage indicatif, le serveur recalcule le total réel
  var dash = document.querySelector('[data-admin-dash]');
  var hero = document.querySelector('[data-admin-hero]');
  var msg = document.querySelector('[data-admin-msg]');
  var flash = document.querySelector('[data-admin-flash]');
  var chf = function (n) { return 'CHF ' + Number(n || 0).toFixed(2); };
  // Prix de vente effectif d'un produit : prix promo si l'article est en promotion, sinon prix normal.
  var effPrice = function (p) { return (p && p.on_sale && p.sale_price != null && p.sale_price !== '' && Number(p.sale_price) > 0) ? Number(p.sale_price) : Number((p && p.price) || 0); };
  var isPromo = function (p) { return !!(p && p.on_sale && p.sale_price != null && p.sale_price !== '' && Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); };
  // Adresse de livraison structurée → ligne lisible (compatible ancien format { adresse })
  var fmtAddr = function (a) {
    if (!a || typeof a !== 'object') return '';
    if (a.adresse) return '<br><span class="ord__addr">' + esc(a.adresse) + '</span>';
    var l1 = [a.rue, a.numero].filter(Boolean).join(' ');
    var l2 = [a.npa, a.localite].filter(Boolean).join(' ');
    var full = [l1, l2].filter(Boolean).join(', ');
    return full ? '<br><span class="ord__addr">' + esc(full) + '</span>' : '';
  };
  // Libellé du canal de vente (boutique = vente comptoir, retrait = en ligne retiré, poste = en ligne expédié)
  var modeLabel = function (m) { return m === 'boutique' ? '🏪 Boutique' : m === 'poste' ? '📦 Poste' : '🛍️ Retrait'; };
  // Libellé du moyen de paiement
  var payLabel = function (pm) { return pm === 'twint' ? '📱 TWINT' : pm === 'sumup' ? '💳 Carte' : pm === 'especes' ? '💵 Espèces' : pm === 'manuel' ? '📝 Manuel' : (pm || '–'); };
  var pwd = function () { try { return sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  var frDate = function (iso) { try { return new Date(iso).toLocaleString('fr-CH', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso; } };

  function api(method, fn, body) {
    return fetch('/.netlify/functions/' + fn, {
      method: method, headers: { 'Content-Type': 'application/json', 'x-admin-password': pwd() },
      body: body ? JSON.stringify(body) : undefined,
    }).then(function (r) {
      if (r.status === 401) { logout(); throw new Error('401'); }
      return r.json();
    });
  }
  function showFlash(t, ok) {
    if (!flash) return;
    flash.hidden = false; flash.textContent = t; flash.className = 'admin-flash ' + (ok ? 'is-ok' : 'is-err');
    setTimeout(function () { flash.hidden = true; }, 4000);
  }
  function logout() { try { sessionStorage.removeItem(KEY); } catch (e) {} dash.hidden = true; login.hidden = false; if (hero) hero.hidden = false; }

  /* ---------- Onglets ---------- */
  var tabs = document.querySelectorAll('.admin-tab');
  var panels = { stats: document.querySelector('[data-panel="stats"]'), orders: document.querySelector('[data-panel="orders"]'), products: document.querySelector('[data-panel="products"]'), categories: document.querySelector('[data-panel="categories"]'), promos: document.querySelector('[data-panel="promos"]'), rachat: document.querySelector('[data-panel="rachat"]'), compta: document.querySelector('[data-panel="compta"]'), evenements: document.querySelector('[data-panel="evenements"]'), clients: document.querySelector('[data-panel="clients"]') };
  var loaded = {};
  function switchTab(name) {
    tabs.forEach(function (t) { t.classList.toggle('is-active', t.getAttribute('data-tab') === name); });
    Object.keys(panels).forEach(function (k) { if (panels[k]) panels[k].hidden = k !== name; });
    if (name === 'stats') loadStats();
    if (name === 'orders') loadOrders();
    if (name === 'products') loadProducts();
    if (name === 'categories') loadCategoriesTab();
    if (name === 'promos') loadPromos();
    if (name === 'rachat') loadRachat();
    if (name === 'compta') loadCompta();
    if (name === 'evenements') loadEvtAdmin();
    if (name === 'clients') loadClients();
  }
  tabs.forEach(function (t) { t.addEventListener('click', function () { switchTab(t.getAttribute('data-tab')); }); });

  /* ========== TABLEAU DE BORD ========== */
  // Arrondit le haut de l'échelle à une valeur "propre" (1/2/5 × 10^n) pour une graduation lisible.
  function niceMax(v) {
    if (v <= 0) return 1;
    var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  }
  function fmtDay(k) { var m = /(\d{4})-(\d{2})-(\d{2})/.exec(k); return m ? m[3] + '/' + m[2] : k; }
  // Graphique à barres avec échelle Y (grille + valeurs), dates en X et détail au survol.
  function chart(map, money) {
    var keys = Object.keys(map).sort();
    if (!keys.length) return '<p class="empty">Pas encore de données sur la période.</p>';
    // Regrouper si trop de points : au-delà de 60 barres, l'espacement fixe
    // déborde de la cellule (180 j / 1 an). On agrège par paquets (≈ hebdo).
    var MAXB = 60;
    if (keys.length > MAXB) {
      var bucket = Math.ceil(keys.length / MAXB), nk = [], nm = {};
      for (var bi = 0; bi < keys.length; bi += bucket) {
        var slice = keys.slice(bi, bi + bucket), sum = 0;
        slice.forEach(function (k) { sum += (map[k] || 0); });
        nk.push(slice[0]); nm[slice[0]] = sum;
      }
      keys = nk; map = nm;
    }
    var vals = keys.map(function (k) { return map[k]; });
    var max = niceMax(Math.max.apply(null, vals.concat([0])));
    var T = 4, ticks = []; for (var i = T; i >= 0; i--) ticks.push(Math.round(max * i / T));
    var step = Math.max(1, Math.round(keys.length / 6));
    var bars = keys.map(function (k) {
      var v = map[k], h = max > 0 ? (v / max * 100) : 0;
      var tip = fmtDay(k) + ' — ' + (money ? chf(v) : (v + ' visite' + (v > 1 ? 's' : '')));
      return '<div class="chart2__col" title="' + tip + '"><span class="chart2__bar" style="height:' + (v > 0 ? Math.max(3, h) : 0) + '%"></span></div>';
    }).join('');
    var yax = ticks.map(function (t) { return '<span>' + t + '</span>'; }).join('');
    var grid = ticks.map(function () { return '<span class="chart2__gline"></span>'; }).join('');
    var xax = keys.map(function (k, idx) { return '<span>' + ((idx % step === 0 || idx === keys.length - 1) ? fmtDay(k) : '') + '</span>'; }).join('');
    return '<div class="chart2">' +
      '<div class="chart2__yaxis">' + yax + '</div>' +
      '<div class="chart2__plot"><div class="chart2__grid">' + grid + '</div><div class="chart2__bars">' + bars + '</div></div>' +
      '<div class="chart2__xaxis">' + xax + '</div>' +
    '</div>';
  }
  // Variation vs période précédente → badge « +18 % » (vert) ou « -5 % » (rouge). null si pas de base.
  function delta(cur, prev) {
    if (prev == null || prev <= 0) return null;
    var pct = Math.round((cur - prev) / prev * 100);
    return { txt: (pct >= 0 ? '+' : '') + pct + ' %', cls: pct >= 0 ? 'up' : 'down' };
  }
  // Répartition des ventes payées par mode de paiement (barre empilée TWINT / Carte).
  function paySplit(pm, lbl) {
    var t = (pm && pm.twint) || 0, c = (pm && pm.sumup) || 0, e = (pm && pm.especes) || 0, o = (pm && pm.other) || 0;
    var tot = t + c + e + o, body;
    if (!tot) { body = '<p class="empty">Aucune vente payée sur la période.</p>'; }
    else {
      var pct = function (n) { return Math.round(n / tot * 100); };
      var seg = function (n, k) { return n ? '<span class="paysplit__seg paysplit__seg--' + k + '" style="width:' + pct(n) + '%" title="' + n + ' (' + pct(n) + '%)"></span>' : ''; };
      var leg = function (n, k, name) { return '<span><i class="paysplit__dot paysplit__dot--' + k + '"></i> ' + name + ' : <b>' + n + '</b> · ' + pct(n) + '%</span>'; };
      body = '<div class="paysplit"><div class="paysplit__bar">' + seg(t, 'twint') + seg(c, 'card') + seg(e, 'cash') + seg(o, 'other') + '</div>' +
        '<div class="paysplit__legend">' + leg(t, 'twint', 'TWINT') + leg(c, 'card', 'Carte') + (e ? leg(e, 'cash', 'Espèces') : '') + (o ? leg(o, 'other', 'Autre') : '') + '</div></div>';
    }
    return '<div class="dash-box"><h3>Répartition des paiements <em class="dash-box__meta">' + lbl + '</em></h3>' + body + '</div>';
  }
  // Répartition des ventes payées par canal : boutique (comptoir) · retrait (en ligne retiré) · poste (en ligne expédié)
  function channelSplit(ch, lbl) {
    ch = ch || {};
    var rows = [
      { name: '🏪 Boutique (comptoir)', d: ch.boutique },
      { name: '🛍️ En ligne, retiré magasin', d: ch.retrait },
      { name: '📦 En ligne, expédié', d: ch.poste },
    ];
    var tot = rows.reduce(function (s, r) { return s + ((r.d && r.d.orders) || 0); }, 0);
    var totRev = rows.reduce(function (s, r) { return s + ((r.d && r.d.revenue) || 0); }, 0);
    var body;
    if (!tot) { body = '<p class="empty">Aucune vente payée sur la période.</p>'; }
    else {
      body = '<ul class="rank">' + rows.map(function (r) {
        var o = (r.d && r.d.orders) || 0, rev = (r.d && r.d.revenue) || 0, pc = Math.round(o / tot * 100);
        return '<li><span>' + r.name + '</span><b>' + chf(rev) + '</b><small>' + o + ' vente' + (o > 1 ? 's' : '') + ' · ' + pc + ' %</small></li>';
      }).join('') + '</ul>';
    }
    return '<div class="dash-box"><h3>Ventes par canal <em class="dash-box__meta">' + lbl + ' · ' + chf(totRev) + '</em></h3>' + body + '</div>';
  }
  var STATS_PERIOD = 30;
  var PERIOD_LABELS = { 1: 'Aujourd\'hui', 7: '7 jours', 30: '30 jours', 90: '90 jours', 180: '180 jours', 365: '1 an' };
  function periodSelector() {
    return '<div class="period-sel">' + [1, 7, 30, 90, 180, 365].map(function (n) {
      return '<button type="button" class="period-btn' + (n === STATS_PERIOD ? ' is-active' : '') + '" data-statsperiod="' + n + '">' + PERIOD_LABELS[n] + '</button>';
    }).join('') + '</div>';
  }
  function loadStats(days) {
    if (days) STATS_PERIOD = days;
    panels.stats.innerHTML = '<p class="empty">Chargement…</p>';
    api('GET', 'admin-stats?days=' + STATS_PERIOD).then(function (d) {
      if (!d || !d.ok) { panels.stats.innerHTML = '<p class="empty">Erreur de chargement.</p>'; return; }
      var v = d.visits;
      var toValidate = d.toValidate || 0, toShip = d.toShip || 0;
      var lbl = PERIOD_LABELS[d.periodDays] || (d.periodDays + ' j');
      var lblLow = d.periodDays === 1 ? 'aujourd\'hui' : ('sur ' + lbl.toLowerCase());
      // Panier moyen = CA payé ÷ nb commandes payées ; Taux de conversion = ventes ÷ visites
      var paidP = d.paidOrdersPeriod || 0;
      var basket = paidP > 0 ? (d.revenuePeriod / paidP) : 0;
      var conv = (v && v.period > 0) ? (paidP / v.period * 100) : null;
      // Période précédente (pour les variations)
      var paidPr = d.paidOrdersPrev || 0;
      var basketPr = paidPr > 0 ? (d.revenuePrev / paidPr) : 0;
      var convPr = (v && v.prev > 0) ? (paidPr / v.prev * 100) : null;
      var bb = d.buyback || { offersPeriod: 0, offersTotal: 0, salesQty: 0, realizedMargin: 0 };
      panels.stats.innerHTML =
        '<p class="dash-section-label">À traiter</p>' +
        '<div class="stat-cards stat-cards--actions">' +
          statCard('À valider', toValidate, 'paiement à confirmer', 'action' + (toValidate ? ' is-alert' : ''), 'orders') +
          statCard('À livrer', toShip, 'payées, à expédier / remettre', 'action' + (toShip ? ' is-alert' : ''), 'orders') +
        '</div>' +
        '<div class="dash-period"><p class="dash-section-label">Période</p>' + periodSelector() + '</div>' +
        '<div class="stat-cards">' +
          statCard('CA ' + lbl, chf(d.revenuePeriod), d.ordersPeriod + ' commande' + (d.ordersPeriod > 1 ? 's' : '') + ' ' + lblLow, null, null, delta(d.revenuePeriod, d.revenuePrev)) +
          statCard('Visites ' + lbl, v ? v.period : '–', v ? (v.today + ' aujourd\'hui') : 'compteur à activer', null, null, (v ? delta(v.period, v.prev) : null)) +
          statCard('CA aujourd\'hui', chf(d.revenueToday), d.ordersToday + ' commande' + (d.ordersToday > 1 ? 's' : '') + ' ce jour') +
          statCard('Chiffre d\'affaires', chf(d.revenue), 'total encaissé') +
          statCard('Panier moyen', paidP > 0 ? chf(basket) : '–', paidP > 0 ? (paidP + ' vente' + (paidP > 1 ? 's' : '') + ' payée' + (paidP > 1 ? 's' : '') + ' ' + lblLow) : 'aucune vente ' + lblLow, null, null, delta(basket, basketPr)) +
          statCard('Taux de conversion', conv != null ? conv.toFixed(1).replace('.', ',') + ' %' : '–', conv != null ? (paidP + ' vente' + (paidP > 1 ? 's' : '') + ' / ' + v.period + ' visite' + (v.period > 1 ? 's' : '')) : 'visites requises', null, null, ((conv != null && convPr != null) ? delta(conv, convPr) : null)) +
          statCard('Commandes', d.ordersTotal, d.byStatus.paid + ' payées · ' + d.byStatus.pending + ' en attente') +
          statCard('Produits en ligne', d.products.visible + '/' + d.products.total, d.products.inStock + ' en stock') +
        '</div>' +
        '<p class="dash-section-label">Rachats</p>' +
        '<div class="stat-cards">' +
          statCard('Rachats ' + lbl, bb.offersPeriod, bb.offersTotal + ' au total', null, 'rachat') +
          statCard('Cartes rachetées vendues', bb.salesQty, 'issues des rachats ' + lblLow) +
          statCard('Marge réalisée', chf(bb.realizedMargin), 'revente − coût de rachat ' + lblLow, (bb.realizedMargin < 0 ? 'is-alert' : null)) +
        '</div>' +
        '<div class="dash-grid">' +
          '<div class="dash-box"><h3>Chiffre d\'affaires <em class="dash-box__meta">' + lbl + ' · ' + chf(d.revenuePeriod) + '</em></h3>' + chart(d.revenueByDay, true) + '</div>' +
          (v ? '<div class="dash-box"><h3>Visites <em class="dash-box__meta">' + lbl + ' · ' + v.period + ' au total</em></h3>' + chart(v.byDay, false) + '</div>' : '') +
        '</div>' +
        '<div class="dash-grid">' +
          '<div class="dash-box"><h3>Top produits (payés)</h3>' + (d.topProducts.length ? '<ul class="rank">' + d.topProducts.map(function (p) { return '<li><span>' + esc(p.name) + '</span><b>' + chf(p.revenue) + '</b><small>' + p.qty + ' vendus</small></li>'; }).join('') + '</ul>' : '<p class="empty">Aucune vente payée pour l\'instant.</p>') + '</div>' +
          (v ? '<div class="dash-box"><h3>Pages les plus vues</h3><ul class="rank">' + v.topPaths.map(function (p) { return '<li><span>' + esc(p.path) + '</span><b>' + p.n + '</b></li>'; }).join('') + '</ul></div>' : '<div class="dash-box"><h3>Visites</h3><p class="empty">Le compteur de visites s\'active après avoir créé la table page_views (voir supabase/analytics.sql).</p></div>') +
        '</div>' +
        '<div class="dash-grid">' + channelSplit(d.channels, lbl) + paySplit(d.payMethods, lbl) + '</div>';
    }).catch(function () {});
  }
  function statCard(label, value, sub, mod, goto, trend) {
    var cls = 'stat-card' + (mod ? ' stat-card--' + mod.replace(/ is-alert/, '') + (/is-alert/.test(mod) ? ' is-alert' : '') : '');
    var attr = goto ? ' data-goto="' + goto + '" role="button" tabindex="0"' : '';
    var tr = trend ? ' <span class="stat-card__trend stat-card__trend--' + trend.cls + '">' + trend.txt + '</span>' : '';
    return '<div class="' + cls + '"' + attr + '><span class="stat-card__label">' + label + '</span><span class="stat-card__value">' + value + tr + '</span><span class="stat-card__sub">' + sub + '</span></div>';
  }

  /* ========== CODES PROMO ========== */
  function loadPromos() {
    panels.promos.innerHTML = '<p class="empty">Chargement…</p>';
    api('GET', 'admin-promos').then(function (d) {
      if (!d || !d.ok) { panels.promos.innerHTML = '<p class="empty">Erreur. As-tu joué la migration <b>supabase/promo.sql</b> ?</p>'; return; }
      PROMOS = d.codes || [];
      var head = '<div class="promo-head"><p class="ord-stage__hint">Codes en % ou en CHF, avec panier minimum, date d\'expiration et limite d\'utilisation.</p>' +
        '<button class="btn btn--gold btn--sm" data-promonew>+ Nouveau code</button></div>';
      if (!PROMOS.length) { panels.promos.innerHTML = head + '<p class="empty">Aucun code promo pour l\'instant.</p>'; return; }
      var rows = PROMOS.map(function (p) {
        var val = p.kind === 'fixed' ? chf(p.value) : (p.value + ' %');
        var conds = [];
        if (p.min_amount > 0) conds.push('min ' + chf(p.min_amount));
        if (p.expires_at) conds.push('exp. ' + p.expires_at);
        var uses = p.used_count + (p.max_uses != null ? ' / ' + p.max_uses : '');
        return '<tr' + (p.active ? '' : ' class="promo-off"') + '>' +
          '<td><b>' + esc(p.code) + '</b></td><td>' + val + '</td><td>' + (conds.join(' · ') || '–') + '</td><td>' + uses + '</td>' +
          '<td><label class="tgl"><input type="checkbox" data-promotoggle="' + p.id + '"' + (p.active ? ' checked' : '') + '><span></span></label></td>' +
          '<td class="promo-actions"><button class="linkbtn" data-promoedit="' + p.id + '">Modifier</button> · <button class="linkbtn" data-promodel="' + p.id + '">Suppr.</button></td></tr>';
      }).join('');
      panels.promos.innerHTML = head + '<div class="promo-table-wrap"><table class="promo-table"><thead><tr><th>Code</th><th>Remise</th><th>Conditions</th><th>Util.</th><th>Actif</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }).catch(function () { panels.promos.innerHTML = '<p class="empty">Erreur.</p>'; });
  }
  function promoModal(p) {
    var isNew = !p;
    p = p || { code: '', kind: 'percent', value: '', min_amount: 0, expires_at: '', max_uses: '', active: true };
    var ov = document.createElement('div'); ov.className = 'modal-ov';
    ov.innerHTML = '<div class="modal"><button class="modal__x" data-mx>✕</button>' +
      '<h3>' + (isNew ? 'Nouveau code promo' : 'Modifier le code') + '</h3>' +
      '<label class="field"><span>Code</span><input data-pf="code" value="' + esc(p.code) + '" placeholder="Ex. BIENVENUE10" style="text-transform:uppercase"></label>' +
      '<div class="form__row"><label class="field"><span>Type</span><select data-pf="kind"><option value="percent"' + (p.kind !== 'fixed' ? ' selected' : '') + '>Pourcentage (%)</option><option value="fixed"' + (p.kind === 'fixed' ? ' selected' : '') + '>Montant fixe (CHF)</option></select></label>' +
        '<label class="field"><span>Valeur</span><input data-pf="value" type="number" step="0.01" value="' + esc(p.value) + '"></label></div>' +
      '<div class="form__row"><label class="field"><span>Panier minimum (CHF)</span><input data-pf="min_amount" type="number" step="0.05" value="' + esc(p.min_amount || 0) + '"></label>' +
        '<label class="field"><span>Limite d\'utilisations</span><input data-pf="max_uses" type="number" value="' + esc(p.max_uses == null ? '' : p.max_uses) + '" placeholder="illimité"></label></div>' +
      '<label class="field"><span>Date d\'expiration (optionnel)</span><input data-pf="expires_at" type="date" value="' + esc(p.expires_at || '') + '"></label>' +
      '<div class="modal__checks"><label><input type="checkbox" data-pf="active"' + (p.active ? ' checked' : '') + '> Actif</label></div>' +
      '<div class="modal__foot">' + (isNew ? '' : '<button class="btn btn--ghost btn--sm pt-del" data-pdel>Supprimer</button>') + '<span style="flex:1"></span><button class="btn btn--gold" data-psave>' + (isNew ? 'Créer' : 'Enregistrer') + '</button></div></div>';
    document.body.appendChild(ov);
    function close() { ov.remove(); }
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.hasAttribute('data-mx')) close(); });
    ov.querySelector('[data-psave]').addEventListener('click', function () {
      var g = function (n) { var el = ov.querySelector('[data-pf="' + n + '"]'); if (!el) return ''; return el.type === 'checkbox' ? el.checked : el.value; };
      var fields = { code: g('code'), kind: g('kind'), value: g('value'), min_amount: g('min_amount'), max_uses: g('max_uses'), expires_at: g('expires_at'), active: g('active') };
      var btn = ov.querySelector('[data-psave]'); btn.disabled = true;
      var req = isNew ? api('POST', 'admin-promos', { action: 'create', fields: fields }) : api('POST', 'admin-promos', { action: 'update', id: p.id, fields: fields });
      req.then(function (r) { if (r && r.ok) { close(); showFlash(isNew ? 'Code créé.' : 'Code enregistré.', true); loadPromos(); } else { btn.disabled = false; showFlash((r && r.error) || 'Erreur.', false); } });
    });
    if (!isNew) ov.querySelector('[data-pdel]').addEventListener('click', function () { if (!confirm('Supprimer ce code ?')) return; api('POST', 'admin-promos', { action: 'delete', id: p.id }).then(function (r) { if (r && r.ok) { close(); showFlash('Code supprimé.', true); loadPromos(); } }); });
  }

  /* ========== COMMANDES (suivi par étapes) ========== */
  var STATUS = { pending: '⏳ En attente', paid: '✅ Payée', failed: '❌ Échec', cancelled: '🚫 Annulée' };
  var ORDERS = [], PROMOS = [];
  // Annuaire clients agrégé (commandes + comptes Mon Coffre + paniers) pour l'autocomplétion.
  var CONTACTS = null, CONTACTS_LOADING = false;
  function loadContacts(cb) {
    if (CONTACTS) { if (cb) cb(CONTACTS); return; }
    if (CONTACTS_LOADING) return;
    CONTACTS_LOADING = true;
    api('POST', 'admin-contacts', {}).then(function (r) {
      CONTACTS_LOADING = false;
      if (r && r.ok && Array.isArray(r.contacts)) { CONTACTS = r.contacts; if (cb) cb(CONTACTS); }
    }).catch(function () { CONTACTS_LOADING = false; });
  }
  // Étape de traitement d'une commande
  function orderStage(o) {
    if (o.payment_status === 'cancelled' || o.payment_status === 'failed') return 'archived';
    if (o.payment_status === 'pending') return 'validate';   // à valider (paiement)
    if (o.payment_status === 'paid' && !o.fulfilled_at) return 'ship'; // à livrer / remettre
    return 'done'; // payée + expédiée/remise
  }
  var STAGES = [
    { key: 'validate', label: '🕒 À valider', hint: 'Paiement à confirmer (TWINT, virement…)' },
    { key: 'ship', label: '📦 À livrer / remettre', hint: 'Payées, à expédier ou remettre en main propre' },
    { key: 'done', label: '✅ Terminées', hint: 'Payées et livrées', collapsed: true },
    { key: 'archived', label: '🚫 Annulées / échec', hint: '', collapsed: true },
  ];
  function orderCard(o) {
    var items = (o.order_items || []).map(function (i) { return esc(i.qty + '× ' + i.name); }).join('<br>');
    var stage = orderStage(o);
    var a = '';
    // Actions contextuelles selon l'étape
    if (stage === 'validate') {
      a += '<button class="btn btn--gold btn--sm" data-oset="paid" data-id="' + o.id + '">✓ Marquer payée</button>';
      if (o.email) a += '<button class="btn btn--ghost btn--sm" data-opaylink="' + o.id + '" title="Renvoyer au client un e-mail avec le lien de paiement en ligne">💳 Lien de paiement</button>';
      a += '<button class="btn btn--ghost btn--sm" data-oset="cancelled" data-id="' + o.id + '">Annuler</button>';
    } else if (stage === 'ship') {
      var lbl = o.shipping_mode === 'poste' ? '📦 Marquer expédiée' : '🏪 Marquer remise';
      a += '<button class="btn btn--gold btn--sm" data-ofulfill="1" data-id="' + o.id + '">' + lbl + '</button>';
      a += '<button class="btn btn--ghost btn--sm" data-oset="pending" data-id="' + o.id + '">↩ En attente</button>';
    } else if (stage === 'done') {
      a += '<button class="btn btn--ghost btn--sm" data-ofulfill="0" data-id="' + o.id + '">↩ Annuler l\'expédition</button>';
    } else { // archived
      a += '<button class="btn btn--gold btn--sm" data-oset="paid" data-id="' + o.id + '">✓ Marquer payée</button>';
      a += '<button class="btn btn--ghost btn--sm" data-oset="pending" data-id="' + o.id + '">↩ En attente</button>';
    }
    a += '<button class="btn btn--ghost btn--sm" data-oedit="' + o.id + '">✏️ Modifier</button>';
    if (o.email) a += '<button class="btn btn--ghost btn--sm" data-oresend="' + o.id + '">📧 Renvoyer</button>';
    if (o.shipping_mode === 'poste' && o.shipping_address) a += '<button class="btn btn--ghost btn--sm" data-olabel="' + o.id + '">🏷️ Étiquette' + (o.label_generated_at ? ' ↻' : '') + '</button>';
    var badge = STATUS[o.payment_status] || o.payment_status;
    if (o.fulfilled_at) badge += ' · ' + (o.shipping_mode === 'poste' ? '📦 Expédiée' : o.shipping_mode === 'boutique' ? '🏪 Vendue' : '🏪 Remise');
    return '<article class="ord ord--' + o.payment_status + (o.fulfilled_at ? ' ord--fulfilled' : '') + '">' +
      '<div class="ord__head"><label class="ord__sel" title="Sélectionner"><input type="checkbox" data-osel="' + o.id + '"' + (SELECTED_ORDERS[o.id] ? ' checked' : '') + '></label><b>' + esc(o.order_number) + '</b><span class="ord__status">' + badge + '</span></div>' +
      '<div class="ord__grid">' +
        '<div><span class="ord__k">Client</span>' + (o.email ? '<button class="linkbtn" data-oclient="' + esc(o.email) + '">' + esc(o.full_name) + '</button>' : esc(o.full_name)) + '<br>' + esc(o.email) + (o.phone ? '<br>' + esc(o.phone) : '') + '</div>' +
        '<div><span class="ord__k">Articles</span>' + (items || '–') + '</div>' +
        '<div><span class="ord__k">Canal</span>' + modeLabel(o.shipping_mode) + fmtAddr(o.shipping_address) + (o.tracking_number ? '<br><span class="ord__k">Suivi</span>' + esc(o.tracking_number) : '') + '<br><span class="ord__k">Paiement</span>' + payLabel(o.payment_method) + '</div>' +
        '<div><span class="ord__k">Total</span><b>' + chf(o.total) + '</b><br><span class="ord__date">' + frDate(o.created_at) + '</span></div>' +
      '</div>' + (o.note ? '<p class="ord__note">📝 ' + esc(o.note) + '</p>' : '') +
      '<div class="ord__actions">' + a + '</div></article>';
  }
  var ORDER_Q = '';
  var ORDER_FILTER = 'all';
  var ORDER_FROM = '', ORDER_TO = ''; // filtre par dates (côté serveur) pour voir tout l'historique
  var ORDER_LIMIT = 400;              // nb de commandes chargées (augmenté via « Charger plus »)
  var ORDER_MORE = false;             // vrai s'il reste probablement des commandes à charger
  var SELECTED_ORDERS = {};
  var ORDER_FILTERS = [
    { k: 'all', label: 'Toutes' },
    { k: 'validate', label: '🕒 À valider' },
    { k: 'ship', label: '📦 À livrer' },
    { k: 'done', label: '✅ Terminées' },
    { k: 'archived', label: '🚫 Annulées' },
  ];
  function orderToolbar() {
    return '<div class="ord-toolbar">' +
      '<input class="ord-search" data-osearch placeholder="🔎 Nom, e-mail ou n° de commande…" value="' + esc(ORDER_Q) + '">' +
      '<button class="btn btn--gold btn--sm" data-onew>➕ Nouvelle commande</button>' +
      '<button class="btn btn--ghost btn--sm" data-oclients>👤 Clients</button>' +
      '<button class="btn btn--ghost btn--sm" data-oexport title="Télécharger les commandes payées à expédier / remettre (CSV, ouvrable dans Excel)">⬇️ Export CSV (à livrer)</button>' +
      '<button class="btn btn--ghost btn--sm" data-oexportall title="Exporter TOUTES les commandes de la période affichée (CSV complet pour la comptabilité)">📊 Export complet</button>' +
      '</div>' +
      '<div class="ord-datefilter"><span class="ord__k">Période</span>' +
        '<label>Du <input type="date" data-ofrom value="' + esc(ORDER_FROM) + '"></label>' +
        '<label>Au <input type="date" data-oto value="' + esc(ORDER_TO) + '"></label>' +
        ((ORDER_FROM || ORDER_TO) ? '<button class="linkbtn" data-odatereset>Réinitialiser</button>' : '<span class="ord-datefilter__hint">laisse vide = commandes récentes</span>') +
      '</div>';
  }
  // Export CSV des commandes « à livrer » (payées, pas encore expédiées/remises)
  function csvCell(v) { v = (v == null ? '' : String(v)); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function exportShipCSV() {
    var rows = ORDERS.filter(function (o) { return orderStage(o) === 'ship'; });
    if (!rows.length) { showFlash('Aucune commande à livrer pour le moment. 👍', false); return; }
    var head = ['N° commande', 'Date', 'Client', 'Email', 'Téléphone', 'Mode', 'Adresse', 'NPA', 'Localité', 'Articles', 'Total CHF', 'Paiement', 'N° suivi', 'Note'];
    var lines = [head.map(csvCell).join(';')];
    rows.forEach(function (o) {
      var a = o.shipping_address || {};
      var poste = o.shipping_mode === 'poste';
      var addr = poste ? [a.rue, a.numero].filter(Boolean).join(' ') : 'Retrait en boutique';
      var items = (o.order_items || []).map(function (i) { return i.qty + '× ' + i.name; }).join(' ; ');
      var pay = o.payment_method === 'twint' ? 'TWINT' : o.payment_method === 'sumup' ? 'SumUp' : (o.payment_method || '');
      lines.push([
        o.order_number, frDate(o.created_at), o.full_name, o.email || '', o.phone || '',
        o.shipping_mode === 'boutique' ? 'Boutique' : poste ? 'Poste' : 'Retrait', addr, poste ? (a.npa || '') : '', poste ? (a.localite || '') : '',
        items, Number(o.total || 0).toFixed(2), pay, o.tracking_number || '', o.note || ''
      ].map(csvCell).join(';'));
    });
    var csv = '﻿' + lines.join('\r\n'); // BOM = accents corrects dans Excel
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    var stamp = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    var link = document.createElement('a');
    link.href = url; link.download = 'commandes-a-livrer_' + stamp + '.csv';
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showFlash('✅ ' + rows.length + ' commande(s) à livrer exportée(s) en CSV.', true);
  }
  function downloadCSV(filename, head, rows) {
    var lines = [head.map(csvCell).join(';')].concat(rows.map(function (r) { return r.map(csvCell).join(';'); }));
    var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a'); link.href = url; link.download = filename;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  // Export COMPLET : toutes les commandes de la période affichée (pour la comptabilité / suivi).
  function exportAllCSV() {
    showFlash('Préparation de l\'export complet…', true);
    api('GET', 'admin-orders' + orderQuery('limit=10000')).then(function (d) {
      if (!d || !d.ok || !d.orders) { showFlash('Erreur lors de l\'export.', false); return; }
      var rows = d.orders;
      if (!rows.length) { showFlash('Aucune commande sur cette période.', false); return; }
      var payPlain = function (pm) { return pm === 'twint' ? 'TWINT' : pm === 'sumup' ? 'Carte' : pm === 'especes' ? 'Espèces' : pm === 'manuel' ? 'Manuel' : (pm || ''); };
      var head = ['N° commande', 'Date', 'Statut', 'Client', 'Email', 'Téléphone', 'Canal', 'Adresse', 'NPA', 'Localité', 'Articles', 'Sous-total', 'Port', 'Remise', 'Total CHF', 'Encaissement', 'N° suivi', 'Note'];
      var data = rows.map(function (o) {
        var a = o.shipping_address || {};
        var poste = o.shipping_mode === 'poste';
        var addr = poste ? [a.rue, a.numero].filter(Boolean).join(' ') : (o.shipping_mode === 'boutique' ? 'Boutique' : 'Retrait');
        var items = (o.order_items || []).map(function (i) { return i.qty + '× ' + i.name; }).join(' ; ');
        return [
          o.order_number, frDate(o.created_at), (STATUS[o.payment_status] || o.payment_status), o.full_name, o.email || '', o.phone || '',
          o.shipping_mode === 'boutique' ? 'Boutique' : poste ? 'Poste' : 'Retrait', addr, poste ? (a.npa || '') : '', poste ? (a.localite || '') : '',
          items, Number(o.subtotal || 0).toFixed(2), Number(o.shipping_fee || 0).toFixed(2), Number(o.discount || 0).toFixed(2), Number(o.total || 0).toFixed(2),
          payPlain(o.payment_method), o.tracking_number || '', o.note || ''
        ];
      });
      var d2 = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
      var stamp = d2.getFullYear() + '-' + p(d2.getMonth() + 1) + '-' + p(d2.getDate());
      var suffix = (ORDER_FROM || ORDER_TO) ? ('_' + (ORDER_FROM || 'debut') + '_au_' + (ORDER_TO || stamp)) : '_toutes';
      downloadCSV('commandes' + suffix + '.csv', head, data);
      showFlash('✅ ' + rows.length + ' commande(s) exportée(s).', true);
    }).catch(function () { showFlash('Erreur réseau lors de l\'export.', false); });
  }
  // Import de l'historique WooCommerce (anciennes commandes) → Supabase, page par page.
  function importWooModal() {
    var ov = document.createElement('div'); ov.className = 'modal-ov';
    ov.innerHTML = '<div class="modal"><button class="modal__x" data-mx>✕</button>' +
      '<h3>📥 Importer l\'historique WooCommerce</h3>' +
      '<p class="seo-hint">Rapatrie les anciennes commandes (avant la refonte) dans ce back-office, avec leurs dates d\'origine. Rejouable : les commandes déjà importées sont ignorées.</p>' +
      '<details class="import-help"><summary>Comment obtenir la clé API (lecture seule) ?</summary>' +
        '<ol><li>Sur l\'ancien site : <b>WooCommerce → Réglages → Avancé → API REST</b></li>' +
        '<li><b>Ajouter une clé</b> : description « Import », droits <b>Lecture</b>, puis <b>Générer</b></li>' +
        '<li>Copie la <b>Clé client</b> (ck_…) et le <b>Secret client</b> (cs_…) ci-dessous</li></ol></details>' +
      '<label class="field"><span>URL de l\'ancien site</span><input data-wf="url" value="https://gestion.coffreadom.ch"></label>' +
      '<div class="form__row"><label class="field"><span>Clé client (ck_…)</span><input data-wf="key" autocomplete="off" placeholder="ck_…"></label>' +
        '<label class="field"><span>Secret client (cs_…)</span><input data-wf="secret" autocomplete="off" placeholder="cs_…"></label></div>' +
      '<div class="modal__foot"><span style="flex:1"></span><button class="btn btn--gold" data-wimport>Lancer l\'import</button></div>' +
      '<div class="import-log" data-wlog hidden></div>' +
      '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-mx]')) { ov.remove(); return; }
      if (!e.target.closest('[data-wimport]')) return;
      var g = function (n) { var el = ov.querySelector('[data-wf="' + n + '"]'); return el ? el.value.trim() : ''; };
      var wooUrl = g('url'), wooKey = g('key'), wooSecret = g('secret');
      if (!wooUrl || !wooKey || !wooSecret) { showFlash('URL + clé + secret requis.', false); return; }
      var btn = e.target.closest('[data-wimport]'); btn.disabled = true; btn.textContent = 'Import en cours…';
      var log = ov.querySelector('[data-wlog]'); log.hidden = false; log.innerHTML = '';
      var tot = { imported: 0, skipped: 0, failed: 0 };
      function addLog(msg) { var p = document.createElement('p'); p.textContent = msg; log.appendChild(p); log.scrollTop = log.scrollHeight; }
      function run(page) {
        api('POST', 'admin-import-woo', { wooUrl: wooUrl, wooKey: wooKey, wooSecret: wooSecret, page: page, perPage: 12 }).then(function (r) {
          if (!r || !r.ok) { addLog('❌ ' + ((r && r.error) || 'Erreur') + (r && r.detail ? ' · ' + r.detail : '')); btn.disabled = false; btn.textContent = 'Reprendre'; return; }
          tot.imported += r.imported; tot.skipped += r.skipped; tot.failed += r.failed;
          addLog('Page ' + r.page + '/' + r.totalPages + ' : ' + r.imported + ' importées, ' + r.skipped + ' déjà présentes' + (r.failed ? ', ' + r.failed + ' en échec' : ''));
          if (r.hasMore) { setTimeout(function () { run(page + 1); }, 300); }
          else {
            addLog('✅ Terminé : ' + tot.imported + ' importées, ' + tot.skipped + ' déjà présentes' + (tot.failed ? ', ' + tot.failed + ' en échec' : '') + '.');
            btn.textContent = 'Terminé'; showFlash('Import terminé : ' + tot.imported + ' commande(s) importée(s).', true); loadOrders();
          }
        }).catch(function () { addLog('❌ Erreur réseau, réessayez (« Reprendre »).'); btn.disabled = false; btn.textContent = 'Reprendre'; });
      }
      addLog('Démarrage de l\'import…');
      run(1);
    });
  }
  function bulkBar() {
    var n = Object.keys(SELECTED_ORDERS).length;
    return '<div class="ord-bulk" id="ord-bulk"' + (n ? '' : ' hidden') + '>' +
      '<b><span data-obulk-count>' + n + '</span> sélectionnée(s)</b>' +
      '<span class="ord-bulk__sep">Appliquer :</span>' +
      '<button class="btn btn--gold btn--sm" data-obulk="paid">✓ Payées</button>' +
      '<button class="btn btn--gold btn--sm" data-obulk="fulfill">📦 Livrées</button>' +
      '<button class="btn btn--ghost btn--sm" data-obulk="pending">🕒 En attente</button>' +
      '<button class="btn btn--ghost btn--sm" data-obulk="cancelled">🚫 Annuler</button>' +
      '<button class="linkbtn" data-obulk-clear>Désélectionner tout</button>' +
      '</div>';
  }
  function refreshBulkBar() {
    var bar = document.getElementById('ord-bulk'); if (!bar) return;
    var n = Object.keys(SELECTED_ORDERS).length;
    bar.hidden = n === 0;
    var c = bar.querySelector('[data-obulk-count]'); if (c) c.textContent = n;
  }
  function renderOrderBody() {
    var body = document.getElementById('ord-body'); if (!body) return;
    if (!ORDERS.length) { body.innerHTML = '<p class="empty">Aucune commande pour l\'instant.</p>'; return; }
    // Compteurs par état (sur tout le jeu de commandes)
    var cnt = { all: ORDERS.length, validate: 0, ship: 0, done: 0, archived: 0 };
    ORDERS.forEach(function (o) { cnt[orderStage(o)]++; });
    var chips = '<div class="ord-filters">' + ORDER_FILTERS.map(function (f) {
      return '<button class="ord-fbtn' + (ORDER_FILTER === f.k ? ' is-active' : '') + '" data-ofilter="' + f.k + '">' + f.label + ' <span>' + cnt[f.k] + '</span></button>';
    }).join('') + '</div>';

    var q = ORDER_Q.trim().toLowerCase();
    var list = ORDERS.filter(function (o) {
      if (!q) return true;
      return (o.order_number || '').toLowerCase().indexOf(q) !== -1
        || (o.full_name || '').toLowerCase().indexOf(q) !== -1
        || (o.email || '').toLowerCase().indexOf(q) !== -1
        || (o.phone || '').toLowerCase().indexOf(q) !== -1;
    });
    var groups = { validate: [], ship: [], done: [], archived: [] };
    list.forEach(function (o) { groups[orderStage(o)].push(o); });
    var stages = ORDER_FILTER === 'all' ? STAGES : STAGES.filter(function (s) { return s.key === ORDER_FILTER; });
    var sections = stages.map(function (s) {
      var g = groups[s.key];
      // En vue "Toutes" : étapes terminées/annulées masquées si vides. En vue filtrée : toujours affichée.
      if (ORDER_FILTER === 'all' && !g.length && s.collapsed) return '';
      var inner = g.length
        ? '<div class="ord-list">' + g.map(orderCard).join('') + '</div>'
        : '<p class="empty empty--sm">Aucune commande' + (q ? ' ne correspond à « ' + esc(ORDER_Q.trim()) + ' »' : ' à cette étape. 👍') + '</p>';
      return '<section class="ord-stage ord-stage--' + s.key + '">' +
        '<div class="ord-stage__head"><h3>' + s.label + ' <span class="ord-stage__n">' + g.length + '</span></h3>' +
        (s.hint ? '<p class="ord-stage__hint">' + s.hint + '</p>' : '') + '</div>' +
        inner + '</section>';
    }).join('');
    var more = ORDER_MORE
      ? '<div class="ord-loadmore"><button class="btn btn--ghost btn--sm" data-oloadmore>⬇️ Charger plus de commandes</button>' +
        '<span class="ord-datefilter__hint">' + ORDERS.length + ' commandes chargées · astuce : filtre par dates ou « 📊 Export complet » pour la compta</span></div>'
      : '';
    body.innerHTML = chips + bulkBar() + (sections || '<p class="empty">Aucune commande ne correspond à « ' + esc(ORDER_Q.trim()) + ' ».</p>') + more;
  }
  function bulkApply(kind) {
    var ids = Object.keys(SELECTED_ORDERS); if (!ids.length) return;
    var labels = { paid: 'Payées', fulfill: 'Livrées', pending: 'En attente', cancelled: 'Annulées' };
    if (!confirm('Appliquer « ' + labels[kind] + ' » à ' + ids.length + ' commande(s) ?')) return;
    var calls = ids.map(function (id) {
      return kind === 'fulfill'
        ? api('POST', 'admin-orders', { action: 'set-fulfillment', orderId: id, fulfilled: true })
        : api('POST', 'admin-orders', { action: 'set-status', orderId: id, status: kind });
    });
    Promise.all(calls).then(function (rs) {
      var ok = rs.filter(function (r) { return r && r.ok; }).length;
      SELECTED_ORDERS = {};
      showFlash(ok + ' commande(s) mises à jour.', ok > 0);
      loadOrders();
    }).catch(function () { SELECTED_ORDERS = {}; showFlash('Erreur lors de l\'application en lot.', false); loadOrders(); });
  }
  function orderQuery(extra) {
    var qp = [];
    if (ORDER_FROM) qp.push('from=' + encodeURIComponent(ORDER_FROM));
    if (ORDER_TO) qp.push('to=' + encodeURIComponent(ORDER_TO + 'T23:59:59'));
    if (extra) qp.push(extra);
    return qp.length ? '?' + qp.join('&') : '';
  }
  function loadOrders() {
    panels.orders.innerHTML = orderToolbar() + '<div id="ord-body"><p class="empty">Chargement…</p></div>';
    api('GET', 'admin-orders' + orderQuery('limit=' + ORDER_LIMIT)).then(function (d) {
      if (!d || !d.ok) { var b = document.getElementById('ord-body'); if (b) b.innerHTML = '<p class="empty">Erreur.</p>'; return; }
      ORDERS = d.orders || [];
      ORDER_MORE = ORDERS.length >= ORDER_LIMIT; // autant que demandé = il en reste probablement
      renderOrderBody();
    }).catch(function () {});
  }

  /* ===== Historique & dépenses par client ===== */
  function clientsAgg() {
    var map = {};
    ORDERS.forEach(function (o) {
      var k = (o.email || '').toLowerCase(); if (!k) return;
      var m = map[k] || (map[k] = { email: o.email, name: o.full_name, orders: 0, spent: 0, last: o.created_at, phone: o.phone });
      m.orders++;
      if (o.payment_status === 'paid') m.spent += Number(o.total || 0);
      if (o.created_at > m.last) { m.last = o.created_at; m.name = o.full_name; m.phone = o.phone; }
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.spent - a.spent; });
  }
  function clientsModal() {
    var rows = clientsAgg();
    var ov = document.createElement('div'); ov.className = 'modal-ov';
    ov.innerHTML = '<div class="modal modal--lg"><button class="modal__x" data-mx>✕</button>' +
      '<h3>👤 Clients <small class="seo-hint">' + rows.length + ' client' + (rows.length > 1 ? 's' : '') + ' · triés par dépenses</small></h3>' +
      (rows.length ? '<table class="cli-table"><thead><tr><th>Client</th><th>Commandes</th><th>Dépensé</th><th>Dernière</th></tr></thead><tbody>' +
        rows.map(function (m) {
          return '<tr><td><button class="linkbtn" data-oclient="' + esc(m.email) + '">' + esc(m.name || m.email) + '</button><br><small>' + esc(m.email) + '</small></td>' +
            '<td>' + m.orders + '</td><td><b>' + chf(m.spent) + '</b></td><td><small>' + frDate(m.last) + '</small></td></tr>';
        }).join('') + '</tbody></table>' : '<p class="empty">Aucun client avec e-mail pour l\'instant.</p>') +
      '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('[data-mx]')) ov.remove(); });
  }
  function clientModal(email) {
    var mine = ORDERS.filter(function (o) { return (o.email || '').toLowerCase() === String(email).toLowerCase(); })
      .sort(function (a, b) { return b.created_at < a.created_at ? -1 : 1; });
    if (!mine.length) return;
    var spent = mine.filter(function (o) { return o.payment_status === 'paid'; }).reduce(function (s, o) { return s + Number(o.total || 0); }, 0);
    var last = mine[0];
    var ov = document.createElement('div'); ov.className = 'modal-ov';
    ov.innerHTML = '<div class="modal modal--lg"><button class="modal__x" data-mx>✕</button>' +
      '<h3>' + esc(last.full_name || email) + '</h3>' +
      '<p class="seo-hint">' + esc(email) + (last.phone ? ' · ' + esc(last.phone) : '') + '</p>' +
      '<div class="cli-kpis"><div><b>' + mine.length + '</b><span>commande' + (mine.length > 1 ? 's' : '') + '</span></div>' +
        '<div><b>' + chf(spent) + '</b><span>dépensé (payé)</span></div>' +
        '<div><b>' + frDate(last.created_at) + '</b><span>dernière commande</span></div></div>' +
      '<table class="cli-table"><thead><tr><th>N°</th><th>Date</th><th>Statut</th><th>Total</th></tr></thead><tbody>' +
      mine.map(function (o) {
        return '<tr><td><b>' + esc(o.order_number) + '</b></td><td><small>' + frDate(o.created_at) + '</small></td>' +
          '<td>' + (STATUS[o.payment_status] || o.payment_status) + (o.fulfilled_at ? ' · ' + (o.shipping_mode === 'poste' ? '📦' : '🏪') : '') + '</td>' +
          '<td>' + chf(o.total) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('[data-mx]')) ov.remove(); });
  }

  /* ===== Création manuelle d'une commande ===== */
  function newOrderModal() {
    var picked = {}; // slug -> {name, price, qty}
    var ov = document.createElement('div'); ov.className = 'modal-ov';
    ov.innerHTML = '<div class="modal modal--lg"><button class="modal__x" data-mx>✕</button>' +
      '<h3>➕ Nouvelle commande</h3>' +
      '<label class="field"><span>Nom du client *</span><input data-nf="nom" placeholder="Prénom Nom"></label>' +
      '<div class="form__row"><label class="field"><span>E-mail</span><input data-nf="email" type="email" placeholder="client@exemple.ch"></label>' +
        '<label class="field"><span>Téléphone</span><input data-nf="telephone" placeholder="+41…"></label></div>' +
      '<label class="field"><span>Canal de vente</span><select data-nf="mode"><option value="boutique">🏪 Direct boutique (vente en magasin)</option><option value="retrait">🛍️ Retrait en magasin (commande en ligne)</option><option value="poste">📦 Livraison postale (expédition)</option></select></label>' +
      '<div data-naddr hidden>' +
        '<div class="form__row"><label class="field"><span>Rue</span><input data-na="rue"></label><label class="field"><span>N°</span><input data-na="numero"></label></div>' +
        '<div class="form__row"><label class="field"><span>NPA</span><input data-na="npa" inputmode="numeric" maxlength="4"></label><label class="field"><span>Localité</span><input data-na="localite"></label></div>' +
      '</div>' +
      '<div class="no-picker"><span class="ord__k">Articles</span>' +
        '<input class="ord-search" data-nsearch placeholder="🔎 Rechercher un produit du catalogue…">' +
        '<div class="no-results" data-nresults hidden></div>' +
        '<button type="button" class="btn btn--ghost btn--sm no-manual-btn" data-nmanual>➕ Article manuel (hors catalogue)</button>' +
        '<div class="no-cart" data-ncart><p class="empty empty--sm">Aucun article. Cherchez un produit ou ajoutez un article manuel.</p></div>' +
      '</div>' +
      '<div class="form__row"><label class="field"><span>Statut</span><select data-nf="status"><option value="pay-link">💳 Envoyer un lien de paiement au client</option><option value="paid">Déjà payée</option><option value="pending">En attente (sans e-mail)</option></select></label>' +
        '<div class="field field--check"><input type="checkbox" data-nf="sendEmail" checked aria-label="Envoyer un e-mail au client"><span class="field--check__txt">Envoyer un e-mail au client</span></div></div>' +
      '<p class="seo-hint" data-nstatus-hint>Le client recevra un e-mail avec un lien pour régler sa commande en ligne (TWINT ou carte).</p>' +
      '<label class="field" data-npay-wrap hidden><span>💰 Encaissement</span><select data-nf="paymethod"><option value="especes">💵 Espèces</option><option value="twint">📱 TWINT</option><option value="sumup">💳 Carte</option></select></label>' +
      '<p class="no-total">Total : <b data-ntotal>CHF 0.00</b> <small class="seo-hint" data-nship></small></p>' +
      '<div class="modal__foot"><span style="flex:1"></span><button class="btn btn--gold" data-ncreate>Créer la commande</button></div>' +
      '</div>';
    document.body.appendChild(ov);
    var results = ov.querySelector('[data-nresults]'), cartEl = ov.querySelector('[data-ncart]');
    var manual = []; // articles hors catalogue : [{ name, price, qty }]

    /* Autocomplétion client : dès les premières lettres (nom OU e-mail), on propose
       les clients connus et on remplit nom + e-mail + tél en un clic. La source est
       l'annuaire agrégé (commandes + comptes Mon Coffre + paniers) via admin-contacts ;
       en attendant son chargement, repli immédiat sur les commandes déjà chargées. */
    (function () {
      loadContacts(); // charge l'annuaire complet en arrière-plan (1re fois)
      function ordersClients() {
        var seen = {}, out = [];
        for (var i = 0; i < ORDERS.length; i++) {
          var o = ORDERS[i], em = (o.email || '').trim().toLowerCase();
          if (!em || seen[em]) continue; seen[em] = 1;
          out.push({ email: (o.email || '').trim(), name: o.full_name || '', phone: o.phone || '' });
        }
        return out;
      }
      function clients() { return (CONTACTS && CONTACTS.length) ? CONTACTS : ordersClients(); }
      function fill(c) {
        ov.querySelector('[data-nf="nom"]').value = c.name || '';
        ov.querySelector('[data-nf="email"]').value = c.email || '';
        var tel = ov.querySelector('[data-nf="telephone"]'); if (tel && c.phone) tel.value = c.phone;
      }
      function attach(input) {
        if (!input) return;
        input.setAttribute('autocomplete', 'off');
        input.parentNode.style.position = 'relative';
        var box = document.createElement('div'); box.className = 'ac-list'; box.hidden = true;
        input.parentNode.appendChild(box);
        function hide() { box.hidden = true; box.innerHTML = ''; box._list = null; }
        input.addEventListener('input', function () {
          var q = input.value.trim().toLowerCase();
          if (q.length < 1) { hide(); return; }
          var list = clients().filter(function (c) {
            return (c.name || '').toLowerCase().indexOf(q) !== -1 || (c.email || '').toLowerCase().indexOf(q) !== -1;
          }).slice(0, 6);
          if (!list.length) { hide(); return; }
          box._list = list;
          box.innerHTML = list.map(function (c, k) {
            return '<button type="button" class="ac-item" data-aci="' + k + '"><b>' + esc(c.name || c.email) + '</b>' +
              (c.email ? '<span>' + esc(c.email) + (c.phone ? ' · ' + esc(c.phone) : '') + '</span>' : '') + '</button>';
          }).join('');
          box.hidden = false;
        });
        box.addEventListener('mousedown', function (e) {
          var b = e.target.closest('[data-aci]'); if (!b || !box._list) return;
          e.preventDefault(); fill(box._list[+b.getAttribute('data-aci')]); hide();
        });
        input.addEventListener('blur', function () { setTimeout(hide, 150); });
      }
      attach(ov.querySelector('[data-nf="nom"]'));
      attach(ov.querySelector('[data-nf="email"]'));
    })();
    function shipFee() { return ov.querySelector('[data-nf="mode"]').value === 'poste' ? Number(SHIP_POSTE) : 0; }
    function subtotal() {
      var s = Object.keys(picked).reduce(function (a, k) { return a + picked[k].price * picked[k].qty; }, 0);
      return s + manual.reduce(function (a, m) { return a + (Number(m.price) || 0) * (Number(m.qty) || 0); }, 0);
    }
    function updateTotal() {
      ov.querySelector('[data-ntotal]').textContent = chf(subtotal() + shipFee());
      ov.querySelector('[data-nship]').textContent = shipFee() > 0 ? '(dont ' + chf(shipFee()) + ' de port)' : '';
    }
    function renderCart() {
      var catHtml = Object.keys(picked).map(function (k) {
        var it = picked[k];
        return '<div class="no-line"><span class="no-line__n">' + esc(it.name) + '</span>' +
          '<span class="no-line__p">' + (it.base && it.base > it.price ? '<s class="no-res__old">' + chf(it.base) + '</s> ' : '') + chf(it.price) + '</span>' +
          '<input class="no-qty" type="number" min="1" max="99" value="' + it.qty + '" data-nqty="' + esc(k) + '">' +
          '<button class="linkbtn" data-ndel="' + esc(k) + '">✕</button></div>';
      }).join('');
      var manHtml = manual.map(function (m, i) {
        return '<div class="no-line no-line--manual">' +
          '<input class="no-mname" type="text" placeholder="Nom de l\'article" value="' + esc(m.name || '') + '" data-nmname="' + i + '">' +
          '<input class="no-mprice" type="number" min="0" step="0.05" placeholder="Prix" value="' + (m.price === '' || m.price == null ? '' : m.price) + '" data-nmprice="' + i + '">' +
          '<input class="no-qty" type="number" min="1" max="99" value="' + (m.qty || 1) + '" data-nmqty="' + i + '">' +
          '<button class="linkbtn" data-nmdel="' + i + '">✕</button></div>';
      }).join('');
      cartEl.innerHTML = (catHtml + manHtml) || '<p class="empty empty--sm">Aucun article. Cherchez un produit ou ajoutez un article manuel.</p>';
      updateTotal();
    }
    function renderResults(q) {
      q = (q || '').trim().toLowerCase();
      if (!q) { results.hidden = true; results.innerHTML = ''; return; }
      var list = PRODUCTS.filter(function (p) { return (p.name || '').toLowerCase().indexOf(q) !== -1; }).slice(0, 8);
      results.hidden = false;
      results.innerHTML = list.length ? list.map(function (p) {
        return '<button class="no-res" data-nadd="' + esc(p.slug) + '"><span>' + esc(p.name) + '</span><b>' +
          (isPromo(p) ? '<s class="no-res__old">' + chf(p.price) + '</s> ' : '') + chf(effPrice(p)) + '</b></button>';
      }).join('') : '<p class="empty empty--sm">Aucun produit.</p>';
    }
    var modeSel = ov.querySelector('[data-nf="mode"]');
    var statusSel = ov.querySelector('[data-nf="status"]'), statusHint = ov.querySelector('[data-nstatus-hint]');
    function syncStatusHint() {
      var v = statusSel.value, m = modeSel.value;
      statusHint.textContent = v === 'pay-link'
        ? 'Le client recevra un e-mail avec un lien pour régler sa commande en ligne (TWINT ou carte). E-mail obligatoire.'
        : v === 'paid'
          ? (m === 'boutique' ? 'Vente payée au comptoir : encaissée et remise au client immédiatement.' : 'Commande marquée payée : le client reçoit la confirmation (si « Envoyer un e-mail » est coché).')
          : 'Commande en attente : aucun e-mail envoyé, à valider vous-même plus tard.';
    }
    modeSel.addEventListener('change', function (e) {
      var m = e.target.value;
      ov.querySelector('[data-naddr]').hidden = m !== 'poste';
      ov.querySelector('[data-npay-wrap]').hidden = m !== 'boutique'; // encaissement : ventes comptoir uniquement
      statusSel.value = (m === 'boutique') ? 'paid' : 'pay-link'; // comptoir = payé sur place ; en ligne = lien de paiement
      syncStatusHint();
      renderCart();
    });
    ov.querySelector('[data-nsearch]').addEventListener('input', function (e) { renderResults(e.target.value); });
    // Édition en direct des quantités et des articles manuels (sans re-render, pour garder le focus)
    ov.addEventListener('input', function (e) {
      var q = e.target.closest('[data-nqty]');
      if (q) { var k = q.getAttribute('data-nqty'); if (picked[k]) { picked[k].qty = Math.max(1, Math.min(99, parseInt(q.value, 10) || 1)); updateTotal(); } return; }
      var mn = e.target.closest('[data-nmname]'); if (mn) { manual[+mn.getAttribute('data-nmname')].name = mn.value; return; }
      var mp = e.target.closest('[data-nmprice]'); if (mp) { manual[+mp.getAttribute('data-nmprice')].price = mp.value; updateTotal(); return; }
      var mq = e.target.closest('[data-nmqty]'); if (mq) { manual[+mq.getAttribute('data-nmqty')].qty = Math.max(1, Math.min(99, parseInt(mq.value, 10) || 1)); updateTotal(); return; }
    });
    statusSel.value = (modeSel.value === 'boutique') ? 'paid' : 'pay-link'; // état initial cohérent avec le canal par défaut
    ov.querySelector('[data-npay-wrap]').hidden = modeSel.value !== 'boutique';
    statusSel.addEventListener('change', syncStatusHint); syncStatusHint();
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-mx]')) { ov.remove(); return; }
      var add = e.target.closest('[data-nadd]');
      if (add) {
        var slug = add.getAttribute('data-nadd'); var p = PRODUCTS.filter(function (x) { return x.slug === slug; })[0];
        if (p) { if (picked[slug]) picked[slug].qty++; else picked[slug] = { name: p.name, price: effPrice(p), base: isPromo(p) ? Number(p.price) : null, qty: 1 }; renderCart(); }
        ov.querySelector('[data-nsearch]').value = ''; results.hidden = true; results.innerHTML = ''; return;
      }
      var del = e.target.closest('[data-ndel]');
      if (del) { delete picked[del.getAttribute('data-ndel')]; renderCart(); return; }
      if (e.target.closest('[data-nmanual]')) {
        manual.push({ name: '', price: '', qty: 1 }); renderCart();
        var inp = cartEl.querySelector('.no-line--manual:last-child .no-mname'); if (inp) inp.focus();
        return;
      }
      var mdel = e.target.closest('[data-nmdel]');
      if (mdel) { manual.splice(+mdel.getAttribute('data-nmdel'), 1); renderCart(); return; }
      if (e.target.closest('[data-ncreate]')) {
        var g = function (n) { var el = ov.querySelector('[data-nf="' + n + '"]'); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };
        var mode = g('mode');
        var customer = { nom: g('nom'), email: g('email'), telephone: g('telephone'), mode: mode };
        if (mode === 'poste') { var ga = function (n) { var el = ov.querySelector('[data-na="' + n + '"]'); return el ? el.value.trim() : ''; }; customer.rue = ga('rue'); customer.numero = ga('numero'); customer.npa = ga('npa'); customer.localite = ga('localite'); }
        var items = Object.keys(picked).map(function (k) { return { slug: k, qty: picked[k].qty }; });
        manual.forEach(function (m) {
          var nm = (m.name || '').trim();
          if (nm) items.push({ name: nm, price: Math.max(0, Number(m.price) || 0), qty: Math.max(1, parseInt(m.qty, 10) || 1) });
        });
        if (!customer.nom && mode !== 'boutique') { showFlash('Nom du client requis.', false); return; }
        if (!items.length) { showFlash('Ajoutez au moins un article.', false); return; }
        var btn = ov.querySelector('[data-ncreate]'); btn.disabled = true; btn.textContent = 'Création…';
        api('POST', 'admin-orders', { action: 'create-manual', customer: customer, items: items, status: g('status'), sendEmail: g('sendEmail'), paymethod: g('paymethod') }).then(function (r) {
          if (r && r.ok) { ov.remove(); showFlash(r.payLinkSent ? ('Commande ' + r.orderNumber + ' créée · 💳 lien de paiement envoyé ✅') : ('Commande ' + r.orderNumber + ' créée ✅'), true); loadOrders(); }
          else { btn.disabled = false; btn.textContent = 'Créer la commande'; showFlash((r && r.error) || 'Erreur.', false); }
        }).catch(function () { btn.disabled = false; btn.textContent = 'Créer la commande'; });
        return;
      }
    });
    renderCart();
    if (!PRODUCTS.length) api('GET', 'admin-products').then(function (d) { if (d && d.ok) { PRODUCTS = d.products || []; CATEGORIES = d.categories || CATEGORIES; } });
  }

  function orderModal(o) {
    var a = o.shipping_address || {};
    var isPoste = o.shipping_mode === 'poste';
    var items = []; // { product_slug, name, unit_price, qty }
    var ov = document.createElement('div');
    ov.className = 'modal-ov';
    ov.innerHTML =
      '<div class="modal modal--lg"><button class="modal__x" data-mx>✕</button>' +
        '<h3>Modifier la commande ' + esc(o.order_number) + '</h3>' +
        '<label class="field"><span>Nom du client</span><input data-of="full_name" value="' + esc(o.full_name || '') + '"></label>' +
        '<div class="form__row"><label class="field"><span>E-mail</span><input data-of="email" type="email" value="' + esc(o.email || '') + '"></label>' +
          '<label class="field"><span>Téléphone</span><input data-of="phone" value="' + esc(o.phone || '') + '"></label></div>' +
        '<label class="field"><span>Canal</span><select data-of="shipping_mode"><option value="boutique"' + (o.shipping_mode === 'boutique' ? ' selected' : '') + '>🏪 Direct boutique</option><option value="retrait"' + (o.shipping_mode === 'retrait' || !o.shipping_mode ? ' selected' : '') + '>🛍️ Retrait en magasin</option><option value="poste"' + (isPoste ? ' selected' : '') + '>📦 Livraison postale</option></select></label>' +
        '<div data-oaddr' + (isPoste ? '' : ' hidden') + '>' +
          '<div class="form__row"><label class="field"><span>Rue</span><input data-oa="rue" value="' + esc(a.rue || '') + '"></label>' +
            '<label class="field"><span>N°</span><input data-oa="numero" value="' + esc(a.numero || '') + '"></label></div>' +
          '<div class="form__row"><label class="field"><span>NPA</span><input data-oa="npa" inputmode="numeric" maxlength="4" value="' + esc(a.npa || '') + '"></label>' +
            '<label class="field"><span>Localité</span><input data-oa="localite" value="' + esc(a.localite || '') + '"></label></div>' +
        '</div>' +
        '<div class="field"><span>Articles</span><div data-oitems><p class="empty">Chargement…</p></div></div>' +
        '<div class="ord-add"><select data-oaddsel><option value="">— Ajouter un produit —</option></select>' +
          '<button type="button" class="btn btn--ghost btn--sm" data-oaddprod>+ Produit</button>' +
          '<button type="button" class="btn btn--ghost btn--sm" data-oaddfree>+ Ligne libre</button></div>' +
        '<div class="form__row"><label class="field"><span>Frais de port (CHF)</span><input data-oship type="number" step="0.05" min="0" value="' + (Number(o.shipping_fee) || 0) + '"></label>' +
          '<label class="field"><span>Remise (CHF)</span><input data-odisc type="number" step="0.05" min="0" value="' + (Number(o.discount) || 0) + '"></label></div>' +
        '<div class="ord-tot" data-ototals></div>' +
        '<label class="field"><span>Note interne</span><textarea data-of="note" rows="2">' + esc(o.note || '') + '</textarea></label>' +
        '<div class="modal__foot"><span style="flex:1"></span><button class="btn btn--gold" data-osave>Enregistrer</button></div>' +
      '</div>';
    document.body.appendChild(ov);
    function close() { ov.remove(); }
    function g(n) { var el = ov.querySelector('[data-of="' + n + '"]'); return el ? el.value : ''; }

    function renderItems() {
      var box = ov.querySelector('[data-oitems]');
      if (!items.length) { box.innerHTML = '<p class="empty">Aucun article — ajoutez-en un ci-dessous.</p>'; renderTotals(); return; }
      box.innerHTML = '<table class="rc-table ord-items"><thead><tr><th>Article</th><th>PU</th><th>Qté</th><th class="rc-num">Total</th><th></th></tr></thead><tbody>' +
        items.map(function (it, i) {
          var nameCell = it.product_slug ? esc(it.name) : '<input data-oi="name" data-i="' + i + '" value="' + esc(it.name) + '">';
          return '<tr><td>' + nameCell + (it.product_slug ? '' : ' <em class="seo-hint">libre</em>') + '</td>' +
            '<td><input data-oi="unit_price" data-i="' + i + '" type="number" step="0.05" min="0" value="' + (Number(it.unit_price) || 0) + '"></td>' +
            '<td><input data-oi="qty" data-i="' + i + '" type="number" step="1" min="1" value="' + (parseInt(it.qty, 10) || 1) + '"></td>' +
            '<td class="rc-num ord-items__lt">' + chf((Number(it.unit_price) || 0) * (parseInt(it.qty, 10) || 0)) + '</td>' +
            '<td><button type="button" class="rc-rm" data-orm="' + i + '" title="Retirer">✕</button></td></tr>';
        }).join('') + '</tbody></table>';
      renderTotals();
    }
    function renderTotals() {
      var sub = items.reduce(function (s, it) { return s + (Number(it.unit_price) || 0) * (parseInt(it.qty, 10) || 0); }, 0);
      sub = Math.round(sub * 100) / 100;
      var ship = Number(ov.querySelector('[data-oship]').value) || 0;
      var disc = Number(ov.querySelector('[data-odisc]').value) || 0;
      var tot = Math.max(0, Math.round((sub + ship - disc) * 100) / 100);
      ov.querySelector('[data-ototals]').innerHTML =
        '<div><span>Sous-total</span><b>' + chf(sub) + '</b></div>' +
        (disc > 0 ? '<div><span>Remise</span><b>− ' + chf(disc) + '</b></div>' : '') +
        '<div><span>Port</span><b>' + chf(ship) + '</b></div>' +
        '<div class="ord-tot__main"><span>Total</span><b>' + chf(tot) + '</b></div>';
    }

    // Charge les articles (avec slug) de la commande.
    api('POST', 'admin-orders', { action: 'get-items', orderId: o.id }).then(function (d) {
      items = ((d && d.ok && d.items) || []).map(function (it) { return { product_slug: it.product_slug || null, name: it.name || '', unit_price: Number(it.unit_price) || 0, qty: Math.max(1, parseInt(it.qty, 10) || 1) }; });
      renderItems();
    }).catch(function () { ov.querySelector('[data-oitems]').innerHTML = '<p class="empty">Erreur de chargement des articles.</p>'; });

    // Remplit le sélecteur de produits.
    (function () {
      function fill() {
        var sel = ov.querySelector('[data-oaddsel]'); if (!sel) return;
        sel.innerHTML = '<option value="">— Ajouter un produit —</option>' + PRODUCTS.slice().sort(function (x, y) { return (x.name || '').localeCompare(y.name || ''); }).map(function (p) { return '<option value="' + esc(p.slug) + '">' + esc(p.name) + ' (' + chf(effPrice(p)) + (isPromo(p) ? ' promo' : '') + ')</option>'; }).join('');
      }
      if (PRODUCTS.length) fill();
      else api('GET', 'admin-products').then(function (d) { if (d && d.ok) { PRODUCTS = d.products || []; CATEGORIES = d.categories || CATEGORIES; } fill(); }).catch(function () {});
    })();

    ov.addEventListener('input', function (e) {
      var f = e.target.closest('[data-oi]');
      if (f) {
        var i = parseInt(f.getAttribute('data-i'), 10);
        if (items[i]) {
          items[i][f.getAttribute('data-oi')] = f.value;
          var tr = f.closest('tr'); var lt = tr && tr.querySelector('.ord-items__lt');
          if (lt) lt.textContent = chf((Number(items[i].unit_price) || 0) * (parseInt(items[i].qty, 10) || 0));
          renderTotals();
        }
        return;
      }
      if (e.target.closest('[data-oship]') || e.target.closest('[data-odisc]')) renderTotals();
    });
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.hasAttribute('data-mx')) { close(); return; }
      var rm = e.target.closest('[data-orm]'); if (rm) { items.splice(parseInt(rm.getAttribute('data-orm'), 10), 1); renderItems(); return; }
      if (e.target.closest('[data-oaddprod]')) {
        var sel = ov.querySelector('[data-oaddsel]'); var slug = sel.value; if (!slug) return;
        var p = PRODUCTS.filter(function (x) { return x.slug === slug; })[0];
        if (p) { items.push({ product_slug: p.slug, name: p.name, unit_price: effPrice(p) || 0, qty: 1 }); sel.value = ''; renderItems(); }
        return;
      }
      if (e.target.closest('[data-oaddfree]')) { items.push({ product_slug: null, name: 'Article', unit_price: 0, qty: 1 }); renderItems(); return; }
    });
    ov.querySelector('[data-of="shipping_mode"]').addEventListener('change', function (e) { ov.querySelector('[data-oaddr]').hidden = e.target.value !== 'poste'; });

    ov.querySelector('[data-osave]').addEventListener('click', function () {
      if (!items.length) { showFlash('La commande doit garder au moins un article.', false); return; }
      var fields = {
        full_name: g('full_name'), email: g('email'), phone: g('phone'), shipping_mode: g('shipping_mode'), note: g('note'),
        items: items.map(function (it) { return { product_slug: it.product_slug, name: it.name, unit_price: Number(it.unit_price) || 0, qty: parseInt(it.qty, 10) || 1 }; }),
        shipping_fee: Number(ov.querySelector('[data-oship]').value) || 0,
        discount: Number(ov.querySelector('[data-odisc]').value) || 0,
      };
      if (fields.shipping_mode === 'poste') {
        var ga = function (n) { var el = ov.querySelector('[data-oa="' + n + '"]'); return el ? el.value.trim() : ''; };
        fields.shipping_address = { rue: ga('rue'), numero: ga('numero'), npa: ga('npa'), localite: ga('localite') };
      } else { fields.shipping_address = null; }
      var btn = ov.querySelector('[data-osave]'); btn.disabled = true; btn.textContent = 'Enregistrement…';
      api('POST', 'admin-orders', { action: 'update-order', orderId: o.id, fields: fields }).then(function (r) {
        if (r && r.ok) { close(); showFlash('Commande mise à jour.', true); loadOrders(); }
        else { btn.disabled = false; btn.textContent = 'Enregistrer'; showFlash((r && r.error) || 'Erreur.', false); }
      }).catch(function () { btn.disabled = false; btn.textContent = 'Enregistrer'; });
    });
  }

  /* ===== Étiquettes La Poste ===== */
  function pdfBlobUrl(b64) {
    var bin = atob(b64), len = bin.length, bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  }
  function u8ToB64(u8) { var s = '', CH = 0x8000; for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); }
  function loadPdfLib() {
    return new Promise(function (res, rej) {
      if (window.PDFLib) return res(window.PDFLib);
      var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
      s.onload = function () { res(window.PDFLib); }; s.onerror = function () { rej(new Error('Chargement de l\'outil PDF échoué.')); };
      document.head.appendChild(s);
    });
  }
  // Compose une page A4 avec l'étiquette A6 (paysage) pivotée dans la case choisie (1-4).
  async function composeA4(a6b64, quad) {
    var P = await loadPdfLib();
    var bin = atob(a6b64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    var doc = await P.PDFDocument.create();
    var A4W = 595.28, A4H = 841.89;
    var page = doc.addPage([A4W, A4H]);
    var em = (await doc.embedPdf(u8))[0];
    var w = em.width, h = em.height; // étiquette paysage (~419 x 298)
    var slotW = A4W / 2, slotH = A4H / 2;
    var slots = { 1: [0, slotH], 2: [slotW, slotH], 3: [0, 0], 4: [slotW, 0] };
    var pos = slots[quad] || slots[1], sx = pos[0], sy = pos[1];
    var scale = Math.min(slotW / h, slotH / w) * 0.97; // pivotée 90° pour tenir dans la case portrait
    var dw = h * scale, dh = w * scale;             // empreinte après rotation
    var ox = sx + (slotW - dw) / 2, oy = sy + (slotH - dh) / 2; // centrée dans la case
    page.drawPage(em, { x: ox + dw, y: oy, xScale: scale, yScale: scale, rotate: P.degrees(90) });
    return u8ToB64(await doc.save());
  }
  function labelModal(o) {
    var x = o.shipping_address || {};
    var addr = [[x.rue, x.numero].filter(Boolean).join(' '), [x.npa, x.localite].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    var has = !!o.label_generated_at;
    var lastUrl = null, lastA6 = null, lastTracking = null, sheetMode = false, quad = 1;
    var ov = document.createElement('div'); ov.className = 'modal-ov';
    ov.innerHTML = '<div class="modal"><button class="modal__x" data-mx>✕</button>' +
      '<h3>🏷️ Étiquette La Poste, ' + esc(o.order_number) + '</h3>' +
      '<p class="seo-hint">' + esc(o.full_name || '') + (addr ? ' · ' + esc(addr) : '') + '</p>' +
      (o.tracking_number ? '<p class="lbl-track">Dernier n° de suivi : <b>' + esc(o.tracking_number) + '</b></p>' : '') +
      '<div class="form__row"><label class="field"><span>Produit</span><select data-lf="product"><option value="ECO">PostPac Economy (éco)</option><option value="PRI">PostPac Priority (rapide)</option></select></label>' +
        '<label class="field"><span>Poids (g)</span><input data-lf="weight" type="number" min="1" step="50" value="1000"></label></div>' +
      '<label class="field field--check"><input type="checkbox" data-lf="signature"><span>✍️ Remise contre signature</span></label>' +
      '<label class="field field--check"><input type="checkbox" data-lsheet><span>🖨️ Feuille A4 pré-découpée (4 cases A6), imprimer dans une case</span></label>' +
      '<div class="lbl-quad" data-lquadwrap hidden><span class="ord__k">Case à utiliser</span>' +
        '<div class="lbl-quad-grid">' +
          '<button type="button" class="lbl-quad-btn is-active" data-lquad="1">1 · haut-gauche</button>' +
          '<button type="button" class="lbl-quad-btn" data-lquad="2">2 · haut-droite</button>' +
          '<button type="button" class="lbl-quad-btn" data-lquad="3">3 · bas-gauche</button>' +
          '<button type="button" class="lbl-quad-btn" data-lquad="4">4 · bas-droite</button>' +
        '</div></div>' +
      '<div class="lbl-result" data-lresult hidden></div>' +
      '<div class="modal__foot">' +
        (has ? '<button class="btn btn--ghost btn--sm" data-lreprint>↻ Réimprimer la dernière</button>' : '') +
        '<span style="flex:1"></span>' +
        '<button class="btn btn--gold" data-lgen>' + (has ? 'Générer une nouvelle' : 'Générer l\'étiquette') + '</button>' +
      '</div>' +
      '<p class="seo-hint"><button class="linkbtn" data-ldiag>🔧 Tester la connexion La Poste</button> · l\'étiquette s\'affiche ici, prête à imprimer.</p>' +
      '</div>';
    document.body.appendChild(ov);
    var result = ov.querySelector('[data-lresult]');
    function showResult(html, ok) { result.hidden = false; result.className = 'lbl-result ' + (ok ? 'is-ok' : 'is-err'); result.innerHTML = html; }
    function paint() {
      showResult('✅ Étiquette prête' + (lastTracking ? ' · suivi <b>' + esc(lastTracking) + '</b>' : '') + (sheetMode ? ' · <b>Feuille A4, case ' + quad + '</b>' : '') +
        '<iframe class="lbl-pdf" src="' + lastUrl + '" title="Étiquette La Poste"></iframe>' +
        '<div class="lbl-actions"><button class="btn btn--gold btn--sm" data-lopen>📄 Ouvrir / imprimer</button> ' +
        '<button class="btn btn--ghost btn--sm" data-ldl>⬇️ Télécharger le PDF</button></div>', true);
    }
    function render() {
      if (!lastA6) return;
      var chain = sheetMode ? composeA4(lastA6, quad) : Promise.resolve(lastA6);
      showResult('⏳ Préparation…', true);
      chain.then(function (b64) {
        if (lastUrl) { try { URL.revokeObjectURL(lastUrl); } catch (e) { /* ignore */ } }
        lastUrl = pdfBlobUrl(b64); paint();
      }).catch(function (e) { showResult('❌ ' + esc(e.message || 'Composition A4 impossible.'), false); });
    }
    function onLabel(r) {
      if (r && r.ok && r.pdf) { lastA6 = r.pdf; lastTracking = r.tracking || null; render(); }
      else showResult('❌ ' + esc((r && r.error) || 'Erreur inconnue.'), false);
    }
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-mx]')) { if (lastUrl) { try { URL.revokeObjectURL(lastUrl); } catch (er) { /* ignore */ } } ov.remove(); return; }
      var sw = e.target.closest('[data-lsheet]');
      if (sw) { sheetMode = sw.checked; ov.querySelector('[data-lquadwrap]').hidden = !sheetMode; if (lastA6) render(); return; }
      var qb = e.target.closest('[data-lquad]');
      if (qb) { quad = parseInt(qb.getAttribute('data-lquad'), 10) || 1; ov.querySelectorAll('[data-lquad]').forEach(function (b) { b.classList.toggle('is-active', b === qb); }); if (lastA6 && sheetMode) render(); return; }
      if (e.target.closest('[data-lopen]')) { if (lastUrl) window.open(lastUrl, '_blank'); return; }
      if (e.target.closest('[data-ldl]')) { if (lastUrl) { var a = document.createElement('a'); a.href = lastUrl; a.download = o.order_number + (sheetMode ? '-A4-case' + quad : '') + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); } return; }
      if (e.target.closest('[data-ldiag]')) {
        var d = e.target.closest('[data-ldiag]'); d.disabled = true; var dt = d.textContent; d.textContent = 'Test en cours…';
        api('POST', 'admin-label', { action: 'diag' }).then(function (r) {
          d.disabled = false; d.textContent = dt;
          if (r && r.ok && r.diag) {
            var c = r.diag.config || {};
            showResult('Clés : ID ' + (c.clientId ? '✅' : '❌') + ' · Secret ' + (c.secret ? '✅' : '❌') + ' · Licence ' + (c.licence ? '✅' : '❌') +
              '<br>Connexion La Poste : ' + (r.diag.auth === 'ok' ? '✅ OK' : '❌ ' + esc(String(r.diag.auth))), r.diag.auth === 'ok');
          } else showResult('❌ ' + esc((r && r.error) || 'Diagnostic indisponible.'), false);
        }).catch(function () { d.disabled = false; d.textContent = dt; showResult('❌ Erreur réseau.', false); });
        return;
      }
      if (e.target.closest('[data-lreprint]')) {
        var b = e.target.closest('[data-lreprint]'); b.disabled = true; var bt = b.textContent; b.textContent = '…';
        api('POST', 'admin-label', { action: 'reprint', orderId: o.id }).then(function (r) { b.disabled = false; b.textContent = bt; onLabel(r); })
          .catch(function () { b.disabled = false; b.textContent = bt; showResult('❌ Erreur réseau.', false); });
        return;
      }
      if (e.target.closest('[data-lgen]')) {
        var g = function (n) { var el = ov.querySelector('[data-lf="' + n + '"]'); return el ? el.value : ''; };
        var btn = e.target.closest('[data-lgen]'); btn.disabled = true; var gt = btn.textContent; btn.textContent = 'Génération…';
        var sigEl = ov.querySelector('[data-lf="signature"]');
        api('POST', 'admin-label', { action: 'generate', orderId: o.id, product: g('product'), weight: g('weight'), signature: sigEl ? sigEl.checked : false, force: true }).then(function (r) {
          btn.disabled = false; btn.textContent = gt; onLabel(r); if (r && r.ok) loadOrders();
        }).catch(function () { btn.disabled = false; btn.textContent = gt; showResult('❌ Erreur réseau.', false); });
        return;
      }
    });
  }

  /* ========== PRODUITS ========== */
  var PRODUCTS = [], CATEGORIES = [], SELECTED = {};
  function catName(slug) { var c = CATEGORIES.filter(function (x) { return x.slug === slug; })[0]; return c ? c.name : slug; }
  function loadProducts() {
    panels.products.innerHTML = '<p class="empty">Chargement…</p>';
    api('GET', 'admin-products').then(function (d) {
      if (!d || !d.ok) { panels.products.innerHTML = '<p class="empty">Erreur.</p>'; return; }
      PRODUCTS = d.products; CATEGORIES = d.categories; SELECTED = {};
      renderProducts();
    }).catch(function () {});
  }
  var pFilter = { name: '', cat: '' };
  var pGroup = false;
  function descendants(slug) { var set = [slug]; (function w(s) { CATEGORIES.filter(function (c) { return c.parent === s; }).forEach(function (c) { set.push(c.slug); w(c.slug); }); })(slug); return set; }
  function productRow(p) {
    var img = p.image ? (/^https?:/.test(p.image) ? p.image : '/' + p.image) : '';
    return '<tr data-slug="' + esc(p.slug) + '">' +
      '<td><input type="checkbox" data-psel="' + esc(p.slug) + '"' + (SELECTED[p.slug] ? ' checked' : '') + '></td>' +
      '<td class="pt-thumb">' + (img ? '<img src="' + esc(img) + '" alt="">' : '<span class="pt-noimg">–</span>') + '</td>' +
      '<td class="pt-name">' + esc(p.name) + '<small>' + esc(catName(p.category)) + '</small></td>' +
      '<td class="pt-price">' + chf(p.price) + '</td>' +
      '<td>' + (p.stock_qty == null ? '–' : p.stock_qty) + '</td>' +
      '<td><label class="tgl tgl--on"' + (p.in_stock ? '' : ' title="Sans stock, ajoutez une quantité pour le mettre en ligne"') + '><input type="checkbox" data-ptoggle="visible" data-slug="' + esc(p.slug) + '"' + ((p.visible !== false && p.in_stock) ? ' checked' : '') + (p.in_stock ? '' : ' disabled') + '><span></span></label></td>' +
      '<td class="pt-act"><button class="linkbtn" data-pedit="' + esc(p.slug) + '">Éditer</button></td>' +
    '</tr>';
  }
  function renderProducts() {
    var q = pFilter.name.toLowerCase();
    var catSet = pFilter.cat ? descendants(pFilter.cat) : null;
    var list = PRODUCTS.filter(function (p) { return (!q || (p.name || '').toLowerCase().indexOf(q) !== -1) && (!catSet || catSet.indexOf(p.category) !== -1); });
    var selCount = Object.keys(SELECTED).filter(function (k) { return SELECTED[k]; }).length;
    var rows;
    if (pGroup) {
      var byCat = {};
      list.forEach(function (p) { (byCat[p.category] = byCat[p.category] || []).push(p); });
      rows = Object.keys(byCat).sort(function (a, b) { return catName(a).localeCompare(catName(b)); }).map(function (cat) {
        return '<tr class="pt-group"><td colspan="7">' + esc(catName(cat) || '(sans catégorie)') + ' <small>' + byCat[cat].length + '</small></td></tr>' + byCat[cat].map(productRow).join('');
      }).join('');
    } else {
      rows = list.map(productRow).join('');
    }
    panels.products.innerHTML =
      '<div class="pt-bar">' +
        '<input type="search" class="pt-search" placeholder="🔍 Filtrer par nom…" value="' + esc(pFilter.name) + '">' +
        '<select class="pt-catfilter"><option value="">Toutes les catégories</option>' + categoryOptions(pFilter.cat) + '</select>' +
        '<label class="pt-grouptgl"><input type="checkbox" class="pt-group-cb"' + (pGroup ? ' checked' : '') + '> Grouper par catégorie</label>' +
        '<span class="pt-count">' + list.length + ' produits</span>' +
        '<button class="btn btn--gold btn--sm" data-padd>+ Ajouter un produit</button>' +
      '</div>' +
      '<div class="pt-bulk' + (selCount ? ' is-visible' : '') + '">' +
        '<b>' + selCount + ' sélectionné' + (selCount > 1 ? 's' : '') + '</b>' +
        '<button class="btn btn--ghost btn--sm" data-pbulk="on">Activer</button>' +
        '<button class="btn btn--ghost btn--sm" data-pbulk="off">Désactiver</button>' +
        '<button class="btn btn--ghost btn--sm pt-del" data-pbulk="del">Supprimer</button>' +
      '</div>' +
      '<div class="pt-wrap"><table class="pt"><thead><tr>' +
        '<th><input type="checkbox" data-psel-all></th><th></th><th>Produit</th><th>Prix</th><th>Stock</th><th>En ligne</th><th></th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>';
    var s = panels.products.querySelector('.pt-search');
    if (s) s.addEventListener('input', function () { pFilter.name = s.value; renderProducts(); setTimeout(function () { var el = panels.products.querySelector('.pt-search'); if (el) { el.focus(); el.selectionStart = el.selectionEnd = el.value.length; } }, 0); });
    var cf = panels.products.querySelector('.pt-catfilter');
    if (cf) cf.addEventListener('change', function () { pFilter.cat = cf.value; renderProducts(); });
    var gcb = panels.products.querySelector('.pt-group-cb');
    if (gcb) gcb.addEventListener('change', function () { pGroup = gcb.checked; renderProducts(); });
  }

  /* ========== CATÉGORIES (gestion) ========== */
  function catProductCount(slug) { var set = descendants(slug); return PRODUCTS.filter(function (p) { return set.indexOf(p.category) !== -1; }).length; }
  function loadCategoriesTab() {
    panels.categories.innerHTML = '<p class="empty">Chargement…</p>';
    api('GET', 'admin-products').then(function (d) {
      if (!d || !d.ok) { panels.categories.innerHTML = '<p class="empty">Erreur.</p>'; return; }
      PRODUCTS = d.products; CATEGORIES = d.categories; renderCategoriesTab();
    }).catch(function () {});
  }
  function renderCategoriesTab() {
    var rowsHtml = '';
    function walk(parent, depth) {
      CATEGORIES.filter(function (c) { return (c.parent || null) === parent; })
        .sort(function (a, b) { return (a.name || '').localeCompare(b.name || ''); })
        .forEach(function (c) {
          var vis = c.visible !== false;
          rowsHtml += '<tr data-cat="' + esc(c.slug) + '">' +
            '<td class="ct-name" style="padding-left:' + (14 + depth * 22) + 'px">' + (depth ? '↳ ' : '') + esc(c.name) + '<small>' + esc(c.slug) + '</small></td>' +
            '<td>' + catProductCount(c.slug) + '</td>' +
            '<td><label class="tgl tgl--on"><input type="checkbox" data-cattoggle data-slug="' + esc(c.slug) + '"' + (vis ? ' checked' : '') + '><span></span></label></td>' +
            '<td class="pt-act"><button class="linkbtn" data-catedit="' + esc(c.slug) + '">Éditer</button> · <button class="linkbtn pt-del" data-catdel="' + esc(c.slug) + '">Supprimer</button></td>' +
          '</tr>';
          walk(c.slug, depth + 1);
        });
    }
    walk(null, 0);
    panels.categories.innerHTML =
      '<div class="pt-bar"><span class="pt-count">' + CATEGORIES.length + ' catégories</span>' +
        '<button class="btn btn--gold btn--sm" data-catadd>+ Nouvelle catégorie</button></div>' +
      '<p class="seo-note" style="margin:0 0 12px">Décocher « En ligne » retire la catégorie des menus et listes du site. Supprimer une catégorie réaffecte ses produits à la catégorie parente.</p>' +
      '<div class="pt-wrap"><table class="pt"><thead><tr><th>Catégorie</th><th>Produits</th><th>En ligne</th><th></th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>';
    // handlers
    panels.categories.querySelectorAll('[data-cattoggle]').forEach(function (el) {
      el.addEventListener('change', function () {
        el.disabled = true;
        api('POST', 'admin-products', { action: 'update-category', slug: el.getAttribute('data-slug'), fields: { visible: el.checked } })
          .then(function (r) { if (r && r.ok) { showFlash('Catégorie mise à jour.', true); loadCategoriesTab(); } else { el.checked = !el.checked; el.disabled = false; showFlash((r && r.error) || 'Erreur.', false); } });
      });
    });
    var addb = panels.categories.querySelector('[data-catadd]');
    if (addb) addb.addEventListener('click', function () { categoryModal(null); });
    panels.categories.querySelectorAll('[data-catedit]').forEach(function (b) {
      b.addEventListener('click', function () { var c = CATEGORIES.filter(function (x) { return x.slug === b.getAttribute('data-catedit'); })[0]; if (c) categoryModal(c); });
    });
    panels.categories.querySelectorAll('[data-catdel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var slug = b.getAttribute('data-catdel');
        var n = catProductCount(slug);
        if (!confirm('Supprimer cette catégorie ?' + (n ? '\n' + n + ' produit(s) seront réaffectés à la catégorie parente.' : ''))) return;
        api('POST', 'admin-products', { action: 'delete-category', slug: slug })
          .then(function (r) { if (r && r.ok) { showFlash('Catégorie supprimée.', true); loadCategoriesTab(); } else showFlash((r && r.error) || 'Erreur.', false); });
      });
    });
  }
  function categoryModal(c) {
    var isNew = !c;
    c = c || { slug: '', name: '', parent: '', icon: '', description: '', visible: true };
    var opts = '<option value="">Aucune (catégorie principale)</option>' +
      CATEGORIES.filter(function (x) { return x.slug !== c.slug; })
        .map(function (x) { return '<option value="' + esc(x.slug) + '"' + (x.slug === c.parent ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
    var ov = document.createElement('div');
    ov.className = 'modal-ov';
    ov.innerHTML = '<div class="modal"><button class="modal__x" data-mx>✕</button>' +
      '<h3>' + (isNew ? 'Nouvelle catégorie' : 'Modifier la catégorie') + '</h3>' +
      '<label class="field"><span>Nom</span><input data-cf="name" value="' + esc(c.name) + '"></label>' +
      '<label class="field"><span>Catégorie parente</span><select data-cf="parent">' + opts + '</select></label>' +
      '<label class="field"><span>Icône (emoji, optionnel)</span><input data-cf="icon" value="' + esc(c.icon || '') + '" maxlength="4" placeholder="🎴"></label>' +
      '<label class="field"><span>Description (optionnel)</span><textarea data-cf="description" rows="2">' + esc(c.description || '') + '</textarea></label>' +
      '<div class="modal__checks"><label><input type="checkbox" data-cf="visible"' + (c.visible !== false ? ' checked' : '') + '> En ligne</label></div>' +
      '<div class="modal__foot">' + (isNew ? '' : '<button class="btn btn--ghost btn--sm pt-del" data-cdel>Supprimer</button>') +
        '<span style="flex:1"></span><button class="btn btn--gold" data-csave>' + (isNew ? 'Créer' : 'Enregistrer') + '</button></div></div>';
    document.body.appendChild(ov);
    function collect() {
      var f = {};
      ov.querySelectorAll('[data-cf]').forEach(function (el) { f[el.getAttribute('data-cf')] = el.type === 'checkbox' ? el.checked : el.value; });
      return f;
    }
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-mx]')) ov.remove();
      if (e.target.closest('[data-csave]')) {
        var f = collect();
        if (!f.name || !f.name.trim()) { showFlash('Nom requis.', false); return; }
        var req = isNew
          ? api('POST', 'admin-products', { action: 'create-category', name: f.name.trim(), parent: f.parent || null })
          : api('POST', 'admin-products', { action: 'update-category', slug: c.slug, fields: f });
        req.then(function (r) { if (r && r.ok) { ov.remove(); showFlash(isNew ? 'Catégorie créée.' : 'Catégorie enregistrée.', true); loadCategoriesTab(); } else showFlash((r && (r.detail || r.error)) || 'Erreur.', false); });
      }
      if (e.target.closest('[data-cdel]')) {
        if (!confirm('Supprimer cette catégorie ? Ses produits seront réaffectés à la catégorie parente.')) return;
        api('POST', 'admin-products', { action: 'delete-category', slug: c.slug })
          .then(function (r) { if (r && r.ok) { ov.remove(); showFlash('Catégorie supprimée.', true); loadCategoriesTab(); } else showFlash((r && r.error) || 'Erreur.', false); });
      }
    });
  }

  // Options de catégories en HIÉRARCHIE : les sous-catégories sont indentées sous leur parent (↳),
  // pour qu'on puisse choisir aussi bien une catégorie principale qu'une sous-catégorie.
  function categoryOptions(selected) {
    var out = '';
    (function walk(parent, depth) {
      CATEGORIES.filter(function (c) { return (c.parent || null) === parent; })
        .sort(function (a, b) { return (a.name || '').localeCompare(b.name || ''); })
        .forEach(function (c) {
          var pad = depth ? (new Array(depth + 1).join('   ') + '↳ ') : '';
          out += '<option value="' + esc(c.slug) + '"' + (c.slug === selected ? ' selected' : '') + '>' + pad + esc(c.name) + '</option>';
          walk(c.slug, depth + 1);
        });
    })(null, 0);
    return out;
  }
  function productModal(p) {
    var isNew = !p;
    p = p || { name: '', price: 0, category: '', stock_qty: '', description: '', image: '', in_stock: true, visible: true, on_sale: false, sale_price: null, seo_title: '', seo_description: '', brand: '' };
    var opts = categoryOptions(p.category);
    var img = p.image ? (/^https?:/.test(p.image) ? p.image : '/' + p.image) : '';
    var TR = p.translations || {};
    var trHtml = [['en', 'English 🇬🇧'], ['it', 'Italiano 🇮🇹'], ['de', 'Deutsch 🇩🇪']].map(function (l) {
      var lg = l[0], v = TR[lg] || {};
      return '<p class="seo-note" style="margin:10px 0 2px"><b>' + l[1] + '</b></p>' +
        '<label class="field"><span>Nom (' + lg.toUpperCase() + ')</span><input data-tr data-trlang="' + lg + '" data-trfield="name" value="' + esc(v.name || '') + '"></label>' +
        '<label class="field"><span>Description (' + lg.toUpperCase() + ')</span><textarea data-tr data-trlang="' + lg + '" data-trfield="desc" rows="2">' + esc(v.desc || '') + '</textarea></label>';
    }).join('');
    var ov = document.createElement('div');
    ov.className = 'modal-ov';
    ov.innerHTML =
      '<div class="modal"><button class="modal__x" data-mx>✕</button>' +
        '<h3>' + (isNew ? 'Nouveau produit' : 'Modifier le produit') + '</h3>' +
        '<div class="modal__photo"><div class="modal__thumb">' + (img ? '<img src="' + esc(img) + '" alt="">' : '<span>Aucune photo</span>') + '</div>' +
          '<label class="btn btn--ghost btn--sm">📷 Choisir une photo<input type="file" accept="image/*" data-mphoto hidden></label><span class="modal__upmsg"></span></div>' +
        '<label class="field"><span>Nom</span><input data-mf="name" value="' + esc(p.name) + '"></label>' +
        '<div class="form__row"><label class="field"><span>Prix (CHF)</span><input data-mf="price" type="number" step="0.05" value="' + esc(p.price) + '"></label>' +
        '<label class="field"><span>Stock (vide = non suivi)</span><input data-mf="stock_qty" type="number" value="' + (p.stock_qty == null ? '' : esc(p.stock_qty)) + '"></label></div>' +
        '<div class="promo-edit">' +
          '<label class="promo-edit__toggle"><input type="checkbox" data-mf="on_sale"' + (p.on_sale ? ' checked' : '') + '> <svg class="ic" aria-hidden="true"><use href="#ic-tag"/></svg> Mettre en promotion <em class="seo-hint">(prix barré + nouveau prix)</em></label>' +
          '<div class="promo-edit__body"' + (p.on_sale ? '' : ' hidden') + '>' +
            '<div class="form__row">' +
              '<label class="field"><span>Type de remise</span><select data-promo-type>' +
                '<option value="pct"' + (p.sale_price == null ? ' selected' : '') + '>Pourcentage (%)</option>' +
                '<option value="fixed"' + (p.sale_price != null ? ' selected' : '') + '>Prix fixe (CHF)</option>' +
              '</select></label>' +
              '<label class="field"><span>Valeur</span><input type="number" step="0.05" min="0" data-promo-val value="' + (p.sale_price != null ? esc(p.sale_price) : '') + '" placeholder="ex. 20 (%) ou 99.90 (CHF)"></label>' +
            '</div>' +
            '<p class="promo-edit__preview" data-promo-preview></p>' +
          '</div>' +
        '</div>' +
        '<label class="field"><span>Limite par commande <em class="seo-hint">vide = illimité</em></span><input data-mf="max_per_order" type="number" min="1" placeholder="ex. 2 (max par client)" value="' + (p.max_per_order == null ? '' : esc(p.max_per_order)) + '"></label>' +
        '<label class="field"><span>Catégorie</span><select data-mf="category">' + opts + '</select></label>' +
        '<button type="button" class="linkbtn" data-mnewcat style="margin:-8px 0 14px;align-self:flex-start">+ Nouvelle catégorie</button>' +
        '<label class="field"><span>Marque <em class="seo-hint">Google Shopping, auto-détectée si vide</em></span><input data-mf="brand" value="' + esc(p.brand || '') + '" placeholder="Ex. Pokémon, Bandai, Funko, Hasbro…"></label>' +
        '<label class="field"><span>Description</span><textarea data-mf="description" rows="3">' + esc(p.description || '') + '</textarea></label>' +
        '<div class="modal__checks"><label><input type="checkbox" data-mf="visible"' + (p.visible ? ' checked' : '') + '> En ligne</label></div>' +
        '<p class="seo-hint">💡 « En stock » est automatique : laisse la quantité vide/0 → produit retiré du site ; mets une quantité &gt; 0 → produit en ligne et vendable.</p>' +
        '<details class="seo-box"' + ((p.seo_title || p.seo_description) ? ' open' : '') + '><summary>🔍 Référencement Google (SEO), optionnel</summary>' +
          '<label class="field"><span>Titre SEO <em class="seo-hint" data-seocount="seo_title">0/60</em></span>' +
            '<input data-mf="seo_title" maxlength="70" value="' + esc(p.seo_title || '') + '" placeholder="Ex. Pokémon 151 – Coffret Dracaufeu ex – FR"></label>' +
          '<label class="field"><span>Meta description <em class="seo-hint" data-seocount="seo_description">0/155</em></span>' +
            '<textarea data-mf="seo_description" rows="2" maxlength="165" placeholder="1–2 phrases avec les mots-clés (set, langue, type). Idéal ≤ 155 caractères.">' + esc(p.seo_description || '') + '</textarea></label>' +
          '<p class="seo-note">Laisse vide pour utiliser automatiquement le nom et la description du produit.</p>' +
        '</details>' +
        '<details class="seo-box"' + (p.translations ? ' open' : '') + '><summary>🌍 Traductions (EN / IT / DE), optionnel</summary>' +
          trHtml +
          '<p class="seo-note">Laisse un champ vide pour afficher le français dans cette langue.</p>' +
        '</details>' +
        '<div class="modal__foot">' + (isNew ? '' : '<button class="btn btn--ghost btn--sm pt-del" data-mdel>Supprimer</button>') +
          '<span style="flex:1"></span><button class="btn btn--gold" data-msave>' + (isNew ? 'Créer' : 'Enregistrer') + '</button></div>' +
      '</div>';
    document.body.appendChild(ov);
    var uploadedImage = null;
    ov.querySelectorAll('[data-seocount]').forEach(function (badge) {
      var target = ov.querySelector('[data-mf="' + badge.getAttribute('data-seocount') + '"]');
      var max = badge.textContent.split('/')[1];
      var upd = function () { badge.textContent = (target.value || '').length + '/' + max; badge.classList.toggle('over', (target.value || '').length > parseInt(max, 10)); };
      target.addEventListener('input', upd); upd();
    });
    // ---- Promo (prix barré) : aperçu en direct + calcul % / prix fixe ----
    var promoOn = ov.querySelector('[data-mf="on_sale"]');
    var promoType = ov.querySelector('[data-promo-type]');
    var promoVal = ov.querySelector('[data-promo-val]');
    var promoPrev = ov.querySelector('[data-promo-preview]');
    var promoBody = ov.querySelector('.promo-edit__body');
    function computeSale() {
      var base = parseFloat(ov.querySelector('[data-mf="price"]').value) || 0;
      var v = parseFloat(promoVal.value);
      if (!promoOn.checked || !(v > 0) || !(base > 0)) return null;
      var sp = promoType.value === 'pct' ? base * (1 - v / 100) : v;
      sp = Math.round(sp * 100) / 100;
      return (sp > 0 && sp < base) ? sp : null;
    }
    function updatePromo() {
      promoBody.hidden = !promoOn.checked;
      if (!promoOn.checked) { promoPrev.innerHTML = ''; return; }
      var base = parseFloat(ov.querySelector('[data-mf="price"]').value) || 0;
      var sp = computeSale();
      if (sp == null) {
        promoPrev.innerHTML = '<span class="promo-warn">Remise invalide : le prix promo doit être &gt; 0 et &lt; ' + chf(base) + '.</span>';
      } else {
        var pct = Math.round((base - sp) / base * 100);
        promoPrev.innerHTML = 'Aperçu : <s class="promo-old">' + chf(base) + '</s> <b class="promo-new">' + chf(sp) + '</b> <span class="promo-pct">-' + pct + '%</span>';
      }
    }
    promoOn.addEventListener('change', updatePromo);
    promoType.addEventListener('change', updatePromo);
    promoVal.addEventListener('input', updatePromo);
    ov.querySelector('[data-mf="price"]').addEventListener('input', updatePromo);
    updatePromo();
    ov.querySelector('[data-mphoto]').addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return;
      var um = ov.querySelector('.modal__upmsg'); um.textContent = 'Envoi…';
      var rd = new FileReader();
      rd.onload = function () {
        api('POST', 'admin-upload', { filename: f.name, contentType: f.type, dataBase64: rd.result }).then(function (r) {
          if (r && r.ok) { uploadedImage = r.url; ov.querySelector('.modal__thumb').innerHTML = '<img src="' + r.url + '" alt="">'; um.textContent = '✅ Photo prête'; }
          else { um.textContent = '⚠️ ' + ((r && r.error) || 'échec'); }
        }).catch(function () { um.textContent = '⚠️ erreur'; });
      };
      rd.readAsDataURL(f);
    });
    function collect() {
      var f = {};
      ov.querySelectorAll('[data-mf]').forEach(function (el) {
        var k = el.getAttribute('data-mf');
        f[k] = el.type === 'checkbox' ? el.checked : el.value;
      });
      // Traductions (EN/IT/DE) → objet { en:{name,desc}, ... } ; null si tout vide
      var tr = {};
      ov.querySelectorAll('[data-tr]').forEach(function (el) {
        var lg = el.getAttribute('data-trlang'), fld = el.getAttribute('data-trfield'), v = (el.value || '').trim();
        if (v) { tr[lg] = tr[lg] || {}; tr[lg][fld] = v; }
      });
      f.translations = Object.keys(tr).length ? tr : null;
      // Promo : convertit % / prix fixe → prix promo effectif (null si pas de promo valide)
      var base = parseFloat(f.price) || 0;
      var v = parseFloat(promoVal.value);
      var sp = null;
      if (f.on_sale && v > 0 && base > 0) {
        sp = promoType.value === 'pct' ? base * (1 - v / 100) : v;
        sp = Math.round(sp * 100) / 100;
        if (!(sp > 0 && sp < base)) sp = null;
      }
      f.sale_price = sp;
      f.on_sale = !!sp; // en promo seulement si un prix promo valide a été calculé
      if (uploadedImage) f.image = uploadedImage;
      return f;
    }
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-mx]')) ov.remove();
      if (e.target.closest('[data-mnewcat]')) {
        var nm = prompt('Nom de la nouvelle catégorie :');
        if (nm && nm.trim()) {
          api('POST', 'admin-products', { action: 'create-category', name: nm.trim() }).then(function (r) {
            if (r && r.ok) {
              if (!CATEGORIES.some(function (c) { return c.slug === r.category.slug; })) CATEGORIES.push(r.category);
              var sel = ov.querySelector('[data-mf=category]');
              if (![].some.call(sel.options, function (o) { return o.value === r.category.slug; })) {
                var o = document.createElement('option'); o.value = r.category.slug; o.textContent = r.category.name; sel.appendChild(o);
              }
              sel.value = r.category.slug;
              showFlash('Catégorie « ' + r.category.name + ' » créée.', true);
            } else showFlash((r && r.error) || 'Erreur.', false);
          });
        }
      }
      if (e.target.closest('[data-msave]')) {
        var f = collect();
        if (!f.name) { showFlash('Nom requis.', false); return; }
        var req = isNew ? api('POST', 'admin-products', { action: 'create', product: f })
          : api('POST', 'admin-products', { action: 'update', slug: p.slug, fields: f });
        req.then(function (r) { if (r && r.ok) { ov.remove(); showFlash(isNew ? 'Produit créé.' : 'Produit enregistré.', true); loadProducts(); } else showFlash((r && r.error) || 'Erreur.', false); });
      }
      if (e.target.closest('[data-mdel]')) {
        if (!confirm('Supprimer définitivement « ' + p.name + ' » ?')) return;
        api('POST', 'admin-products', { action: 'delete', slugs: [p.slug] }).then(function (r) { if (r && r.ok) { ov.remove(); showFlash('Produit supprimé.', true); loadProducts(); } });
      }
    });
  }

  /* ---------- Interactions globales ---------- */
  document.addEventListener('input', function (e) {
    var s = e.target.closest('[data-osearch]');
    if (s) { ORDER_Q = s.value; renderOrderBody(); }
  });
  document.addEventListener('click', function (e) {
    // Commandes : statut
    var os = e.target.closest('[data-oset]');
    if (os) { os.disabled = true; api('POST', 'admin-orders', { action: 'set-status', orderId: os.getAttribute('data-id'), status: os.getAttribute('data-oset') }).then(function (r) { if (r && r.ok) loadOrders(); else os.disabled = false; }); }
    // Commandes : expédition / remise
    var of = e.target.closest('[data-ofulfill]');
    if (of) { of.disabled = true; api('POST', 'admin-orders', { action: 'set-fulfillment', orderId: of.getAttribute('data-id'), fulfilled: of.getAttribute('data-ofulfill') === '1' }).then(function (r) { if (r && r.ok) loadOrders(); else of.disabled = false; }); }
    // Commandes : édition
    var oe = e.target.closest('[data-oedit]');
    if (oe) { var ord = ORDERS.filter(function (x) { return x.id === oe.getAttribute('data-oedit'); })[0]; if (ord) orderModal(ord); }
    var orr = e.target.closest('[data-oresend]');
    if (orr) {
      if (!confirm('Renvoyer l\'e-mail de confirmation au client ?')) return;
      orr.disabled = true;
      api('POST', 'admin-orders', { action: 'resend-email', orderId: orr.getAttribute('data-oresend') }).then(function (r) {
        orr.disabled = false;
        showFlash(r && r.ok ? 'E-mail renvoyé ✅' : ((r && r.error) || 'Échec de l\'envoi.'), !!(r && r.ok));
      }).catch(function () { orr.disabled = false; showFlash('Échec de l\'envoi.', false); });
    }
    var opl = e.target.closest('[data-opaylink]');
    if (opl) {
      if (!confirm('Envoyer au client un e-mail avec le lien de paiement en ligne ?')) return;
      opl.disabled = true;
      api('POST', 'admin-orders', { action: 'send-payment-link', orderId: opl.getAttribute('data-opaylink') }).then(function (r) {
        opl.disabled = false;
        if (r && r.ok) {
          showFlash('💳 Lien de paiement envoyé à ' + (r.sentTo || 'client') + ' ✅', true);
          if (r.payUrl && navigator.clipboard) navigator.clipboard.writeText(r.payUrl).catch(function () {});
        } else showFlash((r && r.error) || 'Échec de l\'envoi.', false);
      }).catch(function () { opl.disabled = false; showFlash('Échec de l\'envoi.', false); });
    }
    var ocl = e.target.closest('[data-oclient]');
    if (ocl) clientModal(ocl.getAttribute('data-oclient'));
    var olb = e.target.closest('[data-olabel]');
    if (olb) { var oL = ORDERS.filter(function (x) { return x.id === olb.getAttribute('data-olabel'); })[0]; if (oL) labelModal(oL); }
    if (e.target.closest('[data-onew]')) newOrderModal();
    if (e.target.closest('[data-oclients]')) clientsModal();
    if (e.target.closest('[data-oexport]')) exportShipCSV();
    if (e.target.closest('[data-oexportall]')) exportAllCSV();
    if (e.target.closest('[data-odatereset]')) { ORDER_FROM = ''; ORDER_TO = ''; ORDER_LIMIT = 400; loadOrders(); }
    if (e.target.closest('[data-oloadmore]')) { ORDER_LIMIT += 1000; loadOrders(); }
    var ofl = e.target.closest('[data-ofilter]');
    if (ofl) { ORDER_FILTER = ofl.getAttribute('data-ofilter'); renderOrderBody(); }
    var osel = e.target.closest('[data-osel]');
    if (osel) { var sid = osel.getAttribute('data-osel'); if (osel.checked) SELECTED_ORDERS[sid] = true; else delete SELECTED_ORDERS[sid]; refreshBulkBar(); }
    var obk = e.target.closest('[data-obulk]');
    if (obk) { bulkApply(obk.getAttribute('data-obulk')); }
    if (e.target.closest('[data-obulk-clear]')) { SELECTED_ORDERS = {}; renderOrderBody(); }
    // Carte statistique cliquable → onglet
    var gt = e.target.closest('[data-goto]');
    if (gt) switchTab(gt.getAttribute('data-goto'));
    // Statistiques : sélecteur de période
    var sp = e.target.closest('[data-statsperiod]');
    if (sp) loadStats(parseInt(sp.getAttribute('data-statsperiod'), 10));
    // Codes promo
    if (e.target.closest('[data-promonew]')) promoModal();
    var ped = e.target.closest('[data-promoedit]');
    if (ped) { var pc = PROMOS.filter(function (x) { return x.id === ped.getAttribute('data-promoedit'); })[0]; if (pc) promoModal(pc); }
    var pdl = e.target.closest('[data-promodel]');
    if (pdl) { if (confirm('Supprimer ce code promo ?')) api('POST', 'admin-promos', { action: 'delete', id: pdl.getAttribute('data-promodel') }).then(function (r) { if (r && r.ok) { showFlash('Code supprimé.', true); loadPromos(); } }); }
    // Produits : éditer
    var pe = e.target.closest('[data-pedit]');
    if (pe) { var pr = PRODUCTS.filter(function (x) { return x.slug === pe.getAttribute('data-pedit'); })[0]; if (pr) productModal(pr); }
    // Produits : ajouter
    if (e.target.closest('[data-padd]')) productModal(null);
    // Produits : bulk
    var pb = e.target.closest('[data-pbulk]');
    if (pb) {
      var slugs = Object.keys(SELECTED).filter(function (k) { return SELECTED[k]; });
      if (!slugs.length) return;
      var act = pb.getAttribute('data-pbulk');
      if (act === 'del') {
        var ans = prompt('⚠️ SUPPRESSION DÉFINITIVE de ' + slugs.length + ' produit(s).\n\nCette action est IRRÉVERSIBLE (les produits sont retirés de la base).\n\nPour confirmer, tapez exactement :  SUPPRIMER');
        if (!ans || ans.trim().toUpperCase() !== 'SUPPRIMER') { showFlash('Suppression annulée.', false); return; }
        api('POST', 'admin-products', { action: 'delete', slugs: slugs }).then(function (r) { if (r && r.ok) { showFlash(slugs.length + ' supprimé(s).', true); loadProducts(); } });
      }
      else { api('POST', 'admin-products', { action: 'bulk-set', slugs: slugs, fields: { visible: act === 'on' } }).then(function (r) { if (r && r.ok) { showFlash('Mis à jour.', true); loadProducts(); } }); }
    }
    // Mettre en ligne (déclenche un nouveau build → publie les changements du back office)
    if (e.target.closest('[data-admin-republish]')) {
      var btn = e.target.closest('[data-admin-republish]');
      if (!confirm('Mettre le site en ligne maintenant avec les derniers changements ?\n\nLe site se met à jour dans 1 à 2 minutes.')) return;
      var lbl = btn.innerHTML;
      btn.disabled = true; btn.innerHTML = '⏳ Publication…';
      api('POST', 'republish', {}).then(function (r) {
        btn.disabled = false; btn.innerHTML = lbl;
        if (r && r.ok) showFlash('✅ ' + (r.message || 'Mise en ligne lancée — le site sera à jour dans 1 à 2 minutes.'), true);
        else showFlash('❌ ' + ((r && r.error) || 'La mise en ligne a échoué.'), false);
      });
    }
    if (e.target.closest('[data-admin-logout]')) logout();
  });
  // Produits : toggles instantanés + sélection
  document.addEventListener('change', function (e) {
    var ofr = e.target.closest('[data-ofrom]'); if (ofr) { ORDER_FROM = ofr.value; ORDER_LIMIT = 400; loadOrders(); return; }
    var oto = e.target.closest('[data-oto]'); if (oto) { ORDER_TO = oto.value; ORDER_LIMIT = 400; loadOrders(); return; }
    var tg = e.target.closest('[data-ptoggle]');
    if (tg) { var f = {}; f[tg.getAttribute('data-ptoggle')] = tg.checked; api('POST', 'admin-products', { action: 'update', slug: tg.getAttribute('data-slug'), fields: f }).then(function (r) { if (r && r.ok) { var pr = PRODUCTS.filter(function (x) { return x.slug === tg.getAttribute('data-slug'); })[0]; if (pr) pr[tg.getAttribute('data-ptoggle')] = tg.checked; } }); }
    var ps = e.target.closest('[data-psel]');
    if (ps) { SELECTED[ps.getAttribute('data-psel')] = ps.checked; renderProducts(); }
    var pa = e.target.closest('[data-psel-all]');
    if (pa) { PRODUCTS.forEach(function (p) { SELECTED[p.slug] = pa.checked; }); renderProducts(); }
    var pt = e.target.closest('[data-promotoggle]');
    if (pt) { pt.disabled = true; api('POST', 'admin-promos', { action: 'toggle', id: pt.getAttribute('data-promotoggle'), active: pt.checked }).then(function (r) { pt.disabled = false; if (!r || !r.ok) { pt.checked = !pt.checked; showFlash('Erreur.', false); } }); }
  });

  /* ========== RACHAT / VALORISATION (P1) ========== */
  var R = { params: null, lines: [], offers: [], bound: false, searching: false };
  var ETATS = ['NM', 'EX', 'GD', 'LP', 'PL', 'PO'];       // Near Mint → Poor
  var LANGUES = ['FR', 'EN', 'JP', 'IT', 'DE', 'ES'];
  var STATUSES = [['draft', 'Brouillon'], ['sent', 'Envoyée'], ['accepted', 'Acceptée'], ['paid', 'Payée'], ['cancelled', 'Annulée']];
  var eur = function (n) { return '€ ' + Number(n || 0).toFixed(2); };
  // Vignette carte via le CDN d'images Netlify : contourne le blocage d'embed
  // cross-origin (certaines sources, ex. One Piece, refusent l'<img> direct) + redimensionne.
  function cardImg(u, w) { return u ? ('/.netlify/images?url=' + encodeURIComponent(u) + '&w=' + (w || 220) + '&fit=contain') : ''; }

  function repriseForValue(v) {
    var paliers = (R.params && R.params.paliers) || [];
    for (var i = 0; i < paliers.length; i++) {
      if (paliers[i].max == null || Number(v) <= Number(paliers[i].max)) return Number(paliers[i].reprise);
    }
    return paliers.length ? Number(paliers[paliers.length - 1].reprise) : 60;
  }
  // Même calcul que le serveur (aperçu live).
  function calcLine(l) {
    var p = R.params || {};
    var value = Number(l.value_eur) || 0;
    var qty = Math.max(1, parseInt(l.qty, 10) || 1);
    var pct = isFinite(Number(l.reprise_pct)) ? Number(l.reprise_pct) : 60;
    var offreUnit = Math.round(value * pct) / 100;
    var ttcEurUnit = offreUnit * (Number(p.marge) || 1) * (1 + (Number(p.tva) || 0));
    var sellRate = Number(p.eur_chf_sell != null ? p.eur_chf_sell : p.eur_chf) || 1;
    var ttcChfUnit = Math.round(ttcEurUnit * sellRate * 100) / 100;
    return {
      offre_eur: Math.round(offreUnit * qty * 100) / 100,
      ttc_chf: Math.round(ttcChfUnit * qty * 100) / 100,
    };
  }
  function totals() {
    var te = 0, tc = 0;
    R.lines.forEach(function (l) { var c = calcLine(l); te += c.offre_eur; tc += c.ttc_chf; });
    te = Math.round(te * 100) / 100;
    var pr = R.params || {};
    var buyRate = Number(pr.eur_chf_buy != null ? pr.eur_chf_buy : pr.eur_chf) || 1;
    var rachat = Math.round(te * buyRate * 100) / 100;
    return { offreEur: te, reventeChf: Math.round(tc * 100) / 100, rachatChf: rachat };
  }

  function loadRachat() {
    if (R.loaded) return;
    panels.rachat.innerHTML = '<p class="empty">Chargement…</p>';
    api('POST', 'admin-buyback', { action: 'params' }).then(function (d) {
      R.params = (d && d.ok && d.params) || {};
      R.loaded = true;
      renderRachat();
      refreshOffers();
    }).catch(function () { panels.rachat.innerHTML = '<p class="empty">Erreur de chargement.</p>'; });
  }
  function refreshOffers() {
    api('POST', 'admin-buyback', { action: 'list' }).then(function (d) {
      R.offers = (d && d.ok && d.offers) || [];
      var box = panels.rachat.querySelector('[data-rc-offers]');
      if (box) box.innerHTML = offersHtml();
    }).catch(function () {});
  }

  function lineRow(l, i) {
    var c = calcLine(l);
    var opt = function (arr, cur) { return arr.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + x + '</option>'; }).join(''); };
    return '<tr data-line="' + i + '">' +
      '<td class="rc-card">' + (l.img ? '<img src="' + esc(cardImg(l.img, 90)) + '" alt="" loading="lazy">' : '') +
        '<span><b>' + esc(l.name || '—') + '</b><br><small>' + esc(l.set || '') + (l.number ? ' · ' + esc(l.number) : '') + '</small></span></td>' +
      '<td><select data-f="etat">' + opt(ETATS, l.etat) + '</select></td>' +
      '<td><select data-f="langue">' + opt(LANGUES, l.langue) + '</select></td>' +
      '<td><input data-f="qty" type="number" min="1" step="1" value="' + (l.qty || 1) + '"></td>' +
      '<td><input data-f="value_eur" type="number" min="0" step="0.01" value="' + (Number(l.value_eur) || 0) + '"> €</td>' +
      '<td><input data-f="reprise_pct" type="number" min="0" max="100" step="1" value="' + (Number(l.reprise_pct) || 0) + '"> %</td>' +
      '<td data-c="offre" class="rc-num">' + eur(c.offre_eur) + '</td>' +
      '<td data-c="revente" class="rc-num">' + chf(c.ttc_chf) + '</td>' +
      '<td><button type="button" class="rc-rm" data-rm title="Retirer">✕</button></td>' +
    '</tr>';
  }
  function linesHtml() {
    if (!R.lines.length) return '<tr><td colspan="9" class="empty">Aucune carte. Recherchez une carte ci-dessus ou ajoutez une ligne manuelle.</td></tr>';
    return R.lines.map(lineRow).join('');
  }
  function statusSelect(o) {
    var cur = o.status || 'draft';
    return '<select data-ostatus="' + o.id + '" class="rc-status rc-status--' + cur + '">' +
      STATUSES.map(function (s) { return '<option value="' + s[0] + '"' + (cur === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select>';
  }
  function offersHtml() {
    if (!R.offers.length) return '<p class="empty">Aucune offre enregistrée.</p>';
    return '<div class="rc-tablewrap"><table class="rc-table rc-table--offers"><thead><tr><th>N°</th><th>Date</th><th>Client</th><th>Statut</th><th class="rc-num">Rachat</th><th></th></tr></thead><tbody>' +
      R.offers.map(function (o) {
        var listed = !!o.listed_at;
        return '<tr><td><b>N°' + o.offer_number + '</b></td><td>' + frDate(o.created_at) + '</td><td>' + esc(o.client_name || '—') + '</td>' +
          '<td>' + statusSelect(o) + '</td><td class="rc-num">' + chf(o.valeur_rachat_chf) + '</td>' +
          '<td class="rc-octa"><button type="button" class="btn btn--ghost btn--sm" data-reprint="' + o.id + '" title="Ré-imprimer l\'offre">🖨️</button>' +
          '<button type="button" class="btn ' + (listed ? 'btn--ghost' : 'btn--gold') + ' btn--sm" data-sell="' + o.id + '" title="' + (listed ? 'Déjà mis en vente le ' + esc(frDate(o.listed_at)) + ' — cliquer pour recréer' : 'Créer ces cartes comme produits de la boutique') + '">' + (listed ? '✓ En vente' : '➕ Vendre') + '</button>' +
          '<button type="button" class="btn btn--ghost btn--sm rc-del" data-odel="' + o.id + '" data-onum="' + o.offer_number + '" title="Supprimer l\'offre">🗑️</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function renderRachat() {
    var t = totals();
    var p = R.params || {};
    panels.rachat.innerHTML =
      '<div class="rc">' +
      // --- Recherche ---
      '<section class="rc-sec">' +
        '<h3>1. Rechercher une carte (cote Cardmarket)</h3>' +
        '<form class="rc-search" data-rc-search>' +
          '<select name="game" class="rc-search__game" aria-label="Jeu"><option value="pokemon">Pokémon</option><option value="onepiece">One Piece</option></select>' +
          '<input name="name" placeholder="Nom de la carte (ex. Charizard ex / Zoro)" autocomplete="off" required>' +
          '<input name="number" placeholder="N° (option.)" class="rc-search__sm">' +
          '<button type="submit" class="btn btn--gold btn--sm">Rechercher</button>' +
          '<button type="button" class="btn btn--ghost btn--sm" data-rc-manual>+ Ligne manuelle</button>' +
        '</form>' +
        '<div class="rc-results" data-rc-results></div>' +
      '</section>' +
      // --- Offre ---
      '<section class="rc-sec">' +
        '<h3>2. Offre de rachat</h3>' +
        '<div class="rc-tablewrap"><table class="rc-table"><thead><tr>' +
          '<th>Carte</th><th>État</th><th>Langue</th><th>Qté</th><th>Valeur €</th><th>Reprise</th><th class="rc-num">Offre €</th><th class="rc-num">Revente CHF</th><th></th>' +
        '</tr></thead><tbody data-rc-lines>' + linesHtml() + '</tbody></table></div>' +
        '<div class="rc-foot">' +
          '<div class="rc-client">' +
            '<input data-rc-client placeholder="Nom du vendeur (option.)" autocomplete="off">' +
            '<input data-rc-note placeholder="Note interne (option.)" autocomplete="off">' +
            '<select data-rc-pay aria-label="Méthode de paiement"><option value="">💳 Paiement du rachat…</option><option value="especes">💵 Espèces</option><option value="virement">🏦 Virement</option><option value="twint">📱 TWINT</option></select>' +
          '</div>' +
          '<div class="rc-totals">' +
            '<div><span>Total offre</span><b data-c="total-eur">' + eur(t.offreEur) + '</b></div>' +
            '<div class="rc-totals__main"><span>Valeur de rachat</span><b data-c="total-chf">' + chf(t.rachatChf) + '</b></div>' +
          '</div>' +
        '</div>' +
        '<div class="rc-actions">' +
          '<button type="button" class="btn btn--gold" data-rc-save>💾 Enregistrer &amp; imprimer</button>' +
          '<button type="button" class="btn btn--ghost" data-rc-print>🖨️ Imprimer (sans enregistrer)</button>' +
          '<button type="button" class="btn btn--ghost btn--sm" data-rc-clear>Vider</button>' +
        '</div>' +
      '</section>' +
      // --- Offres enregistrées ---
      '<section class="rc-sec"><h3>3. Offres enregistrées</h3><div data-rc-offers>' + offersHtml() + '</div></section>' +
      // --- Paramètres ---
      '<details class="rc-sec rc-params"><summary>⚙️ Paramètres de calcul</summary>' +
        '<p class="rc-hint">À caler sur votre fichier de calcul (offre N°117). Ces valeurs figent chaque offre enregistrée.</p>' +
        '<div class="rc-pgrid">' +
          pField('marge', 'Marge (revente)', p.marge, '0.01') +
          pField('tva', 'TVA (0.081 = 8.1%)', p.tva, '0.001') +
          pField('cm_plus', '+ frais CM (0.05 = 5%)', p.cm_plus, '0.01') +
          pField('eur_chf_buy', 'Taux EUR→CHF (rachat payé)', p.eur_chf_buy, '0.0001') +
          pField('eur_chf_sell', 'Taux EUR→CHF (revente)', p.eur_chf_sell, '0.0001') +
          pField('next_number', 'Prochain n° d\'offre', p.next_number, '1') +
        '</div>' +
        '<div class="rc-pgrid">' +
          '<label>Paliers de reprise (valeur € → %)<input data-pp="paliers" value="' + esc(paliersToStr(p.paliers)) + '" placeholder="0-20:60, 20-100:65, 100+:80"></label>' +
          '<label>Entreprise (impression)<input data-pm="name" value="' + esc((p.merchant || {}).name || '') + '"></label>' +
          '<label>IDE<input data-pm="ide" value="' + esc((p.merchant || {}).ide || '') + '"></label>' +
          '<label>Adresse<input data-pm="addr" value="' + esc((p.merchant || {}).addr || '') + '"></label>' +
          '<label>E-mail<input data-pm="email" value="' + esc((p.merchant || {}).email || '') + '"></label>' +
          '<label>Téléphone<input data-pm="phone" value="' + esc((p.merchant || {}).phone || '') + '"></label>' +
        '</div>' +
        '<button type="button" class="btn btn--gold btn--sm" data-rc-saveparams>Enregistrer les paramètres</button>' +
      '</details>' +
      '</div>';
    bindRachat();
  }
  function pField(k, label, val, step) {
    return '<label>' + label + '<input data-pp="' + k + '" type="number" step="' + step + '" value="' + (val != null ? val : '') + '"></label>';
  }
  function paliersToStr(pal) {
    if (!Array.isArray(pal)) return '';
    var prev = 0;
    return pal.map(function (x) { var s = (x.max == null) ? (prev + '+') : (prev + '-' + x.max); prev = x.max; return s + ':' + x.reprise; }).join(', ');
  }
  function strToPaliers(s) {
    var out = [];
    String(s || '').split(',').forEach(function (seg) {
      var m = seg.split(':'); if (m.length < 2) return;
      var reprise = Number(m[1].trim());
      var range = m[0].trim();
      var max = /\+/.test(range) ? null : Number((range.split('-')[1] || range).trim());
      if (isFinite(reprise)) out.push({ max: (max === null || isFinite(max)) ? max : null, reprise: reprise });
    });
    return out.length ? out : null;
  }

  function recomputeRow(i) {
    var tr = panels.rachat.querySelector('[data-line="' + i + '"]'); if (!tr) return;
    var c = calcLine(R.lines[i]);
    var o = tr.querySelector('[data-c="offre"]'); if (o) o.textContent = eur(c.offre_eur);
    var rv = tr.querySelector('[data-c="revente"]'); if (rv) rv.textContent = chf(c.ttc_chf);
    recomputeTotals();
  }
  function recomputeTotals() {
    var t = totals();
    var a = panels.rachat.querySelector('[data-c="total-eur"]'); if (a) a.textContent = eur(t.offreEur);
    var b = panels.rachat.querySelector('[data-c="total-chf"]'); if (b) b.textContent = chf(t.rachatChf);
  }
  function redrawLines() {
    var tb = panels.rachat.querySelector('[data-rc-lines]'); if (tb) tb.innerHTML = linesHtml();
    recomputeTotals();
  }

  function addLine(card) {
    var val = card && card.trendEur != null ? Number(card.trendEur) : 0;
    var game = (panels.rachat.querySelector('[name="game"]') || {}).value || 'pokemon';
    R.lines.push({
      name: (card && card.name) || '', set: (card && card.setName) || '', number: (card && card.number) || '',
      img: (card && card.img) || '', etat: 'NM', langue: 'FR', qty: 1, game: game,
      value_eur: val, reprise_pct: repriseForValue(val),
    });
    redrawLines();
  }

  function renderResults(cards, total) {
    var box = panels.rachat.querySelector('[data-rc-results]'); if (!box) return;
    if (!cards.length) { box.innerHTML = '<p class="empty">Aucune carte trouvée. Essayez un autre nom ou « + Ligne manuelle ».</p>'; return; }
    box.innerHTML = '<div class="rc-cards">' + cards.map(function (c, i) {
      RESULTS[i] = c;
      return '<button type="button" class="rc-cardbtn" data-add="' + i + '">' +
        (c.img ? '<img src="' + esc(cardImg(c.img, 220)) + '" alt="" loading="lazy">' : '<span class="rc-noimg">?</span>') +
        '<span class="rc-cardbtn__name">' + esc(c.name) + '</span>' +
        '<span class="rc-cardbtn__set">' + esc(c.setName) + (c.number ? ' · ' + esc(c.number) : '') + '</span>' +
        '<span class="rc-cardbtn__price">' + (c.trendEur != null ? eur(c.trendEur) : '— €') + '</span>' +
      '</button>';
    }).join('') + '</div>' + (total > cards.length ? '<p class="rc-hint">' + cards.length + ' affichées sur ' + total + '. Affinez la recherche (nom + n°).</p>' : '');
  }
  var RESULTS = {};

  function doSearch(form) {
    if (R.searching) return;
    var name = form.name.value.trim(); if (!name) return;
    var box = panels.rachat.querySelector('[data-rc-results]');
    R.searching = true; if (box) box.innerHTML = '<p class="empty">Recherche…</p>';
    api('POST', 'admin-cards-search', { game: form.game.value, name: name, number: form.number.value.trim() || undefined }).then(function (d) {
      R.searching = false;
      if (!d || !d.ok) { if (box) box.innerHTML = '<p class="empty">' + esc((d && d.error) || 'Erreur.') + '</p>'; return; }
      RESULTS = {};
      renderResults(d.cards || [], d.total || 0);
    }).catch(function () { R.searching = false; if (box) box.innerHTML = '<p class="empty">Erreur réseau.</p>'; });
  }

  // Objet offre (forme commune aperçu / enregistré) pour l'impression.
  function previewOffer() {
    var p = R.params || {};
    var t = totals();
    return {
      offer_number: p.next_number, provisional: true, created_at: new Date().toISOString(),
      client_name: (panels.rachat.querySelector('[data-rc-client]') || {}).value || '',
      payment_mode: (panels.rachat.querySelector('[data-rc-pay]') || {}).value || '',
      eur_chf_rate: (p.eur_chf_buy != null ? p.eur_chf_buy : p.eur_chf), params: p,
      lines: R.lines.map(function (l) { var c = calcLine(l); return { name: l.name, set: l.set, number: l.number, etat: l.etat, langue: l.langue, qty: l.qty, value_eur: l.value_eur, reprise_pct: l.reprise_pct, offre_eur: c.offre_eur, ttc_chf: c.ttc_chf }; }),
      total_offre_eur: t.offreEur, valeur_rachat_chf: t.rachatChf,
    };
  }

  var PAYLBL = { especes: 'Espèces', virement: 'Virement', twint: 'TWINT' };
  function printOffer(offer) {
    var p = R.params || {}; var m = (offer.params && offer.params.merchant) || p.merchant || {};
    var rows = (offer.lines || []).map(function (l, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(l.name || '') + '<br><small>' + esc(l.set || '') + (l.number ? ' · ' + esc(l.number) : '') + '</small></td>' +
        '<td>' + esc(l.etat || '') + '</td><td>' + esc(l.langue || '') + '</td><td class="r">' + (l.qty || 1) + '</td>' +
        '<td class="r">€ ' + Number(l.value_eur || 0).toFixed(2) + '</td><td class="r">' + Number(l.reprise_pct || 0) + ' %</td>' +
        '<td class="r">€ ' + Number(l.offre_eur || 0).toFixed(2) + '</td></tr>';
    }).join('');
    var d = new Date(offer.created_at || Date.now());
    var dateStr = d.toLocaleDateString('fr-CH', { day: '2-digit', month: '2-digit', year: 'numeric' });
    var html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Offre de rachat N°' + offer.offer_number + '</title>' +
      '<style>*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;padding:28px 34px;font-size:12px}' +
      'h1{font-size:19px;margin:0 0 2px}.muted{color:#555}.head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #c8a24a;padding-bottom:12px;margin-bottom:16px}' +
      '.ref{text-align:right}.ref b{font-size:16px}table{width:100%;border-collapse:collapse;margin:10px 0}th,td{border:1px solid #ccc;padding:5px 7px;text-align:left;vertical-align:top}' +
      'th{background:#f3ead2}.r{text-align:right}small{color:#666}.tot{margin-top:14px;width:320px;margin-left:auto}.tot td{border:none;padding:3px 7px}' +
      '.tot .big{font-size:15px;font-weight:bold;border-top:2px solid #c8a24a}.sign{margin-top:46px;display:flex;justify-content:space-between;gap:40px}' +
      '.sign div{flex:1;border-top:1px solid #999;padding-top:5px;color:#555}.note{margin-top:22px;color:#555;font-size:11px}.prov{color:#b00;font-weight:bold}@media print{body{padding:0}}</style></head><body>' +
      '<div class="head"><div><h1>' + esc(m.name || 'Coffre à Dom') + '</h1>' +
        '<div class="muted">' + [m.addr, m.ide ? 'IDE ' + m.ide : '', m.email, m.phone].filter(Boolean).map(esc).join('<br>') + '</div></div>' +
        '<div class="ref"><b>Offre de rachat</b><br>N° ' + offer.offer_number + (offer.provisional ? ' <span class="prov">(provisoire)</span>' : '') + '<br>' + dateStr +
          (offer.client_name ? '<br>Vendeur : ' + esc(offer.client_name) : '') +
          (PAYLBL[offer.payment_mode] ? '<br>Paiement : ' + PAYLBL[offer.payment_mode] : '') + '</div></div>' +
      '<table><thead><tr><th>#</th><th>Carte</th><th>État</th><th>Langue</th><th class="r">Qté</th><th class="r">Valeur</th><th class="r">Reprise</th><th class="r">Offre</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<table class="tot"><tr><td>Total de l\'offre (EUR)</td><td class="r">€ ' + Number(offer.total_offre_eur || 0).toFixed(2) + '</td></tr>' +
        '<tr class="big"><td>Valeur de rachat (CHF)</td><td class="r">CHF ' + Number(offer.valeur_rachat_chf || 0).toFixed(2) + '</td></tr></table>' +
      '<p class="note">Offre de reprise indicative établie sur la base de la cote Cardmarket au ' + dateStr + ', sous réserve de vérification de l\'état des cartes en boutique. Taux EUR→CHF appliqué : ' + Number(offer.eur_chf_rate || p.eur_chf_buy || p.eur_chf || 0).toFixed(4) + '.</p>' +
      '<div class="sign"><div>Signature du vendeur</div><div>Signature ' + esc(m.name || 'Coffre à Dom') + '</div></div>' +
      '<script>window.onload=function(){window.print();}<\/script></body></html>';
    var w = window.open('', '_blank');
    if (!w) { showFlash('Autorisez les fenêtres pop-up pour imprimer.', false); return; }
    w.document.write(html); w.document.close();
  }

  function saveOffer() {
    if (!R.lines.length) { showFlash('Ajoutez au moins une carte.', false); return; }
    var btn = panels.rachat.querySelector('[data-rc-save]'); if (btn) btn.disabled = true;
    api('POST', 'admin-buyback', {
      action: 'create',
      client_name: (panels.rachat.querySelector('[data-rc-client]') || {}).value || '',
      client_note: (panels.rachat.querySelector('[data-rc-note]') || {}).value || '',
      payment_mode: (panels.rachat.querySelector('[data-rc-pay]') || {}).value || '',
      lines: R.lines,
    }).then(function (d) {
      if (btn) btn.disabled = false;
      if (!d || !d.ok) { showFlash((d && d.error) || 'Erreur.', false); return; }
      showFlash('Offre N°' + d.offer.offer_number + ' enregistrée.', true);
      printOffer(d.offer);
      R.lines = []; R.params.next_number = d.offer.offer_number + 1;
      redrawLines();
      var ci = panels.rachat.querySelector('[data-rc-client]'); if (ci) ci.value = '';
      var ni = panels.rachat.querySelector('[data-rc-note]'); if (ni) ni.value = '';
      var pi = panels.rachat.querySelector('[data-rc-pay]'); if (pi) pi.value = '';
      refreshOffers();
    }).catch(function () { if (btn) btn.disabled = false; showFlash('Erreur réseau.', false); });
  }

  function saveParams() {
    var p = { ...R.params, merchant: { ...(R.params.merchant || {}) } };
    panels.rachat.querySelectorAll('[data-pp]').forEach(function (el) {
      var k = el.getAttribute('data-pp');
      if (k === 'paliers') { var pl = strToPaliers(el.value); if (pl) p.paliers = pl; }
      else p[k] = Number(el.value);
    });
    panels.rachat.querySelectorAll('[data-pm]').forEach(function (el) { p.merchant[el.getAttribute('data-pm')] = el.value; });
    api('POST', 'admin-buyback', { action: 'save-params', params: p }).then(function (d) {
      if (d && d.ok) { R.params = d.params; showFlash('Paramètres enregistrés.', true); }
      else showFlash((d && d.error) || 'Erreur.', false);
    }).catch(function () { showFlash('Erreur réseau.', false); });
  }

  function setOfferStatus(id, val, sel) {
    api('POST', 'admin-buyback', { action: 'set-status', id: id, status: val }).then(function (d) {
      if (d && d.ok) { var o = R.offers.filter(function (x) { return x.id === id; })[0]; if (o) o.status = val; if (sel) sel.className = 'rc-status rc-status--' + val; showFlash('Statut mis à jour.', true); }
      else showFlash((d && d.error) || 'Erreur statut.', false);
    }).catch(function () { showFlash('Erreur réseau.', false); });
  }

  function openSell(id) {
    api('POST', 'admin-buyback', { action: 'get', id: id }).then(function (d) {
      if (!d || !d.ok) { showFlash('Offre introuvable.', false); return; }
      if ((CATEGORIES || []).length) sellModal(d.offer);
      else api('GET', 'admin-products').then(function (pd) { if (pd && pd.ok) { PRODUCTS = pd.products || []; CATEGORIES = pd.categories || []; } sellModal(d.offer); }).catch(function () { sellModal(d.offer); });
    }).catch(function () { showFlash('Erreur réseau.', false); });
  }
  // Prix de revente conseillé par unité (revente +5% CM figée, arrondi à 0,05).
  function suggestPrice(l) {
    var qty = Math.max(1, parseInt(l.qty, 10) || 1);
    var unit = (Number(l.cm_chf) || 0) / qty;
    return Math.round(unit / 0.05) * 0.05;
  }
  function sellModal(offer) {
    var cats = CATEGORIES || [];
    var catOpts = '<option value="">(Sans catégorie)</option>' + cats.map(function (c) { return '<option value="' + esc(c.slug) + '">' + esc(c.name) + '</option>'; }).join('');
    var rows = (offer.lines || []).map(function (l, i) {
      var nm = (l.name || 'Carte') + (l.set ? ' — ' + l.set : '') + (l.number ? ' ' + l.number : '') + (l.langue ? ' (' + l.langue + ')' : '');
      return '<tr><td><input type="checkbox" data-sl="' + i + '" checked></td>' +
        '<td><input data-sn="' + i + '" value="' + esc(nm) + '"></td>' +
        '<td class="rc-num">' + (l.qty || 1) + '</td>' +
        '<td><input data-sp="' + i + '" type="number" step="0.05" min="0" value="' + suggestPrice(l) + '"> CHF</td></tr>';
    }).join('');
    var ov = document.createElement('div'); ov.className = 'modal-ov';
    ov.innerHTML = '<div class="modal modal--lg"><button class="modal__x" data-mx>✕</button>' +
      '<h3>Mettre en vente — Offre N°' + offer.offer_number + '</h3>' +
      '<p class="rc-hint">Crée ces cartes comme produits <b>cachés (brouillon)</b> : vous ajoutez les photos et publiez ensuite depuis l\'onglet Produits. Le prix de revente est pré-rempli (modifiable).</p>' +
      '<label class="field"><span>Catégorie</span><select data-scat>' + catOpts + '</select></label>' +
      '<div class="rc-tablewrap"><table class="rc-table"><thead><tr><th></th><th>Produit</th><th class="rc-num">Qté</th><th>Prix revente</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="modal__foot"><span style="flex:1"></span><button class="btn btn--gold" data-screate>Créer les produits (cachés)</button></div>' +
    '</div>';
    document.body.appendChild(ov);
    function close() { ov.remove(); }
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.hasAttribute('data-mx')) close(); });
    ov.querySelector('[data-screate]').addEventListener('click', function () {
      var cat = ov.querySelector('[data-scat]').value || null;
      var pr = R.params || {};
      var buyRate = Number((offer.params && offer.params.eur_chf_buy) != null ? offer.params.eur_chf_buy : (pr.eur_chf_buy != null ? pr.eur_chf_buy : pr.eur_chf)) || 1;
      var jobs = [];
      (offer.lines || []).forEach(function (l, i) {
        var cb = ov.querySelector('[data-sl="' + i + '"]'); if (!cb || !cb.checked) return;
        var name = (ov.querySelector('[data-sn="' + i + '"]').value || '').trim() || l.name || 'Carte';
        var price = Number(ov.querySelector('[data-sp="' + i + '"]').value) || 0;
        var qty = l.qty || 1;
        var costUnit = Math.round(((Number(l.offre_eur) || 0) / qty) * buyRate * 100) / 100; // coût de rachat / unité (CHF)
        var brand = l.game === 'onepiece' ? 'One Piece' : 'Pokémon';
        jobs.push({ product: { name: name, price: price, stock_qty: qty, category: cat, image: l.img || '', brand: brand, visible: false, sku: 'RCH-' + offer.offer_number }, cost_chf: costUnit });
      });
      if (!jobs.length) { showFlash('Sélectionnez au moins une carte.', false); return; }
      var btn = ov.querySelector('[data-screate]'); btn.disabled = true; btn.textContent = 'Création…';
      var done = 0, fail = 0, created = [];
      Promise.all(jobs.map(function (j) {
        return api('POST', 'admin-products', { action: 'create', product: j.product }).then(function (r) {
          if (r && r.ok && r.product) { done++; created.push({ slug: r.product.slug, cost_chf: j.cost_chf, card_name: j.product.name }); }
          else fail++;
        }).catch(function () { fail++; });
      })).then(function () {
        close();
        showFlash(done + ' produit(s) créé(s) en brouillon' + (fail ? ' (' + fail + ' échec)' : '') + '. À compléter dans l\'onglet Produits.', !fail);
        PRODUCTS = []; // forcera un rechargement de l'onglet Produits
        // Enregistre les cartes rachetées (coût) → marge réalisée au tableau de bord.
        if (created.length) api('POST', 'admin-buyback', { action: 'tag-products', offer_id: offer.id, offer_number: offer.offer_number, items: created }).catch(function () {});
        if (done > 0) { api('POST', 'admin-buyback', { action: 'mark-listed', id: offer.id }).then(function () { refreshOffers(); }).catch(function () { refreshOffers(); }); }
      });
    });
  }

  function bindRachat() {
    if (R.bound) return; R.bound = true;
    panels.rachat.addEventListener('change', function (e) {
      var st = e.target.closest('[data-ostatus]'); if (st) { setOfferStatus(st.getAttribute('data-ostatus'), st.value, st); }
    });
    // Saisie dans les lignes (recalcul sans re-render pour garder le focus).
    panels.rachat.addEventListener('input', function (e) {
      var f = e.target.closest('[data-f]'); if (!f) return;
      var tr = f.closest('[data-line]'); if (!tr) return;
      var i = parseInt(tr.getAttribute('data-line'), 10);
      if (!R.lines[i]) return;
      R.lines[i][f.getAttribute('data-f')] = f.value;
      recomputeRow(i);
    });
    panels.rachat.addEventListener('submit', function (e) {
      var s = e.target.closest('[data-rc-search]'); if (s) { e.preventDefault(); doSearch(s); }
    });
    panels.rachat.addEventListener('click', function (e) {
      var add = e.target.closest('[data-add]'); if (add) { addLine(RESULTS[add.getAttribute('data-add')]); return; }
      if (e.target.closest('[data-rc-manual]')) { addLine(null); return; }
      var rm = e.target.closest('[data-rm]'); if (rm) { var tr = rm.closest('[data-line]'); R.lines.splice(parseInt(tr.getAttribute('data-line'), 10), 1); redrawLines(); return; }
      if (e.target.closest('[data-rc-save]')) { saveOffer(); return; }
      if (e.target.closest('[data-rc-print]')) { if (!R.lines.length) { showFlash('Ajoutez au moins une carte.', false); return; } printOffer(previewOffer()); return; }
      if (e.target.closest('[data-rc-clear]')) { R.lines = []; redrawLines(); return; }
      if (e.target.closest('[data-rc-saveparams]')) { saveParams(); return; }
      var rp = e.target.closest('[data-reprint]'); if (rp) {
        api('POST', 'admin-buyback', { action: 'get', id: rp.getAttribute('data-reprint') }).then(function (d) { if (d && d.ok) printOffer(d.offer); else showFlash('Offre introuvable.', false); });
        return;
      }
      var sl = e.target.closest('[data-sell]'); if (sl) {
        var oid = sl.getAttribute('data-sell');
        var off = R.offers.filter(function (x) { return x.id === oid; })[0];
        if (off && off.listed_at && !confirm('Cette offre a déjà été mise en vente le ' + frDate(off.listed_at) + '.\nRecréer les produits ? (des doublons seront créés)')) return;
        openSell(oid); return;
      }
      var od = e.target.closest('[data-odel]'); if (od) {
        if (!confirm('Supprimer définitivement l\'offre N°' + od.getAttribute('data-onum') + ' ?\n(Les produits éventuellement déjà créés ne sont PAS supprimés.)')) return;
        var did = od.getAttribute('data-odel'); od.disabled = true;
        api('POST', 'admin-buyback', { action: 'delete', id: did }).then(function (d) {
          if (d && d.ok) { R.offers = R.offers.filter(function (x) { return x.id !== did; }); var box = panels.rachat.querySelector('[data-rc-offers]'); if (box) box.innerHTML = offersHtml(); showFlash('Offre supprimée.', true); }
          else { od.disabled = false; showFlash((d && d.error) || 'Erreur.', false); }
        }).catch(function () { od.disabled = false; showFlash('Erreur réseau.', false); });
        return;
      }
    });
  }

  /* ========== COMPTABILITÉ (module) ========== */
  var C = { year: new Date().getFullYear(), semester: (new Date().getMonth() < 6 ? 1 : 2), data: null, bound: false };
  var SEMLBL = { 0: 'Année', 1: '1ᵉʳ sem.', 2: '2ᵉ sem.' };

  function loadCompta() {
    panels.compta.innerHTML = '<p class="empty">Chargement…</p>';
    api('POST', 'admin-accounting', { action: 'summary', year: C.year, semester: C.semester }).then(function (d) {
      if (!d || !d.ok) { panels.compta.innerHTML = '<p class="empty">Erreur. As-tu joué <b>supabase/accounting.sql</b> dans Supabase ?</p>'; return; }
      C.data = d; renderCompta(); bindCompta();
    }).catch(function () { panels.compta.innerHTML = '<p class="empty">Erreur réseau.</p>'; });
  }

  function comptaPeriodSel() {
    var now = new Date().getFullYear();
    var years = [now, now - 1, now - 2];
    var yb = years.map(function (y) { return '<button type="button" class="period-btn' + (y === C.year ? ' is-active' : '') + '" data-cyear="' + y + '">' + y + '</button>'; }).join('');
    var sb = [1, 2, 0].map(function (s) { return '<button type="button" class="period-btn' + (s === C.semester ? ' is-active' : '') + '" data-csem="' + s + '">' + SEMLBL[s] + '</button>'; }).join('');
    return '<div class="dash-period"><p class="dash-section-label">Période</p><div class="period-sel">' + yb + '</div><div class="period-sel">' + sb + '</div></div>';
  }

  function expenseRows(d) {
    var rows = '';
    // Rachats automatiques (lecture seule)
    d.buyback.items.forEach(function (b) {
      rows += '<tr class="cx-auto"><td>' + esc(b.date) + '</td><td>Achat</td><td>Rachat cartes</td><td>Rachat N°' + b.number + (b.client ? ' · ' + esc(b.client) : '') + '</td><td>' + esc(b.client || '') + '</td><td class="rc-num">' + chf(b.amount) + '</td><td><span class="cx-lock" title="Issu de l\'onglet Rachat">🔒</span></td></tr>';
    });
    d.expenses.items.forEach(function (e) {
      rows += '<tr><td>' + esc((e.date || '').slice(0, 10)) + '</td><td>' + (e.kind === 'achat' ? 'Achat' : 'Charge') + '</td><td>' + esc(e.category || '') + '</td><td>' + esc(e.label || '') + '</td><td>' + esc(e.supplier || '') + '</td><td class="rc-num">' + chf(e.amount_chf) + '</td><td><button type="button" class="rc-rm" data-cexp-del="' + e.id + '" title="Supprimer">✕</button></td></tr>';
    });
    if (!rows) rows = '<tr><td colspan="7" class="empty">Aucune dépense sur la période. Les rachats acceptés/payés apparaissent ici automatiquement.</td></tr>';
    return rows;
  }

  function renderCompta() {
    var d = C.data;
    var pct = (Number(d.rate) * 100).toFixed(2).replace(/\.00$/, '').replace('.', ',');
    var today = new Date().toISOString().slice(0, 10);
    panels.compta.innerHTML =
      '<div class="cx">' +
      comptaPeriodSel() +
      '<div class="cx-actions"><button type="button" class="btn btn--gold btn--sm" data-cexp-csv>⬇️ Export CSV</button>' +
        '<button type="button" class="btn btn--ghost btn--sm" data-cexp-pdf>🖨️ Récap PDF</button>' +
        '<span class="cx-period">' + esc(d.period.label) + '</span></div>' +
      '<div class="stat-cards">' +
        statCard('Chiffre d\'affaires', chf(d.ca.ttc), d.ca.orders + ' vente' + (d.ca.orders > 1 ? 's' : '') + ' payée' + (d.ca.orders > 1 ? 's' : '') + ' (TTC)') +
        statCard('TVA à payer', chf(d.tva_due), 'taux net TDFN ' + pct + ' %') +
        statCard('Achats', chf(d.totals.achats), 'dont rachats ' + chf(d.buyback.total)) +
        statCard('Charges', chf(d.totals.charges), 'loyer, frais…') +
        statCard('Résultat estimé', chf(d.totals.resultat), 'CA − achats − charges − TVA', (d.totals.resultat < 0 ? 'is-alert' : null)) +
      '</div>' +
      // --- Registre des dépenses ---
      '<section class="rc-sec"><h3>Registre des dépenses (achats &amp; charges)</h3>' +
        '<div class="cx-addform">' +
          '<input type="date" data-cx="date" value="' + today + '">' +
          '<select data-cx="kind"><option value="charge">Charge</option><option value="achat">Achat</option></select>' +
          '<input data-cx="category" placeholder="Catégorie (loyer…)">' +
          '<input data-cx="label" placeholder="Libellé *">' +
          '<input data-cx="supplier" placeholder="Fournisseur">' +
          '<input data-cx="amount" type="number" step="0.05" min="0" placeholder="CHF *" class="cx-amount">' +
          '<button type="button" class="btn btn--gold btn--sm" data-cexp-add>+ Ajouter</button>' +
        '</div>' +
        '<div class="rc-tablewrap"><table class="rc-table"><thead><tr><th>Date</th><th>Type</th><th>Catégorie</th><th>Libellé</th><th>Fournisseur</th><th class="rc-num">Montant</th><th></th></tr></thead><tbody data-cx-rows>' + expenseRows(d) + '</tbody></table></div>' +
        '<p class="rc-hint">Les rachats de cartes acceptés/payés 🔒 sont comptés automatiquement comme achats (gérés depuis l\'onglet Rachat).</p>' +
      '</section>' +
      // --- Paramètres ---
      '<details class="rc-sec rc-params"><summary>⚙️ Paramètres & entreprise</summary>' +
        '<div class="rc-pgrid">' +
          '<label>Taux TVA net (TDFN, %)<input data-cp="tdfn_pct" type="number" step="0.01" value="' + (Number(d.rate) * 100) + '"></label>' +
          '<label>Entreprise<input data-cp="company" value="' + esc(d.company || '') + '"></label>' +
          '<label>IDE<input data-cp="ide" value="' + esc(d.ide || '') + '"></label>' +
        '</div>' +
        '<button type="button" class="btn btn--gold btn--sm" data-cp-save>Enregistrer les paramètres</button>' +
        '<p class="rc-hint">Outil d\'aide : la fiduciaire reste responsable des comptes officiels. TVA au taux de la dette fiscale nette (déclaration semestrielle).</p>' +
      '</details>' +
      '</div>';
  }

  function downloadFile(name, content, mime) {
    try {
      var blob = new Blob(['﻿' + content], { type: mime || 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob); var a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
    } catch (e) { showFlash('Export impossible.', false); }
  }
  function comptaCsv(d) {
    var rate = (Number(d.rate) * 100).toFixed(2);
    var rows = [];
    rows.push(['Coffre à Dom — Comptabilité', d.period.label]);
    rows.push(['Entreprise', d.company, 'IDE', d.ide]);
    rows.push([]);
    rows.push(['Type', 'Date', 'Référence', 'Libellé', 'Tiers', 'Montant CHF']);
    rows.push(['Vente (CA TTC)', d.period.label, d.ca.orders + ' commandes payées', 'Chiffre d\'affaires', '', d.ca.ttc]);
    rows.push(['TVA à payer (TDFN ' + rate + '%)', d.period.label, '', 'TVA due', '', d.tva_due]);
    d.buyback.items.forEach(function (b) { rows.push(['Achat (rachat)', b.date, 'Offre N°' + b.number, 'Rachat de cartes', b.client, b.amount]); });
    d.expenses.items.forEach(function (e) { rows.push([e.kind === 'achat' ? 'Achat' : 'Charge', (e.date || '').slice(0, 10), e.category || '', e.label, e.supplier || '', e.amount_chf]); });
    rows.push([]);
    rows.push(['TOTAL Achats', '', '', '', '', d.totals.achats]);
    rows.push(['TOTAL Charges', '', '', '', '', d.totals.charges]);
    rows.push(['Résultat estimé', '', '', '', '', d.totals.resultat]);
    return rows.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
  }
  function comptaPdf(d) {
    var rate = (Number(d.rate) * 100).toFixed(2).replace(/\.?0+$/, '');
    function money(n) { return 'CHF ' + Number(n || 0).toFixed(2); }
    var exp = '';
    d.buyback.items.forEach(function (b) { exp += '<tr><td>' + b.date + '</td><td>Achat</td><td>Rachat N°' + b.number + (b.client ? ' · ' + esc(b.client) : '') + '</td><td class="r">' + money(b.amount) + '</td></tr>'; });
    d.expenses.items.forEach(function (e) { exp += '<tr><td>' + (e.date || '').slice(0, 10) + '</td><td>' + (e.kind === 'achat' ? 'Achat' : 'Charge') + '</td><td>' + esc(e.label || '') + (e.supplier ? ' · ' + esc(e.supplier) : '') + '</td><td class="r">' + money(e.amount_chf) + '</td></tr>'; });
    if (!exp) exp = '<tr><td colspan="4" style="color:#888">Aucune dépense.</td></tr>';
    var html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Compta ' + esc(d.period.label) + '</title>' +
      '<style>body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;padding:28px 34px;font-size:12px}h1{font-size:18px;margin:0 0 2px}.muted{color:#555}' +
      '.head{border-bottom:2px solid #c8a24a;padding-bottom:10px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:flex-start}' +
      '.kpi{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 16px}.kpi div{border:1px solid #ddd;border-radius:8px;padding:8px 12px;min-width:150px}' +
      '.kpi .l{color:#666;font-size:11px}.kpi .v{font-size:16px;font-weight:bold}table{width:100%;border-collapse:collapse;margin:8px 0}th,td{border:1px solid #ccc;padding:5px 7px;text-align:left}th{background:#f3ead2}.r{text-align:right}' +
      '.tot{margin-top:12px;width:320px;margin-left:auto}.tot td{border:none;padding:3px 7px}.tot .big{font-size:15px;font-weight:bold;border-top:2px solid #c8a24a}.note{margin-top:20px;color:#666;font-size:11px}@media print{body{padding:0}}</style></head><body>' +
      '<div class="head"><div><h1>' + esc(d.company || 'Coffre à Dom') + '</h1><div class="muted">IDE ' + esc(d.ide || '') + '</div></div>' +
      '<div style="text-align:right"><b>Synthèse comptable</b><br>' + esc(d.period.label) + '<br>' + new Date().toLocaleDateString('fr-CH') + '</div></div>' +
      '<div class="kpi">' +
        '<div><div class="l">Chiffre d\'affaires (TTC)</div><div class="v">' + money(d.ca.ttc) + '</div></div>' +
        '<div><div class="l">TVA à payer (TDFN ' + rate + '%)</div><div class="v">' + money(d.tva_due) + '</div></div>' +
        '<div><div class="l">Achats (dont rachats ' + money(d.buyback.total) + ')</div><div class="v">' + money(d.totals.achats) + '</div></div>' +
        '<div><div class="l">Charges</div><div class="v">' + money(d.totals.charges) + '</div></div>' +
      '</div>' +
      '<h3 style="margin:14px 0 4px">Dépenses détaillées</h3>' +
      '<table><thead><tr><th>Date</th><th>Type</th><th>Libellé</th><th class="r">Montant</th></tr></thead><tbody>' + exp + '</tbody></table>' +
      '<table class="tot"><tr><td>Chiffre d\'affaires</td><td class="r">' + money(d.ca.ttc) + '</td></tr>' +
        '<tr><td>− Achats</td><td class="r">' + money(d.totals.achats) + '</td></tr>' +
        '<tr><td>− Charges</td><td class="r">' + money(d.totals.charges) + '</td></tr>' +
        '<tr><td>− TVA à payer</td><td class="r">' + money(d.tva_due) + '</td></tr>' +
        '<tr class="big"><td>Résultat estimé</td><td class="r">' + money(d.totals.resultat) + '</td></tr></table>' +
      '<p class="note">Document d\'aide à la tenue des comptes. La fiduciaire établit les comptes officiels. TVA calculée au taux de la dette fiscale nette (TDFN), déclaration semestrielle.</p>' +
      '<script>window.onload=function(){window.print();}<\/script></body></html>';
    var w = window.open('', '_blank'); if (!w) { showFlash('Autorisez les pop-up pour le PDF.', false); return; }
    w.document.write(html); w.document.close();
  }

  function bindCompta() {
    if (C.bound) return; C.bound = true;
    panels.compta.addEventListener('click', function (e) {
      var y = e.target.closest('[data-cyear]'); if (y) { C.year = parseInt(y.getAttribute('data-cyear'), 10); loadCompta(); return; }
      var s = e.target.closest('[data-csem]'); if (s) { C.semester = parseInt(s.getAttribute('data-csem'), 10); loadCompta(); return; }
      if (e.target.closest('[data-cexp-csv]')) { downloadFile('compta_' + C.data.period.label.replace(/[^\w]+/g, '_') + '.csv', comptaCsv(C.data)); return; }
      if (e.target.closest('[data-cexp-pdf]')) { comptaPdf(C.data); return; }
      if (e.target.closest('[data-cexp-add]')) {
        var get = function (k) { var el = panels.compta.querySelector('[data-cx="' + k + '"]'); return el ? el.value : ''; };
        var body = { action: 'expense-add', date: get('date'), kind: get('kind'), category: get('category'), label: get('label'), supplier: get('supplier'), amount: get('amount') };
        if (!body.label.trim()) { showFlash('Libellé requis.', false); return; }
        if (!(Number(body.amount) > 0)) { showFlash('Montant invalide.', false); return; }
        var btn = e.target.closest('[data-cexp-add]'); btn.disabled = true;
        api('POST', 'admin-accounting', body).then(function (r) { btn.disabled = false; if (r && r.ok) { showFlash('Dépense ajoutée.', true); loadCompta(); } else showFlash((r && r.error) || 'Erreur.', false); }).catch(function () { btn.disabled = false; showFlash('Erreur réseau.', false); });
        return;
      }
      var del = e.target.closest('[data-cexp-del]'); if (del) {
        if (!confirm('Supprimer cette dépense ?')) return;
        api('POST', 'admin-accounting', { action: 'expense-del', id: del.getAttribute('data-cexp-del') }).then(function (r) { if (r && r.ok) loadCompta(); else showFlash('Erreur.', false); });
        return;
      }
      if (e.target.closest('[data-cp-save]')) {
        var g2 = function (k) { var el = panels.compta.querySelector('[data-cp="' + k + '"]'); return el ? el.value : ''; };
        api('POST', 'admin-accounting', { action: 'save-params', tdfn_rate: (Number(g2('tdfn_pct')) || 0) / 100, company: g2('company'), ide: g2('ide') }).then(function (r) { if (r && r.ok) { showFlash('Paramètres enregistrés.', true); loadCompta(); } else showFlash('Erreur.', false); });
        return;
      }
    });
  }

  /* ========== ÉVÉNEMENTS (agenda) ========== */
  var EV = { list: [], bound: false, counts: {}, regs: [] };
  function loadEvtAdmin() {
    panels.evenements.innerHTML = '<p class="empty">Chargement…</p>';
    Promise.all([
      api('POST', 'admin-events', { action: 'list' }),
      api('POST', 'admin-events', { action: 'registrations' }).catch(function () { return null; }),
    ]).then(function (res) {
      var d = res[0];
      if (!d || !d.ok) { panels.evenements.innerHTML = '<p class="empty">' + esc((d && d.error) || 'Erreur.') + '</p>'; return; }
      EV.list = d.events || [];
      var rg = res[1];
      EV.counts = (rg && rg.ok && rg.counts) || {};
      EV.regs = (rg && rg.ok && rg.registrations) || [];
      renderEvtAdmin(); bindEvtAdmin();
    }).catch(function () { panels.evenements.innerHTML = '<p class="empty">Erreur réseau.</p>'; });
  }
  function renderEvtAdmin() {
    var today = new Date().toISOString().slice(0, 10);
    var rows = EV.list.length ? EV.list.map(function (e) {
      var past = (e.date || '') < today;
      var n = EV.counts[e.slug] || 0;
      return '<tr' + (past ? ' class="cx-auto"' : '') + '><td>' + esc((e.date || '').slice(0, 10)) + (e.time ? ' · ' + esc(e.time) : '') + '</td>' +
        '<td>' + (e.cover ? esc(e.cover) + ' ' : '') + esc(e.title) + (past ? ' <em class="seo-hint">passé</em>' : '') + '</td>' +
        '<td>' + esc(e.place || '') + '</td>' +
        '<td>' + (e.visible !== false ? '✅' : '🚫') + '</td>' +
        '<td>' + (n ? '<button type="button" class="btn btn--ghost btn--sm" data-evregs="' + esc(e.slug) + '">👥 ' + n + '</button>' : '<span class="seo-hint">0</span>') + '</td>' +
        '<td class="rc-octa"><button type="button" class="btn btn--ghost btn--sm" data-evedit="' + esc(e.slug) + '">Modifier</button>' +
        '<button type="button" class="btn btn--ghost btn--sm rc-del" data-evdel="' + esc(e.slug) + '" title="Supprimer">🗑️</button></td></tr>';
    }).join('') : '<tr><td colspan="6" class="empty">Aucun événement. Créez-en un.</td></tr>';
    panels.evenements.innerHTML =
      '<div class="promo-head"><p class="ord-stage__hint">Événements de l\'agenda public (<b>/agenda/</b>). Après modification, cliquez « 🚀 Mettre en ligne » pour publier sur le site.</p>' +
      '<button type="button" class="btn btn--gold btn--sm" data-evnew>+ Nouvel événement</button></div>' +
      '<div class="rc-tablewrap"><table class="rc-table"><thead><tr><th>Date</th><th>Titre</th><th>Lieu</th><th>Visible</th><th>Inscrits</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function evtRegsModal(slug) {
    var ev = EV.list.filter(function (x) { return x.slug === slug; })[0] || { title: slug };
    var regs = EV.regs.filter(function (r) { return r.event_slug === slug; });
    var ov = document.createElement('div'); ov.className = 'modal-ov';
    var rows = regs.length ? regs.map(function (r) {
      var when = (r.created_at || '').slice(0, 10);
      return '<tr><td>' + esc(r.full_name || '—') + '</td><td>' + (r.email ? '<a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a>' : '—') + '</td><td>' + esc(r.phone || '—') + '</td><td>' + (r.seats || 1) + '</td><td>' + esc(when) + '</td></tr>';
    }).join('') : '<tr><td colspan="5" class="empty">Aucun inscrit.</td></tr>';
    var emails = regs.map(function (r) { return r.email; }).filter(Boolean).join(', ');
    ov.innerHTML = '<div class="modal modal--lg"><button class="modal__x" data-mx>✕</button>' +
      '<h3>Inscrits — ' + esc(ev.title) + '</h3>' +
      '<div class="rc-tablewrap"><table class="rc-table"><thead><tr><th>Nom</th><th>E-mail</th><th>Tél.</th><th>Places</th><th>Le</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      (emails ? '<label class="field"><span>Tous les e-mails (copier-coller)</span><textarea rows="2" readonly>' + esc(emails) + '</textarea></label>' : '') +
      '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.hasAttribute('data-mx')) ov.remove(); });
  }
  function evtModal(ev) {
    ev = ev || {}; var isNew = !ev.slug;
    var ov = document.createElement('div'); ov.className = 'modal-ov';
    ov.innerHTML = '<div class="modal modal--lg"><button class="modal__x" data-mx>✕</button>' +
      '<h3>' + (isNew ? 'Nouvel événement' : 'Modifier l\'événement') + '</h3>' +
      '<label class="field"><span>Titre *</span><input data-ev="title" value="' + esc(ev.title || '') + '"></label>' +
      '<div class="form__row"><label class="field"><span>Date *</span><input data-ev="date" type="date" value="' + esc((ev.date || '').slice(0, 10)) + '"></label>' +
        '<label class="field"><span>Heure</span><input data-ev="time" placeholder="14h00" value="' + esc(ev.time || '') + '"></label>' +
        '<label class="field"><span>Emoji</span><input data-ev="cover" placeholder="🏆" value="' + esc(ev.cover || '') + '" maxlength="4"></label></div>' +
      '<label class="field"><span>Lieu</span><input data-ev="place" placeholder="Coffre à Dom, Le Bouveret" value="' + esc(ev.place || '') + '"></label>' +
      '<label class="field"><span>Accroche (résumé court)</span><textarea data-ev="excerpt" rows="2">' + esc(ev.excerpt || '') + '</textarea></label>' +
      '<label class="field"><span>Description (texte de la page événement)</span><textarea data-ev="description" rows="3">' + esc(ev.description || '') + '</textarea></label>' +
      '<div class="form__row"><label class="field"><span>Tarif</span><input data-ev="price" placeholder="10 CHF / joueur, Entrée libre…" value="' + esc(ev.price || '') + '"></label>' +
        '<label class="field"><span>Lien d\'inscription (option.)</span><input data-ev="link" placeholder="https://…" value="' + esc(ev.link || '') + '"></label></div>' +
      '<label class="tgl"><input type="checkbox" data-ev="visible"' + (ev.visible !== false ? ' checked' : '') + '><span>Visible sur le site</span></label>' +
      '<div class="modal__foot"><span style="flex:1"></span><button class="btn btn--gold" data-evsave>Enregistrer</button></div>' +
    '</div>';
    document.body.appendChild(ov);
    function close() { ov.remove(); }
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.hasAttribute('data-mx')) close(); });
    ov.querySelector('[data-evsave]').addEventListener('click', function () {
      var g = function (k) { var el = ov.querySelector('[data-ev="' + k + '"]'); return el ? (el.type === 'checkbox' ? el.checked : el.value) : ''; };
      var fields = { title: g('title'), date: g('date'), time: g('time'), cover: g('cover'), place: g('place'), excerpt: g('excerpt'), description: g('description'), price: g('price'), link: g('link'), visible: g('visible') };
      if (!String(fields.title).trim()) { showFlash('Titre requis.', false); return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date)) { showFlash('Date requise (choisissez une date).', false); return; }
      var btn = ov.querySelector('[data-evsave]'); btn.disabled = true; btn.textContent = 'Enregistrement…';
      var req = isNew ? { action: 'create', event: fields } : { action: 'update', slug: ev.slug, fields: fields };
      api('POST', 'admin-events', req).then(function (r) {
        if (r && r.ok) { close(); showFlash('Événement enregistré. Pensez à « 🚀 Mettre en ligne ».', true); loadEvtAdmin(); }
        else { btn.disabled = false; btn.textContent = 'Enregistrer'; showFlash((r && r.error) || 'Erreur.', false); }
      }).catch(function () { btn.disabled = false; btn.textContent = 'Enregistrer'; showFlash('Erreur réseau.', false); });
    });
  }
  function bindEvtAdmin() {
    if (EV.bound) return; EV.bound = true;
    panels.evenements.addEventListener('click', function (e) {
      if (e.target.closest('[data-evnew]')) { evtModal(null); return; }
      var rg = e.target.closest('[data-evregs]'); if (rg) { evtRegsModal(rg.getAttribute('data-evregs')); return; }
      var ed = e.target.closest('[data-evedit]'); if (ed) { var ev = EV.list.filter(function (x) { return x.slug === ed.getAttribute('data-evedit'); })[0]; if (ev) evtModal(ev); return; }
      var dl = e.target.closest('[data-evdel]'); if (dl) {
        if (!confirm('Supprimer cet événement ?')) return;
        api('POST', 'admin-events', { action: 'delete', slug: dl.getAttribute('data-evdel') }).then(function (r) { if (r && r.ok) { showFlash('Supprimé. Pensez à « 🚀 Mettre en ligne ».', true); loadEvtAdmin(); } else showFlash('Erreur.', false); });
        return;
      }
    });
  }

  /* ========== CLIENTS (statistiques « Mon Coffre ») ========== */
  function loadClients() {
    panels.clients.innerHTML = '<p class="empty">Chargement…</p>';
    api('POST', 'admin-stats-clients', {}).then(function (d) {
      if (!d || !d.ok) { panels.clients.innerHTML = '<p class="empty">' + esc((d && d.error) || 'Erreur.') + '</p>'; return; }
      function cell(lbl, val, sub, cls) {
        return '<div class="cst-cell' + (cls ? ' ' + cls : '') + '"><span class="cst-cell__lbl">' + esc(lbl) + '</span><b class="cst-cell__val">' + val + '</b>' + (sub ? '<span class="cst-cell__sub">' + sub + '</span>' : '') + '</div>';
      }
      var gainCls = d.gain >= 0 ? 'is-up' : 'is-down';
      panels.clients.innerHTML =
        '<p class="ord-stage__hint">Statistiques des comptes « Mon Coffre » (données agrégées, anonymes). Valeurs des collections au dernier cours connu.</p>' +
        '<div class="cst-grid">' +
          cell('Comptes clients', d.totalAccounts, (d.newThisMonth ? '+' + d.newThisMonth + ' ce mois' : 'aucun nouveau ce mois')) +
          cell('Comptes avec collection', d.activeAccounts, 'activation ' + d.activationRate + ' %') +
          cell('Valeur totale des collections', chf(d.totalValue), '') +
          cell('Valeur moyenne / compte actif', chf(d.avgValue), '') +
          cell('Cartes enregistrées', d.totalCards, '⌀ ' + d.avgCards + ' / compte actif') +
          cell('Plus-value latente cumulée', (d.gain >= 0 ? '+' : '') + chf(d.gain), '', gainCls) +
          (d.newsletter != null ? cell('Inscrits newsletter', d.newsletter, '') : '') +
        '</div>';
    }).catch(function () { panels.clients.innerHTML = '<p class="empty">Erreur réseau.</p>'; });
  }

  /* ---------- Login ---------- */
  login.addEventListener('submit', function (e) {
    e.preventDefault();
    try { sessionStorage.setItem(KEY, login.querySelector('input[name=password]').value); } catch (e2) {}
    msg.textContent = 'Connexion…'; msg.className = 'form__msg is-ok';
    api('GET', 'admin-stats').then(function (d) {
      if (d && d.ok) { login.hidden = true; if (hero) hero.hidden = true; dash.hidden = false; switchTab('stats'); }
      else { msg.textContent = 'Mot de passe incorrect.'; msg.className = 'form__msg is-err'; }
    }).catch(function () { msg.textContent = 'Mot de passe incorrect.'; msg.className = 'form__msg is-err'; });
  });
  if (pwd()) { api('GET', 'admin-stats').then(function (d) { if (d && d.ok) { login.hidden = true; if (hero) hero.hidden = true; dash.hidden = false; switchTab('stats'); } }).catch(function () {}); }
})();
