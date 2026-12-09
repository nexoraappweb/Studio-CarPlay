# Bilan — Studio CarPlay 3.2

Date : 8 décembre 2026. Référentiel Apple vérifié à cette date (iOS 27 en cours).

La version 3.2 est la **mission finale de finition** : cadrage, positionnement, accessibilité, tests visuels. Elle part de la 3.1 sans rien supprimer : fonctions, données et format de pack sont conservés. La section 0 décrit la 3.2. Les sections 1 à 8 décrivent la refonte 3.0 et la 3.1, mises à jour.

## 0. Version 3.2 — finitions

### Ce qui a changé

- **Cadrage de toutes les pages**, de 375 à 1440 px, vérifié sur 85 captures par un audit automatique (`tests/visual.cjs`) et relu à l'œil.

  | Constat | Avant | Après |
  |---|---|---|
  | Éléments sortis de leur carte (badges, vignettes) | 16 | 0 |
  | Débordements | 15 | 0 |
  | Textes tronqués sans moyen de les lire en entier | 82 | 0 |
  | Textes coupés | 4 | 0 |
  | Cibles tactiles trop petites | 4 | 0 |
  | Commandes sans nom accessible (contrôle ajouté en cours de mission) | 16 | 0 |

  Le détail est dans `docs/RAPPORT-VISUEL.md`.
- **Vignettes** : un widget n'est plus rogné. Chaque format de fond reste entier (`contain`). Le badge d'installation passe sur sa propre ligne : les cartes d'une rangée ont la même hauteur.
- **Widget Studio, positionnement** : nouvelle section « Positionnement » avec un bouton Réinitialiser.
  - Réglages : marges intérieures (8 à 28 pt), décalage horizontal et vertical (±24 pt), espacement des lignes (0 à 12 pt).
  - Mêmes valeurs dans l'aperçu web et dans l'app iOS : schéma JSON, rendu web et `DesignRenderer.swift`.
  - Annuler et rétablir s'appliquent à ces réglages.
  - Centrage mesuré sur les pixels du rendu : écart de 0,25 pt horizontalement. Un décalage de +10 pt donne +10 pt mesurés.
- **Mobile** :
  - en-têtes en colonne ;
  - indicateurs sur deux colonnes ;
  - onglets répartis sur la largeur ;
  - barre des éditeurs compacte (icônes avec nom accessible) ;
  - 3ᵉ aperçu du Widget Studio centré ;
  - outils de Fonds & visuels sur une seule ligne ;
  - filtres sur toute la largeur.
- **Fonds & visuels** : les libellés des repères iPhone (heure, Dock) s'ajustent au cadre au lieu d'être coupés.
- **Accessibilité** :
  - nom accessible sur chaque commande et chaque champ ;
  - `aria-pressed` sur les segments ;
  - cibles tactiles d'au moins 36 px ;
  - focus visible ;
  - animations réduites respectées.
- **Stockage** : si le navigateur refuse l'enregistrement local (navigation privée stricte), un bandeau le signale sur chaque écran, mobile compris. Avant, seule la barre latérale, masquée sur mobile, le disait. La reprise des anciennes données ne produit plus d'erreur dans ce cas.
- **Démonstration** : un fond iPhone réel (« Fond iPhone Chloé », 1179 × 2556) est rattaché à la commande CMD-1045, prête à livrer. L'éditeur de fonds et la livraison se testent ainsi avec de vraies données.
- **Le décor « CarPlay »** ajouté par le studio dans les scènes d'aperçu est retiré : la légende sous l'aperçu suffit, sans imiter l'interface d'Apple.

### État par catégorie

