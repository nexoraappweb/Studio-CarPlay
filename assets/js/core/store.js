/* Studio CarPlay — état de l'application et persistance.
   Toutes les lectures sont synchrones (cache mémoire), toutes les écritures passent par SC.db.adapter.
   Pour brancher Supabase : remplacer SC.db.adapter par un adaptateur exposant la même interface. */
(function (SC) {
  "use strict";
  const U = SC.util;
  const TABLES = ["clients", "orders", "projects", "assets", "exports", "universes", "activity", "templates"];
  const PREFIX = { clients: "c_", orders: "o_", projects: "p_", assets: "a_", exports: "x_", universes: "u_", activity: "l_", templates: "t_" };
  /* Taille maximale d'un fichier exporté conservé pour retéléchargement (au-delà : métadonnées seulement). */
  const KEEP_EXPORT_MAX = 25e6;
  const urls = new Map();
  const bitmaps = new Map();

  const DEFAULT_SETTINGS = {
    studioName: "Studio CarPlay",
    appName: "Studio CarPlay",
    appLink: "",
    bundleId: "com.nexora.studiocarplay",
    appGroup: "group.com.nexora.studiocarplay",
    supportEmail: "",
  };

  const store = (SC.store = {
    state: Object.fromEntries(TABLES.map((t) => [t, []])),
    meta: {},
    mode: "indexeddb",
    ready: false,
    listeners: new Set(),
  });

  store.on = (fn) => { store.listeners.add(fn); return () => store.listeners.delete(fn); };
  const emit = (table, op, row) => store.listeners.forEach((f) => { try { f(table, op, row); } catch (e) { console.error(e); } });

  const byUpdated = (a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""));

  store.load = async () => {
    store.mode = await SC.db.init();
    for (const t of TABLES) {
      try { store.state[t] = (await SC.db.adapter.all(t)) || []; } catch (e) { store.state[t] = []; console.error(e); }
      store.state[t].sort(byUpdated);
    }
    try { (await SC.db.adapter.all("meta")).forEach((r) => (store.meta[r.id] = r.value)); } catch (e) { console.error(e); }
    store.ready = true;
  };

  store.list = (t, fn) => (fn ? store.state[t].filter(fn) : store.state[t]);
  store.get = (t, id) => (id == null ? undefined : store.state[t].find((r) => r.id === id));

  /* Échec d'écriture : la donnée reste en mémoire pour la session, l'utilisateur est prévenu et l'incident est mémorisé. */
  store.lastError = null;
  const persistError = (e, table) => {
    console.error("[Studio CarPlay] Écriture impossible :", e);
    const quota = !!(e && (e.quota || e.name === "QuotaExceededError"));
    store.lastError = { at: U.nowISO(), table: table || null, quota, message: quota ? "Espace de stockage du navigateur plein" : String((e && e.message) || e) };
    SC.ui && SC.ui.toast(quota
      ? "Espace de stockage plein : la modification n’est pas enregistrée. Sauvegardez puis libérez de la place (exports, images)."
      : "Enregistrement local impossible : la modification sera perdue au rechargement. Faites une sauvegarde.", "danger", 6000);
    emit("storage", "error", store.lastError);
  };

  store.save = async (t, row, { log, touch = true } = {}) => {
    const now = U.nowISO();
    if (!row.id) row.id = U.uid(PREFIX[t]);
    if (!row.createdAt) row.createdAt = now;
    if (touch || !row.updatedAt) row.updatedAt = now;
    const arr = store.state[t];
    const i = arr.findIndex((r) => r.id === row.id);
    if (i >= 0) arr.splice(i, 1);
    if (touch || i < 0) arr.unshift(row); else arr.splice(i, 0, row);
    try { await SC.db.adapter.put(t, row); } catch (e) { persistError(e, t); }
    if (t === "assets") { urls.delete(row.id); bitmaps.delete(row.id); }
    if (log) store.log(log[0], log[1], { table: t, id: row.id });
    emit(t, i >= 0 ? "update" : "insert", row);
    return row;
  };

  store.remove = async (t, id, { log } = {}) => {
    const arr = store.state[t];
    const i = arr.findIndex((r) => r.id === id);
    if (i < 0) return;
    const [row] = arr.splice(i, 1);
    if (t === "assets" && urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); bitmaps.delete(id); }
    try { await SC.db.adapter.remove(t, id); } catch (e) { persistError(e, t); }
    if (log) store.log(log[0], log[1], { table: t, id });
    emit(t, "delete", row);
  };

  store.setMeta = async (key, value) => {
    store.meta[key] = value;
    try { await SC.db.adapter.put("meta", { id: key, value }); } catch (e) { persistError(e, "meta"); }
    emit("meta", "update", { id: key, value });
  };

  store.settings = () => ({ ...DEFAULT_SETTINGS, ...(store.meta.settings || {}) });
  store.saveSettings = (patch) => store.setMeta("settings", { ...store.settings(), ...patch });

  /* Journal d'activité (historique des créations, commandes, exports, livraisons) */
  store.log = (type, label, ref) => {
    const row = { id: U.uid("l_"), type, label, ref: ref || null, createdAt: U.nowISO() };
    row.updatedAt = row.createdAt;
    store.state.activity.unshift(row);
    SC.db.adapter.put("activity", row).catch(() => {});
    if (store.state.activity.length > 400) {
      store.state.activity.splice(400).forEach((r) => SC.db.adapter.remove("activity", r.id).catch(() => {}));
    }
    emit("activity", "insert", row);
  };

  /* ---------- Fichiers des ressources ---------- */
  store.url = (ref) => {
    const a = typeof ref === "string" ? store.get("assets", ref) : ref;
    if (!a || !a.blob) return "";
    if (!urls.has(a.id)) urls.set(a.id, URL.createObjectURL(a.blob));
    return urls.get(a.id);
  };
  store.bitmap = (id) => {
    if (!id) return Promise.resolve(null);
    if (bitmaps.has(id)) return bitmaps.get(id);
    const a = store.get("assets", id);
    const p = a && a.blob ? createImageBitmap(a.blob).catch(() => null) : Promise.resolve(null);
    bitmaps.set(id, p);
    return p;
  };
  /* Ajoute une image importée par l'utilisateur. */
  store.addImage = async (file, extra = {}) => {
    const err = U.checkImage(file);
    if (err) throw new Error(err);
    let w = 0, h = 0;
    try { const b = await createImageBitmap(file); w = b.width; h = b.height; b.close && b.close(); }
    catch (e) { throw new Error(`${file.name} : image illisible ou corrompue`); }
    return store.save("assets", { kind: "inspiration", tag: "style", name: file.name, mime: file.type, size: file.size, w, h, blob: file, clientId: null, orderId: null, templateId: null, ...extra });
  };

  /* ---------- Requêtes métier ---------- */
  store.nextOrderNumber = () => Math.max(1041, ...store.state.orders.map((o) => +o.number || 0)) + 1;
  store.clientName = (id) => { const c = store.get("clients", id); return c ? c.name : "Sans client"; };
  store.orderLabel = (id) => { const o = store.get("orders", id); return o ? "CMD-" + o.number : "—"; };
  store.universe = (id) => store.get("universes", id) || store.state.universes[0] || SC.schema.UNIVERSES[0];
  store.projectsOf = (key, id) => store.state.projects.filter((p) => p[key] === id);
  store.assetUsage = (assetId) => store.state.projects.filter((p) => JSON.stringify(p.data || {}).includes(assetId));
  /* Utilisation réelle d'une création : exports produits, plans qui la placent, thèmes qui la contiennent. */
  store.usage = (p) => {
    const id = p.id;
    const exports = store.state.exports.filter((x) => x.projectId === id || (x.projectIds || []).includes(id)).length;
    const plans = store.state.projects.filter((q) => q.kind === "layout" && JSON.stringify((q.data && q.data.stacks) || []).includes(id)).length;
    const themes = store.state.projects.filter((q) => q.kind === "theme" && Object.values((q.data && q.data.widgetIds) || {}).includes(id)).length;
    return { exports, plans, themes, total: exports + plans + themes };
  };
  store.KEEP_EXPORT_MAX = KEEP_EXPORT_MAX;
  store.exportsOf = (key, id) => store.state.exports.filter((x) => x[key] === id);

  /* ---------- Sauvegarde complète / restauration ---------- */
  store.backup = async () => {
    const data = {};
    for (const t of TABLES.filter((t) => t !== "assets")) {
      const rows = [];
      for (const r of store.state[t]) {
        if (r && r.blob instanceof Blob) { const { blob, ...rest } = r; rows.push({ ...rest, blobData: await U.blobToDataURL(blob) }); }
        else rows.push(r);
      }
      data[t] = rows;
    }
    const assets = [];
    for (const a of store.state.assets) {
      const { blob, ...rest } = a;
      assets.push({ ...rest, data: blob ? await U.blobToDataURL(blob) : null });
    }
    const counts = Object.fromEntries(TABLES.map((t) => [t, store.state[t].length]));
    const payload = { format: "studiocarplay.backup", version: 4, app: "3.3", exportedAt: U.nowISO(), counts, meta: store.meta, data, assets };
    return new Blob([JSON.stringify(payload)], { type: "application/json" });
  };

  store.restore = async (file) => {
    let j;
    try { j = JSON.parse(await file.text()); } catch (e) { throw new Error("Fichier illisible : ce n’est pas une sauvegarde JSON valide"); }
    if (!j || j.format !== "studiocarplay.backup" || !j.data || typeof j.data !== "object") throw new Error("Ce fichier n’est pas une sauvegarde Studio CarPlay");
    for (const t of TABLES.filter((t) => t !== "assets")) {
      if (j.data[t] != null && !Array.isArray(j.data[t])) throw new Error(`Sauvegarde endommagée : la table « ${t} » est illisible`);
      if ((j.data[t] || []).some((r) => !r || typeof r.id !== "string")) throw new Error(`Sauvegarde endommagée : une ligne de « ${t} » n’a pas d’identifiant`);
    }
    if (j.assets != null && !Array.isArray(j.assets)) throw new Error("Sauvegarde endommagée : les images sont illisibles");
    if (j.counts) for (const [t, n] of Object.entries(j.counts)) {
      const have = t === "assets" ? (j.assets || []).length : (j.data[t] || []).length;
      if (TABLES.includes(t) && have !== n) throw new Error(`Sauvegarde incomplète : ${have} ligne(s) au lieu de ${n} dans « ${t} »`);
    }
    for (const t of TABLES) await SC.db.adapter.clear(t);
    await SC.db.adapter.clear("meta");
    urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); bitmaps.clear();
    for (const t of TABLES.filter((t) => t !== "assets")) {
      const rows = (Array.isArray(j.data[t]) ? j.data[t] : []).map((r) => {
        if (!r.blobData) return r;
        const { blobData, ...rest } = r;
        try { return { ...rest, blob: U.dataURLToBlob(blobData) }; } catch (e) { return rest; }
      });
      await SC.db.adapter.putMany(t, rows);
    }
    const assets = (j.assets || []).map((a) => { const { data, ...rest } = a; return { ...rest, blob: data ? U.dataURLToBlob(data) : null }; });
    await SC.db.adapter.putMany("assets", assets);
    for (const [k, v] of Object.entries(j.meta || {})) await SC.db.adapter.put("meta", { id: k, value: v });
    store.meta = {};
    await store.load();
    emit("*", "restore", null);
  };

  /* ---------- Contrôle d'intégrité ----------
     Détecte les références cassées et les lignes invalides. Ne supprime jamais rien : la réparation se limite
     à détacher une référence vers un élément disparu. */
  store.integrity = () => {
    const S = SC.schema, issues = [];
    const has = (t, id) => !!store.get(t, id);
    const add = (level, table, row, label, fix) => issues.push({ level, table, id: row ? row.id : null, label, fix: fix || null });
    for (const t of TABLES) {
      const seen = new Set();
      store.state[t].forEach((r) => { if (!r || !r.id) add("danger", t, null, `Ligne sans identifiant dans ${t}`); else if (seen.has(r.id)) add("danger", t, r, `Identifiant en double : ${r.id}`); else seen.add(r.id); });
    }
    store.state.orders.forEach((o) => {
      if (o.clientId && !has("clients", o.clientId)) add("warn", "orders", o, `CMD-${o.number} : client introuvable`, "detach-client");
      if (!o.clientId) add("info", "orders", o, `CMD-${o.number} : aucun client`);
      if (!S.STATUSES.some((s) => s.id === o.status)) add("warn", "orders", o, `CMD-${o.number} : statut inconnu « ${o.status} »`, "reset-status");
    });
    store.state.projects.forEach((p) => {
      if (p.clientId && !has("clients", p.clientId)) add("warn", "projects", p, `« ${p.name} » : client introuvable`, "detach-client");
      if (p.orderId && !has("orders", p.orderId)) add("warn", "projects", p, `« ${p.name} » : commande introuvable`, "detach-order");
      if (!p.data) add("danger", "projects", p, `« ${p.name} » : contenu manquant`);
      const ids = JSON.stringify(p.data || {}).match(/"(?:imageAssetId|assetId)":"([^"]+)"/g) || [];
      ids.map((m) => m.split('":"')[1].replace('"', "")).forEach((aid) => { if (!has("assets", aid)) add("warn", "projects", p, `« ${p.name} » : image manquante (${aid})`); });
    });
    store.state.assets.forEach((a) => {
      if (!(a.blob instanceof Blob)) add("danger", "assets", a, `Image « ${a.name || a.id} » : fichier absent`);
      if (a.clientId && !has("clients", a.clientId)) add("info", "assets", a, `Image « ${a.name} » : client introuvable`, "detach-client");
      if (a.orderId && !has("orders", a.orderId)) add("info", "assets", a, `Image « ${a.name} » : commande introuvable`, "detach-order");
    });
    store.state.exports.forEach((x) => {
      if (x.orderId && !has("orders", x.orderId)) add("info", "exports", x, `Export « ${x.filename} » : commande introuvable`, "detach-order");
      if (x.projectId && !has("projects", x.projectId)) add("info", "exports", x, `Export « ${x.filename} » : création supprimée depuis`);
    });
    return issues;
  };
  store.repair = async (issues) => {
    let n = 0;
    for (const i of issues) {
      if (!i.fix || !i.id) continue;
      const row = store.get(i.table, i.id); if (!row) continue;
      if (i.fix === "detach-client") row.clientId = null;
      else if (i.fix === "detach-order") row.orderId = null;
      else if (i.fix === "reset-status") row.status = "nouvelle";
      else continue;
      await store.save(i.table, row, { touch: false }); n++;
    }
    if (n) store.log("system", `Intégrité : ${n} référence(s) réparée(s)`);
    return n;
  };

  store.wipe = async () => {
    for (const t of TABLES) await SC.db.adapter.clear(t);
    await SC.db.adapter.clear("meta");
    urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); bitmaps.clear();
    TABLES.forEach((t) => (store.state[t] = []));
    store.meta = {};
  };
})(window.SC);
