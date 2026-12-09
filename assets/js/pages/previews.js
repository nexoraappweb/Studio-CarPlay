/* Studio CarPlay — Aperçus : contextes d'affichage, comparaison, mise en situation sur photo authentique, présentation client.
   Tout ce qui sort de cette page est un aperçu de présentation, signalé comme tel (badge et filigrane). */
(function (SC) {
  "use strict";
  const U = SC.util, ui = SC.ui, R = SC.widgetRender, E = SC.wallpaper;
  const V = { tab: "contextes", widgetId: null, wallpaperId: "", compare: [], compareCtx: "carplay", photoId: null, sx: 0.5, sy: 0.45, size: 0.2, ctx: "carplay", app: "dark", deckClient: "" };
  let root = null, photo = null, keyH = null;
  const WM = "Montage de présentation — non contractuel";

  const widgets = () => SC.store.state.projects.filter((p) => p.kind === "widget");
  const wp = () => SC.store.state.projects.filter((p) => p.kind === "wallpaper");
  const photos = () => SC.store.state.assets.filter((a) => a.blob && (a.tag === "capture" || a.tag === "vehicule"));
  const pickW = () => { const l = widgets(); if (!l.some((p) => p.id === V.widgetId)) V.widgetId = l[0] ? l[0].id : null; return SC.store.get("projects", V.widgetId); };
  const wOptions = (cur) => ui.options(widgets().map((p) => [p.id, `${p.name} · ${SC.store.clientName(p.clientId)}`]), cur);

  /* ---------- Onglets ---------- */
  const tabs = {
    contextes() {
      const p = pickW();
      if (!p) return ui.empty("widget", "Aucun widget", "Créez un widget pour le voir dans chaque contexte.", `<a class="btn primary" href="#widget-studio?new=1">${U.icon("plus")}Créer un widget</a>`);
      const fig = (key, cap, badge) => `<figure class="pv-fig"><div class="ctx-stage ${key.startsWith("carplay") ? "ctx-carplay" : "ctx-home"} ${key === "carplay-light" ? "light" : ""}"><canvas data-pv="${key}"></canvas></div><figcaption>${cap}${badge ? " " + badge : ""}</figcaption></figure>`;
      return `<div class="toolbar"><label class="field inline"><span>Widget</span><select class="select" data-v="widgetId">${wOptions(V.widgetId)}</select></label>
          <label class="field inline"><span>Fond iPhone derrière le widget</span><select class="select" data-v="wallpaperId"><option value="">Fond neutre</option>${ui.options(wp().map((x) => [x.id, x.name]), V.wallpaperId)}</select></label>
          <span class="grow"></span><a class="btn sm ghost" href="#widget-studio?id=${p.id}">${U.icon("widget")}Ouvrir dans le studio</a></div>
        <div class="pv-grid">
          ${fig("home", `${U.icon("phone", "sm")}iPhone · écran d’accueil`, ui.installBadge("iphone"))}
          ${fig("tinted", `${U.icon("phone", "sm")}iPhone · mode teinté`, ui.badge("Approximation", "sim"))}
          ${fig("carplay-dark", `${U.icon("display", "sm")}CarPlay · apparence sombre`, ui.installBadge("carplay"))}
          ${fig("carplay-light", `${U.icon("display", "sm")}CarPlay · apparence claire`, ui.installBadge("carplay"))}
        </div>
        <p class="stage-legend">${U.icon("info", "sm")}<span>Rendus du design réel, calculés comme dans l’app iOS. CarPlay affiche les widgets en couleur et sans arrière-plan, à la taille définie par sa grille. Le mode teinté est approché : le rendu exact dépend d’iOS.</span></p>`;
    },
    comparer() {
      if (!widgets().length) return ui.empty("widget", "Aucun widget à comparer");
      if (!V.compare.length) V.compare = widgets().slice(0, 3).map((p) => p.id);
      V.compare = V.compare.filter((id) => SC.store.get("projects", id));
      return `<div class="toolbar"><div class="chips">${widgets().map((p) => `<button class="chip ${V.compare.includes(p.id) ? "on" : ""}" data-cmp="${p.id}">${U.esc(p.name)}</button>`).join("")}</div></div>
        <div class="toolbar">${ui.seg("cctx", [["home", "iPhone"], ["carplay", "CarPlay sombre"], ["carplay-light", "CarPlay clair"]], V.compareCtx)}<span class="grow"></span><span class="tiny faint">${V.compare.length}/4 sélectionnés</span><button class="btn sm" data-act="pv.compareExport" ${V.compare.length ? "" : "disabled"}>${U.icon("export")}Planche PNG</button></div>
        <div class="cmp-grid" style="--n:${Math.max(1, V.compare.length)}">${V.compare.map((id) => { const p = SC.store.get("projects", id); return `<figure class="pv-fig"><div class="ctx-stage ${V.compareCtx.startsWith("carplay") ? "ctx-carplay" : "ctx-home"} ${V.compareCtx === "carplay-light" ? "light" : ""}"><canvas data-cmpc="${id}"></canvas></div><figcaption><b>${U.esc(p.name)}</b><br><span class="tiny faint">${U.esc(SC.store.clientName(p.clientId))} · modifié ${U.esc(U.relTime(p.updatedAt))}</span></figcaption></figure>`; }).join("") || ui.empty("widget", "Choisissez jusqu’à 4 widgets")}</div>`;
    },
    situation() {
      const ph = photos(), p = pickW();
      if (!V.photoId || !SC.store.get("assets", V.photoId)) V.photoId = ph[0] ? ph[0].id : null;
      return `<div class="note info mb-14">${U.icon("info")}<div>Montage d’un widget réel sur une <b>photo ou capture authentique</b> du véhicule (taguée « Photo du véhicule » ou « Capture CarPlay authentique »). Chaque export porte la mention « ${WM} ».</div></div>
        <div class="situ">
          <div class="situ-stage">${V.photoId && p ? `<canvas data-situ></canvas>` : ui.empty("image", !p ? "Aucun widget" : "Aucune photo authentique", !p ? "Créez d’abord un widget." : "Importez une photo du véhicule ou une capture CarPlay réelle.", !p ? "" : `<button class="btn primary" data-act="pv.importPhoto">${U.icon("upload")}Importer une photo</button>`)}</div>
          <aside class="situ-side card">
            <label class="field"><span>Photo</span><select class="select" data-v="photoId">${ui.options(ph.map((a) => [a.id, a.name]), V.photoId)}</select></label>
            <button class="btn sm ghost mb-14" data-act="pv.importPhoto">${U.icon("upload")}Importer une photo</button>
            <label class="field"><span>Widget</span><select class="select" data-v="widgetId">${wOptions(V.widgetId)}</select></label>
            <div class="field"><span class="field-label">Rendu</span>${ui.seg("sctx", [["carplay", "CarPlay"], ["home", "iPhone"]], V.ctx, 'style="width:100%"')}</div>
            ${V.ctx === "carplay" ? `<div class="field"><span class="field-label">Apparence CarPlay</span>${ui.seg("sapp", [["dark", "Sombre"], ["light", "Claire"]], V.app, 'style="width:100%"')}</div>` : ""}
            <label class="field"><span>Taille<output>${Math.round(V.size * 100)} %</output></span><input type="range" data-size min="5" max="60" value="${Math.round(V.size * 100)}"></label>
            <p class="tiny faint">Faites glisser le widget sur la photo pour le placer.</p>
            <button class="btn primary mt-14" style="width:100%" data-act="pv.situExport" ${V.photoId && p ? "" : "disabled"}>${U.icon("export")}Exporter le montage</button>
          </aside></div>`;
    },
    presentation() {
      const st = SC.store, cl = st.state.clients.filter((c) => st.projectsOf("clientId", c.id).length);
      const list = st.state.projects.filter((p) => (p.kind === "widget" || p.kind === "wallpaper") && (!V.deckClient || p.clientId === V.deckClient));
      return `<div class="toolbar"><label class="field inline"><span>Client</span><select class="select" data-v="deckClient"><option value="">Toutes les créations</option>${ui.options(cl.map((c) => [c.id, c.name]), V.deckClient)}</select></label><span class="grow"></span>
          <button class="btn primary" data-act="pv.deck" ${list.length ? "" : "disabled"}>${U.icon("play")}Lancer la présentation</button></div>
        <p class="small muted mb-14">${U.plural(list.length, "diapositive", "diapositives")} : chaque création est présentée avec son niveau d’installation réel. Flèches pour naviguer, Échap pour quitter.</p>
        <div class="grid g-4">${list.map((p) => ui.projectCard(p, { compact: true })).join("") || ui.empty("preview", "Aucune création pour ce client")}</div>`;
    },
  };

  /* ---------- Dessins ---------- */
  const drawContexts = async () => {
    const p = pickW();
    if (!p || !root) return;
    const spec = p.data.spec;
    let wall = null;
    if (V.wallpaperId) { const w = SC.store.get("projects", V.wallpaperId); if (w) wall = await E.renderTo(w.data, 600 / Math.max(w.data.w, w.data.h), SC.store.universe(w.universeId)); }
    U.$$("canvas[data-pv]", root).forEach(async (c) => {
      const k = c.dataset.pv;
      if (k === "home" && wall) {
        const t = document.createElement("canvas");
        await R.render(t, spec, { context: "home", scale: 2 });
        c.width = c.height = 440;
        const x = c.getContext("2d"), s = Math.max(440 / wall.width, 440 / wall.height);
        x.drawImage(wall, (440 - wall.width * s) / 2, (440 - wall.height * s) / 2, wall.width * s, wall.height * s);
        x.drawImage(t, 50, 50);
      } else R.render(c, spec, { context: k.startsWith("carplay") ? "carplay" : k, appearance: k === "carplay-light" ? "light" : "dark", scale: 2.4 });
    });
  };
  const drawCompare = () => U.$$("canvas[data-cmpc]", root).forEach((c) => { const p = SC.store.get("projects", c.dataset.cmpc); R.render(c, p.data.spec, { context: V.compareCtx.startsWith("carplay") ? "carplay" : "home", appearance: V.compareCtx === "carplay-light" ? "light" : "dark", scale: 2 }); });

  async function composeSituation(target) {
    const p = pickW(), a = SC.store.get("assets", V.photoId);
    if (!p || !a) return null;
    photo = await SC.store.bitmap(a.id);
    if (!photo) { ui.toast("Photo illisible", "danger"); return null; }
    const max = 2000, k = Math.min(1, max / Math.max(photo.width, photo.height));
    const c = target || document.createElement("canvas");
    c.width = Math.round(photo.width * k); c.height = Math.round(photo.height * k);
    const x = c.getContext("2d");
    x.drawImage(photo, 0, 0, c.width, c.height);
    const size = c.width * V.size, w = document.createElement("canvas");
    await R.render(w, p.data.spec, { context: V.ctx, appearance: V.app, scale: size / R.PT, showBounds: false });
    x.drawImage(w, V.sx * c.width - size / 2, V.sy * c.height - size / 2, size, size);
    const fs = Math.max(12, Math.round(c.width / 70));
    x.font = `600 ${fs}px -apple-system, "Segoe UI", sans-serif`;
    const tw = x.measureText(WM).width, pad = fs * 0.7;
    x.fillStyle = "rgba(0,0,0,.55)";
    const bx = c.width - tw - pad * 3, by = c.height - fs * 2.6;
    x.beginPath(); x.roundRect ? x.roundRect(bx, by, tw + pad * 2, fs * 1.8, fs * 0.9) : x.rect(bx, by, tw + pad * 2, fs * 1.8); x.fill();
    x.fillStyle = "rgba(255,255,255,.92)"; x.textBaseline = "middle"; x.fillText(WM, bx + pad, by + fs * 0.9);
    return c;
  }

  /* ---------- Page ---------- */
  const TABS = [["contextes", "Contextes"], ["comparer", "Comparer"], ["situation", "Mise en situation"], ["presentation", "Présentation"]];
  SC.pages.previews = {
    title: "Aperçus", icon: "preview",
    render(params) {
      if (params.tab && tabs[params.tab]) V.tab = params.tab;
      if (params.widget) V.widgetId = params.widget;
      if (params.photo) V.photoId = params.photo;
      return ui.head({ eyebrow: "Studio", title: "Aperçus", sub: `Voir les créations là où elles s’afficheront réellement, les comparer et les présenter. ${ui.installBadge("preview")}` }) +
        `<div class="tabs" data-reveal>${TABS.map(([k, l]) => `<button class="${V.tab === k ? "on" : ""}" data-tab="${k}">${l}</button>`).join("")}</div>
        <div data-reveal data-body>${tabs[V.tab]()}</div>`;
    },
    mount(r) {
      root = r;
      const go = () => {
        if (V.tab === "contextes") drawContexts();
        else if (V.tab === "comparer") drawCompare();
        else if (V.tab === "situation") { const c = r.querySelector("[data-situ]"); if (c) composeSituation(c); }
      };
      go();
      const re = () => { r.querySelector("[data-body]").innerHTML = tabs[V.tab](); U.$$("[data-tab]", r).forEach((b) => b.classList.toggle("on", b.dataset.tab === V.tab)); bindSitu(); go(); };
      r.addEventListener("click", (e) => {
        const t = e.target.closest("[data-tab]");
        if (t) { V.tab = t.dataset.tab; SC.router.replaceParams({ tab: V.tab }); return re(); }
        const c = e.target.closest("[data-cmp]");
        if (c) { const id = c.dataset.cmp; if (V.compare.includes(id)) V.compare = V.compare.filter((x) => x !== id); else if (V.compare.length < 4) V.compare.push(id); else ui.toast("4 widgets au maximum", "warn"); return re(); }
        const s = e.target.closest("[data-seg]");
        if (s) { const k = s.dataset.seg; if (k === "cctx") V.compareCtx = s.dataset.v; if (k === "sctx") V.ctx = s.dataset.v; if (k === "sapp") V.app = s.dataset.v; return re(); }
      });
      r.addEventListener("change", (e) => { const k = e.target.dataset.v; if (k) { V[k] = e.target.value; re(); } });
      r.addEventListener("input", (e) => { if (e.target.matches("[data-size]")) { V.size = +e.target.value / 100; e.target.closest(".field").querySelector("output").textContent = e.target.value + " %"; const c = r.querySelector("[data-situ]"); if (c) composeSituation(c); } });
      const bindSitu = () => {
        const c = r.querySelector("[data-situ]");
        if (!c) return;
        let drag = false;
        const move = (e) => { const b = c.getBoundingClientRect(); V.sx = U.clamp((e.clientX - b.left) / b.width, 0, 1); V.sy = U.clamp((e.clientY - b.top) / b.height, 0, 1); composeSituation(c); };
        c.addEventListener("pointerdown", (e) => { drag = true; c.setPointerCapture(e.pointerId); move(e); });
        c.addEventListener("pointermove", (e) => drag && move(e));
        c.addEventListener("pointerup", () => (drag = false));
      };
      bindSitu();
      SC.previews = { refresh: re };
    },
    unmount() { root = null; document.removeEventListener("keydown", keyH); },
  };

  /* ---------- Actions ---------- */
  SC.actions["pv.importPhoto"] = async () => {
    const files = await U.pickFiles({ accept: "image/jpeg,image/png,image/webp", multiple: true });
    if (!files.length) return;
    const tag = await new Promise((ok) => {
      let v = null;
      ui.modal({
        title: "Type de photo", size: "sm",
        body: `<p class="small muted">Seules des photos ou captures réelles sont acceptées comme support de mise en situation.</p><div class="stack mt-14">${[["vehicule", "Photo du véhicule", "Intérieur, écran, tableau de bord"], ["capture", "Capture CarPlay authentique", "Photo d’écran réelle ou simulateur CarPlay d’Apple"]].map(([k, l, d]) => `<button class="list-item clickable" data-k="${k}"><b class="title">${l}</b><span class="meta">${d}</span></button>`).join("")}</div>`,
        onMount: (el, close) => el.addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) { v = b.dataset.k; close(); } }),
        onClose: () => ok(v),
      });
    });
    if (!tag) return;
    let last = null;
    for (const f of files) { try { last = await SC.store.addImage(f, { kind: "inspiration", tag }); } catch (err) { ui.toast(err.message, "warn", 3800); } }
    if (last) { V.photoId = last.id; V.tab = "situation"; ui.toast("Photo importée"); SC.router.refresh(); }
  };
  SC.actions["pv.situExport"] = async () => {
    const c = await composeSituation();
    if (!c) return;
    const p = pickW(), blob = await U.canvasToBlob(c, "image/jpeg", 0.92);
    const name = `montage-${U.slug(p.name)}.jpg`;
    U.download(blob, name);
    SC.exporter.record({ blob, kind: "presentation", projectId: p.id, clientId: p.clientId, orderId: p.orderId, filename: name, format: "JPG", size: blob.size, w: c.width, h: c.height });
    ui.toast("Montage exporté");
  };
  SC.actions["pv.compareExport"] = async () => {
    const ids = V.compare, n = ids.length, cell = 170 * 2.4, pad = 48, gap = 36, cap = 60;
    const c = document.createElement("canvas");
    c.width = pad * 2 + n * cell + (n - 1) * gap; c.height = pad * 2 + cell + cap + 30;
    const x = c.getContext("2d"), light = V.compareCtx === "carplay-light";
    x.fillStyle = light ? "#EDEDF2" : "#0B0B0D"; x.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < n; i++) {
      const p = SC.store.get("projects", ids[i]), w = document.createElement("canvas");
      await R.render(w, p.data.spec, { context: V.compareCtx.startsWith("carplay") ? "carplay" : "home", appearance: light ? "light" : "dark", scale: 2.4 });
      const ox = pad + i * (cell + gap);
      x.drawImage(w, ox, pad);
      x.fillStyle = light ? "#1d1d1f" : "#f5f5f7"; x.font = `600 22px -apple-system, "Segoe UI", sans-serif`; x.textAlign = "center";
      x.fillText(p.name.slice(0, 30), ox + cell / 2, pad + cell + 36);
    }
    x.fillStyle = light ? "rgba(0,0,0,.5)" : "rgba(255,255,255,.5)"; x.font = `500 16px -apple-system, "Segoe UI", sans-serif`; x.textAlign = "center";
    x.fillText(`Aperçu de présentation · ${{ home: "iPhone", carplay: "CarPlay sombre (fond retiré)", "carplay-light": "CarPlay clair (fond retiré)" }[V.compareCtx]}`, c.width / 2, c.height - 24);
    const blob = await U.canvasToBlob(c), name = "comparaison-widgets.png";
    U.download(blob, name);
    SC.exporter.record({ blob, kind: "presentation", projectId: null, filename: name, format: "PNG", size: blob.size, w: c.width, h: c.height });
  };

  /* Présentation plein écran : une diapositive par création */
  SC.actions["pv.deck"] = async () => {
    const list = SC.store.state.projects.filter((p) => (p.kind === "widget" || p.kind === "wallpaper") && (!V.deckClient || p.clientId === V.deckClient));
    if (!list.length) return;
    let i = 0;
    const m = ui.modal({ cls: "deck", body: `<div class="deck-slide"></div><div class="deck-nav"><button class="icon-btn" data-prev aria-label="Précédent">${U.icon("chevronL")}</button><span class="deck-count num"></span><button class="icon-btn" data-next aria-label="Suivant">${U.icon("chevronR")}</button><button class="icon-btn" data-close aria-label="Quitter">${U.icon("x")}</button></div>` });
    const el = m.el, slide = el.querySelector(".deck-slide");
    const show = async () => {
      const p = list[i], K = SC.schema.PROJECT_KINDS[p.kind];
      el.querySelector(".deck-count").textContent = `${i + 1} / ${list.length}`;
      if (p.kind === "widget") {
        slide.innerHTML = `<div class="deck-pair"><figure><div class="ctx-stage ctx-home"><canvas data-d="home"></canvas></div><figcaption>iPhone</figcaption></figure><figure><div class="ctx-stage ctx-carplay"><canvas data-d="carplay"></canvas></div><figcaption>CarPlay · sans arrière-plan</figcaption></figure></div>`;
        U.$$("canvas[data-d]", slide).forEach((c) => R.render(c, p.data.spec, { context: c.dataset.d, scale: 2.6 }));
      } else {
        const c = await E.renderTo(p.data, Math.min(1, 1400 / Math.max(p.data.w, p.data.h)), SC.store.universe(p.universeId));
        c.className = "deck-img"; slide.replaceChildren(c);
      }
      slide.insertAdjacentHTML("beforeend", `<div class="deck-cap"><h2>${U.esc(p.name)}</h2><div class="row" style="justify-content:center">${ui.installBadge(K.install)}${ui.badge("Aperçu de présentation", "sim")}</div></div>`);
    };
    const nav = (d) => { i = (i + d + list.length) % list.length; show(); };
    el.querySelector("[data-prev]").addEventListener("click", () => nav(-1));
    el.querySelector("[data-next]").addEventListener("click", () => nav(1));
    keyH = (e) => { if (!document.body.contains(el)) return document.removeEventListener("keydown", keyH); if (e.key === "ArrowRight") nav(1); if (e.key === "ArrowLeft") nav(-1); };
    document.addEventListener("keydown", keyH);
    if (el.requestFullscreen) el.parentElement.requestFullscreen().catch(() => {});
    const exitFs = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
    el.querySelector("[data-close]").addEventListener("click", exitFs);
    show();
  };
})(window.SC);
