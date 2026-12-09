# Rapport visuel — Studio CarPlay 3.3

Audit exécuté le 9 décembre 2026 par `node tests/visual.cjs` (Chromium, Playwright), puis relecture des captures à l’œil.

## 1. Méthode

- **20 écrans** ouverts sur les données de démonstration : capabilities, clients, dashboard, deliveries, exports, inspirations, layout, library, library-univers, order-detail, orders, previews, settings, template-detail, templates, theme-editor, themes, universe-editor, wallpaper-studio, widget-studio. Trois écrans sont des fenêtres ouvertes par le script : fiche commande, éditeur d’univers, fiche de modèle.
- **9 largeurs** : 375 px, 390 px, 430 px, 768 px, 820 px, 1024 px, 1280 px, 1440 px, 1920 px (téléphones, tablettes, bureau). Langue française, fuseau de Paris, animations réduites.
- **180 captures pleine page** dans `tests/out/visual/` (non incluses dans le ZIP, car régénérables). Une sélection est jointe dans `docs/captures-v3.3/`.
- **Mesures automatiques**, pour chaque élément visible : défilement horizontal, élément qui déborde ou est coupé par sa section, texte coupé ou tronqué, image ou canvas déformé, commandes superposées, cible tactile trop petite, commande sans nom accessible, contenu caché sous la barre d’onglets mobile.
- **Contraste (nouveau en 3.3)** : rapport de contraste WCAG de chaque texte sur son fond, quand ce fond est uni (seuil 4,5:1, ou 3:1 pour un grand texte). Les textes sur dégradé ou image ne sont pas mesurés.
- **Clavier (nouveau en 3.3)** : 30 appuis sur Tab sur 6 écrans, à 1440 px. Le script vérifie que chaque élément atteint a un anneau de focus visible et un nom accessible. Il ouvre ensuite une fenêtre et vérifie que le focus y entre et que Échap la ferme en rendant le focus au bouton d’origine.
- **Centrage du rendu widget**, mesuré sur les pixels réellement dessinés.
- **Relecture à l’œil** des captures des écrans nouveaux ou modifiés, aux largeurs extrêmes (375 et 1920 px) et intermédiaires.

## 2. Résultats

| Constat | Premier passage 3.3 | Final |
|---|---|---|
| Défilement horizontal de la page | 0 | 0 |
| Élément qui déborde de sa section | 0 | 0 |
| Élément coupé par sa section | 0 | 0 |
| Élément hors de l’écran | 0 | 0 |
| Texte coupé net | 0 | 0 |
| Texte tronqué sans texte complet disponible | 0 | 0 |
| Image déformée | 0 | 0 |
| Canvas déformé | 0 | 0 |
| Commandes qui se chevauchent | 0 | 0 |
| Cible tactile trop petite | 0 | 0 |
| Commande sans nom accessible | 0 | 0 |
| Contenu masqué par la barre d’onglets | 0 | 0 |
| Contraste insuffisant (WCAG AA) | 9 (légende des emplacements de l’éditeur de thème, 3,78:1) | 0 |
| Troncature volontaire, texte complet en infobulle (information) | 136 | 136 |

Erreurs JavaScript pendant l’audit : **aucune**.

Le premier passage complet (9 largeurs) n’a relevé qu’un défaut : la légende « Emplacement N » des tableaux de l’éditeur de thème (blanc à 40 % d’opacité, 3,78:1). Elle passe à 62 % d’opacité (environ 7,8:1), et la mention « Libre » des emplacements vides passe de 30 % à 60 %. Un nouveau passage sur les écrans de thème (9 largeurs), puis l’audit complet final, ne relèvent plus aucun constat.

Avant ce passage complet, des passages partiels avaient déjà conduit à corriger :

| Zone | Défaut | Correction |
|---|---|---|
| Texte tertiaire (dates, compteurs, aides) | Contraste de 3,2:1 à 3,9:1 selon le fond | `--text-3` éclairci de `#6e6e78` à `#8e8e98` (4,9:1 au moins). |
| Bouton de type actif (Widget Studio) | Contour d’état « actif » confondu avec l’anneau de focus | Le contour d’état ne s’affiche plus quand le bouton a le focus clavier. |
| Pied des fenêtres (390 px) | Boutons et listes qui débordaient | Pied qui revient à la ligne, listes sur toute la largeur sous 640 px. |
| Listes dans les cartes sans marge | Débordement de 4 px | Marge des lignes cliquables neutralisée dans ces cartes. |
| Cartes d’univers | Nom tronqué | Titre sur deux lignes. |
| Indicateurs du tableau de bord, résumé des modèles | Texte tronqué sans infobulle | Texte complet en infobulle (`title`). |

