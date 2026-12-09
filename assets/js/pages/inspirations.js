/* Studio CarPlay — Inspirations : photos de véhicules, captures CarPlay authentiques et références de style importées.
   Aucune image fictive : la page n'affiche que ce que le studio a réellement importé. */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema, ui = SC.ui;
  const F = { tag: "", client: "", q: "" };

  const list = () => SC.store.state.assets.filter((a) => a.kind === "inspiration" && a.blob &&
    (!F.tag || a.tag === F.tag) && (!F.client || a.clientId === F.client) &&
    (!F.q || `${a.name} ${a.note || ""}`.toLowerCase().includes(F.q.toLowerCase())));

  async function importFiles(files, extra = {}) {
    let n = 0;
    for (const f of files) { try { await SC.store.addImage(f, { kind: "inspiration", tag: F.tag || "style", clientId: F.client || null, ...extra }); n++; } catch (err) { ui.toast(err.message, "warn", 3800); } }
    if (n) { SC.store.log("asset", `${U.plural(n, "inspiration importée", "inspirations importées")}`); ui.toast(`${U.plural(n, "image importée", "images importées")}`); SC.router.refresh(); }
  }

  SC.pages.inspirations = {
    title: "Inspirations", icon: "inspiration",
    render(params = {}) {
      if (params.client !== undefined) F.client = params.client;
      const st = SC.store, L = list(), total = st.state.assets.filter((a) => a.kind === "inspiration").length;
      const head = ui.head({ eyebrow: "Atelier", title: "Inspirations", sub: "Photos des véhicules clients, captures CarPlay réelles et références de style. Elles servent de support aux créations et aux mises en situation.", actions: `<button class="btn primary" data-act="insp.import">${U.icon("upload")}Importer</button>` });
      const tools = `<div class="toolbar" data-reveal>
        <div class="chips"><button class="chip ${!F.tag ? "on" : ""}" data-tag="">Toutes <span class="num faint">${total}</span></button>${S.ASSET_TAGS.map((t) => `<button class="chip ${F.tag === t.id ? "on" : ""}" data-tag="${t.id}">${t.label}</button>`).join("")}</div>
        <span class="grow"></span>
        <select class="select tb-select" data-fc aria-label="Filtrer par client"><option value="">Tous les clients</option>${ui.options(st.state.clients.map((c) => [c.id, c.name]), F.client)}</select>
        <input class="input search tb-search" data-fq placeholder="Rechercher…" aria-label="Rechercher une inspiration" value="${U.esc(F.q)}"></div>`;
      const drop = `<div class="dropzone" data-drop data-reveal>${U.icon("upload", "lg")}<b>Déposez des images ici</b><span>JPG, PNG ou WEBP · 25 Mo maximum par fichier${F.tag ? ` · classées « ${U.esc(S.tag(F.tag).label)} »` : ""}${F.client ? ` · pour ${U.esc(st.clientName(F.client))}` : ""}</span></div>`;
      if (!total) return head + drop + `<div class="mt-20">${ui.empty("inspiration", "Aucune inspiration pour l’instant", "Importez des photos réelles : intérieur du véhicule, écran CarPlay, références de style du client.")}</div>`;
      return head + tools + drop + `<div class="masonry mt-20">${L.map((a) => `<figure class="insp" data-act="asset.open" data-id="${a.id}" tabindex="0" data-reveal><img src="${st.url(a)}" alt="${U.esc(a.name)}" loading="lazy"><figcaption><span class="ellipsis small">${U.esc(a.name)}</span><span class="tiny faint">${U.esc(S.tag(a.tag).label)}${a.clientId ? " · " + U.esc(st.clientName(a.clientId)) : ""}</span></figcaption></figure>`).join("")}</div>` +
        (L.length ? "" : ui.empty("search", "Aucune image pour ces filtres"));
    },
    mount(root) {
      root.addEventListener("click", (e) => { const t = e.target.closest("[data-tag]"); if (t) { F.tag = t.dataset.tag; SC.router.refresh(); } });
      root.addEventListener("change", (e) => { if (e.target.matches("[data-fc]")) { F.client = e.target.value; SC.router.refresh(); } });
      root.addEventListener("input", U.debounce((e) => {
        if (!e.target.matches("[data-fq]")) return;
        F.q = e.target.value; const pos = e.target.selectionStart; SC.router.refresh();
        const el = document.querySelector("[data-fq]"); if (el) { el.focus(); el.setSelectionRange(pos, pos); }
      }, 220));
      const dz = root.querySelector("[data-drop]");
      if (dz) {
        dz.addEventListener("click", () => SC.actions["insp.import"]());
        dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("over"); });
        dz.addEventListener("dragleave", () => dz.classList.remove("over"));
        dz.addEventListener("drop", (e) => { e.preventDefault(); dz.classList.remove("over"); importFiles([...e.dataTransfer.files]); });
      }
    },
  };

  SC.actions["insp.import"] = async () => { const files = await U.pickFiles({ accept: "image/jpeg,image/png,image/webp", multiple: true }); if (files.length) importFiles(files); };

  /* Fiche d'une image (inspiration ou ressource) */
  SC.actions["asset.open"] = (el, e, id) => {
    const st = SC.store, a = st.get("assets", id);
    if (!a) return ui.toast("Image introuvable", "warn");
    const used = st.assetUsage(a.id);
    const authentic = a.tag === "vehicule" || a.tag === "capture";
    ui.modal({
      title: a.name, size: "xl", cls: "asset-sheet",
      body: `<div class="asset-view"><div class="asset-big"><img src="${st.url(a)}" alt=""></div>
        <form class="asset-form" onsubmit="return false">
          <label class="field"><span>Nom</span><input class="input" name="name" value="${U.esc(a.name)}" maxlength="80"></label>
          <label class="field"><span>Type</span><select class="select" name="tag">${ui.options(S.ASSET_TAGS.map((t) => [t.id, t.label]), a.tag)}</select></label>
          <label class="field"><span>Client</span><select class="select" name="clientId"><option value="">Aucun client</option>${ui.options(st.state.clients.map((c) => [c.id, c.name]), a.clientId)}</select></label>
          <label class="field"><span>Commande</span><select class="select" name="orderId"><option value="">Aucune commande</option>${ui.options(st.state.orders.map((o) => [o.id, `CMD-${o.number} · ${st.clientName(o.clientId)}`]), a.orderId)}</select></label>
          <label class="field"><span>Note</span><textarea class="textarea" name="note" rows="2" maxlength="300" placeholder="Ce qui plaît au client, couleurs, détails…">${U.esc(a.note || "")}</textarea></label>
          <dl class="kv small"><dt>Dimensions</dt><dd class="num">${a.w || "?"} × ${a.h || "?"} px</dd><dt>Poids</dt><dd>${U.bytes(a.size || (a.blob && a.blob.size) || 0)}</dd><dt>Ajoutée</dt><dd>${U.esc(U.fmt(a.createdAt, "long"))}</dd><dt>Utilisée par</dt><dd>${used.length ? used.map((p) => U.esc(p.name)).join(", ") : "—"}</dd></dl>
          <div class="stack mt-14">
            <button class="btn sm" data-use="situation" ${authentic ? "" : "disabled"} ${authentic ? "" : 'data-tip="Réservé aux photos de véhicule et captures authentiques"'}>${U.icon("preview")}Mise en situation</button>
            <button class="btn sm" data-use="wallpaper">${U.icon("wallpaper")}Créer un fond avec cette image</button>
            <button class="btn sm" data-use="widget">${U.icon("widget")}Arrière-plan d’un nouveau widget</button>
            <p class="tiny faint">La création utilise une copie de l’image : cette inspiration n’est ni modifiée ni déplacée.</p>
          </div></form></div>`,
      foot: `<button class="btn danger left" data-del>${U.icon("trash")}Supprimer</button><button class="btn ghost" data-dl>${U.icon("export")}Original</button><button class="btn ghost" data-close>Fermer</button><button class="btn primary" data-save>Enregistrer</button>`,
      onMount(m, close) {
        const persist = async () => { const f = ui.readForm(m.querySelector(".asset-form")); Object.assign(a, { name: f.name || a.name, tag: f.tag, clientId: f.clientId || null, orderId: f.orderId || null, note: f.note }); await st.save("assets", a, { touch: false }); };
        m.querySelector("[data-save]").addEventListener("click", async () => { await persist(); close(); ui.toast("Image enregistrée"); SC.router.refresh(); });
        m.querySelector("[data-dl]").addEventListener("click", () => U.download(a.blob, a.name));
        m.querySelector("[data-del]").addEventListener("click", async () => {
          const msg = used.length ? `Elle est utilisée par : ${used.map((p) => U.esc(p.name)).join(", ")}. Ces créations perdront cette image.` : "Cette image sera supprimée de cet appareil.";
          if (!(await ui.confirm({ title: "Supprimer cette image ?", message: msg, confirm: "Supprimer", danger: true }))) return;
          await st.remove("assets", a.id, { log: ["asset", `Image supprimée : ${a.name}`] });
          close(); ui.toast("Image supprimée"); SC.router.refresh();
        });
        m.querySelector(".asset-form").addEventListener("click", async (ev) => {
          const b = ev.target.closest("[data-use]");
          if (!b || b.disabled) return;
          await persist(); close();
          if (b.dataset.use === "situation") SC.router.go("previews", { tab: "situation", photo: a.id });
          /* Nouvelle création à partir d'une copie de l'image : l'inspiration d'origine reste intacte. */
          else await SC.projects.fromInspiration(a.id, b.dataset.use === "wallpaper" ? "wallpaper" : "widget");
        });
      },
    });
  };
})(window.SC);
