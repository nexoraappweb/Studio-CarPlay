# Guide de compilation Xcode — app iOS Studio CarPlay 3.3

> **L'app n'a jamais été compilée.** Le code Swift (11 fichiers, environ 3 000 lignes) a seulement été soumis à un analyseur syntaxique, tree-sitter-swift, qui n'a trouvé aucune erreur. Les types, les API et la signature n'ont pas été vérifiés : aucun Mac ni Xcode n'était disponible.
>
> Attendez-vous à corriger quelques erreurs à la première compilation. Notez-les : elles serviront à mettre à jour le projet.

## 1. Prérequis

| Élément | Version ou remarque |
|---|---|
| Mac | macOS compatible avec Xcode 26 |
| Xcode | **26 ou plus récent** (SDK iOS 26, nécessaire pour les widgets dans CarPlay) |
| XcodeGen | `brew install xcodegen` (génère le `.xcodeproj` à partir de `ios/project.yml`) |
| Compte Apple | Compte gratuit : simulateur uniquement. **Programme Apple Developer payant** : appareil réel, App Group signé, WeatherKit, TestFlight |
| Simulateur | iPhone sous iOS 26 ou plus récent. Pour CarPlay : *I/O › External Displays › CarPlay* |
| Appareil réel (facultatif) | iPhone sous iOS 26 et suivants. Pour CarPlay : app *CarPlay Simulator* (paquet *Additional Tools for Xcode*) ou un véhicule |

## 2. Générer le projet

```bash
cd studio-carplay/ios
xcodegen generate
open StudioCarPlay.xcodeproj
```

Le projet contient deux cibles :

- **StudioCarPlay** : l'app, avec les dossiers `App/` et `Shared/` ;
- **StudioCarPlayWidgets** : l'extension WidgetKit, avec les dossiers `Widget/` et `Shared/`.

Le dossier `Shared/` est compilé dans les deux cibles.

> Ne modifiez pas les réglages dans l'interface de Xcode : `xcodegen generate` les écrase. Modifiez `ios/project.yml`, puis régénérez.

## 3. Identifiants et signature

