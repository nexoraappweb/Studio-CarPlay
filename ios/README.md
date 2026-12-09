# Studio CarPlay — app iOS et widgets

App iPhone (SwiftUI) et extension WidgetKit qui affichent dans **CarPlay** (iOS 26 ou ultérieur) les widgets conçus dans le studio web.
Le studio exporte un fichier `.studiocarplay`, l'app l'importe, et les widgets le rendent.

> L'app ne modifie pas l'interface de CarPlay. Seuls les widgets y apparaissent, ajoutés par l'utilisateur dans
> Réglages › Général › CarPlay › [véhicule] › Widgets. CarPlay retire l'arrière-plan des widgets et les affiche en couleur.

## Contenu

| Dossier | Rôle |
|---|---|
| `Shared/DesignModels.swift` | Modèles du pack et de la spec `studiocarplay.widget/1`, avec décodage tolérant et les mêmes bornes que le studio web. |
| `Shared/DesignStore.swift` | Bibliothèque dans le conteneur App Group, import du pack et emplacements. Fichiers protégés en `completeUntilFirstUserAuthentication`, car CarPlay s'utilise iPhone verrouillé. |
| `Shared/DesignRenderer.swift` | Rendu SwiftUI, portage de `assets/js/engine/widget-render.js` : espace de 170 pt mis à l'échelle, types classiques, visuel plein cadre avec cadrage et zoom (`FocusedImage`), effets de texte, bordure, mode teinté. |
| `Shared/LayerRenderer.swift` | 3.3 : rendu des widgets à calques (texte, forme, image, météo, batterie, calendrier, horloge), jetons dynamiques, effets d'ombre et de contour. Sans donnée : « --° » et « --% ». |
| `Widget/LiveDataFetcher.swift` | 3.3 : météo réelle par WeatherKit (si la capacité est activée) et niveau de batterie de l'iPhone, lus à chaque timeline. Aucune valeur inventée. |
| `Widget/` | Extension : widgets « Emplacement 1 à 3 », « Fond conservé » (`containerBackgroundRemovable(false)`, expérimental) et « Design au choix » (AppIntent). Timelines à la minute, ou à minuit selon le type. |
| `App/` | Import du pack (fichier, AirDrop, Mail, liens `studiocarplay://`), emplacements, **thèmes** (section dédiée, fiche, « Appliquer le thème »), aperçus indicatifs et guide d'installation. |
| `project.yml` | Projet Xcode généré par XcodeGen : app + extension, App Group, type de fichier `.studiocarplay` exporté. |

## Générer et lancer le projet

1. Prérequis : Mac avec **Xcode 26** ou plus récent et un compte Apple Developer (l'App Group exige une signature).
2. `brew install xcodegen`
3. `cd ios && xcodegen generate && open StudioCarPlay.xcodeproj`
4. Dans les deux cibles (`StudioCarPlay` et `StudioCarPlayWidgets`), onglet *Signing & Capabilities* : choisissez votre équipe.
   Si `com.nexora.studiocarplay` ou `group.com.nexora.studiocarplay` sont déjà pris, changez-les **partout** :
   - `project.yml` ;
   - `DesignStore.appGroupIdentifier` ;
   - Réglages du studio web.
5. Lancez le schéma `StudioCarPlay` sur un iPhone ou un simulateur iOS 26 ou ultérieur.

## Tester dans CarPlay

- **Simulateur iOS** : menu *I/O › External Displays › CarPlay*. Dans l'app Réglages du simulateur, ajoutez le widget via *Général › CarPlay › [véhicule] › Widgets*.
- **iPhone réel** : app *CarPlay Simulator* (paquet *Additional Tools for Xcode*), iPhone branché en USB. Sinon, directement dans un véhicule.
- Vérifiez pour chaque design :
  - la lisibilité en apparence claire **et** sombre ;
  - le rendu sans arrière-plan ;
  - le widget « Fond conservé », que le système peut atténuer.

Le rendu de l'app et celui du studio web suivent la même géométrie. Les métriques de police diffèrent de quelques points entre navigateur et iOS : la validation finale se fait ici.

## Parcours du client

1. Il installe l'app (TestFlight ou App Store).
2. Il ouvre le fichier `.studiocarplay` reçu (AirDrop, Mail, Fichiers) et choisit Studio CarPlay.
3. Il attribue les designs aux emplacements dans l'app. Pour un **thème**, l'app l'applique d'office aux emplacements 1 à 3 s'ils sont libres. Sinon, il touche « Appliquer le thème ».
4. Sur l'iPhone, il va dans Réglages › Général › CarPlay › véhicule › Widgets et ajoute « Studio · Emplacement 1 », puis les suivants.
5. Dans la voiture, il ouvre la page Widgets de CarPlay.

## Distribution : points d'attention

- **Nom de l'app** : « CarPlay » est une marque d'Apple. Un nom d'app qui la contient risque un refus en revue. Prévoyez un nom neutre (`CFBundleDisplayName` dans `project.yml`), avec la mention « compatible CarPlay » dans la description.
- **Paiement** : l'app importe gratuitement tout pack, sans déverrouillage payant. Si un jour l'app vend des designs ou des thèmes, l'achat intégré d'Apple est obligatoire (règle 3.1.1). Ne mentionnez pas de paiement externe dans l'app, sauf dans les cas permis (vitrine américaine, conditions DMA dans l'UE). Les modèles de vente sont détaillés dans `docs/THEMES.md`.
- **Fonctionnalité minimale (règle 4.2)** : l'app doit être utile seule. L'import, les aperçus et les emplacements y contribuent. Envisagez quelques designs intégrés gratuits.
- **Droits sur les visuels** : n'importez pas de personnages ni de marques sous licence sans autorisation (règle 5.2).
- **Alternatives à l'App Store** :
  - TestFlight : 90 jours par build, jusqu'à 10 000 testeurs ;
  - app personnalisée via Apple Business Manager, pour des clients professionnels.

