# Studio CarPlay — Audit initial de la version 3.2 (avant les travaux 3.3)

Audit réalisé sur une copie décompressée de `studio-carplay-v3.2.zip`, hors de tout dépôt Git.
Aucun commit, aucun push, aucune publication. Les constats ci-dessous décrivent la 3.2 **avant** modification ;
ce qui a été fait ensuite figure dans `CAHIER-DES-CHARGES.md`.

Environnement d'audit : Linux, Chromium (Playwright), Python. **Aucun Mac, aucun Xcode, aucun simulateur iOS, aucun
simulateur CarPlay, aucun véhicule** : rien de ce qui relève d'Apple n'a pu être exécuté.

> Images de référence : la demande évoque des images (écran CarPlay avec deux widgets côte à côte, horloge,
> calendrier, météo, batterie, comptes à rebours, fonds). **Aucune image n'était jointe au message.** L'audit
> s'appuie donc uniquement sur le texte de la demande et sur la documentation Apple.

---

## A. Architecture

| Élément | Constat 3.2 |
|---|---|
| Type d'application | Web statique sans étape de compilation : `index.html`, CSS, JS en modules IIFE sous l'espace `window.SC`. |
| Routage | Routeur par ancre (`#orders?id=…`) dans `core/router.js`, 17 pages enregistrées dans `SC.pages`. Anciennes adresses redirigées. |
| Actions | Délégation par attribut `data-act` → `SC.actions[...]`. 72 actions définies, **aucune action appelée sans définition, aucune définie sans appel**. |
| Données | `core/db.js` : adaptateur IndexedDB (`studio-carplay-v3`, version 1, 8 tables) avec interface `all/get/put/putMany/remove/clear`. Secours en mémoire si IndexedDB est indisponible (signalé par un bandeau). `core/store.js` : cache mémoire synchrone, écritures asynchrones, journal d'activité, sauvegarde/restauration JSON. |
| Supabase | **Non connectée.** `supabase/schema.sql` et `docs/SUPABASE.md` décrivent une cible ; rien n'est exécuté ni appelé. Interface d'adaptateur prête à être remplacée. |
| Moteurs | `widget-render.js` (rendu Canvas du schéma `studiocarplay.widget/1`), `wallpaper-engine.js` (compositions), `theme-engine.js` (collections), `pack.js` (`.studiocarplay`), `zip.js`, `pdf.js`, `guide.js`. |
| iOS | Projet XcodeGen (`ios/project.yml`) : app SwiftUI + extension WidgetKit, App Group `group.com.nexora.studiocarplay`. 9 fichiers Swift (2 258 lignes). Widgets `systemSmall` uniquement : « Emplacement 1 à 3 », « Fond conservé », « Design au choix » (App Intent). |
| Tests | `tests/smoke.cjs` (53 étapes fonctionnelles, Playwright) et `tests/visual.cjs` (mesures de cadrage, 17 écrans × 5 largeurs). |
| Dépendances | Aucune dépendance réseau à l'exécution. Playwright uniquement pour les tests. |
| Doublons, code mort | Aucune fonction morte détectée par recoupement des actions. `archive/index-v2.html` est l'ancienne version conservée volontairement (migration testée). |
| Erreurs JS | Aucune erreur console sur les 53 étapes ni sur les 85 captures de la 3.2. |

### Points faibles d'architecture

1. **Pas de contrôle d'intégrité** : références orphelines possibles (commande vers client supprimé, création vers commande supprimée, image manquante).
2. **Quota peu surveillé** : les Réglages affichent déjà l'espace utilisé (`navigator.storage.estimate()`) et proposent « Protéger du nettoyage » (`persist()`). En revanche, un échec d'écriture ne produit qu'un message passager : l'erreur n'est pas mémorisée et aucune alerte ne la signale ensuite. *(Ligne corrigée après vérification dans le code 3.2 d'origine : la première version de cet audit affirmait à tort qu'aucune mesure de l'espace n'existait.)*
3. **Exports non conservés** : la table `exports` garde le nom et la taille du fichier, **pas le fichier**. Un ancien export ne peut pas être retéléchargé.
4. **Pas de table « modèles »** : les modèles sont codés en dur (`data/templates.js`, 12 modèles). Impossible d'enregistrer un modèle personnel.
5. **Pas de protection avant restauration ou effacement** : aucune sauvegarde automatique préalable.

