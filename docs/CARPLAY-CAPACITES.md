# Capacités réelles d'Apple CarPlay — référentiel Studio CarPlay

Ce document a été vérifié le 8 décembre 2026. iOS 27 est la version publique en cours. Les widgets CarPlay existent depuis iOS 26.
Il sert de règle pour tout ce que le studio vend, montre et livre. La page **Capacités Apple** de l'application en reprend le contenu.

## A. Installable et utilisable dans CarPlay

### Widgets WidgetKit, taille `systemSmall`

- **Disponibilité.** CarPlay affiche des widgets depuis iOS 26 : « *In iOS 26, CarPlay features widgets* ». L'app n'a pas besoin d'être une app CarPlay : « *CarPlay supports Live Activities and widgets from any app* ».
- **Taille.** Seule la famille `systemSmall` est utilisée : « *All you need to do is support the systemSmall widget family* ».
- **Rendu.** Les widgets apparaissent « *in one or more stacks to the left of the CarPlay Home Screen, in full color and with the background removed* » et sont « *scaled up to best fit the grid on the Widgets screen* ».
  - Ce qui est dessiné dans `containerBackground(for: .widget)` **n'apparaît pas dans CarPlay**.
  - Seul le contenu au premier plan (textes, formes, images placées au premier plan) est visible.
- **Fond non amovible.** `containerBackgroundRemovable(false)` force l'affichage du fond, mais « *the widget becomes ineligible in various contexts that require a removable background* ». Ce fond peut aussi apparaître atténué ou désaturé. L'éligibilité à CarPlay dans ce cas n'est pas documentée : il faut tester dans le simulateur CarPlay avant de la vendre.
- **Interaction.**
  - Un toucher ouvre l'app uniquement si elle a une intégration CarPlay. Sinon, « *the system dims it to indicate that a tap doesn't have an effect* ».
  - Les boutons et interrupteurs ne fonctionnent que sur un écran tactile.
  - Nos widgets sont donc conçus **sans interaction**.
- **Données protégées.** Apple déconseille aux widgets de dépendre des classes de protection A ou B, car « *most people use CarPlay while iPhone is locked* ». L'app iOS écrit donc ses fichiers en `completeUntilFirstUserAuthentication`.
- **Détection.** Aucune API ne permet à un widget de savoir qu'il est affiché dans CarPlay. La réponse officielle d'un ingénieur Apple est de « *file an enhancement request* ».
- **Exclusion.** `.disfavoredLocations([.carPlay], for: [.systemSmall])` signale qu'un widget n'est pas adapté à CarPlay, sans l'en exclure.
- **Ajout par le client.** Sur l'iPhone : *Réglages > Général > CarPlay > [véhicule] > Widgets*. Dans la voiture : balayer vers la droite depuis le Dashboard. Le nombre de piles dépend de l'écran du véhicule.
- **Recommandations Apple.** Information lisible d'un coup d'œil, typographie grande, polices et couleurs système, pas de texte dense, peu d'images riches.
- **Tests.** Aperçus Xcode et **CarPlay Simulator**, disponible dans « Additional Tools for Xcode ».

### Live Activities

CarPlay les affiche en lecture seule depuis iOS 26, en taille « small ». Elles servent à suivre un événement en temps réel, pas à personnaliser l'interface. Elles sont **hors périmètre** du studio.

## B. Réglable par le client dans CarPlay (aucune API, guide fourni)

| Réglage | Où | Ce que le studio peut faire |
|---|---|---|
| Fond d'écran | Écran CarPlay > Réglages > Fond d'écran | Recommander un fond **parmi ceux d'Apple**. Aucune image personnalisée n'est possible. |
| Apparence | Écran CarPlay > Réglages > Apparence | Recommander Automatique ou Toujours sombre. |
| Ordre et masquage des apps | iPhone > Réglages > Général > CarPlay > [véhicule] > Personnaliser | Proposer un ordre. |
| Widgets et piles | iPhone > Réglages > Général > CarPlay > [véhicule] > Widgets | Livrer un plan de piles. |
| Suggestions du Dashboard, Concentration Conduite | Réglages | Recommander. |

## C. Installable sur l'iPhone (hors CarPlay)

- **Fond d'écran iPhone.** Le client l'installe depuis Photos > Partager > Utiliser en fond d'écran.
- **Widget sur l'écran d'accueil iPhone.** Il garde son arrière-plan en mode couleur. En mode teinté ou transparent, le système désature et recolore le widget (`accented`).

## D. Uniquement dans l'application Studio CarPlay (aperçus non installables)

- Les aperçus multi-contextes. Le rendu CarPlay est une reconstitution du rendu documenté par Apple : fond retiré, plein couleur.
- Les mises en situation sur une capture d'écran réelle importée.
- Les mode présentation, comparaisons de versions et PNG d'aperçu (filigrane « Aperçu de présentation »).

## E. Impossible avec les API publiques

1. Fond d'écran CarPlay personnalisé (aucun réglage « Photos », aucune API).
2. Icônes d'apps, thème ou couleurs globales de CarPlay.
3. Modification de l'interface native : barre latérale, Dashboard, Maps, Lecture en cours.
4. Widgets placés librement, redimensionnés ou dans une autre taille que `systemSmall` dans CarPlay.
5. App CarPlay de personnalisation. Les catégories autorisées sont : Audio, Communication, Driving task, EV charging, Fueling, Navigation, Parking, Public safety, Quick food ordering, Video (iOS 27, véhicules compatibles), Voice-based conversation.
6. Thèmes CarPlay Ultra, définis par le constructeur.
7. Données du véhicule (batterie, vitesse, compteurs) dans un widget iPhone.

## Sources officielles

- [Adding StandBy and CarPlay support to your widget](https://developer.apple.com/documentation/widgetkit/adding-standby-and-carplay-support-to-your-widget)
- [Preparing widgets for additional platforms, contexts, and appearances](https://developer.apple.com/documentation/widgetkit/preparing-widgets-for-additional-contexts-and-appearances)
- [Displaying the right widget background](https://developer.apple.com/documentation/widgetkit/displaying-the-right-widget-background)
- [containerBackgroundRemovable(_:)](https://developer.apple.com/documentation/swiftui/widgetconfiguration/containerbackgroundremovable(_:))
- [WidgetLocation (.carPlay)](https://developer.apple.com/documentation/widgetkit/widgetlocation)
- [HIG — Widgets (StandBy and CarPlay)](https://developer.apple.com/design/human-interface-guidelines/widgets)
- [WWDC25 — Turbocharge your app for CarPlay](https://developer.apple.com/videos/play/wwdc2025/216/)
- [WWDC26 — Rev up your CarPlay app](https://developer.apple.com/videos/play/wwdc2026/212/)
- [CarPlay framework (catégories)](https://developer.apple.com/documentation/carplay)
- [Forum : détecter CarPlay dans un widget](https://developer.apple.com/forums/thread/798683)
- [Assistance Apple : Personnaliser les widgets dans CarPlay](https://support.apple.com/guide/iphone/customize-widgets-iphb4d6a0bbb/ios)
- [Assistance Apple : Modifier les réglages de CarPlay](https://support.apple.com/guide/iphone/change-settings-in-carplay-iph6ade13329/ios)
- [Assistance Apple : Utiliser CarPlay avec votre iPhone](https://support.apple.com/108415)
