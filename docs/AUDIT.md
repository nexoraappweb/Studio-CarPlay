# Studio CarPlay — Audit du dépôt et plan de travail

Audit réalisé le 8 décembre 2026 sur `nexoraappweb/Studio-CarPlay`, commit `258487e` (« Update index.html »).
Le dépôt contient un seul fichier : `index.html` (378 lignes, 91 Ko). Il est identique au fichier `studio-carplay.html` fourni.

> Les sections 1 à 6 sont l'audit initial, avant la refonte 3.0. **L'audit de la version 3.2 (mission finale) est en section 7.**

---

## 1. Fonctionnement du code existant

L'application est une page unique, sans dépendance, construite par **couches successives de surcharges**.
Chaque page (`P.dashboard`, `P.commandes`, etc.) est redéfinie 2 à 4 fois. Les versions suivantes appellent l'ancienne puis font un `replace()` sur le HTML produit.
Le routage passe par le hash (`#dashboard`, `#commandes`, etc.). Les données sont des tableaux de tableaux (`CL`, `OR`, `K`…) indexés par position.
La persistance utilise IndexedDB (`studio-carplay` v2, magasins `wp`, `kv` et `img`).

### Fonctionnalités réellement opérationnelles (conservées)

| Zone | Fonctionnalité | État |
|---|---|---|
| Navigation | 11 pages, routage par hash, barre latérale, onglets défilants sur mobile | OK |
| Commandes | Kanban sur 7 statuts, création, édition, suppression, statut précédent/suivant | OK |
| Clients | Liste, fiche, création, édition, suppression en cascade, notes internes | OK |
| Inspirations | Import multiple JPG/PNG/WEBP (IndexedDB), visionneuse, rattachement à un client, suppression | OK |
| Wallpaper Studio | Éditeur canvas : image importée (zoom, position, rotation, luminosité, contraste, saturation, flou), textes, 6 formes, calques, formats, annuler/rétablir, glisser, molette | OK |
| Projets | Enregistrement local, ouverture, duplication, suppression avec confirmation | OK |
| Export | PNG, JPG, PDF (écrit à la main, une page), échelle ×1/×2, historique | OK |
| Dashboard Builder | 3 versions, glisser, molette, alignements, échange de widget | Fonctionne, mais sur une fausse interface |
| Livraison | Checklist par commande, « Marquer comme livrée » | OK |
| Bibliothèque | 8 univers de couleurs sélectionnables | OK |

### Bugs et défauts techniques

1. **Références par index.** Une commande pointe vers un client par sa position dans le tableau. Supprimer un client oblige à décaler tous les index, ce qui est fragile.
2. **Code mort et surcharges.** `wpExport` est défini deux fois, et la seconde définition écrase la première. `P.dashboard`, `P.wallpaper`, `P.widgets` et d'autres pages sont redéfinis plusieurs fois. `S.chk` n'est plus utilisé.
3. **Date et salutation codées en dur.** Le tableau de bord affiche toujours « Mardi 8 décembre ».
4. **Faux « projets récents ».** Les tuiles « Pack Supra · V2 — il y a 12 min » sont décoratives.
5. **Livraison non reliée aux commandes.** Les « créations finales » d'une livraison sont les deux derniers projets enregistrés, quel que soit le client. Les exports ne sont rattachés à aucune commande.
6. **Projets non rattachés.** Un fond enregistré n'a ni client ni commande.
7. **`confirm()` natif.** Il est bloqué dans certains contextes intégrés et casse l'expérience.
8. **Widget Studio non persistant.** L'arrondi et la teinte ne sont pas sauvegardés.
9. **Aucune sauvegarde ou restauration des données.** Tout est dans le navigateur, sans export de secours.
10. **Police Google Fonts externe.** La mise en page dépend du réseau.
11. **Mobile.** La navigation passe par onglets horizontaux tronqués. Les éditeurs à trois colonnes sont empilés sans adaptation.

### Fausses fonctionnalités et simulations trompeuses (à retirer ou corriger)

