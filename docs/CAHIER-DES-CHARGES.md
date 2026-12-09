# Studio CarPlay 3.3 — Cahier des charges : réalisé et restant

État au 9 décembre 2026. Ce document reprend, module par module, chaque fonction demandée pour la version 3.3,
son état dans la 3.2 (voir `AUDIT-3.3.md`) et son état final, avec la preuve correspondante.

**Légende des statuts**

| Code | Sens |
|---|---|
| **F** | Fonctionnelle : vérifiée par un test automatisé réellement exécuté dans Chromium (Playwright). Ce n'est **pas** une vérification sur iPhone ni dans CarPlay. |
| **P** | Partiellement fonctionnelle : une partie seulement est réalisée (précisé dans la colonne « Restant »). |
| **S** | Simulée : aperçu ou présentation, sans effet réel. |
| **D** | Défectueuse. |
| **ND** | Non développée. |
| **A** | Bloquée par une limitation Apple ou une dépendance externe (Mac, Xcode, compte développeur, simulateur, véhicule). |

**Preuves.** « smoke » renvoie à une étape de `tests/smoke.cjs` (65 étapes) ; « cahier » à un contrôle de `tests/cahier.cjs` (18 contrôles) ;
« cohérence » à `tests/coherence.cjs` (41 contrôles) ; « visuel » à `tests/visual.cjs` (20 écrans × 9 largeurs) ;
« sonde » à une vérification ponctuelle décrite dans `RAPPORT-TESTS.md`.

> Aucune image de référence n'était jointe à la demande : les écrans ont été conçus d'après le texte et la
> documentation Apple uniquement.

---

## 1. Stockage et données

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| Persistance locale après rechargement | F | **F** | IndexedDB `studio-carplay-v3`, cache mémoire, écritures asynchrones. | — | smoke « Persistance après rechargement » |
| Sauvegarde, export et import JSON, restauration | F | **F** | Sauvegarde complète, images incluses. | — | smoke « Réglages : sauvegarde, tout effacer, restauration » |
| Sauvegarde de sécurité automatique avant restauration, effacement ou réinstallation | ND | **F** | Un fichier `studio-carplay-securite-avant-…json` est téléchargé avant l'opération. | — | smoke (même étape) |
| Rappel de sauvegarde | ND | **F** | Alerte au tableau de bord au-delà de 7 jours sans sauvegarde. | — | cahier « Rappel de sauvegarde » |
| Contrôle d'intégrité | ND | **F** | Références orphelines, lignes invalides, images absentes ; réparation qui **ne supprime jamais rien** (détache la référence). | — | smoke « 3.3 Stockage : contrôle d'intégrité » |
| Erreur d'écriture, capacité | P | **F** | Erreur mémorisée (`SC.store.lastError`), alerte persistante au tableau de bord ; espace utilisé et protection contre le nettoyage dans les Réglages. | Le quota réel dépend du navigateur. | cahier « Erreur d'écriture » (échec simulé), smoke « Stockage de secours en mémoire » |
| Mode secours sans IndexedDB | F | **F** | Bandeau sur chaque écran. | — | smoke « Stockage de secours en mémoire » |
| Reprise des données des versions précédentes | F | **F** | v2 → v3, puis migration 3.2 → 3.3 idempotente (univers, champs). | — | smoke étapes 1 à 3, cohérence « Univers : la reprise n'écrase aucun champ » |
| Prêt pour Supabase | P | **P** | Adaptateur unique, SQL des changements 3.3 (`supabase/3.3-changements.sql`). | **Non connecté** : adaptateur Supabase, authentification, Storage à écrire après votre accord. | `docs/SUPABASE.md` |
| Aucune fausse synchronisation | F | **F** | Aucune mention ni simulation de synchronisation. | — | cahier « Aucune fausse synchronisation » |

## 2. Tableau de bord

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| Total des commandes, à qualifier, en création, en attente de validation, modifications demandées, prêtes à livrer, livrées, clients | P | **F** | 8 indicateurs calculés depuis les données, chacun cliquable vers la liste filtrée. | — | smoke « 3.3 Tableau de bord » |
| Créations récentes | F | **F** | Hors créations archivées. | — | cahier « Créations récentes » |
| Créations les plus utilisées | ND | **F** | Calcul sur les exports, les plans et les thèmes qui les utilisent. | — | cahier « Créations les plus utilisées » |
| Alertes et priorités cliquables | P | **F** | Retard, échéance proche, validation qui traîne (≥ 5 j), commande sans création, prête sans livraison, iOS < 26 avec widgets commandés, sauvegarde ancienne, créations à valider, erreur d'écriture, incohérences. | — | cahier « Alertes cliquables » (retard), « Rappel de sauvegarde », « Erreur d'écriture » ; sonde « créations à valider » ; les autres alertes sont relues dans le code, sans test dédié |
| Activité récente | F | **F** | — | — | smoke « Toutes les pages s'affichent » |

