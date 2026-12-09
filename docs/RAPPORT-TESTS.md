# Rapport de tests — Studio CarPlay 3.3

Tests exécutés le 9 décembre 2026 dans le conteneur de travail : Linux, Chromium piloté par Playwright, Node.js, Python. Chaque résultat ci-dessous provient d'une exécution réelle ; rien n'est supposé. **Aucun test n'a été fait sur iPhone, dans le simulateur CarPlay ou dans un véhicule** : il n'y a ni Mac ni Xcode ici.

## 1. Résumé

| Série | Commande | Résultat |
|---|---|---|
| Tests fonctionnels de bout en bout | `node tests/smoke.cjs` | **65/65 étapes réussies**, aucune erreur JavaScript (durée cumulée des étapes : 2.5 min) |
| Contrôles du cahier des charges | `node tests/cahier.cjs` | **18/18 contrôles réussis**, aucune erreur JavaScript |
| Cohérence web / Swift / schéma | `node tests/coherence.cjs` | **41/41 contrôles réussis** |
| Audit visuel | `node tests/visual.cjs` | 180 captures (20 écrans × 9 largeurs), aucun constat bloquant, 136 troncatures volontaires avec texte complet disponible, erreurs JS : 0 |
| Analyse syntaxique Swift | tree-sitter-swift (outil du conteneur) | 11 fichiers, 3 001 lignes, **0 erreur** ; l'outil détecte bien une erreur placée volontairement dans un fichier témoin. **Ce n'est pas une compilation.** |
| Compilation Xcode, simulateur, CarPlay | — | **Non réalisés** (pas de Mac) |
| Re-test sur la copie décompressée du ZIP | voir section 8 | voir section 8 |

## 2. Tests fonctionnels (`tests/smoke.cjs`, 65 étapes)

Le script sert lui-même les fichiers du projet (aucun serveur). Il ouvre l'application dans Chromium et agit comme un utilisateur : clics, saisies, glisser-déposer, imports de fichiers, téléchargements. Il ouvre aussi les fichiers produits pour les contrôler (JSON, ZIP, signature WebP, dimensions, contenu HTML des récapitulatifs). Il vérifie ensuite l'état réellement enregistré dans IndexedDB.

Les étapes préfixées « 3.3 » et les trois étapes marquées ★ ont été ajoutées pour cette version.

