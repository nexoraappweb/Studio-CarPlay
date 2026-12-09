/* Studio CarPlay — référentiel des capacités réelles d'Apple CarPlay.
   Vérifié le 8 décembre 2026 sur la documentation officielle (voir docs/CARPLAY-CAPACITES.md). */
(function (SC) {
  "use strict";
  const SRC = {
    standby: ["Adding StandBy and CarPlay support to your widget", "https://developer.apple.com/documentation/widgetkit/adding-standby-and-carplay-support-to-your-widget"],
    contexts: ["Preparing widgets for additional contexts", "https://developer.apple.com/documentation/widgetkit/preparing-widgets-for-additional-contexts-and-appearances"],
    background: ["Displaying the right widget background", "https://developer.apple.com/documentation/widgetkit/displaying-the-right-widget-background"],
    removable: ["containerBackgroundRemovable(_:)", "https://developer.apple.com/documentation/swiftui/widgetconfiguration/containerbackgroundremovable(_:)"],
    hig: ["HIG — Widgets", "https://developer.apple.com/design/human-interface-guidelines/widgets"],
    wwdc25: ["WWDC25 — Turbocharge your app for CarPlay", "https://developer.apple.com/videos/play/wwdc2025/216/"],
    wwdc26: ["WWDC26 — Rev up your CarPlay app", "https://developer.apple.com/videos/play/wwdc2026/212/"],
    carplay: ["CarPlay framework", "https://developer.apple.com/documentation/carplay"],
    forum: ["Forum Apple : détection CarPlay", "https://developer.apple.com/forums/thread/798683"],
    supWidgets: ["Assistance : widgets dans CarPlay", "https://support.apple.com/guide/iphone/customize-widgets-iphb4d6a0bbb/ios"],
    supSettings: ["Assistance : réglages de CarPlay", "https://support.apple.com/guide/iphone/change-settings-in-carplay-iph6ade13329/ios"],
    supUse: ["Assistance : utiliser CarPlay", "https://support.apple.com/108415"],
    location: ["WidgetLocation", "https://developer.apple.com/documentation/widgetkit/widgetlocation"],
  };

  SC.capabilities = {
    verifiedAt: "2026-12-08",
    iosCurrent: "iOS 27",
    SRC,
    groups: [
      {
        id: "carplay", install: "carplay", title: "Installable et utilisable dans CarPlay",
        intro: "Un seul type de création est réellement installable dans CarPlay : un widget WidgetKit livré par une app iPhone.",
        items: [
          { title: "Widgets WidgetKit, taille systemSmall", detail: "Depuis iOS 26, CarPlay affiche les widgets de n’importe quelle app iPhone, sans entitlement CarPlay. Livrés par l’app Studio CarPlay et son extension WidgetKit.", src: ["standby", "wwdc25"] },
          { title: "Rendu en couleur, sans arrière-plan", detail: "Dans CarPlay, le widget est agrandi, affiché en couleur, et son containerBackground est retiré. Seul le contenu au premier plan reste visible.", src: ["standby", "hig"] },
          { title: "Ajout par le client", detail: "iPhone › Réglages › Général › CarPlay › [véhicule] › Widgets. Dans la voiture, balayer vers la droite depuis le Dashboard. Le nombre de piles dépend de l’écran.", src: ["supWidgets", "wwdc25"] },
          { title: "Pas d’interaction pour nos widgets", detail: "Toucher un widget n’ouvre une app que si elle a une intégration CarPlay. Sinon le système l’atténue. Les boutons ne fonctionnent que sur écran tactile. Nos widgets sont donc purement informatifs.", src: ["standby"] },
          { title: "Visuel plein cadre dans le widget", detail: "Une image dessinée comme contenu du widget (et non comme arrière-plan) reste affichée dans CarPlay. C’est ce qui permet les widgets illustrés : horloge ou calendrier sur une illustration, logo, photo. Apple recommande de rester lisible d’un coup d’œil.", src: ["background", "hig"] },
          { title: "Heure, horloge à aiguilles, date, calendrier, compte à rebours", detail: "Contenus calculés sur l’iPhone et rafraîchis par la timeline WidgetKit : chaque minute pour l’heure, chaque jour pour la date. Pas de trotteuse ni d’animation.", src: ["hig"] },
          { title: "Météo et batterie de l’iPhone (prochaine version)", detail: "Possibles techniquement : météo via WeatherKit avec la localisation, niveau de batterie de l’iPhone. Rafraîchissement limité par le système (quelques fois par heure), donc jamais « en direct ». Non inclus dans cette version.", src: ["hig"] },
          { title: "Fonctionne iPhone verrouillé", detail: "La plupart des conducteurs utilisent CarPlay iPhone verrouillé. Les fichiers partagés de l’app sont écrits en protection « jusqu’au premier déverrouillage ».", src: ["wwdc25"] },
        ],
      },
      {
        id: "guide", install: "guide", title: "Réglé par le client dans CarPlay (aucune API)",
        intro: "Ces réglages existent, mais seul le client peut les modifier. Nous livrons un plan et un guide pas à pas.",
        items: [
          { title: "Fond d’écran CarPlay parmi ceux d’Apple", detail: "Sur l’écran CarPlay : Réglages › Fond d’écran. Uniquement les fonds fournis par Apple, sans import de photo.", src: ["supSettings"] },
          { title: "Apparence claire ou sombre", detail: "Sur l’écran CarPlay : Réglages › Apparence.", src: ["supSettings"] },
          { title: "Ordre et masquage des apps", detail: "iPhone › Réglages › Général › CarPlay › [véhicule] › Personnaliser.", src: ["supUse"] },
          { title: "Composition des piles de widgets", detail: "iPhone › Réglages › Général › CarPlay › [véhicule] › Widgets : ajouter, ordonner, retirer.", src: ["supWidgets"] },
        ],
      },
      {
        id: "iphone", install: "iphone", title: "Installable sur l’iPhone (hors CarPlay)",
        intro: "Des livrables réels et utiles, qui ne doivent jamais être présentés comme des modifications de CarPlay.",
        items: [
          { title: "Fonds d’écran iPhone", detail: "Écran verrouillé et écran d’accueil, depuis Photos › Partager › Utiliser en fond d’écran.", src: [] },
          { title: "Widgets sur l’écran d’accueil", detail: "Les mêmes widgets, avec leur arrière-plan. En mode teinté ou transparent, le système les recolore (rendu accentué).", src: ["contexts"] },
        ],
      },
      {
        id: "oem", install: "oem", title: "Hors CarPlay : écran de l’autoradio, par clé USB",
        intro: "Certains écrans acceptent une image en dehors de CarPlay. C’est un autre produit, livré sur clé USB, sans garantie de compatibilité.",
        items: [
          { title: "Autoradio Android du marché secondaire", detail: "La plupart acceptent un fond d’écran (et parfois un logo de démarrage) importé depuis une clé USB, via leurs propres réglages. Le fond n’apparaît que dans le menu de l’autoradio, jamais dans CarPlay.", src: [] },
          { title: "Système d’origine du constructeur", detail: "Rares sont ceux qui acceptent une image personnelle ; la procédure dépend de la marque, du modèle et de la version logicielle. À vérifier avant toute vente.", src: [] },
          { title: "Boîtiers et adaptateurs CarPlay", detail: "Leur interface propre se règle selon le fabricant. CarPlay lui-même reste identique.", src: [] },
          { title: "Format livré", detail: "PNG ou JPG à la résolution exacte de l’écran (ex. 1024 × 600, 1280 × 720, 1920 × 720), dans un dossier à la racine d’une clé formatée en FAT32, avec un mode d’emploi.", src: [] },
        ],
      },
      {
        id: "preview", install: "preview", title: "Aperçus dans Studio CarPlay uniquement",
        intro: "Outils de présentation et de validation. Tout export porte la mention « Aperçu de présentation ».",
        items: [
          { title: "Aperçus multi-contextes", detail: "iPhone en couleur, iPhone teinté (approximation), CarPlay sans arrière-plan. Le rendu exact est garanti par l’app iOS et le simulateur CarPlay.", src: [] },
          { title: "Mise en situation sur capture réelle", detail: "Montage sur une photo ou une capture authentique du véhicule du client, clairement identifié comme simulation.", src: [] },
          { title: "Comparaison de versions et mode présentation", detail: "Pour la validation client. Non installable.", src: [] },
        ],
      },
      {
        id: "impossible", install: "impossible", title: "Impossible avec les API publiques",
        intro: "Nous ne le vendons pas, nous ne le simulons pas, et nous l’expliquons au client.",
        items: [
          { title: "Fond d’écran CarPlay personnalisé", detail: "Aucun réglage ni API ne permet d’utiliser une photo ou une image comme fond CarPlay, que ce soit sous iOS 26 ou iOS 27.", src: ["supSettings"] },
          { title: "Icônes, thème ou couleurs globales de CarPlay", detail: "L’interface native n’est pas personnalisable par une app tierce.", src: ["carplay"] },
          { title: "Modifier le Dashboard, Plans ou Lecture en cours", detail: "Ce sont des écrans système. Les apps CarPlay utilisent des modèles imposés par Apple.", src: ["carplay"] },
          { title: "App CarPlay « de personnalisation »", detail: "Catégories autorisées : audio, communication, tâches de conduite, recharge, carburant, navigation, stationnement, sécurité publique, commande de repas, vidéo (iOS 27), conversation vocale.", src: ["carplay", "wwdc26"] },
          { title: "Widgets libres ou d’une autre taille", detail: "CarPlay n’utilise que la taille systemSmall, placée par le système dans sa grille.", src: ["contexts"] },
          { title: "Données du véhicule dans un widget", detail: "Vitesse, batterie du véhicule, autonomie, compteurs : non accessibles à un widget iPhone.", src: [] },
          { title: "Vitesse en direct ou guidage GPS dans un widget", detail: "Un widget n’est ni animé ni rafraîchi en continu. Le guidage (distance, prochaine manœuvre) est réservé aux apps de navigation CarPlay et à leurs activités en direct. Un compteur de vitesse ou un écran « 200 m » dans un widget serait faux.", src: ["contexts", "carplay"] },
          { title: "Personnaliser CarPlay avec une clé USB", detail: "CarPlay est entièrement dessiné par l’iPhone ; le port USB du véhicule ne sert qu’à la connexion. Une clé USB ne modifie ni le fond, ni les icônes, ni les widgets de CarPlay.", src: ["supUse"] },
          { title: "Visuels sous licence sans autorisation", detail: "Personnages, films, logos de marques : sans accord de l’ayant droit, ni vente ni publication dans l’App Store (règle 5.2 de l’App Review). Indépendant des API, mais bloquant.", src: [] },
          { title: "Thèmes CarPlay Ultra", detail: "Définis par le constructeur du véhicule.", src: [] },
          { title: "Savoir qu’un widget est affiché dans CarPlay", detail: "Aucune API. Apple invite à déposer une demande d’amélioration.", src: ["forum"] },
        ],
      },
    ],
    journey: [
      ["orders", "Commande", "Le besoin est qualifié : iPhone sous iOS 26 ou plus, véhicule compatible CarPlay, écran tactile ou non."],
      ["widget", "Création", "Le widget est conçu dans Widget Studio, uniquement avec des réglages que SwiftUI rend réellement."],
      ["archive", "Pack", "Export d’un fichier .studiocarplay : designs et images, au format partagé avec l’app iOS."],
      ["phone", "App iPhone", "Le client ouvre le pack avec l’app Studio CarPlay, distribuée par TestFlight ou l’App Store."],
      ["settings", "Réglages", "Il ajoute le widget dans Réglages › Général › CarPlay › [véhicule] › Widgets."],
      ["display", "Véhicule", "Le widget s’affiche dans CarPlay, en couleur et sans arrière-plan."],
    ],
  };
})(window.SC);