| Élément | Problème |
|---|---|
| `carLayer()` | Une **silhouette de voiture dessinée** est superposée à tous les fonds et vignettes. Vous avez demandé de ne pas en dessiner. |
| Écran « CarPlay » simulé | La barre d'icônes (`.rail`), l'horloge 9:41 et les widgets placés librement sur un fond **ne correspondent à aucune interface CarPlay réelle**. CarPlay n'accepte ni fond personnalisé ni placement libre. |
| Widgets « Batterie 82 % », « Compteur 68 », « Indicateurs » | Données inventées. Un widget iPhone ne peut pas afficher ces valeurs du véhicule. |
| Curseur « Arrondi » du Widget Studio | L'arrondi d'un widget est imposé par le système. Ce réglage n'existe pas. |
| Bibliothèque : « 128 fonds, 420 icônes, 38 polices… » | Ces chiffres sont fictifs et les catégories ne mènent à rien. |
| Inspirations « exemple » | Des tuiles dégradées se font passer pour des photos de véhicules. |
| Boutons `data-a="soon"` | Ils affichent « Pas encore disponible ». |
| « Fond 1920×720 » présenté comme livrable CarPlay | Aucun fond ne peut être installé dans CarPlay (voir section 2). |

---

## 2. Possibilités réelles d'Apple CarPlay (vérifiées sur les sources officielles)

Le détail et les liens sont dans [`docs/CARPLAY-CAPACITES.md`](CARPLAY-CAPACITES.md). En résumé :

**Installable et utilisable dans CarPlay**
- **Widgets WidgetKit de taille `systemSmall`** (iOS 26 et suivants, toujours valable sous iOS 27). Ils viennent de n'importe quelle app iPhone, sans entitlement CarPlay. Dans CarPlay, le système les agrandit, les affiche **en couleur et sans leur arrière-plan** (`containerBackground`), dans des piles à gauche de l'écran d'accueil.
  Le client les ajoute dans *Réglages > Général > CarPlay > [véhicule] > Widgets* sur son iPhone.
- Ces widgets **ne s'ouvrent pas au toucher** si l'app n'a pas d'intégration CarPlay, ce qui est notre cas. Les boutons ne fonctionnent que sur un écran tactile.

**Réglable par le client, sans API (nous fournissons un guide)**
- Le fond d'écran CarPlay, **uniquement parmi ceux fournis par Apple**.
- L'apparence claire ou sombre.
- L'ordre et le masquage des apps (*Réglages > Général > CarPlay > [véhicule] > Personnaliser*).
- L'organisation des piles de widgets.

**Installable sur l'iPhone, hors CarPlay**
- Les fonds d'écran iPhone.
- Les widgets de l'écran d'accueil, avec leur arrière-plan, éventuellement teintés selon les réglages du client.

**Impossible avec les API publiques**
- Un fond d'écran CarPlay personnalisé (photo ou image).
- Des icônes, un thème ou des couleurs globales pour CarPlay.
- Toute modification de l'interface native (Dashboard, Maps, Lecture en cours).
- Une app CarPlay « de personnalisation ». Les catégories autorisées sont limitées à : audio, communication, tâches de conduite, recharge, carburant, navigation, stationnement, sécurité publique, commande rapide de repas, vidéo, conversation vocale.
- Les thèmes CarPlay Ultra, gérés par le constructeur.

**Conséquence produit :** le seul livrable *réellement installable dans CarPlay* est un **widget**. Il faut pour cela une **app iOS native** contenant une extension WidgetKit. Tout le reste est un livrable iPhone, un guide de réglages ou un aperçu de présentation, et doit être présenté comme tel.

---

## 3. Architecture cible

```
Studio web (cette app)                     App iOS « Studio CarPlay » (Swift)
─────────────────────────                  ──────────────────────────────────
Widget Studio ──► design JSON (spec v1) ─► DesignStore (App Group)
               └► pack .studiocarplay  ──► Import (fichier / AirDrop / mail)
Fonds & visuels ► PNG iPhone, fond widget                 │
Plan CarPlay ───► guide de configuration                  ▼
Livraisons ─────► ZIP (pack + PNG + guide)     Extension WidgetKit systemSmall
                                               ├ iPhone : avec arrière-plan
                                               └ CarPlay : fond retiré, plein couleur
```

