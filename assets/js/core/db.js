/* Studio CarPlay — adaptateur de stockage local (IndexedDB).
   Interface volontairement identique à celle d'un futur adaptateur Supabase :
   all(table) · get(table, id) · put(table, row) · putMany(table, rows) · remove(table, id) · clear(table).
   Version 2 (Studio 3.3) : ajout de la table « templates » (modèles personnels). La montée de version ne fait
   qu'ajouter les tables manquantes : aucune donnée existante n'est modifiée. */
(function (SC) {
  "use strict";
  const NAME = "studio-carplay-v3";
  const VERSION = 2;
  const TABLES = ["clients", "orders", "projects", "assets", "exports", "universes", "activity", "templates", "meta"];

  let dbp = null;
  const open = () => {
    if (dbp) return dbp;
    dbp = new Promise((ok, no) => {
      if (!("indexedDB" in window)) return no(new Error("IndexedDB indisponible"));
      const r = indexedDB.open(NAME, VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        TABLES.forEach((t) => { if (!d.objectStoreNames.contains(t)) d.createObjectStore(t, { keyPath: "id" }); });
      };
      r.onsuccess = () => { const d = r.result; d.onversionchange = () => d.close(); ok(d); };
      r.onerror = () => no(r.error);
      r.onblocked = () => no(new Error("Base bloquée par un autre onglet"));
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  };

  /* Erreur d'écriture : on signale explicitement le manque d'espace (quota du navigateur). */
  const classify = (e) => {
    const err = e instanceof Error ? e : new Error(String((e && e.message) || e || "Erreur de stockage"));
    if (e && (e.name === "QuotaExceededError" || /quota/i.test(e.message || ""))) err.quota = true;
    if (e && e.name) err.name = e.name;
    return err;
  };

  const tx = async (table, mode, fn) => {
    const d = await open();
    return new Promise((ok, no) => {
      const t = d.transaction(table, mode);
      const s = t.objectStore(table);
      const q = fn(s);
      t.oncomplete = () => ok(q && "result" in q ? q.result : undefined);
      t.onerror = () => no(classify(t.error));
      t.onabort = () => no(classify(t.error || new Error("Transaction annulée")));
    });
  };

  /* Adaptateur mémoire : utilisé si IndexedDB est indisponible (navigation privée stricte, etc.). */
  const mem = {};
  const memAdapter = {
    kind: "memory",
    async all(t) { return Object.values(mem[t] || {}).map((x) => ({ ...x })); },
    async get(t, id) { return mem[t] && mem[t][id] ? { ...mem[t][id] } : undefined; },
    async put(t, row) { (mem[t] = mem[t] || {})[row.id] = { ...row }; return row; },
    async putMany(t, rows) { rows.forEach((r) => this.put(t, r)); return rows; },
    async remove(t, id) { if (mem[t]) delete mem[t][id]; },
    async clear(t) { mem[t] = {}; },
  };

  const idbAdapter = {
    kind: "indexeddb",
    all: (t) => tx(t, "readonly", (s) => s.getAll()),
    get: (t, id) => tx(t, "readonly", (s) => s.get(id)),
    put: (t, row) => tx(t, "readwrite", (s) => s.put(row)).then(() => row),
    putMany: (t, rows) => tx(t, "readwrite", (s) => { rows.forEach((r) => s.put(r)); }).then(() => rows),
    remove: (t, id) => tx(t, "readwrite", (s) => s.delete(id)),
    clear: (t) => tx(t, "readwrite", (s) => s.clear()),
  };

  SC.db = {
    NAME, TABLES,
    adapter: idbAdapter,
    async init() {
      try { await open(); this.adapter = idbAdapter; }
      catch (e) { console.warn("[Studio CarPlay] Stockage local indisponible :", e); this.adapter = memAdapter; }
      return this.adapter.kind;
    },
    /* Lecture de l'ancienne base (version précédente de l'app) sans la modifier. */
    openLegacy() {
      return new Promise((ok) => {
        /* Stockage local refusé (mode mémoire, navigation privée) : rien à reprendre. */
        if (this.adapter && this.adapter.kind === "memory") return ok(null);
        let created = false, r;
        try { if (!("indexedDB" in window)) return ok(null); r = indexedDB.open("studio-carplay"); }
        catch (e) { return ok(null); }
        r.onupgradeneeded = () => { created = true; };
        r.onsuccess = () => {
          const d = r.result;
          if (created || !d.objectStoreNames.contains("kv")) {
            d.close();
            if (created) indexedDB.deleteDatabase("studio-carplay");
            return ok(null);
          }
          ok(d);
        };
        r.onerror = () => ok(null);
      });
    },
    readAll(d, table) {
      return new Promise((ok) => {
        if (!d.objectStoreNames.contains(table)) return ok([]);
        const q = d.transaction(table, "readonly").objectStore(table).getAll();
        q.onsuccess = () => ok(q.result || []);
        q.onerror = () => ok([]);
      });
    },
  };
})(window.SC);