## 3. Commandes

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| Identifiant, client, coordonnées du client dans la fiche | P | **F** | E-mail et téléphone du client affichés dans la fiche. | — | smoke « Commandes : création » |
| Type de personnalisation détaillé | P | **F** | Prestation + éléments commandés (cases) + widgets souhaités + nombre de widgets. | — | cahier « Commande : éléments commandés… » |
| Préférences graphiques, instructions, notes internes | P | **F** | Champs séparés ; les notes internes n'apparaissent jamais dans le récapitulatif client. | — | smoke « 3.3 Commandes » |
| Images fournies visibles dans la fiche | P | **F** | — | — | cahier « Commande : images fournies et fichiers livrables » |
| Prix, date de commande modifiable, date de livraison | P | **F** | — | — | cahier « Commande : éléments commandés, prix, date de commande », smoke « Commandes : création » (échéance) |
| 7 statuts, dont « Prête à livrer » | P | **F** | Renommé, historique des changements. | — | smoke « changement de statut » |
| Fichiers livrables associés | ND | **F** | Exports rattachés listés dans la fiche. | — | cahier « Commande : images fournies et fichiers livrables » |
| Filtres par statut, par client, par prestation ; recherche ; tris | P | **F** | 3 filtres (statut, client, prestation) + recherche + 5 tris (plus récentes, plus anciennes, échéance, numéro, montant). | — | smoke « 3.3 Commandes », « vue liste et filtre » |
| Vue tableau et vue liste, glisser-déposer persistant | F | **F** | — | — | smoke |
| Associer des créations existantes | F | **F** | — | — | cahier « Commande : associer une création existante » |
| Récapitulatif de commande | ND | **F** | Document HTML imprimable, téléchargeable et **conservé** dans les exports. | — | smoke « 3.3 Commandes » |
| Supprimer avec confirmation | F | **F** | Les créations liées sont détachées, conservées. | — | cahier « Commande : suppression confirmée » |

## 4. Clients

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| Prénom et nom séparés, téléphone, e-mail, adresse | P | **F** | — | — | smoke « Clients : création » |
| Véhicule, modèle, année, iOS, compatibilité CarPlay | F | **F** | Diagnostic calculé. | La compatibilité réelle reste à confirmer dans le véhicule. | smoke |
| Préférences graphiques (champ libre), univers | P | **F** | — | — | cahier « Client : préférences graphiques » |
| Commandes, créations, historique du client | P | **F** | Historique propre (journal + statuts des commandes). | — | smoke « 3.3 Clients » |
| Notes internes | F | **F** | — | — | smoke |
| Détection des doublons | ND | **F** | Même e-mail (casse ignorée), même téléphone ou même nom : proposition d'ouvrir la fiche existante. | — | smoke « 3.3 Clients » |
| Recherche | F | **F** | — | — | cahier « Client : … recherche sans accents » |

