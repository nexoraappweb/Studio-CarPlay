/* Studio CarPlay — bibliothèque de modèles.
   Chaque modèle décrit une surface réelle, ce qui s'y personnalise, ses compatibilités et ses limites.
   Les vignettes des modèles de widgets sont de vrais rendus du design (moteur widget-render), pas des captures inventées.
   Les captures de référence authentiques sont importées par le studio (photos ou captures du véhicule client). */
(function (SC) {
  "use strict";
  const C = () => SC.capabilities.SRC;
  const WIDGET_LIMITS = [
    "L’arrière-plan est retiré dans CarPlay : le design doit rester lisible sur un fond clair comme sombre.",
    "Taille unique systemSmall, placée et agrandie par CarPlay dans sa grille.",
    "Aucune interaction : toucher le widget n’ouvre rien dans CarPlay.",
    "Pas d’animation ni de secondes. Mise à jour par la timeline WidgetKit (chaque minute pour l’heure).",
  ];
  const WIDGET_COMPAT = ["iPhone sous iOS 26 ou plus récent (iOS 27 recommandé)", "Tout véhicule compatible CarPlay, filaire ou sans fil", "App Studio CarPlay installée sur l’iPhone du client"];

  SC.templates = [
    {
      id: "tpl-time", kind: "widget", category: "clock", install: "carplay", icon: "clock", title: "Widget Heure",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone · StandBy",
      summary: "L’heure en grand, avec un libellé et la date. Le widget le plus lisible en conduite.",
      spec: { content: { kind: "time", eyebrow: "", showDate: true }, style: { font: "rounded", weight: "bold", primarySize: 50, accentColor: "#FF9F0A", hAlign: "leading", vAlign: "bottom", decoration: "bar" }, background: { type: "gradient", color1: "#1C1C1E", color2: "#3A2A12", angle: 135 } },
      customizable: ["Police système (SF Pro, Rounded, New York, Mono) et graisse", "Taille du texte principal et secondaire", "Couleurs du texte et de l’accent", "Libellé, date affichée ou non, format 12 h / 24 h", "Alignements et décor d’accent", "Arrière-plan iPhone : couleur, dégradé ou image"],
      compat: WIDGET_COMPAT, limits: WIDGET_LIMITS,
      possibilities: ["Un widget par membre de la famille, au prénom", "Assortir le widget au fond d’écran iPhone livré"],
      refs: ["standby", "hig"],
    },
    {
      id: "tpl-date", kind: "widget", category: "calendar", install: "carplay", icon: "calendar", title: "Widget Date",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "Jour de la semaine, quantième et mois, en composition typographique.",
      spec: { content: { kind: "date" }, style: { font: "serif", weight: "semibold", primarySize: 66, accentColor: "#FF453A", hAlign: "center", vAlign: "center", decoration: "none" }, background: { type: "solid", color1: "#161618" } },
      customizable: ["Police, graisse et tailles", "Couleur du jour (accent) et du texte", "Alignements, décor", "Arrière-plan iPhone"],
      compat: WIDGET_COMPAT, limits: WIDGET_LIMITS,
      possibilities: ["Édition saisonnière (couleurs d’hiver, d’été)"],
      refs: ["standby", "hig"],
    },
    {
      id: "tpl-countdown", kind: "widget", category: "countdown", install: "carplay", icon: "timer", title: "Widget Compte à rebours",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "Jours restants avant un événement : road trip, circuit, vacances, livraison du véhicule.",
      spec: { content: { kind: "countdown", eyebrow: "Road trip", countdownTarget: "", countdownUnit: "jours" }, style: { font: "default", weight: "heavy", primarySize: 60, accentColor: "#30D158", hAlign: "leading", vAlign: "center", decoration: "dot" }, background: { type: "gradient", color1: "#0E1A12", color2: "#13301F", angle: 150 } },
      customizable: ["Date cible et libellé", "Unité affichée", "Police, couleurs, alignements, décor", "Arrière-plan iPhone"],
      compat: WIDGET_COMPAT, limits: [...WIDGET_LIMITS.slice(0, 3), "Recalculé une fois par jour : pas de minutes ni de secondes."],
      possibilities: ["Cadeau : compte à rebours vers un événement du client"],
      refs: ["standby"],
    },
    {
      id: "tpl-text", kind: "widget", category: "message", install: "carplay", icon: "message", title: "Widget Message",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "Un message court, une devise ou un prénom. Texte statique choisi à la commande.",
      spec: { content: { kind: "text", eyebrow: "Bonjour", primary: "Bonne route", secondary: "" }, style: { font: "default", weight: "semibold", primarySize: 32, accentColor: "#64D2FF", hAlign: "leading", vAlign: "bottom", decoration: "frame" }, background: { type: "gradient", color1: "#101418", color2: "#1B2B38", angle: 120 } },
      customizable: ["Texte principal (court), surtitre, sous-titre", "Police, couleurs, alignements, décor", "Arrière-plan iPhone"],
      compat: WIDGET_COMPAT, limits: [...WIDGET_LIMITS.slice(0, 3), "Apple recommande des informations brèves : 2 à 3 mots en texte principal."],
      possibilities: ["Message de marque pour une flotte d’entreprise", "Prénom ou devise du client"],
      refs: ["hig"],
    },
    {
      id: "tpl-image", kind: "widget", category: "visual", install: "carplay", icon: "image", title: "Widget Visuel",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "Une image placée au premier plan, donc conservée dans CarPlay : logo, emblème, illustration.",
      spec: { content: { kind: "image" }, style: { font: "default", weight: "semibold", accentColor: "#FFFFFF", hAlign: "center", vAlign: "bottom", decoration: "none" }, background: { type: "solid", color1: "#111113" }, options: { contentMarginsDisabled: true } },
      customizable: ["Image importée (JPG, PNG, WEBP), remplissage ou ajustement", "Opacité, légende courte", "Marges système activées ou non"],
      compat: WIDGET_COMPAT, limits: ["Apple déconseille les images riches dans CarPlay : privilégier un logo ou un visuel simple.", "Image réduite à 1024 px maximum dans le pack (limites mémoire des widgets).", ...WIDGET_LIMITS.slice(1, 3)],
      possibilities: ["Logo d’un club, d’une marque ou d’un événement"],
      refs: ["hig", "background"],
    },
    {
      id: "tpl-calendar", kind: "widget", category: "calendar", install: "carplay", icon: "month", title: "Widget Calendrier",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "Le mois en cours en grille, jour actuel en couleur d’accent. Recalculé chaque jour à minuit.",
      spec: { content: { kind: "calendar", eyebrow: "" }, style: { font: "rounded", weight: "semibold", eyebrowSize: 12, accentColor: "#FF453A", secondaryOpacity: 0.6, hAlign: "leading", vAlign: "center", decoration: "none" }, background: { type: "gradient", color1: "#2A0B0B", color2: "#4A1414", angle: 160 } },
      customizable: ["Titre (mois et année par défaut, ou texte libre)", "Couleurs des jours, des initiales et de l’accent", "Police et graisse", "Visuel plein cadre derrière la grille (visible dans CarPlay)", "Arrière-plan iPhone"],
      compat: WIDGET_COMPAT, limits: ["Pas d’événements du calendrier de l’iPhone dans cette version (nécessite l’accès à EventKit).", ...WIDGET_LIMITS.slice(0, 3)],
      possibilities: ["Calendrier de saison (Noël, été) assorti au fond iPhone", "Compte à rebours et calendrier côte à côte dans deux piles"],
      refs: ["hig", "carplay26"],
    },
    {
      id: "tpl-analog", kind: "widget", category: "clock", install: "carplay", icon: "dial", title: "Widget Horloge",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone · StandBy",
      summary: "Horloge à aiguilles avec cadran au choix, libellé et date. Aiguilles mises à jour chaque minute.",
      spec: { content: { kind: "analog", dial: "ticks", eyebrow: "", showDate: true, dateStyle: "weekday" }, style: { font: "rounded", weight: "bold", secondarySize: 12, accentColor: "#FF9F0A", secondaryOpacity: 0.65, hAlign: "center", vAlign: "center", decoration: "none" }, background: { type: "gradient", color1: "#101418", color2: "#26303A", angle: 135 } },
      customizable: ["Cadran : repères, chiffres ou épuré", "Couleurs des aiguilles, du cadran et de l’accent", "Libellé et date", "Visuel plein cadre derrière le cadran (visible dans CarPlay)"],
      compat: WIDGET_COMPAT, limits: ["Pas de trotteuse : un widget ne s’anime pas, il est redessiné chaque minute.", ...WIDGET_LIMITS.slice(0, 3)],
      possibilities: ["Horloge sur visuel personnel (photo, illustration dont le client détient les droits)", "Cadran aux couleurs du véhicule"],
      refs: ["hig", "carplay26"],
    },
    {
      id: "tpl-iphone-wallpaper", kind: "wallpaper", category: "iphone-wallpaper", install: "iphone", icon: "phone", title: "Fond d’écran iPhone",
      surface: "Écran verrouillé et écran d’accueil de l’iPhone",
      summary: "Fond aux dimensions natives de l’iPhone du client, assorti aux widgets CarPlay.",
      editor: { route: "wallpaper-studio", format: "iphone-pro-max" },
      customizable: ["Image du client, recadrage, réglages de couleur", "Textes, formes, halos, calques", "Univers de couleurs"],
      compat: ["Tous iPhone : dimensions natives proposées par modèle"], limits: ["Ne s’affiche pas dans CarPlay : le fond CarPlay est choisi parmi ceux d’Apple."],
      possibilities: ["Pack assorti : fond iPhone et widgets de la même collection"],
      refs: [],
    },
    {
      id: "tpl-widget-background", kind: "wallpaper", category: "widget-bg", install: "iphone", icon: "wallpaper", title: "Arrière-plan de widget",
      surface: "Arrière-plan des widgets sur l’écran d’accueil iPhone",
      summary: "Image carrée utilisée comme arrière-plan du widget sur l’iPhone. Retirée dans CarPlay.",
      editor: { route: "wallpaper-studio", format: "widget-bg" },
      customizable: ["Composition carrée 1024 × 1024", "Envoi direct vers Widget Studio"],
      compat: ["iPhone, écran d’accueil en mode couleur"], limits: ["Retiré par le système dans CarPlay et StandBy.", "Peut être désaturé en mode teinté."],
      possibilities: ["Texture de marque, photo du véhicule pour l’iPhone"],
      refs: ["background"],
    },
    {
      id: "tpl-layout", kind: "layout", category: "plan", install: "guide", icon: "layout", title: "Plan de l’écran Widgets",
      surface: "Écran Widgets de CarPlay (à gauche de l’écran d’accueil)",
      summary: "Répartition des widgets du client dans les piles, dans l’ordre conseillé, reprise dans le guide de livraison.",
      editor: { route: "layout" },
      customizable: ["Nombre de piles visibles selon le véhicule", "Ordre des widgets Studio et des widgets d’autres apps dans chaque pile"],
      compat: ["iOS 26 ou plus récent"], limits: ["La grille exacte est déterminée par CarPlay et l’écran du véhicule.", "Le client applique le plan lui-même dans Réglages."],
      possibilities: ["Conduite quotidienne : heure, agenda, musique", "Week-end : compte à rebours, météo"],
      refs: ["supWidgets"],
    },
    {
      id: "tpl-native", kind: "layout", category: "plan", install: "guide", icon: "settings", title: "Réglages CarPlay recommandés",
      surface: "Réglages de CarPlay (écran du véhicule et iPhone)",
      summary: "Recommandations sur ce qu’Apple laisse régler : fond Apple, apparence, ordre des apps.",
      editor: { route: "layout" },
      customizable: ["Fond Apple recommandé (description)", "Apparence automatique ou toujours sombre", "Ordre des apps sur l’écran d’accueil"],
      compat: ["Tous les véhicules CarPlay"], limits: ["Aucune image personnalisée possible en fond CarPlay.", "Les noms et le choix des fonds Apple varient selon la version d’iOS."],
      possibilities: ["Harmoniser le fond Apple choisi avec les couleurs des widgets"],
      refs: ["supSettings", "supUse"],
    },
    {
      id: "tpl-presentation", kind: "presentation", category: "presentation", install: "preview", icon: "preview", title: "Mise en situation client",
      surface: "Présentation commerciale, validation client",
      summary: "Montage d’un widget sur une photo ou une capture réelle du véhicule du client, avec filigrane « Aperçu ».",
      editor: { route: "previews" },
      customizable: ["Capture authentique importée", "Position et taille du widget", "Comparaison de versions"],
      compat: ["Présentation uniquement"], limits: ["Non installable. Montage non contractuel, signalé comme tel sur chaque export."],
      possibilities: ["Validation à distance par le client avant livraison"],
      refs: [],
    },
    /* Types composés (calques) : la composition de départ vient de SC.schema.layerPreset. */
    {
      id: "tpl-weather", kind: "widget", category: "weather", install: "carplay", icon: "weather", title: "Widget Météo",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "Température, pictogramme et condition pour un lieu choisi. Données réelles WeatherKit lues par l’iPhone.",
      spec: { content: { kind: "weather" }, style: { accentColor: "#FFD60A" }, background: { type: "gradient", color1: "#0B2545", color2: "#13315C", angle: 160 } },
      customizable: ["Lieu (35 villes ou coordonnées)", "Unité °C ou °F", "Pictogramme, condition, nom du lieu", "Police, couleurs, taille", "Calques supplémentaires (texte, forme, image)"],
      compat: WIDGET_COMPAT.concat(["Capacité WeatherKit activée pour l’app (compte développeur payant)"]),
      limits: WIDGET_LIMITS.concat(["Sans réseau ou sans WeatherKit, le widget affiche « --° » : aucune valeur n’est inventée.", "Attribution Apple Weather obligatoire (affichée dans l’app)."]),
      possibilities: ["Météo du domicile et du lieu de travail dans deux piles", "Assortie à un thème saisonnier"],
      refs: ["hig"],
    },
    {
      id: "tpl-battery", kind: "widget", category: "battery", install: "carplay", icon: "battery", title: "Widget Batterie",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "Niveau de batterie de l’iPhone en anneau, barre ou texte. Jamais celui du véhicule.",
      spec: { content: { kind: "battery" }, style: { accentColor: "#30D158" }, background: { type: "solid", color1: "#111114" } },
      customizable: ["Style anneau, barre ou texte", "Libellé « iPhone »", "Couleurs, police, taille"],
      compat: WIDGET_COMPAT,
      limits: WIDGET_LIMITS.concat(["Niveau lu à chaque mise à jour du widget (pas en temps réel), par pas de 5 %.", "Si iOS ne fournit pas la valeur, le widget affiche « --% ». À vérifier sur appareil."]),
      possibilities: ["Rappel visuel de recharger l’iPhone avant un long trajet"],
      refs: ["hig"],
    },
    {
      id: "tpl-welcome", kind: "widget", category: "message", install: "carplay", icon: "message", title: "Widget Bienvenue",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "« Bonjour », « Bon après-midi » ou « Bonsoir » selon l’heure, suivi d’un prénom ou d’un message.",
      spec: { content: { kind: "welcome" }, style: { accentColor: "#FF9F0A" }, background: { type: "gradient", color1: "#1C1C1E", color2: "#2B1E3F", angle: 135 } },
      customizable: ["Message et prénom", "Jetons dynamiques : {salutation}, {heure}, {date}, {jour}", "Effets de texte : ombre, contour, interlettrage"],
      compat: WIDGET_COMPAT, limits: WIDGET_LIMITS, possibilities: ["Message personnel pour un cadeau", "Accueil au nom de l’entreprise pour une flotte"],
      refs: ["hig"],
    },
    {
      id: "tpl-event", kind: "widget", category: "countdown", install: "carplay", icon: "star", title: "Widget Événement",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "Compte à rebours mis en scène : titre, nombre de jours restants, unité.",
      spec: { content: { kind: "event" }, style: { accentColor: "#FF375F" }, background: { type: "gradient", color1: "#2A0A18", color2: "#4A1230", angle: 150 } },
      customizable: ["Titre de l’événement", "Date cible du jeton {compte}", "Composition par calques"],
      compat: WIDGET_COMPAT, limits: WIDGET_LIMITS, possibilities: ["Vacances, mariage, naissance, rentrée"],
      refs: ["hig"],
    },
    {
      id: "tpl-logo", kind: "widget", category: "visual", install: "carplay", icon: "image", title: "Widget Logo",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "Logo ou image contenue avec marges et légende. Visible dans CarPlay (c’est du contenu).",
      spec: { content: { kind: "logo" }, background: { type: "solid", color1: "#0E0E10" } },
      customizable: ["Image PNG transparente conseillée", "Ajustement, coins arrondis", "Légende"],
      compat: WIDGET_COMPAT, limits: WIDGET_LIMITS.concat(["Logo de marque : n’utilisez que des logos dont le client détient les droits."]), possibilities: ["Logo d’entreprise sur une flotte de véhicules"],
      refs: ["hig"],
    },
    {
      id: "tpl-seasonal", kind: "widget", category: "visual", install: "carplay", icon: "sparkle", title: "Widget Saisonnier",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "Composition décorée (fêtes, saison) avec l’heure et la date dynamiques.",
      spec: { content: { kind: "seasonal" }, style: { accentColor: "#FF453A" }, background: { type: "gradient", color1: "#0B1A2E", color2: "#1B3A5C", angle: 160 } },
      customizable: ["Décor par formes et images", "Heure et date dynamiques", "Couleurs d’un univers saisonnier"],
      compat: WIDGET_COMPAT, limits: WIDGET_LIMITS, possibilities: ["Collection Noël, hiver, été"],
      refs: ["hig"],
    },
    {
      id: "tpl-composition", kind: "widget", category: "visual", install: "carplay", icon: "layers", title: "Widget Combiné",
      surface: "Écran Widgets de CarPlay · écran d’accueil iPhone",
      summary: "Composition libre de calques : textes dynamiques, formes, images, calendrier, horloge, météo, batterie.",
      spec: { content: { kind: "composition" }, background: { type: "gradient", color1: "#16161A", color2: "#26262E", angle: 135 } },
      customizable: ["Jusqu’à 12 calques, déplaçables et redimensionnables", "Verrouillage, masquage, ordre", "Effets de texte"],
      compat: WIDGET_COMPAT, limits: WIDGET_LIMITS.concat(["Apple recommande une information lisible d’un coup d’œil : évitez de surcharger."]), possibilities: ["Heure et météo côte à côte", "Calendrier et prochain événement"],
      refs: ["hig"],
    },
  ];
  /* Onze catégories, dans l'ordre du cahier des charges. */
  SC.templateCategories = [["all", "Tous"], ["clock", "Horloges"], ["calendar", "Calendriers"], ["weather", "Météo"], ["battery", "Batteries"], ["countdown", "Comptes à rebours"], ["message", "Messages"], ["visual", "Widgets visuels"], ["iphone-wallpaper", "Fonds iPhone"], ["widget-bg", "Arrière-plans de widgets"], ["plan", "Plans CarPlay"], ["presentation", "Présentations"]];
  /* Catégorie proposée pour une création enregistrée comme modèle. */
  SC.templateCategoryOf = (p) => {
    if (!p) return "visual";
    if (p.kind === "layout") return "plan";
    if (p.kind === "wallpaper") return p.data && p.data.fmt === "widget-bg" ? "widget-bg" : p.data && /^(pres|square)/.test(p.data.fmt || "") ? "presentation" : "iphone-wallpaper";
    const k = p.data && p.data.spec && p.data.spec.content.kind;
    return { time: "clock", analog: "clock", date: "calendar", calendar: "calendar", countdown: "countdown", event: "countdown", text: "message", welcome: "message", weather: "weather", battery: "battery" }[k] || "visual";
  };
  SC.templateRef = (key) => C()[key];
})(window.SC);
