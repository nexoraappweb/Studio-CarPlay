/* Studio CarPlay — pack de designs « .studiocarplay » (JSON, format partagé avec l'app iOS).
   Schéma : schema/studiocarplay-pack.schema.json — modèles Swift : ios/Shared/DesignModels.swift. */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema;
  const P = (SC.pack = { FORMAT: "studiocarplay.pack", VERSION: 1, EXT: ".studiocarplay", MAX_IMAGE: 1024 });

  const assetRefs = (spec) => {
    const ids = [];
    if (spec.background.type === "image" && spec.background.imageAssetId) ids.push(spec.background.imageAssetId);
    if ((spec.content.kind === "image" || (spec.foreground && spec.foreground.underlay)) && spec.foreground && spec.foreground.imageAssetId) ids.push(spec.foreground.imageAssetId);
    /* Images des calques (types composés) */
    if (SC.schema.isLayered(spec.content.kind)) (spec.layers || []).forEach((l) => { if (l.type === "image" && l.assetId && !ids.includes(l.assetId)) ids.push(l.assetId); });
    return ids;
  };
  P.assetRefs = assetRefs;

  /* Construit le pack à partir de projets de type widget. */
  P.build = async (projects, { order = null, client = null, theme = null } = {}) => {
    const widgets = projects.filter((p) => p && p.kind === "widget");
    if (!widgets.length) throw new Error("Aucun widget à inclure dans le pack");
    const designs = [], assets = {}, missing = [];
    for (const p of widgets) {
      const spec = S.normalizeWidget(p.data.spec);
      for (const id of assetRefs(spec)) {
        if (assets[id]) continue;
        const a = SC.store.get("assets", id);
        if (!a || !a.blob) { missing.push(p.name); continue; }
        const keepPng = a.mime === "image/png" || a.mime === "image/webp";
        const r = await U.downscale(a.blob, P.MAX_IMAGE, keepPng ? "image/png" : "image/jpeg");
        const url = await U.blobToDataURL(r.blob);
        assets[id] = { mime: r.blob.type, width: r.w, height: r.h, data: url.split(",")[1] };
      }
      designs.push({ id: p.id, name: p.name, updatedAt: p.updatedAt, spec });
    }
    const st = SC.store.settings();
    const manifest = {
      format: P.FORMAT, version: P.VERSION, locale: "fr_FR", createdAt: U.nowISO(),
      studio: st.studioName,
      order: order ? { id: order.id, number: order.number } : null,
      client: client ? { id: client.id, name: client.name } : null,
      designs, assets,
    };
    /* Thème : l'app iOS regroupe ces designs et les attribue aux emplacements 1, 2, 3 dans cet ordre. */
    /* designIds : les widgets du thème présents dans le pack (une livraison peut contenir d'autres widgets). */
    if (theme) {
      const own = SC.themeEngine.widgets(theme).map((w) => w.id), inPack = new Set(designs.map((d) => d.id));
      const ids = own.filter((id) => inPack.has(id));
      manifest.theme = { id: theme.id, name: theme.name, tagline: (theme.data && theme.data.tagline) || "", designIds: ids.length ? ids : designs.map((d) => d.id) };
    }
    const base = theme ? `theme-${U.slug(theme.name)}` : order ? `CMD-${order.number}_${U.slug(client ? client.name : "client")}` : designs.length === 1 ? U.slug(designs[0].name) : "widgets";
    return { blob: new Blob([JSON.stringify(manifest, null, 1)], { type: "application/json" }), filename: base + P.EXT, manifest, missing };
  };

  /* Lit et valide un pack. */
  P.read = async (file) => {
    let j;
    try { j = JSON.parse(await file.text()); } catch (e) { throw new Error("Fichier illisible : ce n’est pas un pack Studio CarPlay"); }
    if (!j || j.format !== P.FORMAT) throw new Error("Ce fichier n’est pas un pack Studio CarPlay");
    if (+j.version > P.VERSION) throw new Error(`Pack en version ${j.version} : mettez à jour Studio CarPlay`);
    if (!Array.isArray(j.designs) || !j.designs.length) throw new Error("Le pack ne contient aucun design");
    return j;
  };

  /* Importe un pack dans la bibliothèque (nouveaux identifiants, images recréées). */
  P.import = async (file, { clientId = null, orderId = null } = {}) => {
    const j = await P.read(file);
    const map = {};
    for (const [id, a] of Object.entries(j.assets || {})) {
      try {
        const blob = U.dataURLToBlob(`data:${a.mime || "image/png"};base64,${a.data}`);
        const row = await SC.store.save("assets", { kind: "project", tag: "ressource", name: `pack-${id}`, mime: blob.type, size: blob.size, w: a.width || 0, h: a.height || 0, blob, clientId, orderId, templateId: null });
        map[id] = row.id;
      } catch (e) { console.warn("Image du pack ignorée", id, e); }
    }
    const created = [];
    for (const d of j.designs) {
      const spec = S.normalizeWidget(d.spec);
      if (spec.background.imageAssetId) spec.background.imageAssetId = map[spec.background.imageAssetId] || null;
      if (spec.foreground && spec.foreground.imageAssetId) spec.foreground.imageAssetId = map[spec.foreground.imageAssetId] || null;
      (spec.layers || []).forEach((l) => { if (l.type === "image" && l.assetId) l.assetId = map[l.assetId] || null; });
      const thumb = await SC.widgetRender.thumb(spec);
      created.push(await SC.store.save("projects", { kind: "widget", name: d.name || "Widget importé", clientId, orderId, universeId: null, data: { spec }, thumb }));
    }
    SC.store.log("project", j.theme && j.theme.name ? `Thème importé : ${String(j.theme.name).slice(0, 60)} · ${created.length} widget(s)` : `Pack importé : ${created.length} widget(s)`, null);
    return created;
  };
})(window.SC);