| # | Étape | Résultat | Durée |
|---|---|---|---|
| 1 | Ancienne version : création de données (archive/index-v2.html) | Réussie | 1.6 s |
| 2 | Nouvelle version : reprise automatique des clients, commandes et images | Réussie | 1.0 s |
| 3 | Ancienne base laissée intacte | Réussie | 0.0 s |
| 4 | Démarrage : démonstration installée, vignettes générées | Réussie | 0.0 s |
| 5 | Toutes les pages s'affichent | Réussie | 6.8 s |
| 6 | Anciennes adresses redirigées (#commandes, #builder…) | Réussie | 0.9 s |
| 7 | Palette ⌘K : recherche et navigation | Réussie | 1.1 s |
| 8 | Commandes : création | Réussie | 1.6 s |
| 9 | Commandes : changement de statut (flèche et glisser-déposer) | Réussie | 1.3 s |
| 10 | Commandes : vue liste et filtre | Réussie | 1.8 s |
| 11 | Commande → création d'un widget lié | Réussie | 1.2 s |
| 12 | Widget Studio : contenu, réglages, annuler / rétablir | Réussie | 0.4 s |
| 13 | Widget Studio : contextes d'aperçu et lisibilité | Réussie | 0.7 s |
| 14 | Widget Studio : positionnement (marges, décalages, espacement) et réinitialisation | Réussie | 0.1 s |
| 15 | Widget Studio : image d'arrière-plan importée | Réussie | 0.8 s |
| 16 | Widget Studio : calendrier, horloge et visuel plein cadre | Réussie | 1.4 s |
| 17 | Widget Studio : enregistrement (⌘S) et duplication | Réussie | 1.5 s |
| 18 | Widget Studio : export du pack .studiocarplay | Réussie | 0.3 s |
| 19 | Widget Studio : exports PNG iPhone et aperçu CarPlay | Réussie | 0.9 s |
| 20 | Widget Studio : ouvrir un autre widget | Réussie | 1.2 s |
| 21 | Fonds : import d'image, texte, déplacement, annuler | Réussie | 3.2 s |
| 22 | Fonds : enregistrement et exports PNG / JPG / PDF | Réussie | 1.8 s |
| 23 | Fonds : format carré de widget et envoi vers Widget Studio | Réussie | 2.7 s |
| 24 | Plan CarPlay : piles, réglages natifs, guide | Réussie | 2.3 s |
| 25 | Plan CarPlay : glisser-déposer entre piles | Réussie | 0.6 s |
| 26 | Aperçus : contextes avec fond iPhone du studio | Réussie | 1.1 s |
| 27 | Aperçus : comparaison et planche PNG | Réussie | 0.1 s |
| 28 | Aperçus : mise en situation sur photo authentique | Réussie | 1.5 s |
| 29 | Aperçus : présentation plein écran | Réussie | 1.3 s |
| 30 | Thèmes : thème de démonstration et scènes de départ | Réussie | 0.5 s |
| 31 | Thèmes : création depuis une scène, panorama, widget ajouté, enregistrement | Réussie | 2.8 s |
| 32 | Thèmes : publication refusée tant que les droits ne sont pas vérifiés | Réussie | 1.9 s |
| 33 | Thèmes : kit de vente ZIP, pack, page de vente, couverture, visuel vertical | Réussie | 2.2 s |
| 34 | Thèmes : retouche dans Widget Studio (cadrage, badge) conservée | Réussie | 3.9 s |
| 35 | Exports : pack, PNG, historique | Réussie | 1.8 s |
| 36 | Exports : filtre Thèmes, kit et page de vente | Réussie | 2.3 s |
| 37 | Livraisons : vérifications, guide, archive ZIP, livrée | Réussie | 8.2 s |
| 38 | Créations : filtres, renommer, dupliquer, supprimer | Réussie | 5.7 s |
| 39 | Créations : import d'un pack .studiocarplay | Réussie | 1.4 s |
| 40 | Thèmes : dupliquer et supprimer (widgets compris) | Réussie | 4.3 s |
| 41 | Univers : création | Réussie | 1.5 s |
| 42 | Univers : 10 univers demandés, éditeur complet, application sans changer la structure ★ | Réussie | 1.8 s |
| 43 | Créations : statut, archivage, tris ★ | Réussie | 4.6 s |
| 44 | Ressources : import | Réussie | 1.2 s |
| 45 | Inspirations : import, fiche, modification, suppression | Réussie | 4.5 s |
| 46 | Inspirations : nouvelle création sur une copie de l’image ★ | Réussie | 3.4 s |
| 47 | Modèles : fiche et utilisation | Réussie | 4.9 s |
| 48 | Clients : création, profil CarPlay, notes | Réussie | 3.1 s |
| 49 | Clients : fond d'autoradio et livraison sur clé USB | Réussie | 3.6 s |
| 50 | Capacités Apple : groupes et sources | Réussie | 0.5 s |
| 51 | 3.3 Tableau de bord : indicateurs calculés depuis les données | Réussie | 0.5 s |
| 52 | 3.3 Commandes : filtres statut et client, tri, notes internes, récapitulatif conservé | Réussie | 6.1 s |
| 53 | 3.3 Clients : doublon détecté avant enregistrement, historique | Réussie | 2.2 s |
| 54 | 3.3 Widget Studio : météo et batterie sans valeur inventée, calques complets | Réussie | 4.6 s |
| 55 | 3.3 Exports : JSON, WebP, vérification, fichier conservé et retéléchargé | Réussie | 3.1 s |
| 56 | 3.3 Modèles : enregistrer une création comme modèle, dupliquer, supprimer | Réussie | 4.8 s |
| 57 | 3.3 Fonds : filtre prédéfini, dégradé, logo en calque, calque renommé | Réussie | 4.2 s |
| 58 | 3.3 Plan CarPlay : remarques, recommandations, récapitulatif sans notes internes | Réussie | 1.5 s |
| 59 | 3.3 Stockage : contrôle d’intégrité et réparation sans suppression | Réussie | 2.3 s |
| 60 | Réglages : enregistrement | Réussie | 0.8 s |
| 61 | Réglages : sauvegarde, tout effacer, restauration | Réussie | 6.3 s |
| 62 | Réglages : réinstaller la démonstration | Réussie | 2.5 s |
| 63 | Persistance après rechargement | Réussie | 1.2 s |
| 64 | Mobile : barre d'onglets, menu, éditeur | Réussie | 4.4 s |
| 65 | Stockage de secours en mémoire : signalé sur chaque écran | Réussie | 1.4 s |

### Ce que vérifient les étapes 3.3

- **Tableau de bord** : les 8 indicateurs (total, à qualifier, en création, en attente de validation, modifications demandées, prêtes à livrer, livrées, clients) sont égaux aux comptes faits directement dans la base.
- **Commandes** : le filtre par statut et le filtre par client affichent exactement les commandes attendues ; les 5 tris gardent toutes les commandes ; les notes internes sont enregistrées ; le récapitulatif téléchargé contient le numéro de commande, **ne contient pas les notes internes**, et le fichier est conservé dans les exports, rattaché à la commande.
- **Clients** : un nouveau client avec l'e-mail d'un client existant (en majuscules) déclenche l'alerte de doublon ; « Ouvrir la fiche existante » ne crée aucune fiche ; l'historique du client est affiché.
- **Widget Studio** : le type Météo crée un calque météo, l'interrupteur de valeurs d'exemple est désactivé par défaut et la spécification enregistrée ne contient **aucune valeur météo ni de batterie** ; le type Batterie crée un calque batterie ; sur un widget combiné, ajouter, dupliquer, renommer, descendre, masquer, verrouiller et supprimer un calque fonctionnent, et le résultat est enregistré.
- **Exports** : le JSON de configuration est valide ; le fichier WebP a une signature RIFF/WEBP réelle ; l'export est conservé avec son fichier et sa vérification réussie ; le retéléchargement donne un fichier de même taille.
- **Modèles** : enregistrer une création comme modèle, le dupliquer, puis le supprimer ; la création d'origine n'est pas touchée.
- **Fonds** : filtre « Noir et blanc », fond en dégradé, logo importé en calque et calque renommé ; tout est retrouvé après enregistrement.
- **Plan CarPlay** : remarques et notes internes enregistrées, recommandations affichées, récapitulatif téléchargé qui contient les remarques et **pas les notes internes**.
- **Stockage** : une commande rattachée à un client inexistant est détectée par le contrôle d'intégrité ; la réparation détache la référence **sans supprimer** aucune commande, aucun client, aucune création.

### Mises au point pendant cette campagne

- **Premiers passages des étapes 3.3** : trois échecs venaient du test, pas de l'application. Le test ouvrait la fiche commande par une adresse `#orders?id=…`, que l'application ne prend pas en charge ; la page Exports avait gardé le filtre « Thèmes » choisi à l'étape précédente ; l'éditeur de fonds avait gardé l'onglet « Format ». Le test a été corrigé pour ouvrir la fiche par un clic et choisir explicitement le filtre et l'onglet. Au passage suivant, la recherche du récapitulatif dans le test prenait un autre export ; une sonde séparée a montré que l'application enregistre bien le fichier, rattaché à la commande. Le test cherche désormais l'export par son nom de fichier. Après un échec, le script ferme maintenant les fenêtres restées ouvertes, pour qu'un échec n'entraîne pas les étapes suivantes.
- **Exécution isolée à 54/56** : pendant la mise au point des étapes univers et créations, une exécution (alors à 56 étapes) a compté 54 réussites. L'étape en échec n'a pas été relevée et le problème ne s'est pas reproduit (trois exécutions suivantes à 56/56, puis 65/65). Une instabilité ponctuelle liée à un délai d'attente reste possible ; elle est signalée dans `LIMITATIONS.md`.

## 3. Contrôles du cahier des charges (`tests/cahier.cjs`, 18 contrôles)

Ce script vérifie, dans Chromium, des fonctions du cahier des charges que les parcours de `smoke.cjs` ne couvraient pas en détail. Chaque contrôle agit sur l'interface ou sur les données, puis vérifie le résultat enregistré. Le contrôle « Erreur d'écriture » remplace un instant l'écriture IndexedDB par un échec simulé : le message d'erreur qu'il provoque dans la console est attendu.

- Réussi : Rappel de sauvegarde : alerte sans sauvegarde, disparaît après, revient au-delà de 7 jours
- Réussi : Erreur d'écriture : mémorisée et alerte au tableau de bord
- Réussi : Créations récentes : une création archivée n'y figure plus
- Réussi : Créations les plus utilisées : un widget exporté 3 fois passe en tête
- Réussi : Alertes cliquables : l'alerte de retard ouvre la commande
- Réussi : Commande : éléments commandés, prix, date de commande enregistrés
- Réussi : Commande : images fournies et fichiers livrables affichés dans la fiche
- Réussi : Commande : associer une création existante du client
- Réussi : Commande : suppression confirmée, créations liées conservées et détachées
- Réussi : Client : préférences graphiques enregistrées ; recherche sans accents
- Réussi : Widget Studio : déplacer et redimensionner un calque sur l'aperçu
- Réussi : Widget Studio : police, interlettrage et bordure enregistrés dans la spec
- Réussi : Fonds : repères écran verrouillé et écran d'accueil sélectionnables
- Réussi : Plan CarPlay : trois niveaux distincts affichés
- Réussi : Modèles : recherche, filtre par catégorie et tri par nom
- Réussi : Modèles : utilisation rattachée à un client et une commande
- Réussi : Exports : le PNG est présenté comme aperçu, jamais comme widget installable
- Réussi : Aucune fausse synchronisation (recherche dans le code et dans l'interface)

Premier passage de ces contrôles : 12 sur 18. Les 6 échecs venaient tous du script (valeur de case à cocher erronée, sélecteurs et textes attendus inexacts, filtre de modèles resté actif, mots « data-sync » et « cloud » pris à tort pour une synchronisation). Après correction du script, sans modification de l'application : 18 sur 18.

## 4. Cohérence web / Swift / schéma (`tests/coherence.cjs`, 41 contrôles)

Ce script lit le code web, le code Swift et le schéma JSON, puis vérifie qu'ils décrivent la même chose. Il n'exécute pas le code Swift.

- Types de widgets : web = Swift
- Types de widgets : schéma JSON = Swift
- Types composés (calques) : web = Swift
- Types de calques : web = Swift
- Formes : web = Swift
- Styles de batterie : web = Swift
- Nombre maximal de calques : 12 = 12
- Borne du calque « w » : [4,170] = [4,170]
- Borne du calque « h » : [2,170] = [2,170]
- Borne du calque « opacity » : [0.05,1] = [0.05,1]
- Borne du calque « letterSpacing » : [-2,10] = [-2,10]
- Borne du calque « lineHeight » : [0.8,1.8] = [0.8,1.8]
- Borne du calque « fillOpacity » : [0,1] = [0,1]
- Borne du calque « strokeWidth » : [0,12] = [0,12]
- Borne du calque « radius » : [0,85] = [0,85]
- Borne du calque « lat » : [-90,90] = [-90,90]
- Borne du calque « lon » : [-180,180] = [-180,180]
- Bornes de taille par type de calque : 8,96 | 12,90 | 10,60
- Borne de style « letterSpacing » : [-2,8] = [-2,8]
- Borne de style « lineHeight » : [0.8,1.6] = [0.8,1.6]
- Borne de style « textOpacity » : [0.2,1] = [0.2,1]
- Borne de style « shadowBlur » : [0,16] = [0,16]
- Borne de style « outlineWidth » : [0,4] = [0,4]
- Borne de style « borderWidth » : [0,8] = [0,8]
- Jetons : 8 côté web, 8 côté Swift, mêmes noms
- Jetons : liste du studio = jetons calculés par le moteur web
- Salutations identiques (web et Swift)
- Schéma JSON : définition « layer »
- Schéma JSON : les 43 champs de calque lus par Swift y sont décrits
- Schéma JSON : effets de style décrits
- Swift : effets de style décodés
- Swift : aucune valeur météo ou batterie d'exemple dans l'extension
- Swift : « --° » et « --% » quand la donnée manque
- Web : valeurs d'exemple réservées à l'aperçu (badge EXEMPLE)
- Univers : les 10 univers demandés sont prédéfinis
- Univers : les 8 univers de la version précédente gardent leur position (reprise des anciennes données)
- Univers : polices connues du moteur et de Swift
- Univers : graisses et décors connus
- Univers : catégories de modèles conseillées existantes
- Univers : l'application ne modifie ni positions, ni tailles, ni textes, ni type
- Univers : la reprise n'écrase aucun champ existant ni ne supprime d'univers

## 5. Sondes ponctuelles (Playwright)

Vérifications ciblées faites pendant le développement, en plus des séries ci-dessus. Toutes sans erreur JavaScript.

- **Reprise d'une base 3.2 simulée** : les 15 univers sont présents ; un univers prédéfini renommé par l'utilisateur garde son nom ; un univers supprimé par l'utilisateur n'est pas recréé ; un univers personnel n'est pas modifié ; une seconde exécution de la migration ne modifie plus rien.
- **Univers** : éditeur, réinitialisation au préréglage, duplication, « Créer dans cet univers » ; dans le Widget Studio, positions, tailles et textes inchangés après application ; modèles prévisualisés dans un univers ; univers appliqué à un fond.
- **Créations** : statut, archivage, tris, lien de l'alerte « créations à valider » vers la liste filtrée, persistance après rechargement.
- **Inspiration → création** : l'image est copiée, l'original reste intact ; après suppression de l'inspiration, les créations gardent leur image.
- **Récapitulatif de commande** : fichier conservé (environ 15 Ko), rattaché à la commande, `kept` vrai.

## 6. App iOS

| Contrôle | Fait ? | Résultat |
|---|---|---|
| Compilation Xcode | **Non** | Aucun Mac ni compilateur Swift disponible ; aucun Mac relié à la session. |
| Analyse syntaxique des 11 fichiers Swift (3 001 lignes) | Oui | 0 erreur. **Ce n'est pas une compilation** : types, API et signatures ne sont pas vérifiés. |
| Cohérence avec le studio web | Oui | Voir section 4 (types, calques, bornes, jetons, effets, absence de valeurs météo ou batterie inventées). |
| Simulateur iOS, simulateur CarPlay, appareil réel, véhicule | **Non** | À faire sur Mac : `docs/GUIDE-XCODE.md`. |

## 7. Ce qui n'a pas été testé

- **Safari et Firefox** : seul Chromium est disponible ici.
- **App iOS et CarPlay** : compilation, rendu réel, WeatherKit, lecture de la batterie, comportement dans CarPlay.
- **Lecteurs d'écran** (VoiceOver, NVDA) : non testés. Focus, noms accessibles et contraste sont contrôlés automatiquement.
- **Supabase** : non branché, SQL non exécuté (voir `SUPABASE.md`).

## 8. Re-test sur la copie décompressée du ZIP

Comme demandé, l'archive a été décompressée dans un dossier neuf, hors du dossier de travail, et les tests ont été relancés **sur cette copie**.

**Premier passage** (archive de 115 fichiers, avant l'ajout de `tests/cahier.cjs`) :

| Contrôle | Résultat sur la copie |
|---|---|
| Intégrité de l'archive (`testzip`) et empreintes SHA-256 des 115 fichiers comparées au dossier de travail | 115/115 identiques |
| Aucun fichier de la 3.2 absent de la 3.3 (comparaison des deux archives) | 0 fichier manquant, 27 fichiers ajoutés |
| `node tests/coherence.cjs` | 41/41 |
| Analyse syntaxique Swift | 11 fichiers, 0 erreur |
| `node tests/smoke.cjs` | 65/65, aucune erreur JavaScript |
| `node tests/visual.cjs` (9 largeurs) | 180 captures, aucun constat bloquant, 0 contraste faible, 0 erreur JavaScript, clavier et centrage conformes |

**Second passage** (archive finale, avec `tests/cahier.cjs`) :

| Contrôle | Résultat sur la copie |
|---|---|
| Intégrité de l'archive (`testzip`) et empreintes SHA-256 des 116 fichiers comparées au dossier de travail | 116/116 identiques |
| `node tests/coherence.cjs` | 41/41 |
| Analyse syntaxique Swift | 11 fichiers, 0 erreur |
| `node tests/cahier.cjs` | 18/18, aucune erreur JavaScript |
| `node tests/smoke.cjs` | 65/65, aucune erreur JavaScript |
| `node tests/visual.cjs` (9 largeurs) | 180 captures, aucun constat bloquant, 0 contraste faible, 0 erreur JavaScript, clavier (6 écrans, fenêtre et Échap) et centrage conformes |

L'archive remise ne diffère de cette copie testée que par ce rapport (`docs/RAPPORT-TESTS.md`), complété avec les résultats ci-dessus. Les empreintes de tous les autres fichiers ont été comparées après reconstruction de l'archive.


## 9. Relancer les tests

```bash
node tests/coherence.cjs                        # cohérence, quelques secondes
node tests/smoke.cjs                            # tests fonctionnels, environ 4 min
node tests/cahier.cjs                           # contrôles du cahier des charges, environ 1 min
node tests/visual.cjs                           # audit visuel complet (9 largeurs), environ 25 min ; résultats dans tests/out/visual/
VIEWPORTS=375,1440 node tests/visual.cjs        # largeurs choisies
ROUTES=dashboard,orders node tests/visual.cjs   # écrans choisis
```

Prérequis : Node.js 18 ou plus, Playwright avec Chromium (`npm i -D playwright` puis `npx playwright install chromium`).
