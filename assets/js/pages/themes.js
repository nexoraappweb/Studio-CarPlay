/* Studio CarPlay — Thèmes : collections de widgets assortis, prêtes à vendre.
   Une ou plusieurs illustrations sont déclinées en horloge, calendrier, compte à rebours, date, message…
   Les widgets générés sont de vraies créations « widget » : installables dans CarPlay via l'app iOS. */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema, ui = SC.ui, R = SC.widgetRender, T = SC.themeEngine;
  const TH = { id: null, name: "Nouveau thème", clientId: null, orderId: null, data: null, dirty: false, gen: [], board: "dark", busy: false, token: 0 };
  let root = null, unloadH = null;

  const theme = () => ({ id: TH.id, kind: "theme", name: TH.name.trim() || "Thème", clientId: TH.clientId, orderId: TH.orderId, data: TH.data });

  /* ---------- État ---------- */
  const fresh = () => Object.assign(TH, { id: null, name: "Nouveau thème", clientId: null, orderId: null, data: T.newData(), dirty: false, gen: [] });
  const load = (id) => {
    const p = SC.store.get("projects", id);
    if (!p || p.kind !== "theme") { ui.toast("Thème introuvable", "warn"); return fresh(); }
    Object.assign(TH, { id: p.id, name: p.name, clientId: p.clientId || null, orderId: p.orderId || null, data: T.normalize(p.data), dirty: false, gen: [] });
  };
  const mode = (params) => (params.id || params.draft || params.new ? "editor" : "list");
  const prepare = (params) => {
    if (TH.id && !SC.store.get("projects", TH.id)) Object.assign(TH, { id: null, data: null, dirty: false });
    if (params.id) { if (TH.id !== params.id || !TH.data) load(params.id); }
    else if (params.new) { fresh(); SC.router.replaceParams({ draft: "1" }); }
    else if (params.draft && !TH.data) fresh();
  };

  const get = (path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), TH.data);
  const set = (path, v) => { const ks = path.split("."); const last = ks.pop(); ks.reduce((o, k) => (o[k] = o[k] || {}), TH.data)[last] = v; };
  const touch = () => { TH.dirty = true; updateState(); };

  /* ---------- Liste ---------- */
  const card = (p) => {
    const d = T.normalize(p.data), n = T.widgets(p).length, s = T.status(d.product.status);
    return `<article class="pcard th-card" data-reveal>
      <a class="pcard-thumb k-theme" href="#themes?id=${p.id}" aria-label="Ouvrir le thème ${U.esc(p.name)}">${p.thumb ? `<img src="${p.thumb}" alt="" loading="lazy">` : `<div class="thumb-icon">${U.icon("layers", "lg")}</div>`}</a>
      <div class="pcard-body"><a class="pcard-name th-name" href="#themes?id=${p.id}" title="${U.esc(p.name)}">${U.esc(p.name)}</a>
      <div class="meta">${U.plural(n, "widget", "widgets")} · ${U.esc((T.CATEGORIES.find((c) => c[0] === d.category) || ["", ""])[1])}${d.product.model === "unique" && /\d/.test(d.product.price) ? ` · ${U.esc(d.product.price)} €` : ""} · ${U.esc(U.relTime(p.updatedAt))}</div>
      <div class="pcard-foot">${ui.badge(s[1], s[2])}</div></div>
      <button class="icon-btn sm pcard-more" data-act="th.menu" data-id="${p.id}" aria-label="Actions">${U.icon("more")}</button></article>`;
  };
  const list = () => {
    const st = SC.store, themes = st.state.projects.filter((p) => p.kind === "theme");
    return ui.head({ eyebrow: "Studio · Collections", title: "Thèmes", sub: "Une illustration déclinée en widgets assortis (horloge, calendrier, compte à rebours…), prêts à installer dans CarPlay et à vendre.",
      actions: `<button class="btn primary" data-act="th.new">${U.icon("plus")}Nouveau thème</button>` }) +
      `<section class="card th-start" data-reveal><div class="row between wrap"><div><h3>Démarrer avec une scène</h3><p class="small faint">Illustrations originales générées par le studio, libres de droits. Vous pouvez aussi importer vos propres visuels.</p></div></div>
        <div class="th-scenes mt-14">${T.SCENES.map((s) => `<button class="th-scene" data-act="th.fromScene" data-scene="${s.id}"><canvas data-scene-prev="${s.id}" width="320" height="180"></canvas><span><b>${U.esc(s.name)}</b><span class="tiny faint">${U.esc(s.tagline)}</span></span></button>`).join("")}</div></section>` +
      (themes.length ? `<div class="grid g-3 mt-20">${themes.map(card).join("")}</div>` : `<div class="mt-20">${ui.empty("layers", "Aucun thème", "Créez un thème à partir d’une scène ou de vos illustrations.")}</div>`) +
      `<div class="grid g-3 mt-20">
        <div class="card" data-reveal><h3>${U.icon("check", "sm")} Ce que vous vendez</h3><p class="small mt-8">Des widgets assortis, installables sur la page Widgets de CarPlay (iOS 26 ou ultérieur) et sur l’iPhone, livrés dans un fichier .studiocarplay ouvert par votre app.</p></div>
        <div class="card" data-reveal><h3>${U.icon("phone", "sm")} Ce que fait le client</h3><p class="small mt-8">Il installe l’app, ouvre le thème, touche « Appliquer le thème », puis ajoute les widgets dans Réglages › Général › CarPlay › Widgets.</p></div>
        <div class="card" data-reveal><h3>${U.icon("alert", "sm")} Ce qui est interdit</h3><p class="small mt-8">Vendre un personnage, un logo ou une marque sans l’accord de l’ayant droit. Promettre un fond d’écran ou des icônes CarPlay personnalisés : Apple ne le permet pas.</p></div>
      </div>`;
  };

  /* ---------- Éditeur ---------- */
  const field = (label, path, { ph = "", max = 60, type = "text" } = {}) => `<label class="field"><span>${label}</span><input class="input" type="${type}" data-k="${path}" value="${U.esc(get(path) || "")}" placeholder="${U.esc(ph)}" maxlength="${max}"></label>`;
  const select = (label, path, opts) => `<label class="field"><span>${label}</span><select class="select" data-k="${path}" data-struct>${ui.options(opts, get(path))}</select></label>`;
  const seg = (label, path, opts) => `<div class="field"><span class="field-label">${label}</span><div class="seg full">${opts.map(([v, l]) => `<button type="button" data-set="${path}" data-v="${v}" class="${String(get(path)) === String(v) ? "on" : ""}">${U.esc(l)}</button>`).join("")}</div></div>`;

  const itemRow = (it, i, all) => {
    const K = T.item(it.kind), L = TH.data.illustrations;
    const sub = !it.on ? "" :
      it.kind === "countdown" ? `<div class="form-grid th-sub"><label class="field"><span>Événement</span><input class="input" data-item-f="label" data-key="${it.key}" value="${U.esc(it.label)}" maxlength="24" placeholder="Ex. Noël"></label><label class="field"><span>Date</span><input class="input" type="date" data-item-f="target" data-key="${it.key}" value="${U.esc(it.target)}"></label></div>`
      : it.kind === "text" ? `<label class="field th-sub"><span>Message</span><input class="input" data-item-f="text" data-key="${it.key}" value="${U.esc(it.text)}" maxlength="40" placeholder="2 à 3 mots"></label>`
      : it.kind === "time" || it.kind === "date" ? `<label class="field th-sub"><span>Surtitre</span><input class="input" data-item-f="label" data-key="${it.key}" value="${U.esc(it.label)}" maxlength="24" placeholder="Facultatif"></label>` : "";
    const pick = it.on && L.length > 1 ? `<label class="field th-sub"><span>Illustration</span><select class="select" data-item-f="illus" data-key="${it.key}">${ui.options([["-1", "Automatique"], ...L.map((_, j) => [String(j), `Illustration ${j + 1}`])], String(it.illus))}</select></label>` : "";
    return `<div class="th-item ${it.on ? "on" : ""}">
      <div class="th-item-head"><label class="th-check"><input type="checkbox" data-item-on="${it.key}" ${it.on ? "checked" : ""}>${U.icon(K.icon, "sm")}<span>${U.esc(K.label)}</span></label>
        <span class="grow"></span>
        <button class="icon-btn sm" data-item-move="-1" data-key="${it.key}" ${i === 0 ? "disabled" : ""} aria-label="Monter">${U.icon("up", "sm")}</button>
        <button class="icon-btn sm" data-item-move="1" data-key="${it.key}" ${i === all.length - 1 ? "disabled" : ""} aria-label="Descendre">${U.icon("down", "sm")}</button>
        <button class="icon-btn sm" data-item-del="${it.key}" aria-label="Retirer">${U.icon("x", "sm")}</button></div>${sub}${pick}</div>`;
  };

  const inspector = () => {
    const d = TH.data, st = SC.store, p = d.product;
    const illus = d.illustrations.map((id, i) => { const a = st.get("assets", id); return `<div class="th-ill">${a ? `<img src="${st.url(a)}" alt="">` : `<span class="th-missing">${U.icon("alert", "sm")}</span>`}<span class="th-ill-n">${i + 1}</span>
      ${i > 0 ? `<button class="icon-btn sm th-ill-first" data-illus-first="${i}" aria-label="Mettre en premier" data-tip="Illustration principale">${U.icon("left", "sm")}</button>` : ""}
      <button class="icon-btn sm th-ill-del" data-illus-del="${i}" aria-label="Retirer l’illustration">${U.icon("x", "sm")}</button></div>`; }).join("");
    const orders = st.state.orders.filter((o) => !TH.clientId || o.clientId === TH.clientId);
    return `
      <section class="insp-sec"><h4>Présentation</h4>
        ${field("Accroche", "tagline", { ph: "Ex. Horloge et calendrier sous la neige", max: 120 })}
        ${select("Catégorie", "category", T.CATEGORIES)}</section>
      <section class="insp-sec"><h4>Illustrations <span class="badge ok plain">Visibles dans CarPlay</span></h4>
        ${d.illustrations.length ? `<div class="th-ills">${illus}</div>` : `<p class="tiny faint mb-14">Aucune illustration. Importez un visuel paysage ou carré (1600 px conseillés), ou générez une scène.</p>`}
        <div class="th-ill-btns"><button class="btn sm" data-act="th.illusImport">${U.icon("upload")}Importer</button><button class="btn sm ghost" data-act="th.illusPick">${U.icon("library")}Bibliothèque</button><button class="btn sm ghost" data-act="th.scene">${U.icon("sparkle")}Générer une scène</button></div>
        ${seg("Répartition", "spread", T.SPREADS)}
        <p class="tiny faint">${d.spread === "panorama" ? "Panorama : l’illustration principale se prolonge d’un emplacement à l’autre (emplacements 1 à 3, dans l’ordre de la page Widgets)." : d.spread === "unique" ? "Chaque widget montre une illustration entière, dans l’ordre de la liste." : "Chaque widget montre une partie différente de l’illustration."} Utilisez uniquement des visuels dont vous détenez les droits.</p></section>
      <section class="insp-sec"><h4>Widgets du thème</h4>
        <p class="tiny faint mb-14">L’ordre de la liste est celui des emplacements dans l’app (1, 2, 3, puis « Design au choix »).</p>
        <div class="th-items">${d.items.map((it, i, a) => itemRow(it, i, a)).join("")}</div>
        <button class="btn sm ghost mt-8" data-act="th.addItem">${U.icon("plus")}Ajouter un widget</button></section>
      <section class="insp-sec"><h4>Style</h4>
        ${select("Police système", "font", S.FONTS.map((f) => [f.id, f.label]))}
        ${select("Graisse", "weight", S.WEIGHTS.map((w) => [w[0], w[1]]))}
        <label class="field"><span>Accent</span><div class="color-field"><input type="color" data-k="accent" value="${d.accent}"><input class="input" data-k="accent" data-hex value="${d.accent}" maxlength="7"></div></label>
        ${d.illustrations.length ? `<button class="btn sm ghost mb-14" data-act="th.accentAuto">${U.icon("palette")}Accent tiré de l’illustration</button>` : ""}
        ${seg("Couleur du texte", "textMode", T.TEXT_MODES)}
        <label class="field"><span>Assombrissement minimal<output>${Math.round(d.minDim * 100)} %</output></span><input type="range" data-k="minDim" data-mult="100" min="0" max="60" step="5" value="${Math.round(d.minDim * 100)}"></label>
        ${select("Décor des textes", "decoration", S.DECORATIONS)}
        <p class="tiny faint">Lisibilité automatique : le studio choisit la couleur du texte et assombrit l’illustration juste assez pour un contraste de 4,5:1.</p></section>
      <section class="insp-sec"><h4>Fiche produit</h4>
        ${seg("Statut", "product.status", T.STATUSES.map((s) => [s[0], s[1]]))}
        ${select("Mode de vente", "product.model", T.MODELS)}
        ${p.model === "unique" ? field("Prix (€)", "product.price", { ph: "4,99", max: 12 }) : ""}
        <label class="field"><span>Description</span><textarea class="textarea" data-k="product.description" rows="3" maxlength="600" placeholder="Ce que contient le thème, pour la page de vente">${U.esc(p.description)}</textarea></label>
        ${select("Droits sur les illustrations", "product.rights", T.RIGHTS)}
        ${field("Précision (licence, source)", "product.rightsNote", { ph: "Ex. licence n°, banque d’images, auteur", max: 160 })}
        ${field("Lien d’achat ou de téléchargement", "product.buyUrl", { ph: "https://", max: 300, type: "url" })}
        <p class="tiny faint">Sans lien, la page de vente utilise le lien de l’app (Réglages). Paiement dans l’app : achat intégré d’Apple obligatoire (règle 3.1.1).</p></section>
      <section class="insp-sec"><h4>Rattachement</h4>
        <label class="field"><span>Client (thème sur mesure)</span><select class="select" data-meta="clientId"><option value="">Aucun : produit du catalogue</option>${ui.options(st.state.clients.map((x) => [x.id, x.name]), TH.clientId)}</select></label>
        <label class="field"><span>Commande</span><select class="select" data-meta="orderId"><option value="">Aucune commande</option>${ui.options(orders.map((o) => [o.id, `CMD-${o.number} · ${st.clientName(o.clientId)}`]), TH.orderId)}</select></label></section>`;
  };

  const editor = () => `<div class="editor-head" data-reveal><div><div class="eyebrow">Studio · Thème de widgets CarPlay</div><h1 class="page-title">Thème</h1></div>
      <div class="row wrap"><a class="btn sm ghost" href="#themes">${U.icon("left")}Tous les thèmes</a>${ui.installBadge("carplay")}<span data-state></span></div></div>
    <div class="editor" data-reveal>
      <div class="ed-bar">
        <input class="input ed-name" data-name value="${U.esc(TH.name)}" maxlength="60" aria-label="Nom du thème">
        <span class="grow"></span>
        <button class="btn sm" data-act="th.export">${U.icon("export")}Exporter</button>
        <button class="btn sm primary" data-act="th.save" data-save>${U.icon("save")}Enregistrer</button>
      </div>
      <div class="ed-body">
        <section class="ed-stage">
          <div class="stage-bar"><span class="small faint">Page Widgets de CarPlay · aperçu</span><span class="grow"></span>${ui.seg("board", [["dark", "", "moon"], ["light", "", "sun"]], TH.board, 'aria-label="Apparence CarPlay"')}</div>
          <div data-gen><div class="th-board ${TH.board}"><div class="th-wait">Calcul des widgets…</div></div></div>
          <p class="stage-legend">${U.icon("info", "sm")}<span>Aperçu indicatif, sans reproduire l’interface d’Apple : CarPlay affiche les widgets en couleur, sans leur arrière-plan, sur le fond choisi par le conducteur. L’illustration étant dessinée dans le widget, elle reste visible. Le nombre de widgets affichés dépend de l’écran du véhicule.</span></p>
          <h4 class="mt-8">Vérifications avant publication</h4><div data-checks class="stack" style="gap:8px"></div>
        </section>
        <aside class="ed-inspector" data-insp>${inspector()}</aside>
      </div>
    </div>`;

  const updateState = () => {
    if (!root) return;
    const el = root.querySelector("[data-state]");
    if (el) { const s = T.status(TH.data.product.status); el.innerHTML = (!TH.id ? ui.badge("Brouillon non enregistré", "warn") : TH.dirty ? ui.badge("Modifié", "warn") : ui.badge("Enregistré", "ok")) + " " + ui.badge(s[1], s[2]); }
  };
  const setBusy = (b) => { if (!root) return; const s = root.querySelector("[data-save]"); if (s) { s.disabled = b; s.classList.toggle("loading", b); } };

  const drawGen = () => {
    if (!root) return;
    const box = root.querySelector("[data-gen]");
    if (!box) return;
    const g = TH.gen, slots = [0, 1, 2];
    box.innerHTML = `<div class="th-board ${TH.board}">${slots.map((i) => g[i] ? `<figure class="th-slot"><canvas data-board="${i}"></canvas><figcaption>Emplacement ${i + 1}</figcaption></figure>` : `<figure class="th-slot empty"><div class="th-empty">Libre</div><figcaption>Emplacement ${i + 1}</figcaption></figure>`).join("")}</div>
      ${g.length ? `<div class="th-all">${g.map((x, i) => {
        const pid = TH.data.widgetIds[x.item.key], saved = pid && SC.store.get("projects", pid);
        const r = x.check ? x.check.ratio : null;
        return `<figure class="th-w"><canvas data-home="${i}"></canvas><figcaption><b class="small">${i + 1}. ${U.esc(x.label)}</b>
          <span class="row wrap th-w-acts">${r != null && !x.check.bare ? ui.badge(`${U.round(r, 1).toString().replace(".", ",")}:1`, r >= 4.5 ? "ok" : r >= 3 ? "warn" : "danger", "Contraste du texte sur l’illustration") : ""}
          ${saved ? `<a class="btn sm ghost" href="#widget-studio?id=${pid}">Retoucher</a>` : `<span class="tiny faint">Créé à l’enregistrement</span>`}</span></figcaption></figure>`;
      }).join("")}</div>` : ui.empty("widget", "Aucun widget actif", "Cochez au moins un widget dans la liste.")}`;
    U.$$("canvas[data-board]", box).forEach((c) => { const sp = g[+c.dataset.board].spec; R.render(c, sp, { context: "carplay", appearance: TH.board, scale: 2.5, showBounds: !sp.foreground.underlay && sp.content.kind !== "image" }); });
    U.$$("canvas[data-home]", box).forEach((c) => R.render(c, g[+c.dataset.home].spec, { context: "home", scale: 2 }));
    const ch = root.querySelector("[data-checks]");
    if (ch) ch.innerHTML = T.checks(theme(), g).map((c) => `<div class="note ${c.tone === "danger" ? "danger" : c.tone}">${U.icon(c.tone === "ok" ? "check" : "alert")}<div>${U.esc(c.text)}</div></div>`).join("");
  };
  const regen = async () => {
    const tok = ++TH.token;
    try {
      const g = await T.specs(theme());
      if (tok !== TH.token || !root) return;
      TH.gen = g; drawGen();
    } catch (e) { console.error(e); ui.toast("Aperçu impossible : " + e.message, "danger"); }
  };
  const regenSoon = U.debounce(regen, 140);
  const redrawInspector = () => { const i = root && root.querySelector("[data-insp]"); if (!i) return; const sc = i.scrollTop; i.innerHTML = inspector(); i.scrollTop = sc; };

  /* ---------- Enregistrement ---------- */
  /* from : copie de l'état (enregistrement automatique en quittant l'éditeur) ; l'état courant n'est mis à jour
     que s'il s'agit toujours du même thème. */
  async function save({ silent = false, from = null } = {}) {
    const src = from || TH;
    if (!from && TH.busy) return null;
    if (!from) { TH.busy = true; setBusy(true); }
    try {
      const st = SC.store;
      const nd = T.normalize(src.data);
      Object.keys(src.data).forEach((k) => delete src.data[k]);
      Object.assign(src.data, nd);
      const p = (src.id && st.get("projects", src.id)) || { kind: "theme", universeId: null, thumb: "" };
      const isNew = !p.id;
      Object.assign(p, { name: src.name.trim() || "Thème", clientId: src.clientId, orderId: src.orderId, data: src.data });
      await st.save("projects", p, { log: ["project", `${isNew ? "Thème créé" : "Thème enregistré"} : ${p.name}`] });
      const mine = () => TH.data === src.data;
      if (mine()) TH.id = p.id;
      const gen = await T.specs(p);
      const edited = T.edited(p);
      let keep = [];
      if (edited.length) {
        const replace = await ui.confirm({ title: "Widgets retouchés", message: `${edited.map((e) => `« ${U.esc(e.p.name)} »`).join(", ")} : retouché${edited.length > 1 ? "s" : ""} dans Widget Studio depuis la dernière génération. Remplacer ces retouches par le rendu du thème ? Sinon, ${edited.length > 1 ? "ils sont conservés" : "il est conservé"} tel quel.`, confirm: "Remplacer" });
        if (!replace) keep = edited.map((e) => e.it.key);
      }
      await T.commit(p, gen, { keep });
      p.thumb = await T.thumb(p, gen);
      await st.save("projects", p, { touch: false });
      if (mine()) {
        TH.gen = gen; TH.dirty = false;
        if (root && SC.router.current() === "themes") { SC.router.replaceParams({ id: p.id }); updateState(); drawGen(); }
      }
      if (!silent) ui.toast(`Thème enregistré · ${U.plural(T.widgets(p).length, "widget", "widgets")}`);
      return p;
    } finally { if (!from) { TH.busy = false; setBusy(false); } }
  }
  /* Thème enregistré et à jour, pour les exports. */
  const current = async () => {
    const p = TH.id && SC.store.get("projects", TH.id);
    if (p && !TH.dirty) { if (!TH.gen.length) TH.gen = await T.specs(p); return p; }
    return save({ silent: true });
  };

  /* ---------- Page ---------- */
  SC.pages.themes = {
    title: "Thèmes", icon: "layers",
    render(params) {
      if (mode(params) === "list") return list();
      prepare(params);
      return editor();
    },
    mount(r, params) {
      root = r;
      if (mode(params) === "list") {
        U.$$("canvas[data-scene-prev]", r).forEach((c) => { const s = T.scene(c.dataset.scenePrev); try { s.draw(c.getContext("2d"), c.width, c.height, T.rng(s.id.length * 7919 + 17)); } catch (e) { console.warn(e); } });
        return;
      }
      updateState(); regen();
      r.querySelector("[data-name]").addEventListener("input", (e) => { TH.name = e.target.value; touch(); });
      r.addEventListener("input", (e) => {
        const t = e.target, k = t.dataset.k;
        if (t.dataset.itemF && t.tagName === "INPUT" && t.type !== "date") { const it = TH.data.items.find((x) => x.key === t.dataset.key); if (it) { it[t.dataset.itemF] = t.value; touch(); regenSoon(); } return; }
        if (!k || t.tagName === "SELECT") return;
        let v = t.value;
        if (t.type === "range") { v = +t.value / (+t.dataset.mult || 1); const o = t.closest(".field").querySelector("output"); if (o) o.textContent = t.value + " %"; }
        else if (t.type === "color") { v = t.value.toUpperCase(); const h = t.closest(".color-field").querySelector("[data-hex]"); if (h) h.value = v; }
        else if (t.hasAttribute("data-hex")) { if (!U.isHex(t.value)) return; v = t.value.toUpperCase(); const c = t.closest(".color-field").querySelector("input[type=color]"); if (c) c.value = v; }
        set(k, v); touch();
        if (!k.startsWith("product.")) regenSoon(); else drawChecksOnly();
      });
      r.addEventListener("change", (e) => {
        const t = e.target;
        if (t.dataset.meta) {
          TH[t.dataset.meta] = t.value || null;
          if (t.dataset.meta === "clientId" && TH.orderId && (SC.store.get("orders", TH.orderId) || {}).clientId !== TH.clientId) TH.orderId = null;
          if (t.dataset.meta === "orderId" && TH.orderId) TH.clientId = (SC.store.get("orders", TH.orderId) || {}).clientId || TH.clientId;
          touch(); return redrawInspector();
        }
        if (t.dataset.itemOn) { const it = TH.data.items.find((x) => x.key === t.dataset.itemOn); if (it) it.on = t.checked; touch(); redrawInspector(); return regenSoon(); }
        if (t.dataset.itemF && (t.tagName === "SELECT" || t.type === "date")) { const it = TH.data.items.find((x) => x.key === t.dataset.key); if (it) it[t.dataset.itemF] = t.dataset.itemF === "illus" ? +t.value : t.value; touch(); return regenSoon(); }
        if (t.dataset.k && t.tagName === "SELECT") { set(t.dataset.k, t.value); TH.data = T.normalize(TH.data); touch(); redrawInspector(); if (!t.dataset.k.startsWith("product.")) regenSoon(); else drawChecksOnly(); }
      });
      r.addEventListener("click", (e) => {
        const s = e.target.closest("[data-set]");
        if (s) {
          if (s.dataset.set === "product.status" && s.dataset.v === "publie" && T.blocking(T.checks(theme(), TH.gen))) return ui.toast("Corrigez les points bloquants (en rouge) avant de publier", "danger", 4200);
          set(s.dataset.set, s.dataset.v); touch(); redrawInspector(); updateState();
          return s.dataset.set.startsWith("product.") ? drawChecksOnly() : regenSoon();
        }
        const b = e.target.closest("[data-seg='board']");
        if (b) { TH.board = b.dataset.v; U.$$("[data-seg='board']", r).forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }); return drawGen(); }
        const mv = e.target.closest("[data-item-move]");
        if (mv) { const L = TH.data.items, i = L.findIndex((x) => x.key === mv.dataset.key), j = i + +mv.dataset.itemMove; if (i < 0 || j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; touch(); redrawInspector(); return regenSoon(); }
        const del = e.target.closest("[data-item-del]");
        if (del) { TH.data.items = TH.data.items.filter((x) => x.key !== del.dataset.itemDel); touch(); redrawInspector(); return regenSoon(); }
        const idel = e.target.closest("[data-illus-del]");
        if (idel) { removeIllus(+idel.dataset.illusDel); return; }
        const ifirst = e.target.closest("[data-illus-first]");
        if (ifirst) { const i = +ifirst.dataset.illusFirst, L = TH.data.illustrations; const [x] = L.splice(i, 1); L.unshift(x); TH.data.items.forEach((it) => { if (it.illus === i) it.illus = 0; else if (it.illus >= 0 && it.illus < i) it.illus++; }); touch(); redrawInspector(); return regenSoon(); }
      });
      unloadH = (e) => { if (TH.dirty) { e.preventDefault(); e.returnValue = ""; } };
      addEventListener("beforeunload", unloadH);
    },
    unmount() {
      if (unloadH) removeEventListener("beforeunload", unloadH);
      unloadH = null;
      const leaving = root && root.querySelector("[data-insp]");
      root = null;
      /* Thème déjà enregistré et modifié : enregistrement automatique en quittant l'éditeur */
      if (leaving && TH.id && TH.dirty) save({ silent: true, from: { ...TH } }).then((p) => p && ui.toast(`« ${p.name} » enregistré`)).catch((e) => ui.toast(e.message, "danger"));
    },
  };
  const drawChecksOnly = () => { const ch = root && root.querySelector("[data-checks]"); if (ch) ch.innerHTML = T.checks(theme(), TH.gen).map((c) => `<div class="note ${c.tone}">${U.icon(c.tone === "ok" ? "check" : "alert")}<div>${U.esc(c.text)}</div></div>`).join(""); };

  /* ---------- Illustrations ---------- */
  const addIllus = async (ids) => {
    const d = TH.data, first = !d.illustrations.length;
    ids.forEach((id) => { if (id && !d.illustrations.includes(id) && d.illustrations.length < 8) d.illustrations.push(id); });
    if (first && d.illustrations.length) { const pal = await T.palette(d.illustrations[0]); if (pal) d.accent = pal.accent; }
    touch(); redrawInspector(); regenSoon();
  };
  const removeIllus = (i) => {
    const d = TH.data;
    d.illustrations.splice(i, 1);
    d.items.forEach((it) => { if (it.illus === i) it.illus = -1; else if (it.illus > i) it.illus--; });
    touch(); redrawInspector(); regenSoon();
  };
  const sceneInto = async (id) => {
    const a = await T.createScene(id), sc = T.scene(id), d = TH.data, first = !d.illustrations.length;
    if (first) {
      Object.assign(d, { accent: sc.accent, category: sc.category });
      if (!d.tagline) d.tagline = sc.tagline;
      if (d.product.rights === "inconnu") d.product.rights = "generee";
      if (/^Nouveau thème/.test(TH.name)) { TH.name = sc.name; const n = root && root.querySelector("[data-name]"); if (n) n.value = TH.name; }
    }
    d.illustrations.push(a.id);
    touch(); redrawInspector(); regenSoon();
    ui.toast(`Scène « ${sc.name} » ajoutée aux ressources`);
  };

  /* ---------- Actions ---------- */
  const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { console.error(e); ui.toast(e.message || "Erreur", "danger", 4200); } };
  SC.actions["th.new"] = () => SC.router.go("themes", { new: "1" });
  SC.actions["th.fromScene"] = async (el) => {
    fresh();
    TH.name = T.scene(el.dataset.scene).name;
    SC.router.go("themes", { draft: "1" });
    await sceneInto(el.dataset.scene);
  };
  SC.actions["th.save"] = () => save();
  SC.actions["th.illusImport"] = async () => {
    const files = await U.pickFiles({ accept: "image/jpeg,image/png,image/webp", multiple: true });
    const ids = [];
    for (const f of files) { try { ids.push((await SC.store.addImage(f, { kind: "resource", tag: "ressource", clientId: TH.clientId })).id); } catch (e) { ui.toast(e.message, "danger", 4000); } }
    if (ids.length) { await addIllus(ids); ui.toast(`${U.plural(ids.length, "illustration importée", "illustrations importées")}`); }
  };
  SC.actions["th.illusPick"] = async () => { const id = await SC.pickAsset({ title: "Choisir une illustration" }); if (id) await addIllus([id]); };
  SC.actions["th.scene"] = (el) => ui.menu(el, T.SCENES.map((s) => ({ label: s.name, icon: "sparkle", run: guard(() => sceneInto(s.id)) })));
  SC.actions["th.accentAuto"] = async () => { const pal = await T.palette(TH.data.illustrations[0]); if (!pal) return ui.toast("Illustration illisible", "warn"); TH.data.accent = pal.accent; touch(); redrawInspector(); regenSoon(); ui.toast("Accent mis à jour"); };
  SC.actions["th.addItem"] = (el) => ui.menu(el, T.ITEMS.map((k) => ({ label: k.label, icon: k.icon, run: () => {
    /* Un widget de ce type décoché dans la liste est réactivé plutôt que dupliqué */
    const off = TH.data.items.find((x) => x.kind === k.kind && !x.on);
    if (off) { off.on = true; touch(); redrawInspector(); return regenSoon(); }
    const d = new Date(); d.setDate(d.getDate() + 30);
    TH.data.items.push(T.newItem(k.kind, k.kind === "countdown" ? { label: "Événement", target: d.toISOString().slice(0, 10) } : k.kind === "text" ? { text: "Bonne route" } : {}));
    touch(); redrawInspector(); regenSoon();
  } })));

  /* ---------- Exports ---------- */
  /* Sans argument : le thème ouvert dans l'éditeur (enregistré au besoin). Avec un thème : depuis la page Exports. */
  const ready = async (p) => {
    if (!p) { const q = await current(); return q ? { p: q, gen: TH.gen } : null; }
    const t = { ...p, data: T.normalize(p.data) };
    return { p: t, gen: await T.specs(t) };
  };
  const rec = (row) => SC.exporter.record(row);
  const exp = {
    pack: async (theme) => {
      const r0 = await ready(theme); if (!r0) return;
      const { p } = r0, W = T.widgets(p);
      if (!W.length) return ui.toast("Aucun widget dans ce thème : enregistrez-le d’abord", "warn");
      const r = await SC.pack.build(W, { theme: p });
      U.download(r.blob, r.filename);
      await rec({ blob: r.blob, kind: "pack", projectId: p.id, projectIds: W.map((w) => w.id), clientId: p.clientId, orderId: p.orderId, filename: r.filename, format: "STUDIOCARPLAY", size: r.blob.size });
      ui.toast(r.missing.length ? `Image manquante pour : ${r.missing.join(", ")}` : `Pack du thème exporté · ${U.plural(W.length, "widget", "widgets")}`, r.missing.length ? "warn" : "ok");
    },
    kit: async (theme) => {
      const r0 = await ready(theme); if (!r0) return;
      const { p, gen } = r0, W = T.widgets(p);
      if (!W.length) return ui.toast("Aucun widget dans ce thème : enregistrez-le d’abord", "warn");
      ui.toast("Préparation du kit…", "info", 1600);
      const r = await T.kit(p, gen, W);
      U.download(r.blob, r.filename);
      await rec({ blob: r.blob, kind: "theme", projectId: p.id, clientId: p.clientId, orderId: p.orderId, filename: r.filename, format: "ZIP", size: r.blob.size });
      ui.toast(`Kit du thème prêt · ${r.files.length} fichiers`);
    },
    page: async (theme) => {
      const r0 = await ready(theme); if (!r0) return;
      const { p, gen } = r0;
      const cover = await T.cover(p, gen), small = await U.downscale(await U.canvasToBlob(cover, "image/png"), 1200, "image/jpeg");
      const renders = await Promise.all((await T.renders(gen, "carplay", 2)).map(U.blobToDataURL));
      const html = await T.salesPage(p, gen, { cover: await U.blobToDataURL(small.blob), renders });
      const blob = new Blob([html], { type: "text/html" }), name = `${U.slug(p.name)}-page-de-vente.html`;
      U.download(blob, name);
      await rec({ blob, kind: "sales", projectId: p.id, clientId: p.clientId, orderId: p.orderId, filename: name, format: "HTML", size: blob.size });
      ui.toast("Page de vente exportée");
    },
    cover: async (theme) => {
      const r0 = await ready(theme); if (!r0) return;
      const { p, gen } = r0;
      const blob = await U.canvasToBlob(await T.cover(p, gen), "image/png"), name = `${U.slug(p.name)}-couverture-1600x1000.png`;
      U.download(blob, name);
      await rec({ blob, kind: "preview", projectId: p.id, clientId: p.clientId, orderId: p.orderId, filename: name, format: "PNG", size: blob.size });
      ui.toast("Couverture exportée");
    },
    story: async (theme) => {
      const r0 = await ready(theme); if (!r0) return;
      const { p, gen } = r0;
      const blob = await U.canvasToBlob(await T.story(p, gen), "image/png"), name = `${U.slug(p.name)}-story-1080x1920.png`;
      U.download(blob, name);
      await rec({ blob, kind: "preview", projectId: p.id, clientId: p.clientId, orderId: p.orderId, filename: name, format: "PNG", size: blob.size });
      ui.toast("Visuel vertical exporté");
    },
  };
  SC.themes = { save, exp, state: TH };
  SC.actions["th.export"] = (el) => ui.menu(el, [
    { label: "Pack du thème (.studiocarplay)", icon: "archive", run: guard(() => exp.pack()) },
    { label: "Kit de vente complet (ZIP)", icon: "delivery", run: guard(() => exp.kit()) },
    "-",
    { label: "Page de vente (HTML)", icon: "external", run: guard(() => exp.page()) },
    { label: "Couverture 1600 × 1000 (PNG)", icon: "image", run: guard(() => exp.cover()) },
    { label: "Visuel vertical 1080 × 1920 (PNG)", icon: "phone", run: guard(() => exp.story()) },
  ]);

  /* ---------- Opérations sur un thème (liste, bibliothèque) ---------- */
  SC.themes.remove = async (id) => {
    const st = SC.store, p = st.get("projects", id);
    if (!p) return false;
    const W = T.widgets(p);
    if (!(await ui.confirm({ title: `Supprimer « ${U.esc(p.name)} » ?`, message: `Le thème${W.length ? ` et ses ${U.plural(W.length, "widget", "widgets")} générés` : ""} seront supprimés de cet appareil. Les illustrations restent dans les ressources.`, confirm: "Supprimer", danger: true }))) return false;
    for (const w of W) await st.remove("projects", w.id);
    await st.remove("projects", id, { log: ["project", `Thème supprimé : ${p.name}`] });
    if (TH.id === id) Object.assign(TH, { id: null, data: null, dirty: false });
    ui.toast("Thème supprimé");
    return true;
  };
  SC.themes.duplicate = async (id) => {
    const st = SC.store, p = st.get("projects", id);
    if (!p) return null;
    const data = T.normalize(U.deepClone(p.data));
    data.widgetIds = {}; data.generated = {}; data.product.status = "brouillon";
    const copy = { kind: "theme", name: p.name + " (copie)", clientId: p.clientId || null, orderId: p.orderId || null, universeId: null, thumb: p.thumb || "", data };
    await st.save("projects", copy, { log: ["project", `Thème dupliqué : ${copy.name}`] });
    const gen = await T.specs(copy);
    await T.commit(copy, gen);
    await st.save("projects", copy, { touch: false });
    ui.toast("Thème dupliqué");
    return copy;
  };
  SC.actions["th.menu"] = (el, e, id) => {
    e.stopPropagation();
    ui.menu(el, [
      { label: "Ouvrir", icon: "external", run: () => SC.router.go("themes", { id }) },
      { label: "Dupliquer", icon: "copy", run: guard(async () => { await SC.themes.duplicate(id); SC.router.refresh(); }) },
      "-",
      { label: "Supprimer", icon: "trash", danger: true, run: guard(async () => { if (await SC.themes.remove(id)) SC.router.refresh(); }) },
    ]);
  };
})(window.SC);
