/* Studio CarPlay — moteur des thèmes : collections de widgets assortis, générées à partir d'une ou plusieurs illustrations.
   C'est le format des produits « CarPlay dashboards » vendus en ligne : une illustration déclinée en horloge,
   calendrier, compte à rebours… Ici, chaque widget du thème est une création « widget » ordinaire : il s'exporte
   dans le pack .studiocarplay et l'app iOS le rend à l'identique (visuel plein cadre, conservé par CarPlay). */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema, R = SC.widgetRender;
  const T = (SC.themeEngine = {});

  /* ---------- Référentiels ---------- */
  T.ITEMS = [
    { kind: "analog", label: "Horloge", icon: "dial" },
    { kind: "calendar", label: "Calendrier", icon: "month" },
    { kind: "countdown", label: "Compte à rebours", icon: "timer" },
    { kind: "date", label: "Date", icon: "calendar" },
    { kind: "time", label: "Heure", icon: "clock" },
    { kind: "text", label: "Message", icon: "message" },
    { kind: "image", label: "Illustration seule", icon: "image" },
  ];
  T.item = (kind) => T.ITEMS.find((i) => i.kind === kind) || T.ITEMS[0];
  T.CATEGORIES = [["fetes", "Fêtes"], ["saison", "Saisonnier"], ["luxe", "Luxe"], ["sport", "Sport & auto"], ["nature", "Nature & voyage"], ["minimal", "Minimal"], ["perso", "Personnalisé"]];
  T.SPREADS = [["varie", "Variés"], ["panorama", "Panorama"], ["unique", "Une par widget"]];
  T.TEXT_MODES = [["auto", "Automatique"], ["light", "Clair"], ["dark", "Sombre"]];
  T.STATUSES = [["brouillon", "Brouillon", "warn"], ["pret", "Prêt à vendre", "info"], ["publie", "Publié", "ok"]];
  T.status = (id) => T.STATUSES.find((s) => s[0] === id) || T.STATUSES[0];
  T.MODELS = [["unique", "Achat à l’unité"], ["abonnement", "Inclus dans un abonnement"], ["offert", "Offert"], ["sur-mesure", "Création sur mesure (client)"]];
  T.RIGHTS = [
    ["inconnu", "Non vérifiés"],
    ["original", "Illustration originale du studio"],
    ["generee", "Scène générée par le studio"],
    ["licence", "Licence acquise auprès de l’ayant droit"],
    ["libre", "Image libre de droits, usage commercial autorisé"],
    ["ia", "Image générée par IA, conditions d’usage vérifiées"],
  ];

  /* Prochaine occurrence d'une date annuelle (ex. Noël), au format AAAA-MM-JJ. */
  T.nextDate = (m, d) => {
    const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let y = now.getFullYear();
    if (new Date(y, m - 1, d) < today) y++;
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  };

  let seq = 0;
  const key = (kind) => kind + "-" + Date.now().toString(36) + (seq++).toString(36);
  T.newItem = (kind, over = {}) => ({ key: key(kind), kind, on: true, label: "", target: "", text: "", illus: -1, ...over });

  T.newData = (over = {}) => T.normalize({
    tagline: "", category: "fetes", illustrations: [], spread: "varie",
    font: "rounded", weight: "bold", accent: "#FF5A4F", textMode: "auto", minDim: 0.1, decoration: "none",
    items: [
      T.newItem("analog"), T.newItem("calendar"),
      T.newItem("countdown", { label: "Noël", target: T.nextDate(12, 25) }),
      T.newItem("date", { on: false }), T.newItem("time", { on: false }),
      T.newItem("text", { on: false, text: "Bonne route" }), T.newItem("image", { on: false }),
    ],
    widgetIds: {}, generated: {},
    product: {},
    ...over,
  });

  /* Données d'un thème toujours complètes et dans les bornes (thème ancien, importé ou restauré). */
  T.normalize = (d) => {
    const n = U.deepClone(d || {});
    n.tagline = String(n.tagline || "").slice(0, 120);
    if (!T.CATEGORIES.some((c) => c[0] === n.category)) n.category = "perso";
    n.illustrations = (Array.isArray(n.illustrations) ? n.illustrations : []).filter((id) => typeof id === "string").slice(0, 8);
    if (!T.SPREADS.some((s) => s[0] === n.spread)) n.spread = "varie";
    if (!S.FONTS.some((f) => f.id === n.font)) n.font = "rounded";
    if (!S.WEIGHTS.some((w) => w[0] === n.weight)) n.weight = "bold";
    if (!U.isHex(n.accent)) n.accent = "#FF5A4F";
    n.accent = n.accent.slice(0, 7).toUpperCase();
    if (!T.TEXT_MODES.some((m) => m[0] === n.textMode)) n.textMode = "auto";
    n.minDim = U.clamp(+n.minDim || 0, 0, 0.6);
    if (!S.DECORATIONS.some((x) => x[0] === n.decoration)) n.decoration = "none";
    n.items = (Array.isArray(n.items) ? n.items : []).filter((it) => it && T.ITEMS.some((i) => i.kind === it.kind)).map((it) => ({
      key: String(it.key || key(it.kind)), kind: it.kind, on: it.on !== false,
      label: String(it.label || "").slice(0, 24), target: /^\d{4}-\d{2}-\d{2}$/.test(it.target || "") ? it.target : "",
      text: String(it.text || "").slice(0, 40), illus: Number.isInteger(+it.illus) ? +it.illus : -1,
    })).slice(0, 12);
    n.widgetIds = n.widgetIds && typeof n.widgetIds === "object" ? n.widgetIds : {};
    n.generated = n.generated && typeof n.generated === "object" ? n.generated : {};
    const p = n.product || {};
    n.product = {
      price: String(p.price == null ? "4,99" : p.price).slice(0, 12),
      model: T.MODELS.some((m) => m[0] === p.model) ? p.model : "unique",
      status: T.STATUSES.some((s) => s[0] === p.status) ? p.status : "brouillon",
      description: String(p.description || "").slice(0, 600),
      rights: T.RIGHTS.some((r) => r[0] === p.rights) ? p.rights : "inconnu",
      rightsNote: String(p.rightsNote || "").slice(0, 160),
      buyUrl: /^https?:\/\//i.test(p.buyUrl || "") ? String(p.buyUrl).slice(0, 300) : "",
    };
    return n;
  };

  /* Widgets enregistrés du thème, dans l'ordre des emplacements. */
  T.widgets = (theme) => {
    const d = theme.data || {};
    return (d.items || []).filter((it) => it.on).map((it) => SC.store.get("projects", (d.widgetIds || {})[it.key])).filter(Boolean);
  };
  T.isMember = (theme, projectId) => Object.values((theme.data && theme.data.widgetIds) || {}).includes(projectId);
  T.themesOf = (projectId) => SC.store.state.projects.filter((p) => p.kind === "theme" && T.isMember(p, projectId));

  /* ---------- Analyse des illustrations ---------- */
  const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const hex = (r, g, b) => "#" + [r, g, b].map((v) => Math.round(U.clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("").toUpperCase();
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const analysis = new Map();

  T.bitmap = (id) => SC.store.bitmap(id);

  /* Couleurs de l'illustration : dominantes et couleur vive pour l'accent. */
  T.palette = async (assetId) => {
    if (analysis.has(assetId)) return analysis.get(assetId);
    const job = (async () => {
      const bmp = await T.bitmap(assetId);
      if (!bmp) return null;
      const N = 48, c = document.createElement("canvas"); c.width = c.height = N;
      const x = c.getContext("2d", { willReadFrequently: true });
      R.drawImage(x, bmp, 0, 0, N, N, "fill");
      const d = x.getImageData(0, 0, N, N).data, buckets = new Map();
      for (let i = 0; i < d.length; i += 4) {
        const k = ((d[i] >> 5) << 6) | ((d[i + 1] >> 5) << 3) | (d[i + 2] >> 5);
        const o = buckets.get(k) || { n: 0, r: 0, g: 0, b: 0 };
        o.n++; o.r += d[i]; o.g += d[i + 1]; o.b += d[i + 2]; buckets.set(k, o);
      }
      const cols = [...buckets.values()].map((o) => {
        const r = o.r / o.n, g = o.g / o.n, b = o.b / o.n, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        return { hex: hex(r, g, b), n: o.n, sat: mx ? (mx - mn) / mx : 0, val: mx / 255 };
      }).sort((a, b) => b.n - a.n);
      const vivid = cols.filter((c) => c.sat > 0.35 && c.val > 0.5).sort((a, b) => b.sat * b.val * Math.sqrt(b.n) - a.sat * a.val * Math.sqrt(a.n));
      const dom = cols.slice(0, 5).map((c) => c.hex);
      return { dominant: dom, accent: vivid.length ? vivid[0].hex : "#FFFFFF", bg1: U.mix(dom[0] || "#202024", "#000000", 0.55).toUpperCase(), bg2: U.mix(dom[1] || dom[0] || "#303036", "#000000", 0.3).toUpperCase() };
    })();
    analysis.set(assetId, job);
    return job;
  };
  T.forget = (assetId) => analysis.delete(assetId);

  /* Luminance de la zone où se trouve le texte, avec le cadrage du widget. */
  const sample = (bmp, fg, y0, y1) => {
    const N = 40, c = document.createElement("canvas"); c.width = c.height = N;
    const x = c.getContext("2d", { willReadFrequently: true });
    R.drawImage(x, bmp, 0, 0, N, N, "fill", fg);
    const top = Math.floor(N * y0), h = Math.max(1, Math.ceil(N * (y1 - y0)));
    const d = x.getImageData(0, top, N, Math.min(h, N - top)).data, px = [];
    for (let i = 0; i < d.length; i += 4) px.push({ l: lum(d[i], d[i + 1], d[i + 2]), r: d[i], g: d[i + 1], b: d[i + 2] });
    px.sort((a, b) => a.l - b.l);
    const at = (q) => px[Math.min(px.length - 1, Math.floor(px.length * q))];
    return { lo: at(0.2), mid: at(0.5), hi: at(0.8) };
  };
  const dimmed = (p, a) => lum(p.r * (1 - a), p.g * (1 - a), p.b * (1 - a));
  const LIGHT = "#FFFFFF", DARK = "#121214", TARGET = 4.5;
  const ZONE = { analog: [0.1, 0.9], calendar: [0.08, 0.92], countdown: [0.45, 1], date: [0.45, 1], time: [0.5, 1], text: [0.5, 1] };

  /* Choisit la couleur du texte et l'assombrissement du visuel pour atteindre un contraste de 4,5:1 (WCAG AA). */
  const legible = (spec, bmp, d) => {
    const z = ZONE[spec.content.kind] || [0, 1], s = sample(bmp, spec.foreground, z[0], z[1]);
    let need = null;
    for (let a = d.minDim; a <= 0.701; a += 0.05) { if (ratio(1, dimmed(s.hi, a)) >= TARGET) { need = U.round(a, 2); break; } }
    const darkOk = ratio(lum(18, 18, 20), lum(s.lo.r, s.lo.g, s.lo.b)) >= TARGET;
    let mode = d.textMode;
    if (mode === "auto") mode = need != null && need <= 0.5 ? "light" : darkOk ? "dark" : "light";
    let dim, text, r;
    if (mode === "dark") { dim = 0; text = DARK; r = ratio(lum(18, 18, 20), lum(s.lo.r, s.lo.g, s.lo.b)); }
    else { dim = need == null ? 0.7 : need; text = LIGHT; r = ratio(1, dimmed(s.hi, dim)); }
    spec.foreground.dim = dim;
    Object.assign(spec.style, { textColor: text, secondaryColor: text, secondaryOpacity: 0.85 });
    /* Accent lisible sur la zone : éclairci (texte clair) ou assombri (texte sombre) si besoin */
    const ref = mode === "dark" ? lum(s.mid.r, s.mid.g, s.mid.b) : dimmed(s.mid, dim);
    let ac = spec.style.accentColor;
    for (let i = 0; i < 6 && ratio(U.luminance(ac), ref) < 3; i++) ac = U.mix(ac, mode === "dark" ? "#000000" : "#FFFFFF", 0.25).toUpperCase();
    spec.style.accentColor = ac;
    return { ratio: r, mode };
  };

  /* ---------- Génération des widgets ---------- */
  const BASE = {
    analog: { content: { kind: "analog", dial: "ticks", showDate: false, eyebrow: "" }, style: { hAlign: "center", vAlign: "center", secondarySize: 12 } },
    calendar: { content: { kind: "calendar", eyebrow: "" }, style: { hAlign: "center", vAlign: "center", eyebrowSize: 12 } },
    countdown: { content: { kind: "countdown", countdownUnit: "jours" }, style: { hAlign: "leading", vAlign: "bottom", primarySize: 54, secondarySize: 14, eyebrowSize: 12 } },
    date: { content: { kind: "date", eyebrow: "", secondary: "" }, style: { hAlign: "leading", vAlign: "bottom", primarySize: 58, secondarySize: 14 } },
    time: { content: { kind: "time", showDate: true, dateStyle: "weekday", eyebrow: "" }, style: { hAlign: "leading", vAlign: "bottom", primarySize: 44, secondarySize: 14 } },
    text: { content: { kind: "text", eyebrow: "", secondary: "" }, style: { hAlign: "leading", vAlign: "bottom", primarySize: 30, secondarySize: 13 } },
    image: { content: { kind: "image" }, foreground: { fit: "fill", caption: "" }, options: { contentMarginsDisabled: true } },
  };
  const VARIED = [{ x: 0.5, y: 0.5, z: 1 }, { x: 0.22, y: 0.4, z: 1.5 }, { x: 0.78, y: 0.42, z: 1.5 }, { x: 0.5, y: 0.78, z: 1.4 }, { x: 0.3, y: 0.7, z: 1.75 }, { x: 0.72, y: 0.25, z: 1.7 }, { x: 0.5, y: 0.3, z: 1.25 }];

  const illusFor = (d, it, i) => {
    const L = d.illustrations;
    if (!L.length) return null;
    if (it.illus >= 0 && it.illus < L.length) return L[it.illus];
    if (d.spread === "panorama" && i < 3) return L[0];
    return L[i % L.length];
  };
  const framing = (d, it, i, count, bmp) => {
    if (it.illus >= 0 || d.spread === "unique") return { x: 0.5, y: 0.5, z: 1 };
    if (d.spread === "panorama" && i < 3) {
      const N = Math.min(count, 3);
      if (N < 2 || !bmp) return { x: 0.5, y: 0.5, z: 1 };
      /* Chaque emplacement montre 1/N de la largeur : zoom N / (largeur / hauteur), point de cadrage i / (N - 1) */
      return { x: i / (N - 1), y: 0.5, z: U.clamp(N / (bmp.width / bmp.height), 1, 3) };
    }
    const k = d.illustrations.length > 1 ? Math.floor(i / d.illustrations.length) : i;
    return VARIED[k % VARIED.length];
  };
  const contentFor = (it) => {
    if (it.kind === "countdown") return { eyebrow: it.label || "Événement", countdownTarget: it.target || "" };
    if (it.kind === "text") return { primary: it.text || "Bonne route" };
    if (it.kind === "time" || it.kind === "date") return it.label ? { eyebrow: it.label } : {};
    return {};
  };

  /* Specs de tous les widgets actifs (sans rien enregistrer) : sert à l'aperçu en direct et à l'enregistrement. */
  T.specs = async (theme) => {
    const d = theme.data, on = d.items.filter((it) => it.on), out = [];
    for (let i = 0; i < on.length; i++) {
      const it = on[i], assetId = illusFor(d, it, i);
      const bmp = assetId ? await T.bitmap(assetId) : null;
      const pal = assetId ? await T.palette(assetId) : null;
      const fr = framing(d, it, i, on.length, bmp);
      const decorated = !["analog", "calendar", "image"].includes(it.kind);
      const spec = S.newWidgetSpec(S.merge(S.merge({}, BASE[it.kind]), {
        content: contentFor(it),
        style: { font: d.font, weight: d.weight, accentColor: d.accent, decoration: decorated ? d.decoration : "none", uppercaseEyebrow: true },
        background: pal ? { type: "gradient", color1: pal.bg1, color2: pal.bg2, angle: 160 } : { type: "gradient", color1: "#1C1C22", color2: "#2C2C34", angle: 160 },
        foreground: { imageAssetId: bmp ? assetId : null, underlay: it.kind !== "image" && !!bmp, focusX: fr.x, focusY: fr.y, zoom: fr.z, opacity: 1 },
      }));
      let check = null;
      if (it.kind !== "image" && bmp) check = legible(spec, bmp, d);
      else if (it.kind !== "image") check = { ratio: U.contrast(spec.style.textColor, "#1C1C1E"), mode: "light", bare: true };
      out.push({ item: it, spec: S.normalizeWidget(spec), check, label: T.item(it.kind).label });
    }
    return out;
  };

  /* Empreinte d'une spec : détecte les widgets retouchés dans Widget Studio depuis la dernière génération. */
  /* Signature d'une spec normalisée. Les réglages de positionnement ajoutés en 3.2 sont omis quand ils ont leur valeur
     par défaut : les signatures enregistrées avec une version antérieure restent valables (pas de fausse « retouche »). */
  const LATER_DEFAULTS = { inset: 16, offsetX: 0, offsetY: 0, spacing: 0 };
  T.sig = (spec) => {
    const n = S.normalizeWidget(spec);
    Object.entries(LATER_DEFAULTS).forEach(([k, v]) => { if (n.style[k] === v) delete n.style[k]; });
    const s = JSON.stringify(n); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36);
  };
  T.edited = (theme) => {
    const d = theme.data;
    return d.items.filter((it) => it.on).map((it) => ({ it, p: SC.store.get("projects", d.widgetIds[it.key]) }))
      .filter(({ it, p }) => p && d.generated[it.key] && T.sig(p.data.spec) !== d.generated[it.key]);
  };

  /* Crée ou met à jour les widgets du thème. keep : clés des widgets retouchés à conserver tels quels. */
  T.commit = async (theme, generated, { keep = [] } = {}) => {
    const st = SC.store, d = theme.data;
    for (const g of generated) {
      const k = g.item.key, name = `${theme.name} · ${g.item.kind === "countdown" && g.item.label ? g.item.label : g.label}`;
      let p = st.get("projects", d.widgetIds[k]);
      if (p && keep.includes(k)) continue;
      const thumb = await R.thumb(g.spec);
      if (!p) p = { kind: "widget", universeId: null };
      Object.assign(p, { name, clientId: theme.clientId || null, orderId: theme.orderId || null, themeId: theme.id, data: { spec: g.spec }, thumb });
      await st.save("projects", p);
      d.widgetIds[k] = p.id; d.generated[k] = T.sig(g.spec);
    }
    /* Widgets désactivés ou retirés du thème : supprimés (ils ont été générés par le thème) */
    const active = new Set(d.items.filter((it) => it.on).map((it) => it.key));
    for (const [k, id] of Object.entries(d.widgetIds)) {
      if (active.has(k)) continue;
      if (st.get("projects", id)) await st.remove("projects", id);
      delete d.widgetIds[k]; delete d.generated[k];
    }
  };

  /* ---------- Contrôles avant publication ---------- */
  T.checks = (theme, generated) => {
    const d = theme.data, out = [], st = SC.store;
    const add = (tone, text) => out.push({ tone, text });
    const on = d.items.filter((it) => it.on);
    if (!d.illustrations.length) add("warn", "Aucune illustration : dans CarPlay, les widgets n’afficheront que le texte, sur le fond choisi par le conducteur.");
    else add("ok", `${U.plural(d.illustrations.length, "illustration", "illustrations")}, dessinée${d.illustrations.length > 1 ? "s" : ""} comme contenu : visible${d.illustrations.length > 1 ? "s" : ""} dans CarPlay.`);
    if (!on.length) add("danger", "Aucun widget actif.");
    else if (on.length < 3) add("warn", `${U.plural(on.length, "widget", "widgets")} : prévoyez-en au moins 3 pour remplir les emplacements de la page Widgets.`);
    else add("ok", `${on.length} widgets, attribués dans l’ordre aux emplacements de l’app.`);
    on.filter((it) => it.kind === "countdown").forEach((it) => {
      const n = R.daysTo(it.target);
      if (n == null) add("danger", `Compte à rebours « ${it.label || "Événement"} » sans date cible.`);
      else if (n < 0) add("warn", `Compte à rebours « ${it.label || "Événement"} » : date dépassée.`);
    });
    const weak = (generated || []).filter((g) => g.check && g.check.ratio < TARGET);
    if (weak.length) add("warn", `Contraste du texte inférieur à 4,5:1 : ${weak.map((g) => g.label).join(", ")}. Choisissez une zone plus calme ou une autre couleur de texte.`);
    else if ((generated || []).some((g) => g.check)) add("ok", "Texte lisible sur l’illustration (contraste de 4,5:1 au moins).");
    const generatedOnly = d.illustrations.every((id) => (st.get("assets", id) || {}).generated);
    if (d.product.rights === "inconnu") add("danger", "Droits sur les illustrations non vérifiés. Un personnage, un logo ou une marque ne peut être vendu qu’avec l’accord de l’ayant droit.");
    else if (d.product.rights === "generee" && !generatedOnly) add("warn", "Droits indiqués « scène générée », mais une illustration a été importée : précisez son origine.");
    else add("ok", "Origine des illustrations renseignée.");
    if (d.product.model === "unique" && !/\d/.test(d.product.price)) add("warn", "Prix à renseigner.");
    if (!d.product.buyUrl && !st.settings().appLink) add("warn", "Aucun lien d’achat ni lien de l’app : la page de vente n’aura pas de bouton.");
    return out;
  };
  T.blocking = (checks) => checks.some((c) => c.tone === "danger");

  /* ---------- Scènes générées (illustrations originales, sans droits de tiers) ---------- */
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  T.rng = rng;
  const vgrad = (x, h, stops) => { const g = x.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
  const stars = (x, w, h, r, n, maxY) => { for (let i = 0; i < n; i++) { x.globalAlpha = 0.3 + r() * 0.7; x.fillStyle = "#FFFFFF"; x.beginPath(); x.arc(r() * w, r() * h * maxY, 0.6 + r() * 1.6, 0, 7); x.fill(); } x.globalAlpha = 1; };
  const ridge = (x, w, h, r, base, amp, color, steps = 14) => {
    x.fillStyle = color; x.beginPath(); x.moveTo(0, h);
    for (let i = 0; i <= steps; i++) x.lineTo((w * i) / steps, h * base - r() * h * amp);
    x.lineTo(w, h); x.closePath(); x.fill();
  };
  const hills = (x, w, h, base, amp, phase, color) => {
    x.fillStyle = color; x.beginPath(); x.moveTo(0, h);
    for (let i = 0; i <= 64; i++) { const t = i / 64; x.lineTo(w * t, h * base - Math.sin(t * Math.PI * 2 + phase) * h * amp - Math.sin(t * 9 + phase * 2) * h * amp * 0.25); }
    x.lineTo(w, h); x.closePath(); x.fill();
  };
  const pine = (x, cx, by, ht, color) => {
    x.fillStyle = color;
    for (let k = 0; k < 3; k++) { const top = by - ht + k * ht * 0.22, wd = ht * (0.26 + k * 0.1); x.beginPath(); x.moveTo(cx, top); x.lineTo(cx - wd, top + ht * 0.42); x.lineTo(cx + wd, top + ht * 0.42); x.closePath(); x.fill(); }
    x.fillRect(cx - ht * 0.03, by - ht * 0.18, ht * 0.06, ht * 0.18);
  };

  T.SCENES = [
    { id: "hiver", name: "Nuit d’hiver", category: "fetes", accent: "#FF5A4F", tagline: "Horloge, calendrier et compte à rebours sous la neige",
      draw(x, w, h, r) {
        x.fillStyle = vgrad(x, h, [[0, "#081530"], [0.55, "#1B3A6E"], [0.85, "#5F82BF"]]); x.fillRect(0, 0, w, h);
        stars(x, w, h, r, 160, 0.55);
        const mx = w * 0.78, my = h * 0.22, mr = h * 0.075, glow = x.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 4);
        glow.addColorStop(0, "rgba(255,248,220,.45)"); glow.addColorStop(1, "rgba(255,248,220,0)");
        x.fillStyle = glow; x.fillRect(0, 0, w, h); x.fillStyle = "#F7F2DE"; x.beginPath(); x.arc(mx, my, mr, 0, 7); x.fill();
        hills(x, w, h, 0.7, 0.05, 0.6, "#A9C3E8");
        for (let i = 0; i < 9; i++) pine(x, w * (0.05 + r() * 0.9), h * (0.72 + r() * 0.04), h * (0.16 + r() * 0.08), "#183253");
        hills(x, w, h, 0.84, 0.035, 2.1, "#E6EFFC");
        for (let i = 0; i < 6; i++) pine(x, w * (0.04 + r() * 0.92), h * (0.88 + r() * 0.03), h * (0.22 + r() * 0.1), "#0C1E33");
        for (let i = 0; i < 260; i++) { x.globalAlpha = 0.35 + r() * 0.6; x.fillStyle = "#FFFFFF"; x.beginPath(); x.arc(r() * w, r() * h, 1 + r() * 2.6, 0, 7); x.fill(); }
        x.globalAlpha = 1;
      } },
    { id: "retro", name: "Coucher de soleil rétro", category: "perso", accent: "#FF3FA4", tagline: "Soleil couchant et grille néon, ambiance années 80",
      draw(x, w, h, r) {
        const hz = h * 0.62, sky = vgrad(x, hz, [[0, "#1B0B3A"], [0.45, "#7A1E6C"], [0.8, "#FF6A3D"], [1, "#FFC15E"]]);
        x.fillStyle = sky; x.fillRect(0, 0, w, hz);
        stars(x, w, hz, r, 70, 0.5);
        const sr = h * 0.24, sun = x.createLinearGradient(0, hz - sr, 0, hz);
        sun.addColorStop(0, "#FFE66B"); sun.addColorStop(1, "#FF4F7B");
        x.fillStyle = sun; x.beginPath(); x.arc(w / 2, hz - sr * 0.1, sr, Math.PI, 0); x.fill();
        x.fillStyle = sky; for (let i = 0; i < 6; i++) { const y = hz - sr * 0.1 - sr * (0.08 + i * 0.13); x.fillRect(w / 2 - sr, y, sr * 2, 3 + i * 1.6); }
        ridge(x, w, h, r, 0.62, 0.12, "#2A0E3F", 18);
        x.fillStyle = vgrad(x, h, [[0.62, "#2A0A3C"], [1, "#0B0216"]]); x.fillRect(0, hz, w, h - hz);
        x.strokeStyle = "rgba(255,63,164,.75)"; x.lineWidth = 2;
        for (let i = 1; i < 14; i++) { const t = i / 14, y = hz + (h - hz) * t * t; x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
        for (let i = -12; i <= 12; i++) { x.beginPath(); x.moveTo(w / 2 + i * w * 0.012, hz); x.lineTo(w / 2 + i * w * 0.11, h); x.stroke(); }
      } },
    { id: "aurore", name: "Aurore boréale", category: "nature", accent: "#3DFFB0", tagline: "Voiles d’aurore au-dessus des sommets",
      draw(x, w, h, r) {
        x.fillStyle = vgrad(x, h, [[0, "#020814"], [0.7, "#062A3D"], [1, "#0A3B4A"]]); x.fillRect(0, 0, w, h);
        stars(x, w, h, r, 180, 0.7);
        x.globalCompositeOperation = "lighter";
        [["61,255,176", 0.32, 0.9], ["80,200,255", 0.24, 2.4], ["190,110,255", 0.18, 4.1]].forEach(([c, base, ph]) => {
          for (let px = 0; px < w; px += 3) {
            const t = px / w, y = h * (base + Math.sin(t * 5 + ph) * 0.07 + Math.sin(t * 13 + ph) * 0.02), len = h * (0.18 + Math.sin(t * 7 + ph) * 0.08);
            const g = x.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.35, `rgba(${c},.28)`); g.addColorStop(1, `rgba(${c},0)`);
            x.fillStyle = g; x.fillRect(px, y, 3, len);
          }
        });
        x.globalCompositeOperation = "source-over";
        ridge(x, w, h, r, 0.8, 0.2, "#0B2230", 12);
        ridge(x, w, h, r, 0.9, 0.12, "#04131C", 16);
      } },
    { id: "luxe", name: "Or et carbone", category: "luxe", accent: "#D4AF37", tagline: "Fibre de carbone et filets dorés",
      draw(x, w, h) {
        x.fillStyle = "#0B0B0C"; x.fillRect(0, 0, w, h);
        const c = 18;
        for (let j = 0; j * c < h; j++) for (let i = 0; i * c < w; i++) {
          const hor = (i + j) % 2 === 0, g = hor ? x.createLinearGradient(i * c, 0, i * c + c, 0) : x.createLinearGradient(0, j * c, 0, j * c + c);
          g.addColorStop(0, "#1C1C1F"); g.addColorStop(0.5, "#101012"); g.addColorStop(1, "#19191B");
          x.fillStyle = g; x.fillRect(i * c, j * c, c - 1, c - 1);
        }
        const gold = x.createLinearGradient(0, 0, w, h); gold.addColorStop(0, "#8C6A1C"); gold.addColorStop(0.5, "#F3D77A"); gold.addColorStop(1, "#A8812A");
        x.strokeStyle = gold; x.lineWidth = 3;
        for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(w * (0.1 + k * 0.05), h); x.lineTo(w * (0.55 + k * 0.05), 0); x.stroke(); }
        x.lineWidth = 2.5; x.beginPath(); x.arc(w * 0.74, h * 0.5, h * 0.3, 0, 7); x.stroke();
        x.beginPath(); x.arc(w * 0.74, h * 0.5, h * 0.24, 0, 7); x.stroke();
        const v = x.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.7); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.6)");
        x.fillStyle = v; x.fillRect(0, 0, w, h);
      } },
    { id: "dunes", name: "Dunes au crépuscule", category: "nature", accent: "#FFB36B", tagline: "Lumière chaude sur les dunes",
      draw(x, w, h) {
        x.fillStyle = vgrad(x, h, [[0, "#3B2A7A"], [0.45, "#C2577A"], [0.7, "#FF8E5E"], [0.85, "#FFC98B"]]); x.fillRect(0, 0, w, h);
        x.fillStyle = "#FFE2A8"; x.beginPath(); x.arc(w * 0.3, h * 0.55, h * 0.11, 0, 7); x.fill();
        hills(x, w, h, 0.68, 0.06, 0.2, "#E08A4F");
        hills(x, w, h, 0.78, 0.07, 1.8, "#C2643A");
        hills(x, w, h, 0.9, 0.06, 3.3, "#8E4127");
      } },
  ];
  T.scene = (id) => T.SCENES.find((s) => s.id === id) || T.SCENES[0];

  /* Dessine une scène en 1600 × 900 et l'ajoute aux ressources. */
  T.createScene = async (id) => {
    const sc = T.scene(id), w = 1600, h = 900, c = document.createElement("canvas");
    c.width = w; c.height = h;
    sc.draw(c.getContext("2d"), w, h, rng(id.length * 7919 + 17));
    const blob = await U.canvasToBlob(c, "image/png");
    return SC.store.save("assets", { kind: "resource", tag: "ressource", name: `Scène · ${sc.name}.png`, mime: "image/png", size: blob.size, w, h, blob, clientId: null, orderId: null, templateId: null, generated: true });
  };

  /* ---------- Visuels de vente ---------- */
  const FONT = () => S.FONTS[0].css;
  const backdrop = async (x, theme, W, H) => {
    const d = theme.data, bmp = d.illustrations[0] ? await T.bitmap(d.illustrations[0]) : null;
    if (bmp) {
      x.save(); if ("filter" in x) x.filter = "blur(28px) saturate(1.1)";
      R.drawImage(x, bmp, -60, -60, W + 120, H + 120, "fill"); x.restore();
      x.fillStyle = "rgba(8,8,10,.58)"; x.fillRect(0, 0, W, H);
    } else { x.fillStyle = vgrad(x, H, [[0, "#141418"], [1, "#050506"]]); x.fillRect(0, 0, W, H); }
    const v = x.createLinearGradient(0, 0, 0, H); v.addColorStop(0, "rgba(0,0,0,.35)"); v.addColorStop(0.5, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.55)");
    x.fillStyle = v; x.fillRect(0, 0, W, H);
  };
  const widgetCanvases = (generated, scale) => Promise.all(generated.map(async (g) => { const c = document.createElement("canvas"); await R.render(c, g.spec, { context: "carplay", appearance: "dark", scale, showBounds: false }); return c; }));
  const shadowed = (x, c, X, Y, size) => { x.save(); x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = size * 0.12; x.shadowOffsetY = size * 0.05; x.drawImage(c, X, Y, size, size); x.restore(); };
  const fitText = (x, text, weight, size, maxW) => { let s = size; x.font = `${weight} ${s}px ${FONT()}`; while (s > 12 && x.measureText(text).width > maxW) { s -= 2; x.font = `${weight} ${s}px ${FONT()}`; } return s; };

  /* Couverture 1600 × 1000 : titre et premiers widgets tels qu'affichés dans CarPlay. */
  T.cover = async (theme, generated, { W = 1600, H = 1000 } = {}) => {
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), k = W / 1600, d = theme.data;
    await backdrop(x, theme, W, H);
    x.fillStyle = "#FFFFFF"; x.textBaseline = "alphabetic";
    fitText(x, theme.name, 700, 76 * k, W - 190 * k); x.fillText(theme.name, 96 * k, 170 * k);
    if (d.tagline) { x.globalAlpha = 0.78; fitText(x, d.tagline, 500, 32 * k, W - 190 * k); x.fillText(d.tagline, 96 * k, 222 * k); x.globalAlpha = 1; }
    const list = generated.slice(0, 4), n = list.length;
    if (n) {
      const size = (n <= 3 ? 380 : 320) * k, gap = 40 * k, total = n * size + (n - 1) * gap, y0 = 300 * k + (560 * k - size) / 2;
      const cv = await widgetCanvases(list, Math.max(2, Math.round(size / 170)));
      cv.forEach((wc, i) => shadowed(x, wc, (W - total) / 2 + i * (size + gap), y0, size));
    }
    x.globalAlpha = 0.66; x.font = `500 ${24 * k}px ${FONT()}`; x.textAlign = "left";
    x.fillText("Widgets pour CarPlay · iPhone sous iOS 26 ou ultérieur", 96 * k, H - 64 * k);
    x.textAlign = "right"; x.fillText(SC.store.settings().studioName, W - 96 * k, H - 64 * k);
    x.globalAlpha = 1;
    return c;
  };

  /* Visuel vertical 1080 × 1920 pour les réseaux sociaux. */
  T.story = async (theme, generated) => {
    const W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), d = theme.data;
    await backdrop(x, theme, W, H);
    x.fillStyle = "#FFFFFF"; x.textAlign = "center";
    fitText(x, theme.name, 800, 92, W - 140); x.fillText(theme.name, W / 2, 250);
    if (d.tagline) { x.globalAlpha = 0.8; fitText(x, d.tagline, 500, 38, W - 160); x.fillText(d.tagline, W / 2, 316); x.globalAlpha = 1; }
    const list = generated.slice(0, 4), size = 430, gap = 50;
    const cv = await widgetCanvases(list, 3);
    const rows = Math.ceil(list.length / 2), top = 420 + (2 - rows) * (size + gap) / 2;
    cv.forEach((wc, i) => {
      const row = Math.floor(i / 2), inRow = Math.min(2, list.length - row * 2), col = i % 2;
      const total = inRow * size + (inRow - 1) * gap;
      shadowed(x, wc, (W - total) / 2 + col * (size + gap), top + row * (size + gap), size);
    });
    x.font = `700 44px ${FONT()}`; x.fillText("Pour votre CarPlay", W / 2, 1530);
    x.globalAlpha = 0.8; x.font = `500 32px ${FONT()}`;
    x.fillText("Ajoutez les widgets depuis votre iPhone :", W / 2, 1592);
    x.fillText("Réglages › Général › CarPlay › Widgets", W / 2, 1640);
    if (d.product.model === "unique" && /\d/.test(d.product.price)) { x.globalAlpha = 1; x.font = `800 56px ${FONT()}`; x.fillText(`${d.product.price} €`, W / 2, 1750); }
    x.globalAlpha = 0.55; x.font = `500 24px ${FONT()}`;
    x.fillText("iOS 26 ou ultérieur · CarPlay est une marque d’Apple Inc.", W / 2, H - 70);
    x.globalAlpha = 1;
    return c;
  };

  /* ---------- Page de vente (HTML autonome, images intégrées) ---------- */
  const DESCS = {
    analog: "Horloge à aiguilles, mise à jour chaque minute.",
    calendar: "Calendrier du mois, jour actuel mis en avant, recalculé à minuit.",
    countdown: "Compte à rebours en jours jusqu’à la date de l’événement.",
    date: "Jour et date en grand.",
    time: "Heure numérique et date.",
    text: "Message personnel, toujours visible.",
    image: "L’illustration seule, bord à bord.",
  };
  T.salesPage = async (theme, generated, { cover, renders }) => {
    const d = theme.data, p = d.product, st = SC.store.settings(), e = U.esc;
    const link = p.buyUrl || st.appLink;
    const priceTxt = p.model === "offert" ? "Offert" : p.model === "abonnement" ? "Inclus dans l’abonnement" : p.model === "sur-mesure" ? "Sur devis" : /\d/.test(p.price) ? `${e(p.price)} €` : "";
    const cta = link ? `<a class="cta" href="${e(link)}" rel="noopener">${p.model === "offert" ? "Obtenir le thème" : "Acheter le thème"}</a>` : `<span class="cta off">Bientôt disponible</span>`;
    const items = generated.map((g, i) => `<figure><img src="${renders[i]}" alt="${e(g.label)}"><figcaption><b>${e(g.item.kind === "countdown" && g.item.label ? `${g.label} · ${g.item.label}` : g.label)}</b><span>${e(DESCS[g.item.kind] || "")}</span></figcaption></figure>`).join("");
    const faq = [
      ["Faut-il installer une app ?", `Oui. Les widgets sont fournis par l’app ${e(st.appName)} sur votre iPhone : vous y ouvrez le fichier du thème, puis vous ajoutez les widgets à CarPlay.`],
      ["Quels appareils sont compatibles ?", "Un iPhone sous iOS 26 ou ultérieur et un véhicule compatible CarPlay, avec ou sans fil. Le nombre de widgets visibles en même temps dépend de l’écran du véhicule."],
      ["Le thème change-t-il le fond d’écran ou les icônes de CarPlay ?", "Non. Apple ne permet pas de modifier le fond d’écran, les icônes ou les apps de CarPlay. Le thème habille la page Widgets ; le fond de CarPlay reste celui choisi parmi ceux d’Apple."],
      ["Les widgets sont-ils à jour ?", "L’heure avance chaque minute, le calendrier et le compte à rebours se mettent à jour chaque jour. Un widget n’affiche ni la vitesse, ni le guidage, ni les données du véhicule."],
      ["Puis-je les utiliser sur mon iPhone ?", "Oui, les mêmes widgets peuvent être ajoutés à l’écran d’accueil de l’iPhone."],
    ].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("");
    return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(theme.name)} · Widgets pour CarPlay</title>
