# Thèmes CarPlay : créer et vendre des collections de widgets assortis

Ce document explique comment le studio fabrique des produits du même genre que ceux de carbau : une illustration déclinée en plusieurs widgets (horloge, calendrier, compte à rebours…), qui s'affichent ensemble sur la page Widgets de CarPlay.

## 1. Ce que vendent les applications de ce type

### Ce que voit l'acheteur

Dans la voiture, la **page Widgets de CarPlay** (iOS 26 ou plus récent) affiche deux à quatre widgets côte à côte, selon la taille de l'écran. Chaque widget dessine une partie de la même illustration. L'ensemble donne l'impression d'un « tableau de bord à thème ».

Ce n'est **pas** un fond d'écran CarPlay : Apple n'en permet pas. Ce sont des widgets WidgetKit, fournis par une app iPhone, ajoutés par l'utilisateur dans Réglages › Général › CarPlay.

### Ce que l'on sait de carbau

Le site carbau.app et sa fiche App Store n'ont pas pu être ouverts depuis l'environnement de travail. Les points suivants viennent de recherches web et du lien publicitaire transmis. Ce sont des **déductions, non vérifiées** :

- le produit se présente comme des « CarPlay Dashboards » ;
- la publicité TikTok mène à une page web propre à chaque thème (ex. « grnc » pour un thème Grinch) ;
- les paramètres du lien (`BTS_STRIPE`, `SPC_ABO`) suggèrent un **paiement web par Stripe** et un **abonnement**.

Prix relevés en décembre 2026 chez des applications voisines (recherche web, à vérifier) :

| App | Modèle |
|---|---|
| CarSkin | abonnement, environ 4,99 $ par semaine ou 19,99 $ par an |
| CarWidget Studio | formules jusqu'à environ 39,99 $ à vie |

## 2. Créer un thème dans le studio

Menu **Studio › Thèmes**.