---

## B. Audit fonctionnel (état de la 3.2)

Légende : **F** fonctionnelle · **P** partiellement fonctionnelle · **S** simulée · **D** défectueuse · **ND** non développée · **A** bloquée par une limitation Apple ou une dépendance externe.

« Fonctionnelle » signifie vérifiée par un test automatisé dans Chromium. Ce n'est pas une vérification sur iPhone ou dans CarPlay.

### Tableau de bord

| Fonction demandée | Statut | Constat |
|---|---|---|
| Total des commandes | P | « Commandes en cours » seulement ; pas de total. |
| À qualifier, en création, prêtes à livrer | F | Calculés depuis les données. |
| En attente de validation, modifications demandées (séparés) | ND | Regroupés dans « En création ». |
| Livrées | P | Uniquement sur 30 jours. |
| Nombre de clients | ND | Absent. |
| Créations récentes | F | 6 dernières. |
| Créations les plus utilisées | ND | Aucune mesure d'usage. |
| Alertes et priorités cliquables | P | Priorités par échéance cliquables ; pas d'alertes (retard, validation qui traîne, commande sans création, image manquante). |
| Compatibilités à vérifier | F | Clients sans iOS 26+, cliquables. |
| Activité récente | F | 8 dernières entrées. |

### Commandes

| Fonction demandée | Statut | Constat |
|---|---|---|
| Identifiant unique, client | F | `o_…` + numéro CMD-xxxx. |
| Coordonnées du client dans la fiche | ND | Seul le nom (sélecteur). |
| Type de personnalisation | P | Une « prestation » unique ; pas de détail widgets / fond / thème / plan demandés. |
| Préférences graphiques, instructions client | P | Un seul champ « Demande du client ». |
| Images fournies | P | Gérées dans Inspirations (rattachables à la commande) mais non visibles dans la fiche. |
| Prix | F | Montant facultatif. |
| Date de commande | F | `createdAt` affiché en liste. Non modifiable. |
| Date de livraison prévue | F | Échéance. |
| 7 statuts | P | Le 6ᵉ s'appelle « Terminée » au lieu de « Prête à livrer ». |
| Notes internes | ND | Absentes de la commande (existent sur le client). |
| Fichiers livrables associés | ND | Exports non rattachés dans la fiche. |
| Créer, modifier | F | Testé. |
| Supprimer avec confirmation | F | Les créations liées sont détachées, conservées. |
| Recherche | F | Numéro, client, demande, véhicule. |
| Filtre par statut, par client | ND | Seul un filtre par prestation existe. |
| Tri par date | ND | Tri fixe par numéro. |
| Vue tableau et liste | F | Testé. |
| Déplacement entre statuts persistant | F | Flèches et glisser-déposer, historique. |
| Associer des créations existantes | F | Créations du client sans commande. |
| Récapitulatif de commande | ND | Absent. |

### Clients

| Fonction demandée | Statut | Constat |
|---|---|---|
| Nom, téléphone, e-mail | F | Nom complet en un champ. |
| Prénom et nom séparés, adresse | ND | |
| Véhicule, modèle, année | F | |
| Version d'iOS, compatibilité CarPlay | F | Diagnostic calculé. |
| Commandes, créations | F | |
| Préférences graphiques | P | Univers et prestation ; pas de champ libre. |
| Historique | ND | Pas d'historique propre au client. |
| Notes internes | F | Enregistrement automatique. |
| Recherche | F | |
| Pas de doublon à l'association d'une commande | P | La commande choisit un client existant ; **aucune détection de doublon à la création d'un client**. |

### Widget Studio

