/* Studio CarPlay — référentiels métier et schéma des créations.
   Les identifiants sont stables : ils serviront de valeurs d'énumération côté Supabase et côté iOS. */
(function (SC) {
  "use strict";
  const S = (SC.schema = {});

  S.STATUSES = [
    { id: "nouvelle", label: "Nouvelle commande", tone: "accent", next: "Qualifier le besoin avec le client" },
    { id: "etude", label: "À étudier", tone: "accent", next: "Vérifier iOS 26+ et l’écran du véhicule" },
    { id: "creation", label: "En création", tone: "info", next: "Concevoir les créations" },
    { id: "validation", label: "En attente de validation", tone: "warn", next: "Relancer le client" },
    { id: "modifications", label: "Modifications demandées", tone: "warn", next: "Appliquer les retours" },
    { id: "terminee", label: "Prête à livrer", tone: "ok", next: "Préparer la livraison" },
    { id: "livree", label: "Livrée", tone: "ok", next: "Suivi client" },
  ];
  /* Identifiants conservés pour la compatibilité des données : « terminee » s'affiche « Prête à livrer ». */
  S.status = (id) => S.STATUSES.find((s) => s.id === id) || S.STATUSES[0];
  S.statusIndex = (id) => Math.max(0, S.STATUSES.findIndex((s) => s.id === id));

  S.SERVICES = [
    { id: "widgets", label: "Widgets CarPlay", desc: "Widgets installables dans CarPlay via l’app Studio CarPlay (iOS 26+)." },
    { id: "fond-iphone", label: "Fonds & visuels iPhone", desc: "Fonds d’écran iPhone et visuels. Non installables dans CarPlay." },
    { id: "pack", label: "Pack widgets + fond iPhone", desc: "Widgets CarPlay et fond d’écran iPhone assortis." },
    { id: "config", label: "Configuration CarPlay", desc: "Widgets, plan des piles, réglages natifs recommandés et guide." },
    { id: "usb", label: "Fond d’autoradio (clé USB)", desc: "Image pour l’écran d’un autoradio Android ou d’un système d’origine qui l’accepte. Hors CarPlay, compatibilité selon le modèle." },
    { id: "complet", label: "Pack complet", desc: "Widgets, fonds iPhone, plan CarPlay, aperçus et accompagnement." },
  ];
  S.service = (id) => S.SERVICES.find((s) => s.id === id) || S.SERVICES[0];
  /* Détail de la personnalisation demandée dans une commande (plusieurs choix possibles). */
  S.ORDER_ITEMS = [
    ["widgets", "Widgets CarPlay"], ["fond", "Fond d’écran iPhone"], ["theme", "Thème assorti"],
    ["plan", "Plan CarPlay"], ["autoradio", "Fond d’autoradio (clé USB)"], ["presentation", "Visuels de présentation"],
  ];
  S.WIDGET_WISHES = [
    ["time", "Heure"], ["analog", "Horloge"], ["date", "Date"], ["calendar", "Calendrier"], ["countdown", "Compte à rebours"],
    ["weather", "Météo"], ["battery", "Batterie iPhone"], ["text", "Message"], ["image", "Visuel / logo"], ["composition", "Combiné"],
  ];
  S.LEGACY_SERVICES = { "Fond d’écran": "fond-iphone", "Widgets": "widgets", "Fond + widgets": "pack", "Dashboard complet": "config", "Pack complet": "complet" };

  S.ASSET_TAGS = [
    { id: "vehicule", label: "Photo du véhicule" },
    { id: "capture", label: "Capture CarPlay authentique" },
    { id: "style", label: "Référence de style" },
    { id: "ressource", label: "Logo ou ressource" },
  ];
  S.tag = (id) => S.ASSET_TAGS.find((t) => t.id === id) || S.ASSET_TAGS[2];

  S.PROJECT_KINDS = {
    widget: { label: "Widget CarPlay", short: "Widget", icon: "widget", route: "widget-studio", install: "carplay" },
    wallpaper: { label: "Fond / visuel", short: "Fond", icon: "wallpaper", route: "wallpaper-studio", install: "iphone" },
    layout: { label: "Plan CarPlay", short: "Plan", icon: "layout", route: "layout", install: "guide" },
    theme: { label: "Thème CarPlay", short: "Thème", icon: "layers", route: "themes", install: "carplay" },
  };

  /* Statut d'une création (indépendant du statut de la commande). Absent = brouillon. */
  S.CREATION_STATUSES = [
    { id: "draft", label: "Brouillon", tone: "neutral" },
    { id: "progress", label: "En cours", tone: "info" },
    { id: "review", label: "À valider", tone: "warn" },
    { id: "validated", label: "Validée", tone: "ok" },
    { id: "delivered", label: "Livrée", tone: "accent" },
  ];
  S.creationStatus = (p) => S.CREATION_STATUSES.find((x) => x.id === (p && p.status)) || S.CREATION_STATUSES[0];

  /* Niveau d'installation d'un livrable : sert aux badges dans toute l'app. */
  S.INSTALL = {
    carplay: { label: "Installable dans CarPlay", tone: "ok", tip: "Widget WidgetKit systemSmall, via l’app Studio CarPlay (iOS 26+)" },
    iphone: { label: "Installable sur iPhone", tone: "info", tip: "Utilisable sur l’iPhone, pas dans CarPlay" },
    guide: { label: "Réglage guidé", tone: "accent", tip: "Le client applique lui-même les réglages CarPlay d’Apple" },
    preview: { label: "Aperçu seulement", tone: "sim", tip: "Simulation de présentation, non installable" },
    impossible: { label: "Impossible", tone: "danger", tip: "Non permis par les API publiques d’Apple" },
    oem: { label: "Hors CarPlay", tone: "warn", tip: "Système multimédia d’origine du constructeur : compatibilité non garantie" },
  };

  S.CARPLAY_PROFILE = {
    connection: [["inconnu", "Inconnue"], ["filaire", "Filaire (USB)"], ["sans-fil", "Sans fil"]],
    touch: [["inconnu", "Inconnu"], ["oui", "Écran tactile"], ["non", "Non tactile (molette, boutons)"]],
    screen: [["inconnu", "Inconnu"], ["standard", "Standard"], ["large", "Large"], ["ultra-large", "Ultra-large"]],
    /* Écran du véhicule en dehors de CarPlay : seul cas où une clé USB peut servir (fond de l'autoradio). */
    unit: [["inconnu", "Inconnu"], ["origine", "Système d’origine du constructeur"], ["android", "Autoradio Android (marché secondaire)"], ["boitier", "Boîtier ou adaptateur CarPlay"], ["aucun", "Aucun usage hors CarPlay"]],
    res: [["", "Inconnue"], ["800x480", "800 × 480"], ["1024x600", "1024 × 600"], ["1280x720", "1280 × 720"], ["1280x800", "1280 × 800"], ["1920x720", "1920 × 720"], ["1920x1080", "1920 × 1080"], ["2000x1200", "2000 × 1200"]],
  };

  /* ---------- Univers graphiques ----------
     Un univers réunit une palette (accent, texte, fond), une typographie, des bordures, un style de widget,
     des effets de texte et des catégories de modèles conseillées. L'appliquer change l'apparence d'une création
     (couleurs, police, effets), jamais sa structure (types, calques, positions, textes).
     Les 8 premiers gardent leur ordre : la reprise de l'ancienne version s'y réfère par position. */
  const UNI = (id, name, desc, accent, bg1, bg2, o = {}) => ({ id, name, desc, accent, bg1, bg2, preset: true, ...o });
  S.UNIVERSES = [
    UNI("u-luxury", "Luxe", "Or et noir, filets fins, capitales espacées", "#D4AF37", "#0D0B06", "#2A2110", { text: "#F5EBD0", font: "serif", weight: "semibold", decoration: "frame", borderWidth: 1, borderColor: "#D4AF37", letterSpacing: 1, categories: ["clock", "visual", "presentation"], legacyName: "Luxury Edition", legacyDesc: "Or et noir, filets fins" }),
    UNI("u-pink", "Pink Aesthetic", "Pastels doux", "#FF6BB5", "#1C0A17", "#4A1535", { text: "#FFE3F1", font: "rounded", weight: "bold", decoration: "dot", categories: ["message", "visual"] }),
    UNI("u-sport", "Sport", "Rouge, contraste, vitesse", "#FF3B3B", "#0A0A0A", "#2B0D0D", { font: "default", weight: "heavy", decoration: "bar", letterSpacing: -0.5, angle: 120, categories: ["clock", "countdown", "battery"], legacyName: "Sport Racing" }),
    UNI("u-cyber", "Cyberpunk", "Néons et nuit", "#22E6FF", "#0A0720", "#2A0A4A", { text: "#E8FDFF", font: "monospaced", weight: "bold", decoration: "frame", textShadow: true, shadowColor: "#22E6FF", shadowBlur: 8, categories: ["clock", "battery"] }),
    UNI("u-minimal", "Minimaliste", "Épuré, géométrique, fond uni", "#E5E5EE", "#0E0E12", "#22222C", { font: "default", weight: "medium", decoration: "none", bgStyle: "solid", categories: ["clock", "calendar", "iphone-wallpaper"], legacyName: "Minimalist", legacyDesc: "Épuré, géométrique" }),
    UNI("u-dark", "Dark Edition", "Carbone et violet", "#7C5CFF", "#050508", "#14141F", { font: "default", weight: "bold", decoration: "bar", categories: ["clock", "widget-bg"] }),
    UNI("u-jdm", "JDM / Anime", "Soleil levant", "#FF5A36", "#101530", "#3A1030", { font: "rounded", weight: "heavy", decoration: "bar", outlineWidth: 1, outlineColor: "#101530", categories: ["visual", "message"] }),
    UNI("u-season", "Seasonal Edition", "Coucher de soleil", "#FFA94D", "#0F1A14", "#3A2410", { font: "rounded", weight: "semibold", decoration: "dot", categories: ["countdown", "visual"] }),
    UNI("u-noel", "Noël", "Rouge et vert profonds, filet doré, typographie classique", "#E63946", "#0B2A1A", "#3D0E12", { text: "#FFF8E7", font: "serif", weight: "bold", decoration: "dot", borderWidth: 2, borderColor: "#E9C46A", textShadow: true, shadowColor: "#000000", shadowBlur: 4, categories: ["countdown", "clock", "iphone-wallpaper"] }),
    UNI("u-hiver", "Hiver", "Bleus glacés, givre lumineux", "#9AD8FF", "#0A1626", "#1E3A5F", { text: "#F0F8FF", font: "rounded", weight: "semibold", decoration: "bar", textShadow: true, shadowColor: "#4FA3E0", shadowBlur: 6, angle: 160, categories: ["weather", "clock", "iphone-wallpaper"] }),
    UNI("u-ete", "Été", "Océan et soleil, formes arrondies", "#FFD166", "#0B4F6C", "#127475", { font: "rounded", weight: "heavy", decoration: "dot", angle: 150, categories: ["weather", "countdown", "visual"] }),
    UNI("u-gaming", "Gaming", "Vert néon, cadre lumineux, police à chasse fixe", "#39FF14", "#07070C", "#1B0A2E", { font: "monospaced", weight: "bold", decoration: "frame", borderWidth: 2, borderColor: "#39FF14", textShadow: true, shadowColor: "#39FF14", shadowBlur: 10, categories: ["battery", "clock", "visual"] }),
    UNI("u-elegant", "Élégant", "Rose poudré, serif fin, lettres espacées", "#C9A9A6", "#141414", "#2B2628", { text: "#F4EFEA", font: "serif", weight: "regular", decoration: "bar", letterSpacing: 1.5, categories: ["calendar", "message", "presentation"] }),
    UNI("u-colore", "Coloré", "Violet et magenta, accent jaune, ombre portée", "#FFD60A", "#5B21B6", "#C0267D", { font: "rounded", weight: "heavy", decoration: "dot", textShadow: true, shadowColor: "#000000", shadowBlur: 6, categories: ["visual", "message", "countdown"] }),
    UNI("u-custom", "Personnalisé", "Point de départ neutre, à régler selon le client", "#6CB6FF", "#0B0B10", "#1A2030", { font: "default", weight: "bold", decoration: "none", categories: [] }),
  ];
  /* Ordre d'affichage : univers demandés dans le cahier des charges, puis les autres. */
  S.UNIVERSE_ORDER = ["u-noel", "u-hiver", "u-ete", "u-luxury", "u-minimal", "u-sport", "u-gaming", "u-elegant", "u-colore", "u-custom", "u-pink", "u-cyber", "u-dark", "u-jdm", "u-season"];
  S.UNIVERSE_DEFAULTS = { text: "#FFFFFF", bgStyle: "gradient", angle: 135, font: "default", weight: "bold", decoration: "bar", borderWidth: 0, borderColor: "", textShadow: false, shadowColor: "#000000", shadowBlur: 4, outlineWidth: 0, outlineColor: "#000000", letterSpacing: 0, categories: [] };
  /* Complète un univers (ancien format { accent, bg1, bg2 } compris) sans rien modifier d'autre. */
  S.normalizeUniverse = (u) => {
    const U = SC.util, D = S.UNIVERSE_DEFAULTS, n = { ...D, ...(u || {}) };
    const nb = (v, d) => (v == null || v === "" || isNaN(+v) ? d : +v);
    const hex = (v, d) => (U.isHex(v) ? String(v).slice(0, 7).toUpperCase() : d);
    n.name = String(n.name || "Univers").slice(0, 40); n.desc = String(n.desc || "").slice(0, 80);
    n.accent = hex(n.accent, "#6CB6FF"); n.bg1 = hex(n.bg1, "#0B0B10"); n.bg2 = hex(n.bg2, "#1A2030"); n.text = hex(n.text, "#FFFFFF");
    n.bgStyle = n.bgStyle === "solid" ? "solid" : "gradient";
    n.angle = U.clamp(nb(n.angle, 135), 0, 360);
    if (!S.FONTS.some((f) => f.id === n.font)) n.font = "default";
    if (!S.WEIGHTS.some((w) => w[0] === n.weight)) n.weight = "bold";
    if (!S.DECORATIONS.some((d) => d[0] === n.decoration)) n.decoration = "none";
    n.borderWidth = U.clamp(nb(n.borderWidth, 0), 0, 8); n.borderColor = U.isHex(n.borderColor) ? n.borderColor.slice(0, 7).toUpperCase() : "";
    n.textShadow = !!n.textShadow; n.shadowColor = hex(n.shadowColor, "#000000"); n.shadowBlur = U.clamp(nb(n.shadowBlur, 4), 0, 16);
    n.outlineWidth = U.clamp(nb(n.outlineWidth, 0), 0, 4); n.outlineColor = hex(n.outlineColor, "#000000");
    n.letterSpacing = U.clamp(nb(n.letterSpacing, 0), -2, 8);
    const cats = SC.templateCategories ? SC.templateCategories.map((c) => c[0]).filter((c) => c !== "all") : null;
    n.categories = [...new Set((Array.isArray(n.categories) ? n.categories : []).filter((c) => typeof c === "string" && (!cats || cats.includes(c))))].slice(0, 11);
    return n;
  };
  /* Tri d'affichage stable (le stockage trie par date de modification). */
  S.sortUniverses = (list) => list.slice().sort((a, b) => {
    const ia = S.UNIVERSE_ORDER.indexOf(a.id), ib = S.UNIVERSE_ORDER.indexOf(b.id);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || String(a.name).localeCompare(String(b.name), "fr");
  });
  /* Champs de style d'un univers (pour compléter un enregistrement existant sans écraser ce que le studio a modifié). */
  S.UNIVERSE_STYLE_KEYS = Object.keys(S.UNIVERSE_DEFAULTS);

  /* Applique un univers à une spec de widget : couleurs, police, graisse, décor, effets, bordure, fond.
     Conservés : type, calques (nombre, ordre, positions, tailles, textes), images, réglages CarPlay.
     Les couleurs personnalisées d'un calque sont gardées ; seules celles qui suivaient l'accent ou le texte de l'univers précédent changent. */
  S.applyUniverse = (spec, uIn) => {
    const U = SC.util, u = S.normalizeUniverse(uIn), n = U.deepClone(spec), st = n.style || (n.style = {});
    const oldAc = String(st.accentColor || "").toUpperCase(), oldTx = String(st.textColor || "").toUpperCase();
    const recolor = (c) => { const v = String(c || "").toUpperCase(); return v === oldAc ? u.accent : v === oldTx ? u.text : c; };
    Object.assign(st, {
      accentColor: u.accent, textColor: u.text, secondaryColor: u.text, font: u.font, weight: u.weight,
      /* Widgets à calques : le décor fait partie de la composition, il n'est pas remplacé (il se dessinerait par-dessus les calques). */
      decoration: S.isLayered(n.content && n.content.kind) ? st.decoration : u.decoration,
      letterSpacing: u.letterSpacing, textShadow: u.textShadow, shadowColor: u.shadowColor, shadowBlur: u.shadowBlur,
      outlineWidth: u.outlineWidth, outlineColor: u.outlineColor, borderWidth: u.borderWidth, borderColor: u.borderColor || u.accent,
    });
    const b = n.background || (n.background = {});
    if (b.type !== "image") Object.assign(b, { type: u.bgStyle, color1: u.bg1, color2: u.bg2, angle: u.angle });
    (n.layers || []).forEach((l) => {
      if (l.type === "text") {
        l.color = recolor(l.color); l.font = u.font;
        l.shadow = { ...(l.shadow || {}), on: u.textShadow, color: u.shadowColor, blur: u.shadowBlur };
        l.outline = { ...(l.outline || {}), on: u.outlineWidth > 0, color: u.outlineColor, width: Math.max(0.5, u.outlineWidth || 1) };
      } else if (l.type === "shape") { l.fill = recolor(l.fill); l.stroke = recolor(l.stroke); }
      else if (["weather", "battery", "calendar", "analog"].includes(l.type)) {
        l.accent = u.accent; l.color = recolor(l.color);
        if (l.type !== "analog") l.font = u.font;
      }
    });
    return S.normalizeWidget(n);
  };

  /* ---------- Schéma du widget (spec v1, partagée avec l'app iOS) ----------
     Chaque propriété correspond à un rendu SwiftUI réel (voir ios/Shared/DesignRenderer.swift). */
  S.WIDGET_SCHEMA = "studiocarplay.widget/1";
  S.WIDGET_KINDS = [
    { id: "time", label: "Heure", icon: "clock", desc: "Heure locale, mise à jour chaque minute par la timeline WidgetKit." },
    { id: "date", label: "Date", icon: "calendar", desc: "Jour, quantième et mois." },
    { id: "countdown", label: "Compte à rebours", icon: "timer", desc: "Jours restants avant une date, recalculés chaque jour." },
    { id: "text", label: "Texte", icon: "message", desc: "Message, devise ou prénom. Texte statique." },
    { id: "calendar", label: "Calendrier", icon: "month", desc: "Grille du mois, jour actuel en couleur d’accent. Recalculée chaque jour." },
    { id: "analog", label: "Horloge", icon: "dial", desc: "Horloge à aiguilles, mise à jour chaque minute par la timeline WidgetKit (pas de trotteuse)." },
    { id: "image", label: "Visuel", icon: "image", desc: "Image au premier plan : visible dans CarPlay." },
    /* Types composés de calques (rendu par calques, web et SwiftUI). Ils partent d'une composition prête à modifier. */
    { id: "weather", label: "Météo", icon: "weather", layered: true, desc: "Température et conditions réelles via WeatherKit sur l’iPhone (connexion et configuration Apple requises). Le studio n’a aucune source météo : il affiche des tirets, jamais de fausses valeurs." },
    { id: "battery", label: "Batterie", icon: "battery", layered: true, desc: "Niveau de charge de l’iPhone (pas celui du véhicule), lu par le widget à chaque mise à jour de sa timeline : valeur approximative, pas en temps réel." },
    { id: "welcome", label: "Bienvenue", icon: "message", layered: true, desc: "Salutation selon l’heure (Bonjour, Bon après-midi, Bonsoir) et message personnel." },
    { id: "event", label: "Événement", icon: "star", layered: true, desc: "Compte à rebours mis en scène : titre, nombre de jours restants, date de l’événement." },
    { id: "seasonal", label: "Saisonnier", icon: "sparkle", layered: true, desc: "Composition décorée (fêtes, saison) avec heure et date dynamiques." },
    { id: "logo", label: "Logo", icon: "image", layered: true, desc: "Logo ou image contenue avec marges, légende facultative. Visible dans CarPlay (c’est du contenu)." },
    { id: "composition", label: "Combiné", icon: "layers", layered: true, desc: "Composition libre de calques : textes dynamiques, formes, images, calendrier, horloge, météo, batterie." },
  ];
  S.isLayered = (kind) => !!(S.WIDGET_KINDS.find((k) => k.id === kind) || {}).layered;

  /* ---------- Calques (spec.layers) ----------
     Repère : le widget de référence de 170 × 170 pt, origine en haut à gauche. Chaque calque a un cadre x, y, w, h
     en points : l'aperçu web et le rendu SwiftUI (ios/Shared/LayerRenderer.swift) utilisent les mêmes valeurs. */
  S.LAYER_TYPES = [
    ["text", "Texte", "text"], ["shape", "Forme", "shape"], ["image", "Image ou logo", "image"],
    ["weather", "Météo", "weather"], ["battery", "Batterie", "battery"], ["calendar", "Calendrier", "month"], ["analog", "Horloge", "dial"],
  ];
  S.SHAPES = [["rect", "Rectangle"], ["circle", "Cercle"], ["ring", "Anneau"], ["line", "Trait"]];
  /* Jetons dynamiques des calques de texte : calculés à l'heure de chaque entrée de timeline (aucune donnée inventée). */
  S.TOKENS = [
    ["{heure}", "Heure (14:05)"], ["{date}", "Date courte (lun. 8)"], ["{date_longue}", "Date longue (8 décembre)"],
    ["{jour}", "Jour de la semaine"], ["{mois}", "Mois"], ["{annee}", "Année"], ["{salutation}", "Bonjour / Bonsoir…"], ["{compte}", "Jours avant la date cible"],
  ];
  S.MAX_LAYERS = 12;
  /* Villes proposées pour la météo (coordonnées publiques). D'autres lieux : latitude et longitude saisies à la main. */
  S.CITIES = [["Paris", 48.8566, 2.3522], ["Lyon", 45.764, 4.8357], ["Marseille", 43.2965, 5.3698], ["Toulouse", 43.6047, 1.4442], ["Nice", 43.7102, 7.262], ["Nantes", 47.2184, -1.5536],
    ["Strasbourg", 48.5734, 7.7521], ["Montpellier", 43.6108, 3.8767], ["Bordeaux", 44.8378, -0.5792], ["Lille", 50.6292, 3.0573], ["Rennes", 48.1173, -1.6778], ["Reims", 49.2583, 4.0317],
    ["Toulon", 43.1242, 5.928], ["Grenoble", 45.1885, 5.7245], ["Dijon", 47.322, 5.0415], ["Angers", 47.4784, -0.5632], ["Nîmes", 43.8367, 4.3601], ["Clermont-Ferrand", 45.7772, 3.087],
    ["Le Havre", 49.4944, 0.1079], ["Tours", 47.3941, 0.6848], ["Limoges", 45.8336, 1.2611], ["Metz", 49.1193, 6.1757], ["Besançon", 47.2378, 6.0241], ["Perpignan", 42.6887, 2.8948],
    ["Orléans", 47.9029, 1.9093], ["Rouen", 49.4432, 1.0999], ["Caen", 49.1829, -0.3707], ["Nancy", 48.6921, 6.1844], ["Ajaccio", 41.9192, 8.7386], ["Bruxelles", 50.8503, 4.3517],
    ["Genève", 46.2044, 6.1432], ["Lausanne", 46.5197, 6.6323], ["Luxembourg", 49.6116, 6.1319], ["Monaco", 43.7384, 7.4246], ["Montréal", 45.5017, -73.5673]];
  S.newLayer = (type, over = {}) => {
    const base = { id: SC.util.uid("ly"), name: (S.LAYER_TYPES.find((t) => t[0] === type) || ["", "Calque"])[1], type, x: 20, y: 20, w: 130, h: 40, hidden: false, locked: false, opacity: 1 };
    const T = {
      text: { text: "Texte", font: "rounded", weight: "bold", size: 22, color: "#FFFFFF", align: "leading", vAlign: "center", letterSpacing: 0, lineHeight: 1.1, uppercase: false, target: "", shadow: { on: false, color: "#000000", blur: 4, x: 0, y: 1 }, outline: { on: false, color: "#000000", width: 1 } },
      shape: { shape: "rect", fill: "#FF7A45", fillOpacity: 1, stroke: "#FFFFFF", strokeWidth: 0, radius: 10, w: 60, h: 60 },
      image: { assetId: null, fit: "fit", radius: 0, w: 90, h: 90, x: 40, y: 40 },
      weather: { place: "Paris", lat: 48.8566, lon: 2.3522, unit: "C", showIcon: true, showCondition: true, showPlace: true, size: 40, color: "#FFFFFF", accent: "#FFD60A", font: "rounded", weight: "bold", align: "leading", x: 16, y: 16, w: 138, h: 138 },
      battery: { style: "ring", showLabel: true, size: 22, color: "#FFFFFF", accent: "#30D158", font: "rounded", weight: "bold", x: 35, y: 35, w: 100, h: 100 },
      calendar: { color: "#FFFFFF", accent: "#FF453A", font: "default", title: "", x: 10, y: 10, w: 150, h: 150 },
      analog: { color: "#FFFFFF", accent: "#FF9F0A", dial: "ticks", x: 15, y: 15, w: 140, h: 140 },
    }[type] || {};
    return S.normalizeLayer({ ...base, ...U0().deepClone(T), ...over, type });
  };
  const U0 = () => SC.util;
  S.normalizeLayer = (l) => {
    const U = SC.util, n = { ...l };
    const nb = (v, d) => (v == null || v === "" || isNaN(+v) ? d : +v);
    const hex = (v, d) => (U.isHex(v) ? String(v).slice(0, 7).toUpperCase() : d);
    if (!S.LAYER_TYPES.some((t) => t[0] === n.type)) n.type = "text";
    n.id = String(n.id || U.uid("ly")).slice(0, 40);
    n.name = String(n.name == null ? "Calque" : n.name).slice(0, 40) || "Calque";
    n.w = U.clamp(nb(n.w, 60), 4, 170); n.h = U.clamp(nb(n.h, 40), 2, 170);
    n.x = U.clamp(nb(n.x, 0), -n.w + 4, 166); n.y = U.clamp(nb(n.y, 0), -n.h + 2, 168);
    ["x", "y", "w", "h"].forEach((k) => (n[k] = Math.round(n[k] * 2) / 2));
    n.hidden = !!n.hidden; n.locked = !!n.locked;
    n.opacity = U.clamp(nb(n.opacity, 1), 0.05, 1);
    if (n.type === "text") {
      n.text = String(n.text == null ? "" : n.text).slice(0, 80);
      if (!S.FONTS.some((f) => f.id === n.font)) n.font = "default";
      if (!S.WEIGHTS.some((w) => w[0] === n.weight)) n.weight = "bold";
      n.size = U.clamp(nb(n.size, 20), 8, 96);
      n.color = hex(n.color, "#FFFFFF");
      if (!["leading", "center", "trailing"].includes(n.align)) n.align = "leading";
      if (!["top", "center", "bottom"].includes(n.vAlign)) n.vAlign = "center";
      n.letterSpacing = U.clamp(nb(n.letterSpacing, 0), -2, 10);
      n.lineHeight = U.clamp(nb(n.lineHeight, 1.1), 0.8, 1.8);
      n.uppercase = !!n.uppercase;
      n.target = /^\d{4}-\d{2}-\d{2}$/.test(n.target || "") ? n.target : "";
      const sh = n.shadow || {}, ol = n.outline || {};
      n.shadow = { on: !!sh.on, color: hex(sh.color, "#000000"), blur: U.clamp(nb(sh.blur, 4), 0, 16), x: U.clamp(nb(sh.x, 0), -8, 8), y: U.clamp(nb(sh.y, 1), -8, 8) };
      n.outline = { on: !!ol.on, color: hex(ol.color, "#000000"), width: U.clamp(nb(ol.width, 1), 0.5, 4) };
    } else if (n.type === "shape") {
      if (!S.SHAPES.some((x) => x[0] === n.shape)) n.shape = "rect";
      n.fill = hex(n.fill, "#FFFFFF"); n.fillOpacity = U.clamp(nb(n.fillOpacity, 1), 0, 1);
      n.stroke = hex(n.stroke, "#FFFFFF"); n.strokeWidth = U.clamp(nb(n.strokeWidth, 0), 0, 12);
      n.radius = U.clamp(nb(n.radius, 0), 0, 85);
    } else if (n.type === "image") {
      n.assetId = n.assetId ? String(n.assetId) : null;
      if (!["fill", "fit"].includes(n.fit)) n.fit = "fit";
      n.radius = U.clamp(nb(n.radius, 0), 0, 85);
    } else if (n.type === "weather") {
      n.place = String(n.place || "").slice(0, 32);
      n.lat = U.clamp(nb(n.lat, 48.8566), -90, 90); n.lon = U.clamp(nb(n.lon, 2.3522), -180, 180);
      n.unit = n.unit === "F" ? "F" : "C";
      n.showIcon = n.showIcon !== false; n.showCondition = n.showCondition !== false; n.showPlace = n.showPlace !== false;
      n.size = U.clamp(nb(n.size, 40), 12, 90); n.color = hex(n.color, "#FFFFFF"); n.accent = hex(n.accent, "#FFD60A");
      if (!S.FONTS.some((f) => f.id === n.font)) n.font = "rounded";
      if (!S.WEIGHTS.some((w) => w[0] === n.weight)) n.weight = "bold";
      if (!["leading", "center", "trailing"].includes(n.align)) n.align = "leading";
    } else if (n.type === "battery") {
      if (!["ring", "bar", "text"].includes(n.style)) n.style = "ring";
      n.showLabel = n.showLabel !== false;
      n.size = U.clamp(nb(n.size, 22), 10, 60); n.color = hex(n.color, "#FFFFFF"); n.accent = hex(n.accent, "#30D158");
      if (!S.FONTS.some((f) => f.id === n.font)) n.font = "rounded";
      if (!S.WEIGHTS.some((w) => w[0] === n.weight)) n.weight = "bold";
    } else if (n.type === "calendar") {
      n.color = hex(n.color, "#FFFFFF"); n.accent = hex(n.accent, "#FF453A"); n.title = String(n.title || "").slice(0, 24);
      if (!S.FONTS.some((f) => f.id === n.font)) n.font = "default";
    } else if (n.type === "analog") {
      n.color = hex(n.color, "#FFFFFF"); n.accent = hex(n.accent, "#FF9F0A");
      if (!S.DIALS.some((d) => d[0] === n.dial)) n.dial = "ticks";
    }
    return n;
  };

  /* Compositions de départ des types à calques. Couleurs reprises du style courant. */
  /* Date du jour + n jours (AAAA-MM-JJ, heure locale) : date cible par défaut d'un événement, à modifier. */
  const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  S.layerPreset = (kind, st = {}) => {
    const tc = st.textColor || "#FFFFFF", ac = st.accentColor || "#FF9F0A", L = S.newLayer;
    switch (kind) {
      case "weather": return [L("weather", { name: "Météo", color: tc, accent: ac })];
      case "battery": return [L("battery", { name: "Batterie", color: tc, accent: "#30D158", x: 30, y: 22, w: 110, h: 110 }), L("text", { name: "Libellé", text: "iPhone", size: 13, weight: "semibold", color: tc, align: "center", x: 20, y: 136, w: 130, h: 18, uppercase: true, letterSpacing: 1 })];
      case "welcome": return [L("text", { name: "Salutation", text: "{salutation}", size: 30, weight: "bold", color: tc, x: 16, y: 58, w: 138, h: 40 }), L("text", { name: "Message", text: "Bonne route", size: 16, weight: "medium", color: ac, x: 16, y: 100, w: 138, h: 24 }), L("text", { name: "Heure", text: "{heure}", size: 13, weight: "semibold", color: tc, x: 16, y: 16, w: 80, h: 18, opacity: 0.7 })];
      case "event": return [L("text", { name: "Événement", text: "Road trip", size: 13, weight: "semibold", color: ac, x: 16, y: 18, w: 138, h: 18, uppercase: true, letterSpacing: 0.8 }), L("text", { name: "Jours restants", text: "{compte}", size: 64, weight: "heavy", color: tc, x: 14, y: 42, w: 142, h: 70, target: inDays(30) }), L("text", { name: "Unité", text: "jours", size: 15, weight: "medium", color: tc, x: 16, y: 116, w: 138, h: 20, opacity: 0.75 }), L("shape", { name: "Trait", shape: "line", fill: ac, x: 16, y: 140, w: 28, h: 3, radius: 2 })];
      case "seasonal": return [L("shape", { name: "Décor", shape: "circle", fill: ac, fillOpacity: 0.28, x: 92, y: -22, w: 100, h: 100 }), L("shape", { name: "Anneau", shape: "ring", fill: ac, stroke: ac, strokeWidth: 3, fillOpacity: 0, x: 104, y: -10, w: 76, h: 76 }), L("text", { name: "Saison", text: "Joyeuses fêtes", size: 14, weight: "semibold", color: ac, x: 16, y: 92, w: 138, h: 20 }), L("text", { name: "Heure", text: "{heure}", size: 38, weight: "bold", color: tc, x: 16, y: 108, w: 138, h: 44 }), L("text", { name: "Date", text: "{date}", size: 13, weight: "medium", color: tc, x: 16, y: 18, w: 100, h: 18, opacity: 0.8 })];
      case "logo": return [L("image", { name: "Logo", x: 35, y: 26, w: 100, h: 100 }), L("text", { name: "Légende", text: "", size: 13, weight: "semibold", color: tc, align: "center", x: 16, y: 134, w: 138, h: 20 })];
      case "composition": return [L("text", { name: "Heure", text: "{heure}", size: 40, weight: "bold", color: tc, x: 16, y: 96, w: 138, h: 46 }), L("text", { name: "Date", text: "{date}", size: 14, weight: "semibold", color: ac, x: 16, y: 74, w: 138, h: 20, uppercase: true }), L("battery", { name: "Batterie", style: "ring", showLabel: false, size: 12, accent: "#30D158", color: tc, x: 118, y: 16, w: 36, h: 36 })];
      default: return [];
    }
  };
  S.DIALS = [["ticks", "Repères"], ["numbers", "Chiffres"], ["minimal", "Épuré"]];
  S.FONTS = [
    { id: "default", label: "SF Pro", css: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", sans-serif', swift: ".default" },
    { id: "rounded", label: "SF Pro Rounded", css: 'ui-rounded, "SF Pro Rounded", -apple-system, "Nunito", "Segoe UI", sans-serif', swift: ".rounded" },
    { id: "serif", label: "New York", css: 'ui-serif, "New York", Georgia, "Times New Roman", serif', swift: ".serif" },
    { id: "monospaced", label: "SF Mono", css: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace', swift: ".monospaced" },
  ];
  S.WEIGHTS = [["regular", "Normal", 400], ["medium", "Moyen", 500], ["semibold", "Demi-gras", 600], ["bold", "Gras", 700], ["heavy", "Extra-gras", 800], ["black", "Noir", 900]];
  S.DECORATIONS = [["none", "Aucun"], ["bar", "Trait d’accent"], ["dot", "Point"], ["ring", "Anneau"], ["frame", "Cadre"]];
  S.DATE_STYLES = [["weekday", "Jour et date (mar. 8)"], ["long", "Date longue (8 décembre)"], ["numeric", "Numérique (08/12)"]];

  S.newWidgetSpec = (over = {}) => {
    const base = {
      schema: S.WIDGET_SCHEMA,
      family: "systemSmall",
      content: { kind: "time", eyebrow: "", primary: "Bonne route", secondary: "", showDate: true, dateStyle: "weekday", hour12: false, countdownTarget: "", countdownUnit: "jours", dial: "ticks" },
      style: { font: "rounded", weight: "bold", primarySize: 46, secondarySize: 14, eyebrowSize: 12, textColor: "#FFFFFF", secondaryColor: "#FFFFFF", secondaryOpacity: 0.7, accentColor: "#FF7A45", hAlign: "leading", vAlign: "bottom", decoration: "bar", uppercaseEyebrow: true, inset: 16, offsetX: 0, offsetY: 0, spacing: 0 },
      background: { type: "gradient", color1: "#1D1D24", color2: "#3B2016", angle: 135, imageAssetId: null, imageDim: 0.25 },
      foreground: { imageAssetId: null, fit: "fill", opacity: 1, caption: "", underlay: false, dim: 0, focusX: 0.5, focusY: 0.5, zoom: 1 },
      options: { keepBackgroundInCarPlay: false, contentMarginsDisabled: false },
    };
    return S.normalizeWidget(merge(base, over));
  };
  function merge(a, b) {
    const o = Array.isArray(a) ? [...a] : { ...a };
    Object.keys(b || {}).forEach((k) => {
      o[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k] && typeof a[k] === "object" ? merge(a[k], b[k]) : b[k];
    });
    return o;
  }
  S.merge = merge;

  /* Garantit qu'une spec reste dans les bornes que l'app iOS sait rendre. */
  S.normalizeWidget = (s) => {
    const U = SC.util;
    const n = U.deepClone(s || {});
    n.schema = S.WIDGET_SCHEMA; n.family = "systemSmall";
    const c = (n.content = n.content || {});
    if (!S.WIDGET_KINDS.some((k) => k.id === c.kind)) c.kind = "time";
    if (!S.DIALS.some((d) => d[0] === c.dial)) c.dial = "ticks";
    ["eyebrow", "primary", "secondary", "countdownUnit"].forEach((k) => { c[k] = String(c[k] == null ? "" : c[k]).slice(0, 60); });
    const st = (n.style = n.style || {});
    if (!S.FONTS.some((f) => f.id === st.font)) st.font = "default";
    if (!S.WEIGHTS.some((w) => w[0] === st.weight)) st.weight = "bold";
    st.primarySize = U.clamp(+st.primarySize || 44, 16, 76);
    st.secondarySize = U.clamp(+st.secondarySize || 14, 10, 24);
    st.eyebrowSize = U.clamp(+st.eyebrowSize || 12, 9, 18);
    st.secondaryOpacity = U.clamp(st.secondaryOpacity == null ? 0.7 : +st.secondaryOpacity, 0.2, 1);
    ["textColor", "secondaryColor", "accentColor"].forEach((k) => { if (!U.isHex(st[k])) st[k] = "#FFFFFF"; st[k] = st[k].slice(0, 7).toUpperCase(); });
    if (!["leading", "center", "trailing"].includes(st.hAlign)) st.hAlign = "leading";
    if (!["top", "center", "bottom"].includes(st.vAlign)) st.vAlign = "center";
    if (!S.DECORATIONS.some((d) => d[0] === st.decoration)) st.decoration = "none";
    /* Positionnement : marge intérieure, décalage fin, espacement des lignes (mêmes bornes que WidgetStyle en Swift). */
    const nb = (v, d) => (v == null || v === "" || isNaN(+v) ? d : +v);
    st.inset = U.clamp(nb(st.inset, 16), 8, 28);
    st.offsetX = U.clamp(nb(st.offsetX, 0), -24, 24);
    st.offsetY = U.clamp(nb(st.offsetY, 0), -24, 24);
    st.spacing = U.clamp(nb(st.spacing, 0), 0, 12);
    const b = (n.background = n.background || {});
    if (!["solid", "gradient", "image"].includes(b.type)) b.type = "solid";
    ["color1", "color2"].forEach((k) => { if (!U.isHex(b[k])) b[k] = "#1C1C1E"; b[k] = b[k].slice(0, 7).toUpperCase(); });
    b.angle = U.clamp(+b.angle || 0, 0, 360);
    b.imageDim = U.clamp(+b.imageDim || 0, 0, 0.8);
    n.foreground = n.foreground || { imageAssetId: null, fit: "fill", opacity: 1, caption: "" };
    if (!["fill", "fit"].includes(n.foreground.fit)) n.foreground.fit = "fill";
    n.foreground.opacity = U.clamp(n.foreground.opacity == null ? 1 : +n.foreground.opacity, 0.1, 1);
    n.foreground.caption = String(n.foreground.caption || "").slice(0, 40);
    /* Visuel plein cadre derrière le contenu : dessiné comme contenu, donc conservé par CarPlay. */
    n.foreground.underlay = !!n.foreground.underlay;
    n.foreground.dim = U.clamp(+n.foreground.dim || 0, 0, 0.8);
    /* Cadrage : point gardé visible (0 à 1) et zoom (1 à 3). Une même illustration peut ainsi être cadrée différemment dans chaque widget. */
    const num = (v, d) => (v == null || v === "" || isNaN(+v) ? d : +v);
    n.foreground.focusX = U.clamp(num(n.foreground.focusX, 0.5), 0, 1);
    n.foreground.focusY = U.clamp(num(n.foreground.focusY, 0.5), 0, 1);
    n.foreground.zoom = U.clamp(num(n.foreground.zoom, 1), 1, 3);
    n.options = { keepBackgroundInCarPlay: !!(n.options && n.options.keepBackgroundInCarPlay), contentMarginsDisabled: !!(n.options && n.options.contentMarginsDisabled) };
    /* Effets de texte (types classiques) et bordure intérieure (suit la forme du widget, ContainerRelativeShape). */
    st.letterSpacing = U.clamp(nb(st.letterSpacing, 0), -2, 8);
    st.lineHeight = U.clamp(nb(st.lineHeight, 1.05), 0.8, 1.6);
    st.textOpacity = U.clamp(nb(st.textOpacity, 1), 0.2, 1);
    st.textShadow = !!st.textShadow;
    st.shadowColor = U.isHex(st.shadowColor) ? st.shadowColor.slice(0, 7).toUpperCase() : "#000000";
    st.shadowBlur = U.clamp(nb(st.shadowBlur, 4), 0, 16);
    st.outlineWidth = U.clamp(nb(st.outlineWidth, 0), 0, 4);
    st.outlineColor = U.isHex(st.outlineColor) ? st.outlineColor.slice(0, 7).toUpperCase() : "#000000";
    st.borderWidth = U.clamp(nb(st.borderWidth, 0), 0, 8);
    st.borderColor = U.isHex(st.borderColor) ? st.borderColor.slice(0, 7).toUpperCase() : st.accentColor;
    /* Calques : présents pour les types composés ; conservés tels quels sinon (retour possible vers un type à calques). */
    n.layers = (Array.isArray(n.layers) ? n.layers : []).slice(0, S.MAX_LAYERS).map(S.normalizeLayer);
    if (S.isLayered(c.kind) && !n.layers.length) n.layers = S.layerPreset(c.kind, st);
    return n;
  };
})(window.SC);