- **Un seul format partagé** : `schema/studiocarplay-pack.schema.json`. L'éditeur web n'expose que des réglages que SwiftUI sait rendre : designs de police système, graisse, taille, couleurs, alignements, décor, arrière-plan, image au premier plan.
- **Web** : fichiers séparés, sans étape de build, ouvrables directement. Une couche `store` passe par un adaptateur (IndexedDB aujourd'hui, Supabase demain). Les données ont des identifiants stables.
- **Migration** : les données de l'ancienne base `studio-carplay` (clients, commandes, projets de fonds, inspirations, exports, checklists) sont reprises automatiquement. L'ancienne base n'est pas modifiée.

## 4. Organisation des pages

| Groupe | Page | Rôle |
|---|---|---|
| Pilotage | Tableau de bord | Indicateurs réels, priorités, créations récentes, activité |
| | Commandes | Kanban et liste, glisser-déposer entre statuts, fiche commande, créations liées |
| | Clients | Fiche, véhicule, **profil CarPlay** (iOS, écran tactile, connexion), historique |
| Studio | Modèles | Bibliothèque de modèles réels : type, éléments personnalisables, compatibilités, limites, référence officielle, captures authentiques importées |
| | Widget Studio | **Cœur du produit** : éditeur de widget installable, aperçu iPhone, teinté et CarPlay, contrôle de contraste |
| | Fonds & visuels | Éditeur canvas existant, amélioré : fonds iPhone, fonds de widget, visuels de présentation |
| | Plan CarPlay | Composition des piles de widgets et réglages natifs recommandés, repris dans le guide |
| | Aperçus | Comparaison des contextes et des versions, mise en situation sur capture réelle, mode présentation |
| Production | Exports | Exports par création et historique réel |
| | Livraisons | Sélection des créations, checklist, **ZIP de livraison** avec guide d'installation généré |
| Atelier | Créations | Bibliothèque de toutes les créations, univers de couleurs, ressources |
| | Inspirations | Références et images importées, classées par client et par type |
| | Capacités Apple | Référentiel : installable, iPhone, guide, aperçu, impossible |
| | Réglages | Nom du studio, sauvegarde et restauration, stockage, identifiants iOS |

## 5. Identité visuelle

- Base graphite (`#0A0A0C`), surfaces mates, filets fins, texte platine.
- Un seul accent, bleu glacier, réservé à la sélection et au focus. Les actions principales sont des pilules blanches.
- Typographie système Apple (SF Pro sur appareils Apple, repli Inter ou Segoe UI). Aucune police externe.
- Pas de dégradés décoratifs. La couleur vient des créations elles-mêmes.
- Transitions de page (View Transitions), apparitions au défilement, micro-interactions, modales en feuille, palette de commandes (⌘K).
- Sur mobile : barre d'onglets en bas, feuilles modales, éditeurs repensés en panneaux.

## 6. Plan d'exécution

1. Socle : design system, store et migration, routeur, composants UI.
2. Moteurs : rendu du widget, moteur de fonds porté de l'existant, ZIP, PDF, pack.
3. Pages, dans l'ordre de la section 4.
4. App iOS : modèles partagés, import du pack, extension WidgetKit, projet XcodeGen.
5. Vérifications automatisées (Playwright) sur toutes les pages, puis bilan et ZIP.

---

## 7. Audit de la version 3.1, avant la mission finale 3.2

Audit réalisé le 8 décembre 2026 sur les fichiers de travail locaux de la version 3.1.

- **Code** : environ 10 200 lignes de JavaScript, CSS, HTML et Swift, sans dépendance ni outil de build.
- **Dépôt GitHub** :
  - la branche `claude/refonte-studio-v3` contient deux commits locaux (3.0 et 3.1), jamais poussés : l'envoi avait été refusé (droits insuffisants) ;
  - conformément à la consigne, la 3.2 n'a fait l'objet d'**aucun commit ni d'aucun envoi**.

### Méthode

1. Relecture du code : pages, moteur de rendu, stockage, routeur, CSS.
2. Test fonctionnel existant : `tests/smoke.cjs`, 51 étapes, toutes réussies au départ.
3. **Nouvel audit visuel automatique**, `tests/visual.cjs` :
   - 17 pages et éditeurs, ouverts sur les données de démonstration ;
   - 5 largeurs : 375, 390 et 430 px (mobiles), 820 px (tablette), 1440 px (bureau) ;
   - capture pleine page et mesures dans le navigateur (critères dans `docs/ARCHITECTURE.md`, section Tests).
4. Relecture des captures à l'œil : l'audit automatique ne voit pas tout.

### Constats

| Domaine | Constat | Gravité |
|---|---|---|
| Cartes de créations | Vignettes de widget rognées en bas : l'image, à sa taille naturelle, agrandissait sa boîte. Badge « Installable dans CarPlay » poussé hors de la carte par le titre. | Haute |
| Cartes de commandes (1440 px) | Prestation et flèches de statut sorties de la carte : la grille de la carte s'élargissait au contenu. | Haute |
| Textes | 82 textes tronqués par « … » sans moyen de lire la suite (priorités, livraisons, exports, modèles, fiche client). 4 textes coupés net. | Moyenne |
| Fiche client (mobile) | Liste des commandes écrasée : demande réduite à « Widge ts… ». | Moyenne |
| Éditeur de thème (390 px) | Actions « Retoucher » et contraste sorties des vignettes. Boutons d'illustration de largeurs inégales. | Moyenne |
| Barre des éditeurs (mobile) | Boutons sur trois lignes, « Enregistrer » isolé à gauche. | Moyenne |
| Widget Studio (mobile) | 3ᵉ aperçu (CarPlay) collé à gauche sous les deux autres. | Faible |
| Fonds & visuels | Libellé du repère « Heure · écran verrouillé (indicatif) » coupé par son cadre sur iPhone. | Faible |
| Fonds & visuels | Aucun fond dans la démonstration : l'éditeur s'ouvrait sur « Fond introuvable » depuis un lien direct. | Moyenne |
| Aperçus | Mention « CarPlay » dessinée dans la scène, en plus de la légende : ressemble à un élément d'interface. | Faible |
| Tableau de bord (mobile) | 4 indicateurs empilés, 5ᵉ isolé ; boutons de l'accueil de largeurs inégales. | Faible |
| Tactile | 4 boutons de moins de 32 px (`.btn.sm` à 30 px, `.icon-btn.sm` à 28 px). | Moyenne |
| Accessibilité | 16 commandes sans nom accessible, relevées par le contrôle ajouté pendant la mission (34 captures, à 375 et 1440 px) : boutons d'apparence réduits à une icône, recherche des clients, notes client, sélecteur de teinte, lien des vignettes de thème. | Moyenne |
| Stockage | En mode mémoire, l'avertissement n'était que dans la barre latérale, invisible sur mobile. La reprise des anciennes données écrivait une erreur dans la console. | Haute |
| Widget Studio | Pas de réglage de marges, de décalage ni d'espacement : seulement l'alignement. | Haute (demande explicite) |
| Tests | Aucun contrôle visuel automatisé, aucun test du mode mémoire. | Moyenne |

Points vérifiés et **conformes** :

- les livraisons ne listent que les créations liées à la commande, jamais de « derniers projets » arbitraires ;
- chaque éditeur protège les modifications non enregistrées : avertissement au rechargement, enregistrement automatique en quittant ;
- aucune clé secrète dans le code ;
- aucune base distante branchée.

### Corrections

Toutes les corrections sont décrites dans `docs/BILAN.md`, section 0. Les résultats figurent dans :

- `docs/RAPPORT-TESTS.md` ;
- `docs/RAPPORT-VISUEL.md`.