| Fonction demandée | Statut | Constat |
|---|---|---|
| Horloge numérique, analogique | F | Rendus web et SwiftUI. |
| Date, calendrier mensuel avec jour courant | F | |
| Compte à rebours | F | |
| Message personnalisé, texte libre | F | Type « Texte ». |
| Message de bienvenue | P | Possible via « Texte » ; aucun modèle dédié, pas de salutation selon l'heure. |
| Image, logo | P | « Visuel » plein cadre ; pas de mode logo (image contenue avec marges). |
| Météo | ND | Absente (web et iOS). |
| Batterie | ND | Absente. |
| Widget combiné | ND | Un seul contenu par widget. |
| Saisonnier, événement | P | Possibles par les thèmes ; pas de type ou de modèle dédié. |
| Taille, police, graisse, couleur, alignement | F | |
| Espacement, interligne | P | Espacement entre lignes ; pas d'interlettrage. |
| Ombre, contour, opacité du texte | ND | |
| Fond uni, dégradé, image | F | iPhone uniquement (retiré par CarPlay). |
| Marges, décalages, réinitialisation | F | Mesurés en 3.2. |
| Bordure, rayon | ND | Le rayon du widget est imposé par le système ; une bordure intérieure est possible mais absente. |
| Calques : ajouter, supprimer, dupliquer, déplacer, verrouiller, masquer, ordonner, renommer | ND | Pas de calques dans le Widget Studio. |
| Sélection sur l'aperçu, glisser, redimensionner | ND | |
| Annuler, rétablir | F | |
| Aperçus iPhone, teinté, CarPlay, clair, sombre | F | Proportions 170 pt, coins système. |
| Export PNG, pack `.studiocarplay` | F | PNG clairement présenté comme image, pack pour l'app iOS. |

### Fonds d'écran

| Fonction demandée | Statut | Constat |
|---|---|---|
| Import, bibliothèque | F | |
| Recadrer, déplacer, zoomer, positionner | F | Zoom, position, rotation, Remplir/Contenir. |
| Luminosité, contraste, saturation, flou | F | |
| Filtres prédéfinis | ND | |
| Dégradé personnalisé | ND | Fond « univers » (dégradé fixe) ou couleur unie. |
| Texte, formes, éléments graphiques | F | 7 formes. |
| Logo (image en calque) | ND | Une seule image par composition. |
| Calques : masquer, verrouiller, ordonner, dupliquer, supprimer | F | |
| Renommer un calque | ND | |
| Annuler, rétablir, enregistrer, dupliquer, exporter | F | PNG, JPG, PDF. |
| Formats iPhone, arrière-plan de widget, présentation | F | |
| Écran verrouillé et écran d'accueil distincts | P | Un seul jeu de repères (îlot, heure, Dock). |
| Repères de l'heure et des notifications | P | Indicatifs, non exportés (correct). |

### Plan CarPlay

| Fonction demandée | Statut | Constat |
|---|---|---|
| Créer, modifier, dupliquer | F | |
| Ajouter, retirer des widgets, ordonner les piles | F | Glisser-déposer testé. |
| Client et commande associés | F | |
| Recommandations | P | Réglages natifs recommandés ; pas de recommandations selon le profil du client. |
| Remarques | ND | |
| Récapitulatif exportable | P | Guide client imprimable ; pas de fichier récapitulatif. |
| Distinction plan / widgets réels / réglages iOS | P | Badges présents, distinction peu explicite. |

### Modèles, univers, créations, inspirations

| Fonction demandée | Statut | Constat |
|---|---|---|
| Modèles : ouvrir, prévisualiser, utiliser | F | 12 modèles codés en dur. |
| Catégories demandées (11) | P | Catégories widget / fond / plan seulement. |
| Recherche, filtres, tris | P | Filtre par catégorie seulement. |
| Enregistrer comme nouveau modèle, dupliquer un modèle | ND | |
| Associer un modèle à une commande | P | En créant une création depuis le modèle. |
| Univers : palette | F | Accent et deux couleurs de fond. |
| Univers : typographie, bordures, styles de widget, effets, modèles associés | ND | |
| Univers saisonniers demandés (Noël, Hiver, Été…) | ND | 8 univers d'autres noms. |
| Appliquer un univers sans casser la structure | P | Fonds seulement. |
| Créations : renommer, dupliquer, supprimer, associer, rechercher, filtrer | F | |
| Statut de création, archivage, tri par statut | ND | |
| Inspiration → nouvelle création | ND | |