Relecture à l’œil (captures du tableau de bord à 1920 px) : l’accord « 1 nouvelles » dans l’indicateur « À qualifier » a été corrigé (« 1 nouvelle »).

Les troncatures volontaires restantes (texte complet en infobulle ou dans la fiche ouverte au clic) concernent : le résumé des modèles limité à deux lignes, la sous-ligne des indicateurs du tableau de bord, la demande résumée sur les cartes de commande et quelques noms longs dans les listes.

## 3. Clavier

| Écran | Éléments atteints | Sans anneau de focus | Sans nom accessible |
|---|---|---|---|
| dashboard | 30 | 0 | 0 |
| orders | 29 | 0 | 0 |
| templates | 30 | 0 | 0 |
| widget-studio | 30 | 0 | 0 |
| library-univers | 30 | 0 | 0 |
| settings | 29 | 0 | 0 |

Fenêtre (éditeur d’univers) : focus placé dans la fenêtre : **oui** ; Échap ferme et rend le focus au bouton d’origine : **oui**.

## 4. Centrage mesuré du rendu widget

Widget de 170 pt, texte « Bonne route », rendu par le moteur web. Ce moteur suit la même géométrie que `DesignRenderer.swift`.

| Cas | Écart horizontal | Écart vertical | Bord gauche du texte | Attendu | Résultat |
|---|---|---|---|---|---|
| Centré | 0.25 pt | -1.38 pt | 40.25 pt | 0 pt / 0 pt | conforme |
| Décalé de +10 pt / −8 pt | 10.25 pt | -9.38 pt | 50.25 pt | 10 pt / -8 pt | conforme |
| Gauche, marges 16 pt | -22.13 pt | -1.38 pt | 17.75 pt | bord gauche à 16 pt | conforme |
| Gauche, marges 28 pt | -10.13 pt | -1.38 pt | 29.75 pt | bord gauche à 28 pt | conforme |

L’écart vertical d’environ −1,4 pt vient de la forme des lettres ; la boîte de ligne est centrée.

![Positionnement mesuré](captures-v3.3/positionnement-widget.jpg)

## 5. Captures (sélection)

Les captures de 375 à 820 px sont prises en pleine page : la barre d’onglets mobile, fixe, apparaît au niveau du bas de l’écran initial et non en bas de l’image. Les captures sont recadrées en hauteur.

### dashboard · 375 px

![dashboard 375](captures-v3.3/dashboard-375.jpg)

### dashboard · 1920 px

![dashboard 1920](captures-v3.3/dashboard-1920.jpg)

### orders · 1280 px

![orders 1280](captures-v3.3/orders-1280.jpg)

### order-detail · 430 px

![order-detail 430](captures-v3.3/order-detail-430.jpg)

### clients · 768 px

![clients 768](captures-v3.3/clients-768.jpg)

### widget-studio · 390 px

![widget-studio 390](captures-v3.3/widget-studio-390.jpg)

### widget-studio · 1440 px

![widget-studio 1440](captures-v3.3/widget-studio-1440.jpg)

### wallpaper-studio · 1024 px

![wallpaper-studio 1024](captures-v3.3/wallpaper-studio-1024.jpg)

### layout · 820 px

![layout 820](captures-v3.3/layout-820.jpg)

### templates · 1440 px

![templates 1440](captures-v3.3/templates-1440.jpg)

### template-detail · 390 px

![template-detail 390](captures-v3.3/template-detail-390.jpg)

### library-univers · 1280 px

![library-univers 1280](captures-v3.3/library-univers-1280.jpg)

### universe-editor · 375 px

![universe-editor 375](captures-v3.3/universe-editor-375.jpg)

### universe-editor · 1440 px

![universe-editor 1440](captures-v3.3/universe-editor-1440.jpg)

### exports · 768 px

![exports 768](captures-v3.3/exports-768.jpg)

### settings · 1920 px

![settings 1920](captures-v3.3/settings-1920.jpg)

## 6. Limites de ce contrôle

- Navigateur testé : Chromium seulement. Safari (Mac, iPhone) et Firefox restent à vérifier à la main.
- Le rendu iOS des widgets n’a pas pu être capturé : aucun Mac ni Xcode. Le centrage est mesuré sur le moteur web.
- Contraste mesuré uniquement sur fond uni ; pas de test avec un lecteur d’écran réel.
- La relecture à l’œil porte sur les captures, pas sur chaque interaction (menus ouverts, glisser-déposer).
- Aucune image de référence n’était jointe à la demande : pas de comparaison avec des maquettes.
