/* =========================================================
   COFFRE À DOM — « Mon Coffre » (espace client sécurisé)
   Authentification via Supabase Auth : e-mail + mot de passe, vérification
   e-mail, mot de passe oublié, 2FA Google Authenticator (TOTP) optionnelle.
   Isolation par compte garantie côté base (RLS). Multilingue en interne.
   ========================================================= */
(function () {
  'use strict';
  var root = document.querySelector('[data-account]');
  if (!root) return;
  var cfg = window.__SB__;
  var L = window.__LANG__ || 'fr';
  var B = window.__BASE__ || '';

  var STR = {
    fr: { title: 'Mon Coffre', subtitle: 'Votre espace client sécurisé.', login: 'Connexion', signup: 'Créer un compte', email: 'E-mail', password: 'Mot de passe', name: 'Nom complet', forgot: 'Mot de passe oublié ?', signin_btn: 'Se connecter', signup_btn: 'Créer mon compte', send: 'Envoyer', loading: 'Chargement…', working: 'Un instant…', neterr: '⚠️ Erreur réseau. Réessayez.', not_configured: 'Espace client en cours d’activation. Revenez bientôt.', check_email: 'Vérifiez votre boîte mail : un lien de confirmation vient d’être envoyé.', reset_sent: 'Si un compte existe, un e-mail de réinitialisation vient d’être envoyé.', reset_title: 'Nouveau mot de passe', new_password: 'Nouveau mot de passe', save: 'Enregistrer', saved: 'Enregistré.', pw_min: 'Le mot de passe doit faire au moins 8 caractères.', pw_same: 'Choisissez un mot de passe différent de l’ancien.', pw_saved: 'Mot de passe mis à jour. Vous pouvez vous connecter.', logout: 'Déconnexion', hello: 'Bonjour', my_orders: 'Mes commandes', no_orders: 'Aucune commande pour l’instant.', shop: 'Voir la boutique', profile: 'Mon profil', phone: 'Téléphone', security: 'Sécurité', twofa: 'Double authentification (Google Authenticator)', twofa_on: 'Activée ✅', twofa_off: 'Non activée', enable_2fa: 'Activer la 2FA', disable_2fa: 'Désactiver', scan: 'Scannez ce QR code avec Google Authenticator, puis entrez le code à 6 chiffres :', code6: 'Code à 6 chiffres', verify: 'Valider', mfa_title: 'Vérification en deux étapes', mfa_prompt: 'Entrez le code de votre application Google Authenticator :', tracking: 'Suivi :', paid: 'Payée', pending: 'En attente', failed: 'Échec', cancelled: 'Annulée', boutique: 'Boutique', retrait: 'Retrait en magasin', poste: 'Envoi postal', or: 'ou', bad_login: 'E-mail ou mot de passe incorrect.', bad_code: 'Code incorrect. Réessayez.', confirm_disable: 'Désactiver la double authentification ?' },
    en: { title: 'My Coffre', subtitle: 'Your secure account.', login: 'Sign in', signup: 'Create account', email: 'E-mail', password: 'Password', name: 'Full name', forgot: 'Forgot password?', signin_btn: 'Sign in', signup_btn: 'Create my account', send: 'Send', loading: 'Loading…', working: 'One moment…', neterr: '⚠️ Network error. Try again.', not_configured: 'Account area is being activated. Check back soon.', check_email: 'Check your inbox: a confirmation link has been sent.', reset_sent: 'If an account exists, a reset e-mail has been sent.', reset_title: 'New password', new_password: 'New password', save: 'Save', saved: 'Saved.', pw_min: 'Password must be at least 8 characters.', pw_same: 'Please choose a password different from your old one.', pw_saved: 'Password updated. You can now sign in.', logout: 'Sign out', hello: 'Hello', my_orders: 'My orders', no_orders: 'No orders yet.', shop: 'Go to the shop', profile: 'My profile', phone: 'Phone', security: 'Security', twofa: 'Two-factor authentication (Google Authenticator)', twofa_on: 'Enabled ✅', twofa_off: 'Not enabled', enable_2fa: 'Enable 2FA', disable_2fa: 'Disable', scan: 'Scan this QR code with Google Authenticator, then enter the 6-digit code:', code6: '6-digit code', verify: 'Verify', mfa_title: 'Two-step verification', mfa_prompt: 'Enter the code from your Google Authenticator app:', tracking: 'Tracking:', paid: 'Paid', pending: 'Pending', failed: 'Failed', cancelled: 'Cancelled', boutique: 'In store', retrait: 'Store pickup', poste: 'Postal delivery', or: 'or', bad_login: 'Wrong e-mail or password.', bad_code: 'Wrong code. Try again.', confirm_disable: 'Disable two-factor authentication?' },
    it: { title: 'Il mio Coffre', subtitle: 'Il tuo spazio cliente sicuro.', login: 'Accedi', signup: 'Crea account', email: 'E-mail', password: 'Password', name: 'Nome completo', forgot: 'Password dimenticata?', signin_btn: 'Accedi', signup_btn: 'Crea il mio account', send: 'Invia', loading: 'Caricamento…', working: 'Un attimo…', neterr: '⚠️ Errore di rete. Riprova.', not_configured: 'Area clienti in attivazione. Torna presto.', check_email: 'Controlla la posta: è stato inviato un link di conferma.', reset_sent: 'Se esiste un account, è stata inviata un’e-mail di reimpostazione.', reset_title: 'Nuova password', new_password: 'Nuova password', save: 'Salva', saved: 'Salvato.', pw_min: 'La password deve avere almeno 8 caratteri.', pw_same: 'Scegli una password diversa dalla precedente.', pw_saved: 'Password aggiornata. Ora puoi accedere.', logout: 'Esci', hello: 'Ciao', my_orders: 'I miei ordini', no_orders: 'Ancora nessun ordine.', shop: 'Vai al negozio', profile: 'Il mio profilo', phone: 'Telefono', security: 'Sicurezza', twofa: 'Autenticazione a due fattori (Google Authenticator)', twofa_on: 'Attiva ✅', twofa_off: 'Non attiva', enable_2fa: 'Attiva 2FA', disable_2fa: 'Disattiva', scan: 'Scansiona questo QR code con Google Authenticator, poi inserisci il codice a 6 cifre:', code6: 'Codice a 6 cifre', verify: 'Verifica', mfa_title: 'Verifica in due passaggi', mfa_prompt: 'Inserisci il codice dalla tua app Google Authenticator:', tracking: 'Tracciamento:', paid: 'Pagato', pending: 'In attesa', failed: 'Fallito', cancelled: 'Annullato', boutique: 'In negozio', retrait: 'Ritiro in negozio', poste: 'Spedizione postale', or: 'o', bad_login: 'E-mail o password errati.', bad_code: 'Codice errato. Riprova.', confirm_disable: 'Disattivare l’autenticazione a due fattori?' },
    de: { title: 'Mein Coffre', subtitle: 'Dein sicherer Kundenbereich.', login: 'Anmelden', signup: 'Konto erstellen', email: 'E-Mail', password: 'Passwort', name: 'Vollständiger Name', forgot: 'Passwort vergessen?', signin_btn: 'Anmelden', signup_btn: 'Konto erstellen', send: 'Senden', loading: 'Wird geladen…', working: 'Einen Moment…', neterr: '⚠️ Netzwerkfehler. Erneut versuchen.', not_configured: 'Kundenbereich wird aktiviert. Schau bald wieder vorbei.', check_email: 'Prüfe dein Postfach: Ein Bestätigungslink wurde gesendet.', reset_sent: 'Falls ein Konto existiert, wurde eine E-Mail zum Zurücksetzen gesendet.', reset_title: 'Neues Passwort', new_password: 'Neues Passwort', save: 'Speichern', saved: 'Gespeichert.', pw_min: 'Das Passwort muss mindestens 8 Zeichen haben.', pw_same: 'Bitte wähle ein anderes Passwort als das bisherige.', pw_saved: 'Passwort aktualisiert. Du kannst dich jetzt anmelden.', logout: 'Abmelden', hello: 'Hallo', my_orders: 'Meine Bestellungen', no_orders: 'Noch keine Bestellungen.', shop: 'Zum Shop', profile: 'Mein Profil', phone: 'Telefon', security: 'Sicherheit', twofa: 'Zwei-Faktor-Authentifizierung (Google Authenticator)', twofa_on: 'Aktiv ✅', twofa_off: 'Nicht aktiv', enable_2fa: '2FA aktivieren', disable_2fa: 'Deaktivieren', scan: 'Scanne diesen QR-Code mit Google Authenticator und gib den 6-stelligen Code ein:', code6: '6-stelliger Code', verify: 'Bestätigen', mfa_title: 'Zwei-Schritt-Verifizierung', mfa_prompt: 'Gib den Code aus deiner Google-Authenticator-App ein:', tracking: 'Sendungsverfolgung:', paid: 'Bezahlt', pending: 'Ausstehend', failed: 'Fehlgeschlagen', cancelled: 'Storniert', boutique: 'Im Laden', retrait: 'Abholung im Laden', poste: 'Postversand', or: 'oder', bad_login: 'Falsche E-Mail oder Passwort.', bad_code: 'Falscher Code. Erneut versuchen.', confirm_disable: 'Zwei-Faktor-Authentifizierung deaktivieren?' },
  };
  // Libellés additionnels (Lot 1 : onglets, adresses, newsletter).
  var EXTRA = {
    fr: { tab_profile: 'Profil', tab_orders: 'Mes achats', tab_newsletter: 'Newsletter', tab_security: 'Sécurité', ship_addr: 'Adresse de livraison', bill_addr: 'Adresse de facturation', bill_same: 'Identique à l’adresse de livraison', street: 'Rue', num: 'N°', npa: 'NPA', city: 'Localité', country: 'Pays', newsletter: 'Newsletter', nl_intro: 'Recevez les nouveautés, promos et événements du Coffre.', nl_sub: 'Vous êtes inscrit à la newsletter.', nl_unsub: 'Vous n’êtes pas inscrit à la newsletter.', nl_subscribe: 'M’inscrire', nl_unsubscribe: 'Me désinscrire', nl_done_sub: 'Inscription confirmée ✅', nl_done_unsub: 'Désinscription effectuée.', nl_unavailable: 'Newsletter indisponible pour le moment.' },
    en: { tab_profile: 'Profile', tab_orders: 'My purchases', tab_newsletter: 'Newsletter', tab_security: 'Security', ship_addr: 'Shipping address', bill_addr: 'Billing address', bill_same: 'Same as shipping address', street: 'Street', num: 'No.', npa: 'ZIP', city: 'City', country: 'Country', newsletter: 'Newsletter', nl_intro: 'Get Coffre news, deals and events.', nl_sub: 'You are subscribed to the newsletter.', nl_unsub: 'You are not subscribed to the newsletter.', nl_subscribe: 'Subscribe', nl_unsubscribe: 'Unsubscribe', nl_done_sub: 'Subscription confirmed ✅', nl_done_unsub: 'Unsubscribed.', nl_unavailable: 'Newsletter unavailable right now.' },
    it: { tab_profile: 'Profilo', tab_orders: 'I miei acquisti', tab_newsletter: 'Newsletter', tab_security: 'Sicurezza', ship_addr: 'Indirizzo di spedizione', bill_addr: 'Indirizzo di fatturazione', bill_same: 'Uguale all’indirizzo di spedizione', street: 'Via', num: 'N°', npa: 'CAP', city: 'Località', country: 'Paese', newsletter: 'Newsletter', nl_intro: 'Ricevi novità, offerte ed eventi del Coffre.', nl_sub: 'Sei iscritto alla newsletter.', nl_unsub: 'Non sei iscritto alla newsletter.', nl_subscribe: 'Iscrivimi', nl_unsubscribe: 'Disiscrivimi', nl_done_sub: 'Iscrizione confermata ✅', nl_done_unsub: 'Disiscrizione effettuata.', nl_unavailable: 'Newsletter non disponibile al momento.' },
    de: { tab_profile: 'Profil', tab_orders: 'Meine Einkäufe', tab_newsletter: 'Newsletter', tab_security: 'Sicherheit', ship_addr: 'Lieferadresse', bill_addr: 'Rechnungsadresse', bill_same: 'Gleich wie Lieferadresse', street: 'Strasse', num: 'Nr.', npa: 'PLZ', city: 'Ort', country: 'Land', newsletter: 'Newsletter', nl_intro: 'Erhalte Neuheiten, Angebote und Events vom Coffre.', nl_sub: 'Du bist für den Newsletter angemeldet.', nl_unsub: 'Du bist nicht für den Newsletter angemeldet.', nl_subscribe: 'Anmelden', nl_unsubscribe: 'Abmelden', nl_done_sub: 'Anmeldung bestätigt ✅', nl_done_unsub: 'Abgemeldet.', nl_unavailable: 'Newsletter zurzeit nicht verfügbar.' },
  };
  Object.keys(EXTRA).forEach(function (k) { if (STR[k]) { Object.keys(EXTRA[k]).forEach(function (kk) { STR[k][kk] = EXTRA[k][kk]; }); } });
  // Libellés « Ma collection » (Lot 2).
  var COL = {
    fr: { tab_collection: 'Ma collection', col_add: 'Ajouter une carte', col_game: 'Jeu', col_pokemon: 'Pokémon', col_onepiece: 'One Piece', col_search_ph: 'Nom de la carte…', col_search: 'Chercher', col_no_res: 'Aucune carte trouvée.', col_qty: 'Quantité', col_buy: 'Prix d’achat (CHF)', col_buy_hint: 'Facultatif — ce que vous l’avez payé (même ailleurs)', col_add_btn: 'Ajouter à ma collection', col_added: 'Carte ajoutée ✅', col_empty: 'Votre collection est vide. Ajoutez votre première carte !', col_invested: 'Investi', col_value: 'Valeur actuelle', col_gain: 'Plus-value', col_items: 'cartes', col_market: 'Valeur', col_sell: 'Vendre', col_del: 'Retirer', col_del_confirm: 'Retirer cette carte de votre collection ?', col_update: 'Rafraîchir les cotes', col_updating: 'Mise à jour…', col_updated: 'Valeurs mises à jour ✅', col_sell_confirm: 'Envoyer une demande de revente de cette carte à Coffre à Dom ?', col_sell_done: 'Demande envoyée ✅ Nous revenons vers vous.', col_period: 'Période', per_7d: '7 j', per_1m: '1 mois', per_6m: '6 mois', per_1y: '1 an', per_all: 'Tout', col_chart_empty: 'Le graphique de valeur se construira jour après jour.', col_no_price: 'Non coté', col_evolution: 'Évolution de la valeur' },
    en: { tab_collection: 'My collection', col_add: 'Add a card', col_game: 'Game', col_pokemon: 'Pokémon', col_onepiece: 'One Piece', col_search_ph: 'Card name…', col_search: 'Search', col_no_res: 'No card found.', col_qty: 'Quantity', col_buy: 'Purchase price (CHF)', col_buy_hint: 'Optional — what you paid (even elsewhere)', col_add_btn: 'Add to my collection', col_added: 'Card added ✅', col_empty: 'Your collection is empty. Add your first card!', col_invested: 'Invested', col_value: 'Current value', col_gain: 'Gain', col_items: 'cards', col_market: 'Value', col_sell: 'Sell', col_del: 'Remove', col_del_confirm: 'Remove this card from your collection?', col_update: 'Refresh prices', col_updating: 'Updating…', col_updated: 'Values updated ✅', col_sell_confirm: 'Send a resale request for this card to Coffre à Dom?', col_sell_done: 'Request sent ✅ We’ll get back to you.', col_period: 'Period', per_7d: '7 d', per_1m: '1 month', per_6m: '6 months', per_1y: '1 year', per_all: 'All', col_chart_empty: 'The value chart will build up day by day.', col_no_price: 'Not priced', col_evolution: 'Value over time' },
    it: { tab_collection: 'La mia collezione', col_add: 'Aggiungi una carta', col_game: 'Gioco', col_pokemon: 'Pokémon', col_onepiece: 'One Piece', col_search_ph: 'Nome della carta…', col_search: 'Cerca', col_no_res: 'Nessuna carta trovata.', col_qty: 'Quantità', col_buy: 'Prezzo d’acquisto (CHF)', col_buy_hint: 'Facoltativo — quanto l’hai pagata (anche altrove)', col_add_btn: 'Aggiungi alla collezione', col_added: 'Carta aggiunta ✅', col_empty: 'La tua collezione è vuota. Aggiungi la prima carta!', col_invested: 'Investito', col_value: 'Valore attuale', col_gain: 'Plusvalore', col_items: 'carte', col_market: 'Valore', col_sell: 'Vendi', col_del: 'Rimuovi', col_del_confirm: 'Rimuovere questa carta dalla collezione?', col_update: 'Aggiorna le quotazioni', col_updating: 'Aggiornamento…', col_updated: 'Valori aggiornati ✅', col_sell_confirm: 'Inviare una richiesta di vendita di questa carta a Coffre à Dom?', col_sell_done: 'Richiesta inviata ✅ Ti ricontattiamo.', col_period: 'Periodo', per_7d: '7 g', per_1m: '1 mese', per_6m: '6 mesi', per_1y: '1 anno', per_all: 'Tutto', col_chart_empty: 'Il grafico del valore si costruirà giorno dopo giorno.', col_no_price: 'Non quotata', col_evolution: 'Andamento del valore' },
    de: { tab_collection: 'Meine Sammlung', col_add: 'Karte hinzufügen', col_game: 'Spiel', col_pokemon: 'Pokémon', col_onepiece: 'One Piece', col_search_ph: 'Kartenname…', col_search: 'Suchen', col_no_res: 'Keine Karte gefunden.', col_qty: 'Menge', col_buy: 'Kaufpreis (CHF)', col_buy_hint: 'Optional — was du bezahlt hast (auch anderswo)', col_add_btn: 'Zur Sammlung hinzufügen', col_added: 'Karte hinzugefügt ✅', col_empty: 'Deine Sammlung ist leer. Füge deine erste Karte hinzu!', col_invested: 'Investiert', col_value: 'Aktueller Wert', col_gain: 'Wertzuwachs', col_items: 'Karten', col_market: 'Wert', col_sell: 'Verkaufen', col_del: 'Entfernen', col_del_confirm: 'Diese Karte aus der Sammlung entfernen?', col_update: 'Preise aktualisieren', col_updating: 'Aktualisierung…', col_updated: 'Werte aktualisiert ✅', col_sell_confirm: 'Eine Verkaufsanfrage für diese Karte an Coffre à Dom senden?', col_sell_done: 'Anfrage gesendet ✅ Wir melden uns.', col_period: 'Zeitraum', per_7d: '7 T', per_1m: '1 Monat', per_6m: '6 Monate', per_1y: '1 Jahr', per_all: 'Alles', col_chart_empty: 'Das Wertdiagramm baut sich Tag für Tag auf.', col_no_price: 'Kein Preis', col_evolution: 'Wertentwicklung' },
  };
  Object.keys(COL).forEach(function (k) { if (STR[k]) { Object.keys(COL[k]).forEach(function (kk) { STR[k][kk] = COL[k][kk]; }); } });
  // Libellés « Mes événements » (Lot 3).
  var EV = {
    fr: { tab_events: 'Mes événements', ev_mine: 'Mes inscriptions', ev_upcoming: 'À venir', ev_none_mine: 'Vous n’êtes inscrit à aucun événement.', ev_none_up: 'Aucun événement à venir pour le moment.', ev_register: 'Je m’inscris', ev_unregister: 'Me désinscrire', ev_registered: 'Inscrit ✅', ev_done_reg: 'Inscription confirmée ✅', ev_done_unreg: 'Désinscription effectuée.', ev_confirm_unreg: 'Vous désinscrire de cet événement ?' },
    en: { tab_events: 'My events', ev_mine: 'My registrations', ev_upcoming: 'Upcoming', ev_none_mine: 'You are not registered for any event.', ev_none_up: 'No upcoming events for now.', ev_register: 'Register', ev_unregister: 'Cancel', ev_registered: 'Registered ✅', ev_done_reg: 'Registration confirmed ✅', ev_done_unreg: 'Registration cancelled.', ev_confirm_unreg: 'Cancel your registration for this event?' },
    it: { tab_events: 'I miei eventi', ev_mine: 'Le mie iscrizioni', ev_upcoming: 'In arrivo', ev_none_mine: 'Non sei iscritto a nessun evento.', ev_none_up: 'Nessun evento in arrivo per ora.', ev_register: 'Iscrivimi', ev_unregister: 'Disiscrivimi', ev_registered: 'Iscritto ✅', ev_done_reg: 'Iscrizione confermata ✅', ev_done_unreg: 'Iscrizione annullata.', ev_confirm_unreg: 'Annullare l’iscrizione a questo evento?' },
    de: { tab_events: 'Meine Events', ev_mine: 'Meine Anmeldungen', ev_upcoming: 'Demnächst', ev_none_mine: 'Du bist für keinen Event angemeldet.', ev_none_up: 'Derzeit keine kommenden Events.', ev_register: 'Anmelden', ev_unregister: 'Abmelden', ev_registered: 'Angemeldet ✅', ev_done_reg: 'Anmeldung bestätigt ✅', ev_done_unreg: 'Anmeldung storniert.', ev_confirm_unreg: 'Anmeldung für diesen Event stornieren?' },
  };
  Object.keys(EV).forEach(function (k) { if (STR[k]) { Object.keys(EV[k]).forEach(function (kk) { STR[k][kk] = EV[k][kk]; }); } });
  var S = STR[L] || STR.fr;

  var chf = function (n) { return 'CHF ' + Number(n || 0).toFixed(2); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function frDate(iso) { try { return new Date(iso).toLocaleDateString(L === 'fr' ? 'fr-CH' : L, { day: '2-digit', month: 'long', year: 'numeric' }); } catch (e) { return iso; } }
  function hero(inner) { root.innerHTML = '<header class="page-hero"><span class="page-hero__icon">🗝️</span><h1>' + esc(S.title) + '</h1><p>' + esc(S.subtitle) + '</p></header><div class="acc">' + inner + '</div>'; }
  function msgHtml(m, ok) { return m ? '<p class="acc__msg ' + (ok ? 'is-ok' : 'is-err') + '" role="status">' + esc(m) + '</p>' : ''; }

  if (!cfg || !cfg.url || !cfg.key) { hero('<p class="empty-note">' + esc(S.not_configured) + '</p>'); return; }

  hero('<p class="empty-note">' + esc(S.loading) + '</p>');

  import('https://esm.sh/@supabase/supabase-js@2.45.4').then(function (mod) {
    var sb = mod.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
    var recovery = false;
    sb.auth.onAuthStateChange(function (evt, session) {
      if (evt === 'PASSWORD_RECOVERY') { recovery = true; renderRecovery(sb); return; }
      if (evt === 'SIGNED_OUT') { recovery = false; }
      if (!recovery) route(sb, session);
    });
    sb.auth.getSession().then(function (r) { if (!recovery) route(sb, (r.data && r.data.session) || null); });
  }).catch(function () { hero('<p class="empty-note">' + esc(S.neterr) + '</p>'); });

  // ---- Routing selon l'état d'authentification ----
  function route(sb, session) {
    if (!session) { renderAuth(sb, 'login', ''); return; }
    sb.auth.mfa.getAuthenticatorAssuranceLevel().then(function (aal) {
      var a = aal && aal.data;
      if (a && a.nextLevel === 'aal2' && a.currentLevel !== 'aal2') { renderMfaChallenge(sb); return; }
      renderDashboard(sb, session);
    }).catch(function () { renderDashboard(sb, session); });
  }

  // ---- Connexion / Inscription ----
  function renderAuth(sb, tab, msg, ok) {
    var isLogin = tab !== 'signup';
    hero(
      '<div class="acc-tabs"><button type="button" class="acc-tab' + (isLogin ? ' is-active' : '') + '" data-tab="login">' + esc(S.login) + '</button>' +
      '<button type="button" class="acc-tab' + (!isLogin ? ' is-active' : '') + '" data-tab="signup">' + esc(S.signup) + '</button></div>' +
      '<form class="acc__form acc__form--col" data-auth-form>' +
      (isLogin ? '' : '<input name="name" placeholder="' + esc(S.name) + '" autocomplete="name" required>') +
      '<input name="email" type="email" placeholder="' + esc(S.email) + '" autocomplete="email" required>' +
      '<input name="password" type="password" placeholder="' + esc(S.password) + '" autocomplete="' + (isLogin ? 'current-password' : 'new-password') + '" minlength="8" required>' +
      '<button class="btn btn--gold" type="submit">' + esc(isLogin ? S.signin_btn : S.signup_btn) + '</button>' +
      (isLogin ? '<button type="button" class="acc-link" data-forgot>' + esc(S.forgot) + '</button>' : '') +
      '</form>' + msgHtml(msg, ok));
    root.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { renderAuth(sb, b.getAttribute('data-tab'), ''); }); });
    var fg = root.querySelector('[data-forgot]'); if (fg) fg.addEventListener('click', function () { doForgot(sb); });
    var f = root.querySelector('[data-auth-form]');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = f.email.value.trim(), pw = f.password.value;
      if (pw.length < 8) { renderAuth(sb, tab, S.pw_min, false); return; }
      var btn = f.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = S.working;
      if (isLogin) {
        sb.auth.signInWithPassword({ email: email, password: pw }).then(function (r) {
          if (r.error) { renderAuth(sb, 'login', S.bad_login, false); return; }
          // route() (via onAuthStateChange) gère la suite (2FA éventuelle / dashboard).
        }).catch(function () { renderAuth(sb, 'login', S.neterr, false); });
      } else {
        var name = (f.name ? f.name.value.trim() : '');
        sb.auth.signUp({ email: email, password: pw, options: { data: { full_name: name }, emailRedirectTo: location.origin + location.pathname } }).then(function (r) {
          if (r.error) { renderAuth(sb, 'signup', r.error.message || S.neterr, false); return; }
          renderAuth(sb, 'login', S.check_email, true);
        }).catch(function () { renderAuth(sb, 'signup', S.neterr, false); });
      }
    });
  }

  function doForgot(sb) {
    hero('<form class="acc__form acc__form--col" data-fg><p class="acc__intro">' + esc(S.forgot) + '</p>' +
      '<input name="email" type="email" placeholder="' + esc(S.email) + '" required>' +
      '<button class="btn btn--gold" type="submit">' + esc(S.send) + '</button>' +
      '<button type="button" class="acc-link" data-back>' + esc(S.login) + '</button></form>');
    root.querySelector('[data-back]').addEventListener('click', function () { renderAuth(sb, 'login', ''); });
    root.querySelector('[data-fg]').addEventListener('submit', function (e) {
      e.preventDefault(); var email = e.target.email.value.trim(); var btn = e.target.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = S.working;
      sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }).then(function () { renderAuth(sb, 'login', S.reset_sent, true); }).catch(function () { renderAuth(sb, 'login', S.reset_sent, true); });
    });
  }

  // ---- Réinitialisation du mot de passe (après clic sur le lien e-mail) ----
  function renderRecovery(sb) {
    function draw(msg, ok) {
      hero('<form class="acc__form acc__form--col" data-rec><p class="acc__intro">' + esc(S.reset_title) + '</p>' +
        msgHtml(msg, ok) +
        '<input name="pw" type="password" placeholder="' + esc(S.new_password) + '" minlength="8" autocomplete="new-password" required>' +
        '<button class="btn btn--gold" type="submit">' + esc(S.save) + '</button></form>');
      root.querySelector('[data-rec]').addEventListener('submit', function (e) {
        e.preventDefault(); var pw = e.target.pw.value;
        if (pw.length < 8) { draw(S.pw_min, false); return; }
        var btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = S.working;
        sb.auth.updateUser({ password: pw }).then(function (r) {
          if (r.error) {
            var code = r.error.code || '';
            var m = code === 'same_password' ? S.pw_same
              : (code === 'weak_password' ? S.pw_min
              : (r.error.message || S.neterr));
            draw(m, false); return;
          }
          try { history.replaceState(null, '', location.pathname); } catch (x) {}
          location.reload();
        }, function () { draw(S.neterr, false); });
      });
    }
    draw('', false);
  }

  // ---- Défi 2FA à la connexion ----
  function renderMfaChallenge(sb) {
    sb.auth.mfa.listFactors().then(function (r) {
      var totp = (r.data && r.data.totp) || [];
      var factorId = totp[0] && totp[0].id;
      hero('<form class="acc__form acc__form--col" data-mfa><h3>' + esc(S.mfa_title) + '</h3><p class="acc__intro">' + esc(S.mfa_prompt) + '</p>' +
        '<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="' + esc(S.code6) + '" required>' +
        '<button class="btn btn--gold" type="submit">' + esc(S.verify) + '</button>' +
        '<button type="button" class="acc-link" data-logout>' + esc(S.logout) + '</button></form>');
      root.querySelector('[data-logout]').addEventListener('click', function () { sb.auth.signOut(); });
      root.querySelector('[data-mfa]').addEventListener('submit', function (e) {
        e.preventDefault(); var code = e.target.code.value.trim(); var btn = e.target.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = S.working;
        sb.auth.mfa.challengeAndVerify({ factorId: factorId, code: code }).then(function (res) {
          if (res.error) { renderMfaChallenge(sb); return; }
          sb.auth.getSession().then(function (s) { renderDashboard(sb, s.data.session); });
        }).catch(function () { renderMfaChallenge(sb); });
      });
    });
  }

  // ---- Tableau de bord connecté ----
  var STATUS = { paid: ['✅', S.paid], pending: ['⏳', S.pending], failed: ['⚠️', S.failed], cancelled: ['✖️', S.cancelled] };
  var MODE = { boutique: S.boutique, retrait: S.retrait, poste: S.poste };
  function orderCard(o) {
    var st = STATUS[o.status] || ['•', o.status];
    var items = (o.items || []).map(function (it) { return '<li><span>' + esc(it.name) + ' × ' + it.qty + '</span><b>' + chf(it.total) + '</b></li>'; }).join('');
    var track = o.tracking ? '<p class="acc-ord__track">' + esc(S.tracking) + ' <a href="https://www.post.ch/swisspost-tracking?formattedParcelCodes=' + encodeURIComponent(o.tracking) + '" target="_blank" rel="noopener">' + esc(o.tracking) + '</a></p>' : '';
    return '<article class="acc-ord"><div class="acc-ord__head"><b>' + esc(o.number) + '</b><span class="acc-ord__st">' + st[0] + ' ' + esc(st[1]) + '</span></div>' +
      '<p class="acc-ord__meta">' + esc(frDate(o.date)) + ' · ' + esc(MODE[o.mode] || o.mode || '') + ' · <b>' + chf(o.total) + '</b></p>' +
      (items ? '<ul class="acc-ord__items">' + items + '</ul>' : '') + track + '</article>';
  }

  function renderDashboard(sb, session) {
    var user = session.user;
    var name = (user.user_metadata && user.user_metadata.full_name) || '';
    // Onglets (Lot 1). « Ma collection » et « Mes événements » viendront aux lots 2 et 3.
    var TABS = [['profile', S.tab_profile, '👤'], ['orders', S.tab_orders, '📦'], ['collection', S.tab_collection, '🃏'], ['events', S.tab_events, '📅'], ['newsletter', S.tab_newsletter, '✉️'], ['security', S.tab_security, '🔒']];
    hero(
      '<div class="acc-dash__top"><p class="acc__hello">' + esc(S.hello) + (name ? ' ' + esc(name.split(' ')[0]) : '') + ' 👋<br><span class="acc__email">' + esc(user.email) + '</span></p>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-logout>' + esc(S.logout) + '</button></div>' +
      '<div class="acc-dash__body">' +
      '<nav class="acc-side">' + TABS.map(function (t) { return '<button type="button" class="acc-side__item" data-gotab="' + t[0] + '"><span class="acc-side__ico" aria-hidden="true">' + t[2] + '</span><span class="acc-side__lbl">' + esc(t[1]) + '</span></button>'; }).join('') + '</nav>' +
      '<div class="acc-panel" data-panel><p class="empty-note">' + esc(S.loading) + '</p></div>' +
      '</div>');

    var accWrap = root.querySelector('.acc'); if (accWrap) accWrap.classList.add('acc--dash');
    root.querySelector('[data-logout]').addEventListener('click', function () { sb.auth.signOut(); });
    // Crée la ligne profil si elle n'existe pas encore (sans écraser une existante).
    sb.from('profiles').upsert({ id: user.id, email: user.email, full_name: name }, { onConflict: 'id', ignoreDuplicates: true });

    var panel = root.querySelector('[data-panel]');
    var navBtns = root.querySelectorAll('[data-gotab]');
    function activate(id) {
      navBtns.forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-gotab') === id); });
      if (id === 'orders') renderOrdersPanel(sb, session, panel);
      else if (id === 'collection') renderCollectionPanel(sb, session, user, panel);
      else if (id === 'events') renderEventsPanel(sb, user, panel);
      else if (id === 'newsletter') renderNewsletterPanel(session, panel);
      else if (id === 'security') { panel.innerHTML = '<div data-sec><p class="empty-note">' + esc(S.loading) + '</p></div>'; renderSecurity(sb, panel.querySelector('[data-sec]')); }
      else renderProfilePanel(sb, user, panel);
    }
    navBtns.forEach(function (b) { b.addEventListener('click', function () { activate(b.getAttribute('data-gotab')); }); });
    var hasRsvp = /[?&]rsvp=/.test(location.search); // bouton « Je m'inscris » de l'agenda
    activate(hasRsvp ? 'events' : 'profile');
  }

  // ---- Onglet Profil (coordonnées + adresses de livraison/facturation) ----
  function renderProfilePanel(sb, user, panel) {
    var name = (user.user_metadata && user.user_metadata.full_name) || '';
    function addrGrid(prefix) {
      return '<div class="acc-grid">' +
        '<input class="acc-grid__wide" data-pf="' + prefix + '_rue" placeholder="' + esc(S.street) + '">' +
        '<input data-pf="' + prefix + '_numero" placeholder="' + esc(S.num) + '">' +
        '<input data-pf="' + prefix + '_npa" placeholder="' + esc(S.npa) + '">' +
        '<input data-pf="' + prefix + '_localite" placeholder="' + esc(S.city) + '">' +
        '<input data-pf="' + prefix + '_pays" placeholder="' + esc(S.country) + '">' +
      '</div>';
    }
    panel.innerHTML =
      '<div class="acc__form">' +
        '<input data-pf="full_name" placeholder="' + esc(S.name) + '" value="' + esc(name) + '">' +
        '<input data-pf="phone" placeholder="' + esc(S.phone) + '" value="">' +
        '<h4 class="acc-sub">' + esc(S.ship_addr) + '</h4>' + addrGrid('ship') +
        '<label class="acc-check"><input type="checkbox" data-pf-billsame checked> ' + esc(S.bill_same) + '</label>' +
        '<div data-bill-wrap hidden><h4 class="acc-sub">' + esc(S.bill_addr) + '</h4>' + addrGrid('bill') + '</div>' +
        '<button class="btn btn--gold btn--sm" data-save-profile>' + esc(S.save) + '</button>' +
        '<span data-pf-msg></span>' +
      '</div>';
    var billSame = panel.querySelector('[data-pf-billsame]');
    var billWrap = panel.querySelector('[data-bill-wrap]');
    function syncBill() { billWrap.hidden = billSame.checked; }
    billSame.addEventListener('change', syncBill);
    var FIELDS = ['full_name', 'phone', 'ship_rue', 'ship_numero', 'ship_npa', 'ship_localite', 'ship_pays', 'bill_same', 'bill_rue', 'bill_numero', 'bill_npa', 'bill_localite', 'bill_pays'];
    sb.from('profiles').select(FIELDS.join(',')).eq('id', user.id).maybeSingle().then(function (r) {
      var p = (r && r.data) || {};
      panel.querySelectorAll('[data-pf]').forEach(function (el) { var k = el.getAttribute('data-pf'); if (p[k] != null && p[k] !== '') el.value = p[k]; });
      if (p.bill_same === false) billSame.checked = false;
      syncBill();
    });
    panel.querySelector('[data-save-profile]').addEventListener('click', function () {
      var row = { id: user.id, email: user.email, updated_at: new Date().toISOString(), bill_same: billSame.checked };
      panel.querySelectorAll('[data-pf]').forEach(function (el) { row[el.getAttribute('data-pf')] = el.value.trim(); });
      if (billSame.checked) { ['rue', 'numero', 'npa', 'localite', 'pays'].forEach(function (s) { row['bill_' + s] = row['ship_' + s]; }); }
      var btn = panel.querySelector('[data-save-profile]'); btn.disabled = true;
      sb.from('profiles').upsert(row).then(function (res) {
        btn.disabled = false; panel.querySelector('[data-pf-msg]').innerHTML = msgHtml(res.error ? S.neterr : S.saved, !res.error);
        if (!res.error && row.full_name) sb.auth.updateUser({ data: { full_name: row.full_name } });
      });
    });
  }

  // ---- Onglet Mes achats ----
  function renderOrdersPanel(sb, session, panel) {
    panel.innerHTML = '<div data-orders><p class="empty-note">' + esc(S.loading) + '</p></div>';
    var box = panel.querySelector('[data-orders]');
    fetch('/.netlify/functions/account-orders', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token } })
      .then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok && d.orders.length) box.innerHTML = '<div class="acc-orders">' + d.orders.map(orderCard).join('') + '</div>';
        else box.innerHTML = '<p class="empty-note">' + esc(S.no_orders) + '</p><p><a class="btn btn--ghost btn--sm" href="' + B + '/boutique/">' + esc(S.shop) + '</a></p>';
      }).catch(function () { box.innerHTML = '<p class="empty-note">' + esc(S.neterr) + '</p>'; });
  }

  // ---- Onglet Newsletter ----
  function renderNewsletterPanel(session, panel) {
    panel.innerHTML = '<p class="empty-note">' + esc(S.loading) + '</p>';
    function call(action) {
      return fetch('/.netlify/functions/account-newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ action: action, lang: L }) }).then(function (r) { return r.json(); });
    }
    function draw(subscribed, unavailable, msg, ok) {
      if (unavailable) { panel.innerHTML = '<p class="empty-note">' + esc(S.nl_unavailable) + '</p>'; return; }
      panel.innerHTML = '<div class="acc__form"><p class="acc__intro">' + esc(S.nl_intro) + '</p>' + msgHtml(msg, ok) +
        '<p>' + esc(subscribed ? S.nl_sub : S.nl_unsub) + '</p>' +
        '<button class="btn ' + (subscribed ? 'btn--ghost' : 'btn--gold') + ' btn--sm" data-nl-toggle>' + esc(subscribed ? S.nl_unsubscribe : S.nl_subscribe) + '</button></div>';
      panel.querySelector('[data-nl-toggle]').addEventListener('click', function () {
        var btn = panel.querySelector('[data-nl-toggle]'); btn.disabled = true; btn.textContent = S.working;
        call(subscribed ? 'unsubscribe' : 'subscribe').then(function (d) {
          if (!d || !d.ok) { draw(subscribed, false, S.neterr, false); return; }
          draw(!!d.subscribed, false, subscribed ? S.nl_done_unsub : S.nl_done_sub, true);
        }).catch(function () { draw(subscribed, false, S.neterr, false); });
      });
    }
    call('status').then(function (d) {
      if (!d || !d.ok) { draw(false, false, S.neterr, false); return; }
      draw(!!d.subscribed, !!d.unavailable, '', false);
    }).catch(function () { draw(false, false, S.neterr, false); });
  }

  // ---- Graphique de valeur (SVG, sans dépendance) ----
  function chartSvg(points, period) {
    var now = Date.now(), DAY = 864e5, cut = null;
    if (period === '7d') cut = now - 7 * DAY; else if (period === '1m') cut = now - 30 * DAY;
    else if (period === '6m') cut = now - 182 * DAY; else if (period === '1y') cut = now - 365 * DAY;
    var pts = points.filter(function (p) { return !cut || new Date(p.d).getTime() >= cut; });
    if (pts.length < 2) return '<p class="empty-note">' + esc(S.col_chart_empty) + '</p>';
    var W = 560, Hh = 180, pad = 36;
    var vals = pts.map(function (p) { return p.m; });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (min === max) { min = min * 0.9; max = max * 1.1 || 1; }
    var x0 = new Date(pts[0].d).getTime(), x1 = new Date(pts[pts.length - 1].d).getTime();
    function X(d) { var t = new Date(d).getTime(); return x1 === x0 ? pad : pad + (t - x0) / (x1 - x0) * (W - 2 * pad); }
    function Y(v) { return Hh - pad - (v - min) / (max - min) * (Hh - 2 * pad); }
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p.d).toFixed(1) + ' ' + Y(p.m).toFixed(1); }).join(' ');
    var area = 'M' + X(pts[0].d).toFixed(1) + ' ' + (Hh - pad) + ' ' + pts.map(function (p) { return 'L' + X(p.d).toFixed(1) + ' ' + Y(p.m).toFixed(1); }).join(' ') + ' L' + X(pts[pts.length - 1].d).toFixed(1) + ' ' + (Hh - pad) + ' Z';
    var last = pts[pts.length - 1];
    return '<svg class="col-chart" viewBox="0 0 ' + W + ' ' + Hh + '" role="img">' +
      '<path d="' + area + '" fill="rgba(234,147,0,.14)"/>' +
      '<path d="' + line + '" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linejoin="round"/>' +
      '<circle cx="' + X(last.d).toFixed(1) + '" cy="' + Y(last.m).toFixed(1) + '" r="3.5" fill="var(--gold-2)"/>' +
      '<text x="4" y="14" fill="var(--muted)" font-size="11">' + esc(chf(max)) + '</text>' +
      '<text x="4" y="' + (Hh - pad + 4) + '" fill="var(--muted)" font-size="11">' + esc(chf(min)) + '</text>' +
      '<text x="' + (W - 4) + '" y="' + (Hh - 6) + '" fill="var(--muted)" font-size="11" text-anchor="end">' + esc(frDate(last.d)) + '</text>' +
      '</svg>';
  }

  // ---- Onglet Ma collection (cartes + valeur + plus-value + revente) ----
  function renderCollectionPanel(sb, session, user, panel) {
    panel.innerHTML = '<p class="empty-note">' + esc(S.loading) + '</p>';
    var items = [], snaps = [], period = '1m';
    function totals() { var m = 0, b = 0; items.forEach(function (it) { var q = Math.max(1, it.qty || 1); if (it.market_chf != null) m += it.market_chf * q; if (it.buy_price_chf != null) b += it.buy_price_chf * q; }); return { m: m, b: b }; }
    function render(msg, ok) {
      var t = totals(), gain = t.m - t.b, pct = t.b > 0 ? Math.round(gain / t.b * 100) : null;
      panel.innerHTML =
        '<div class="col-sum">' +
          '<div class="col-sum__cell"><span>' + esc(S.col_invested) + '</span><b>' + chf(t.b) + '</b></div>' +
          '<div class="col-sum__cell"><span>' + esc(S.col_value) + '</span><b>' + chf(t.m) + '</b></div>' +
          '<div class="col-sum__cell ' + (gain >= 0 ? 'is-up' : 'is-down') + '"><span>' + esc(S.col_gain) + '</span><b>' + (gain >= 0 ? '+' : '') + chf(gain) + (pct != null ? ' (' + (gain >= 0 ? '+' : '') + pct + '%)' : '') + '</b></div>' +
          '<div class="col-sum__cell"><span>' + esc(S.col_items) + '</span><b>' + items.length + '</b></div>' +
        '</div>' + msgHtml(msg, ok) +
        '<div class="col-chartbox"><div class="col-chart-head"><h4 class="acc-sub">' + esc(S.col_evolution) + '</h4>' +
          '<div class="col-periods">' + ['7d', '1m', '6m', '1y', 'all'].map(function (p) { return '<button type="button" class="col-per' + (p === period ? ' is-active' : '') + '" data-per="' + p + '">' + esc(S['per_' + p]) + '</button>'; }).join('') + '</div></div>' +
          '<div data-chart>' + chartSvg(snaps, period) + '</div></div>' +
        '<div class="col-actions"><button class="btn btn--gold btn--sm" data-add-card>+ ' + esc(S.col_add) + '</button>' +
          (items.length ? '<button class="btn btn--ghost btn--sm" data-reprice>' + esc(S.col_update) + '</button>' : '') + '</div>' +
        '<div data-addform></div>' +
        '<div class="col-list">' + (items.length ? items.map(itemCard).join('') : '<p class="empty-note">' + esc(S.col_empty) + '</p>') + '</div>';
      panel.querySelectorAll('[data-per]').forEach(function (b) { b.addEventListener('click', function () { period = b.getAttribute('data-per'); panel.querySelector('[data-chart]').innerHTML = chartSvg(snaps, period); panel.querySelectorAll('[data-per]').forEach(function (x) { x.classList.toggle('is-active', x.getAttribute('data-per') === period); }); }); });
      panel.querySelector('[data-add-card]').addEventListener('click', function () { addForm(); });
      var rp = panel.querySelector('[data-reprice]'); if (rp) rp.addEventListener('click', reprice);
      wireItems();
    }
    function itemCard(it) {
      var q = Math.max(1, it.qty || 1);
      var val = it.market_chf != null ? it.market_chf * q : null, buy = it.buy_price_chf != null ? it.buy_price_chf * q : null;
      var gain = (val != null && buy != null) ? val - buy : null;
      return '<div class="col-card" data-id="' + esc(it.id) + '">' +
        (it.image ? '<img class="col-card__img" src="' + esc(it.image) + '" alt="" loading="lazy">' : '<div class="col-card__img col-card__img--ph">🂠</div>') +
        '<div class="col-card__body"><b class="col-card__name">' + esc(it.card_name) + '</b>' +
        '<span class="col-card__meta">' + esc([it.set_name, it.number].filter(Boolean).join(' · ')) + (q > 1 ? ' · ×' + q : '') + '</span>' +
        '<div class="col-card__nums"><span>' + esc(S.col_market) + ' : <b>' + (val != null ? chf(val) : esc(S.col_no_price)) + '</b></span>' +
        (buy != null ? '<span>' + esc(S.col_invested) + ' : ' + chf(buy) + '</span>' : '') +
        (gain != null ? '<span class="' + (gain >= 0 ? 'is-up' : 'is-down') + '">' + (gain >= 0 ? '+' : '') + chf(gain) + '</span>' : '') +
        '</div></div>' +
        '<div class="col-card__act"><button type="button" class="linkbtn" data-sell>' + esc(S.col_sell) + '</button><button type="button" class="linkbtn linkbtn--danger" data-del>' + esc(S.col_del) + '</button></div></div>';
    }
    function wireItems() {
      panel.querySelectorAll('.col-card').forEach(function (card) {
        var id = card.getAttribute('data-id'), it = items.filter(function (x) { return String(x.id) === String(id); })[0]; if (!it) return;
        card.querySelector('[data-sell]').addEventListener('click', function () { sell(it); });
        card.querySelector('[data-del]').addEventListener('click', function () { if (!confirm(S.col_del_confirm)) return; sb.from('collection_items').delete().eq('id', it.id).then(function () { items = items.filter(function (x) { return x.id !== it.id; }); render(); snapshot(); }); });
      });
    }
    function addForm() {
      var box = panel.querySelector('[data-addform]');
      box.innerHTML = '<div class="col-add"><div class="col-add__row">' +
        '<select data-cgame><option value="pokemon">' + esc(S.col_pokemon) + '</option><option value="onepiece">' + esc(S.col_onepiece) + '</option></select>' +
        '<input data-cq placeholder="' + esc(S.col_search_ph) + '">' +
        '<button class="btn btn--gold btn--sm" data-csearch>' + esc(S.col_search) + '</button></div><div data-cres></div></div>';
      var qinp = box.querySelector('[data-cq]');
      function doSearch() {
        var res = box.querySelector('[data-cres]'); res.innerHTML = '<p class="empty-note">' + esc(S.working) + '</p>';
        fetch('/.netlify/functions/account-cards', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ game: box.querySelector('[data-cgame]').value, name: qinp.value.trim() }) })
          .then(function (r) { return r.json(); }).then(function (d) {
            if (!d || !d.ok) { res.innerHTML = '<p class="acc__msg is-err">' + esc((d && d.error) || S.neterr) + '</p>'; return; }
            if (!d.cards.length) { res.innerHTML = '<p class="empty-note">' + esc(S.col_no_res) + '</p>'; return; }
            res.innerHTML = '<div class="col-results">' + d.cards.map(function (c, i) { return '<button type="button" class="col-result" data-ci="' + i + '">' + (c.img ? '<img src="' + esc(c.img) + '" alt="" loading="lazy">' : '') + '<span><b>' + esc(c.name) + '</b><em>' + esc([c.setName, c.number].filter(Boolean).join(' · ')) + '</em><i class="col-result__val">' + (c.marketChf != null ? chf(c.marketChf) : esc(S.col_no_price)) + '</i></span></button>'; }).join('') + '</div>';
            res.querySelectorAll('[data-ci]').forEach(function (b) { b.addEventListener('click', function () { pick(d.cards[+b.getAttribute('data-ci')]); }); });
          }).catch(function () { res.innerHTML = '<p class="acc__msg is-err">' + esc(S.neterr) + '</p>'; });
      }
      box.querySelector('[data-csearch]').addEventListener('click', doSearch);
      qinp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });
      qinp.focus();
    }
    function pick(c) {
      var box = panel.querySelector('[data-addform]');
      box.innerHTML = '<div class="col-add col-add--confirm">' + (c.img ? '<img class="col-add__pic" src="' + esc(c.img) + '" alt="">' : '') +
        '<div class="col-add__form"><b>' + esc(c.name) + '</b><span class="col-card__meta">' + esc([c.setName, c.number].filter(Boolean).join(' · ')) + ' · ' + (c.marketChf != null ? chf(c.marketChf) : esc(S.col_no_price)) + '</span>' +
        '<label class="col-field"><span>' + esc(S.col_qty) + '</span><input type="number" min="1" max="999" value="1" data-nq></label>' +
        '<label class="col-field"><span>' + esc(S.col_buy) + '</span><input type="number" min="0" step="0.05" data-nb></label>' +
        '<small class="col-hint">' + esc(S.col_buy_hint) + '</small>' +
        '<button class="btn btn--gold btn--sm" data-nadd2>' + esc(S.col_add_btn) + '</button></div></div>';
      box.querySelector('[data-nadd2]').addEventListener('click', function () {
        var q = Math.max(1, parseInt(box.querySelector('[data-nq]').value, 10) || 1), bv = box.querySelector('[data-nb]').value.trim();
        var row = { user_id: user.id, game: c.game, card_ref: c.id, card_name: c.name, set_name: c.setName || null, number: c.number || null, image: c.img || null, cm_url: c.cmUrl || null, qty: q, buy_price_chf: bv !== '' ? Number(bv) : null, market_eur: c.marketEur, market_chf: c.marketChf, priced_at: new Date().toISOString() };
        var btn = box.querySelector('[data-nadd2]'); btn.disabled = true;
        sb.from('collection_items').insert(row).select().then(function (r) {
          if (r.error) { btn.disabled = false; return; }
          if (r.data && r.data[0]) items.push(r.data[0]);
          box.innerHTML = ''; render(S.col_added, true); snapshot();
        });
      });
    }
    function sell(it) {
      if (!confirm(S.col_sell_confirm)) return;
      var q = Math.max(1, it.qty || 1);
      fetch('/.netlify/functions/account-sell', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ item_id: it.id, game: it.game, card_name: it.card_name, number: it.number, set_name: it.set_name, qty: q, market_chf: it.market_chf != null ? it.market_chf * q : null, buy_price_chf: it.buy_price_chf != null ? it.buy_price_chf * q : null, lang: L }) })
        .then(function (r) { return r.json(); }).then(function (d) { render(d && d.ok ? S.col_sell_done : S.neterr, !!(d && d.ok)); }).catch(function () { render(S.neterr, false); });
    }
    function reprice() {
      var btn = panel.querySelector('[data-reprice]'); if (btn) { btn.disabled = true; btn.textContent = S.col_updating; }
      fetch('/.netlify/functions/account-collection', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ action: 'reprice' }) })
        .then(function (r) { return r.json(); }).then(function () { load(S.col_updated, true); }).catch(function () { render(S.neterr, false); });
    }
    function snapshot() { fetch('/.netlify/functions/account-collection', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ action: 'snapshot' }) }).then(function () { loadSnaps(); }).catch(function () {}); }
    function loadSnaps() {
      sb.from('collection_snapshots').select('snap_date,total_market_chf,total_buy_chf').eq('user_id', user.id).order('snap_date', { ascending: true }).then(function (r) {
        snaps = ((r && r.data) || []).map(function (s) { return { d: s.snap_date, m: Number(s.total_market_chf) || 0, b: Number(s.total_buy_chf) || 0 }; });
        var ch = panel.querySelector('[data-chart]'); if (ch) ch.innerHTML = chartSvg(snaps, period);
      });
    }
    function load(msg, ok) {
      sb.from('collection_items').select('*').eq('user_id', user.id).order('created_at', { ascending: true }).then(function (r) {
        items = (r && r.data) || []; render(msg, ok); loadSnaps();
      });
    }
    load();
    snapshot(); // instantané du jour à l'ouverture
  }

  // ---- Onglet Mes événements (inscriptions RSVP) ----
  function renderEventsPanel(sb, user, panel) {
    panel.innerHTML = '<p class="empty-note">' + esc(S.loading) + '</p>';
    var todayIso = new Date().toISOString().slice(0, 10);
    var upcoming = [], mine = {};
    var rsvpSlug = (location.search.match(/[?&]rsvp=([^&]+)/) || [])[1];
    if (rsvpSlug) rsvpSlug = decodeURIComponent(rsvpSlug);
    function evMeta(e) { return [frDate(e.date), e.time, e.place].filter(Boolean).join(' · '); }
    function evCard(e, registered) {
      return '<div class="ev-item" data-slug="' + esc(e.slug) + '"><span class="ev-item__emoji">' + (e.cover || '📅') + '</span>' +
        '<div class="ev-item__body"><b>' + esc(e.title) + '</b>' + (e.date ? '<span class="col-card__meta">' + esc(evMeta(e)) + '</span>' : '') + '</div>' +
        (registered ? '<button type="button" class="linkbtn linkbtn--danger" data-unreg>' + esc(S.ev_unregister) + '</button>'
          : '<button type="button" class="btn btn--gold btn--sm" data-reg>' + esc(S.ev_register) + '</button>') + '</div>';
    }
    function render(msg, ok) {
      var mineList = upcoming.filter(function (e) { return mine[e.slug]; }).concat(
        Object.keys(mine).filter(function (s) { return !upcoming.some(function (e) { return e.slug === s; }); }).map(function (s) { return { slug: s, title: mine[s].event_title || s, date: '' }; })
      );
      var toCome = upcoming.filter(function (e) { return !mine[e.slug]; });
      panel.innerHTML = msgHtml(msg, ok) +
        '<h4 class="acc-sub">' + esc(S.ev_mine) + '</h4>' +
        (mineList.length ? '<div class="ev-list">' + mineList.map(function (e) { return evCard(e, true); }).join('') + '</div>' : '<p class="empty-note">' + esc(S.ev_none_mine) + '</p>') +
        '<h4 class="acc-sub acc-sub--mt">' + esc(S.ev_upcoming) + '</h4>' +
        (toCome.length ? '<div class="ev-list">' + toCome.map(function (e) { return evCard(e, false); }).join('') : '<p class="empty-note">' + esc(S.ev_none_up) + '</p>') +
        (toCome.length ? '</div>' : '');
      panel.querySelectorAll('[data-reg]').forEach(function (b) { b.addEventListener('click', function () { doRegister(b.closest('[data-slug]').getAttribute('data-slug')); }); });
      panel.querySelectorAll('[data-unreg]').forEach(function (b) { b.addEventListener('click', function () { if (!confirm(S.ev_confirm_unreg)) return; doUnregister(b.closest('[data-slug]').getAttribute('data-slug')); }); });
    }
    function doRegister(slug) {
      var ev = upcoming.filter(function (e) { return e.slug === slug; })[0];
      sb.from('event_registrations').insert({ user_id: user.id, event_slug: slug, event_title: ev ? ev.title : slug, seats: 1 }).then(function (r) {
        if (!r.error) { mine[slug] = { event_title: ev ? ev.title : slug }; render(S.ev_done_reg, true); } else render(S.neterr, false);
      });
    }
    function doUnregister(slug) {
      sb.from('event_registrations').delete().eq('user_id', user.id).eq('event_slug', slug).then(function (r) {
        if (!r.error) { delete mine[slug]; render(S.ev_done_unreg, true); } else render(S.neterr, false);
      });
    }
    function clearRsvpUrl() { try { history.replaceState(null, '', location.pathname); } catch (e) {} }
    Promise.all([
      sb.from('events').select('slug,title,date,time,place,cover').eq('visible', true).gte('date', todayIso).order('date', { ascending: true }),
      sb.from('event_registrations').select('event_slug,event_title,seats').eq('user_id', user.id),
    ]).then(function (res) {
      upcoming = (res[0] && res[0].data) || [];
      ((res[1] && res[1].data) || []).forEach(function (r) { mine[r.event_slug] = { event_title: r.event_title, seats: r.seats }; });
      if (rsvpSlug && !mine[rsvpSlug] && upcoming.some(function (e) { return e.slug === rsvpSlug; })) {
        var s = rsvpSlug; rsvpSlug = null; clearRsvpUrl(); doRegister(s); return;
      }
      if (rsvpSlug) { rsvpSlug = null; clearRsvpUrl(); }
      render();
    }).catch(function () { panel.innerHTML = '<p class="empty-note">' + esc(S.neterr) + '</p>'; });
  }

  // ---- Section Sécurité (2FA TOTP) ----
  function renderSecurity(sb, box) {
    box = box || root.querySelector('[data-sec]'); if (!box) return;
    sb.auth.mfa.listFactors().then(function (r) {
      var totp = (r.data && (r.data.totp || [])).filter(function (f) { return f.status === 'verified'; });
      if (totp.length) {
        box.innerHTML = '<p>' + esc(S.twofa) + ' : <b>' + esc(S.twofa_on) + '</b></p><button type="button" class="btn btn--ghost btn--sm" data-disable2fa>' + esc(S.disable_2fa) + '</button>';
        box.querySelector('[data-disable2fa]').addEventListener('click', function () {
          if (!confirm(S.confirm_disable)) return;
          sb.auth.mfa.unenroll({ factorId: totp[0].id }).then(function () { renderSecurity(sb, box); });
        });
      } else {
        box.innerHTML = '<p>' + esc(S.twofa) + ' : <b>' + esc(S.twofa_off) + '</b></p><button type="button" class="btn btn--gold btn--sm" data-enable2fa>' + esc(S.enable_2fa) + '</button>';
        box.querySelector('[data-enable2fa]').addEventListener('click', function () { enroll2fa(sb, box); });
      }
    }).catch(function () { box.innerHTML = '<p class="empty-note">' + esc(S.neterr) + '</p>'; });
  }
  function enroll2fa(sb, box) {
    // Nettoie d'éventuels facteurs non vérifiés avant d'en créer un nouveau.
    sb.auth.mfa.listFactors().then(function (r) {
      var unv = (r.data && (r.data.totp || [])).filter(function (f) { return f.status !== 'verified'; });
      Promise.all(unv.map(function (f) { return sb.auth.mfa.unenroll({ factorId: f.id }); })).then(function () {
        sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator ' + Date.now() }).then(function (res) {
          if (res.error) { box.innerHTML = '<p class="empty-note">' + esc(res.error.message || S.neterr) + '</p>'; return; }
          var factorId = res.data.id; var qr = res.data.totp.qr_code; var secret = res.data.totp.secret;
          box.innerHTML = '<p class="acc__intro">' + esc(S.scan) + '</p>' +
            '<div class="acc-qr">' + qr + '</div>' +
            '<p class="acc-secret"><code>' + esc(secret) + '</code></p>' +
            '<form class="acc__form" data-mfa-enroll><input name="code" inputmode="numeric" maxlength="6" placeholder="' + esc(S.code6) + '" required><button class="btn btn--gold btn--sm" type="submit">' + esc(S.verify) + '</button></form><span data-mfa-msg></span>';
          box.querySelector('[data-mfa-enroll]').addEventListener('submit', function (e) {
            e.preventDefault(); var code = e.target.code.value.trim(); var btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = S.working;
            sb.auth.mfa.challenge({ factorId: factorId }).then(function (c) {
              if (c.error) { btn.disabled = false; btn.textContent = S.verify; box.querySelector('[data-mfa-msg]').innerHTML = msgHtml(S.bad_code, false); return; }
              sb.auth.mfa.verify({ factorId: factorId, challengeId: c.data.id, code: code }).then(function (v) {
                if (v.error) { btn.disabled = false; btn.textContent = S.verify; box.querySelector('[data-mfa-msg]').innerHTML = msgHtml(S.bad_code, false); }
                else renderSecurity(sb);
              });
            });
          });
        });
      });
    });
  }
})();