<meta name="description" content="${e(d.tagline || `Thème de widgets pour CarPlay : ${theme.name}`)}">
<style>
:root{color-scheme:dark;--ac:${e(d.accent)}}
*{box-sizing:border-box}body{margin:0;background:#0a0a0c;color:#f4f4f6;font:16px/1.55 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Segoe UI",sans-serif}
main{max-width:1080px;margin:0 auto;padding:40px 22px 60px}
.hero{display:grid;gap:26px}.hero img{width:100%;border-radius:22px;display:block;box-shadow:0 30px 80px rgba(0,0,0,.5)}
h1{font-size:clamp(34px,6vw,58px);line-height:1.05;margin:0;letter-spacing:-.02em}.tag{font-size:19px;color:#b9b9c2;margin:10px 0 0}
.buy{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-top:22px}.price{font-size:26px;font-weight:700}
.cta{display:inline-block;background:var(--ac);color:#0a0a0c;font-weight:700;padding:14px 26px;border-radius:999px;text-decoration:none}.cta.off{background:#2a2a30;color:#9a9aa3}
h2{font-size:26px;margin:56px 0 18px;letter-spacing:-.01em}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:18px}
figure{margin:0;background:#141418;border:1px solid #24242a;border-radius:20px;padding:18px}figure img{width:100%;display:block}
figcaption{display:grid;gap:4px;margin-top:12px}figcaption span{color:#a4a4ad;font-size:14px}
ol{padding-left:22px}ol li{margin:8px 0}.note{background:#141418;border:1px solid #24242a;border-radius:16px;padding:16px 18px;color:#c8c8d0}
details{border-bottom:1px solid #24242a;padding:14px 0}summary{cursor:pointer;font-weight:600}details p{color:#b9b9c2;margin:10px 0 0}
footer{margin-top:60px;color:#7c7c86;font-size:13px}
</style></head><body><main>
<section class="hero"><div><h1>${e(theme.name)}</h1>${d.tagline ? `<p class="tag">${e(d.tagline)}</p>` : ""}
<div class="buy">${priceTxt ? `<span class="price">${priceTxt}</span>` : ""}${cta}</div></div>
<img src="${cover}" alt="Aperçu des widgets du thème ${e(theme.name)}"></section>
${p.description ? `<p class="note" style="margin-top:28px">${e(p.description)}</p>` : ""}
<h2>Inclus dans le thème</h2><div class="grid">${items}</div>
<h2>Installation en 3 étapes</h2>
<ol><li>Installez l’app <b>${e(st.appName)}</b> sur votre iPhone${st.appLink ? ` (<a href="${e(st.appLink)}" style="color:var(--ac)">lien de l’app</a>)` : ""}.</li>
<li>Ouvrez le fichier du thème reçu après l’achat, puis touchez « Appliquer le thème ».</li>
<li>Sur l’iPhone : Réglages › Général › CarPlay › votre véhicule › Widgets, puis ajoutez les widgets « Emplacement 1, 2 et 3 ».</li></ol>
<p class="note">Les illustrations font partie des widgets : elles restent visibles dans CarPlay, qui affiche les widgets en couleur sur sa page Widgets.</p>
<h2>Questions fréquentes</h2>${faq}
<footer>${e(st.studioName)}${st.supportEmail ? ` · <a href="mailto:${e(st.supportEmail)}" style="color:inherit">${e(st.supportEmail)}</a>` : ""}<br>
CarPlay et iPhone sont des marques d’Apple Inc. Ce thème n’est ni développé, ni sponsorisé, ni approuvé par Apple.</footer>
</main></body></html>`;
  };

  /* ---------- Kit complet du thème (ZIP) ---------- */
  const FILE = { analog: "horloge", calendar: "calendrier", countdown: "compte-a-rebours", date: "date", time: "heure", text: "message", image: "illustration" };
  T.renders = async (generated, context = "carplay", scale = 3) => Promise.all(generated.map((g) => R.png(g.spec, { context, appearance: "dark", scale, watermark: false })));
  T.kit = async (theme, generated, widgets) => {
    const base = `theme-${U.slug(theme.name)}`, files = [];
    const pack = await SC.pack.build(widgets, { theme });
    files.push({ name: `${base}/pack/${pack.filename}`, data: pack.blob });
    const cover = await T.cover(theme, generated), story = await T.story(theme, generated);
    const coverBlob = await U.canvasToBlob(cover, "image/png"), storyBlob = await U.canvasToBlob(story, "image/png");
    files.push({ name: `${base}/vente/couverture-1600x1000.png`, data: coverBlob }, { name: `${base}/vente/story-1080x1920.png`, data: storyBlob });
    const iphone = await T.renders(generated, "home"), carplay = await T.renders(generated, "carplay", 2);
    const small = await U.downscale(coverBlob, 1200, "image/jpeg");
    const page = await T.salesPage(theme, generated, { cover: await U.blobToDataURL(small.blob), renders: await Promise.all(carplay.map(U.blobToDataURL)) });
    files.push({ name: `${base}/vente/page-de-vente.html`, data: page });
    generated.forEach((g, i) => {
      const n = String(i + 1).padStart(2, "0");
      files.push({ name: `${base}/widgets/${n}-${FILE[g.item.kind]}-iphone.png`, data: iphone[i] }, { name: `${base}/widgets/${n}-${FILE[g.item.kind]}-carplay.png`, data: carplay[i] });
    });
    files.push({ name: `${base}/LISEZ-MOI.txt`, data: T.readme(theme, generated, pack.filename) });
    return { blob: await SC.zip.create(files), filename: `${base}.zip`, files: files.map((f) => f.name), missing: pack.missing };
  };
  T.readme = (theme, generated, packName) => {
    const d = theme.data, st = SC.store.settings();
    return [
      `THÈME « ${theme.name.toLocaleUpperCase("fr-FR")} » — WIDGETS POUR CARPLAY`,
      d.tagline || "",
      "",
      "CONTENU",
      `- pack/${packName} : le thème, à ouvrir sur l’iPhone avec l’app ${st.appName}. C’est le seul fichier installable.`,
      "- vente/page-de-vente.html : page de présentation autonome, à mettre en ligne ou à envoyer.",
      "- vente/couverture-1600x1000.png : image de couverture (boutique, site).",
      "- vente/story-1080x1920.png : visuel vertical pour les réseaux sociaux.",
      "- widgets/ : rendu de chaque widget, sur iPhone et dans CarPlay (aperçus, non installables).",
      "",
      `WIDGETS (dans l’ordre des emplacements)`,
      ...generated.map((g, i) => `${i + 1}. ${g.label}${g.item.kind === "countdown" && g.item.label ? ` · ${g.item.label} (${g.item.target || "date à définir"})` : ""}`),
      "",
      "INSTALLATION PAR LE CLIENT",
      `1. Installer l’app ${st.appName}${st.appLink ? ` : ${st.appLink}` : ""}.`,
      "2. Ouvrir le fichier .studiocarplay, puis toucher « Appliquer le thème ».",
      "3. iPhone › Réglages › Général › CarPlay › véhicule › Widgets : ajouter « Emplacement 1 », « 2 » et « 3 ».",
      "",
      "LIMITES À ANNONCER",
      "- Le thème habille la page Widgets de CarPlay (iOS 26 ou ultérieur). Le fond d’écran et les icônes de CarPlay ne sont pas modifiables.",
      "- Les widgets n’affichent ni la vitesse, ni le guidage, ni les données du véhicule.",
      "",
      `DROITS SUR LES ILLUSTRATIONS : ${(T.RIGHTS.find((r) => r[0] === d.product.rights) || T.RIGHTS[0])[1]}${d.product.rightsNote ? ` (${d.product.rightsNote})` : ""}`,
      "CarPlay est une marque d’Apple Inc.",
    ].join("\r\n");
  };

  /* Vignette d'un thème pour les listes (JPEG). */
  T.thumb = async (theme, generated) => {
    const c = await T.cover(theme, generated || (await T.specs(theme)), { W: 640, H: 400 });
    return c.toDataURL("image/jpeg", 0.82);
  };

  /* Thème de démonstration : scène « Nuit d'hiver », horloge, calendrier et compte à rebours jusqu'à Noël. */
  T.demo = async () => {
    const st = SC.store, a = await T.createScene("hiver"), sc = T.scene("hiver");
    const theme = { kind: "theme", name: sc.name, clientId: null, orderId: null, universeId: null, thumb: "", demo: true,
      data: T.newData({ tagline: sc.tagline, category: sc.category, accent: sc.accent, illustrations: [a.id], product: { price: "4,99", status: "pret", rights: "generee", description: "Une nuit d’hiver étoilée déclinée en horloge, calendrier et compte à rebours jusqu’à Noël." } }) };
    await st.save("projects", theme);
    const gen = await T.specs(theme);
    await T.commit(theme, gen);
    theme.thumb = await T.thumb(theme, gen);
    await st.save("projects", theme, { touch: false });
    return theme;
  };
})(window.SC);
