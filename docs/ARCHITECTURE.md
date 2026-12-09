# Architecture (version 3.3)

## Vue d'ensemble

```
Studio web (ce dépôt, HTML/CSS/JS sans dépendance)          App iOS (ios/, SwiftUI + WidgetKit)
┌──────────────────────────────────────────────┐           ┌────────────────────────────────────┐
│ Pages (assets/js/pages)                      │           │ App : import, emplacements, guide  │
│   ↓ actions data-act, routeur par hash       │  pack     │ Shared : modèles, stockage, rendu  │
│ Moteurs (assets/js/engine)                   │ ───────►  │ Widget : 5 widgets systemSmall     │
│   widget-render · wallpaper · pack · zip ·   │ .studio-  │   ↓                                │
│   pdf · guide                                │ carplay   │ CarPlay (iOS 26+) · iPhone         │
│ Données (assets/js/core)                     │           └────────────────────────────────────┘
│   store → db.adapter (IndexedDB aujourd'hui, │
│   Supabase demain, même interface)           │
└──────────────────────────────────────────────┘
```

## Web

- **Sans outil de build** : `index.html` charge des scripts classiques dans l'ordre. Ils s'enregistrent sous `window.SC`.
- `core/` :
  - `util` : formatage, images, téléchargements, icônes ;
  - `db` : adaptateur IndexedDB `studio-carplay-v3`, avec repli en mémoire ;
  - `store` : état, journal, images, sauvegarde et restauration ; contrôle d'intégrité (`integrity`) et réparation sans suppression (`repair`) ; dernière erreur d'écriture mémorisée (`lastError`) ; exports conservés avec leur fichier (25 Mo au plus) ;
  - `migrate` : reprise de l'ancienne version, démonstration ou studio vierge ; en 3.3, ajout idempotent des univers prédéfinis et de leurs champs de style, sans toucher à un univers modifié ou supprimé par l'utilisateur ;
  - `router` : hash et View Transitions ;
  - `ui` : modales, toasts, palette de commandes, animations au défilement.
- `data/` :
  - `schema` : statuts des commandes et des créations, services, profil véhicule, spec des widgets et normalisation, calques (`LAYER_TYPES`, `newLayer`), univers (`UNIVERSES`, `normalizeUniverse`, `applyUniverse`) ;
  - `capabilities` : référentiel Apple vérifié, avec ses sources ;
  - `templates` : 19 modèles intégrés et 11 catégories (`SC.templateCategories`). Les modèles personnels sont dans la table `templates`.
- `engine/` :
  - `widget-render` : rendu canvas, identique à la mise en page SwiftUI, y compris les calques et les effets de texte ; la météo et la batterie affichent « --° » et « --% », sauf valeurs d'exemple marquées « EXEMPLE » (aperçu uniquement) ;
  - `wallpaper-engine` : calques (textes, formes, images et logos), filtres prédéfinis, fond uni, dégradé ou transparent, repères écran verrouillé et écran d'accueil, formats iPhone, présentation et autoradio, application d'un univers ;
  - `pack` : `.studiocarplay` ;
  - `zip` : écrivain ZIP STORE ;
  - `pdf` : PDF image ;
  - `guide` : guide client HTML ;
  - `theme-engine` : thèmes (génération des specs, lisibilité, signatures de retouche, scènes, couverture, visuel vertical, page de vente, kit ZIP).
- `pages/` : une page par route, avec `render()` et `mount()`. Les actions passent par `SC.actions` (attribut `data-act`).

## Format partagé

- Spec de widget : `studiocarplay.widget/1`.
- Pack : `studiocarplay.pack` v1.
- Schéma JSON : `schema/studiocarplay-pack.schema.json`.
- Le web normalise via `SC.schema.normalizeWidget` ; Swift décode avec les mêmes bornes (`DesignModels.swift`).
- Toute nouvelle propriété doit être ajoutée aux trois endroits : schéma JSON, rendu web et rendu Swift.
- Cadrage du visuel : `foreground.focusX` et `focusY` (0 à 1) et `zoom` (1 à 3). Formule commune : bord gauche = (W − w) × focusX.
- Positionnement du contenu (version 3.2), dans `style` :
  - `inset` : marges intérieures, de 8 à 28 pt, 16 par défaut ;
  - `offsetX` et `offsetY` : décalage du bloc, de −24 à 24 pt, 0 par défaut ;
  - `spacing` : espace entre les éléments du texte, de 0 à 12 pt, 0 par défaut. Comme `VStack(spacing:)` en Swift ; les deux lignes du texte principal restent un seul élément.

  Les packs antérieurs, sans ces champs, s'affichent comme avant. La signature de retouche des thèmes (`T.sig`) ignore ces champs tant qu'ils gardent leur valeur par défaut. Ainsi, les widgets de thème existants ne sont pas signalés « retouchés » à tort.
- Calques (version 3.3), dans `spec.layers` pour les types composés (météo, batterie, bienvenue, événement, saisonnier, logo, combiné) :
  - 12 calques au plus, repère de 170 × 170 pt, origine en haut à gauche ; chaque calque a `x`, `y`, `w`, `h`, `hidden`, `locked`, `opacity` ;
  - types : texte (avec jetons dynamiques `{heure}`, `{date}`, `{salutation}`, `{compte}`…), forme, image, météo, batterie, calendrier, horloge ;
  - effets de style : interlettrage, ombre, contour, opacité du texte, bordure intérieure.

  Les bornes sont identiques dans `schema.js`, dans le schéma JSON et dans `DesignModels.swift` ; `tests/coherence.cjs` le vérifie.