## 5. Widget Studio

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| Heure, date, calendrier, horloge, compte à rebours, texte, visuel | F | **F** (web) · **A** (iOS) | Rendu web et SwiftUI. | Compilation et essai sur iPhone et dans CarPlay. | smoke, cohérence « Types de widgets : web = Swift » |
| Météo | ND | **F** (web) · **A** (iOS) | Calque météo ; WeatherKit dans l'extension. L'aperçu affiche « --° » ; un interrupteur montre des valeurs fictives **marquées EXEMPLE**, jamais exportées. | Activer la capacité WeatherKit (compte Apple), compiler, tester. | smoke « 3.3 Widget Studio », cohérence « aucune valeur météo d'exemple » |
| Batterie | ND | **F** (web) · **A** (iOS) | Niveau de l'**iPhone** (pas du véhicule) lu à chaque mise à jour de la timeline ; « --% » si indisponible. | Vérifier sur appareil ce que l'extension peut lire. | smoke, cohérence |
| Bienvenue (salutation selon l'heure), événement, saisonnier, logo, combiné | P/ND | **F** (web) · **A** (iOS) | Types composés de calques. | Compilation iOS. | smoke, cohérence |
| Calques : ajouter, supprimer, dupliquer, ordonner, verrouiller, masquer, renommer (12 max.) | ND | **F** | — | — | smoke « 3.3 Widget Studio » |
| Sélection, déplacement, redimensionnement sur l'aperçu, aimantation au centre | ND | **F** | — | — | cahier « Widget Studio : déplacer et redimensionner » (aimantation : relue dans le code) |
| Taille, police, graisse, couleur, alignement, interlignage, interlettrage | P | **F** | — | — | cahier « Widget Studio : police, interlettrage et bordure », smoke « contenu, réglages », cohérence « Bornes de style » |
| Ombre, contour, opacité du texte | ND | **F** (web) · **A** (iOS) | — | — | cohérence « effets de style décrits / décodés » |
| Bordure intérieure, décor | ND | **F** | Rayon des coins imposé par le système (non modifiable : limite Apple). | — | cahier « Widget Studio : police, interlettrage et bordure » |
| Fond uni, dégradé, image (iPhone uniquement) | F | **F** | CarPlay retire le fond : signalé. | — | smoke |
| Annuler, rétablir, enregistrer, dupliquer, enregistrer comme modèle | F | **F** | — | — | smoke |
| Aperçus iPhone, teinté, CarPlay clair et sombre | F | **F** | — | — | smoke « contextes d'aperçu » |
| Univers appliqué sans casser la structure | P | **F** | Positions, tailles, textes et types inchangés. | — | smoke « Univers », cohérence |
| Export pack `.studiocarplay`, PNG (présenté comme image, jamais comme widget) | F | **F** | — | — | smoke |

## 6. Fonds d'écran et visuels

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| Import, recadrage, zoom, rotation, réglages d'image | F | **F** | — | — | smoke « Fonds : import… » |
| Filtres prédéfinis | ND | **F** | 8 filtres prédéfinis (Noir et blanc, Sépia, Chaud, Froid, Vintage, Contrasté, Doux, Nuit) et « Aucun ». | — | smoke « 3.3 Fonds » |
| Dégradé personnalisé, fond transparent | ND | **F** | Deux couleurs, angle ; transparence conservée en PNG. | — | smoke « 3.3 Fonds » |
| Logo en calque, plusieurs images | ND | **F** | — | — | smoke « 3.3 Fonds » |
| Calques : masquer, verrouiller, ordonner, dupliquer, supprimer, renommer | P | **F** | — | — | smoke |
| Repères distincts écran verrouillé / écran d'accueil | P | **F** | Repères indicatifs, jamais exportés. | Proportions à confirmer sur l'iPhone du client. | cahier « Fonds : repères écran verrouillé et écran d'accueil » |
| Formats iPhone, arrière-plan de widget, présentations, autoradio (clé USB) | F | **F** | — | — | smoke |
| Exports PNG, JPG, PDF, WebP | P | **F** | — | — | smoke |

## 7. Plan CarPlay

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| Créer, modifier, dupliquer ; piles ; glisser-déposer | F | **F** | — | — | smoke « Plan CarPlay » |
| Remarques pour le client, notes internes | ND | **F** | Les notes internes ne sortent jamais. | — | smoke « 3.3 Plan CarPlay » |
| Recommandations selon le client, la commande et les widgets | P | **F** | iOS, écran, nombre de widgets, piles vides, contraste, météo. | — | smoke « 3.3 Plan CarPlay » |
| Récapitulatif exportable | P | **F** | HTML imprimable, conservé dans les exports. | — | smoke « 3.3 Plan CarPlay » |
| Distinction plan / widgets réels / réglages iOS | P | **F** | Trois niveaux affichés. | — | cahier « Plan CarPlay : trois niveaux distincts » |
| Disposition réelle dans le véhicule | — | **A** | Le plan est un **guide** : c'est le client qui place les widgets dans Réglages › Général › CarPlay. | — | `COMPATIBILITE-APPLE.md` |

## 8. Modèles

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| 11 catégories demandées | P | **F** | Horloges, calendriers, météo, batteries, comptes à rebours, messages, widgets visuels, fonds iPhone, arrière-plans de widget, plans, présentations ; 19 modèles intégrés. | — | cohérence « catégories existantes » |
| Ouvrir, prévisualiser, utiliser (création neuve, modèle intact) | F | **F** | — | — | smoke « Modèles : fiche et utilisation » |
| Prévisualiser dans un univers | ND | **F** | — | — | sonde univers |
| Recherche, filtres, tris | P | **F** | — | — | cahier « Modèles : recherche, filtre par catégorie et tri » |
| Enregistrer comme modèle, dupliquer, renommer, modifier, supprimer, exporter en JSON | ND | **F** | Table `templates` ; les modèles intégrés ne se suppriment pas. | — | smoke « 3.3 Modèles » |
| Associer à une commande | P | **F** | À l'utilisation : client et commande. | — | cahier « Modèles : utilisation rattachée à un client et une commande » |

## 9. Univers

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| Noël, Hiver, Été, Luxe, Minimaliste, Sport, Gaming, Élégant, Coloré, Personnalisé | ND | **F** | 10 univers demandés + 5 conservés de la 3.2 (renommages sans toucher aux univers modifiés par l'utilisateur). | — | smoke « Univers : 10 univers demandés », cohérence |
| Palette, typographie, fonds, bordures, styles de widget, effets | P | **F** | Éditeur complet avec aperçu en direct, réinitialisation au préréglage. | — | smoke |
| Modèles associés | ND | **F** | Catégories conseillées, « Créer dans cet univers ». | — | smoke |
| Appliquer sans casser la structure | P | **F** | Widget Studio, fonds, modèles. | — | smoke, cohérence |

## 10. Créations et inspirations

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| Renommer, dupliquer, supprimer, associer, rechercher, filtrer | F | **F** | — | — | smoke « Créations : filtres… » |
| Statut (Brouillon, En cours, À valider, Validée, Livrée) | ND | **F** | — | — | smoke « Créations : statut, archivage, tris » |
| Archivage, tris (récent, ancien, nom, statut, type, client) | ND | **F** | — | — | smoke |
| Inspiration → nouvelle création sans modifier l'original | ND | **F** | Copie de l'image ; l'inspiration peut être supprimée sans casser la création. | — | smoke « Inspirations : nouvelle création… » |

## 11. Exports et livraisons

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| PNG, JPEG, PDF | F | **F** | — | — | smoke |
| WebP | ND | **F** | Signature RIFF/WEBP contrôlée. | — | smoke « 3.3 Exports » |
| JSON de configuration | P | **F** | Spécification lisible, réimportable. | — | smoke « 3.3 Exports » |
| Vérification automatique (signature, dimensions, transparence, intégrité) | ND | **F** | Alerte si échec. | — | smoke « 3.3 Exports » |
| Conserver et retélécharger un ancien export | P | **F** | Fichier gardé jusqu'à 25 Mo. | — | smoke « 3.3 Exports » |
| Un PNG n'est jamais présenté comme un widget installable | F | **F** | Libellés « Aperçu seulement ». | — | cahier « Exports : le PNG est présenté comme aperçu », visuel |
| Espace de livraison : vérifications, guide, ZIP | F | **F** | — | — | smoke « Livraisons » |

## 12. iOS natif (WidgetKit, CarPlay)

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| Projet Xcode propre (XcodeGen), App Group | A | **A** | `ios/project.yml`, App Group `group.com.nexora.studiocarplay`. | **Jamais compilé** : pas de Mac ni de Xcode ici. | `GUIDE-XCODE.md` |
| Rendu SwiftUI des 14 types et des calques | P | **A** | `LayerRenderer.swift`, `LiveDataFetcher.swift` ; syntaxe analysée (0 erreur). | Compilation, exécution, test simulateur, test véhicule. | cohérence (web = Swift), analyse syntaxique |
| Météo WeatherKit | ND | **A** | Code prêt, capacité commentée dans `project.yml`. | Activer WeatherKit sur le compte Apple, décommenter, compiler. | `COMPATIBILITE-APPLE.md` |
| Widgets CarPlay (iOS 26) | A | **A** | `systemSmall`, rendu teinté géré. | **Aucun test CarPlay** (simulateur ou véhicule). | — |

## 13. Interface, accessibilité, responsive

| Fonction | 3.2 | 3.3 | Réalisé | Restant | Preuve |
|---|---|---|---|---|---|
| 9 largeurs (375 → 1920 px), éléments cadrés dans leur section | P (5 largeurs) | **F** | 20 écrans × 9 largeurs, aucun constat bloquant. | — | visuel |
| Contraste WCAG AA | ND | **F** | Mesuré automatiquement (fonds unis) ; corrections appliquées. | Les fonds en dégradé ou en image ne sont pas mesurés. | visuel |
| Clavier : focus visible, noms accessibles, fenêtres (focus, Échap) | P | **F** | Parcours de 30 tabulations sur 6 écrans. | Pas de test avec un vrai lecteur d'écran. | visuel |

---

## Synthèse

- Toutes les fonctions du web demandées pour la 3.3 sont réalisées et vérifiées dans Chromium, sauf le branchement
  Supabase, volontairement non fait (il demande votre accord et un projet Supabase).
- Tout ce qui touche à l'iPhone et à CarPlay reste **A** : le code existe et a été relu, sa syntaxe analysée, mais
  **rien n'a été compilé ni exécuté**. La liste complète des limites est dans `LIMITATIONS.md`.
