/* Studio CarPlay — reprise des données de la version précédente et données de démonstration.
   L'ancienne base « studio-carplay » (magasins wp, kv, img) est lue sans être modifiée. */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema;

  const M = (SC.migrate = {});

  /* opts.demo : réinstaller la démonstration · opts.empty : base vide (après « Tout effacer ») */
  M.run = async (opts = {}) => {
    const st = SC.store;
    await M.universes();
    if (st.meta.initialized) return null;
    let source = opts.empty ? "empty" : "demo";
    if (!opts.demo && !opts.empty) { try { if (await M.fromLegacy()) source = "legacy"; } catch (e) { console.error("[Studio CarPlay] Migration :", e); } }
    if (source === "demo") await M.seedDemo();
    await st.setMeta("initialized", { at: U.nowISO(), source });
    st.log("system", { legacy: "Données de la version précédente reprises", demo: "Données de démonstration installées", empty: "Données effacées : studio vierge" }[source]);
    return source;
  };

  /* Univers prédéfinis : ajoute ceux qui manquent (une seule fois chacun : un univers supprimé ne revient pas),
     complète les champs de style absents des univers existants et renomme un univers prédéfini seulement
     si son nom n'a jamais été modifié. Aucune donnée n'est supprimée ni écrasée. */
  const FIRST_PRESETS = ["u-luxury", "u-pink", "u-sport", "u-cyber", "u-minimal", "u-dark", "u-jdm", "u-season"];
  M.universes = async () => {
    const st = SC.store, now = U.nowISO(), fresh = !st.state.universes.length;
    const known = st.meta.universePresets;
    const seeded = new Set(Array.isArray(known) ? known : fresh ? [] : FIRST_PRESETS);
    const rows = [];
    for (const p of S.UNIVERSES) {
      const { legacyName, legacyDesc, ...preset } = p;
      const row = st.get("universes", p.id);
      if (row) {
        const patch = {};
        S.UNIVERSE_STYLE_KEYS.forEach((k) => { if (row[k] === undefined) patch[k] = U.deepClone(preset[k] !== undefined ? preset[k] : S.UNIVERSE_DEFAULTS[k]); });
        if (legacyName && row.name === legacyName) patch.name = preset.name;
        if (legacyDesc && row.desc === legacyDesc) patch.desc = preset.desc;
        if (row.preset === undefined) patch.preset = true;
        if (Object.keys(patch).length) { Object.assign(row, patch); rows.push(row); }
      } else if (!seeded.has(p.id)) {
        const r = { ...U.deepClone(S.UNIVERSE_DEFAULTS), ...U.deepClone(preset), createdAt: now, updatedAt: now };
        rows.push(r); st.state.universes.push(r);
      }
      seeded.add(p.id);
    }
    if (rows.length) { try { await SC.db.adapter.putMany("universes", rows); } catch (e) { console.error(e); } }
    const ids = [...seeded];
    if (!Array.isArray(known) || ids.length !== known.length) await st.setMeta("universePresets", ids);
    return rows.length;
  };

  M.fromLegacy = async () => {
    const d = await SC.db.openLegacy();
    if (!d) return false;
    const kv = await SC.db.readAll(d, "kv");
    const wp = await SC.db.readAll(d, "wp");
    const img = await SC.db.readAll(d, "img");
    d.close();
    const state = kv.find((r) => r.id === "state");
    if (!state && !wp.length && !img.length) return false;

    const st = SC.store, now = U.nowISO();
    const uni = (i) => (S.UNIVERSES[+i] || S.UNIVERSES[0]).id;
    const clientIds = [];
    const put = (t, row) => st.save(t, row);

    if (state && Array.isArray(state.cl)) {
      for (const c of state.cl) {
        const parts = String(c[1] || "").split("·").map((x) => x.trim());
        const row = await put("clients", {
          name: c[0] || "Client", email: c[2] || "", phone: c[3] || "",
          vehicle: { model: parts[0] || "", year: parts[1] || "" },
          carplay: { ios: "", connection: "inconnu", touch: "inconnu", screen: "inconnu" },
          service: S.LEGACY_SERVICES[c[4]] || "complet", universeId: uni(c[5]), notes: c[6] || "",
        });
        clientIds.push(row.id);
      }
    }
    if (state && Array.isArray(state.or)) {
      for (const o of state.or) {
        const created = U.parseLegacyDate(o[4]) || now;
        const status = (S.STATUSES[+o[3]] || S.STATUSES[0]).id;
        const ck = (state.ck && state.ck[o[0]]) || [];
        await put("orders", {
          number: +o[0], clientId: clientIds[+o[1]] || null, service: S.LEGACY_SERVICES[o[2]] || "complet", status,
          request: o[5] || "", dueDate: null, price: null,
          checklist: { files: !!ck[0], previews: !!ck[1], guide: !!ck[2], ios: !!ck[3], limits: !!ck[4] },
          history: [{ status, at: created }], deliveredAt: status === "livree" ? created : null, createdAt: created,
        });
      }
    }
    if (state && Array.isArray(state.exp)) {
      for (const e of state.exp) {
        await put("exports", { kind: "file", filename: e.n, format: e.f, w: e.w, h: e.h, size: e.s, projectId: null, orderId: null, createdAt: new Date(e.at || Date.now()).toISOString() });
      }
    }
    for (const x of img) {
      await put("assets", { id: "a_legacy_" + x.id, kind: "inspiration", tag: "style", name: x.name || "image", mime: (x.blob && x.blob.type) || "image/jpeg", size: (x.blob && x.blob.size) || 0, blob: x.blob || null, clientId: clientIds[+x.cl] || null, orderId: null, templateId: null, createdAt: new Date(x.at || Date.now()).toISOString() });
    }
    for (const r of wp) {
      let imageAssetId = null;
      if (r.file) {
        imageAssetId = "a_legacy_wp_" + r.id;
        await put("assets", { id: imageAssetId, kind: "project", tag: "ressource", name: r.fn || "image", mime: r.file.type || "image/jpeg", size: r.file.size || 0, blob: r.file, clientId: null, orderId: null, templateId: null });
      }
      const s = r.st || {};
      await put("projects", {
        id: "p_legacy_" + r.id, kind: "wallpaper", name: r.name || "Fond", clientId: null, orderId: null, universeId: uni(r.coll), thumb: r.thumb || "",
        data: { w: s.w || r.w || 1920, h: s.h || r.h || 720, els: (s.els || []).map((e) => ({ id: U.uid("e"), hidden: false, ...(e.k === "txt" ? { wt: 400 } : {}), ...e })), ix: s.ix || 0, iy: s.iy || 0, zoom: s.zoom || 1, rot: s.rot || 0, bri: s.bri ?? 100, con: s.con ?? 100, sat: s.sat ?? 100, blur: s.blur || 0, imageAssetId, bgMode: "universe", sc: 1 },
        createdAt: new Date(r.at || Date.now()).toISOString(),
      });
    }
    if (state && state.coll != null) await st.setMeta("activeUniverse", uni(state.coll));
    return true;
  };

  /* Données de démonstration : reprennent les clients et commandes de la version précédente. */
  M.seedDemo = async () => {
    const st = SC.store;
    const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(12, 0, 0, 0); return d.toISOString(); };
    const C = [
      ["Lucas Moreau", "Audi RS3", "2022", "lucas.moreau@exemple.fr", "06 12 34 56 78", "complet", "u-sport", { ios: "27.1", connection: "sans-fil", touch: "oui", screen: "large" }],
      ["Inès Carpentier", "Mini Cooper", "2021", "ines.c@exemple.fr", "06 23 45 67 89", "pack", "u-pink", { ios: "26.4", connection: "filaire", touch: "oui", screen: "standard" }],
      ["Karim Benali", "BMW M240i", "2023", "k.benali@exemple.fr", "06 34 56 78 90", "config", "u-dark", { ios: "27.1", connection: "sans-fil", touch: "non", screen: "ultra-large" }],
      ["Chloé Lambert", "Peugeot 208 GT", "2022", "chloe.l@exemple.fr", "06 45 67 89 01", "fond-iphone", "u-minimal", { ios: "18.6", connection: "filaire", touch: "oui", screen: "standard" }],
      ["Yanis Fofana", "Toyota Supra", "2020", "yanis.f@exemple.fr", "06 56 78 90 12", "complet", "u-jdm", { ios: "27.0", connection: "filaire", touch: "oui", screen: "standard" }],
      ["Hugo Delmas", "Tesla Model 3", "2023", "hugo.d@exemple.fr", "06 67 89 01 23", "widgets", "u-cyber", { ios: "", connection: "inconnu", touch: "inconnu", screen: "inconnu" }],
    ];
    const ids = [];
    for (const c of C) {
      const r = await st.save("clients", { name: c[0], vehicle: { model: c[1], year: c[2] }, email: c[3], phone: c[4], service: c[5], universeId: c[6], carplay: c[7], notes: "", demo: true });
      ids.push(r.id);
    }
    // Note sur Hugo Delmas : les Tesla n'intègrent pas CarPlay nativement — à qualifier avec le client.
    st.state.clients.find((c) => c.id === ids[5]).notes = "À qualifier : ce modèle n’intègre pas CarPlay d’origine. Vérifier l’équipement réel du véhicule avant toute vente de widgets CarPlay.";
    await SC.db.adapter.put("clients", st.get("clients", ids[5]));
    st.state.clients.find((c) => c.id === ids[3]).notes = "iPhone en iOS 18 : les widgets CarPlay nécessitent iOS 26 ou plus récent. Proposer la mise à jour ou un livrable iPhone seul.";
    await SC.db.adapter.put("clients", st.get("clients", ids[3]));

    const O = [
      [1048, 0, "complet", "creation", -4, 9, "Widgets heure et compte à rebours, rouge Nardo, fond iPhone assorti"],
      [1047, 1, "pack", "validation", -6, 3, "Rose poudré, widget date en typographie serif"],
      [1046, 2, "config", "modifications", -9, 5, "Plan CarPlay complet. Agrandir le texte du widget heure"],
      [1045, 3, "fond-iphone", "terminee", -11, -1, "Fond iPhone minimaliste, typographie fine"],
      [1044, 4, "complet", "etude", -2, 14, "Univers JDM, photo de la Supra fournie"],
      [1043, 5, "widgets", "nouvelle", 0, 21, "Widgets néon, logo discret"],
      [1042, 0, "widgets", "livree", -20, -12, "Pack de 3 widgets"],
    ];
    const oid = {};
    for (const o of O) {
      const r = await st.save("orders", {
        number: o[0], clientId: ids[o[1]], service: o[2], status: o[3], request: o[6], dueDate: day(o[5]), price: null,
        checklist: o[3] === "livree" ? { files: true, previews: true, guide: true, ios: true, limits: true } : {},
        history: [{ status: "nouvelle", at: day(o[4]) }].concat(o[3] !== "nouvelle" ? [{ status: o[3], at: day(Math.min(0, o[4] + 2)) }] : []),
        deliveredAt: o[3] === "livree" ? day(o[5]) : null, createdAt: day(o[4]), demo: true,
      });
      oid[o[0]] = r.id;
    }

    const W = [
      ["Horloge Sport", 0, 1048, { content: { kind: "time", eyebrow: "RS3", showDate: true, dateStyle: "weekday" }, style: { font: "rounded", weight: "heavy", primarySize: 50, accentColor: "#FF3B3B", hAlign: "leading", vAlign: "bottom", decoration: "bar" }, background: { type: "gradient", color1: "#0A0A0A", color2: "#3A0E0E", angle: 140 } }],
      ["Compte à rebours Circuit", 0, 1048, { content: { kind: "countdown", eyebrow: "Circuit Paul Ricard", countdownTarget: day(18).slice(0, 10), countdownUnit: "jours" }, style: { font: "default", weight: "bold", primarySize: 58, accentColor: "#FF3B3B", hAlign: "leading", vAlign: "center", decoration: "dot" }, background: { type: "solid", color1: "#141414" } }],
      ["Date Rose poudré", 1, 1047, { content: { kind: "date" }, style: { font: "serif", weight: "semibold", primarySize: 64, textColor: "#FFE6F2", accentColor: "#FF6BB5", hAlign: "center", vAlign: "center", decoration: "none" }, background: { type: "gradient", color1: "#2A0E22", color2: "#5A1A42", angle: 160 } }],
      ["Heure Carbone", 2, 1046, { content: { kind: "time", eyebrow: "M240i", showDate: false }, style: { font: "monospaced", weight: "semibold", primarySize: 44, accentColor: "#8C7BFF", hAlign: "center", vAlign: "center", decoration: "ring" }, background: { type: "solid", color1: "#0B0B12" } }],
      ["Message Bonne route", 3, 1045, { content: { kind: "text", eyebrow: "Chloé", primary: "Bonne route", secondary: "Prudence et musique" }, style: { font: "default", weight: "semibold", primarySize: 30, accentColor: "#E5E5EE", hAlign: "leading", vAlign: "bottom", decoration: "frame" }, background: { type: "gradient", color1: "#121216", color2: "#2A2A33", angle: 120 } }],
    ];
    for (const w of W) {
      await st.save("projects", { kind: "widget", name: w[0], clientId: ids[w[1]], orderId: oid[w[2]], universeId: st.get("clients", ids[w[1]]).universeId, data: { spec: S.newWidgetSpec(w[3]) }, thumb: "", demo: true });
    }
    /* Fond iPhone de la commande CMD-1045 (« Fond iPhone minimaliste, typographie fine »), au format 6,1 po. */
    try {
      const E = SC.wallpaper, u = st.universe("u-minimal"), d = E.newData("iphone-61", { bgMode: "universe" });
      const txt = Object.assign(E.newEl("txt", d, u), { t: "Chloé", f: E.FONTS[2][2], size: 132, x: d.w / 2, y: d.h * 0.58, c: "#F2F2F7" });
      const line = Object.assign(E.newEl("line", d, u), { x: d.w / 2, y: d.h * 0.625, w: d.w * 0.16, h: 4, c: "#F2F2F7", op: 0.6 });
      const glow = Object.assign(E.newEl("glow", d, u), { x: d.w * 0.7, y: d.h * 0.4, w: d.w * 0.95, op: 0.45, c: "#E5E5EE" });
      d.els = [glow, line, txt];
      const row = { kind: "wallpaper", name: "Fond iPhone Chloé", clientId: ids[3], orderId: oid[1045], universeId: u.id, data: d, thumb: "", demo: true };
      row.thumb = await E.thumb(d, u);
      await st.save("projects", row);
    } catch (e) { console.warn("[Studio CarPlay] Fond de démonstration impossible :", e); }
    const wid = st.state.projects.filter((p) => p.kind === "widget" && p.clientId === ids[2]).map((p) => p.id);
    await st.save("projects", {
      kind: "layout", name: "Plan CarPlay M240i", clientId: ids[2], orderId: oid[1046], universeId: "u-dark", thumb: "", demo: true,
      data: { stacks: [[...wid.map((id) => ({ type: "design", id })), { type: "system", label: "Plans (Apple)" }], [{ type: "system", label: "Météo (Apple)" }, { type: "system", label: "Calendrier (Apple)" }]], visibleStacks: 2, wallpaper: "Fond Apple sombre, teinte violette", appearance: "toujours-sombre", appOrder: ["Plans", "Musique", "Téléphone", "Messages", "Podcasts", "Calendrier"], notes: "Écran non tactile : les widgets sont consultables, sans interaction." },
    });
    await st.setMeta("activeUniverse", "u-sport");
    /* Thème de démonstration : scène générée par le studio (aucun droit de tiers) */
    try { if (SC.themeEngine) await SC.themeEngine.demo(); } catch (e) { console.warn("[Studio CarPlay] Thème de démonstration impossible :", e); }
  };
})(window.SC);