- Champ facultatif `theme` du pack : `{ id, name, tagline, designIds }`. `designIds` donne l'ordre des emplacements 1, 2, 3. Une livraison peut contenir d'autres designs, qui n'appartiennent pas au thème.

## Thèmes

- Un thème est un projet de type `theme`. Son `data` contient :
  - `illustrations`, `spread`, le style ;
  - `items` : widgets cochés, dans l'ordre ;
  - `product` : fiche de vente ;
  - `widgetIds` : élément → projet widget ;
  - `generated` : élément → signature de la spec générée.
- Chaque widget généré est un projet `widget` ordinaire, avec `themeId`. Il reste modifiable dans Widget Studio.
- À l'enregistrement, `generated` permet de repérer les widgets retouchés depuis la dernière génération. Le studio demande alors s'il faut les remplacer ou les garder.

## iOS

- Le conteneur **App Group** `group.com.nexora.studiocarplay` contient `library.json` et `Images/`. Protection : `completeUntilFirstUserAuthentication`.
- Les widgets désactivent les marges système et dessinent la spec dans un espace de 170 pt mis à l'échelle. L'arrière-plan passe par `containerBackground` (retiré par CarPlay). Le visuel plein cadre est du contenu (conservé par CarPlay).
- Timelines :
  - une entrée par minute pendant 1 h pour l'heure et l'horloge ;
  - une entrée à chaque minuit pendant 7 jours pour la date, le calendrier et le compte à rebours ;
  - une entrée unique pour le texte et le visuel.
- L'app recharge les widgets (`WidgetCenter.reloadAllTimelines`) après chaque modification.
- Calques : `Shared/LayerRenderer.swift` dessine les calques avec les mêmes bornes que le web. `Widget/LiveDataFetcher.swift` lit la météo (WeatherKit, capacité à activer : voir `GUIDE-XCODE.md`) et le niveau de batterie de l'iPhone ; sans donnée, il affiche « --° » ou « --% », jamais une valeur inventée. Les types composés reçoivent une entrée par minute (30 entrées), puis une nouvelle timeline.
- **Rien de ce code n'a été compilé** : aucun Mac ni Xcode dans l'environnement de travail.
- Thèmes : chaque `StoredDesign` importé avec un thème porte `themeID`, `themeName` et `themeIndex`. Les groupes (`ThemeGroup`) en sont déduits. « Appliquer le thème » remplit les emplacements 1 à 3 dans l'ordre. Un nouvel import du même thème retire ses designs absents du pack.

## Tests

- `tests/coherence.cjs` : 41 contrôles statiques. Il vérifie que le web, le schéma JSON et le Swift décrivent la même chose : types, calques, formes, bornes, jetons, effets, absence de valeurs météo ou batterie inventées, univers et migration.
- `tests/smoke.cjs` : 65 étapes Playwright de bout en bout, dont 12 ajoutées en 3.3. Il parcourt toutes les pages et actions, ouvre les fichiers produits (ZIP, packs, JSON, WebP, récapitulatifs HTML) et contrôle l'état enregistré. Il ne doit produire aucune erreur JavaScript.
- `tests/cahier.cjs` : 18 contrôles Playwright ciblés sur des fonctions du cahier des charges (alertes, fiche commande, recherche, calques sur l'aperçu, repères des fonds, modèles, absence de fausse synchronisation). Le contrôle « Erreur d'écriture » simule un échec d'IndexedDB.
- `tests/visual.cjs` : audit visuel automatique de 20 écrans et fenêtres, à 9 largeurs (375, 390, 430, 768, 820, 1024, 1280, 1440 et 1920 px). Il produit des captures pleine page et `rapport.md` dans `tests/out/visual/`. Il mesure :
  - les débordements de page et les éléments sortis de leur section ;
  - les textes coupés ou tronqués sans texte complet disponible ;
  - les images et canvas déformés ;
  - les commandes qui se chevauchent, les cibles tactiles trop petites, les commandes sans nom accessible ;
  - le contenu masqué par la barre d'onglets ;
  - le contraste WCAG AA des textes sur fond uni ;
  - le parcours au clavier (anneau de focus, nom accessible, focus dans les fenêtres et touche Échap) ;
  - le centrage du rendu widget, sur les pixels réellement dessinés.

Les scripts servent les fichiers du projet par interception des requêtes : aucun serveur à lancer. La variable `BASE` permet de viser un serveur déjà lancé.

## Interface : règles de cadrage (version 3.2)

- Vignette de création : boîte au ratio fixe. L'image y est placée en absolu et centrée :
  - widget : carré, 78 % de la hauteur ;
  - fond : `contain`, pour garder le format entier visible ;
  - thème : `cover`.

  Une image ne peut plus agrandir sa boîte ni être rognée.
- Badges : sur leur propre ligne en pied de carte, jamais à côté d'un titre qui pourrait les pousser hors du cadre.
- Textes longs : deux lignes au plus (`.clamp-2`), avec le texte complet en infobulle (`title`). Pas de troncature muette.
- Mobile (560 px ou moins) :
  - en-têtes en colonne, actions sur toute la largeur ;
  - indicateurs sur deux colonnes ;
  - onglets répartis sur la largeur ;
  - boutons secondaires des éditeurs réduits à leur icône, avec un `aria-label`.
- Écrans tactiles (`pointer: coarse`) : cibles d'au moins 36 px.
- Stockage en mémoire : bandeau d'avertissement en tête de chaque écran.
