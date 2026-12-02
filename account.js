/* =========================================================
   COFFRE À DOM — « Mon Coffre » (espace client, /mon-compte/)
   Accès sans mot de passe : le client saisit son e-mail → reçoit un lien
   signé → voit l'historique de ses commandes (lecture seule).
   Multilingue en interne (window.__LANG__), aucune dépendance i18n externe.
   ========================================================= */
(function () {
  'use strict';
  var root = document.querySelector('[data-account]');
  if (!root) return;
  var B = window.__BASE__ || '';
  var L = window.__LANG__ || 'fr';

  var STR = {
    fr: { title: 'Mon Coffre', subtitle: 'Retrouvez l’historique de vos commandes, sans mot de passe.', intro: 'Saisissez l’e-mail utilisé lors de vos achats : vous recevrez un lien d’accès sécurisé.', email: 'Votre e-mail', send: 'Recevoir mon lien', sending: 'Envoi…', hello: 'Vos commandes', none: 'Aucune commande trouvée pour cette adresse.', shop: 'Voir la boutique', tracking: 'Suivi :', loading: 'Chargement…', neterr: '⚠️ Erreur réseau. Réessayez.', expired: 'Lien invalide ou expiré. Redemandez un lien d’accès.', paid: 'Payée', pending: 'En attente', failed: 'Échec', cancelled: 'Annulée', boutique: 'Boutique', retrait: 'Retrait en magasin', poste: 'Envoi postal', back: 'Demander un nouveau lien' },
    en: { title: 'My Coffre', subtitle: 'View your order history, no password needed.', intro: 'Enter the e-mail you used for your purchases: you will receive a secure access link.', email: 'Your e-mail', send: 'Send my link', sending: 'Sending…', hello: 'Your orders', none: 'No order found for this address.', shop: 'Go to the shop', tracking: 'Tracking:', loading: 'Loading…', neterr: '⚠️ Network error. Try again.', expired: 'Invalid or expired link. Request a new access link.', paid: 'Paid', pending: 'Pending', failed: 'Failed', cancelled: 'Cancelled', boutique: 'In store', retrait: 'Store pickup', poste: 'Postal delivery', back: 'Request a new link' },
    it: { title: 'Il mio Coffre', subtitle: 'Consulta lo storico dei tuoi ordini, senza password.', intro: 'Inserisci l’e-mail usata per i tuoi acquisti: riceverai un link di accesso sicuro.', email: 'La tua e-mail', send: 'Ricevi il link', sending: 'Invio…', hello: 'I tuoi ordini', none: 'Nessun ordine trovato per questo indirizzo.', shop: 'Vai al negozio', tracking: 'Tracciamento:', loading: 'Caricamento…', neterr: '⚠️ Errore di rete. Riprova.', expired: 'Link non valido o scaduto. Richiedi un nuovo link.', paid: 'Pagato', pending: 'In attesa', failed: 'Fallito', cancelled: 'Annullato', boutique: 'In negozio', retrait: 'Ritiro in negozio', poste: 'Spedizione postale', back: 'Richiedi un nuovo link' },
    de: { title: 'Mein Coffre', subtitle: 'Sieh deine Bestellhistorie – ohne Passwort.', intro: 'Gib die E-Mail-Adresse deiner Einkäufe ein: Du erhältst einen sicheren Zugangslink.', email: 'Deine E-Mail', send: 'Link senden', sending: 'Senden…', hello: 'Deine Bestellungen', none: 'Keine Bestellung für diese Adresse gefunden.', shop: 'Zum Shop', tracking: 'Sendungsverfolgung:', loading: 'Wird geladen…', neterr: '⚠️ Netzwerkfehler. Erneut versuchen.', expired: 'Link ungültig oder abgelaufen. Fordere einen neuen Link an.', paid: 'Bezahlt', pending: 'Ausstehend', failed: 'Fehlgeschlagen', cancelled: 'Storniert', boutique: 'Im Laden', retrait: 'Abholung im Laden', poste: 'Postversand', back: 'Neuen Link anfordern' },
  };
  var S = STR[L] || STR.fr;

  var chf = function (n) { return 'CHF ' + Number(n || 0).toFixed(2); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function q(name) { var m = new RegExp('[?&]' + name + '=([^&]+)').exec(location.search); return m ? decodeURIComponent(m[1]) : ''; }
  function frDate(iso) { try { return new Date(iso).toLocaleDateString(L === 'fr' ? 'fr-CH' : L, { day: '2-digit', month: 'long', year: 'numeric' }); } catch (e) { return iso; } }
  var STATUS = { paid: ['✅', S.paid], pending: ['⏳', S.pending], failed: ['⚠️', S.failed], cancelled: ['✖️', S.cancelled] };
  var MODE = { boutique: S.boutique, retrait: S.retrait, poste: S.poste };

  function box(inner) {
    root.innerHTML = '<header class="page-hero"><span class="page-hero__icon">🗝️</span><h1>' + esc(S.title) + '</h1><p>' + esc(S.subtitle) + '</p></header>' + inner;
  }

  function renderForm(msg, ok) {
    box('<div class="acc">' +
      '<p class="acc__intro">' + esc(S.intro) + '</p>' +
      '<form class="acc__form" data-acc-form><input type="email" name="email" required placeholder="' + esc(S.email) + '" autocomplete="email"><button class="btn btn--gold" type="submit">' + esc(S.send) + '</button></form>' +
      (msg ? '<p class="acc__msg ' + (ok ? 'is-ok' : 'is-err') + '" role="status">' + esc(msg) + '</p>' : '') +
      '</div>');
    var f = root.querySelector('[data-acc-form]');
    if (f) f.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = f.email.value.trim(); var btn = f.querySelector('button');
      btn.disabled = true; btn.textContent = S.sending;
      fetch('/.netlify/functions/account-request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email }) })
        .then(function (r) { return r.json(); })
        .then(function (d) { renderForm((d && d.message) || (d && d.error) || '', !(d && d.error)); })
        .catch(function () { renderForm(S.neterr, false); });
    });
  }

  function orderCard(o) {
    var st = STATUS[o.status] || ['•', o.status];
    var items = (o.items || []).map(function (it) { return '<li><span>' + esc(it.name) + ' × ' + it.qty + '</span><b>' + chf(it.total) + '</b></li>'; }).join('');
    var track = o.tracking ? '<p class="acc-ord__track">' + esc(S.tracking) + ' <a href="https://www.post.ch/swisspost-tracking?formattedParcelCodes=' + encodeURIComponent(o.tracking) + '" target="_blank" rel="noopener">' + esc(o.tracking) + '</a></p>' : '';
    return '<article class="acc-ord"><div class="acc-ord__head"><b>' + esc(o.number) + '</b><span class="acc-ord__st">' + st[0] + ' ' + esc(st[1]) + '</span></div>' +
      '<p class="acc-ord__meta">' + esc(frDate(o.date)) + ' · ' + esc(MODE[o.mode] || o.mode || '') + ' · <b>' + chf(o.total) + '</b></p>' +
      (items ? '<ul class="acc-ord__items">' + items + '</ul>' : '') + track + '</article>';
  }

  function renderOrders(d) {
    if (!d.orders.length) {
      box('<div class="acc"><p class="empty-note">' + esc(S.none) + '</p><p style="text-align:center"><a class="btn btn--ghost" href="' + B + '/boutique/">' + esc(S.shop) + '</a></p></div>');
      return;
    }
    box('<div class="acc"><p class="acc__hello">' + esc(S.hello) + ' · <span class="acc__email">' + esc(d.email) + '</span></p><div class="acc-orders">' + d.orders.map(orderCard).join('') + '</div></div>');
  }

  var token = q('t');
  if (token) {
    box('<p class="empty-note">' + esc(S.loading) + '</p>');
    fetch('/.netlify/functions/account-orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: token }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.ok) renderOrders(d); else renderForm((d && d.error) || S.expired, false); })
      .catch(function () { renderForm(S.neterr, false); });
  } else {
    renderForm('', true);
  }
})();
