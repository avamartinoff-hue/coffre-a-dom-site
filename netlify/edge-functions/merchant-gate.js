// Fonction edge Netlify — réserve /google-merchant.xml aux robots Google.
//
// Le flux produits (titre, prix, promo, lien) est une source « prête à l'emploi »
// idéale pour les bots de surveillance (monitor bots) qui alertent les reventes.
// Google (Shopping / Merchant Center) doit pouvoir le lire ; personne d'autre n'en
// a besoin. On laisse donc passer les User-Agents Google et on bloque le reste (403).
//
// ⚠️ Le User-Agent est falsifiable : ceci stoppe les bots paresseux qui récupèrent
// simplement l'URL, pas un attaquant déterminé qui se fait passer pour Googlebot.
// C'est une première barrière, à compléter si besoin (chemin secret, Cloudflare…).

const GOOGLE_UA = /google|feedfetcher|adsbot|storebot/i;

export default async (request, context) => {
  const ua = request.headers.get('user-agent') || '';
  if (GOOGLE_UA.test(ua)) {
    // Robot Google reconnu → on sert le fichier statique normalement.
    return context.next();
  }
  // Tout le reste (navigateurs, bots de surveillance, scrapers) → accès refusé.
  return new Response('Forbidden', {
    status: 403,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Robots-Tag': 'noindex',
      'Cache-Control': 'no-store',
    },
  });
};

export const config = { path: '/google-merchant.xml' };