## Ce qui reste à valider sur Mac

### État au 8 décembre 2026 (version 3.3)

| Vérification | Résultat |
|---|---|
| Compilation Xcode | **Non faite** : aucun Mac ni Xcode disponible. |
| Analyse syntaxique des 11 fichiers Swift (tree-sitter-swift) | 0 erreur. Syntaxe seulement : ni types, ni API, ni signature. |
| `project.yml`, `.entitlements`, `PrivacyInfo.xcprivacy` | Lus sans erreur (YAML et plist). |
| Cohérence web / Swift / schéma JSON | `node tests/coherence.cjs` : 41 contrôles réussis (types, calques, bornes, jetons, univers). |
| Tests dans CarPlay, météo WeatherKit, batterie sur appareil | **Non faits.** |

Nouveautés 3.3 jamais compilées :

- 7 types à calques : Météo, Batterie, Bienvenue, Événement, Saisonnier, Logo, Composition ;
- calques et effets ;
- `LiveDataFetcher` ;
- timeline asynchrone.

Marche à suivre complète : `docs/GUIDE-XCODE.md`. Analyse des capacités et entitlements : `docs/COMPATIBILITE-APPLE.md`.

### Rappel : état de la version 3.2

| Vérification | Résultat |
|---|---|
| Compilation Xcode | **Non faite.** Aucun Mac ni compilateur Swift n'était disponible. |
| Analyse syntaxique des 9 fichiers Swift (analyseur tree-sitter-swift) | 0 erreur. Contrôle de syntaxe seulement : ni types, ni API, ni signature. L'analyseur détecte bien une erreur placée volontairement dans un fichier de test. |
| `project.yml` (YAML) | Lu sans erreur. Deux cibles : `StudioCarPlay` et `StudioCarPlayWidgets`. |
| Fichiers `.entitlements` (plist) | Lus sans erreur. |
| Cohérence web / Swift des réglages de positionnement | Mêmes noms de champs, mêmes valeurs par défaut, mêmes bornes (voir ci-dessous). Contrôlé en relisant le code, et par la mesure du rendu web (`tests/visual.cjs`). |

Ce code cible les API publiques d'iOS 18 et d'iOS 26 :

- `AppIntentConfiguration` ;
- `containerBackground(for:)` ;
- `contentMarginsDisabled()` ;
- `containerBackgroundRemovable(_:)` ;
- `widgetAccentedRenderingMode(_:)`.

Ajouts jamais compilés :

- thèmes : `ThemeGroup`, `ThemeRoute`, `NavigationPath`, `applyTheme`, `deleteTheme`, `FocusedImage` ;
- version 3.2 : positionnement du contenu (`inset`, `offsetX`, `offsetY`, `spacing`).

### Positionnement du contenu (version 3.2)

| Champ du pack (`style`) | Rôle | Bornes | Défaut | Swift (`DesignRenderer.swift`) |
|---|---|---|---|---|
| `inset` | Marges intérieures, en points | 8 à 28 | 16 | `margin` (ignoré si `contentMarginsDisabled`) |
| `offsetX`, `offsetY` | Décalage du bloc de contenu, en points | −24 à 24 | 0 | `.offset(nudge)` sur les blocs texte, calendrier et horloge |
| `spacing` | Espace entre les lignes de texte | 0 à 12 | 0 | `VStack(spacing:)` du bloc de texte |

Un pack créé avant la version 3.2 ne contient pas ces champs : l'app applique alors les valeurs par défaut, et le rendu est identique à celui d'avant.

### Liste de contrôle dans Xcode

1. `cd ios && xcodegen generate`, puis ouvrir le projet et compiler les deux cibles. Corriger les erreurs et les avertissements éventuels.
2. Importer un pack exporté par le studio, dont un widget avec décalage et marges modifiés. Comparer avec l'aperçu web, à 1 ou 2 points près (métriques de police).
3. Dans le simulateur CarPlay (*I/O › External Displays › CarPlay*), contrôler en apparence claire et sombre :
   - les 7 types de contenu ;
   - un widget « Fond conservé » ;
   - un thème appliqué aux emplacements 1 à 3.
4. Vérifier le mode teinté de l'écran d'accueil, puis le changement de date à minuit (calendrier, compte à rebours).
5. Tester l'import par AirDrop, Mail et Fichiers, puis un pack au format invalide : l'app doit afficher un message clair.
