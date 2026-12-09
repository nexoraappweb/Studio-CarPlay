/* Studio CarPlay — bibliothèque : toutes les créations, univers graphiques, ressources.
   Contient aussi les opérations communes sur les créations (SC.projects). */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema, ui = SC.ui;
  const F = { kind: "all", client: "", q: "", sort: "recent", status: "", arch: "active" };

  /* ---------- Opérations sur les créations ---------- */
  const P = (SC.projects = {});
  /* Modèle intégré (SC.templates, lecture seule) ou modèle enregistré par le studio (table « templates »). */
  P.template = (id) => (id ? SC.templates.find((t) => t.id === id) || SC.store.get("templates", id) || null : null);
  /* universeId (facultatif) : univers choisi explicitement, appliqué au widget sans changer sa structure. */
  P.defaults = (kind, { clientId, templateId, universeId } = {}) => {
    const st = SC.store, c = st.get("clients", clientId);
    const pick = universeId && st.get("universes", universeId);
    const u = pick || st.universe((c && c.universeId) || st.meta.activeUniverse);
    const tpl = P.template(templateId);
    const themed = (spec) => (pick ? S.applyUniverse(spec, pick) : spec);
    /* Modèle du studio : copie complète de la création d'origine (l'original n'est jamais modifié). */
    if (tpl && tpl.data && tpl.kind === kind) {
      const data = U.deepClone(tpl.data);
      if (kind === "widget") data.spec = themed(S.newWidgetSpec(data.spec || {}));
      return { data, universeId: pick ? pick.id : (tpl.universeId && st.get("universes", tpl.universeId) ? tpl.universeId : u.id) };
    }
    if (kind === "widget") {
      const base = tpl && tpl.spec ? S.merge({}, tpl.spec) : {};
      if (base.content && base.content.kind === "countdown" && !base.content.countdownTarget) { const d = new Date(); d.setDate(d.getDate() + 30); base.content.countdownTarget = d.toISOString().slice(0, 10); }
      /* Sans modèle, l'univers du client (ou celui par défaut) habille le widget ; avec un modèle, seulement si un univers est choisi. */
      const spec = S.newWidgetSpec(base);
      return { data: { spec: !tpl || pick ? S.applyUniverse(spec, u) : spec }, universeId: u.id };
    }
    if (kind === "wallpaper") return { data: SC.wallpaper.newData((tpl && tpl.editor && tpl.editor.format) || "iphone-pro"), universeId: u.id };
    const widgets = clientId ? st.state.projects.filter((p) => p.kind === "widget" && p.clientId === clientId) : [];
    return { data: { stacks: [widgets.slice(0, 3).map((p) => ({ type: "design", id: p.id })), []], visibleStacks: 2, wallpaper: "", appearance: "automatique", appOrder: [], notes: "" }, universeId: u.id };
  };
  P.create = async (kind, { clientId = null, orderId = null, templateId = null, universeId = null, name } = {}) => {
    const st = SC.store, o = orderId ? st.get("orders", orderId) : null;
    if (o && !clientId) clientId = o.clientId;
    const c = st.get("clients", clientId);
    const K = S.PROJECT_KINDS[kind];
    const d = P.defaults(kind, { clientId, templateId, universeId });
    const tpl = P.template(templateId);
    const row = { kind, name: name || `${tpl ? (tpl.title || tpl.name).replace(/^Widget /, "") : K.short}${c ? " · " + c.name.split(" ")[0] : ""}`, clientId, orderId, universeId: d.universeId, data: d.data, thumb: "", templateId: tpl ? tpl.id : null };
    if (tpl) await P.countUse(tpl);
    if (kind === "widget") row.thumb = await SC.widgetRender.thumb(row.data.spec);
    if (kind === "wallpaper") row.thumb = await SC.wallpaper.thumb(row.data, st.universe(row.universeId));
    await st.save("projects", row, { log: ["project", `${K.label} créé : ${row.name}`] });
    SC.router.go(K.route, { id: row.id });
    return row;
  };
  /* Utilisations d'un modèle : champ « uses » des modèles du studio, compteur en métadonnées pour les modèles intégrés. */
  P.countUse = async (tpl) => {
    const st = SC.store;
    if (tpl.data) { tpl.uses = (+tpl.uses || 0) + 1; tpl.lastUsedAt = U.nowISO(); await st.save("templates", tpl, { touch: false }); }
    else { const m = { ...(st.meta.templateUses || {}) }; m[tpl.id] = (m[tpl.id] || 0) + 1; await st.setMeta("templateUses", m); }
  };
  P.usesOf = (tpl) => (tpl.data ? +tpl.uses || 0 : ((SC.store.meta.templateUses || {})[tpl.id] || 0));
  /* Enregistre une création comme modèle : nouveau modèle, ou mise à jour du modèle dont elle est issue. */
  P.saveAsTemplate = async (id) => {
    const st = SC.store, p = st.get("projects", id);
    if (!p || p.kind === "theme") return ui.toast("Les thèmes ne s’enregistrent pas comme modèles : dupliquez le thème.", "warn");
    const origin = p.templateId && st.get("templates", p.templateId);
    const cats = SC.templateCategories.filter((c) => c[0] !== "all");
    ui.modal({
      title: "Enregistrer comme modèle", size: "sm",
      body: `<label class="field"><span>Nom du modèle</span><input class="input" data-n maxlength="60" value="${U.esc(origin ? origin.name : p.name.replace(/ · .+$/, ""))}"></label>
        <label class="field"><span>Catégorie</span><select class="select" data-c>${ui.options(cats, origin ? origin.category : SC.templateCategoryOf(p))}</select></label>
        <label class="field"><span>Description <span class="hint">facultative</span></span><textarea class="textarea" rows="2" data-d maxlength="200">${U.esc(origin ? origin.description || "" : "")}</textarea></label>
        ${origin ? `<div class="field"><span class="field-label">Enregistrement</span>${ui.seg("mode", [["update", "Mettre à jour « " + origin.name + " »"], ["new", "Nouveau modèle"]], "update", 'style="width:100%"')}</div>` : ""}
        <p class="tiny faint">Le modèle copie la création telle qu’elle est maintenant, sans client ni commande. Les images utilisées restent dans la bibliothèque.</p>`,
      foot: `<button class="btn ghost" data-close>Annuler</button><button class="btn primary" data-ok>${U.icon("save")}Enregistrer le modèle</button>`,
      onMount(el, close) {
        let mode = origin ? "update" : "new";
        el.addEventListener("click", (e) => { const b = e.target.closest("[data-seg=mode]"); if (b) { mode = b.dataset.v; U.$$("[data-seg=mode]", el).forEach((x) => x.classList.toggle("on", x === b)); } });
        el.querySelector("[data-ok]").addEventListener("click", async () => {
          const name = el.querySelector("[data-n]").value.trim() || p.name;
          const t = mode === "update" && origin ? origin : { uses: 0 };
          Object.assign(t, { name, category: el.querySelector("[data-c]").value, description: el.querySelector("[data-d]").value.trim(), kind: p.kind, data: U.deepClone(p.data), universeId: p.universeId, thumb: p.thumb || "", sourceProjectId: p.id });
          await st.save("templates", t, { log: ["template", `${mode === "update" && origin ? "Modèle mis à jour" : "Modèle créé"} : ${name}`] });
          if (!origin || mode === "new") { p.templateId = t.id; await st.save("projects", p, { touch: false }); }
          close(); ui.toast(mode === "update" && origin ? "Modèle mis à jour" : "Modèle enregistré dans Modèles");
        });
      },
    });
  };
  P.duplicate = async (id) => {
    const st = SC.store, p = st.get("projects", id);
    if (!p) return;
    if (p.kind === "theme") return SC.themes.duplicate(id);
    const copy = U.deepClone({ ...p, id: undefined, createdAt: undefined, updatedAt: undefined, demo: undefined, themeId: undefined, status: undefined, archived: undefined, archivedAt: undefined, statusAt: undefined });
    copy.name = p.name + " (copie)";
    await st.save("projects", copy, { log: ["project", `Création dupliquée : ${copy.name}`] });
    ui.toast("Création dupliquée");
    return copy;
  };
  /* Statut et archivage : enregistrés dans la création, journalisés ; rien n'est supprimé. */
  P.setStatus = async (id, status) => {
    const st = SC.store, p = st.get("projects", id), s = S.CREATION_STATUSES.find((x) => x.id === status);
    if (!p || !s) return;
    const before = S.creationStatus(p).label;
    p.status = s.id; p.statusAt = U.nowISO();
    await st.save("projects", p, { log: ["project", `Statut de « ${p.name} » : ${before} → ${s.label}`] });
    ui.toast(`Statut : ${s.label}`);
  };
  P.pickStatus = (id) => {
    const p = SC.store.get("projects", id);
    if (!p) return;
    ui.modal({
      title: "Statut de la création", size: "sm",
      body: `<p class="small faint mb-14">« ${U.esc(p.name)} ». Le statut de la création est indépendant de celui de la commande.</p>
        <div class="stack status-pick" role="radiogroup" aria-label="Statut">${S.CREATION_STATUSES.map((s) => `<label class="radio-row"><input type="radio" name="st" value="${s.id}" ${S.creationStatus(p).id === s.id ? "checked" : ""}><span class="status-dot t-${s.tone}"></span><span>${U.esc(s.label)}</span></label>`).join("")}</div>`,
      foot: `<button class="btn ghost" data-close>Annuler</button><button class="btn primary" data-ok>Enregistrer</button>`,
      onMount(el, close) {
        el.querySelector("[data-ok]").addEventListener("click", async () => { const v = el.querySelector("input[name=st]:checked"); close(); if (v) { await P.setStatus(id, v.value); SC.router.refresh(); } });
      },
    });
  };
  P.archive = async (id, on = true) => {
    const st = SC.store, p = st.get("projects", id);
    if (!p) return;
    p.archived = !!on; p.archivedAt = on ? U.nowISO() : null;
    await st.save("projects", p, { touch: false, log: ["project", `${on ? "Création archivée" : "Création désarchivée"} : ${p.name}`] });
    ui.toast(on ? "Création archivée : retrouvez-la dans le filtre « Archivées »" : "Création désarchivée", "ok", 3200);
  };
  /* Inspiration → nouvelle création : l'image est copiée (nouvelle ressource), l'inspiration d'origine n'est pas modifiée
     et peut être supprimée sans casser la création. */
  P.fromInspiration = async (assetId, kind) => {
    const st = SC.store, a = st.get("assets", assetId);
    if (!a || !a.blob) return ui.toast("Image introuvable", "warn");
    if (!["widget", "wallpaper"].includes(kind)) return;
    const copy = await st.save("assets", { kind: "project", tag: "ressource", name: a.name, mime: a.mime, size: a.size, w: a.w, h: a.h, blob: a.blob, clientId: a.clientId || null, orderId: a.orderId || null, templateId: null, sourceAssetId: a.id });
    const clientId = a.clientId || null, orderId = a.orderId || null, K = S.PROJECT_KINDS[kind];
    const d = P.defaults(kind, { clientId });
    if (kind === "wallpaper") d.data.imageAssetId = copy.id;
    else Object.assign(d.data.spec.background, { type: "image", imageAssetId: copy.id, imageDim: 0.2 });
    const base = String(a.name || "Inspiration").replace(/\.[a-z0-9]+$/i, "").slice(0, 40);
    const row = { kind, name: `${K.short} · ${base}`, clientId, orderId, universeId: d.universeId, data: d.data, thumb: "", inspirationId: a.id, status: "draft" };
    row.thumb = kind === "widget" ? await SC.widgetRender.thumb(row.data.spec) : await SC.wallpaper.thumb(row.data, st.universe(row.universeId));
    await st.save("projects", row, { log: ["project", `${K.label} créé depuis une inspiration : ${row.name}`] });
    SC.router.go(K.route, { id: row.id });
    return row;
  };
  P.rename = async (id) => {
    const st = SC.store, p = st.get("projects", id);
    const v = await ui.prompt({ title: "Renommer", label: "Nom de la création", value: p.name });
    if (!v) return;
    p.name = v; await st.save("projects", p);
    SC.router.refresh();
  };
  P.link = async (id) => {
    const st = SC.store, p = st.get("projects", id);
    ui.modal({
      title: "Associer à un client et une commande", size: "sm",
      body: `<label class="field"><span>Client</span><select class="select" data-c><option value="">Sans client</option>${ui.options(st.state.clients.map((c) => [c.id, c.name]), p.clientId)}</select></label>
        <label class="field"><span>Commande</span><select class="select" data-o></select></label>`,
      foot: `<button class="btn ghost" data-close>Annuler</button><button class="btn primary" data-ok>Associer</button>`,
      onMount(el, close) {
        const cs = el.querySelector("[data-c]"), os = el.querySelector("[data-o]");
        const fill = () => { os.innerHTML = `<option value="">Aucune commande</option>` + ui.options(st.state.orders.filter((o) => o.clientId === cs.value).map((o) => [o.id, `CMD-${o.number} · ${S.service(o.service).label}`]), p.orderId); };
        fill(); cs.addEventListener("change", fill);
        el.querySelector("[data-ok]").addEventListener("click", async () => { p.clientId = cs.value || null; p.orderId = os.value || null; await st.save("projects", p, { touch: false }); close(); ui.toast("Association enregistrée"); SC.router.refresh(); });
      },
    });
  };
  P.remove = async (id) => {
    const st = SC.store, p = st.get("projects", id);
    if (!p) return false;
    if (p.kind === "theme") return SC.themes.remove(id);
    if (!(await ui.confirm({ title: `Supprimer « ${p.name} » ?`, message: "Cette création sera supprimée définitivement de cet appareil.", confirm: "Supprimer", danger: true }))) return false;
    for (const l of st.state.projects.filter((x) => x.kind === "layout")) {
      const before = JSON.stringify(l.data.stacks);
      l.data.stacks = (l.data.stacks || []).map((s) => s.filter((it) => !(it.type === "design" && it.id === id)));
      if (JSON.stringify(l.data.stacks) !== before) await st.save("projects", l, { touch: false });
    }
    /* Widget d'un thème : retiré du thème (il ne sera pas recréé tant que le thème n'est pas réenregistré) */
    for (const t of SC.themeEngine.themesOf(id)) {
      const k = Object.keys(t.data.widgetIds).find((x) => t.data.widgetIds[x] === id);
      delete t.data.widgetIds[k]; delete t.data.generated[k];
      await st.save("projects", t, { touch: false });
    }
    await st.remove("projects", id, { log: ["project", `Création supprimée : ${p.name}`] });
    ui.toast("Création supprimée");
    return true;
  };
  P.menuItems = (id, after) => [
    { label: "Ouvrir", icon: "external", run: () => SC.actions["project.open"](null, null, id) },
    { label: "Renommer", icon: "text", run: () => P.rename(id) },
    { label: "Dupliquer", icon: "copy", run: async () => { await P.duplicate(id); SC.router.refresh(); } },
    { label: "Associer à une commande", icon: "link", run: () => P.link(id) },
    ...((SC.store.get("projects", id) || {}).kind === "theme" ? [] : [{ label: "Enregistrer comme modèle", icon: "templates", run: () => P.saveAsTemplate(id) }]),
    { label: `Statut : ${S.creationStatus(SC.store.get("projects", id)).label}…`, icon: "check", run: () => P.pickStatus(id) },
    (SC.store.get("projects", id) || {}).archived
      ? { label: "Désarchiver", icon: "upload", run: async () => { await P.archive(id, false); (after ? after() : SC.router.refresh()); } }
      : { label: "Archiver", icon: "archive", run: async () => { await P.archive(id, true); (after ? after() : SC.router.refresh()); } },
    "-",
    { label: "Supprimer", icon: "trash", danger: true, run: async () => { if (await P.remove(id)) (after ? after() : SC.router.refresh()); } },
  ];

  SC.actions["project.create"] = (el) => P.create(el.dataset.kind, { clientId: el.dataset.client || null, orderId: el.dataset.order || null, templateId: el.dataset.template || null });
  SC.actions["project.menu"] = (el, e, id) => { e.stopPropagation(); ui.menu(el, P.menuItems(id)); };

  /* ---------- Page ---------- */
  const tabs = (cur) => `<div class="tabs" data-reveal>${[["creations", "Créations"], ["univers", "Univers graphiques"], ["ressources", "Ressources"]].map(([k, l]) => `<button class="${cur === k ? "on" : ""}" data-tab="${k}">${l}</button>`).join("")}</div>`;

  /* ---------- Univers ---------- */
  const fontLabel = (id) => (S.FONTS.find((f) => f.id === id) || S.FONTS[0]).label;
  const weightLabel = (id) => (S.WEIGHTS.find((w) => w[0] === id) || ["", "Gras"])[1];
  const decoLabel = (id) => (S.DECORATIONS.find((d) => d[0] === id) || ["", "Aucun"])[1];
  const catName = (id) => ((SC.templateCategories || []).find((c) => c[0] === id) || ["", id])[1];
  /* Widget d'exemple habillé par l'univers : vrai rendu (même moteur que l'export). */
  const UNI_SAMPLE = () => S.newWidgetSpec({ content: { kind: "time", eyebrow: "Bonne route", showDate: true }, style: { primarySize: 44 } });
  P.universePreview = (u, kind) => S.applyUniverse(kind ? S.newWidgetSpec({ content: { kind } }) : UNI_SAMPLE(), u);
  const uniEffects = (n) => [n.textShadow ? "Ombre" : "", n.outlineWidth ? `Contour ${n.outlineWidth} pt` : "", n.borderWidth ? `Bordure ${n.borderWidth} pt` : "", n.letterSpacing ? `Interlettrage ${n.letterSpacing > 0 ? "+" : ""}${n.letterSpacing}` : ""].filter(Boolean);
  const uniCard = (u, isDefault) => {
    const n = S.normalizeUniverse(u), fx = uniEffects(n);
    return `<article class="card universe" data-reveal aria-label="Univers ${U.esc(n.name)}">
      <div class="uni-stage"><canvas data-uprev="${u.id}" role="img" aria-label="Aperçu d’un widget dans l’univers ${U.esc(n.name)}"></canvas></div>
      <div class="row between mt-14 uni-title"><b>${U.esc(n.name)}</b>${isDefault ? ui.badge("Par défaut", "accent") : u.preset ? `<span class="badge plain">Prédéfini</span>` : ""}</div>
      <p class="small clamp-2" title="${U.esc(n.desc || "")}">${U.esc(n.desc || "")}</p>
      <dl class="uni-spec tiny"><dt>Typo</dt><dd>${U.esc(fontLabel(n.font))} · ${U.esc(weightLabel(n.weight))}</dd>
        <dt>Style</dt><dd>${U.esc(decoLabel(n.decoration))} · ${n.bgStyle === "solid" ? "fond uni" : "dégradé"}</dd>
        <dt>Effets</dt><dd>${fx.length ? U.esc(fx.join(" · ")) : "Aucun"}</dd></dl>
      <div class="row mt-8 uni-swatches">${[["Accent", n.accent], ["Texte", n.text], ["Fond, départ", n.bg1], ["Fond, arrivée", n.bg2]].map(([l, c]) => `<span class="swatch" style="background:${c}" title="${l} ${c}"></span>`).join("")}</div>
      ${n.categories.length ? `<div class="uni-cats mt-8">${n.categories.map((c) => `<a class="chip" href="#templates?cat=${c}&uni=${u.id}" aria-label="Modèles ${U.esc(catName(c))} dans l’univers ${U.esc(n.name)}">${U.esc(catName(c))}</a>`).join("")}</div>` : ""}
      <div class="row wrap mt-14 uni-actions">
        <button class="btn sm" data-act="universe.create" data-id="${u.id}">${U.icon("plus", "sm")}Créer</button>
        <button class="btn ghost sm" data-act="universe.default" data-id="${u.id}" ${isDefault ? "disabled" : ""}>Par défaut</button>
        <span class="grow"></span>
        <button class="icon-btn sm" data-act="universe.duplicate" data-id="${u.id}" aria-label="Dupliquer l’univers ${U.esc(n.name)}" data-tip="Dupliquer">${U.icon("copy", "sm")}</button>
        <button class="icon-btn sm" data-act="universe.edit" data-id="${u.id}" aria-label="Modifier l’univers ${U.esc(n.name)}" data-tip="Modifier">${U.icon("edit", "sm")}</button></div>
    </article>`;
  };
  const drawUniPreviews = (root) => U.$$("canvas[data-uprev]", root).forEach((c) => {
    const u = SC.store.get("universes", c.dataset.uprev);
    if (u) SC.widgetRender.draw(c, P.universePreview(u), { context: "home", scale: 2 });
  });

  SC.pages.library = {
    title: "Créations", icon: "library",
    render(params) {
      const st = SC.store, tab = params.tab || "creations";
      if (params.status && S.CREATION_STATUSES.some((x) => x.id === params.status)) Object.assign(F, { status: params.status, arch: "active" });
      const head = ui.head({ eyebrow: "Atelier", title: "Créations", sub: "Toutes les créations du studio, les univers graphiques et les ressources réutilisables.",
        actions: tab === "creations" ? `<button class="btn" data-act="pack.import">${U.icon("upload")}Importer un pack</button><button class="btn primary" data-act="library.new">${U.icon("plus")}Nouvelle création</button>`
          : tab === "univers" ? `<button class="btn primary" data-act="universe.edit">${U.icon("plus")}Nouvel univers</button>`
          : `<button class="btn primary" data-act="resource.import">${U.icon("upload")}Importer des ressources</button>` });
      if (tab === "univers") {
        const active = st.meta.activeUniverse;
        return head + tabs(tab) + `<p class="small faint mb-14">Un univers réunit palette, typographie, fond, bordure, style de widget, effets et modèles conseillés. L’appliquer change l’apparence d’une création, jamais sa structure (calques, positions, textes).</p>
          <div class="grid g-4 uni-cards">${S.sortUniverses(st.state.universes).map((u) => uniCard(u, u.id === active)).join("")}</div>`;
      }
      if (tab === "ressources") {
        const res = st.state.assets.filter((a) => a.kind === "resource" || a.kind === "project");
        return head + tabs(tab) + `<p class="small faint mb-14">Logos, textures et images utilisés dans les créations. Les images d’inspiration et les captures de référence sont dans Inspirations.</p>` +
          (res.length ? `<div class="grid g-4">${res.map((a) => `<article class="card flush asset" data-reveal><div class="asset-img"><img src="${st.url(a)}" alt="" loading="lazy"></div><div class="pcard-body"><b class="ellipsis" title="${U.esc(a.name)}">${U.esc(a.name)}</b><div class="meta">${a.w ? a.w + "×" + a.h + " px · " : ""}${U.bytes(a.size || (a.blob && a.blob.size) || 0)} · ${st.assetUsage(a.id).length ? "utilisée" : "non utilisée"}</div></div><button class="icon-btn sm asset-del" data-act="resource.delete" data-id="${a.id}" aria-label="Supprimer">${U.icon("trash", "sm")}</button></article>`).join("")}</div>`
            : ui.empty("image", "Aucune ressource", "Importez des logos ou des textures pour les réutiliser dans les éditeurs."));
      }
      /* Archivées : masquées par défaut, jamais supprimées. Recherche sans accents sur le nom et le client. */
      const n = (x) => (U.norm ? U.norm(x || "") : String(x || "").toLowerCase());
      const all = st.state.projects;
      const pool = all.filter((p) => (F.arch === "all" ? true : F.arch === "archived" ? !!p.archived : !p.archived));
      const q = n(F.q);
      let list = pool.filter((p) => (F.kind === "all" || p.kind === F.kind) && (!F.client || p.clientId === F.client) && (!F.status || S.creationStatus(p).id === F.status) && (!q || n(`${p.name} ${st.clientName(p.clientId)}`).includes(q)));
      const order = S.CREATION_STATUSES.map((x) => x.id), byName = (a, b) => a.name.localeCompare(b.name, "fr");
      const sorts = {
        recent: null,
        oldest: (a, b) => String(a.updatedAt || a.createdAt).localeCompare(String(b.updatedAt || b.createdAt)),
        name: byName,
        status: (a, b) => order.indexOf(S.creationStatus(a).id) - order.indexOf(S.creationStatus(b).id) || byName(a, b),
        kind: (a, b) => a.kind.localeCompare(b.kind) || byName(a, b),
        client: (a, b) => st.clientName(a.clientId).localeCompare(st.clientName(b.clientId), "fr") || byName(a, b),
      };
      if (sorts[F.sort]) list = list.slice().sort(sorts[F.sort]);
      const counts = { all: pool.length };
      Object.keys(S.PROJECT_KINDS).forEach((k) => (counts[k] = pool.filter((p) => p.kind === k).length));
      const nArch = all.filter((p) => p.archived).length;
      const filtered = F.q || F.client || F.status || F.kind !== "all";
      return head + tabs(tab) + `<div class="toolbar" data-reveal>
          <div class="chips">${[["all", "Tout"], ...Object.entries(S.PROJECT_KINDS).map(([k, v]) => [k, v.label])].map(([k, l]) => `<button class="chip ${F.kind === k ? "on" : ""}" data-fk="${k}" aria-pressed="${F.kind === k}">${l} <span class="n">${counts[k]}</span></button>`).join("")}</div>
          <span class="grow"></span>
          <input class="input search tb-search" type="search" data-fq placeholder="Rechercher" aria-label="Rechercher une création (nom ou client)" value="${U.esc(F.q)}">
          <select class="select tb-select" data-fc aria-label="Filtrer par client"><option value="">Tous les clients</option>${ui.options(st.state.clients.map((c) => [c.id, c.name]), F.client)}</select></div>
        <div class="toolbar lib-tools mt-8" data-reveal>
          ${ui.seg("arch", [["active", `Actives (${all.length - nArch})`], ["archived", `Archivées (${nArch})`], ["all", "Toutes"]], F.arch)}
          <span class="grow"></span>
          <select class="select tb-select" data-fst aria-label="Filtrer par statut"><option value="">Tous les statuts</option>${ui.options(S.CREATION_STATUSES.map((x) => [x.id, x.label]), F.status)}</select>
          <select class="select tb-select" data-fs aria-label="Trier">${ui.options([["recent", "Modifiées récemment"], ["oldest", "Plus anciennes"], ["name", "Nom (A → Z)"], ["status", "Statut"], ["kind", "Type"], ["client", "Client"]], F.sort)}</select></div>
        <p class="tiny faint mt-8" aria-live="polite">${U.plural(list.length, "création", "créations")}${F.arch === "archived" ? " archivée(s)" : ""}</p>
        ${list.length ? `<div class="grid g-3 mt-8">${list.map((p) => ui.projectCard(p).replace("</article>", `<button class="icon-btn sm pcard-more" data-act="project.menu" data-id="${p.id}" aria-label="Actions de ${U.esc(p.name)}">${U.icon("more")}</button></article>`)).join("")}</div>`
          : F.arch === "archived" && !filtered ? ui.empty("archive", "Aucune création archivée", "Archivez une création depuis son menu « … » : elle quitte la liste sans être supprimée.")
          : filtered ? ui.empty("search", "Aucun résultat", "Aucune création ne correspond aux filtres.", `<button class="btn sm" data-freset>Réinitialiser les filtres</button>`)
          : ui.empty("sparkle", "Aucune création", "Commencez à partir d’un modèle.", `<a class="btn sm" href="#templates">Voir les modèles</a>`)}`;
    },
    mount(root) {
      drawUniPreviews(root);
      if (/[?&]status=/.test(location.hash)) SC.router.replaceParams({});
      root.addEventListener("click", (e) => {
        const t = e.target.closest("[data-tab]"); if (t) return SC.router.go("library", t.dataset.tab === "creations" ? {} : { tab: t.dataset.tab });
        const k = e.target.closest("[data-fk]"); if (k) { F.kind = k.dataset.fk; return SC.router.refresh(); }
        const ar = e.target.closest("[data-seg=arch]"); if (ar) { F.arch = ar.dataset.v; return SC.router.refresh(); }
        if (e.target.closest("[data-freset]")) { Object.assign(F, { kind: "all", client: "", q: "", status: "" }); return SC.router.refresh(); }
      });
      root.addEventListener("change", (e) => { if (e.target.matches("[data-fc]")) F.client = e.target.value; else if (e.target.matches("[data-fs]")) F.sort = e.target.value; else if (e.target.matches("[data-fst]")) F.status = e.target.value; else return; SC.router.refresh(); });
      const q = root.querySelector("[data-fq]");
      q && q.addEventListener("input", U.debounce(() => { F.q = q.value; SC.router.refresh(); const el = document.querySelector("[data-fq]"); el && (el.focus(), el.setSelectionRange(F.q.length, F.q.length)); }, 200));
    },
  };

  SC.actions["library.new"] = (el) => ui.menu(el, [
    { label: "Widget CarPlay", icon: "widget", run: () => SC.router.go("widget-studio", { new: "1" }) },
    { label: "Fond ou visuel", icon: "wallpaper", run: () => SC.router.go("wallpaper-studio", { new: "1" }) },
    { label: "Plan CarPlay", icon: "layout", run: () => SC.router.go("layout", { new: "1" }) },
    { label: "Thème (widgets assortis)", icon: "layers", run: () => SC.router.go("themes", { new: "1" }) },
    "-",
    { label: "À partir d’un modèle", icon: "templates", run: () => SC.router.go("templates") },
  ]);

  SC.actions["pack.import"] = async () => {
    const [f] = await U.pickFiles({ accept: ".studiocarplay,application/json" });
    if (!f) return;
    try { const created = await SC.pack.import(f); ui.toast(`${U.plural(created.length, "widget importé", "widgets importés")}`); SC.router.go("library"); }
    catch (e) { ui.toast(e.message, "danger", 4000); }
  };

  SC.actions["universe.default"] = async (el, e, id) => { await SC.store.setMeta("activeUniverse", id); ui.toast("Univers par défaut mis à jour"); SC.router.refresh(); };
  /* Éditeur d'univers : palette, typographie, fond, bordure, décor, effets, modèles conseillés, avec aperçu réel. */
  SC.actions["universe.edit"] = (el, e, id) => {
    const st = SC.store, row = id ? st.get("universes", id) : null;
    const u = S.normalizeUniverse(row || { name: "", desc: "", accent: "#6CB6FF", bg1: "#0B0B10", bg2: "#1A2030" });
    const preset = row && row.preset ? S.UNIVERSES.find((x) => x.id === row.id) : null;
    const col = (n, l, v) => `<label class="field"><span>${l}</span><div class="color-field"><input type="color" data-sync="${n}" value="${(v || "#000000").slice(0, 7)}" aria-label="${l}, nuancier"><input class="input" name="${n}" value="${(v || "").slice(0, 7).toUpperCase()}" maxlength="7" aria-label="${l}, code couleur"></div></label>`;
    const rng = (n, l, min, max, step, v, unit = "") => `<label class="field"><span>${l} <b class="num" data-out="${n}">${v}${unit}</b></span><input type="range" name="${n}" min="${min}" max="${max}" step="${step}" value="${v}" data-unit="${unit}"></label>`;
    const sel = (n, l, opts, v) => `<label class="field"><span>${l}</span><select class="select" name="${n}">${ui.options(opts, v)}</select></label>`;
    const sw = (n, l, v) => `<label class="switch"><span>${l}</span><input type="checkbox" name="${n}" ${v ? "checked" : ""}></label>`;
    const cats = (SC.templateCategories || []).filter((c) => c[0] !== "all");
    ui.modal({
      title: row ? `Modifier l’univers « ${u.name} »` : "Nouvel univers", size: "lg",
      body: `<form class="uf uni-editor" onsubmit="return false">
        <div class="uni-editor-prev">
          <div class="uni-stage big"><canvas data-prev role="img" aria-label="Aperçu de l’univers"></canvas></div>
          <label class="field mt-14"><span>Widget d’essai</span><select class="select" data-prev-kind>${ui.options([["", "Heure et date"], ["calendar", "Calendrier"], ["analog", "Horloge"], ["countdown", "Compte à rebours"], ["weather", "Météo (sans données)"], ["composition", "Composition"]], "")}</select></label>
          <p class="tiny faint">Rendu réel du moteur d’export. Appliquer un univers change les couleurs, la police, le décor et les effets ; la structure (calques, positions, textes) ne bouge pas.</p>
          ${preset ? `<button type="button" class="btn sm ghost mt-8" data-reset>${U.icon("undo", "sm")}Rétablir les réglages d’origine</button>` : ""}
        </div>
        <div class="uni-editor-form">
          <div class="form-grid"><label class="field"><span>Nom</span><input class="input" name="name" value="${U.esc(u.name)}" maxlength="40" required></label>
          <label class="field"><span>Description</span><input class="input" name="desc" value="${U.esc(u.desc || "")}" maxlength="80"></label></div>
          <h4 class="mt-14">Palette et fond</h4>
          <div class="form-grid">${col("accent", "Accent", u.accent)}${col("text", "Texte", u.text)}${col("bg1", "Fond, départ", u.bg1)}${col("bg2", "Fond, arrivée", u.bg2)}</div>
          <div class="form-grid">${sel("bgStyle", "Type de fond", [["gradient", "Dégradé"], ["solid", "Couleur unie (départ)"]], u.bgStyle)}${rng("angle", "Angle du dégradé", 0, 360, 5, u.angle, "°")}</div>
          <h4 class="mt-14">Typographie</h4>
          <div class="form-grid">${sel("font", "Police", S.FONTS.map((f) => [f.id, f.label]), u.font)}${sel("weight", "Graisse", S.WEIGHTS.map((w) => [w[0], w[1]]), u.weight)}</div>
          ${rng("letterSpacing", "Interlettrage", -2, 8, 0.5, u.letterSpacing, " pt")}
          <h4 class="mt-14">Style des widgets et bordure</h4>
          <div class="form-grid">${sel("decoration", "Décor", S.DECORATIONS, u.decoration)}${rng("borderWidth", "Bordure", 0, 8, 0.5, u.borderWidth, " pt")}</div>
          ${sw("borderFollow", "Bordure de la couleur d’accent", !u.borderColor)}
          <div data-border-color ${!u.borderColor ? "hidden" : ""}>${col("borderColor", "Couleur de bordure", u.borderColor || u.accent)}</div>
          <h4 class="mt-14">Effets de texte</h4>
          ${sw("textShadow", "Ombre portée ou halo", u.textShadow)}
          <div class="form-grid">${col("shadowColor", "Couleur de l’ombre", u.shadowColor)}${rng("shadowBlur", "Flou", 0, 16, 1, u.shadowBlur, " pt")}</div>
          <div class="form-grid">${rng("outlineWidth", "Contour", 0, 4, 0.5, u.outlineWidth, " pt")}${col("outlineColor", "Couleur du contour", u.outlineColor)}</div>
          <h4 class="mt-14">Modèles conseillés</h4>
          <div class="chips wrap" role="group" aria-label="Catégories de modèles conseillées">${cats.map(([k, l]) => `<label class="chip check ${u.categories.includes(k) ? "on" : ""}"><input type="checkbox" data-cat value="${k}" ${u.categories.includes(k) ? "checked" : ""}>${U.esc(l)}</label>`).join("")}</div>
        </div></form>`,
      foot: `${row ? `<button class="btn danger left" data-del>Supprimer</button>` : ""}<button class="btn ghost" data-close>Annuler</button><button class="btn primary" data-ok>Enregistrer</button>`,
      onMount(el, close) {
        const form = el.querySelector(".uf"), canvas = el.querySelector("[data-prev]"), kindSel = el.querySelector("[data-prev-kind]");
        const read = () => {
          const f = ui.readForm(form);
          const out = { ...f, categories: U.$$("[data-cat]", el).filter((c) => c.checked).map((c) => c.value), borderColor: f.borderFollow ? "" : f.borderColor };
          delete out.borderFollow;
          return out;
        };
        const draw = () => { const v = read(); SC.widgetRender.draw(canvas, P.universePreview({ ...u, ...v, ...Object.fromEntries(["accent", "text", "bg1", "bg2", "shadowColor", "outlineColor", "borderColor"].filter((k) => v[k] && !U.isHex(v[k])).map((k) => [k, u[k]])) }, kindSel.value), { context: "home", scale: 2 }); };
        draw();
        const fill = (x) => {
          const n = S.normalizeUniverse(x);
          ["accent", "text", "bg1", "bg2", "shadowColor", "outlineColor"].forEach((k) => { form.querySelector(`[name=${k}]`).value = n[k]; form.querySelector(`[data-sync=${k}]`).value = n[k]; });
          ["bgStyle", "font", "weight", "decoration"].forEach((k) => (form.querySelector(`[name=${k}]`).value = n[k]));
          ["angle", "letterSpacing", "borderWidth", "shadowBlur", "outlineWidth"].forEach((k) => { const r = form.querySelector(`[name=${k}]`); r.value = n[k]; el.querySelector(`[data-out=${k}]`).textContent = n[k] + r.dataset.unit; });
          form.querySelector("[name=textShadow]").checked = n.textShadow;
          form.querySelector("[name=borderFollow]").checked = !n.borderColor; el.querySelector("[data-border-color]").hidden = !n.borderColor;
          const bc = n.borderColor || n.accent; form.querySelector("[name=borderColor]").value = bc; form.querySelector("[data-sync=borderColor]").value = bc;
          U.$$("[data-cat]", el).forEach((c) => { c.checked = n.categories.includes(c.value); c.closest(".chip").classList.toggle("on", c.checked); });
        };
        el.addEventListener("input", (ev) => {
          const t = ev.target;
          if (t.dataset.sync) el.querySelector(`[name=${t.dataset.sync}]`).value = t.value.toUpperCase();
          else if (U.isHex(t.value) && el.querySelector(`[data-sync=${t.name}]`)) el.querySelector(`[data-sync=${t.name}]`).value = t.value;
          if (t.type === "range") el.querySelector(`[data-out=${t.name}]`).textContent = t.value + (t.dataset.unit || "");
          draw();
        });
        el.addEventListener("change", (ev) => {
          const t = ev.target;
          if (t.name === "borderFollow") el.querySelector("[data-border-color]").hidden = t.checked;
          if (t.matches("[data-cat]")) t.closest(".chip").classList.toggle("on", t.checked);
          draw();
        });
        const rs = el.querySelector("[data-reset]");
        rs && rs.addEventListener("click", () => { const { legacyName, legacyDesc, ...p } = preset; fill(p); form.querySelector("[name=name]").value = p.name; form.querySelector("[name=desc]").value = p.desc; draw(); ui.toast("Réglages d’origine rétablis dans le formulaire : enregistrez pour les garder", "info", 3600); });
        el.querySelector("[data-ok]").addEventListener("click", async () => {
          const f = read();
          if (!f.name) return ui.toast("Donnez un nom à l’univers", "warn");
          const bad = ["accent", "text", "bg1", "bg2", "shadowColor", "outlineColor"].filter((k) => !U.isHex(f[k])).concat(f.borderColor && !U.isHex(f.borderColor) ? ["borderColor"] : []);
          if (bad.length) return ui.toast("Couleurs au format #RRGGBB", "warn");
          const clean = S.normalizeUniverse(f);
          const target = row || {};
          S.UNIVERSE_STYLE_KEYS.concat(["name", "desc", "accent", "bg1", "bg2"]).forEach((k) => (target[k] = clean[k]));
          await st.save("universes", target, { log: ["project", `Univers enregistré : ${target.name}`] });
          close(); ui.toast("Univers enregistré"); SC.router.refresh();
        });
        const del = el.querySelector("[data-del]");
        del && del.addEventListener("click", async () => {
          if (st.state.universes.length < 2) return ui.toast("Gardez au moins un univers", "warn");
          const users = st.state.clients.filter((c) => c.universeId === row.id).length + st.state.projects.filter((p) => p.universeId === row.id).length;
          if (!(await ui.confirm({ title: `Supprimer « ${row.name} » ?`, message: `${users ? `${U.plural(users, "client ou création l’utilise", "clients ou créations l’utilisent")} : ils passeront à l’univers par défaut. ` : ""}Les créations déjà habillées gardent leurs couleurs.`, confirm: "Supprimer", danger: true }))) return;
          await st.remove("universes", row.id); if (st.meta.activeUniverse === row.id) await st.setMeta("activeUniverse", st.state.universes[0].id);
          close(); SC.router.refresh();
        });
      },
    });
  };
  SC.actions["universe.duplicate"] = async (el, e, id) => {
    const st = SC.store, src = st.get("universes", id);
    if (!src) return;
    const n = S.normalizeUniverse(src), copy = { name: `${n.name} (copie)`.slice(0, 40), desc: n.desc };
    S.UNIVERSE_STYLE_KEYS.concat(["accent", "bg1", "bg2"]).forEach((k) => (copy[k] = U.deepClone(n[k])));
    const row = await st.save("universes", copy, { log: ["project", `Univers dupliqué : ${copy.name}`] });
    ui.toast("Univers dupliqué : personnalisez la copie"); SC.router.refresh();
    SC.actions["universe.edit"](null, null, row.id);
  };
  /* Créer dans un univers : création vierge habillée, ou modèle conseillé habillé (le modèle n'est pas modifié). */
  SC.actions["universe.create"] = (el, e, id) => {
    const st = SC.store, u = st.get("universes", id);
    if (!u) return;
    const n = S.normalizeUniverse(u);
    const tpls = SC.templates.filter((t) => (t.kind === "widget" || t.kind === "wallpaper") && n.categories.includes(t.category)).slice(0, 6);
    ui.menu(el, [
      { label: "Widget dans cet univers", icon: "widget", run: () => P.create("widget", { universeId: id }) },
      { label: "Fond iPhone dans cet univers", icon: "wallpaper", run: () => P.create("wallpaper", { universeId: id }) },
      ...(tpls.length ? ["-", ...tpls.map((t) => ({ label: `Modèle : ${t.title}`, icon: t.icon || "templates", run: () => P.create(t.kind, { templateId: t.id, universeId: id }) }))] : []),
      "-",
      { label: "Tous les modèles dans cet univers", icon: "templates", run: () => SC.router.go("templates", { uni: id }) },
    ]);
  };

  SC.actions["resource.import"] = async () => {
    const files = await U.pickFiles({ accept: "image/jpeg,image/png,image/webp", multiple: true });
    let n = 0;
    for (const f of files) { try { await SC.store.addImage(f, { kind: "resource", tag: "ressource" }); n++; } catch (e) { ui.toast(e.message, "warn", 3800); } }
    if (n) { SC.store.log("asset", `${U.plural(n, "ressource importée", "ressources importées")}`); ui.toast(`${U.plural(n, "ressource importée", "ressources importées")}`); SC.router.refresh(); }
  };
  SC.actions["resource.delete"] = async (el, e, id) => {
    const st = SC.store, used = st.assetUsage(id);
    if (!(await ui.confirm({ title: "Supprimer cette ressource ?", message: used.length ? `Elle est utilisée par ${U.plural(used.length, "création", "créations")} : ${used.map((p) => U.esc(p.name)).join(", ")}. L’image y sera manquante.` : "Elle n’est utilisée par aucune création.", confirm: "Supprimer", danger: true }))) return;
    await st.remove("assets", id, { log: ["asset", "Ressource supprimée"] }); SC.router.refresh();
  };
})(window.SC);