1. Dans `project.yml`, renseignez `DEVELOPMENT_TEAM` (identifiant d'équipe à 10 caractères). Vous pouvez aussi choisir l'équipe dans *Signing & Capabilities* pour chaque cible, mais ce choix ne survit pas à une régénération.
2. Les identifiants par défaut sont les suivants :
   - app : `com.nexora.studiocarplay` ;
   - extension : `com.nexora.studiocarplay.widgets` ;
   - App Group : `group.com.nexora.studiocarplay`.
3. S'ils sont déjà pris, ou si vous utilisez votre propre préfixe, remplacez l'App Group **aux trois endroits** :
   - `ios/project.yml`, dans les deux sections `entitlements` ;
   - `ios/Shared/DesignStore.swift`, constante `appGroupIdentifier` ;
   - Studio web › Réglages › App iOS de livraison › App Group.

   L'identifiant de l'extension doit commencer par celui de l'app.
4. Avec la signature automatique, Xcode enregistre les identifiants et l'App Group dans votre compte.

## 4. Compiler

### Dans Xcode

- Schéma `StudioCarPlay`, destination « iPhone (iOS 26) » du simulateur, puis **Product › Build** (⌘B).
- Corrigez les erreurs cible par cible. Commencez par `Shared/`, partagé par les deux cibles.

### En ligne de commande

```bash
xcrun simctl list devices available | grep -i iphone      # choisir un simulateur iOS 26+
xcodebuild -project StudioCarPlay.xcodeproj -scheme StudioCarPlay \
  -destination 'platform=iOS Simulator,name=<nom du simulateur>' build
```

### Erreurs probables à la première compilation

Ces zones n'ont jamais été compilées :

| Zone | Fichier | Ce qu'il faut vérifier |
|---|---|---|
| Décodage tolérant des calques (`LossyLayer`, `init(from:)` dans des extensions) | `Shared/DesignModels.swift` | Conformité `Codable` complète : `CodingKeys` présents dans la déclaration principale |
| Conversions `CGFloat` / `Double` | `Shared/LayerRenderer.swift`, `Shared/DesignRenderer.swift` | Conversions explicites dans `position`, `frame` et `offset` |
| Concurrence (Swift 6) | `Widget/LiveDataFetcher.swift`, `Widget/DesignTimeline.swift` | `@MainActor` sur `batteryLevel()`, types `Sendable` (`LiveData`, `WeatherReading`), `withTimeout` |
| Timeline asynchrone | `Widget/StudioWidgets.swift`, `Widget/DesignIntent.swift` | `getTimeline` qui appelle une fonction `async` dans un `Task {}` ; `AppIntentTimelineProvider` |
| WeatherKit | `Widget/LiveDataFetcher.swift` | Le bloc `#if canImport(WeatherKit)`, l'unité `.celsius` et le nom du symbole (`symbolName`) |

Le projet est réglé sur `SWIFT_VERSION: "5.0"`. Si le passage à Swift 6 produit trop d'avertissements de concurrence, gardez la version 5 pour la première compilation.

## 5. Activer la météo réelle (WeatherKit)

Sans cette étape, le projet compile et le calque Météo affiche « --° » : aucune valeur n'est inventée.

1. Sur developer.apple.com, ouvrez *Certificates, Identifiers & Profiles › Identifiers*, puis l'identifiant de l'**extension** (`com.nexora.studiocarplay.widgets`).
2. Cochez **WeatherKit** dans l'onglet *Capabilities*, puis dans l'onglet *App Services*. Enregistrez.
3. Dans `ios/project.yml`, section `StudioCarPlayWidgets › entitlements › properties`, décommentez :
   ```yaml
   com.apple.developer.weatherkit: true
   ```
4. Régénérez le projet (`xcodegen generate`), puis recompilez.
5. L'activation côté Apple peut prendre un moment à se propager. Tant qu'elle n'est pas effective, les requêtes échouent et le widget affiche « Météo indisponible ».
6. L'attribution Apple Weather (marque et lien légal) est affichée dans l'app, dans le guide d'installation, section « Météo et batterie ». Faites-la valider lors de la revue App Store (voir `docs/COMPATIBILITE-APPLE.md`, § 4).

## 6. Lancer et tester

1. Lancez l'app une première fois : les widgets n'apparaissent qu'après l'installation de l'app.
2. Importez un pack `.studiocarplay` exporté par le studio web :
   - glissez-le sur le simulateur, puis ouvrez-le avec Studio CarPlay ;
   - ou passez par l'app Fichiers.
3. Attribuez les designs aux emplacements 1 à 3, ou appliquez un thème.
4. Écran d'accueil : ajoutez le widget « Studio · Emplacement 1 ».
5. CarPlay :
   - ouvrez le simulateur et activez *I/O › External Displays › CarPlay* ;
   - dans Réglages › Général › CarPlay › [véhicule] › Widgets, ajoutez les widgets ;
   - sur l'écran CarPlay, balayez vers la droite depuis le Dashboard.

### Liste de contrôle

À remplir, puis à joindre au rapport :

| Contrôle | Attendu | Résultat |
|---|---|---|
| Compilation des deux cibles | 0 erreur | |
| Import d'un pack (Fichiers, AirDrop, Mail) | Designs listés ; pack invalide refusé avec un message clair | |
| 14 types de widgets, apparence claire et sombre | Rendu proche de l'aperçu web, à 1 ou 2 points près | |
| Widget dans CarPlay | Arrière-plan retiré, contenu lisible, bordure visible | |
| Widget « Fond conservé » | Comportement observé (éligibilité CarPlay non documentée) | |
| Heure et horloge | Changement à chaque minute | |
| Date, calendrier, compte à rebours | Changement à minuit | |
| Météo sans WeatherKit | « --° » et « Météo indisponible » | |
| Météo avec WeatherKit | Température réelle du lieu choisi | |
| Batterie sur iPhone réel | Niveau de l'iPhone par pas de 5 %, ou « --% » | |
| Mode teinté de l'écran d'accueil | Widget lisible | |
| Toucher le widget dans CarPlay | Sans effet (widget atténué par le système) | |

## 7. Distribution

- **TestFlight** : *Product › Archive*, puis *Distribute App › TestFlight*. La cible `StudioCarPlay` embarque l'extension.
- **Nom de l'app** : « CarPlay » est une marque d'Apple. Un nom neutre limite le risque de refus en revue (`CFBundleDisplayName` dans `project.yml`).
- **Ventes** : si l'app vend un jour des designs, l'achat intégré d'Apple s'impose (voir `ios/README.md` et `docs/THEMES.md`).

## 8. Après la première compilation

Indiquez dans le rapport :

- les erreurs corrigées ;
- les écarts de rendu observés ;
- le résultat de chaque ligne de la liste de contrôle.

Tant que cette liste n'est pas remplie, le studio ne doit pas présenter la compatibilité CarPlay comme validée.