### Exports et livraisons

| Fonction demandée | Statut | Constat |
|---|---|---|
| PNG, JPEG | F | |
| WebP | ND | |
| JSON (spécification) | P | Dans le pack `.studiocarplay` uniquement. |
| Vérification des exports (dimensions, poids, transparence, nom, intégrité) | ND | |
| Espace de livraison par commande | F | Vérifications, guide, ZIP. |
| Retrouver et retélécharger un ancien export | P | Historique visible, **fichier non conservé**. |

### Stockage

| Fonction demandée | Statut | Constat |
|---|---|---|
| Persistance après rechargement | F | Testé. |
| Sauvegarde complète, export/import JSON, restauration | F | Testé. |
| Contrôle d'intégrité | ND | |
| Gestion d'erreurs, limite de capacité | P | Espace utilisé et quota affichés dans les Réglages, protection contre le nettoyage proposée. Un échec d'écriture produit un message générique passager, non mémorisé et sans alerte au tableau de bord. |
| Confirmation avant suppression | F | |
| Protection contre la perte (sauvegarde avant restauration/effacement, rappel) | ND | |
| Aucune fausse synchronisation | F | Aucune mention de synchronisation. |

### iOS et CarPlay

| Fonction demandée | Statut | Constat |
|---|---|---|
| Widgets `systemSmall` (CarPlay) | A | Code écrit ; **jamais compilé ni exécuté** (pas de Mac). |
| Partage app ↔ widgets (App Group) | A | Code écrit, non exécuté. |
| Heure, date, calendrier, compte à rebours (données système) | A | Code écrit, non exécuté. |
| Météo (WeatherKit) | ND | |
| Batterie | ND | |
| Calques, effets de texte | ND | |
| Test simulateur CarPlay, véhicule réel | A | Impossible ici. |

---

## C. Audit visuel (3.2)

Mesures automatiques (`tests/visual.cjs`) sur 17 écrans à 375, 390, 430, 820 et 1440 px : **aucun défaut bloquant** sur 85 captures,
4 textes tronqués volontairement (ellipse avec info-bulle).

Lacunes :
- largeurs 768, 1024, 1280 et 1920 **non mesurées** ;
- pas de mesure de contraste ni de parcours clavier automatisé ;
- les écrans ajoutés en 3.3 (calques, fiches enrichies) devront être mesurés.

---

## D. Priorités retenues (ordre de réalisation)

| Priorité | Lot | Pourquoi |
|---|---|---|
| 1 | Stockage : intégrité, espace, sauvegarde préventive, exports conservés, table de modèles | Socle de tout le reste ; risque de perte. |
| 2 | Commandes et clients complets, tableau de bord | Cœur de l'activité, beaucoup de « ND ». |
| 3 | Widget Studio : calques, nouveaux types (météo, batterie, bienvenue, logo, combiné, saisonnier, événement), effets de texte, bordure | Module le plus important selon la demande. |
| 4 | Rendu SwiftUI équivalent (calques, météo WeatherKit, batterie) | Sans lui, les nouveaux widgets ne seraient que des images. |
| 5 | Fonds (dégradé, filtres, logo, renommer, repères verrouillé/accueil), plan (remarques, recommandations, récapitulatif) | Compléter les éditeurs existants. |
| 6 | Modèles personnels, univers enrichis et saisonniers, statut et archivage des créations, inspiration → création | Réutilisation. |
| 7 | Exports WebP / JSON, vérification, retéléchargement | Livraison fiable. |
| 8 | Tests 9 largeurs, contraste, clavier ; rapports ; ZIP vérifié | Contrôle final. |

Limites connues d'avance, qui ne pourront pas être levées ici :
- aucune compilation Xcode, aucun simulateur, aucun véhicule ;
- l'aperçu web de la météo n'utilise aucune source réelle : il affiche des tirets, jamais de fausses valeurs ;
- la batterie dans un widget dépend de ce que l'extension WidgetKit peut lire au moment de la mise à jour, à vérifier sur appareil.