1. **Démarrer** :
   - **depuis une scène** : cinq illustrations générées par le studio, libres de droits (nuit d'hiver, coucher de soleil rétro, etc.) ;
   - ou avec **Nouveau thème**, puis importer vos propres illustrations.
2. **Illustrations** (huit au plus) :
   - **Importer** : visuel paysage ou carré, 1600 px conseillés ;
   - **Bibliothèque** : une ressource déjà dans le studio ;
   - **Générer une scène** : une illustration créée par le studio.
3. **Répartition** :
   - **Variés** : chaque widget montre une partie différente de l'illustration ;
   - **Panorama** : l'illustration principale se prolonge d'un emplacement à l'autre, sur les emplacements 1 à 3 ;
   - **Une par widget** : chaque widget montre une illustration entière.
4. **Widgets du thème** : cocher les widgets voulus. Les types disponibles sont horloge, calendrier, compte à rebours, date, heure, message et illustration seule. L'ordre de la liste est celui des emplacements dans l'app : 1, 2, 3, puis « Design au choix ».
5. **Style** :
   - police système, graisse, accent ;
   - couleur du texte ;
   - décor des textes ;
   - assombrissement minimal.

   La **lisibilité est automatique** : le studio mesure l'illustration sous le texte. Il choisit un texte clair ou sombre, puis assombrit l'illustration juste assez pour un contraste de 4,5:1. Le contraste s'affiche sous chaque widget.
6. **Vérifications avant publication** : la page signale :
   - les dates manquantes ;
   - le contraste insuffisant ;
   - les illustrations absentes ;
   - les droits non vérifiés.

   Les points rouges bloquent le statut « Publié ».
7. **Fiche produit** :
   - statut (brouillon, prêt à vendre, publié) ;
   - mode de vente et prix ;
   - description ;
   - droits sur les illustrations et leur justificatif ;
   - lien d'achat.
8. **Enregistrer** : le studio crée ou met à jour un widget par élément coché.
   - Ces widgets apparaissent dans **Créations**, avec le badge « Thème : … » dans Widget Studio.
   - Le bouton **Retoucher** ouvre un widget dans Widget Studio : cadrage horizontal et vertical, zoom de 100 à 300 %, textes, couleurs.
   - Au prochain enregistrement du thème, le studio demande s'il faut garder ou remplacer ces retouches.

Un thème peut aussi être rattaché à un **client et une commande** (thème sur mesure). Il est alors livré par la page Livraisons comme les autres créations. Le pack de la livraison porte les informations du thème : l'app iPhone le reconnaît et l'applique en une touche.

## 3. Le kit de vente (Exporter › Kit de vente complet)

```
theme-nuit-d-hiver/
├── pack/theme-nuit-d-hiver.studiocarplay   ← le produit : à ouvrir avec l'app iPhone
├── vente/
│   ├── couverture-1600x1000.png            ← image de la boutique, du site, d'une annonce
│   ├── story-1080x1920.png                 ← format vertical : TikTok, Reels, Stories
│   └── page-de-vente.html                  ← page autonome : aperçus, installation, FAQ, mentions
├── widgets/01-horloge-iphone.png …         ← chaque widget, rendu iPhone et rendu CarPlay
└── LISEZ-MOI.txt                           ← contenu du kit, droits, étapes d'installation
```

Chaque élément s'exporte aussi seul, depuis l'éditeur ou depuis la page **Exports** (filtre « Thèmes »).

Ce que contiennent les visuels :

- des **rendus réels** des widgets, dessinés par le même moteur que l'app iPhone ;
- **aucune fausse interface CarPlay**.

La page de vente rappelle :

- l'exigence d'iOS 26 ;
- que le nombre de widgets affichés dépend de l'écran du véhicule ;
- que CarPlay est une marque d'Apple.

## 4. Installation chez l'acheteur

1. Installer l'app iPhone du studio.
2. Ouvrir le fichier `.studiocarplay` reçu (AirDrop, Mail, Fichiers).
3. L'app annonce « Thème importé ».
   - Si les emplacements 1 à 3 sont libres, ou s'ils affichent déjà ce thème, le thème est **appliqué d'office**.
   - Sinon, toucher **Appliquer le thème** (liste Thèmes, ou fiche du thème).
4. Sur l'iPhone, ouvrir Réglages › Général › CarPlay › [véhicule] › Widgets. Ajouter « Studio · Emplacement 1 », puis 2 et 3, dans cet ordre.

Une nouvelle version du même thème remplace l'ancienne : même identifiant de thème, designs mis à jour, designs retirés supprimés.

## 5. Vendre : trois modèles possibles

| | A. Fichiers vendus sur le web | B. Achats intégrés dans l'app | C. Abonnement web (type carbau) |
|---|---|---|---|
| Paiement | Boutique web (Stripe, Shopify, Gumroad…) | App Store (StoreKit 2) | Stripe, depuis une page web ou une pub |
| Livraison | Le client télécharge le `.studiocarplay` et l'ouvre avec l'app gratuite | Le thème se télécharge dans l'app après l'achat | Compte client, thèmes débloqués dans l'app |
| Commission | Frais du prestataire de paiement | Commission Apple : 15 % (programme petites entreprises) ou 30 % | Frais Stripe, et selon le pays, commission Apple sur les liens externes |
| Règles Apple | Zone grise : l'app ne doit ni vendre, ni promouvoir, ni débloquer ces achats | Conforme (règle 3.1.1) | Voir ci-dessous |
| État dans le projet | Possible dès maintenant : kit et page de vente prêts | À développer : catalogue + StoreKit 2 | À développer : comptes, Supabase, Stripe |

### Règles de l'App Store à respecter (à revérifier au moment du lancement)

- **3.1.1** : tout contenu débloqué **dans l'app** doit passer par l'achat intégré d'Apple.
- **3.1.3(b)** (services multiplateformes) : l'app peut donner accès à un contenu acheté ailleurs, à condition que ce contenu soit **aussi proposé en achat intégré** dans l'app.
- **États-Unis** : depuis mai 2025, à la suite de l'affaire Epic contre Apple, les apps de la vitrine américaine peuvent afficher un lien ou un bouton vers un achat externe. La situation juridique évolue encore.
- **Union européenne** : les liens vers un achat externe sont possibles dans le cadre du DMA, sous les conditions d'Apple et avec des commissions spécifiques.

### Recommandation

1. **Tout de suite** : modèle A pour tester la demande. Vente du kit sur une boutique web, et app gratuite qui se contente d'ouvrir les fichiers, sans lien ni prix dans l'app. Les commandes sur mesure passent par le circuit Commandes › Livraisons.
2. **Ensuite** : modèle B, la voie la plus sûre pour un catalogue dans l'app :
   - catalogue lu dans Supabase (table `catalog_themes`, voir `docs/SUPABASE.md`) ;
   - produits StoreKit 2 ;
   - packs remis par URL signée après vérification de l'achat.
3. **Abonnement web** (modèle C) : seulement après avis juridique, et pays par pays.

## 6. Contenu et publicité : ce qui est interdit ou risqué

- **Personnages sous licence** (Grinch, héros de films, mascottes) : à vendre uniquement avec une licence de l'ayant droit. Le studio bloque la publication tant que les droits ne sont pas renseignés.
- **Logos et noms de marques automobiles** : ce sont des marques déposées. Ils ne sont utilisables qu'avec autorisation, ou pour un client qui fournit son propre visuel, pour son usage personnel.
- **Images générées par IA** : vérifier les conditions d'usage commercial du service utilisé.
- **Nom de l'app** : il ne doit pas contenir « CarPlay ». Un descriptif du type « widgets compatibles CarPlay » est possible.
- **Publicité honnête**. Montrer :
  - les vrais rendus, ou une vidéo filmée dans une vraie voiture ;
  - l'exigence d'iOS 26 ;
  - que les widgets ne sont pas interactifs ;
  - que le nombre de widgets visibles dépend de l'écran.

  Ne jamais montrer un faux fond CarPlay, une fausse vitesse ou un faux guidage.

## 7. Liste de contrôle avant de vendre

- [ ] App iPhone compilée, testée dans le simulateur CarPlay puis dans une vraie voiture, distribuée par TestFlight puis sur l'App Store (`ios/README.md`).
- [ ] Lien de l'app et e-mail d'assistance renseignés dans Réglages : ils apparaissent dans les pages de vente.
- [ ] Pour chaque thème :
  - droits vérifiés et justificatif noté ;
  - contrastes au vert ;
  - aperçu contrôlé sur un écran large et sur un écran étroit.
- [ ] Modèle de vente choisi (section 5), avec conditions générales de vente et politique de remboursement.
- [ ] Mentions légales : la page de vente inclut déjà la mention sur les marques d'Apple.
