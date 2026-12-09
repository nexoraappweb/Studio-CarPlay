/* Studio CarPlay — Livraisons : préparation par commande, vérifications, guide client généré et archive ZIP réelle.
   Contenu de l'archive : guide HTML, pack .studiocarplay (widgets CarPlay), fonds iPhone, aperçus filigranés. */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema, ui = SC.ui, R = SC.widgetRender;
  const SEL = {}; // orderId → { projectId: bool, previews: bool }
  let current = null;

  const CHECKS = [
    ["files", "Fichiers vérifiés", "Les créations incluses sont les versions validées."],
    ["previews", "Aperçus validés par le client", "Validation écrite reçue (aperçus, montage, présentation)."],
    ["guide", "Guide relu", "Le guide correspond bien à ce qui est livré."],
    ["ios", "iOS 26 ou plus récent confirmé", "Nécessaire pour afficher les widgets dans CarPlay."],
    ["limits", "Limites d’Apple expliquées", "Pas de fond CarPlay personnalisé, widgets sans arrière-plan, non interactifs."],
  ];
  const USB_CHECK = ["usb", "Autoradio vérifié (clé USB)", "Modèle, résolution et menu d’import confirmés avec le client. Hors CarPlay."];
  const checksFor = (pl) => (pl.Fu.length ? [...CHECKS, USB_CHECK] : CHECKS);

  /* Dossier de livraison d'un fond selon l'usage réel de son format. */
  const wpFolder = (p) => {
    const f = SC.wallpaper.formatOf(p.data);
    if (!f) return "visuels";
    return f.install === "oem" ? "cle-usb" : f.install === "preview" ? "apercus" : "fonds-iphone";
  };
  const wpName = (p) => `${U.slug(p.name)}-${p.data.w * (p.data.sc || 1)}x${p.data.h * (p.data.sc || 1)}`;

  const linked = (o) => SC.store.projectsOf("orderId", o.id);
  const selection = (o) => {
    const s = (SEL[o.id] = SEL[o.id] || { previews: true, projects: {} });
    linked(o).forEach((p) => { if (!(p.id in s.projects)) s.projects[p.id] = true; });
    return s;
  };
  const chosen = (o) => { const s = selection(o); return linked(o).filter((p) => s.projects[p.id]); };

  const plan = (o) => {
    const st = SC.store, c = st.get("clients", o.clientId), P = chosen(o), s = selection(o);
    const base = `livraison-cmd-${o.number}-${U.slug(c ? c.name : "client")}`;
    /* Un thème rattaché à la commande apporte ses widgets, dans l'ordre des emplacements */
    const themeW = P.filter((p) => p.kind === "theme").flatMap((t) => SC.themeEngine.widgets(t));
    const W = [...new Map([...themeW, ...P.filter((p) => p.kind === "widget")].map((p) => [p.id, p])).values()];
    const F = P.filter((p) => p.kind === "wallpaper"), L = P.filter((p) => p.kind === "layout");
    const Fu = F.filter((p) => wpFolder(p) === "cle-usb"), Fi = F.filter((p) => wpFolder(p) !== "cle-usb");
    const packName = `widgets-cmd-${o.number}${SC.pack.EXT}`;
    const files = [`${base}/LISEZ-MOI · guide-installation.html`];
    if (W.length) files.push(`${base}/widgets/${packName}`);
    Fi.forEach((p) => files.push(`${base}/${wpFolder(p)}/${wpName(p)}.png`));
    if (Fu.length) { files.push(`${base}/cle-usb/LISEZ-MOI-USB.txt`); Fu.forEach((p) => files.push(`${base}/cle-usb/${wpName(p)}.png`, `${base}/cle-usb/${wpName(p)}.jpg`)); }
    if (s.previews) W.forEach((p) => files.push(`${base}/apercus/${U.slug(p.name)}-carplay.png`, `${base}/apercus/${U.slug(p.name)}-iphone.png`));
    return { c, base, W, F, Fi, Fu, L, packName, files };
  };

  /* ---------- Génération ---------- */
  async function buildGuide(o, pl, withRenders = true) {
    const renders = {};
    if (withRenders) for (const w of pl.W) renders[w.id] = await U.blobToDataURL(await R.png(w.data.spec, { context: "carplay", scale: 2 }));
    return SC.guide.html({ order: o, client: pl.c, widgets: pl.W, wallpapers: pl.Fi, usb: pl.Fu, layouts: pl.L, renders, files: pl.files.map((f) => f.split("/").slice(1).join("/")), packName: pl.packName });
  }
  /* Mode d'emploi texte de la clé USB (lisible sur tout ordinateur, fins de ligne Windows). */
  function usbReadme(o, pl) {
    const st = SC.store.settings(), c = pl.c || {}, p = c.carplay || {};
    const res = p.res ? p.res.replace("x", " × ") : "à confirmer";
    return [
      "FOND D’ÉCRAN DE L’AUTORADIO — HORS CARPLAY",
      `Commande CMD-${o.number}${c.name ? " · " + c.name : ""}`,
      "",
      "Ce dossier ne modifie pas CarPlay. CarPlay est affiché par l’iPhone : son fond d’écran ne peut pas être personnalisé.",
      "Ces images sont destinées au menu de votre autoradio ou de votre système multimédia, lorsqu’il accepte une image.",
      "",
      "1. Prenez une clé USB formatée en FAT32 (exFAT si votre autoradio l’accepte).",
      "2. Copiez les fichiers de ce dossier à la racine de la clé (pas dans un sous-dossier).",
      "3. Véhicule à l’arrêt, branchez la clé sur un port USB du véhicule.",
      "4. Dans les réglages de l’autoradio, ouvrez le menu du fond d’écran (souvent Réglages › Affichage › Fond d’écran) et choisissez l’import depuis USB. Le nom exact du menu dépend du modèle.",
      "5. Sélectionnez l’image. Si le PNG n’est pas reconnu, choisissez la version JPG.",
      "",
      `Résolution prévue pour votre écran : ${res}.`,
      "Fichiers : " + pl.Fu.map((x) => `${wpName(x)}.png / .jpg`).join(", "),
      "",
      "Compatibilité : elle dépend du modèle et de la version logicielle de l’autoradio. Certains systèmes d’origine n’acceptent aucune image personnelle.",
      st.supportEmail ? `Assistance : ${st.supportEmail}` : "",
    ].join("\r\n");
  }

  async function buildZip(o, progress) {
    const pl = plan(o), s = selection(o), files = [];
    if (!pl.W.length && !pl.F.length && !pl.L.length) throw new Error("Sélectionnez au moins une création à livrer");
    progress("Guide d’installation…");
    files.push({ name: pl.files[0], data: await buildGuide(o, pl) });
    if (pl.W.length) {
      progress("Pack de widgets…");
      const T1 = chosen(o).filter((p) => p.kind === "theme");
      const r = await SC.pack.build(pl.W, { order: o, client: pl.c, theme: T1.length === 1 ? T1[0] : null });
      if (r.missing.length) ui.toast(`Image manquante pour : ${r.missing.join(", ")}`, "warn", 4500);
      files.push({ name: `${pl.base}/widgets/${pl.packName}`, data: r.blob });
    }
    for (const p of pl.Fi) {
      progress(`Fond « ${p.name} »…`);
      const r = await SC.exporter.renderWallpaper(p, "png");
      files.push({ name: `${pl.base}/${wpFolder(p)}/${wpName(p)}.png`, data: r.blob });
    }
    if (pl.Fu.length) {
      files.push({ name: `${pl.base}/cle-usb/LISEZ-MOI-USB.txt`, data: new Blob([usbReadme(o, pl)], { type: "text/plain;charset=utf-8" }) });
      for (const p of pl.Fu) {
        progress(`Fond d’autoradio « ${p.name} »…`);
        for (const ext of ["png", "jpg"]) {
          const r = await SC.exporter.renderWallpaper(p, ext);
          files.push({ name: `${pl.base}/cle-usb/${wpName(p)}.${ext}`, data: r.blob });
        }
      }
    }
    if (s.previews) for (const p of pl.W) {
      progress(`Aperçus « ${p.name} »…`);
      files.push({ name: `${pl.base}/apercus/${U.slug(p.name)}-carplay.png`, data: await R.png(p.data.spec, { context: "carplay", scale: 3, watermark: true }) });
      files.push({ name: `${pl.base}/apercus/${U.slug(p.name)}-iphone.png`, data: await R.png(p.data.spec, { context: "home", scale: 3, watermark: true }) });
    }
    progress("Compression…");
    return { blob: await SC.zip.create(files), name: `${pl.base}.zip`, count: files.length, pl };
  }

  /* ---------- Rendu ---------- */
  const groups = () => {
    const o = SC.store.state.orders.slice().sort((a, b) => b.number - a.number);
    return [["Prêtes à livrer", o.filter((x) => x.status === "terminee")], ["En cours", o.filter((x) => !["terminee", "livree"].includes(x.status))], ["Livrées", o.filter((x) => x.status === "livree")]];
  };
  const detail = (o) => {
    const st = SC.store, pl = plan(o), s = selection(o), ck = o.checklist || {}, P = linked(o);
    const CK = checksFor(pl), done = CK.filter(([k]) => ck[k]).length;
    const compat = pl.c ? SC.clientCompat(pl.c) : [];
    const hist = st.state.exports.filter((x) => x.kind === "delivery" && x.orderId === o.id);
    const tree = (() => {
      const rows = [], seen = new Set();
      pl.files.forEach((f) => { const parts = f.split("/"); parts.forEach((part, i) => { const key = parts.slice(0, i + 1).join("/"); if (seen.has(key)) return; seen.add(key); rows.push(`<div class="tree-row" style="--l:${i}">${U.icon(i < parts.length - 1 ? "folder" : part.endsWith(".zip") || part.endsWith(SC.pack.EXT) ? "archive" : part.endsWith(".html") ? "info" : "image", "sm")}<span class="ellipsis" title="${U.esc(part)}">${U.esc(part)}</span></div>`); }); });
      return rows.join("");
    })();
    return `<div class="card dl-head" data-reveal><div class="row between wrap"><div><div class="eyebrow">CMD-${o.number} · ${U.esc(S.service(o.service).label)}</div><h2 class="dl-title">${U.esc(pl.c ? pl.c.name : "Sans client")}</h2>
        <div class="small muted">${U.esc(pl.c && pl.c.vehicle ? [pl.c.vehicle.model, pl.c.vehicle.year].filter(Boolean).join(" · ") : "")}</div></div>
        <div class="row wrap">${ui.statusBadge(o.status)}${SC.dueBadge(o.dueDate)}<button class="btn sm ghost" data-act="order.open" data-id="${o.id}">${U.icon("orders")}Commande</button></div></div>
        ${compat.length ? `<div class="compat mt-14">${compat.map(([t, l, d]) => `<div class="compat-item t-${t}"><span class="status-dot t-${t}"></span><div><div class="small">${U.esc(l)}</div><div class="tiny faint">${U.esc(d)}</div></div></div>`).join("")}</div>` : ""}</div>
      <div class="grid g-2 mt-14">
        <div class="card" data-reveal><h3>Contenu</h3>
          ${P.length ? `<div class="list mt-14">${P.map((p) => { const K = S.PROJECT_KINDS[p.kind]; return `<label class="list-item clickable dl-pick"><input type="checkbox" data-pick="${p.id}" ${s.projects[p.id] ? "checked" : ""}><span class="dl-thumb k-${p.kind}">${ui.projectThumb(p)}</span><span class="grow"><span class="small title clamp-2" title="${U.esc(p.name)}">${U.esc(p.name)}</span><span class="row wrap dl-meta"><span class="meta">${U.esc(K.label)}</span>${ui.installBadge(K.install)}</span></span></label>`; }).join("")}</div>
            <label class="switch mt-14"><span>Inclure les aperçus PNG filigranés</span><input type="checkbox" data-previews ${s.previews ? "checked" : ""}></label>`
          : ui.empty("sparkle", "Aucune création liée", "Créez ou associez des créations depuis la commande.", `<button class="btn sm" data-act="order.open" data-id="${o.id}">Ouvrir la commande</button>`)}
        </div>
        <div class="card" data-reveal><div class="row between"><h3>Vérifications</h3><span class="tiny faint num">${done}/${CK.length}</span></div>
          <div class="progress ${done === CK.length ? "ok" : ""} mt-8"><i style="width:${(done / CK.length) * 100}%"></i></div>
          <div class="checks mt-14">${CK.map(([k, l, d]) => `<label class="check"><input type="checkbox" data-ck="${k}" ${ck[k] ? "checked" : ""}><span><b class="small">${l}</b><br><span class="tiny faint">${d}</span></span></label>`).join("")}</div></div>
      </div>
      <div class="grid g-2 mt-14">
        <div class="card" data-reveal><h3>Archive</h3><div class="tree mt-14">${chosen(o).length ? tree : `<p class="small faint">Rien à livrer pour l’instant.</p>`}</div></div>
        <div class="card" data-reveal><h3>Livrer</h3>
          <p class="small muted mt-8">L’archive contient le guide d’installation et les fichiers ci-contre. Envoyez-la au client par le moyen de votre choix (AirDrop, e-mail, lien de partage).</p>
          <div class="stack mt-14">
            <button class="btn" data-act="dl.guide" data-id="${o.id}" ${chosen(o).length ? "" : "disabled"}>${U.icon("eye")}Aperçu du guide client</button>
            <button class="btn primary" data-act="dl.zip" data-id="${o.id}" ${chosen(o).length ? "" : "disabled"}>${U.icon("archive")}Générer l’archive ZIP</button>
            ${o.status !== "livree" ? `<button class="btn ghost" data-act="dl.done" data-id="${o.id}">${U.icon("check")}Marquer comme livrée</button>` : `<div class="note ok">${U.icon("check")}<div>Livrée le ${U.esc(U.fmt(o.deliveredAt, "long"))}</div></div>`}
          </div>
          <div class="dl-progress tiny faint mt-8" data-progress></div>
          ${hist.length ? `<h4 class="mt-20">Historique</h4><div class="list mt-8">${hist.map((x) => `<div class="list-item"><span class="ic-box">${U.icon("archive", "sm")}</span><div class="grow"><div class="small ellipsis" title="${U.esc(x.filename)}">${U.esc(x.filename)}</div><div class="tiny faint">${U.bytes(x.size)} · ${U.plural(x.count || 0, "fichier", "fichiers")} · ${U.esc(U.fmt(x.createdAt, "dt"))}</div></div></div>`).join("")}</div>` : ""}
        </div>
      </div>`;
  };

  SC.pages.deliveries = {
    title: "Livraisons", icon: "delivery",
    render(params) {
      const st = SC.store, G = groups();
      const all = G.flatMap((g) => g[1]);
      current = st.get("orders", params.id) || (current && st.get("orders", current.id)) || G[0][1][0] || all[0] || null;
      const head = ui.head({ eyebrow: "Production", title: "Livraisons", sub: "Préparez chaque livraison : contenu, vérifications, guide client et archive." });
      /* Les trois canaux réels de livraison, et ce que le client fait de chacun */
      const channels = `<div class="channels" data-reveal>
        <div class="channel"><div class="row between">${ui.installBadge("carplay")}<span class="tiny faint">dossier widgets</span></div><b>Widgets CarPlay</b>
          <ol class="tiny"><li>Le client installe l’app du studio (TestFlight ou App Store).</li><li>Il ouvre le fichier <span class="mono">.studiocarplay</span> (AirDrop, Mail, Fichiers).</li><li>Il attribue les designs aux emplacements dans l’app.</li><li>Réglages › Général › CarPlay › véhicule › Widgets : il ajoute « Studio · Emplacement 1… ».</li></ol></div>
        <div class="channel"><div class="row between">${ui.installBadge("iphone")}<span class="tiny faint">dossier fonds-iphone</span></div><b>Fonds iPhone</b>
          <ol class="tiny"><li>Image enregistrée dans Photos.</li><li>Partager › Utiliser en fond d’écran.</li><li>N’apparaît jamais dans CarPlay.</li></ol></div>
        <div class="channel"><div class="row between">${ui.installBadge("oem")}<span class="tiny faint">dossier cle-usb</span></div><b>Fond d’autoradio</b>
          <ol class="tiny"><li>Fichiers copiés à la racine d’une clé FAT32.</li><li>Import depuis le menu de l’autoradio, selon le modèle.</li><li>Visible hors CarPlay uniquement.</li></ol></div>
      </div>`;
      if (!all.length) return head + channels + ui.empty("delivery", "Aucune commande", "Les commandes apparaîtront ici dès leur création.", `<button class="btn primary sm" data-act="order.new">Nouvelle commande</button>`);
      return head + channels + `<div class="master mt-14" data-reveal>
        <aside class="master-list card flush">${G.map(([t, list]) => list.length ? `<div class="ml-group"><div class="nav-title">${t} <span class="num">${list.length}</span></div>${list.map((o) => `<a class="list-item clickable ${current && current.id === o.id ? "active" : ""}" href="#deliveries?id=${o.id}"><span class="status-dot t-${S.status(o.status).tone}"></span><span class="grow"><span class="title small">CMD-${o.number} · ${U.esc(st.clientName(o.clientId))}</span><span class="meta">${U.esc(S.service(o.service).label)} · ${U.plural(linked(o).length, "création", "créations")}</span></span></a>`).join("")}</div>` : "").join("")}</aside>
        <section class="master-detail">${current ? detail(current) : ""}</section></div>`;
    },
    mount(root) {
      root.addEventListener("change", async (e) => {
        const t = e.target, o = current;
        if (!o) return;
        if (t.dataset.pick) { selection(o).projects[t.dataset.pick] = t.checked; return SC.router.refresh(); }
        if (t.matches("[data-previews]")) { selection(o).previews = t.checked; return SC.router.refresh(); }
        if (t.dataset.ck) {
          o.checklist = { ...(o.checklist || {}), [t.dataset.ck]: t.checked };
          await SC.store.save("orders", o, { touch: false });
          SC.router.refresh();
        }
      });
    },
  };

  /* ---------- Actions ---------- */
  SC.actions["dl.guide"] = async (el, e, id) => {
    const o = SC.store.get("orders", id), html = await buildGuide(o, plan(o));
    ui.modal({
      title: `Guide client · CMD-${o.number}`, size: "xl", cls: "guide-sheet",
      body: `<iframe class="guide-frame" title="Guide d’installation" sandbox="allow-same-origin"></iframe>`,
      foot: `<button class="btn ghost" data-close>Fermer</button><button class="btn" data-print>${U.icon("print")}Imprimer</button>`,
      onMount(m) {
        const f = m.querySelector("iframe"); f.srcdoc = html;
        m.querySelector("[data-print]").addEventListener("click", () => { try { f.contentWindow.print(); } catch (err) { ui.toast("Impression indisponible dans cette vue", "warn"); } });
      },
    });
  };
  SC.actions["dl.zip"] = async (el, e, id) => {
    const o = SC.store.get("orders", id), out = document.querySelector("[data-progress]");
    el.disabled = true;
    try {
      const r = await buildZip(o, (m) => { if (out) out.textContent = m; });
      U.download(r.blob, r.name);
      await SC.exporter.record({ blob: r.blob, kind: "delivery", orderId: o.id, clientId: o.clientId, projectIds: chosen(o).map((p) => p.id), filename: r.name, format: "ZIP", size: r.blob.size, count: r.count });
      o.checklist = { ...(o.checklist || {}), files: true };
      await SC.store.save("orders", o, { touch: false });
      ui.toast(`Archive générée · ${U.plural(r.count, "fichier", "fichiers")} · ${U.bytes(r.blob.size)}`);
      SC.router.refresh();
    } catch (err) { console.error(err); ui.toast(err.message || "Échec de la génération", "danger", 4000); if (out) out.textContent = ""; el.disabled = false; }
  };
  SC.actions["dl.done"] = async (el, e, id) => {
    const o = SC.store.get("orders", id), ck = o.checklist || {};
    const missing = checksFor(plan(o)).filter(([k]) => !ck[k]).map(([, l]) => l);
    if (missing.length && !(await ui.confirm({ title: "Vérifications incomplètes", message: `Restant : ${missing.map(U.esc).join(", ")}. Marquer quand même la commande comme livrée ?`, confirm: "Marquer comme livrée" }))) return;
    await SC.orders.setStatus(o.id, "livree");
    ui.toast(`CMD-${o.number} livrée`);
    SC.router.refresh();
  };
})(window.SC);
