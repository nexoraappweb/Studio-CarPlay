/* Studio CarPlay — Fonds & visuels : éditeur de composition (image, réglages, textes, formes, calques, formats).
   Les fichiers produits sont des fonds d'écran iPhone, des arrière-plans de widget ou des visuels de présentation.
   Le fond d'écran de CarPlay n'est pas personnalisable : l'éditeur ne le prétend jamais. */
(function (SC) {
  "use strict";
  const U = SC.util, ui = SC.ui, E = SC.wallpaper;
  const D = { id: null, name: "Nouveau fond", clientId: null, orderId: null, universeId: null, data: null, hist: [], hi: -1, dirty: false, sel: -1, tab: "image", bitmap: null, images: {}, guide: null };
  let root = null, cv = null, oc = null, keyH = null, unloadH = null, drag = null, wheelT = null;

  const universe = () => SC.store.universe(D.universeId);
  const fmt = () => E.formatOf(D.data);
  const installOf = () => (fmt() || { install: "preview" }).install;
  const isIphone = () => { const f = fmt(); return !!f && f.group === "iPhone"; };

  /* ---------- Historique ---------- */
  const pushHist = () => {
    const s = JSON.stringify(D.data);
    if (D.hist[D.hi] === s) return;
    D.hist = D.hist.slice(0, D.hi + 1); D.hist.push(s);
    if (D.hist.length > 80) D.hist.shift();
    D.hi = D.hist.length - 1; D.dirty = true; updateState();
  };
  const loadBitmap = async () => { D.bitmap = D.data.imageAssetId ? await SC.store.bitmap(D.data.imageAssetId) : null; D.images = await E.loadImages(D.data); };
  /* Repère affiché : choix de l'utilisateur, sinon repère adapté au format. */
  const guide = () => D.guide || E.defaultGuide(fmt());

  const fresh = ({ format = "iphone-pro", clientId = null, orderId = null } = {}) => {
    const o = SC.store.get("orders", orderId);
    clientId = clientId || (o && o.clientId) || null;
    const d = SC.projects.defaults("wallpaper", { clientId });
    const c = SC.store.get("clients", clientId);
    Object.assign(D, { id: null, name: "Nouveau fond" + (c ? " · " + c.name.split(" ")[0] : ""), clientId, orderId, universeId: d.universeId, data: E.newData(format), sel: -1, hist: [], hi: -1, bitmap: null });
    pushHist(); D.dirty = false;
  };
  const load = (id) => {
    const p = SC.store.get("projects", id);
    if (!p || p.kind !== "wallpaper") { ui.toast("Fond introuvable", "warn"); return fresh(); }
    Object.assign(D, { id: p.id, name: p.name, clientId: p.clientId, orderId: p.orderId, universeId: p.universeId, data: { ...E.newData(), ...U.deepClone(p.data) }, sel: -1, hist: [], hi: -1, bitmap: null });
    D.data.els.forEach((e) => { if (!e.id) e.id = U.uid("e"); });
    pushHist(); D.dirty = false;
  };
  const flush = () => {
    if (!D.dirty || !D.data) return;
    const copy = { ...D, data: U.deepClone(D.data) };
    D.dirty = false;
    save({ silent: true, from: copy }).then(() => ui.toast(copy.id ? `« ${copy.name} » enregistré` : "Brouillon enregistré dans Créations"));
  };
  const prepare = (params) => {
    /* Création supprimée ou données restaurées entre-temps : on repart d'un état propre */
    if (D.id && !SC.store.get("projects", D.id)) Object.assign(D, { id: null, data: null, dirty: false });
    if (D.clientId && !SC.store.get("clients", D.clientId)) D.clientId = null;
    if (D.orderId && !SC.store.get("orders", D.orderId)) D.orderId = null;
    if (params.id) { if (D.id !== params.id) { flush(); load(params.id); } }
    else if (params.new) {
      flush(); fresh({ format: params.format, clientId: params.client, orderId: params.order });
      /* Image transmise depuis Inspirations */
      if (params.img && SC.store.get("assets", params.img)) { D.data.imageAssetId = params.img; pushHist(); }
      SC.router.replaceParams({});
    }
    else if (!D.data) fresh();
    else if (D.id) SC.router.replaceParams({ id: D.id });
  };

  async function save({ silent = false, from = D } = {}) {
    const st = SC.store, u = st.universe(from.universeId);
    const thumb = await E.thumb(from.data, u);
    const p = (from.id && st.get("projects", from.id)) || { kind: "wallpaper" };
    Object.assign(p, { name: (from.name || "").trim() || "Fond", clientId: from.clientId, orderId: from.orderId, universeId: from.universeId, data: U.deepClone(from.data), thumb });
    const isNew = !from.id;
    await st.save("projects", p, { log: ["project", `${isNew ? "Fond créé" : "Fond enregistré"} : ${p.name}`] });
    if (from === D) { D.id = p.id; D.dirty = false; if (SC.router.current() === "wallpaper-studio") SC.router.replaceParams({ id: p.id }); updateState(); }
    if (!silent) ui.toast("Fond enregistré");
    return p;
  }
  SC.wallpaperStudio = { save, state: D };

  /* ---------- Dessin ---------- */
  const paint = () => {
    if (!cv) return;
    E.paint(cv.getContext("2d"), D.data, 1, { bitmap: D.bitmap, universe: universe(), images: D.images });
    overlay();
  };
  const overlay = () => {
    if (!oc) return;
    E.overlay(oc, D.data, D.sel);
    const mode = guide();
    if (mode === "off") return;
    const x = oc.getContext("2d"), W = D.data.w, H = D.data.h, k = oc.width / (oc.getBoundingClientRect().width || oc.width);
    x.save();
    x.strokeStyle = "rgba(255,255,255,.55)"; x.fillStyle = "rgba(255,255,255,.55)"; x.lineWidth = 1.5 * k; x.setLineDash([6 * k, 6 * k]);
    x.font = `600 ${11 * k}px -apple-system, "Segoe UI", sans-serif`; x.textBaseline = "top";
    /* Libellé ajusté à la largeur du repère : police réduite, puis libellé court, jamais coupé par le cadre. */
    const band = (y0, y1, label, short) => {
      x.strokeRect(W * 0.06, H * y0, W * 0.88, H * (y1 - y0));
      const maxW = W * 0.88 - 12 * k;
      let size = 11 * k, t = label;
      const fit = () => { x.font = `600 ${size}px -apple-system, "Segoe UI", sans-serif`; return x.measureText(t).width <= maxW; };
      while (!fit() && size > 8 * k) size -= 0.5 * k;
      if (!fit()) { t = short; size = 11 * k; while (!fit() && size > 7 * k) size -= 0.5 * k; }
      x.fillText(t, W * 0.06 + 6 * k, H * y0 + 5 * k);
    };
    const label = (t, lx, ly) => { x.font = `600 ${11 * k}px -apple-system, "Segoe UI", sans-serif`; x.fillText(t, lx, ly); };
    const rrect = (rx, ry, rw, rh, rr) => { x.beginPath(); x.roundRect ? x.roundRect(rx, ry, rw, rh, rr) : x.rect(rx, ry, rw, rh); x.stroke(); };
    if (mode === "lock" || mode === "home") {
      /* Proportions indicatives d'un iPhone récent (portrait) : à confirmer sur l'appareil du client. */
      const r = H * 0.022, iw = W * 0.32, iy = H * 0.013;
      rrect((W - iw) / 2, iy, iw, r * 2, r);
      if (mode === "lock") {
        band(0.07, 0.105, "Date (indicatif)", "Date");
        band(0.105, 0.24, "Heure · écran verrouillé (indicatif)", "Heure (indicatif)");
        band(0.25, 0.31, "Widgets de l’écran verrouillé (indicatif)", "Widgets (indicatif)");
        const br = W * 0.075, by = H * 0.915;
        [[W * 0.16, by], [W * 0.84, by]].forEach(([cx, cy]) => { x.beginPath(); x.arc(cx, cy, br, 0, Math.PI * 2); x.stroke(); });
        label("Lampe · Appareil photo", W * 0.06 + 6 * k, by - br - 18 * k);
      } else {
        band(0.0, 0.05, "Barre d’état", "État");
        /* Grille d'apps : 4 colonnes, 6 rangées, puis le Dock. */
        const gx = W * 0.075, gw = W * 0.85, cw = gw / 4, s0 = cw * 0.62, top = H * 0.075, rowH = H * 0.118;
        for (let rI = 0; rI < 6; rI++) for (let c = 0; c < 4; c++) rrect(gx + c * cw + (cw - s0) / 2, top + rI * rowH, s0, s0, s0 * 0.22);
        band(0.855, 0.965, "Dock · accueil (indicatif)", "Dock (indicatif)");
      }
    } else if (mode === "widget") {
      /* Repère d'un widget systemSmall : coins de 23 pt et marges de 16 pt sur 170 pt (mêmes valeurs que Widget Studio). */
      const S = Math.min(W, H), ox = (W - S) / 2, oy = (H - S) / 2, m = (S * 16) / 170;
      rrect(ox, oy, S, S, (S * 23) / 170);
      x.setLineDash([3 * k, 5 * k]); rrect(ox + m, oy + m, S - 2 * m, S - 2 * m, (S * 8) / 170);
      label("Contenu (marges 16 pt) · arrière-plan retiré dans CarPlay", ox + m + 6 * k, oy + m + 5 * k);
    } else if (mode === "safe") {
      const m = Math.min(W, H) * 0.05;
      x.strokeRect(m, m, W - 2 * m, H - 2 * m);
      label("Zone de sécurité (5 %) : gardez les textes à l’intérieur", m + 6 * k, m + 5 * k);
    }
    x.restore();
  };
  const panel = () => { const p = root && root.querySelector("[data-panel]"); if (!p) return; const sc = p.scrollTop; p.innerHTML = panels[D.tab](); p.scrollTop = sc; U.$$("[data-tab]", root).forEach((b) => b.classList.toggle("on", b.dataset.tab === D.tab)); };
  const changed = () => { pushHist(); paint(); panel(); };

  const updateState = () => {
    if (!root) return;
    const s = root.querySelector("[data-state]");
    if (s) s.innerHTML = (!D.id ? ui.badge("Brouillon", "warn") : D.dirty ? ui.badge("Modifié", "warn") : ui.badge("Enregistré", "ok")) + ui.installBadge(installOf());
    const u = root.querySelector("[data-undo]"), r = root.querySelector("[data-redo]");
    if (u) u.disabled = D.hi <= 0;
    if (r) r.disabled = D.hi >= D.hist.length - 1;
  };

  /* ---------- Champs ---------- */
  const val = (scope, k) => (scope === "e" ? D.data.els[D.sel] || {} : D.data)[k];
  const sl = (label, scope, k, min, max, step = 1, mult = 1, unit = "") => {
    const v = U.round((+val(scope, k) || 0) * mult, 1);
    return `<label class="field"><span>${label}<output>${v}${unit}</output></span><input type="range" data-s="${scope}" data-k="${k}" data-mult="${mult}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
  };
  const colorF = (label, scope, k) => `<label class="field"><span>${label}</span><div class="color-field"><input type="color" data-s="${scope}" data-k="${k}" value="${String(val(scope, k) || "#FFFFFF").slice(0, 7)}"><input class="input" data-s="${scope}" data-k="${k}" data-hex value="${String(val(scope, k) || "").slice(0, 7).toUpperCase()}" maxlength="7"></div></label>`;

  const selUI = () => {
    const e = D.data.els[D.sel];
    if (!e) return `<p class="tiny faint mt-14">Sélectionnez un élément sur la composition ou dans les calques.</p>`;
    const isT = e.k === "txt", isI = e.k === "img";
    const ia = isI && e.assetId && SC.store.get("assets", e.assetId);
    return `<div class="sel-box"><div class="row between"><h4>${isT ? "Texte" : isI ? "Logo / image" : E.label(e)}</h4>
        <div class="row" style="gap:2px">
          <button class="icon-btn sm" data-el="up" aria-label="Monter" data-tip="Monter">${U.icon("up", "sm")}</button>
          <button class="icon-btn sm" data-el="down" aria-label="Descendre" data-tip="Descendre">${U.icon("down", "sm")}</button>
          <button class="icon-btn sm" data-el="dup" aria-label="Dupliquer" data-tip="Dupliquer">${U.icon("copy", "sm")}</button>
          <button class="icon-btn sm" data-el="del" aria-label="Supprimer" data-tip="Supprimer (⌫)">${U.icon("trash", "sm")}</button></div></div>
      <label class="field"><span>Nom du calque</span><input class="input" data-s="e" data-k="name" maxlength="30" value="${U.esc(e.name || "")}" placeholder="${U.esc(E.label({ ...e, name: "" }))}"></label>
      ${isI ? `<div class="img-field">${ia ? `<img src="${SC.store.url(ia)}" alt="">` : ""}<div class="grow"><div class="small ellipsis">${ia ? U.esc(ia.name) : "Aucune image choisie"}</div>${ia ? `<div class="tiny faint">${ia.w}×${ia.h} px · proportions conservées</div>` : ""}</div></div>
        <div class="row wrap mt-8"><button class="btn sm" data-do="elimg">${U.icon("upload")}Importer</button><button class="btn sm ghost" data-do="elpick">${U.icon("library")}Bibliothèque</button></div>
        ${sl("Largeur", "e", "w", 8, Math.max(D.data.w, D.data.h) * 1.5, 1, 1, " px")}${sl("Arrondi des coins", "e", "rad", 0, Math.round(Math.min(D.data.w, D.data.h) / 4), 1, 1, " px")}`
      : isT ? `<label class="field"><span>Contenu</span><textarea class="textarea" rows="3" data-s="e" data-k="t">${U.esc(e.t)}</textarea></label>
        <label class="field"><span>Police</span><select class="select" data-s="e" data-k="f">${E.FONTS.map(([, l, css]) => `<option value="${U.esc(css)}" ${css === e.f ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="field"><span>Graisse</span><select class="select" data-s="e" data-k="wt" data-num>${ui.options(SC.schema.WEIGHTS.map((w) => [w[2], w[1]]), e.wt || 700)}</select></label>
        ${sl("Taille", "e", "size", 12, Math.round(Math.max(D.data.w, D.data.h) * 0.3), 1, 1, " px")}
        <div class="field"><span class="field-label">Alignement</span><div class="seg full">${[["left", "Gauche"], ["center", "Centre"], ["right", "Droite"]].map(([v, l]) => `<button type="button" data-al="${v}" class="${e.al === v ? "on" : ""}">${l}</button>`).join("")}</div></div>`
      : sl("Largeur", "e", "w", 4, Math.max(D.data.w, D.data.h) * 2, 1, 1, " px") + (e.k === "rect" ? sl("Hauteur", "e", "h", 2, Math.max(D.data.w, D.data.h), 1, 1, " px") : "")}
      ${isI ? "" : colorF("Couleur", "e", "c")}${sl("Opacité", "e", "op", 0, 100, 1, 100, " %")}${sl("Rotation", "e", "r", -180, 180, 1, 1, "°")}</div>`;
  };

  const panels = {
    image: () => {
      const a = D.data.imageAssetId && SC.store.get("assets", D.data.imageAssetId);
      return `<h4>Image</h4>
        ${a ? `<div class="img-field"><img src="${SC.store.url(a)}" alt=""><div class="grow"><div class="small ellipsis" title="${U.esc(a.name)}">${U.esc(a.name)}</div><div class="tiny faint">${a.w}×${a.h} px</div></div></div>` : `<p class="tiny faint">JPG, PNG ou WEBP · 25 Mo maximum. Vous pouvez aussi déposer une image sur la zone de travail.</p>`}
        <div class="row wrap mt-8"><button class="btn sm" data-do="import">${U.icon("upload")}${a ? "Remplacer" : "Importer"}</button><button class="btn sm ghost" data-do="pick">${U.icon("library")}Bibliothèque</button>${a ? `<button class="btn sm ghost danger" data-do="rmimg">${U.icon("trash")}Retirer</button>` : ""}</div>
        ${a ? `<div class="seg full mt-14"><button type="button" data-do="fill">Remplir</button><button type="button" data-do="contain">Contenir</button><button type="button" data-do="reset">Réinitialiser</button></div>
          <div class="field mt-8"><span class="field-label">Recadrage rapide</span><div class="seg full">${[["top", "Haut"], ["bottom", "Bas"], ["left", "Gauche"], ["right", "Droite"], ["center", "Centre"]].map(([v, l]) => `<button type="button" data-crop="${v}">${l}</button>`).join("")}</div></div>
          ${sl("Zoom", "d", "zoom", 10, 400, 1, 100, " %")}${sl("Position X", "d", "ix", -D.data.w, D.data.w, 1, 1, " px")}${sl("Position Y", "d", "iy", -D.data.h, D.data.h, 1, 1, " px")}${sl("Rotation", "d", "rot", -180, 180, 1, 1, "°")}
          <h4 class="mt-14">Filtres</h4>
          ${E.FILTER_OK ? `<div class="chips filter-chips">${E.FILTERS.map(([id, l]) => `<button type="button" class="chip ${E.filterOf(D.data)[0] === id ? "on" : ""}" data-filter="${id}" aria-pressed="${E.filterOf(D.data)[0] === id}">${l}</button>`).join("")}</div>
          <p class="tiny faint mt-6">Préréglage actuel : ${U.esc(E.filterOf(D.data)[1])}. Chaque curseur reste modifiable.</p>
          <h4 class="mt-14">Réglages</h4>
          ${sl("Luminosité", "d", "bri", 0, 200, 1, 1, " %") + sl("Contraste", "d", "con", 0, 200, 1, 1, " %") + sl("Saturation", "d", "sat", 0, 200, 1, 1, " %") + sl("Noir et blanc", "d", "gray", 0, 100, 1, 1, " %") + sl("Sépia", "d", "sepia", 0, 100, 1, 1, " %") + sl("Teinte", "d", "hue", -180, 180, 1, 1, "°") + sl("Flou", "d", "blur", 0, 40, 1, 1, " px")}` : `<div class="note warn">${U.icon("alert")}<div>Ce navigateur ne prend pas en charge les filtres d’image du canvas. Utilisez Chrome, Edge ou Safari 18+.</div></div>`}` : ""}
        <h4 class="mt-14">Voile et vignettage</h4>
        <p class="tiny faint">Assombrit ou teinte toute la composition sous les textes : utile pour la lisibilité de l’heure sur l’écran verrouillé.</p>
        ${colorF("Couleur du voile", "d", "veil")}${sl("Opacité du voile", "d", "veilOp", 0, 80, 1, 100, " %")}${sl("Vignettage", "d", "vignette", 0, 90, 1, 100, " %")}`;
    },
    text: () => `<h4>Texte</h4><button class="btn sm" data-add="txt">${U.icon("plus")}Ajouter un texte</button>${selUI()}`,
    shapes: () => `<h4>Formes et décors</h4><div class="chips">${E.SHAPES.filter((s) => s[0] !== "txt").map(([k, l]) => `<button class="chip" data-add="${k}">${U.icon("plus", "sm")}${l}</button>`).join("")}</div>
      <h4 class="mt-14">Logo ou image</h4><p class="tiny faint">PNG transparent conseillé pour un logo. Proportions conservées.</p>
      <div class="row wrap"><button class="btn sm" data-do="addimg">${U.icon("upload")}Importer un logo</button><button class="btn sm ghost" data-do="addpick">${U.icon("library")}Depuis la bibliothèque</button></div>${selUI()}`,
    layers: () => `<h4>Calques</h4><div class="layers">
        ${D.data.els.map((e, i) => i).reverse().map((i) => { const e = D.data.els[i]; return `<div class="layer ${i === D.sel ? "on" : ""} ${e.hidden ? "off" : ""}" data-pick="${i}">
          <i class="swatch" style="background:${e.k === "img" ? "transparent" : e.c}">${e.k === "img" ? U.icon("image", "sm") : ""}</i><span class="grow ellipsis">${U.esc(E.label(e))}</span>
          <button class="icon-btn sm" data-vis="${i}" aria-label="${e.hidden ? "Afficher" : "Masquer"}">${U.icon(e.hidden ? "eyeOff" : "eye", "sm")}</button>
          <button class="icon-btn sm ${e.locked ? "active" : ""}" data-lock="${i}" aria-label="${e.locked ? "Déverrouiller" : "Verrouiller"}">${U.icon("lock", "sm")}</button></div>`; }).join("")}
        <div class="layer fixed">${U.icon("image", "sm")}<span class="grow">Image${D.data.imageAssetId ? "" : " (aucune)"}</span></div>
        <div class="layer fixed">${U.icon("palette", "sm")}<span class="grow">Fond · ${D.data.bgMode === "universe" ? U.esc(universe().name) : D.data.bgMode === "solid" ? "couleur unie" : D.data.bgMode === "gradient" ? "dégradé" : "transparent"}</span></div></div>${selUI()}`,
    format: () => {
      const f = fmt();
      const groups = [...new Set(E.FORMATS.map((x) => x.group))];
      return `<h4>Format</h4>${groups.map((g) => `<div class="tiny faint mt-8 mb-6">${g}</div><div class="fmt-list">${E.FORMATS.filter((x) => x.group === g).map((x) => `<button class="fmt ${f && f.id === x.id ? "on" : ""}" data-fmt="${x.id}"><span>${U.esc(x.label)}</span><span class="tiny faint num">${x.w}×${x.h}</span></button>`).join("")}</div>`).join("")}
        <div class="tiny faint mt-14 mb-6">Personnalisé</div>
        <div class="row"><input class="input num" type="number" data-cw value="${D.data.w}" min="320" max="4096" aria-label="Largeur"><span class="faint">×</span><input class="input num" type="number" data-ch value="${D.data.h}" min="320" max="4096" aria-label="Hauteur"><button class="btn sm" data-do="custom">Appliquer</button></div>
        <h4 class="mt-20">Échelle d’export</h4>${ui.seg("sc", [["1", "×1"], ["2", "×2"]], String(D.data.sc || 1), 'style="width:100%"')}
        <p class="tiny faint mt-8 num">Fichier exporté : ${D.data.w * (D.data.sc || 1)} × ${D.data.h * (D.data.sc || 1)} px</p>
        <h4 class="mt-20">Repères</h4>
        <label class="field"><span>Repère affiché</span><select class="select" data-guide>${ui.options(E.GUIDES, guide())}</select></label>
        <p class="tiny faint">Indicatifs, jamais exportés. Écran verrouillé : îlot dynamique, date, heure, widgets, boutons. Écran d’accueil : barre d’état, grille d’apps, Dock. Les positions exactes varient selon le modèle d’iPhone et les réglages du client.</p>`;
    },
    background: () => {
      const d = D.data, st = SC.store;
      return `<h4>Fond</h4>${ui.seg("bg", [["universe", "Univers"], ["solid", "Couleur"], ["gradient", "Dégradé"], ["transparent", "Transparent"]], d.bgMode, 'style="width:100%"')}
        ${d.bgMode === "universe" ? `<div class="uni-grid mt-14">${SC.schema.sortUniverses(st.state.universes).map((u) => `<button class="uni-opt ${u.id === D.universeId ? "on" : ""}" data-uni="${u.id}" aria-pressed="${u.id === D.universeId}"><span class="uni-swatch" style="--c1:${u.bg1};--c2:${u.bg2};--ac:${u.accent}"></span><span class="tiny ellipsis">${U.esc(u.name)}</span></button>`).join("")}</div>` : ""}
        <h4 class="mt-20">Univers des éléments</h4>
        <p class="tiny faint">Applique la police, la graisse et les couleurs de l’univers « ${U.esc(universe().name)} » aux textes et aux formes${d.bgMode === "gradient" || d.bgMode === "solid" ? ", et ses couleurs au fond" : ""}. Positions, tailles, textes et images ne changent pas.</p>
        <button class="btn sm ghost mt-8" data-do="uniapply">${U.icon("palette")}Appliquer l’univers aux éléments</button>
        ${d.bgMode === "solid" ? `<div class="mt-14">${colorF("Couleur de fond", "d", "bgColor")}</div>` : ""}
        ${d.bgMode === "gradient" ? `<div class="mt-14">${colorF("Couleur de départ", "d", "bgColor")}${colorF("Couleur d’arrivée", "d", "bgColor2")}${sl("Angle", "d", "bgAngle", 0, 360, 1, 1, "°")}
          <button class="btn sm ghost" data-do="bgswap">${U.icon("swap")}Inverser les couleurs</button>
          <button class="btn sm ghost" data-do="bguni">${U.icon("palette")}Couleurs de l’univers</button></div>` : ""}
        ${d.bgMode === "transparent" ? `<p class="tiny faint mt-14">La transparence est conservée en PNG. Le JPG et le PDF l’aplatissent sur du noir.</p>` : ""}`;
    },
  };

  const NOTES = {
    iphone: "Fond d’écran iPhone : Photos › Partager › Utiliser en fond d’écran. Le fond de CarPlay, lui, se choisit uniquement parmi ceux proposés par Apple.",
    preview: "Visuel de présentation : à montrer au client ou à publier. Il n’est installable ni sur l’iPhone ni dans CarPlay.",
    oem: "Fond pour l’écran de l’autoradio, livré dans le dossier « cle-usb » (PNG + JPG et mode d’emploi). Il s’affiche dans le menu de l’autoradio, jamais dans CarPlay. Compatibilité selon le modèle : vérifiez-la avant de vendre.",
  };
  const note = () => {
    const f = fmt();
    if (f && f.id === "widget-bg") return "Arrière-plan de widget : visible sur l’écran d’accueil de l’iPhone, retiré automatiquement par CarPlay. Utilisez « Envoyer vers Widget Studio ».";
    return NOTES[installOf()] || NOTES.preview;
  };

  /* ---------- Page ---------- */
  const TABS = [["image", "Image", "image"], ["text", "Texte", "text"], ["shapes", "Formes", "shape"], ["layers", "Calques", "layers"], ["format", "Format", "frame"], ["background", "Fond", "palette"]];
  SC.pages["wallpaper-studio"] = {
    title: "Fonds & visuels", short: "Fonds", icon: "wallpaper",
    render(params) {
      prepare(params);
      const f = fmt(), r = D.data.w / D.data.h;
      return `<div class="editor-head" data-reveal><div><div class="eyebrow">Studio · Fonds d’écran iPhone et visuels</div><h1 class="page-title">Fonds & visuels</h1></div><div class="row wrap" data-state></div></div>
        <div class="editor wp-editor" data-reveal>
          <div class="ed-bar">
            <input class="input ed-name" data-name value="${U.esc(D.name)}" maxlength="60" aria-label="Nom du fond">
            <span class="grow"></span>
            <button class="icon-btn" data-undo data-act="wp.undo" aria-label="Annuler" data-tip="Annuler (⌘Z)">${U.icon("undo")}</button>
            <button class="icon-btn" data-redo data-act="wp.redo" aria-label="Rétablir" data-tip="Rétablir (⇧⌘Z)">${U.icon("redo")}</button>
            <span class="ed-sep"></span>
            <button class="btn sm ghost" data-act="wp.open" aria-label="Ouvrir">${U.icon("folder")}<span class="lbl">Ouvrir</span></button>
            <button class="btn sm ghost" data-act="wp.preview" aria-label="Aperçu">${U.icon("expand")}<span class="lbl">Aperçu</span></button>
            <button class="btn sm ghost" data-act="wp.duplicate" aria-label="Dupliquer">${U.icon("copy")}<span class="lbl">Dupliquer</span></button>
            <button class="btn sm ghost" data-act="wp.asTemplate" aria-label="Enregistrer comme modèle" data-tip="Enregistrer comme modèle réutilisable">${U.icon("templates")}<span class="lbl">Modèle</span></button>
            <button class="btn sm" data-act="wp.export" aria-label="Exporter">${U.icon("export")}<span class="lbl">Exporter</span></button>
            <button class="btn sm primary" data-act="wp.save">${U.icon("save")}Enregistrer</button>
          </div>
          <div class="ed-body three">
            <nav class="ed-tools" aria-label="Outils">${TABS.map(([k, l, ic]) => `<button data-tab="${k}" class="${D.tab === k ? "on" : ""}" aria-label="${l}">${U.icon(ic)}<span>${l}</span></button>`).join("")}</nav>
            <section class="ed-stage wp-stage" data-drop>
              <div class="wp-canvas" style="aspect-ratio:${r};--r:${r}"><canvas data-cv width="${D.data.w}" height="${D.data.h}"></canvas><canvas data-oc width="${D.data.w}" height="${D.data.h}"></canvas></div>
              <div class="stage-foot"><span class="num">${D.data.w} × ${D.data.h} px</span><span>${f ? U.esc(f.label) : "Format personnalisé"}</span><span class="faint">Glisser pour déplacer · molette pour zoomer · flèches pour ajuster</span></div>
            </section>
            <aside class="ed-inspector" data-panel>${panels[D.tab]()}</aside>
          </div>
          <div class="note ${installOf() === "iphone" ? "info" : installOf() === "oem" ? "warn" : ""} ed-note">${U.icon("info")}<div>${note()}</div></div>
        </div>`;
    },
    async mount(r) {
      root = r; cv = r.querySelector("[data-cv]"); oc = r.querySelector("[data-oc]");
      updateState();
      await loadBitmap();
      if (root !== r) return;
      paint();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => root === r && paint());

      r.querySelector("[data-name]").addEventListener("input", (e) => { D.name = e.target.value; D.dirty = true; updateState(); });
      const pt = (e) => { const b = oc.getBoundingClientRect(); return [((e.clientX - b.left) * D.data.w) / b.width, ((e.clientY - b.top) * D.data.h) / b.height]; };
      oc.addEventListener("pointerdown", (e) => {
        const [x, y] = pt(e), i = E.hit(D.data, x, y);
        D.sel = i;
        if (i >= 0 && (D.tab === "image" || D.tab === "format" || D.tab === "background")) D.tab = D.data.els[i].k === "txt" ? "text" : "shapes";
        const el = D.data.els[i];
        drag = { i, x, y, ox: el ? el.x : D.data.ix, oy: el ? el.y : D.data.iy, moved: false };
        oc.setPointerCapture(e.pointerId); overlay(); panel();
      });
      oc.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const [x, y] = pt(e), el = D.data.els[drag.i];
        if (el) { el.x = drag.ox + x - drag.x; el.y = drag.oy + y - drag.y; }
        else if (D.bitmap) { D.data.ix = drag.ox + x - drag.x; D.data.iy = drag.oy + y - drag.y; }
        else return;
        drag.moved = true; paint();
      });
      const end = () => { if (drag && drag.moved) { pushHist(); panel(); } drag = null; };
      oc.addEventListener("pointerup", end); oc.addEventListener("pointercancel", end);
      oc.addEventListener("wheel", (e) => {
        const el = D.data.els[D.sel];
        if (!el && !D.bitmap) return;
        e.preventDefault();
        const f = e.deltaY < 0 ? 1.05 : 0.95;
        if (el) { if (el.k === "txt") el.size = Math.max(8, el.size * f); else { el.w *= f; if (el.k === "rect") el.h *= f; } }
        else D.data.zoom = U.clamp(D.data.zoom * f, 0.1, 4);
        paint(); clearTimeout(wheelT); wheelT = setTimeout(() => { pushHist(); panel(); }, 300);
      }, { passive: false });
      const stage = r.querySelector("[data-drop]");
      stage.addEventListener("dragover", (e) => { e.preventDefault(); stage.classList.add("over"); });
      stage.addEventListener("dragleave", () => stage.classList.remove("over"));
      stage.addEventListener("drop", (e) => { e.preventDefault(); stage.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) importImage(f); });

      r.addEventListener("input", (e) => {
        const t = e.target, k = t.dataset.k;
        if (!k || !t.dataset.s || t.tagName === "SELECT") return;
        const o = t.dataset.s === "e" ? D.data.els[D.sel] : D.data;
        if (!o) return;
        let v = t.value;
        if (t.type === "range") { v = +t.value / (+t.dataset.mult || 1); const out = t.closest(".field").querySelector("output"); if (out) out.textContent = t.value + (t.dataset.unit || ""); }
        else if (t.type === "color") { v = t.value.toUpperCase(); const h = t.closest(".color-field").querySelector("[data-hex]"); if (h) h.value = v; }
        else if (t.hasAttribute("data-hex")) { if (!U.isHex(t.value)) return; v = t.value.toUpperCase(); const c = t.closest(".color-field").querySelector("input[type=color]"); if (c) c.value = v.slice(0, 7); }
        o[k] = v; paint();
      });
      r.addEventListener("change", (e) => {
        const t = e.target;
        if (t.matches("[data-guide]")) { D.guide = t.value; return overlay(); }
        if (!t.dataset.k || !t.dataset.s) return;
        if (t.tagName === "SELECT") { const o = t.dataset.s === "e" ? D.data.els[D.sel] : D.data; if (o) o[t.dataset.k] = t.hasAttribute("data-num") ? +t.value : t.value; paint(); }
        pushHist();
        if (t.tagName === "SELECT" || t.dataset.k === "t" || t.dataset.k === "name") panel();
        else if (t.type === "range" && t.dataset.s === "d") { const f = root.querySelector(".filter-chips"); if (f) panel(); }
      });
      r.addEventListener("click", (e) => {
        const g = (s) => e.target.closest(s);
        let b;
        if ((b = g("[data-tab]"))) { D.tab = b.dataset.tab; return panel(); }
        if ((b = g("[data-add]"))) { const el = E.newEl(b.dataset.add, D.data, universe()); D.data.els.push(el); D.sel = D.data.els.length - 1; return changed(); }
        if ((b = g("[data-vis]"))) { e.stopPropagation(); const el = D.data.els[+b.dataset.vis]; el.hidden = !el.hidden; return changed(); }
        if ((b = g("[data-lock]"))) { e.stopPropagation(); const el = D.data.els[+b.dataset.lock]; el.locked = !el.locked; if (el.locked && D.sel === +b.dataset.lock) D.sel = -1; return changed(); }
        if ((b = g("[data-pick]"))) { D.sel = +b.dataset.pick; overlay(); return panel(); }
        if ((b = g("[data-al]"))) { D.data.els[D.sel].al = b.dataset.al; return changed(); }
        if ((b = g("[data-filter]"))) { const f = E.FILTERS.find((x) => x[0] === b.dataset.filter); if (f) Object.assign(D.data, f[2]); return changed(); }
        if ((b = g("[data-crop]"))) return crop(b.dataset.crop);
        if ((b = g("[data-el]"))) return elAction(b.dataset.el);
        if ((b = g("[data-fmt]"))) {
          const f = E.FORMATS.find((x) => x.id === b.dataset.fmt);
          D.data.fmt = f.id;
          if (f.w === D.data.w && f.h === D.data.h) { pushHist(); return SC.router.refresh(); }
          return setSize(f.w, f.h);
        }
        if ((b = g("[data-uni]"))) { D.universeId = b.dataset.uni; return changed(); }
        if ((b = g("[data-seg]"))) {
          if (b.dataset.seg === "sc") D.data.sc = +b.dataset.v;
          else if (b.dataset.seg === "bg") D.data.bgMode = b.dataset.v;
          return changed();
        }
        if ((b = g("[data-do]"))) return doAction(b.dataset.do);
      });
      keyH = (e) => {
        if (ui.hasModal()) return;
        const mod = e.metaKey || e.ctrlKey, inField = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
        if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); save(); return; }
        if (inField) return;
        if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); SC.actions[e.shiftKey ? "wp.redo" : "wp.undo"](); return; }
        const el = D.data.els[D.sel];
        if (!el) return;
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); elAction("del"); }
        else if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          const s = e.shiftKey ? 10 : 1;
          if (e.key === "ArrowLeft") el.x -= s; if (e.key === "ArrowRight") el.x += s; if (e.key === "ArrowUp") el.y -= s; if (e.key === "ArrowDown") el.y += s;
          paint(); clearTimeout(wheelT); wheelT = setTimeout(pushHist, 400);
        } else if (e.key === "Escape") { D.sel = -1; overlay(); panel(); }
      };
      document.addEventListener("keydown", keyH);
      unloadH = (e) => { if (D.dirty) { e.preventDefault(); e.returnValue = ""; } };
      addEventListener("beforeunload", unloadH);
    },
    unmount() {
      document.removeEventListener("keydown", keyH); removeEventListener("beforeunload", unloadH);
      root = cv = oc = null; drag = null;
      if (D.id) flush();
    },
  };

  /* ---------- Opérations ---------- */
  const setSize = (w, h) => {
    w = U.clamp(Math.round(w) || 0, 320, 4096); h = U.clamp(Math.round(h) || 0, 320, 4096);
    if (w === D.data.w && h === D.data.h) return;
    E.resize(D.data, w, h); pushHist(); SC.router.refresh();
  };
  const elAction = (a) => {
    const els = D.data.els, el = els[D.sel];
    if (!el) return;
    if (a === "del") { els.splice(D.sel, 1); D.sel = -1; }
    else if (a === "dup") { els.push({ ...U.deepClone(el), id: U.uid("e"), x: el.x + 30, y: el.y + 30 }); D.sel = els.length - 1; }
    else if (a === "up" || a === "down") { const j = D.sel + (a === "up" ? 1 : -1); if (j < 0 || j >= els.length) return; [els[D.sel], els[j]] = [els[j], els[D.sel]]; D.sel = j; }
    changed();
  };
  async function importImage(f) {
    try {
      const a = await SC.store.addImage(f, { kind: "project", tag: "ressource", clientId: D.clientId });
      await useAsset(a.id); ui.toast("Image importée");
    } catch (err) { ui.toast(err.message, "danger", 4000); }
  }
  async function useAsset(id) {
    Object.assign(D.data, { imageAssetId: id, ix: 0, iy: 0, zoom: 1, rot: 0 });
    await loadBitmap(); D.tab = "image"; changed();
  }
  async function doAction(a) {
    const d = D.data;
    if (a === "import") { const [f] = await U.pickFiles({ accept: "image/jpeg,image/png,image/webp" }); if (f) importImage(f); }
    else if (a === "pick") { const id = await SC.pickAsset(); if (id) useAsset(id); }
    else if (a === "rmimg") { d.imageAssetId = null; D.bitmap = null; changed(); }
    else if (a === "fill") { Object.assign(d, { ix: 0, iy: 0, rot: 0, zoom: 1 }); changed(); }
    else if (a === "contain" && D.bitmap) { const b = D.bitmap, base = Math.max(d.w / b.width, d.h / b.height); Object.assign(d, { ix: 0, iy: 0, zoom: Math.min(d.w / b.width, d.h / b.height) / base }); changed(); }
    else if (a === "reset") { Object.assign(d, { ix: 0, iy: 0, zoom: 1, rot: 0, bri: 100, con: 100, sat: 100, blur: 0, gray: 0, sepia: 0, hue: 0, vignette: 0, veilOp: 0 }); changed(); }
    else if (a === "custom") setSize(+root.querySelector("[data-cw]").value, +root.querySelector("[data-ch]").value);
    else if (a === "addimg" || a === "addpick" || a === "elimg" || a === "elpick") {
      const id = await chooseImage(a.endsWith("pick"));
      if (!id) return;
      if (a.startsWith("add")) { const el = E.newEl("img", D.data, universe()); el.assetId = id; D.data.els.push(el); D.sel = D.data.els.length - 1; D.tab = "shapes"; }
      else { const el = D.data.els[D.sel]; if (!el || el.k !== "img") return; el.assetId = id; }
      D.images = await E.loadImages(D.data); changed();
    }
    else if (a === "bgswap") { [d.bgColor, d.bgColor2] = [d.bgColor2, d.bgColor]; changed(); }
    else if (a === "uniapply") { const st = SC.store, u = universe(); E.applyUniverse(d, u, d.uniApplied && d.uniApplied !== u.id ? st.get("universes", d.uniApplied) : null); ui.toast(`Univers « ${u.name} » appliqué aux éléments`, "ok", 1800); changed(); }
    else if (a === "bguni") { const u = universe(); Object.assign(d, { bgColor: u.bg1, bgColor2: u.bg2 }); changed(); }
  }
  /* Image d'un élément « Logo / image » : importée (rattachée au client) ou choisie dans la bibliothèque. */
  async function chooseImage(fromLibrary) {
    if (fromLibrary) return SC.pickAsset();
    const [f] = await U.pickFiles({ accept: "image/png,image/jpeg,image/webp" });
    if (!f) return null;
    try { const a = await SC.store.addImage(f, { kind: "project", tag: "logo", clientId: D.clientId, orderId: D.orderId }); return a.id; }
    catch (err) { ui.toast(err.message, "danger", 4000); return null; }
  }
  /* Recadrage rapide : place un bord de l'image contre le bord du format (rotation ignorée). */
  function crop(side) {
    const d = D.data, b = D.bitmap;
    if (!b) return;
    const k = Math.max(d.w / b.width, d.h / b.height) * d.zoom, dw = b.width * k, dh = b.height * k;
    if (side === "center") Object.assign(d, { ix: 0, iy: 0 });
    else if (side === "top") d.iy = (dh - d.h) / 2;
    else if (side === "bottom") d.iy = (d.h - dh) / 2;
    else if (side === "left") d.ix = (dw - d.w) / 2;
    else if (side === "right") d.ix = (d.w - dw) / 2;
    changed();
  }

  const step = (k) => { const j = D.hi + k; if (j < 0 || j >= D.hist.length) return; D.hi = j; const keep = D.data.imageAssetId; D.data = JSON.parse(D.hist[j]); D.dirty = true; D.sel = Math.min(D.sel, D.data.els.length - 1); const sized = cv && (cv.width !== D.data.w || cv.height !== D.data.h); if (sized) return SC.router.refresh(); (keep !== D.data.imageAssetId ? loadBitmap() : E.loadImages(D.data).then((m) => { D.images = m; })).then(() => { paint(); panel(); updateState(); }); };
  SC.actions["wp.undo"] = () => step(-1);
  SC.actions["wp.redo"] = () => step(1);
  SC.actions["wp.save"] = () => save();
  SC.actions["wp.asTemplate"] = async () => { const p = await save({ silent: true }); if (p) SC.projects.saveAsTemplate(p.id); };
  SC.actions["wp.duplicate"] = async () => { const p = await save({ silent: true }); const c = await SC.projects.duplicate(p.id); if (c) SC.router.go("wallpaper-studio", { id: c.id }); };
  SC.actions["wp.open"] = () => {
    const list = SC.store.state.projects.filter((p) => p.kind === "wallpaper");
    ui.modal({
      title: "Ouvrir un fond ou un visuel", size: "lg",
      body: list.length ? `<div class="grid g-4">${list.map((p) => ui.projectCard(p, { compact: true }).replace("data-reveal", "")).join("")}</div>` : ui.empty("wallpaper", "Aucun fond enregistré"),
      foot: `<button class="btn ghost" data-close>Fermer</button><a class="btn primary" href="#wallpaper-studio?new=1" data-close>${U.icon("plus")}Nouveau fond</a>`,
      onMount: (el, close) => el.addEventListener("click", (e) => { if (e.target.closest(".pcard")) close(); }),
    });
  };
  SC.actions["wp.preview"] = () => {
    const f = fmt();
    ui.modal({
      title: `Aperçu · ${f ? f.label : "format personnalisé"}`, size: "xl", cls: "preview-sheet",
      body: `<div class="wp-preview"><canvas></canvas></div><p class="tiny faint mt-8">${D.data.w} × ${D.data.h} px · rendu du fichier seul. ${U.esc(note())}</p>`,
      onMount(el) { const c = el.querySelector("canvas"); c.width = D.data.w; c.height = D.data.h; E.paint(c.getContext("2d"), D.data, 1, { bitmap: D.bitmap, universe: universe(), images: D.images }); },
    });
  };
  SC.actions["wp.export"] = (el) => ui.menu(el, [
    { label: `PNG · ${D.data.w * (D.data.sc || 1)}×${D.data.h * (D.data.sc || 1)}`, icon: "image", run: async () => SC.exporter.wallpaper(await save({ silent: true }), "png") },
    { label: "JPG", icon: "image", run: async () => SC.exporter.wallpaper(await save({ silent: true }), "jpg") },
    { label: "WebP", icon: "image", run: async () => SC.exporter.wallpaper(await save({ silent: true }), "webp") },
    { label: "Configuration JSON", icon: "tag", run: async () => SC.exporter.json(await save({ silent: true })) },
    { label: "PDF (impression, validation client)", icon: "print", run: async () => SC.exporter.wallpaper(await save({ silent: true }), "pdf") },
    "-",
    { label: "Envoyer vers Widget Studio (arrière-plan)", icon: "widget", run: sendToWidget },
  ]);
  async function sendToWidget() {
    const p = await save({ silent: true });
    const d = U.deepClone(D.data);
    const s = 1024 / Math.max(d.w, d.h);
    const c = await E.renderTo(d, s, universe());
    const blob = await U.canvasToBlob(c, "image/png");
    const file = new File([blob], U.slug(p.name) + "-widget.png", { type: "image/png" });
    const a = await SC.store.addImage(file, { kind: "project", tag: "ressource", clientId: p.clientId, orderId: p.orderId, sourceProjectId: p.id });
    ui.toast("Image envoyée vers Widget Studio");
    SC.router.go("widget-studio", { new: "1", bg: a.id, ...(p.clientId ? { client: p.clientId } : {}) });
  }
})(window.SC);