| Catégorie | Contenu |
|---|---|
| **Opérationnel** (testé automatiquement) | Studio web complet :<br>• commandes, clients, livraisons (ZIP, guide, clé USB) ;<br>• Widget Studio (7 types, positionnement, annuler et rétablir, enregistrer, dupliquer, pack, PNG) ;<br>• Fonds & visuels ;<br>• plan CarPlay ;<br>• thèmes et kit de vente ;<br>• aperçus et exports ;<br>• créations, inspirations, modèles ;<br>• sauvegarde et restauration ;<br>• persistance, stockage de secours signalé. |
| **Expérimental** | Dans le studio et dans l'app : widget « Fond conservé » (`containerBackgroundRemovable(false)`), que CarPlay peut atténuer.<br>Dans le studio : aperçu du mode teinté (approximation). |
| **À finaliser** | • Compiler et tester l'app iOS sur un Mac (Xcode 26).<br>• Nom d'app sans « CarPlay », TestFlight.<br>• Hébergement du studio.<br>• Vente dans l'app (StoreKit 2), si ce modèle est choisi.<br>• Supabase, si un travail à plusieurs ou sur plusieurs appareils est voulu. |
| **Impossible** (règles d'Apple) | • Fond d'écran, icônes ou couleurs de CarPlay.<br>• Widget interactif ou d'une autre taille que systemSmall dans CarPlay.<br>• Données du véhicule.<br>Voir la section 5. |

## 1. Pages modifiées ou créées

L'ancien fichier unique `index.html` (≈ 91 Ko) devient une application structurée.
L'ancienne version est conservée dans `archive/index-v2.html`. Ses données (clients, commandes, images, projets) sont **reprises automatiquement** au premier lancement, sans modifier l'ancienne base.

| Groupe | Page | Statut |
|---|---|---|
| Pilotage | Tableau de bord | Refaite : indicateurs réels, priorités, activité. Remplace la date codée en dur et les faux « projets récents ». |
| | Commandes | Refaite : kanban et liste, glisser-déposer, fiche, historique des statuts, créations liées |
| | Clients | Refaite : fiche, véhicule, profil CarPlay avec diagnostic de compatibilité, **écran hors CarPlay** (type d'autoradio, résolution) |
| Studio | Modèles | Nouvelle : 12 modèles réels avec surface, réglages, compatibilités, limites et sources Apple |
| | **Thèmes** | Nouvelle : collections de widgets assortis à vendre (type carbau). Une illustration déclinée en horloge, calendrier, compte à rebours…, avec lisibilité automatique, fiche produit et kit de vente. Voir `docs/THEMES.md` |
| | Widget Studio | Nouvelle (cœur du produit) : 7 types de contenu, visuel plein cadre, aperçus iPhone / teinté / CarPlay, contrôle de lisibilité |
| | Fonds & visuels | Reprise de l'éditeur existant, enrichi : formats iPhone, widget, présentation et **autoradio (clé USB)** |
| | Plan CarPlay | Remplace le « Dashboard Builder », qui simulait une fausse interface : piles de widgets et réglages natifs à appliquer par le client |
| | Aperçus | Nouvelle : contextes, comparaison, mise en situation sur photo authentique, présentation plein écran |
| Production | Exports | Refaite : pack, PNG, JPG, PDF, historique, tableau des formats et usages |
| | Livraisons | Refaite : contenu par commande, vérifications, guide client généré, **ZIP réel**, 3 canaux de livraison |
| Atelier | Créations | Bibliothèque : filtres, renommer, dupliquer, supprimer, import de pack, univers, ressources |
| | Inspirations | Refaite : import réel, fiche, usages (mise en situation, fond, widget) |
| | Capacités Apple | Nouvelle : ce qui est installable, guidé, iPhone, hors CarPlay, aperçu, impossible, avec sources |
| | Réglages | Refaite : identité, app iOS, sauvegarde et restauration, protection du stockage, préparation Supabase |

### Fonctions retirées, et pourquoi

| Fonction retirée | Raison |
|---|---|
| Silhouette de voiture dessinée sur les fonds | Vous ne vouliez pas de fausses voitures |
| Faux écran « CarPlay » (barre d'icônes, widgets placés librement sur un fond) | Ne correspond à aucune interface CarPlay réelle |
| Widgets « Batterie 82 % » et « Compteur 68 » | Données du véhicule inaccessibles à un widget |
| Curseur « Arrondi » | L'arrondi d'un widget est imposé par le système |
| Faux chiffres de la bibliothèque et fausses inspirations | Contenus inventés |

Tout le reste a été conservé et amélioré.

## 2. Nouveautés

- **Widget Studio**, avec sept types de contenu :
  - heure ;
  - **horloge à aiguilles** (3 cadrans) ;
  - date ;
  - **calendrier du mois** ;
  - compte à rebours ;
  - texte ;
  - visuel.
- **Visuel plein cadre** derrière le contenu. C'est du contenu, donc CarPlay le conserve : c'est la technique des widgets illustrés de vos exemples carbau.
- **Cadrage du visuel** : cadrage horizontal et vertical, zoom de 100 à 300 %. Rendu identique sur le web et dans l'app iOS.
- **Thèmes CarPlay** (page Studio › Thèmes), pour créer des produits comme carbau :
  - départ depuis 5 scènes générées par le studio (libres de droits), ou depuis vos illustrations ;
  - répartition de l'illustration : parties variées, **panorama** sur les emplacements 1 à 3, ou une illustration par widget ;
  - widgets cochés et ordonnés (horloge, calendrier, compte à rebours, date, heure, message, illustration seule) ;
  - **lisibilité automatique** : couleur du texte et assombrissement calculés pour un contraste de 4,5:1, affiché sous chaque widget ;
  - vérifications avant publication : droits non vérifiés, date manquante, contraste faible. Les points bloquants empêchent le statut « Publié » ;
  - fiche produit : statut, mode de vente, prix, description, droits et justificatif, lien d'achat ;
  - widgets générés à l'enregistrement, modifiables dans Widget Studio. Les retouches sont détectées et conservées sur demande ;
  - **kit de vente ZIP** : pack, couverture 1600 × 1000, visuel vertical 1080 × 1920 pour TikTok et Reels, page de vente HTML autonome (aperçus, installation, FAQ, mentions Apple), rendus PNG de chaque widget, LISEZ-MOI ;
  - thème sur mesure : rattaché à un client et une commande, livré par la page Livraisons ;
  - un thème de démonstration, « Nuit d'hiver ».
- Réglages du widget :
  - polices système et graisses ;
  - couleurs et univers ;
  - alignements et décors ;
  - arrière-plan iPhone (couleur, dégradé, image) ;
  - marges ;
  - option « fond conservé ».
- Édition : annuler et rétablir, enregistrement automatique des brouillons, duplication, ouverture d'un autre widget.
- **Pack `.studiocarplay`** : format JSON documenté (`schema/`), avec images intégrées. Il est lu par l'app iOS et réimportable dans le studio.
- **App iOS native** (`ios/`) :
  - import du pack (AirDrop, Mail, Fichiers) ;
  - widgets « Emplacement 1 à 3 », « Fond conservé » et « Design au choix » ;
  - **thèmes** : regroupés dans une section Thèmes, appliqués aux emplacements 1 à 3 en une touche (ou d'office à l'import si ces emplacements sont libres), fiche avec aperçus et suppression ;
  - rendu SwiftUI fidèle au studio ;
  - guide intégré.
- **Livraison** : ZIP contenant le guide HTML personnalisé, le pack, les fonds iPhone, le **dossier `cle-usb`** (PNG, JPG et mode d'emploi) et les aperçus filigranés. Liste de vérification, avec une étape USB conditionnelle.
- **Clé USB d'autoradio** : profil d'écran du client, 7 résolutions courantes, bouton « Créer un fond d'autoradio » depuis la fiche client. Le livrable est clairement marqué « Hors CarPlay ».
- Données :
  - IndexedDB avec adaptateur interchangeable ;
  - sauvegarde et restauration JSON ;
  - démonstration ou studio vierge ;
  - reprise de l'ancienne version.
- Design : identité graphite et platine avec un seul accent, transitions de page (View Transitions), animations au défilement, palette ⌘K, modales, mobile soigné (aucun débordement à 390 px).

## 3. Ce qui est opérationnel

Tout le studio web est opérationnel. Chaque bouton est relié à une action réelle, vérifiée par le test automatique (53 étapes en version 3.2, aucune erreur JavaScript) :

- création et édition ;
- exports PNG, JPG, PDF et pack ;
- ZIP de livraison ;
- thèmes et kit de vente ;
- guide client ;
- import et export de données.

L'app iOS est écrite en entier, mais **pas encore compilée** : voir la section 4.

## 4. Ce qui reste à faire

1. **Compiler l'app iOS sur un Mac** (Xcode 26), suivre `ios/README.md`, corriger les éventuels avertissements, puis tester dans le simulateur CarPlay.
   Le conteneur de développement n'avait pas de compilateur Swift : le code n'a pas pu être compilé ici.
2. Choisir un **nom d'app sans « CarPlay »** (marque Apple), puis distribuer par TestFlight. Renseigner ensuite le lien dans Réglages › App iOS de livraison.
3. Mettre en ligne le studio web : hébergement statique.
4. **Vendre les thèmes** : choisir le modèle de vente (`docs/THEMES.md`, section 5).
   - Le kit et la page de vente sont prêts pour une vente web de fichiers.
   - **Pas encore fait** : le catalogue et l'achat intégré dans l'app (StoreKit 2), et l'abonnement. Les tables Supabase sont préparées.
5. Facultatif :
   - widgets météo (WeatherKit) et batterie de l'iPhone ;
   - événements du calendrier (EventKit) ;
   - connexion Supabase (section 8).
6. Pour la clé USB : constituer une liste des autoradios testés (modèle, menu d'import, format accepté).

## 5. Limites imposées par Apple

**Impossible :**

- fond d'écran CarPlay personnalisé ;
- icônes ou couleurs de CarPlay ;
- modification du Dashboard, de Plans ou de Lecture en cours ;
- widget d'une autre taille que systemSmall ;
- interaction avec nos widgets dans CarPlay ;
- vitesse, guidage ou données du véhicule dans un widget ;
- savoir par programme qu'un widget est affiché dans CarPlay.

**Personnaliser CarPlay par clé USB est impossible** : CarPlay est dessiné par l'iPhone. La clé ne sert qu'à l'écran de l'autoradio, hors CarPlay, et selon le modèle.

**Dans CarPlay**, le widget est agrandi et en couleur, mais son arrière-plan est retiré. Seul le contenu reste visible : texte, décors, visuel plein cadre.

**Réglages laissés au client**, guidés par le studio :

- fond parmi ceux d'Apple ;
- apparence claire ou sombre ;
- ordre des apps ;
- composition des piles de widgets.

**Risques App Store :**

- marque « CarPlay » dans le nom ;
- paiement : l'achat intégré est obligatoire si l'app vend un jour des designs (règle 3.1.1) ;
- fonctionnalité minimale (règle 4.2) ;
- visuels sous licence sans accord (règle 5.2).

## 6. Tests effectués

- Version 3.2 : voir `docs/RAPPORT-TESTS.md` (53 étapes fonctionnelles) et `docs/RAPPORT-VISUEL.md` (85 captures, centrage mesuré). Le Swift a été soumis à une analyse syntaxique seule (0 erreur sur 9 fichiers), **pas à une compilation**.
- Version 3.1 : `tests/smoke.cjs` (Playwright, Chromium) : **51/51 étapes, aucune erreur JavaScript**, stable sur trois passages. Le test sert lui-même les fichiers : aucun serveur à lancer. Il couvre :
  - la reprise des données de l'ancienne version ;
  - toutes les pages et les anciennes adresses ;
  - commandes (création, statut, glisser-déposer) ;
  - Widget Studio (réglages, annuler, calendrier, horloge, visuel plein cadre, image, enregistrement, duplication, pack, PNG) ;
  - fonds (import, texte, exports, envoi vers Widget Studio) ;
  - plan (piles, glisser-déposer, guide) ;
  - **thèmes** :
    - démonstration et scènes ;
    - création depuis une scène, panorama (cadrages 0, 0,5 et 1), widget ajouté, enregistrement ;
    - publication refusée tant que les droits sont « non vérifiés » ;
    - kit ZIP vérifié avec `zipfile`, pack avec `theme.designIds`, page de vente, couverture 1600 × 1000, visuel 1080 × 1920 ;
    - retouche du cadrage dans Widget Studio, conservée au réenregistrement ;
    - filtre Thèmes de la page Exports ;
    - thème rattaché à une commande et présent dans le pack de la livraison ;
    - duplication et suppression avec les widgets ;
  - aperçus (contextes, comparaison, mise en situation, présentation) ;
  - exports ;
  - livraison (ZIP vérifié avec `zipfile`, statut livrée) ;
  - **livraison clé USB** (format, rattachement à la commande, contenu et mode d'emploi du dossier `cle-usb`) ;
  - créations, import de pack, univers, ressources, inspirations, modèles ;
  - clients ;
  - capacités ;
  - réglages (sauvegarde, effacement, restauration, démonstration) ;
  - persistance ;
  - mobile.
- Contrôle mobile (iPhone 14) : aucune des 15 pages ne déborde horizontalement, ni l'éditeur de thème.
- Le code Swift (thèmes, cadrage) n'a **pas été compilé** : aucun compilateur Swift dans le conteneur.
- Vérification visuelle des rendus (calendrier, horloge, visuel plein cadre) en contexte iPhone, teinté et CarPlay.

## 7. Étapes Xcode

1. Installer XcodeGen : `brew install xcodegen`.
2. Générer le projet : `cd ios && xcodegen generate`.
3. Ouvrir `StudioCarPlay.xcodeproj`.
4. Pour chaque cible : *Signing & Capabilities* › choisir l'équipe. Adapter le bundle ID et l'App Group s'ils sont pris, en reportant les changements dans `DesignStore.appGroupIdentifier` et dans les Réglages du studio.
5. Lancer sur un simulateur iOS 26 ou plus, puis ouvrir *I/O › External Displays › CarPlay*.
6. Importer un pack exporté par le studio : glisser le fichier sur le simulateur, ou passer par Fichiers.
7. Attribuer l'emplacement 1, puis ajouter le widget dans Réglages › Général › CarPlay › Widgets.
8. Vérifier la lisibilité en apparence claire et sombre, puis distribuer par TestFlight.

## 8. Préparation Supabase

- Toutes les données passent par `SC.db.adapter` (all, get, put, putMany, remove, clear). Un adaptateur Supabase de même interface suffit, sans toucher aux pages.
- `supabase/schema.sql` contient :
  - les tables clients, orders, universes, projects, assets, exports, activity et meta ;
  - `owner_id` et RLS sur chaque table ;
  - `catalog_themes` : catalogue des thèmes à vendre, lecture publique des thèmes publiés ;
  - `purchases` : achats vérifiés côté serveur (App Store ou Stripe), sans écriture depuis le navigateur ;
  - les index.
- Images : bucket Storage privé `assets`.
- Guide pas à pas : `docs/SUPABASE.md`.
- Non connecté, comme demandé.
