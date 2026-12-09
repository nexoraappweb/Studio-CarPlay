/* Studio CarPlay — Exports : fonctions d'export partagées (SC.exporter), exports par création, formats et historique.
   Chaque fichier produit est enregistré dans la table « exports » (future table Supabase). */
(function (SC) {
  "use strict";
  const U = SC.util, ui = SC.ui, R = SC.widgetRender, E = SC.wallpaper;

  /* ---------- Fonctions d'export ---------- */
  const X = (SC.exporter = {});
  X.KINDS = {
    pack: ["Pack widgets", "carplay"], png: ["Image PNG", "iphone"], jpg: ["Image JPG", "iphone"], pdf: ["PDF", "preview"],
    preview: ["Aperçu", "preview"], presentation: ["Présentation", "preview"], guide: ["Guide client", "guide"], delivery: ["Livraison ZIP", "guide"], backup: ["Sauvegarde", ""],
    theme: ["Kit de thème", "carplay"], sales: ["Page de vente", "preview"],
    webp: ["Image WebP", "iphone"], json: ["Configuration JSON", "preview"], recap: ["Récapitulatif", "guide"],
  };

  /* ---------- Vérification d'un fichier exporté ----------
     Contrôle réel du fichier produit : signature du format, décodage, dimensions, transparence, poids, nom. */
  const SIG = { PNG: [0x89, 0x50, 0x4e, 0x47], JPG: [0xff, 0xd8, 0xff], PDF: [0x25, 0x50, 0x44, 0x46], ZIP: [0x50, 0x4b, 0x03, 0x04] };
  const IMG = { PNG: "image/png", JPG: "image/jpeg", WEBP: "image/webp" };
  X.verify = async (blob, { filename = "", format = "", w = null, h = null } = {}) => {
    const checks = [], add = (ok, label, detail, level) => checks.push({ ok, label, detail: detail || "", level: level || (ok ? "ok" : "danger") });
    const fmt = String(format).toUpperCase();
    if (!(blob instanceof Blob) || !blob.size) { add(false, "Fichier", "Fichier vide ou absent"); return { ok: false, checks, at: U.nowISO() }; }
    const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
    const starts = (sig) => sig.every((b, i) => head[i] === b);
    const isWebp = head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 && head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50;
    let sigOk = true;
    if (SIG[fmt]) sigOk = starts(SIG[fmt]);
    else if (fmt === "WEBP") sigOk = isWebp;
    else if (fmt === "STUDIOCARPLAY") sigOk = head[0] === 0x50 || head[0] === 0x7b; /* ZIP ou JSON */
    add(sigOk, "Format", sigOk ? `Signature ${fmt || "fichier"} valide` : `Le contenu ne correspond pas au format ${fmt}${fmt === "WEBP" ? " (ce navigateur ne sait peut-être pas encoder le WebP)" : ""}`);
    if (IMG[fmt] && sigOk) {
      try {
        const bm = await createImageBitmap(blob);
        const dimOk = !w || !h || (bm.width === w && bm.height === h);
        add(dimOk, "Dimensions", `${bm.width} × ${bm.height} px${dimOk ? "" : ` (attendu ${w} × ${h})`}`);
        if (fmt !== "JPG") {
          const c = document.createElement("canvas"), k = Math.min(1, 256 / Math.max(bm.width, bm.height));
          c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k));
          const x = c.getContext("2d"); x.drawImage(bm, 0, 0, c.width, c.height);
          const px = x.getImageData(0, 0, c.width, c.height).data; let tr = 0;
          for (let i = 3; i < px.length; i += 4) if (px[i] < 250) tr++;
          add(true, "Transparence", tr ? `${Math.round((tr / (px.length / 4)) * 100)} % de pixels transparents` : "Aucune (image opaque)", "info");
        } else add(true, "Transparence", "Sans objet (le JPEG n’a pas de couche alpha)", "info");
        bm.close && bm.close();
      } catch (e) { add(false, "Décodage", "Image illisible : fichier corrompu"); }
    }
    if (fmt === "JSON") { try { JSON.parse(await blob.text()); add(true, "Contenu", "JSON valide"); } catch (e) { add(false, "Contenu", "JSON invalide"); } }
    if (fmt === "ZIP" || (fmt === "STUDIOCARPLAY" && head[0] === 0x50)) {
      const tail = new Uint8Array(await blob.slice(Math.max(0, blob.size - 65557)).arrayBuffer());
      let eocd = false; for (let i = tail.length - 22; i >= 0; i--) if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 0x05 && tail[i + 3] === 0x06) { eocd = true; break; }
      add(eocd, "Intégrité", eocd ? "Archive complète (répertoire central présent)" : "Archive tronquée");
    }
    const big = IMG[fmt] ? 12e6 : 60e6;
    add(blob.size < big, "Poids", U.bytes(blob.size) + (blob.size < big ? "" : " : fichier lourd, envoi difficile par message"), blob.size < big ? "ok" : "warn");
    const ext = (filename.split(".").pop() || "").toLowerCase();
    const extOk = !fmt || { PNG: "png", JPG: "jpg", WEBP: "webp", PDF: "pdf", ZIP: "zip", JSON: "json", HTML: "html", STUDIOCARPLAY: "studiocarplay" }[fmt] === ext || fmt === "";
    const nameOk = /^[a-z0-9][a-z0-9._-]*$/i.test(filename);
    add(extOk && nameOk, "Nom du fichier", extOk ? (nameOk ? filename : `${filename} : espaces ou caractères spéciaux`) : `Extension .${ext} incohérente avec ${fmt}`, extOk && nameOk ? "ok" : "warn");
    return { ok: checks.every((c) => c.ok || c.level !== "danger"), checks, at: U.nowISO() };
  };
  /* Enregistre un export : métadonnées, résultat de la vérification et, si sa taille le permet, le fichier lui-même
     (retéléchargeable depuis l'historique et l'espace de livraison). */
  X.record = async (row) => {
    const { blob, ...meta } = row;
    let check = null;
    if (blob instanceof Blob) { try { check = await X.verify(blob, meta); } catch (e) { check = { ok: false, checks: [{ ok: false, label: "Vérification", detail: e.message, level: "warn" }], at: U.nowISO() }; } }
    const keep = blob instanceof Blob && blob.size <= SC.store.KEEP_EXPORT_MAX && meta.kind !== "backup";
    const saved = await SC.store.save("exports", { kind: "png", projectId: null, clientId: null, orderId: null, filename: "", format: "", size: blob ? blob.size : 0, ...meta, mime: blob ? blob.type : "", blob: keep ? blob : null, kept: keep, check }, { log: ["export", `Export ${meta.format || ""} : ${meta.filename}`] });
    if (check && !check.ok) ui.toast(`Export « ${meta.filename} » : vérification en échec (${check.checks.filter((c) => !c.ok).map((c) => c.label).join(", ")})`, "danger", 6000);
    return saved;
  };
  X.redownload = (id) => {
    const x = SC.store.get("exports", id);
    if (!x || !(x.blob instanceof Blob)) return ui.toast("Ce fichier n’a pas été conservé : exportez-le de nouveau", "warn");
    U.download(x.blob, x.filename);
  };

  X.widgetPack = async (projects, { order = null, client = null } = {}) => {
    const st = SC.store;
    client = client || (projects.length === 1 ? st.get("clients", projects[0].clientId) : null);
    const r = await SC.pack.build(projects, { order, client });
    const name = (projects.length === 1 ? U.slug(projects[0].name) : `widgets-${client ? U.slug(client.name) : "studio"}`) + SC.pack.EXT;
    U.download(r.blob, name);
    await X.record({ blob: r.blob, kind: "pack", projectId: projects.length === 1 ? projects[0].id : null, projectIds: projects.map((p) => p.id), clientId: client ? client.id : null, orderId: order ? order.id : projects[0].orderId || null, filename: name, format: "STUDIOCARPLAY", size: r.blob.size });
    if (r.missing.length) ui.toast(`Image manquante pour : ${r.missing.join(", ")}`, "warn", 4500);
    else ui.toast(`Pack exporté · ${U.plural(projects.length, "widget", "widgets")} · à ouvrir avec l’app iOS`);
    return r;
  };
  X.widgetPng = async (p, context = "home", appearance = "dark") => {
    const blob = await R.png(p.data.spec, { context, appearance, scale: 3, watermark: context !== "home" });
    const suffix = { home: "iphone", carplay: "carplay-apercu", tinted: "teinte-apercu" }[context];
    const name = `${U.slug(p.name)}-${suffix}.png`;
    U.download(blob, name);
    await X.record({ blob, kind: context === "home" ? "png" : "preview", projectId: p.id, clientId: p.clientId, orderId: p.orderId, filename: name, format: "PNG", size: blob.size, w: Math.round(R.SIZE * 3), h: Math.round(R.SIZE * 3) });
    ui.toast(context === "home" ? "PNG exporté" : "Aperçu PNG exporté (filigrane de présentation)");
  };
  X.renderWallpaper = async (p, ext = "png") => {
    const d = p.data, s = d.sc || 1;
    if (d.w * s * d.h * s > 16e6) throw new Error("Dimensions d’export trop grandes (16 Mpx maximum)");
    const c = await E.renderTo(d, s, SC.store.universe(p.universeId));
    if (ext === "pdf") return { blob: await SC.pdf.fromCanvas(c, d.w, d.h), w: c.width, h: c.height };
    if (ext === "jpg") { const f = document.createElement("canvas"); f.width = c.width; f.height = c.height; const x = f.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, f.width, f.height); x.drawImage(c, 0, 0); return { blob: await U.canvasToBlob(f, "image/jpeg", 0.95), w: c.width, h: c.height }; }
    if (ext === "webp") return { blob: await U.canvasToBlob(c, "image/webp", 0.92), w: c.width, h: c.height };
    return { blob: await U.canvasToBlob(c, "image/png"), w: c.width, h: c.height };
  };
  /* Fichier de configuration : la spécification complète de la création, lisible et réimportable. */
  X.json = async (p) => {
    const payload = p.kind === "widget"
      ? { format: SC.schema.WIDGET_SCHEMA, name: p.name, exportedAt: U.nowISO(), spec: p.data.spec, note: "Spécification du widget (rendu SwiftUI par l’app iOS). Ce fichier seul ne s’installe pas : utilisez le pack .studiocarplay." }
      : { format: `studiocarplay.${p.kind}/1`, name: p.name, exportedAt: U.nowISO(), data: p.data };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const name = `${U.slug(p.name)}-config.json`;
    U.download(blob, name);
    await X.record({ blob, kind: "json", projectId: p.id, clientId: p.clientId, orderId: p.orderId, filename: name, format: "JSON" });
    ui.toast("Configuration JSON exportée");
  };
  X.widgetWebp = async (p) => {
    const png = await R.png(p.data.spec, { context: "home", appearance: "dark", scale: 3 });
    const bm = await createImageBitmap(png), c = document.createElement("canvas");
    c.width = bm.width; c.height = bm.height; c.getContext("2d").drawImage(bm, 0, 0);
    const blob = await U.canvasToBlob(c, "image/webp", 0.92);
    const name = `${U.slug(p.name)}-iphone.webp`;
    U.download(blob, name);
    await X.record({ blob, kind: "webp", projectId: p.id, clientId: p.clientId, orderId: p.orderId, filename: name, format: "WEBP", w: c.width, h: c.height });
    ui.toast("Image WebP exportée (visuel, non installable comme widget)");
  };
  X.wallpaper = async (p, ext = "png") => {
    try {
      const r = await X.renderWallpaper(p, ext);
      const name = `${U.slug(p.name)}-${r.w}x${r.h}.${ext}`;
      U.download(r.blob, name);
      await X.record({ blob: r.blob, kind: ext, projectId: p.id, clientId: p.clientId, orderId: p.orderId, filename: name, format: ext.toUpperCase(), size: r.blob.size, w: ext === "pdf" ? null : r.w, h: ext === "pdf" ? null : r.h });
      ui.toast(`Export ${ext.toUpperCase()} prêt · ${r.w}×${r.h} px`);
    } catch (e) { ui.toast(e.message || "Échec de l’export", "danger", 4000); }
  };

  /* ---------- Page ---------- */
  const F = { kind: "all", order: "" };
  /* Ligne d'historique : fichier conservé (retéléchargeable), vérification, commande associée. */
  X.histItem = (x, { compact = false } = {}) => {
    const st = SC.store, chk = x.check;
    const verdict = !chk ? `<span class="badge plain" data-tip="Export antérieur à la 3.3 : non vérifié">Non vérifié</span>`
      : chk.ok ? `<span class="badge ok" data-tip="${U.esc(chk.checks.map((c) => `${c.label} : ${c.detail}`).join(" · "))}">Vérifié</span>`
      : `<span class="badge danger" data-tip="${U.esc(chk.checks.filter((c) => !c.ok).map((c) => `${c.label} : ${c.detail}`).join(" · "))}">À revoir</span>`;
    return `<div class="list-item exp-hist" data-export="${x.id}"><span class="ic-box">${U.icon(x.kind === "pack" ? "archive" : x.kind === "delivery" ? "delivery" : ["guide", "recap", "json"].includes(x.kind) ? "info" : "image", "sm")}</span>
      <div class="grow"><div class="small ellipsis" title="${U.esc(x.filename)}">${U.esc(x.filename)}</div>
        <div class="tiny faint">${U.esc((X.KINDS[x.kind] || [x.kind])[0])} · ${U.bytes(x.size || 0)}${x.w && x.h ? ` · ${x.w}×${x.h}` : ""} · ${U.esc(U.relTime(x.createdAt))}${!compact && x.orderId && st.get("orders", x.orderId) ? ` · ${U.esc(st.orderLabel(x.orderId))}` : ""}</div></div>
      <div class="row exp-hist-actions">${verdict}
        <button class="icon-btn sm" data-act="exports.detail" data-id="${x.id}" aria-label="Détail de la vérification de ${U.esc(x.filename)}">${U.icon("info", "sm")}</button>
        ${x.blob instanceof Blob ? `<button class="icon-btn sm" data-act="exports.redownload" data-id="${x.id}" aria-label="Retélécharger ${U.esc(x.filename)}">${U.icon("download", "sm")}</button>` : ""}</div></div>`;
  };
  const formatRows = [
    ["Pack .studiocarplay", "Widgets CarPlay", "carplay", "À ouvrir sur l’iPhone avec l’app Studio CarPlay, puis à ajouter dans Réglages › Général › CarPlay › Widgets."],
    ["PNG widget · iPhone", "Visuel du widget", "preview", "Image du rendu, pour validation ou réseaux sociaux. Un PNG ne s’installe pas comme widget."],
    ["PNG fond iPhone", "Fond d’écran", "iphone", "Photos › Partager › Utiliser en fond d’écran."],
    ["JPG / PDF", "Validation, impression", "preview", "Échange avec le client, bon à tirer."],
    ["Guide HTML", "Accompagnement", "guide", "Instructions pas à pas générées pour la commande, imprimables."],
    ["ZIP de livraison", "Livraison complète", "guide", "Guide, pack de widgets, fonds iPhone, dossier clé USB et aperçus, regroupés par commande."],
    ["PNG + JPG autoradio", "Fond d’autoradio (clé USB)", "oem", "Dossier cle-usb de la livraison, à copier à la racine d’une clé FAT32. S’affiche dans le menu de l’autoradio, jamais dans CarPlay."],
    ["Clé USB pour CarPlay", "—", "impossible", "CarPlay est affiché par l’iPhone : une clé USB ne peut rien y changer."],
    ["Image de fond CarPlay", "—", "impossible", "CarPlay n’accepte aucun fond personnalisé : le client choisit parmi ceux d’Apple."],
  ];

  SC.pages.exports = {
    title: "Exports", icon: "export",
    render() {
      const st = SC.store, P = st.state.projects.filter((p) => F.kind === "all" || p.kind === F.kind);
      const hist = st.state.exports.filter((x) => !F.order || x.orderId === F.order).slice(0, 80);
      return ui.head({ eyebrow: "Production", title: "Exports", sub: "Les fichiers réellement utilisables, et ce que chacun permet. Chaque export est conservé dans l’historique." }) +
        `<div class="split exp-split">
          <section>
            <div class="toolbar" data-reveal><div class="chips">${[["all", "Toutes"], ["theme", "Thèmes"], ["widget", "Widgets"], ["wallpaper", "Fonds"]].map(([k, l]) => `<button class="chip ${F.kind === k ? "on" : ""}" data-fk="${k}">${l}</button>`).join("")}</div></div>
            <div class="card flush" data-reveal>${P.filter((p) => p.kind !== "layout").map((p) => {
              const K = SC.schema.PROJECT_KINDS[p.kind];
              const n = st.state.exports.filter((x) => x.projectId === p.id).length;
              return `<div class="exp-row"><div class="exp-thumb k-${p.kind}">${ui.projectThumb(p)}</div>
                <div class="grow"><div class="row wrap exp-name"><b class="clamp-2" title="${U.esc(p.name)}">${U.esc(p.name)}</b>${ui.installBadge(K.install)}</div><div class="tiny faint">${U.esc(st.clientName(p.clientId))} · ${n ? U.plural(n, "export", "exports") : "jamais exporté"}${p.kind === "wallpaper" ? ` · ${p.data.w}×${p.data.h}` : p.kind === "theme" ? ` · ${U.plural(SC.themeEngine.widgets(p).length, "widget", "widgets")}` : ""}</div></div>
                <div class="row wrap exp-btns">${p.kind === "theme"
                  ? `<button class="btn sm primary" data-x="tkit" data-id="${p.id}">${U.icon("delivery")}Kit</button><button class="btn sm" data-x="tpack" data-id="${p.id}">Pack</button><button class="btn sm ghost" data-x="tpage" data-id="${p.id}">Page de vente</button>`
                  : p.kind === "widget"
                  ? `<button class="btn sm primary" data-x="pack" data-id="${p.id}">${U.icon("archive")}Pack</button><button class="btn sm" data-x="wpng" data-id="${p.id}">PNG</button><button class="btn sm ghost" data-x="wwebp" data-id="${p.id}">WebP</button><button class="btn sm ghost" data-x="json" data-id="${p.id}">JSON</button><button class="btn sm ghost" data-x="wcp" data-id="${p.id}">Aperçu CarPlay</button>`
                  : `<button class="btn sm primary" data-x="png" data-id="${p.id}">PNG</button><button class="btn sm" data-x="jpg" data-id="${p.id}">JPG</button><button class="btn sm ghost" data-x="pdf" data-id="${p.id}">PDF</button><button class="btn sm ghost" data-x="webp" data-id="${p.id}">WebP</button><button class="btn sm ghost" data-x="json" data-id="${p.id}">JSON</button>`}</div></div>`;
            }).join("") || ui.empty("export", "Aucune création à exporter")}</div>
          </section>
          <aside class="stack">
            <div class="card" data-reveal><h3>Formats et usages</h3><div class="fmt-table mt-14">${formatRows.map(([f, u, k, d]) => `<div class="fmt-row"><div class="row between"><b class="small">${f}</b>${ui.installBadge(k)}</div><p class="tiny faint mt-4">${d}</p></div>`).join("")}</div></div>
            <div class="card" data-reveal><div class="row between"><h3>Historique</h3>${hist.length ? `<button class="btn sm ghost" data-act="exports.clear">Effacer</button>` : ""}</div>
              <select class="select tb-select mt-14" data-fo aria-label="Filtrer l’historique par commande"><option value="">Toutes les commandes</option>${ui.options(st.state.orders.slice().sort((a, b) => b.number - a.number).map((o) => [o.id, `CMD-${o.number} · ${st.clientName(o.clientId)}`]), F.order)}</select>
              <div class="list mt-8">${hist.map((x) => X.histItem(x)).join("") || `<p class="small faint">Aucun export ${F.order ? "pour cette commande" : "pour l’instant"}.</p>`}</div></div>
          </aside></div>`;
    },
    mount(root) {
      root.addEventListener("change", (e) => { if (e.target.matches("[data-fo]")) { F.order = e.target.value; SC.router.refresh(); } });
      root.addEventListener("click", async (e) => {
        const f = e.target.closest("[data-fk]");
        if (f) { F.kind = f.dataset.fk; return SC.router.refresh(); }
        const b = e.target.closest("[data-x]");
        if (!b) return;
        const p = SC.store.get("projects", b.dataset.id);
        b.disabled = true;
        try {
          if (b.dataset.x === "tkit") await SC.themes.exp.kit(p);
          else if (b.dataset.x === "tpack") await SC.themes.exp.pack(p);
          else if (b.dataset.x === "tpage") await SC.themes.exp.page(p);
          else if (b.dataset.x === "pack") await X.widgetPack([p]);
          else if (b.dataset.x === "wpng") await X.widgetPng(p, "home");
          else if (b.dataset.x === "wcp") await X.widgetPng(p, "carplay");
          else if (b.dataset.x === "wwebp") await X.widgetWebp(p);
          else if (b.dataset.x === "json") await X.json(p);
          else await X.wallpaper(p, b.dataset.x);
        } catch (err) { ui.toast(err.message || "Échec de l’export", "danger"); }
        b.disabled = false;
        SC.router.refresh();
      });
    },
  };

  SC.actions["exports.redownload"] = (el, e, id) => { e && e.stopPropagation(); X.redownload(id); };
  SC.actions["exports.detail"] = (el, e, id) => {
    e && e.stopPropagation();
    const st = SC.store, x = st.get("exports", id); if (!x) return;
    const chk = x.check;
    ui.modal({
      title: x.filename, size: "sm",
      body: `<dl class="kv small"><dt>Type</dt><dd>${U.esc((X.KINDS[x.kind] || [x.kind])[0])}</dd><dt>Format</dt><dd>${U.esc(x.format || "—")}</dd><dt>Poids</dt><dd>${U.bytes(x.size || 0)}</dd>${x.w ? `<dt>Dimensions</dt><dd class="num">${x.w} × ${x.h} px</dd>` : ""}
          <dt>Créé</dt><dd>${U.esc(U.fmt(x.createdAt, "dt"))}</dd><dt>Fichier conservé</dt><dd>${x.blob instanceof Blob ? "Oui, retéléchargeable" : x.kind === "backup" ? "Non (les sauvegardes ne sont pas conservées)" : "Non"}</dd></dl>
        <h4 class="mt-14">Vérification</h4>
        ${chk ? `<div class="stack mt-8" style="gap:6px">${chk.checks.map((c) => `<div class="note ${c.ok ? (c.level === "warn" ? "warn" : c.level === "info" ? "info" : "ok") : "warn"}">${U.icon(c.ok ? (c.level === "warn" ? "alert" : "check") : "alert")}<div class="small"><b>${U.esc(c.label)}</b> · ${U.esc(c.detail)}</div></div>`).join("")}</div>` : `<p class="small faint mt-8">Export réalisé avant la version 3.3 : aucune vérification enregistrée.</p>`}
        <label class="field mt-14"><span>Commande associée</span><select class="select" data-xo><option value="">Aucune</option>${ui.options(st.state.orders.slice().sort((a, b) => b.number - a.number).map((o) => [o.id, `CMD-${o.number} · ${st.clientName(o.clientId)}`]), x.orderId || "")}</select></label>`,
      foot: `${x.blob instanceof Blob ? `<button class="btn left" data-dl>${U.icon("download")}Retélécharger</button>` : ""}<button class="btn ghost" data-close>Fermer</button><button class="btn primary" data-ok>Enregistrer</button>`,
      onMount(el, close) {
        const dl = el.querySelector("[data-dl]"); dl && dl.addEventListener("click", () => X.redownload(id));
        el.querySelector("[data-ok]").addEventListener("click", async () => {
          const v = el.querySelector("[data-xo]").value || null;
          if (v !== (x.orderId || null)) { x.orderId = v; if (v) x.clientId = st.get("orders", v).clientId; await st.save("exports", x, { touch: false, log: ["export", v ? `${x.filename} associé à ${st.orderLabel(v)}` : `${x.filename} détaché de sa commande`] }); }
          close(); SC.router.refresh();
        });
      },
    });
  };

  SC.actions["exports.clear"] = async () => {
    if (!(await ui.confirm({ title: "Effacer l’historique des exports ?", message: "Les fichiers déjà téléchargés et l’historique des livraisons sont conservés.", confirm: "Effacer", danger: true }))) return;
    for (const x of SC.store.state.exports.filter((r) => r.kind !== "delivery")) await SC.store.remove("exports", x.id);
    SC.store.log("export", "Historique des exports effacé");
    SC.router.refresh();
  };
})(window.SC);
