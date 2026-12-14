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
    var TABS = [['profile', S.tab_profile], ['orders', S.tab_orders], ['newsletter', S.tab_newsletter], ['security', S.tab_security]];
    hero(
      '<div class="acc-dash__top"><p class="acc__hello">' + esc(S.hello) + (name ? ' ' + esc(name.split(' ')[0]) : '') + ' 👋<br><span class="acc__email">' + esc(user.email) + '</span></p>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-logout>' + esc(S.logout) + '</button></div>' +
      '<nav class="acc-tabnav">' + TABS.map(function (t) { return '<button type="button" class="acc-tab2" data-gotab="' + t[0] + '">' + esc(t[1]) + '</button>'; }).join('') + '</nav>' +
      '<div class="acc-panel" data-panel><p class="empty-note">' + esc(S.loading) + '</p></div>');

    root.querySelector('[data-logout]').addEventListener('click', function () { sb.auth.signOut(); });
    // Crée la ligne profil si elle n'existe pas encore (sans écraser une existante).
    sb.from('profiles').upsert({ id: user.id, email: user.email, full_name: name }, { onConflict: 'id', ignoreDuplicates: true });

    var panel = root.querySelector('[data-panel]');
    var navBtns = root.querySelectorAll('[data-gotab]');
    function activate(id) {
      navBtns.forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-gotab') === id); });
      if (id === 'orders') renderOrdersPanel(sb, session, panel);
      else if (id === 'newsletter') renderNewsletterPanel(session, panel);
      else if (id === 'security') { panel.innerHTML = '<div data-sec><p class="empty-note">' + esc(S.loading) + '</p></div>'; renderSecurity(sb, panel.querySelector('[data-sec]')); }
      else renderProfilePanel(sb, user, panel);
    }
    navBtns.forEach(function (b) { b.addEventListener('click', function () { activate(b.getAttribute('data-gotab')); }); });
    activate('profile');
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
