# Test sur 20 vidéos

Test fait le 11/12/2026, **sans clé Claude** (extraction par règles seulement).
Bon = le lieu affiché (ou le lien Google Maps) mène au bon endroit.

## Résultat

| | Avant corrections | Après corrections |
|---|---|---|
| Bons | 11 | **15** |
| À moitié | 5 | 3 |
| Faux | 4 | 2 |
| Score (½ point pour « à moitié ») | 13,5 / 20 | **16,5 / 20** |

## Détail (après corrections)

| # | Lien TikTok | Ce que le site affiche | Confiance | Bon ? | Remarque |
|---|---|---|---|---|---|
| 1 | [@inspiration.parisienne](https://www.tiktok.com/@inspiration.parisienne/video/7648609891753413921) | Comme Chez Soi — 19 rue de la Gaîté, Paris 14 | sûr | oui | Corrigé (avant : « Adresse : 19 Rue… ») |
| 2 | [@parisinsider](https://www.tiktok.com/@parisinsider/video/7551831159131442454) | La Tour d'Argent — Paris | probable | oui | Corrigé (avant : « C´est la Tour d'Argent »). Trouvé via Google Maps |
| 3 | [@leparisdalexis](https://www.tiktok.com/@leparisdalexis/video/7318105233341549857) | 50 rue du dessous des berges, Paris 13 | probable | à moitié | Liste de 5 restos : on ne peut pas savoir lequel est filmé |
| 4 | [@parisinsider](https://www.tiktok.com/@parisinsider/video/7038287099828751621) | 21 Blanche — 21 rue Blanche, Paris 9 | sûr | oui | Corrigé (avant : « 21 ») |
| 5 | [@sominiiiiii](https://www.tiktok.com/@sominiiiiii/video/7591168877317475606) | Restaurant Okdongsik — 3 rue de la Michodière, Paris 2 | sûr | oui | |
| 6 | [@leparisdalexis](https://www.tiktok.com/@leparisdalexis/video/7057964924349336837) | 14 rue Montmartre, Paris 1 | sûr | oui | Bonne adresse ; le nom du resto n'est pas dans la légende |
| 7 | [@parisinsider](https://www.tiktok.com/@parisinsider/video/7492835248963669270) | Maison Revka — Paris | probable | oui | Trouvé via Google Maps |
| 8 | [@smashy_burger](https://www.tiktok.com/@smashy_burger/video/7459472006954749206) | Smashy Burger — 47 cours Belsunce, Marseille | probable | à moitié | Nom corrigé (avant : « Saint-Fons ») ; chaîne à 4 adresses |
| 9 | [@koolhalal69](https://www.tiktok.com/@koolhalal69/video/7461297192955907350) | Kool Halal — 20 rue de Marseille, Lyon 7 | sûr | oui | |
| 10 | [@onlyfoodlyon](https://www.tiktok.com/@onlyfoodlyon/video/7263243313728261408) | Rue des Docks, Marseille 2 | sûr | oui | Corrigé (avant : Lyon). Le nom « Zumzum » n'est pas repéré |
| 11 | [@localfoodmarseille](https://www.tiktok.com/@localfoodmarseille/video/7416095010837335329) | Marseille | probable | non | Resto pas nommé dans la légende : il faut analyser la vidéo (V1) |
| 12 | [@silyon69](https://www.tiktok.com/@silyon69/video/6968539879420497158) | Le petit Pavillon — Vallon des Auffes, Marseille 7 | sûr | oui | Corrigé (avant : Marseille seulement) |
| 13 | [@silyon69](https://www.tiktok.com/@silyon69/video/7067247107744304390) | La Maison de la Braise — Marseille | probable | oui | Trouvé via Google Maps |
| 14 | [@lesadressesdemcflyne](https://www.tiktok.com/@lesadressesdemcflyne/video/7217514314591145222) | Lyon | probable | non | Bouchon pas nommé : il faut analyser la vidéo (V1) |
| 15 | [@liyaah.oc](https://www.tiktok.com/@liyaah.oc/video/7448735034955140374) | Mamanelli — 89 rue de la République, Marseille 2 | sûr | oui | |
| 16 | [@kafeibrussels](https://www.tiktok.com/@kafeibrussels/video/7377449022908353824) | Kafei — Bruxelles | probable | à moitié | 3 Kafei à Bruxelles, succursale pas précisée dans la légende |
| 17 | [@my.koffee](https://www.tiktok.com/@my.koffee/video/7525900162481311008) | My Koffee — 8 chaussée d'Anvers, Bruxelles | sûr | oui | Corrigé (avant : rue sans numéro ni nom) |
| 18 | [@lillefood](https://www.tiktok.com/@lillefood/video/7369877505605504288) | PADDO CAFÉ — 19 rue du Cirque, Lille | sûr | oui | Corrigé (avant : mauvaise succursale) |
| 19 | [@nevabordeaux](https://www.tiktok.com/@nevabordeaux/video/7299424854510439713) | 67 Rue Des Remparts Bordeaux | sûr | oui | Bonne adresse (Neva) ; nom plus lisible qu'avant (« 67 ») |
| 20 | [@ltt.bordeaux](https://www.tiktok.com/@ltt.bordeaux/video/7347280671171185953) | Peter Coffee Shop — 10 rue de Guienne, Bordeaux | sûr | oui | |

## Ce qui reste
- **TikTok bloque vite** : à la 2e série, 5 vidéos sur 20 ont été refusées d'affilée (« TikTok bloque les lectures »),
  et sont passées après 90 secondes de pause. Avec du vrai trafic, il faudra un service d'extraction payant.
- Vidéos sans nom de lieu dans la légende (#11, #14) : il faut analyser les images (V1).
- Listes et chaînes (#3, #8, #16) : impossible de savoir quelle adresse est filmée ; le site le dit honnêtement.
- Noms absents de la légende ou écrits sans 📍 (#6, #10, #19) : la clé Claude devrait aider.
