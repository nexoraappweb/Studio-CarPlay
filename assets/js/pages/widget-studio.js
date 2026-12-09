/* Studio CarPlay — Widget Studio : éditeur de widgets réellement installables dans CarPlay (WidgetKit systemSmall).
   Chaque réglage correspond à une propriété rendue par l'app iOS (ios/Shared/DesignRenderer.swift). */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema, ui = SC.ui, R = SC.widgetRender;
  const W = { id: null, name: "Nouveau widget", clientId: null, orderId: null, universeId: null, spec: null, hist: [], hi: -1, dirty: false, ctx: "all", appearance: "dark", tint: "#64D2FF", sel: null, sample: false };
  let root = null, timer = null, keyH = null, unloadH = null;

  /* ---------- État et historique ---------- */
  const snap = () => JSON.stringify(W.spec);
  const pushHist = () => {
    const s = snap();
    if (W.hist[W.hi] === s) return;
    W.hist = W.hist.slice(0, W.hi + 1); W.hist.push(s);
    if (W.hist.length > 100) W.hist.shift();
    W.hi = W.hist.length - 1;
    W.dirty = true; updateState();
  };
  const fresh = ({ clientId = null, orderId = null } = {}) => {
    const st = SC.store, o = st.get("orders", orderId);
    clientId = clientId || (o && o.clientId) || null;
    const d = SC.projects.defaults("widget", { clientId });
    const c = st.get("clients", clientId);
    Object.assign(W, { id: null, name: "Nouveau widget" + (c ? " · " + c.name.split(" ")[0] : ""), clientId, orderId, universeId: d.universeId || null, spec: d.data.spec, hist: [], hi: -1, dirty: false });
    pushHist(); W.dirty = false;
  };
  const load = (id) => {
    const p = SC.store.get("projects", id);
    if (!p || p.kind !== "widget") { ui.toast("Widget introuvable", "warn"); return fresh(); }
    Object.assign(W, { id: p.id, name: p.name, clientId: p.clientId, orderId: p.orderId, universeId: p.universeId || null, spec: S.normalizeWidget(p.data.spec), hist: [], hi: -1 });
    pushHist(); W.dirty = false;
  };
  /* Enregistre le travail en cours avant de changer de widget (copie : W peut être remplacé aussitôt). */
  const flushDraft = () => {
    if (!W.dirty || !W.spec) return;
    const copy = { ...W, spec: U.deepClone(W.spec) };
    W.dirty = false;
    save({ silent: true, from: copy }).then(() => ui.toast(copy.id ? `« ${copy.name} » enregistré` : "Brouillon enregistré dans Créations"));
  };
  const prepare = (params) => {
    /* Création supprimée ou données restaurées entre-temps : on repart d'un état propre */
    if (W.id && !SC.store.get("projects", W.id)) Object.assign(W, { id: null, spec: null, dirty: false });
    if (W.clientId && !SC.store.get("clients", W.clientId)) W.clientId = null;
    if (W.orderId && !SC.store.get("orders", W.orderId)) W.orderId = null;
    if (params.id) { if (W.id !== params.id) { flushDraft(); load(params.id); } }
    else if (params.new) {
      flushDraft(); fresh({ clientId: params.client, orderId: params.order });
      /* Arrière-plan envoyé depuis l'éditeur de fonds */
      if (params.bg && SC.store.get("assets", params.bg)) { Object.assign(W.spec.background, { type: "image", imageAssetId: params.bg, imageDim: 0.2 }); pushHist(); }
      SC.router.replaceParams({});
    }
    else if (!W.spec) fresh();
    else if (W.id) SC.router.replaceParams({ id: W.id });
  };

  /* ---------- Enregistrement ---------- */
  async function save({ silent = false, from = W } = {}) {
    const st = SC.store, spec = S.normalizeWidget(from.spec);
    const thumb = await R.thumb(spec);
    const p = (from.id && st.get("projects", from.id)) || { kind: "widget", universeId: null };
    Object.assign(p, { name: (from.name || "").trim() || "Widget", clientId: from.clientId, orderId: from.orderId, universeId: from.universeId || p.universeId || null, data: { spec }, thumb });
    const isNew = !from.id;
    await st.save("projects", p, { log: ["project", `${isNew ? "Widget créé" : "Widget enregistré"} : ${p.name}`] });
    if (from === W) { W.id = p.id; W.dirty = false; if (SC.router.current() === "widget-studio") SC.router.replaceParams({ id: p.id }); updateState(); }
    if (!silent) ui.toast("Widget enregistré");
    return p;
  }
  SC.widgetStudio = { save, state: W };

  /* Univers : pastilles (ordre stable), univers courant signalé. Un clic applique l'univers sans toucher à la structure. */
  const uniRow = () => `<div class="uni-row" role="group" aria-label="Univers graphiques">${S.sortUniverses(SC.store.state.universes).map((u) => `<button class="uni-dot ${u.id === W.universeId ? "on" : ""}" data-uni="${u.id}" style="--c1:${u.bg1};--c2:${u.bg2};--ac:${u.accent}" data-tip="${U.esc(u.name)}" aria-label="Appliquer l’univers ${U.esc(u.name)}" aria-pressed="${u.id === W.universeId}"></button>`).join("")}</div>${W.universeId && SC.store.get("universes", W.universeId) ? `<p class="tiny faint">Univers : ${U.esc(SC.store.get("universes", W.universeId).name)}</p>` : ""}`;
  /* ---------- Contrôles de l'inspecteur ---------- */
  const get = (path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), W.spec);
  const set = (path, v) => { const ks = path.split("."); const last = ks.pop(); ks.reduce((o, k) => (o[k] = o[k] || {}), W.spec)[last] = v; };
  const slider = (label, path, min, max, step = 1, unit = "", mult = 1) => { const v = U.round(get(path) * mult, 2); return `<label class="field"><span>${label}<output>${v}${unit}</output></span><input type="range" data-k="${path}" data-mult="${mult}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`; };
  const color = (label, path) => `<label class="field"><span>${label}</span><div class="color-field"><input type="color" data-k="${path}" value="${get(path)}"><input class="input" data-k="${path}" data-hex value="${get(path)}" maxlength="7"></div></label>`;
  const text = (label, path, ph = "", max = 40) => `<label class="field"><span>${label}</span><input class="input" data-k="${path}" value="${U.esc(get(path) || "")}" placeholder="${U.esc(ph)}" maxlength="${max}"></label>`;
  const select = (label, path, opts) => `<label class="field"><span>${label}</span><select class="select" data-k="${path}" data-struct>${ui.options(opts, get(path))}</select></label>`;
  const seg = (label, path, opts) => `<div class="field"><span class="field-label">${label}</span><div class="seg full">${opts.map(([v, l, ic]) => `<button type="button" data-set="${path}" data-v="${v}" class="${String(get(path)) === String(v) ? "on" : ""}" ${ic ? `aria-label="${U.esc(l)}" data-tip="${U.esc(l)}"` : ""}>${ic ? U.icon(ic, "sm") : U.esc(l)}</button>`).join("")}</div></div>`;
  const toggle = (label, path, hint = "") => `<label class="switch"><span>${label}${hint ? `<br><span class="tiny faint">${hint}</span>` : ""}</span><input type="checkbox" data-k="${path}" data-struct ${get(path) ? "checked" : ""}></label>`;

  const imageField = (label, path, hint) => {
    const id = get(path), a = id && SC.store.get("assets", id);
    return `<div class="field"><span class="field-label">${label}</span>
      ${a ? `<div class="img-field"><img src="${SC.store.url(a)}" alt=""><div class="grow"><div class="small ellipsis" title="${U.esc(a.name)}">${U.esc(a.name)}</div><div class="tiny faint">${a.w ? a.w + "×" + a.h + " px" : ""}</div></div><button class="icon-btn sm" data-img-clear="${path}" aria-label="Retirer l’image">${U.icon("x", "sm")}</button></div>` : ""}
      <div class="row wrap"><button class="btn sm" data-img-import="${path}">${U.icon("upload")}Importer</button><button class="btn sm ghost" data-img-pick="${path}">${U.icon("library")}Bibliothèque</button></div>
      ${hint ? `<span class="hint">${hint}</span>` : ""}</div>`;
  };

  /* Point de cadrage et zoom du visuel (rendu identique dans l'app iOS) */
  const framing = () => get("foreground.imageAssetId") ? slider("Cadrage horizontal", "foreground.focusX", 0, 100, 1, " %", 100) + slider("Cadrage vertical", "foreground.focusY", 0, 100, 1, " %", 100) + slider("Zoom", "foreground.zoom", 100, 300, 5, " %", 100) : "";

  /* ---------- Calques ---------- */
  const layered = () => S.isLayered(W.spec.content.kind);
  const LI = () => (W.spec.layers || []).findIndex((l) => l.id === W.sel);
  const selLayer = () => (W.spec.layers || [])[LI()] || null;
  const TYPE_ICON = Object.fromEntries(S.LAYER_TYPES.map(([t, , ic]) => [t, ic]));
  const layerList = () => {
    const L = W.spec.layers || [];
    return `<section class="insp-sec" data-layers><h4>Calques <span class="faint num">${L.length}/${S.MAX_LAYERS}</span><button type="button" class="btn sm insp-reset" data-ly-add ${L.length >= S.MAX_LAYERS ? "disabled" : ""}>${U.icon("plus", "sm")}Ajouter</button></h4>
      <p class="tiny faint mb-14">Le premier de la liste est au premier plan. Cliquez un calque dans l’aperçu pour le sélectionner, glissez-le pour le déplacer, tirez un coin pour le redimensionner. Flèches : déplacer de 1 pt (Maj : 5 pt).</p>
      <div class="ly-list" role="listbox" aria-label="Calques du widget">${L.map((l, i) => i).reverse().map((i) => { const l = L[i]; return `<div class="ly-row ${l.id === W.sel ? "on" : ""} ${l.hidden ? "off" : ""}" data-ly-pick="${l.id}" role="option" aria-selected="${l.id === W.sel}" tabindex="0">
        ${U.icon(TYPE_ICON[l.type] || "layers", "sm")}<span class="grow ellipsis" title="${U.esc(l.name)}">${U.esc(l.name)}</span>
        <button type="button" class="icon-btn sm" data-ly-vis="${l.id}" aria-label="${l.hidden ? "Afficher" : "Masquer"} ${U.esc(l.name)}">${U.icon(l.hidden ? "eyeOff" : "eye", "sm")}</button>
        <button type="button" class="icon-btn sm ${l.locked ? "active" : ""}" data-ly-lock="${l.id}" aria-label="${l.locked ? "Déverrouiller" : "Verrouiller"} ${U.esc(l.name)}">${U.icon(l.locked ? "lock" : "unlock", "sm")}</button></div>`; }).join("") || `<p class="small faint">Aucun calque.</p>`}</div>
      ${selLayer() ? `<div class="row wrap ly-tools mt-8">
        <button type="button" class="icon-btn sm" data-ly-do="up" aria-label="Monter d’un plan" data-tip="Monter">${U.icon("up", "sm")}</button>
        <button type="button" class="icon-btn sm" data-ly-do="down" aria-label="Descendre d’un plan" data-tip="Descendre">${U.icon("down", "sm")}</button>
        <button type="button" class="icon-btn sm" data-ly-do="dup" aria-label="Dupliquer le calque" data-tip="Dupliquer (⌘D)">${U.icon("copy", "sm")}</button>
        <button type="button" class="icon-btn sm" data-ly-do="rename" aria-label="Renommer le calque" data-tip="Renommer">${U.icon("edit", "sm")}</button>
        <button type="button" class="icon-btn sm danger" data-ly-do="del" aria-label="Supprimer le calque" data-tip="Supprimer (⌫)">${U.icon("trash", "sm")}</button></div>` : ""}
    </section>`;
  };
  const layerProps = () => {
    const l = selLayer(); if (!l) return `<section class="insp-sec"><p class="small faint">Sélectionnez un calque pour modifier ses propriétés.</p></section>`;
    const i = LI(), k = (p) => `layers.${i}.${p}`;
    const fonts = S.FONTS.map((f) => [f.id, f.label]), weights = S.WEIGHTS.map((w) => [w[0], w[1]]);
    const align = seg("Alignement", k("align"), [["leading", "Gauche", "left"], ["center", "Centre", "menu"], ["trailing", "Droite", "right"]]);
    let body = "";
    if (l.type === "text") body = `
      <label class="field"><span>Texte <span class="hint">Entrée : nouvelle ligne (3 au plus)</span></span><textarea class="textarea" rows="2" data-k="${k("text")}" maxlength="80">${U.esc(l.text)}</textarea></label>
      <div class="chips tokens">${S.TOKENS.map(([t, lab]) => `<button type="button" class="chip" data-token="${t}" data-tip="${U.esc(lab)}">${t}</button>`).join("")}</div>
      ${/\{compte\}/.test(l.text) ? `<label class="field mt-8"><span>Date cible de {compte}</span><input class="input" type="date" data-k="${k("target")}" value="${U.esc(l.target || "")}"></label>` : ""}
      ${select("Police", k("font"), fonts)}${select("Graisse", k("weight"), weights)}
      ${slider("Taille", k("size"), 8, 96, 1, " pt")}${color("Couleur", k("color"))}
      ${align}${seg("Alignement vertical", k("vAlign"), [["top", "Haut", "up"], ["center", "Milieu", "menu"], ["bottom", "Bas", "down"]])}
      ${slider("Interlettrage", k("letterSpacing"), -2, 10, 0.5, " pt")}${slider("Interligne", k("lineHeight"), 80, 180, 5, " %", 100)}
      ${toggle("Capitales", k("uppercase"))}
      ${toggle("Ombre portée", k("shadow.on"))}${l.shadow.on ? color("Couleur de l’ombre", k("shadow.color")) + slider("Flou", k("shadow.blur"), 0, 16, 1, " pt") + slider("Décalage vertical", k("shadow.y"), -8, 8, 1, " pt") : ""}
      ${toggle("Contour", k("outline.on"))}${l.outline.on ? color("Couleur du contour", k("outline.color")) + slider("Épaisseur", k("outline.width"), 0.5, 4, 0.5, " pt") : ""}`;
    else if (l.type === "shape") body = `${seg("Forme", k("shape"), S.SHAPES)}${l.shape !== "ring" ? color("Remplissage", k("fill")) + slider("Opacité du remplissage", k("fillOpacity"), 0, 100, 1, " %", 100) : ""}
      ${color(l.shape === "ring" ? "Couleur de l’anneau" : "Contour", k("stroke"))}${slider("Épaisseur du contour", k("strokeWidth"), 0, 12, 0.5, " pt")}${l.shape === "rect" ? slider("Rayon des coins", k("radius"), 0, 85, 1, " pt") : ""}`;
    else if (l.type === "image") body = `${imageField("Image ou logo", k("assetId"), "PNG transparent conseillé pour un logo. Réduite à 1024 px dans le pack.")}${seg("Cadrage", k("fit"), [["fit", "Contenir"], ["fill", "Remplir"]])}${slider("Rayon des coins", k("radius"), 0, 85, 1, " pt")}`;
    else if (l.type === "weather") body = `
      <div class="note info">${U.icon("info")}<div class="small">Les valeurs réelles (température, conditions) sont fournies par WeatherKit sur l’iPhone. Le studio n’a aucune source météo : il affiche « --° ».</div></div>
      <label class="field mt-8"><span>Ville</span><select class="select" data-city="${i}"><option value="">Autre lieu (coordonnées)</option>${ui.options(S.CITIES.map((c) => [c[0], c[0]]), S.CITIES.some((c) => c[0] === l.place) ? l.place : "")}</select></label>
      <div class="form-grid"><label class="field"><span>Nom affiché</span><input class="input" data-k="${k("place")}" value="${U.esc(l.place)}" maxlength="32"></label>
      <label class="field"><span>Latitude</span><input class="input num" type="number" step="0.0001" min="-90" max="90" data-k="${k("lat")}" value="${l.lat}"></label>
      <label class="field"><span>Longitude</span><input class="input num" type="number" step="0.0001" min="-180" max="180" data-k="${k("lon")}" value="${l.lon}"></label></div>
      ${seg("Unité", k("unit"), [["C", "°C"], ["F", "°F"]])}${toggle("Pictogramme", k("showIcon"))}${toggle("Conditions", k("showCondition"))}${toggle("Nom du lieu", k("showPlace"))}
      ${slider("Taille", k("size"), 12, 90, 1, " pt")}${color("Couleur du texte", k("color"))}${color("Couleur du pictogramme", k("accent"))}${select("Police", k("font"), fonts)}${select("Graisse", k("weight"), weights)}${align}`;
    else if (l.type === "battery") body = `
      <div class="note info">${U.icon("info")}<div class="small">Niveau de la batterie de l’iPhone, lu à chaque mise à jour du widget. Aucune API ne donne la batterie du véhicule à un widget.</div></div>
      ${seg("Style", k("style"), [["ring", "Anneau"], ["bar", "Barre"], ["text", "Texte"]])}${toggle("Libellé", k("showLabel"))}${slider("Taille du pourcentage", k("size"), 10, 60, 1, " pt")}
      ${color("Couleur du texte", k("color"))}${color("Couleur de la jauge", k("accent"))}${select("Police", k("font"), fonts)}${select("Graisse", k("weight"), weights)}`;
    else if (l.type === "calendar") body = `${text("Titre", k("title"), "Vide : mois et année", 24)}${color("Chiffres", k("color"))}${color("Jour actuel", k("accent"))}${select("Police", k("font"), fonts)}`;
    else if (l.type === "analog") body = `${seg("Cadran", k("dial"), S.DIALS)}${color("Aiguilles et repères", k("color"))}${color("Accent", k("accent"))}`;
    return `<section class="insp-sec" data-ly-props><h4>${U.icon(TYPE_ICON[l.type] || "layers", "sm")}${U.esc(l.name)}${l.locked ? ` <span class="badge plain">Verrouillé</span>` : ""}</h4>
      <div class="form-grid ly-frame">${["x", "y", "w", "h"].map((p) => `<label class="field"><span>${{ x: "X", y: "Y", w: "Largeur", h: "Hauteur" }[p]} <span class="hint">pt</span></span><input class="input num" type="number" step="0.5" data-k="${k(p)}" value="${l[p]}" ${l.locked ? "disabled" : ""}></label>`).join("")}</div>
      <div class="row wrap mb-14"><button type="button" class="btn sm ghost" data-ly-do="hcenter" ${l.locked ? "disabled" : ""}>Centrer horizontalement</button><button type="button" class="btn sm ghost" data-ly-do="vcenter" ${l.locked ? "disabled" : ""}>Centrer verticalement</button></div>
      ${slider("Opacité du calque", k("opacity"), 5, 100, 1, " %", 100)}${body}</section>`;
  };

  const inspector = () => {
    const c = W.spec.content, b = W.spec.background, st = SC.store;
    if (layered()) return inspectorLayered();
    const kindFields = {
      time: text("Surtitre", "content.eyebrow", "Ex. Paris, prénom, modèle", 24) + toggle("Afficher la date", "content.showDate") + (c.showDate ? select("Format de la date", "content.dateStyle", S.DATE_STYLES) : "") + toggle("Format 12 heures", "content.hour12"),
      date: text("Surtitre", "content.eyebrow", "Vide : jour de la semaine", 24) + text("Sous-titre", "content.secondary", "Vide : mois", 24),
      countdown: text("Libellé de l’événement", "content.eyebrow", "Ex. Road trip", 24) + `<label class="field"><span>Date cible</span><input class="input" type="date" data-k="content.countdownTarget" value="${U.esc(c.countdownTarget || "")}"></label>` + text("Unité", "content.countdownUnit", "jours", 14),
      text: text("Surtitre", "content.eyebrow", "Facultatif", 24) + text("Texte principal", "content.primary", "2 à 3 mots", 40) + text("Sous-titre", "content.secondary", "Facultatif", 40),
      calendar: text("Titre", "content.eyebrow", "Vide : mois et année", 24) + `<p class="tiny faint">Semaine commençant le lundi. Le jour actuel est mis en avant avec la couleur d’accent ; le widget se recalcule à minuit.</p>`,
      analog: seg("Cadran", "content.dial", S.DIALS) + text("Surtitre", "content.eyebrow", "Facultatif, ex. Paris", 16) + toggle("Afficher la date", "content.showDate") + (c.showDate ? select("Format de la date", "content.dateStyle", S.DATE_STYLES) : "") + `<p class="tiny faint">Aiguilles mises à jour chaque minute. Une trotteuse n’est pas possible dans un widget.</p>`,
      image: imageField("Visuel (premier plan, visible dans CarPlay)", "foreground.imageAssetId", "Réduit à 1024 px dans le pack. Apple déconseille les images riches dans CarPlay.") + seg("Cadrage", "foreground.fit", [["fill", "Remplir"], ["fit", "Ajuster"]]) + framing() + slider("Opacité", "foreground.opacity", 10, 100, 1, " %", 100) + text("Légende", "foreground.caption", "Facultatif", 40),
    };
    const orders = st.state.orders.filter((o) => !W.clientId || o.clientId === W.clientId);
    return `
      <section class="insp-sec"><h4>Contenu</h4>
        ${kindGrid()}
        <div class="mt-14">${kindFields[c.kind]}</div></section>
      ${c.kind !== "image" ? `<section class="insp-sec"><h4>Typographie</h4>
        ${select("Police système", "style.font", S.FONTS.map((f) => [f.id, f.label]))}
        ${select("Graisse", "style.weight", S.WEIGHTS.map((w) => [w[0], w[1]]))}
        ${slider("Texte principal", "style.primarySize", 16, 76, 1, " pt")}
        ${slider("Texte secondaire", "style.secondarySize", 10, 24, 1, " pt")}
        ${slider("Surtitre", "style.eyebrowSize", 9, 18, 1, " pt")}
        ${toggle("Surtitre en capitales", "style.uppercaseEyebrow")}</section>
      <section class="insp-sec"><h4>Effets du texte</h4>
        ${slider("Interlettrage", "style.letterSpacing", -2, 8, 0.5, " pt")}${slider("Interligne", "style.lineHeight", 80, 160, 5, " %", 100)}${slider("Opacité du texte principal", "style.textOpacity", 20, 100, 1, " %", 100)}
        ${toggle("Ombre portée", "style.textShadow")}${W.spec.style.textShadow ? color("Couleur de l’ombre", "style.shadowColor") + slider("Flou de l’ombre", "style.shadowBlur", 0, 16, 1, " pt") : ""}
        ${slider("Contour", "style.outlineWidth", 0, 4, 0.5, " pt")}${W.spec.style.outlineWidth > 0 ? color("Couleur du contour", "style.outlineColor") : ""}</section>` : ""}
      ${c.kind !== "image" ? `<section class="insp-sec"><h4>Visuel plein cadre <span class="badge ok plain">Visible dans CarPlay</span></h4>
        <p class="tiny faint mb-14">Image dessinée comme contenu du widget, derrière le texte : CarPlay la conserve, contrairement à l’arrière-plan.</p>
        ${toggle("Afficher un visuel derrière le contenu", "foreground.underlay")}
        ${W.spec.foreground.underlay ? imageField("Visuel", "foreground.imageAssetId", "Réduit à 1024 px dans le pack. Utilisez uniquement des images dont vous détenez les droits.") + framing() + slider("Assombrir", "foreground.dim", 0, 80, 1, " %", 100) + slider("Opacité", "foreground.opacity", 10, 100, 1, " %", 100) : ""}
      </section>` : ""}
      <section class="insp-sec"><h4>Couleurs</h4>
        ${uniRow()}
        ${color("Texte", "style.textColor")}${color("Texte secondaire", "style.secondaryColor")}${slider("Opacité du secondaire", "style.secondaryOpacity", 20, 100, 1, " %", 100)}${color("Accent", "style.accentColor")}</section>
      <section class="insp-sec"><h4>Disposition</h4>
        ${seg("Alignement horizontal", "style.hAlign", [["leading", "Gauche", "left"], ["center", "Centre", "menu"], ["trailing", "Droite", "right"]])}
        ${seg("Alignement vertical", "style.vAlign", [["top", "Haut", "up"], ["center", "Milieu", "menu"], ["bottom", "Bas", "down"]])}
        ${select("Décor d’accent", "style.decoration", S.DECORATIONS)}
        ${toggle("Désactiver les marges système", "options.contentMarginsDisabled", "contentMarginsDisabled() — utile pour un visuel bord à bord")}</section>
      <section class="insp-sec"><h4>Positionnement <button type="button" class="btn sm ghost insp-reset" data-act="ws.recenter" data-tip="Marges 16 pt, aucun décalage, espacement 0">${U.icon("undo", "sm")}Réinitialiser</button></h4>
        <p class="tiny faint mb-14">Mêmes valeurs, en points, dans l’aperçu et dans l’app iOS (widget de 170 pt de référence).</p>
        ${W.spec.options.contentMarginsDisabled ? `<p class="tiny faint">Marges système désactivées : le contenu va jusqu’au bord.</p>` : slider(c.kind === "image" ? "Marges (position de la légende)" : "Marges intérieures", "style.inset", 8, 28, 1, " pt")}
        ${c.kind !== "image" ? slider("Décalage horizontal", "style.offsetX", -24, 24, 1, " pt") + slider("Décalage vertical", "style.offsetY", -24, 24, 1, " pt") : ""}
        ${["time", "date", "countdown", "text"].includes(c.kind) ? slider("Espacement des lignes", "style.spacing", 0, 12, 1, " pt") : ""}
      </section>
      ${commonTail()}`;
  };

  const kindGrid = () => {
    const c = W.spec.content;
    return `<div class="kind-grid">${S.WIDGET_KINDS.map((k) => `<button class="kind ${c.kind === k.id ? "on" : ""}" data-kind="${k.id}" aria-pressed="${c.kind === k.id}">${U.icon(k.icon)}<span>${k.label}</span></button>`).join("")}</div>
        <p class="tiny faint mt-8">${U.esc(S.WIDGET_KINDS.find((k) => k.id === c.kind).desc)}</p>`;
  };
  const commonTail = () => {
    const b = W.spec.background, st = SC.store, orders = st.state.orders.filter((o) => !W.clientId || o.clientId === W.clientId);
    return `<section class="insp-sec"><h4>Bordure <span class="badge ok plain">Visible dans CarPlay</span></h4>
        <p class="tiny faint mb-14">Filet intérieur qui suit l’arrondi du widget (ContainerRelativeShape). Le rayon des coins du widget est imposé par le système.</p>
        ${slider("Épaisseur", "style.borderWidth", 0, 8, 0.5, " pt")}${W.spec.style.borderWidth > 0 ? color("Couleur", "style.borderColor") : ""}</section>
      <section class="insp-sec"><h4>Arrière-plan <span class="badge info plain">iPhone uniquement</span></h4>
        <p class="tiny faint mb-14">containerBackground : affiché sur l’iPhone, retiré par CarPlay et StandBy.</p>
        ${seg("Type", "background.type", [["solid", "Couleur"], ["gradient", "Dégradé"], ["image", "Image"]])}
        ${b.type === "image" ? imageField("Image d’arrière-plan", "background.imageAssetId", "") + slider("Assombrir", "background.imageDim", 0, 80, 1, " %", 100) : color(b.type === "gradient" ? "Couleur de départ" : "Couleur", "background.color1") + (b.type === "gradient" ? color("Couleur d’arrivée", "background.color2") + slider("Angle", "background.angle", 0, 360, 5, "°") : "")}
      </section>
      <section class="insp-sec"><h4>CarPlay</h4>
        ${toggle("Conserver l’arrière-plan dans CarPlay", "options.keepBackgroundInCarPlay", "containerBackgroundRemovable(false) : dans l’app, attribuez ce design à l’emplacement « Fond conservé ». Expérimental, à valider dans le simulateur CarPlay.")}
      </section>
      <section class="insp-sec"><h4>Lisibilité</h4><div data-checks></div></section>
      <section class="insp-sec"><h4>Rattachement</h4>
        <label class="field"><span>Client</span><select class="select" data-meta="clientId"><option value="">Sans client</option>${ui.options(st.state.clients.map((x) => [x.id, x.name]), W.clientId)}</select></label>
        <label class="field"><span>Commande</span><select class="select" data-meta="orderId"><option value="">Aucune commande</option>${ui.options(orders.map((o) => [o.id, `CMD-${o.number} · ${st.clientName(o.clientId)}`]), W.orderId)}</select></label>
      </section>`;
  };
  const inspectorLayered = () => {
    if (W.sel && !selLayer()) W.sel = null;
    const st = SC.store;
    return `<section class="insp-sec"><h4>Contenu <button type="button" class="btn sm ghost insp-reset" data-act="ws.preset" data-tip="Remplace les calques par la composition de départ de ce type">${U.icon("undo", "sm")}Composition de départ</button></h4>${kindGrid()}</section>
      ${layerList()}${layerProps()}
      <section class="insp-sec"><h4>Univers</h4><p class="tiny faint mb-14">Applique palette, police, effets, bordure et fond de l’univers aux calques, sans changer la composition.</p>
        ${uniRow()}</section>
      ${commonTail()}`;
  };

  /* ---------- Scène d'aperçu ---------- */
  const figures = () => {
    const ov = layered() ? `<div class="layer-ov" data-ov aria-hidden="true"></div>` : "";
    const f = (ctx, app, cap, big) => `<figure class="ctx ${big ? "big" : ""}"><div class="ctx-stage ctx-${ctx} ${app}"><div class="cv-wrap"><canvas data-ctx="${ctx}" data-app="${app}" role="img" aria-label="Aperçu du widget : ${U.esc(cap.replace(/<[^>]+>/g, ""))}"></canvas>${ov}</div></div><figcaption>${cap}</figcaption></figure>`;
    const cp = (app) => `${U.icon("display", "sm")}CarPlay · ${app === "light" ? "apparence claire" : "apparence sombre"}`;
    switch (W.ctx) {
      case "home": return f("home", "", `${U.icon("phone", "sm")}iPhone · écran d’accueil`, true);
      case "tinted": return f("tinted", "", `${U.icon("phone", "sm")}iPhone · mode teinté (approximation)`, true);
      case "carplay": return f("carplay", "dark", cp("dark"), true) + f("carplay", "light", cp("light"), true);
      default: return f("home", "", `${U.icon("phone", "sm")}iPhone`) + f("tinted", "", `${U.icon("phone", "sm")}iPhone teinté`) + f("carplay", W.appearance, cp(W.appearance));
    }
  };
  const draw = () => {
    if (!root) return;
    U.$$("canvas[data-ctx]", root).forEach((c) => R.render(c, W.spec, { context: c.dataset.ctx, appearance: c.dataset.app || "dark", tint: W.tint, scale: 2.5, sample: W.sample }));
    overlay();
    const box = root.querySelector("[data-checks]");
    if (box) {
      const ch = R.checks(W.spec);
      box.innerHTML = ch.contrasts.map((x) => `<div class="check-row"><span class="small">${x.k}</span><span class="badge ${x.tone}">${U.round(x.r, 1).toString().replace(".", ",")}:1</span></div>`).join("") +
        (ch.notes.length ? `<div class="stack mt-8" style="gap:8px">${ch.notes.map((n) => `<div class="note warn">${U.icon("alert")}<div>${U.esc(n)}</div></div>`).join("")}</div>` : `<div class="note ok mt-8">${U.icon("check")}<div>Design conforme aux recommandations de lisibilité d’Apple.</div></div>`);
    }
  };
  /* Cadres des calques par-dessus chaque aperçu (positions en % du widget de 170 pt : aucune mesure à faire). */
  const pct = (v) => `${U.round((v / 170) * 100, 3)}%`;
  const overlay = () => {
    if (!root) return;
    const L = layered() ? W.spec.layers || [] : [];
    U.$$("[data-ov]", root).forEach((ov) => {
      ov.innerHTML = L.map((l, i) => (l.hidden ? "" : `<div class="ly-box ${l.id === W.sel ? "on" : ""} ${l.locked ? "locked" : ""}" data-ly="${l.id}" style="left:${pct(l.x)};top:${pct(l.y)};width:${pct(l.w)};height:${pct(l.h)};z-index:${i + 1}" title="${U.esc(l.name)}">
        ${l.id === W.sel && !l.locked ? ["nw", "ne", "sw", "se"].map((h) => `<i class="ly-h ${h}" data-h="${h}"></i>`).join("") : ""}</div>`)).join("");
    });
  };
  const hasLive = () => layered() && (W.spec.layers || []).some((l) => !l.hidden && (l.type === "weather" || l.type === "battery"));
  const updateState = () => {
    if (!root) return;
    const el = root.querySelector("[data-state]");
    if (el) el.innerHTML = !W.id ? ui.badge("Brouillon", "warn") : W.dirty ? ui.badge("Modifié", "warn") : ui.badge("Enregistré", "ok");
    const u = root.querySelector("[data-undo]"), r = root.querySelector("[data-redo]");
    if (u) u.disabled = W.hi <= 0;
    if (r) r.disabled = W.hi >= W.hist.length - 1;
  };
  const redrawInspector = () => { const i = root.querySelector("[data-insp]"); const sc = i.scrollTop; i.innerHTML = inspector(); i.scrollTop = sc; draw(); };
  const redrawStage = () => { root.querySelector("[data-stage]").innerHTML = figures(); root.querySelector("[data-stagebar]").innerHTML = stageBar(); draw(); };
  const stageBar = () => `${ui.seg("ctx", [["all", "Tous"], ["home", "iPhone"], ["tinted", "Teinté"], ["carplay", "CarPlay"]], W.ctx)}
    ${W.ctx === "all" ? ui.seg("app", [["dark", "", "moon"], ["light", "", "sun"]], W.appearance, 'aria-label="Apparence CarPlay"') : ""}
    ${W.ctx === "all" || W.ctx === "tinted" ? `<label class="tint-pick" data-tip="Teinte de l’iPhone (mode teinté)"><input type="color" data-tint value="${W.tint}" aria-label="Teinte de l’iPhone (mode teinté)"></label>` : ""}
    ${hasLive() ? `<label class="switch sample-switch" data-tip="Montre des valeurs fictives marquées EXEMPLE pour juger la mise en page. Jamais présentes dans un export."><span>Valeurs d’exemple</span><input type="checkbox" data-sample ${W.sample ? "checked" : ""}></label>` : ""}`;

  /* ---------- Page ---------- */
  SC.pages["widget-studio"] = {
    title: "Widget Studio", icon: "widget",
    render(params) {
      prepare(params);
      return `<div class="editor-head" data-reveal><div><div class="eyebrow">Studio · Widget installable dans CarPlay</div><h1 class="page-title">Widget Studio</h1></div>
        <div class="row wrap">${(W.id ? SC.themeEngine.themesOf(W.id) : []).map((t) => `<a class="badge accent" href="#themes?id=${t.id}" data-tip="Widget généré par ce thème">${U.icon("layers", "sm")}Thème : ${U.esc(t.name)}</a>`).join("")}${ui.installBadge("carplay")}<span data-state></span></div></div>
        <div class="editor" data-reveal>
          <div class="ed-bar">
            <input class="input ed-name" data-name value="${U.esc(W.name)}" maxlength="60" aria-label="Nom du widget">
            <span class="grow"></span>
            <button class="icon-btn" data-undo data-act="ws.undo" aria-label="Annuler" data-tip="Annuler (⌘Z)">${U.icon("undo")}</button>
            <button class="icon-btn" data-redo data-act="ws.redo" aria-label="Rétablir" data-tip="Rétablir (⇧⌘Z)">${U.icon("redo")}</button>
            <span class="ed-sep"></span>
            <button class="btn sm ghost" data-act="ws.open" aria-label="Ouvrir">${U.icon("folder")}<span class="lbl">Ouvrir</span></button>
            <button class="btn sm ghost" data-act="ws.duplicate" aria-label="Dupliquer">${U.icon("copy")}<span class="lbl">Dupliquer</span></button>
            <button class="btn sm ghost" data-act="ws.asTemplate" aria-label="Enregistrer comme modèle" data-tip="Enregistrer comme modèle réutilisable">${U.icon("templates")}<span class="lbl">Modèle</span></button>
            <button class="btn sm" data-act="ws.export" aria-label="Exporter">${U.icon("export")}<span class="lbl">Exporter</span></button>
            <button class="btn sm primary" data-act="ws.save">${U.icon("save")}Enregistrer</button>
          </div>
          <div class="ed-body">
            <section class="ed-stage">
              <div class="stage-bar" data-stagebar>${stageBar()}</div>
              <div class="stage-grid" data-stage>${figures()}</div>
              <p class="stage-legend">${U.icon("info", "sm")}<span>Fonds de scène neutres : le fond réel est choisi par le client parmi ceux d’Apple. Rendu CarPlay conforme à la documentation Apple (couleur, arrière-plan retiré). Le mode teinté est une approximation. Validez le rendu final avec l’app iOS et le simulateur CarPlay.</span></p>
            </section>
            <aside class="ed-inspector" data-insp>${inspector()}</aside>
          </div>
        </div>`;
    },
    mount(r) {
      root = r;
      updateState(); draw();
      timer = setInterval(() => { if (["time", "date", "countdown", "calendar", "analog"].includes(W.spec.content.kind) || layered()) draw(); }, 20000);
      const insp = r.querySelector("[data-insp]");
      r.querySelector("[data-name]").addEventListener("input", (e) => { W.name = e.target.value; W.dirty = true; updateState(); });

      r.addEventListener("input", (e) => {
        const t = e.target;
        if (t.matches("[data-tint]")) { W.tint = t.value; return draw(); }
        const k = t.dataset.k; if (!k || t.type === "checkbox" || t.tagName === "SELECT") return;
        let v = t.value;
        if (t.type === "range") { v = +t.value / (+t.dataset.mult || 1); const o = t.closest(".field").querySelector("output"); if (o) o.textContent = t.value + (t.dataset.unit || ""); }
        else if (t.type === "color") { const h = t.closest(".color-field").querySelector("[data-hex]"); if (h) h.value = t.value.toUpperCase(); v = t.value.toUpperCase(); }
        else if (t.hasAttribute("data-hex")) { if (!U.isHex(t.value)) return; v = t.value.toUpperCase(); const p = t.closest(".color-field").querySelector("input[type=color]"); if (p) p.value = v; }
        else if (t.type === "number") { if (t.value === "" || isNaN(+t.value)) return; v = +t.value; }
        set(k, v); draw();
      });
      r.addEventListener("change", (e) => {
        const t = e.target;
        if (t.matches("[data-sample]")) { W.sample = t.checked; return draw(); }
        if (t.dataset.city != null) {
          const l = W.spec.layers[+t.dataset.city], c = S.CITIES.find((x) => x[0] === t.value);
          if (l && c) { Object.assign(l, { place: c[0], lat: c[1], lon: c[2] }); W.spec = S.normalizeWidget(W.spec); pushHist(); redrawInspector(); }
          return;
        }
        if (t.dataset.meta) {
          W[t.dataset.meta] = t.value || null;
          if (t.dataset.meta === "clientId" && W.orderId && (SC.store.get("orders", W.orderId) || {}).clientId !== W.clientId) W.orderId = null;
          W.dirty = true; updateState(); return redrawInspector();
        }
        const k = t.dataset.k; if (!k) return;
        if (t.type === "checkbox") set(k, t.checked);
        else if (t.tagName === "SELECT" || t.type === "date") set(k, t.value);
        W.spec = S.normalizeWidget(W.spec);
        pushHist();
        if (t.hasAttribute("data-struct") || t.type === "checkbox" || /^layers\.\d+\.(name|text|x|y|w|h)$/.test(k)) redrawInspector(); else draw();
      });
      r.addEventListener("click", async (e) => {
        const kd = e.target.closest("[data-kind]");
        if (kd) return switchKind(kd.dataset.kind);
        const add = e.target.closest("[data-ly-add]");
        if (add) return ui.menu(add, S.LAYER_TYPES.map(([t, label, ic]) => ({ label, icon: ic, run: () => addLayer(t) })));
        const vis = e.target.closest("[data-ly-vis]");
        if (vis) { const l = W.spec.layers.find((x) => x.id === vis.dataset.lyVis); if (l) { l.hidden = !l.hidden; pushHist(); redrawInspector(); } return; }
        const lock = e.target.closest("[data-ly-lock]");
        if (lock) { const l = W.spec.layers.find((x) => x.id === lock.dataset.lyLock); if (l) { l.locked = !l.locked; pushHist(); redrawInspector(); } return; }
        const pick = e.target.closest("[data-ly-pick]");
        if (pick) { W.sel = pick.dataset.lyPick; redrawInspector(); const f = root.querySelector(`[data-ly-pick="${W.sel}"]`); f && f.focus(); return; }
        const op = e.target.closest("[data-ly-do]");
        if (op) return layerOp(op.dataset.lyDo);
        const tok = e.target.closest("[data-token]");
        if (tok) {
          const ta = root.querySelector("[data-ly-props] textarea"); if (!ta) return;
          const a = ta.selectionStart ?? ta.value.length, b = ta.selectionEnd ?? a;
          const v = (ta.value.slice(0, a) + tok.dataset.token + ta.value.slice(b)).slice(0, 80);
          set(ta.dataset.k, v); W.spec = S.normalizeWidget(W.spec); pushHist(); redrawInspector();
          const t2 = root.querySelector("[data-ly-props] textarea"); if (t2) { t2.focus(); const c = a + tok.dataset.token.length; t2.setSelectionRange(c, c); }
          return;
        }
        const s = e.target.closest("[data-set]");
        if (s) { set(s.dataset.set, s.dataset.v); W.spec = S.normalizeWidget(W.spec); pushHist(); return redrawInspector(); }
        const sg = e.target.closest("[data-seg]");
        if (sg) { if (sg.dataset.seg === "ctx") W.ctx = sg.dataset.v; else if (sg.dataset.seg === "app") W.appearance = sg.dataset.v; return redrawStage(); }
        const u = e.target.closest("[data-uni]");
        if (u) {
          /* Univers : couleurs, police, décor, effets et bordure ; type, calques, positions et textes inchangés. */
          const x = SC.store.get("universes", u.dataset.uni);
          if (!x) return;
          W.spec = S.applyUniverse(W.spec, x); W.universeId = x.id; pushHist();
          ui.toast(`Univers « ${x.name} » appliqué`, "ok", 1800);
          return redrawInspector();
        }
        const imp = e.target.closest("[data-img-import]");
        if (imp) {
          const [f] = await U.pickFiles({ accept: "image/jpeg,image/png,image/webp" });
          if (!f) return;
          try { const a = await SC.store.addImage(f, { kind: "project", tag: "ressource", clientId: W.clientId }); set(imp.dataset.imgImport, a.id); pushHist(); redrawInspector(); ui.toast("Image importée"); }
          catch (err) { ui.toast(err.message, "danger", 4000); }
          return;
        }
        const pk = e.target.closest("[data-img-pick]");
        if (pk) { const id = await SC.pickAsset(); if (id) { set(pk.dataset.imgPick, id); pushHist(); redrawInspector(); } return; }
        const cl = e.target.closest("[data-img-clear]");
        if (cl) { set(cl.dataset.imgClear, null); pushHist(); redrawInspector(); }
      });
      /* Sélection, déplacement et redimensionnement des calques directement sur l'aperçu. */
      let drag = null, raf = 0;
      const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
      r.addEventListener("pointerdown", (e) => {
        const ov = e.target.closest("[data-ov]"); if (!ov || e.button > 0) return;
        const box = e.target.closest("[data-ly]");
        if (!box) { if (W.sel) { W.sel = null; redrawInspector(); } return; }
        const l = W.spec.layers.find((x) => x.id === box.dataset.ly); if (!l) return;
        const h = e.target.dataset.h || null;
        if (W.sel !== l.id) { W.sel = l.id; redrawInspector(); }
        if (l.locked) return;
        const rect = ov.getBoundingClientRect();
        drag = { id: l.id, h, sx: e.clientX, sy: e.clientY, k: 170 / rect.width, o: { x: l.x, y: l.y, w: l.w, h: l.h }, pid: e.pointerId, moved: false };
        try { ov.setPointerCapture(e.pointerId); } catch (err) { /* pointeur déjà relâché */ }
        e.preventDefault();
      });
      r.addEventListener("pointermove", (e) => {
        if (!drag || e.pointerId !== drag.pid) return;
        const l = W.spec.layers.find((x) => x.id === drag.id); if (!l) return;
        const dx = (e.clientX - drag.sx) * drag.k, dy = (e.clientY - drag.sy) * drag.k, o = drag.o;
        if (Math.abs(dx) + Math.abs(dy) > 0.4) drag.moved = true;
        if (!drag.h) {
          let nx = Math.round(o.x + dx), ny = Math.round(o.y + dy);
          /* Aimantation au centre du widget (2 pt) */
          if (Math.abs(nx + l.w / 2 - 85) < 2) nx = 85 - l.w / 2;
          if (Math.abs(ny + l.h / 2 - 85) < 2) ny = 85 - l.h / 2;
          Object.assign(l, { x: nx, y: ny });
        } else {
          let { x, y, w, h } = o;
          if (drag.h.includes("e")) w = o.w + dx;
          if (drag.h.includes("w")) { w = o.w - dx; x = o.x + dx; }
          if (drag.h.includes("s")) h = o.h + dy;
          if (drag.h.includes("n")) { h = o.h - dy; y = o.y + dy; }
          if (w < 6) { if (drag.h.includes("w")) x = o.x + o.w - 6; w = 6; }
          if (h < 4) { if (drag.h.includes("n")) y = o.y + o.h - 4; h = 4; }
          Object.assign(l, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
        }
        Object.assign(l, S.normalizeLayer(l));
        later();
      });
      const endDrag = (e) => {
        if (!drag || e.pointerId !== drag.pid) return;
        const moved = drag.moved; drag = null;
        if (moved) { W.spec = S.normalizeWidget(W.spec); pushHist(); redrawInspector(); }
      };
      r.addEventListener("pointerup", endDrag);
      r.addEventListener("pointercancel", endDrag);
      r.addEventListener("keydown", (e) => {
        const row = e.target.closest("[data-ly-pick]");
        if (row && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
          e.preventDefault();
          const rows = U.$$("[data-ly-pick]", root), j = rows.indexOf(row) + (e.key === "ArrowUp" ? -1 : 1);
          if (rows[j]) { W.sel = rows[j].dataset.lyPick; redrawInspector(); const f = root.querySelector(`[data-ly-pick="${W.sel}"]`); f && f.focus(); }
        }
      });

      keyH = (e) => {
        if (ui.hasModal()) return;
        const mod = e.metaKey || e.ctrlKey;
        const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
        const l = layered() && selLayer();
        if (l && !typing && !mod && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) && !(document.activeElement.closest && document.activeElement.closest("[data-ly-pick]") && (e.key === "ArrowUp" || e.key === "ArrowDown"))) {
          if (l.locked) return;
          e.preventDefault();
          const d = e.shiftKey ? 5 : 1;
          if (e.key === "ArrowLeft") l.x -= d; if (e.key === "ArrowRight") l.x += d; if (e.key === "ArrowUp") l.y -= d; if (e.key === "ArrowDown") l.y += d;
          Object.assign(l, S.normalizeLayer(l)); pushHist(); clearTimeout(keyH.t); draw(); keyH.t = setTimeout(redrawInspector, 350);
          return;
        }
        if (l && !typing && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); return layerOp("del"); }
        if (l && mod && e.key.toLowerCase() === "d") { e.preventDefault(); return layerOp("dup"); }
        if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
        else if (mod && e.key.toLowerCase() === "z" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); SC.actions[e.shiftKey ? "ws.redo" : "ws.undo"](); }
      };
      document.addEventListener("keydown", keyH);
      unloadH = (e) => { if (W.dirty) { e.preventDefault(); e.returnValue = ""; } };
      addEventListener("beforeunload", unloadH);
      void insp;
    },
    unmount() {
      clearInterval(timer); document.removeEventListener("keydown", keyH); removeEventListener("beforeunload", unloadH);
      root = null;
      if (W.id) flushDraft();
    },
  };

  /* ---------- Opérations sur le type et les calques ---------- */
  function switchKind(kind) {
    if (!S.WIDGET_KINDS.some((k) => k.id === kind) || W.spec.content.kind === kind) return;
    W.spec.content.kind = kind;
    if (S.isLayered(kind)) { W.spec.layers = S.layerPreset(kind, W.spec.style); W.sel = W.spec.layers.length ? W.spec.layers[W.spec.layers.length - 1].id : null; }
    else { W.spec.layers = []; W.sel = null; }
    W.spec = S.normalizeWidget(W.spec); pushHist(); redrawStage(); redrawInspector();
  }
  function addLayer(type) {
    const L = W.spec.layers || (W.spec.layers = []);
    if (L.length >= S.MAX_LAYERS) return ui.toast(`${S.MAX_LAYERS} calques au maximum`, "warn");
    const base = S.newLayer(type, type === "text" ? { color: W.spec.style.textColor } : {});
    const n = L.filter((x) => x.type === type).length;
    base.name = n ? `${base.name} ${n + 1}` : base.name;
    base.x = Math.round(85 - base.w / 2); base.y = Math.round(85 - base.h / 2);
    L.push(S.normalizeLayer(base)); W.sel = base.id;
    W.spec = S.normalizeWidget(W.spec); pushHist(); redrawInspector();
  }
  async function layerOp(op) {
    const L = W.spec.layers || [], i = LI(); if (i < 0) return;
    const l = L[i];
    if (op === "up") { if (i < L.length - 1) [L[i], L[i + 1]] = [L[i + 1], L[i]]; }
    else if (op === "down") { if (i > 0) [L[i], L[i - 1]] = [L[i - 1], L[i]]; }
    else if (op === "dup") {
      if (L.length >= S.MAX_LAYERS) return ui.toast(`${S.MAX_LAYERS} calques au maximum`, "warn");
      const c = { ...U.deepClone(l), id: U.uid("ly"), name: `${l.name} (copie)`.slice(0, 40), x: l.x + 6, y: l.y + 6, locked: false };
      L.splice(i + 1, 0, S.normalizeLayer(c)); W.sel = c.id;
    } else if (op === "del") { L.splice(i, 1); W.sel = null; ui.toast(`Calque « ${l.name} » supprimé · ⌘Z pour annuler`); }
    else if (op === "rename") { const v = await ui.prompt({ title: "Renommer le calque", label: "Nom", value: l.name, max: 40 }); if (v == null || !v.trim()) return; l.name = v.trim(); }
    else if (op === "hcenter") { if (l.locked) return; l.x = 85 - l.w / 2; }
    else if (op === "vcenter") { if (l.locked) return; l.y = 85 - l.h / 2; }
    W.spec = S.normalizeWidget(W.spec); pushHist(); redrawInspector();
  }
  SC.widgetStudio.layers = { add: addLayer, op: layerOp, select: (id) => { W.sel = id; redrawInspector(); }, switchKind };

  /* ---------- Actions ---------- */
  SC.actions["ws.preset"] = async () => {
    if (!layered()) return;
    if (!(await ui.confirm({ title: "Revenir à la composition de départ ?", message: "Les calques actuels seront remplacés. Annulable avec ⌘Z.", confirm: "Remplacer" }))) return;
    W.spec.layers = S.layerPreset(W.spec.content.kind, W.spec.style); W.sel = null;
    W.spec = S.normalizeWidget(W.spec); pushHist(); redrawInspector();
  };
  const step = (d) => { const j = W.hi + d; if (j < 0 || j >= W.hist.length) return; W.hi = j; W.spec = JSON.parse(W.hist[j]); W.dirty = true; updateState(); redrawInspector(); };
  SC.actions["ws.undo"] = () => step(-1);
  SC.actions["ws.redo"] = () => step(1);
  SC.actions["ws.save"] = () => save();
  SC.actions["ws.recenter"] = () => { Object.assign(W.spec.style, { inset: 16, offsetX: 0, offsetY: 0, spacing: 0 }); pushHist(); redrawInspector(); };
  SC.actions["ws.asTemplate"] = async () => { const p = await save({ silent: true }); if (p) SC.projects.saveAsTemplate(p.id); };
  SC.actions["ws.duplicate"] = async () => {
    const p = await save({ silent: true });
    const copy = await SC.projects.duplicate(p.id);
    if (copy) SC.router.go("widget-studio", { id: copy.id });
  };
  SC.actions["ws.open"] = () => {
    const list = SC.store.state.projects.filter((p) => p.kind === "widget");
    ui.modal({
      title: "Ouvrir un widget", size: "lg",
      body: list.length ? `<div class="grid g-4">${list.map((p) => ui.projectCard(p, { compact: true }).replace("data-reveal", "")).join("")}</div>` : ui.empty("widget", "Aucun widget enregistré"),
      foot: `<button class="btn ghost" data-close>Fermer</button><a class="btn primary" href="#widget-studio?new=1" data-close>${U.icon("plus")}Nouveau widget</a>`,
      onMount: (el, close) => el.addEventListener("click", (e) => { if (e.target.closest(".pcard")) close(); }),
    });
  };
  SC.actions["ws.export"] = (el) => ui.menu(el, [
    { label: "Pack .studiocarplay (installable)", icon: "archive", run: async () => { const p = await save({ silent: true }); await SC.exporter.widgetPack([p]); } },
    "-",
    { label: "PNG · iPhone", icon: "phone", run: async () => { const p = await save({ silent: true }); await SC.exporter.widgetPng(p, "home"); } },
    { label: "PNG · CarPlay (aperçu)", icon: "display", run: async () => { const p = await save({ silent: true }); await SC.exporter.widgetPng(p, "carplay", W.appearance); } },
    { label: "PNG · iPhone teinté (aperçu)", icon: "phone", run: async () => { const p = await save({ silent: true }); await SC.exporter.widgetPng(p, "tinted"); } },
  ]);

  /* Sélecteur d'image parmi les ressources déjà importées */
  SC.pickAsset = ({ title = "Choisir une image", filter } = {}) => new Promise((ok) => {
    const st = SC.store, list = st.state.assets.filter((a) => a.blob && (!filter || filter(a)));
    let chosen = null;
    ui.modal({
      title, size: "lg",
      body: list.length ? `<div class="asset-pick">${list.map((a) => `<button class="asset-opt" data-id="${a.id}"><img src="${st.url(a)}" alt="" loading="lazy"><span class="ellipsis" title="${U.esc(a.name)}">${U.esc(a.name)}</span></button>`).join("")}</div>` : ui.empty("image", "Aucune image", "Importez des images dans Inspirations ou Créations › Ressources."),
      foot: `<button class="btn ghost" data-close>Annuler</button>`,
      onMount: (el, close) => el.addEventListener("click", (e) => { const b = e.target.closest(".asset-opt"); if (b) { chosen = b.dataset.id; close(); } }),
      onClose: () => ok(chosen),
    });
  });
})(window.SC);
