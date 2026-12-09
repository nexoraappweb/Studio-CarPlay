/* Studio CarPlay — Modèles : modèles intégrés (surfaces réelles, compatibilités, limites, références Apple)
   et modèles du studio (créations enregistrées comme modèles, table « templates »).
   Onze catégories, recherche, tri, ouverture, aperçu, utilisation pour un client et une commande,
   duplication, enregistrement comme nouveau modèle, export et import JSON. Un modèle n'est jamais modifié
   par son utilisation : chaque utilisation crée une nouvelle création. */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema, ui = SC.ui;
  const T = { cat: "all", src: "all", q: "", sort: "default", uni: "" };
  const FORMAT = "studiocarplay.template/1";

  const refLinks = (keys) => keys.map((k) => SC.capabilities.SRC[k]).filter(Boolean).map(([l, url]) => `<a class="ref-link" href="${url}" target="_blank" rel="noopener">${U.icon("external", "sm")}${U.esc(l)}</a>`).join("");
  const catLabel = (id) => (SC.templateCategories.find((c) => c[0] === id) || ["", "Sans catégorie"])[1];
  const P = () => SC.projects;

  /* Vue commune des deux sources. */
  const item = (t) => (t.data
    ? { id: t.id, name: t.name, category: t.category, kind: t.kind, builtin: false, summary: t.description || "", install: S.PROJECT_KINDS[t.kind] ? S.PROJECT_KINDS[t.kind].install : "preview", icon: S.PROJECT_KINDS[t.kind] ? S.PROJECT_KINDS[t.kind].icon : "templates", uses: P().usesOf(t), date: t.updatedAt || t.createdAt, raw: t }
    : { id: t.id, name: t.title, category: t.category, kind: t.kind, builtin: true, summary: t.summary, install: t.install, icon: t.icon, uses: P().usesOf(t), date: "", raw: t });
  const all = () => [...SC.templates.map(item), ...SC.store.state.templates.map(item)];
  const rawSpec = (it) => (it.builtin ? S.newWidgetSpec(it.raw.spec || {}) : S.newWidgetSpec((it.raw.data && it.raw.data.spec) || {}));
  /* Univers choisi (facultatif) : appliqué aux aperçus et aux créations issues des modèles ; le modèle lui-même ne change pas. */
  const uniOf = (id) => (id ? SC.store.get("universes", id) : null);
  const specOf = (it, uniId = T.uni) => { const u = uniOf(uniId); return u ? S.applyUniverse(rawSpec(it), u) : rawSpec(it); };
  const filtered = () => {
    const q = U.norm ? U.norm(T.q) : T.q.toLowerCase();
    const n = (s) => (U.norm ? U.norm(s || "") : String(s || "").toLowerCase());
    let list = all().filter((it) => (T.cat === "all" || it.category === T.cat) && (T.src === "all" || (T.src === "mine") === !it.builtin) && (!q || n(`${it.name} ${it.summary} ${catLabel(it.category)}`).includes(q)));
    if (T.sort === "name") list.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    else if (T.sort === "recent") list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    else if (T.sort === "used") list.sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, "fr"));
    else list.sort((a, b) => (a.builtin === b.builtin ? 0 : a.builtin ? 1 : -1));
    return list;
  };

  const visual = (it) => {
    if (it.kind === "widget") return `<div class="tpl-visual is-widget"><canvas data-tpl="${it.id}"></canvas></div>`;
    if (!it.builtin && it.raw.thumb) return `<div class="tpl-visual"><img class="tpl-thumb" src="${it.raw.thumb}" alt=""></div>`;
    return `<div class="tpl-visual"><div class="tpl-icon">${U.icon(it.icon, "lg")}</div></div>`;
  };
  const card = (it) => {
    const refs = it.builtin ? SC.store.state.assets.filter((a) => a.templateId === it.id).length : 0;
    return `<article class="card hoverable tpl" data-act="template.open" data-id="${it.id}" tabindex="0" aria-label="${U.esc(it.name)} — ${U.esc(catLabel(it.category))}" data-reveal>
      ${visual(it)}
      <h3 class="tpl-title">${U.esc(it.name)}</h3>
      <div class="tpl-badge">${ui.installBadge(it.install)}<span class="badge ${it.builtin ? "" : "info"}">${it.builtin ? "Intégré" : "Modèle du studio"}</span></div>
      <p class="small mt-8 clamp-2" title="${U.esc(it.summary || catLabel(it.category))}">${U.esc(it.summary || catLabel(it.category))}</p>
      <div class="tpl-foot tiny faint"><span>${U.esc(catLabel(it.category))}${it.uses ? ` · ${U.plural(it.uses, "utilisation", "utilisations")}` : ""}</span>${refs ? `<span class="nowrap">${U.icon("image", "sm")} ${refs}</span>` : ""}</div>
      <button class="icon-btn sm pcard-more" data-act="template.menu" data-id="${it.id}" aria-label="Actions du modèle ${U.esc(it.name)}">${U.icon("more")}</button>
    </article>`;
  };

  SC.pages.templates = {
    title: "Modèles", icon: "templates",
    render(params = {}) {
      if (params.cat && SC.templateCategories.some((c) => c[0] === params.cat)) T.cat = params.cat;
      if (params.uni !== undefined) T.uni = uniOf(params.uni) ? params.uni : "";
      if (T.uni && !uniOf(T.uni)) T.uni = "";
      const list = filtered(), every = all(), cu = uniOf(T.uni);
      const count = (c) => every.filter((it) => (c === "all" || it.category === c) && (T.src === "all" || (T.src === "mine") === !it.builtin)).length;
      return ui.head({ eyebrow: "Studio", title: "Modèles", sub: "Des points de départ fondés sur ce que CarPlay et l’iPhone affichent réellement, et vos propres modèles. Les vignettes des widgets sont de vrais rendus du design installable.",
        actions: `<button class="btn" data-tpl-import>${U.icon("upload")}Importer un modèle</button>` }) +
        `<div class="toolbar tpl-tools" data-reveal>
          <input class="input search" type="search" data-q value="${U.esc(T.q)}" placeholder="Rechercher un modèle" aria-label="Rechercher un modèle">
          ${ui.seg("src", [["all", "Tous"], ["builtin", "Intégrés"], ["mine", "Du studio"]], T.src)}
          <select class="select" data-sort aria-label="Trier les modèles">${ui.options([["default", "Modèles du studio d’abord"], ["name", "Nom (A → Z)"], ["recent", "Modifiés récemment"], ["used", "Les plus utilisés"]], T.sort)}</select>
          <select class="select" data-uni-sel aria-label="Univers appliqué aux aperçus">${ui.options([["", "Couleurs des modèles"], ...S.sortUniverses(SC.store.state.universes).map((u) => [u.id, `Univers : ${u.name}`])], T.uni)}</select>
        </div>
        <div class="chips tpl-cats" data-reveal role="group" aria-label="Catégories">${SC.templateCategories.map(([k, l]) => `<button class="chip ${T.cat === k ? "on" : ""}" data-cat="${k}" aria-pressed="${T.cat === k}">${l}<span class="chip-n">${count(k)}</span></button>`).join("")}</div>
        ${list.length ? `<div class="grid g-3">${list.map(card).join("")}</div>` : ui.empty("templates", "Aucun modèle", T.q || T.cat !== "all" || T.src !== "all" ? "Aucun modèle ne correspond aux filtres." : "Enregistrez une création comme modèle depuis son menu « … ».", T.q || T.cat !== "all" || T.src !== "all" ? `<button class="btn sm" data-reset>Réinitialiser les filtres</button>` : "")}`;
    },
    mount(root) {
      let qT = null;
      root.addEventListener("click", (e) => {
        const g = (s) => e.target.closest(s);
        let b;
        if ((b = g("[data-cat]"))) { T.cat = b.dataset.cat; return SC.router.refresh(); }
        if ((b = g("[data-seg=src]"))) { T.src = b.dataset.v; return SC.router.refresh(); }
        if (g("[data-reset]")) { Object.assign(T, { cat: "all", src: "all", q: "" }); return SC.router.refresh(); }
        if (g("[data-tpl-import]")) return importTemplate();
      });
      /* Les paramètres d'adresse (catégorie, univers) ne servent qu'à l'ouverture : on les retire pour que les filtres restent libres. */
      if (location.hash.includes("?")) SC.router.replaceParams({});
      root.addEventListener("change", (e) => {
        if (e.target.matches("[data-sort]")) { T.sort = e.target.value; SC.router.refresh(); }
        else if (e.target.matches("[data-uni-sel]")) { T.uni = e.target.value; SC.router.refresh(); }
      });
      const q = root.querySelector("[data-q]");
      q.addEventListener("input", () => { clearTimeout(qT); qT = setTimeout(() => { T.q = q.value.trim(); SC.router.refresh(); requestAnimationFrame(() => { const n = document.querySelector("[data-q]"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }, 220); });
      U.$$("canvas[data-tpl]", root).forEach((c) => { const it = all().find((x) => x.id === c.dataset.tpl); if (it) SC.widgetRender.render(c, specOf(it), { context: "home", scale: 2 }); });
    },
  };

  /* ---------- Actions ---------- */
  const find = (id) => all().find((x) => x.id === id);
  SC.actions["template.open"] = (el, e, id) => openTemplate(id);
  SC.actions["template.menu"] = (el, e, id) => {
    e.stopPropagation();
    const it = find(id);
    if (!it) return;
    ui.menu(el, [
      { label: "Ouvrir", icon: "external", run: () => openTemplate(id) },
      ...(it.kind !== "presentation" ? [{ label: it.builtin ? "Dupliquer dans Mes modèles" : "Dupliquer", icon: "copy", run: () => duplicate(id) }] : []),
      ...(it.builtin ? [] : [{ label: "Renommer", icon: "text", run: () => rename(id) }, { label: "Modifier", icon: "edit", run: () => edit(id) }]),
      ...(it.kind !== "presentation" ? [{ label: "Exporter (JSON)", icon: "export", run: () => exportTemplate(id) }] : []),
      ...(it.builtin ? [] : ["-", { label: "Supprimer", icon: "trash", danger: true, run: () => remove(id) }]),
    ]);
  };

  /* Utilisation : nouvelle création (le modèle n'est pas modifié), éventuellement rattachée à un client et une commande. */
  async function use(it, { clientId = null, orderId = null, universeId = T.uni || null } = {}) {
    if (it.kind === "presentation") { await P().countUse(it.raw); return SC.router.go("previews", { tab: "situation" }); }
    return P().create(it.kind, { clientId, orderId, templateId: it.id, universeId: uniOf(universeId) ? universeId : null });
  }
  /* Modifier un modèle du studio : on travaille sur une création issue du modèle, puis « Enregistrer comme modèle » le met à jour. */
  async function edit(id) {
    const it = find(id);
    if (!it || it.builtin) return;
    ui.toast("Modifiez la création, puis « Enregistrer comme modèle » › Mettre à jour", "info", 5200);
    return P().create(it.kind, { templateId: it.id, name: `${it.name} (modèle en cours de modification)` });
  }
  async function duplicate(id) {
    const it = find(id), st = SC.store;
    if (!it || it.kind === "presentation") return;
    const d = it.builtin ? P().defaults(it.kind, { templateId: it.id }) : { data: U.deepClone(it.raw.data), universeId: it.raw.universeId };
    const t = { name: `${it.name} (copie)`, category: it.category, kind: it.kind, description: it.summary || "", data: d.data, universeId: d.universeId, uses: 0, baseTemplateId: it.id,
      thumb: it.kind === "widget" ? await SC.widgetRender.thumb(d.data.spec) : it.kind === "wallpaper" ? await SC.wallpaper.thumb(d.data, st.universe(d.universeId)) : "" };
    await st.save("templates", t, { log: ["template", `Modèle dupliqué : ${t.name}`] });
    ui.toast("Modèle dupliqué dans Mes modèles");
    SC.router.refresh();
    return t;
  }
  async function rename(id) {
    const t = SC.store.get("templates", id);
    if (!t) return;
    const v = await ui.prompt({ title: "Renommer le modèle", label: "Nom du modèle", value: t.name, max: 60 });
    if (!v) return;
    t.name = v; await SC.store.save("templates", t);
    SC.router.refresh();
  }
  async function remove(id) {
    const st = SC.store, t = st.get("templates", id);
    if (!t) return false;
    const n = st.state.projects.filter((p) => p.templateId === id).length;
    if (!(await ui.confirm({ title: `Supprimer le modèle « ${t.name} » ?`, message: `Le modèle sera supprimé de cet appareil.${n ? ` Les ${U.plural(n, "création issue", "créations issues")} de ce modèle sont conservées.` : ""} Les images restent dans la bibliothèque.`, confirm: "Supprimer", danger: true }))) return false;
    for (const p of st.state.projects.filter((x) => x.templateId === id)) { p.templateId = null; await st.save("projects", p, { touch: false }); }
    await st.remove("templates", id, { log: ["template", `Modèle supprimé : ${t.name}`] });
    ui.toast("Modèle supprimé");
    SC.router.refresh();
    return true;
  }

  /* ---------- Export et import JSON (images incluses, encodées en base 64) ---------- */
  const assetIdsOf = (data) => [...new Set((JSON.stringify(data || {}).match(/"(?:imageAssetId|assetId)":"([^"]+)"/g) || []).map((m) => m.split('"')[3]))];
  async function exportTemplate(id) {
    const it = find(id), st = SC.store;
    if (!it || it.kind === "presentation") return;
    const data = it.builtin ? P().defaults(it.kind, { templateId: it.id }).data : it.raw.data;
    const assets = {};
    for (const aid of assetIdsOf(data)) {
      const a = st.get("assets", aid);
      if (a && a.blob) assets[aid] = { name: a.name, mime: a.mime, w: a.w, h: a.h, data: (await U.blobToDataURL(a.blob)).split(",")[1] };
    }
    const u = st.universe(it.builtin ? null : it.raw.universeId);
    const payload = { format: FORMAT, exportedAt: U.nowISO(), app: "Studio CarPlay 3.3", template: { name: it.name, category: it.category, kind: it.kind, description: it.summary || "", data, universe: u ? { name: u.name, bg1: u.bg1, bg2: u.bg2, accent: u.accent } : null }, assets };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const name = `modele-${U.slug(it.name)}.json`;
    U.download(blob, name);
    await SC.exporter.record({ blob, kind: "json", filename: name, format: "JSON", size: blob.size });
    ui.toast(`Modèle exporté${Object.keys(assets).length ? ` avec ${U.plural(Object.keys(assets).length, "image", "images")}` : ""}`);
  }
  async function importTemplate() {
    const [f] = await U.pickFiles({ accept: "application/json,.json" });
    if (!f) return;
    const st = SC.store;
    let j;
    try { j = JSON.parse(await f.text()); } catch (e) { return ui.toast("Fichier illisible : ce n’est pas un JSON valide", "danger", 4200); }
    const t = j && j.template;
    if (!j || j.format !== FORMAT || !t || !["widget", "wallpaper", "layout"].includes(t.kind) || !t.data || typeof t.data !== "object") return ui.toast("Ce fichier n’est pas un modèle Studio CarPlay", "danger", 4200);
    /* Images : réimportées sous de nouveaux identifiants, puis références remplacées dans les données. */
    let text = JSON.stringify(t.data), added = 0;
    for (const [oldId, a] of Object.entries(j.assets || {})) {
      try {
        const blob = U.dataURLToBlob(`data:${a.mime || "image/png"};base64,${a.data}`);
        const row = await st.addImage(new File([blob], a.name || "image", { type: a.mime || "image/png" }), { kind: "project", tag: "ressource" });
        text = text.split(`"${oldId}"`).join(`"${row.id}"`); added++;
      } catch (e) { /* image invalide : la référence reste, le contrôle d'intégrité la signalera */ }
    }
    let data = JSON.parse(text);
    if (t.kind === "widget") data = { ...data, spec: S.newWidgetSpec(data.spec || {}) };
    if (t.kind === "wallpaper") data = { ...SC.wallpaper.newData(), ...data, els: Array.isArray(data.els) ? data.els : [] };
    const cats = SC.templateCategories.map((c) => c[0]).filter((c) => c !== "all");
    const row = { name: String(t.name || "Modèle importé").slice(0, 60), category: cats.includes(t.category) ? t.category : SC.templateCategoryOf({ kind: t.kind, data }), kind: t.kind, description: String(t.description || "").slice(0, 200), data, universeId: null, uses: 0,
      thumb: t.kind === "widget" ? await SC.widgetRender.thumb(data.spec) : t.kind === "wallpaper" ? await SC.wallpaper.thumb(data, st.universe(null)) : "" };
    await st.save("templates", row, { log: ["template", `Modèle importé : ${row.name}`] });
    ui.toast(`Modèle « ${row.name} » importé${added ? ` (${U.plural(added, "image", "images")})` : ""}`);
    Object.assign(T, { src: "all", cat: "all", q: "" });
    SC.router.refresh();
  }
  SC.templatesPage = { duplicate, remove, exportTemplate, importTemplate, use };

  /* ---------- Fiche ---------- */
  function openTemplate(id) {
    const it = find(id), st = SC.store;
    if (!it) return;
    const t = it.raw, isW = it.kind === "widget";
    const refs = it.builtin ? st.state.assets.filter((a) => a.templateId === t.id) : [];
    const list = (arr) => `<ul class="bullets">${(arr || []).map((x) => `<li>${U.esc(x)}</li>`).join("")}</ul>`;
    const src = !it.builtin && t.sourceProjectId && st.get("projects", t.sourceProjectId);
    const usedBy = st.state.projects.filter((p) => p.templateId === it.id).length;
    ui.modal({
      title: it.name, size: "lg",
      body: `<div class="tpl-detail">
        <div class="tpl-detail-visual">
          ${isW ? `<div class="ctx-pair"><figure><div class="ctx-stage ctx-home"><canvas data-c="home"></canvas></div><figcaption>iPhone · arrière-plan visible</figcaption></figure>
            <figure><div class="ctx-stage ctx-carplay"><canvas data-c="carplay"></canvas></div><figcaption>CarPlay · fond retiré</figcaption></figure></div>`
            : !it.builtin && t.thumb ? `<img class="tpl-thumb big" src="${t.thumb}" alt="Aperçu du modèle">` : `<div class="tpl-icon big">${U.icon(it.icon, "lg")}</div>`}
          <div class="mt-14 row wrap">${ui.installBadge(it.install)}<span class="badge">${U.esc(catLabel(it.category))}</span></div>
          ${it.builtin ? `<p class="small mt-8"><b>Surface :</b> ${U.esc(t.surface)}</p>` : ""}
          <p class="tiny faint mt-8">${U.plural(it.uses, "utilisation", "utilisations")}${usedBy ? ` · ${U.plural(usedBy, "création issue", "créations issues")} de ce modèle` : ""}</p>
        </div>
        <div class="tpl-detail-info">
          ${it.builtin ? `<p>${U.esc(t.summary)}</p>
          <h4 class="mt-14">Personnalisable</h4>${list(t.customizable)}
          <h4 class="mt-14">Compatibilité</h4>${list(t.compat)}
          <h4 class="mt-14">Limites techniques</h4>${list(t.limits)}
          <h4 class="mt-14">Possibilités</h4>${list(t.possibilities)}
          ${t.refs.length ? `<h4 class="mt-14">Références officielles Apple</h4><div class="refs">${refLinks(t.refs)}</div>` : ""}
          <h4 class="mt-14">Captures de référence authentiques</h4>
          <p class="tiny faint">Photos ou captures réelles (véhicule client, simulateur CarPlay). Elles servent de référence et de support de mise en situation.</p>
          <div class="ref-thumbs mt-8">${refs.map((a) => `<div class="ref-thumb"><img src="${st.url(a)}" alt="${U.esc(a.name)}" data-act="asset.open" data-id="${a.id}"></div>`).join("")}<button class="ref-add" data-ref-add>${U.icon("plus")}<span>Importer</span></button></div>`
          : `<p>${t.description ? U.esc(t.description) : `<span class="faint">Aucune description.</span>`}</p>
          <dl class="kv mt-14"><dt>Type</dt><dd>${U.esc(S.PROJECT_KINDS[it.kind].label)}</dd><dt>Créé</dt><dd>${U.esc(U.fmt(t.createdAt, "dt"))}</dd><dt>Modifié</dt><dd>${U.esc(U.fmt(t.updatedAt || t.createdAt, "dt"))}</dd>${src ? `<dt>Création d’origine</dt><dd><a class="link-u" href="#${S.PROJECT_KINDS[src.kind].route}?id=${src.id}" data-close>${U.esc(src.name)}</a></dd>` : ""}</dl>
          <div class="note info mt-14">${U.icon("info")}<div>Utiliser ce modèle crée une nouvelle création : le modèle reste inchangé. Pour le modifier, choisissez « Modifier », puis « Enregistrer comme modèle › Mettre à jour ».</div></div>
          <div class="row wrap mt-14"><button class="btn sm ghost" data-do="edit">${U.icon("edit")}Modifier</button><button class="btn sm ghost" data-do="dup">${U.icon("copy")}Dupliquer</button><button class="btn sm ghost" data-do="export">${U.icon("export")}Exporter</button><button class="btn sm ghost danger" data-do="del">${U.icon("trash")}Supprimer</button></div>`}
          ${it.builtin && it.kind !== "presentation" ? `<div class="row wrap mt-14"><button class="btn sm ghost" data-do="dup">${U.icon("copy")}Dupliquer dans Mes modèles</button><button class="btn sm ghost" data-do="export">${U.icon("export")}Exporter</button></div>` : ""}
        </div></div>`,
      foot: `${it.kind === "presentation" ? "" : `<select class="select" data-client style="max-width:200px" aria-label="Client"><option value="">Sans client</option>${ui.options(st.state.clients.map((c) => [c.id, c.name]), "")}</select>
        <select class="select" data-order style="max-width:220px" aria-label="Commande"><option value="">Sans commande</option></select>`}
        ${it.kind === "widget" || it.kind === "wallpaper" ? `<select class="select" data-uni-use style="max-width:220px" aria-label="Univers de la création">${ui.options([["", "Couleurs du modèle"], ...S.sortUniverses(st.state.universes).map((u) => [u.id, `Univers : ${u.name}`])], T.uni)}</select>` : ""}
        <button class="btn ghost" data-close>Fermer</button><button class="btn primary" data-use>${U.icon("sparkle")}Utiliser ce modèle</button>`,
      onMount(el, close) {
        const us = el.querySelector("[data-uni-use]");
        const drawW = () => { if (isW) U.$$("canvas[data-c]", el).forEach((c) => SC.widgetRender.render(c, specOf(it, us ? us.value : ""), { context: c.dataset.c, scale: 2 })); };
        drawW();
        if (us) us.addEventListener("change", drawW);
        const cs = el.querySelector("[data-client]"), os = el.querySelector("[data-order]");
        const fillOrders = () => { if (!os) return; os.innerHTML = `<option value="">Sans commande</option>` + ui.options(st.state.orders.filter((o) => !cs.value || o.clientId === cs.value).map((o) => [o.id, `CMD-${o.number} · ${st.clientName(o.clientId)}`]), ""); };
        fillOrders();
        if (cs) cs.addEventListener("change", fillOrders);
        if (os) os.addEventListener("change", () => { const o = st.get("orders", os.value); if (o && cs.value !== o.clientId) { cs.value = o.clientId; } });
        el.querySelector("[data-use]").addEventListener("click", () => {
          const clientId = (cs && cs.value) || null, orderId = (os && os.value) || null;
          close();
          use(it, { clientId, orderId, universeId: (us && us.value) || null });
        });
        el.addEventListener("click", async (e) => {
          const b = e.target.closest("[data-do]");
          if (!b) return;
          const a = b.dataset.do;
          if (a === "edit") { close(); edit(it.id); }
          else if (a === "dup") { close(); duplicate(it.id); }
          else if (a === "export") exportTemplate(it.id);
          else if (a === "del") { if (await remove(it.id)) close(); }
        });
        const add = el.querySelector("[data-ref-add]");
        if (add) add.addEventListener("click", async () => {
          const files = await U.pickFiles({ accept: "image/jpeg,image/png,image/webp", multiple: true });
          let n = 0;
          for (const f of files) { try { await st.addImage(f, { kind: "inspiration", tag: "capture", templateId: t.id }); n++; } catch (err) { ui.toast(err.message, "warn", 3800); } }
          if (n) { st.log("asset", `${U.plural(n, "capture de référence", "captures de référence")} · ${it.name}`); close(); openTemplate(id); SC.router.refresh(); }
        });
      },
    });
  }
})(window.SC);
