# C'est où ? — trouver le lieu d'une vidéo TikTok (V0)

Colle le lien d'une vidéo TikTok : le site lit la légende, repère les indices de lieu
et cherche le lieu sur OpenStreetMap. Il affiche le lieu probable, un niveau de
confiance (sûr / probable / incertain) et les indices utilisés.

## Lancer en local

```powershell
npm install
copy .env.example .env   # puis mets ta clé ANTHROPIC_API_KEY dedans (optionnel)
npm start
```

Ouvre http://localhost:3000.

Sans clé Claude, le site marche avec une extraction par règles (📍, « chez X », hashtags
de ville). Avec une clé, Claude lit la légende et trouve beaucoup plus de lieux.

## Comment ça marche

| Étape | Fichier | Détail |
|---|---|---|
| 1. Infos de la vidéo | `lib/tiktok.js` | Lit la page publique TikTok : légende, compte, **lieu tagué**, textes affichés. (L'oEmbed officiel ne donne plus la légende.) |
| 2. Indices | `lib/rules.js` (gratuit) | Adresses postales, « 📍 Nom », comptes @mentionnés, « chez X », villes et arrondissements (hashtags, codes postaux). Si une clé Claude est configurée, `lib/extract.js` utilise l'IA à la place. |
| 3. Carte | `lib/geocode.js` | OpenStreetMap Nominatim, gratuit, 1 requête/seconde max. |
| 4. Confiance | `lib/analyze.js` | Sûr = lieu précis trouvé et nommé explicitement ; probable = lieu trouvé mais ambigu (chaîne, ville seule citée) ; incertain = indices faibles. |

API : `GET /api/search?url=<lien TikTok>` (`api/search.js`), limitée à 10 recherches/minute par IP.

## Mettre en ligne (Vercel)

1. Pousse le code sur GitHub (le `.env` est ignoré, ne le mets jamais en ligne).
2. Importe le dépôt sur vercel.com.
3. Ajoute `ANTHROPIC_API_KEY` dans *Settings → Environment Variables*.
4. Déploie et teste l'adresse publique.

## Limites connues

- **TikTok limite les lectures anonymes** : après quelques vidéos d'affilée depuis la même
  adresse IP, il renvoie une page vide ou anti-robot. Le site réessaie 2 fois et garde chaque
  vidéo en cache 6 h, mais avec beaucoup de visiteurs il faudra un service d'extraction payant.
- La lecture de la page TikTok peut aussi casser si TikTok change son format.
- La limite de requêtes est en mémoire : sur Vercel, chaque instance a son compteur.
- Le cache des recherches carte est en mémoire aussi.
