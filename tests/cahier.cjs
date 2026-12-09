/* Studio CarPlay — vérifications du cahier des charges (Playwright, Chromium).
   Usage : node tests/cahier.cjs — sert lui-même les fichiers du projet, aucun serveur à lancer.
   Complète tests/smoke.cjs : chaque contrôle porte sur une fonction du cahier des charges 3.3 (docs/CAHIER-DES-CHARGES.md).
   Le contrôle « Erreur d'écriture » simule volontairement un échec d'IndexedDB : le message d'erreur correspondant
   dans la console est attendu et n'est pas compté comme une erreur. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const BASE = process.env.BASE || "http://studio.test/";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".jpg": "image/jpeg", ".webp": "image/webp" };

async function run({ page, S }) {
  const res = [];
  const check = async (name, fn) => {
    try { const r = await fn(); res.push([r === true ? "OK" : "ÉCHEC", name, r === true ? "" : JSON.stringify(r)]); }
    catch (e) { res.push(["ÉCHEC", name, e.message.split("\n")[0]]); }
    for (let i = 0; i < 3; i++) await page.keyboard.press("Escape").catch(() => {});
    await page.waitForTimeout(150);
  };
  const go = async (h) => { await S((x) => (location.hash = x), h); await page.waitForTimeout(500); await S(() => document.querySelectorAll("[data-reveal]").forEach((e) => e.classList.add("in"))); };
  const setRange = (sel, v) => S(([s, v]) => { const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }, [sel, String(v)]);
  const titles = () => S(() => SC.dashboardAlerts().map((a) => a.title));

  await check("Rappel de sauvegarde : alerte sans sauvegarde, disparaît après, revient au-delà de 7 jours", async () => {
    const t0 = await titles();
    await S(() => SC.store.setMeta("lastBackup", new Date().toISOString()));
    const t1 = await titles();
    await S(() => SC.store.setMeta("lastBackup", new Date(Date.now() - 10 * 864e5).toISOString()));
    const t2 = await titles();
    const ok = t0.some((t) => /Aucune sauvegarde/.test(t)) && !t1.some((t) => /sauvegarde/i.test(t)) && t2.some((t) => /il y a 10 j/.test(t));
    return ok || { t0, t1, t2 };
  });

  await check("Erreur d'écriture : mémorisée et alerte au tableau de bord", async () => {
    const r = await S(async () => {
      const put = SC.db.adapter.put;
      SC.db.adapter.put = () => Promise.reject(Object.assign(new Error("quota dépassé (simulé)"), { name: "QuotaExceededError" }));
      const c = SC.store.state.clients[0]; await SC.store.save("clients", c, { touch: false });
      SC.db.adapter.put = put;
      const e = SC.store.lastError;
      return { quota: e && e.quota, alert: SC.dashboardAlerts().some((a) => /Échec d’enregistrement/.test(a.title)) };
    });
    await S(() => { SC.store.lastError = null; });
    return (r.quota === true && r.alert === true) || r;
  });

  await check("Créations récentes : une création archivée n'y figure plus", async () => {
    await go("dashboard");
    const id = await S(() => { const c = [...document.querySelectorAll("section")].find((s) => /Créations récentes/.test(s.textContent)); return c.querySelector(".pcard [data-act='project.open'], [data-act='project.open'][data-id]").dataset.id; });
    await S((id) => SC.projects.archive(id, true), id);
    await go("library"); await go("dashboard");
    const still = await S((id) => { const c = [...document.querySelectorAll("section")].find((s) => /Créations récentes/.test(s.textContent)); return !!c.querySelector(`[data-id="${id}"]`); }, id);
    await S((id) => SC.projects.archive(id, false), id);
    return still === false || "toujours affichée";
  });

  await check("Créations les plus utilisées : un widget exporté 3 fois passe en tête", async () => {
    const id = await S(async () => {
      const p = SC.store.state.projects.find((x) => x.kind === "widget" && !x.themeId);
      for (let i = 0; i < 3; i++) await SC.exporter.record({ blob: new Blob([JSON.stringify({ a: i })], { type: "application/json" }), kind: "json", projectId: p.id, filename: `sonde-${i}.json`, format: "JSON" });
      return p.id;
    });
    await go("library"); await go("dashboard");
    const first = await S(() => { const c = [...document.querySelectorAll("section")].find((s) => /plus utilisées/.test(s.querySelector("h2") ? s.querySelector("h2").textContent : "")); return c && c.querySelector("[data-act='project.open']").dataset.id; });
    return first === id || { first, id };
  });

  await check("Alertes cliquables : l'alerte de retard ouvre la commande", async () => {
    await go("dashboard");
    const a = page.locator(".alert-item", { hasText: "en retard" }).first();
    if (!(await a.count())) return "aucune alerte de retard dans la démonstration";
    await a.click(); await page.waitForTimeout(400);
    return (await page.locator(".order-form").count()) === 1 || "fiche non ouverte";
  });

  const oid = await S(() => SC.store.state.orders.find((o) => o.number === 1046).id);
  const openO = async () => { await go("orders"); const v = page.locator("[data-seg=view][data-v=list]"); if (await v.count()) await v.click(); await page.waitForTimeout(200); await page.click(`tr[data-act='order.open'][data-id="${oid}"]`); await page.waitForSelector(".order-form"); };

  await check("Commande : éléments commandés, prix, date de commande enregistrés", async () => {
    await openO();
    const box = page.locator(".order-form [data-multi=items][value=fond]");
    if (!(await box.isChecked())) await box.check();
    await page.fill(".order-form [name=price]", "149");
    await page.fill(".order-form [name=orderDate]", "2026-11-20");
    await page.click(".sheet [data-save]"); await page.waitForTimeout(400);
    const o = await S((id) => SC.store.get("orders", id), oid);
    return ((o.items || []).includes("fond") && +o.price === 149 && String(o.orderDate).startsWith("2026-11-20")) || { items: o.items, price: o.price, d: o.orderDate };
  });

  await check("Commande : images fournies et fichiers livrables affichés dans la fiche", async () => {
    await S(async (id) => { const a = SC.store.state.assets.find((x) => x.blob); a.orderId = id; await SC.store.save("assets", a, { touch: false });
      await SC.exporter.record({ blob: new Blob(["{}"], { type: "application/json" }), kind: "json", orderId: id, filename: "livrable-sonde.json", format: "JSON" }); }, oid);
    await openO();
    const r = await S((id) => ({ imgs: document.querySelectorAll(".order-side img[data-act='asset.open']").length, nImgs: SC.store.state.assets.filter((a) => a.orderId === id).length,
      txt: document.querySelector(".order-side").textContent, files: SC.store.exportsOf("orderId", id).map((x) => x.filename) }), oid);
    const filesShown = r.files.slice(0, 12).every((f) => r.txt.includes(f));
    return (r.imgs === Math.min(12, r.nImgs) && r.nImgs > 0 && r.files.length > 0 && filesShown) || { imgs: r.imgs, nImgs: r.nImgs, files: r.files.length, filesShown };
  });

  await check("Commande : associer une création existante du client", async () => {
    const pid = await S(async (id) => {
      const o = SC.store.get("orders", id), src = SC.store.state.projects.find((x) => x.kind === "widget");
      const p = JSON.parse(JSON.stringify({ ...src, blobs: undefined })); delete p.id; p.name = "Création libre (sonde)"; p.clientId = o.clientId; p.orderId = null; p.themeId = null;
      return (await SC.store.save("projects", p)).id;
    }, oid);
    await openO();
    await page.selectOption("[data-link]", pid); await page.click("[data-link-go]"); await page.waitForTimeout(400);
    return (await S((p) => SC.store.get("projects", p).orderId, pid)) === oid || "non associée";
  });

  await check("Commande : suppression confirmée, créations liées conservées et détachées", async () => {
    const linked = await S((id) => SC.store.projectsOf("orderId", id).map((p) => p.id), oid);
    await openO();
    await page.click(".sheet [data-del]"); await page.waitForTimeout(200);
    await page.click(".sheet [data-yes]"); await page.waitForTimeout(500);
    const r = await S(([id, ids]) => ({ gone: !SC.store.get("orders", id), kept: ids.every((p) => SC.store.get("projects", p) && SC.store.get("projects", p).orderId == null) }), [oid, linked]);
    return (r.gone && r.kept && linked.length > 0) || { ...r, linked: linked.length };
  });

  await check("Client : préférences graphiques enregistrées ; recherche sans accents", async () => {
    await go("clients");
    await page.click(".page-actions [data-act='client.new']");
    await page.fill(".sheet [name=firstName]", "Sonde"); await page.fill(".sheet [name=lastName]", "Préférences");
    await page.fill(".sheet [name=prefs]", "Noir mat, accents cuivre");
    await page.click(".sheet [data-save]"); await page.waitForTimeout(500);
    const prefs = await S(() => (SC.store.state.clients.find((c) => c.name === "Sonde Préférences") || {}).prefs);
    await go("clients");
    await page.fill("[data-q]", "chloe"); await page.waitForTimeout(600);
    const shown = await S(() => [...document.querySelectorAll(".master-list .list-item .title")].map((e) => e.textContent).join("|"));
    return (prefs === "Noir mat, accents cuivre" && /Chlo/.test(shown) && !/Karim/.test(shown)) || { prefs, shown: shown.slice(0, 200) };
  });

  await check("Widget Studio : déplacer et redimensionner un calque sur l'aperçu", async () => {
    await go("widget-studio?new=1"); await page.click("[data-kind=composition]"); await page.waitForTimeout(400);
    const id = await S(() => SC.widgetStudio.state.spec.layers[SC.widgetStudio.state.spec.layers.length - 1].id);
    await S((id) => SC.widgetStudio.layers.select(id), id); await page.waitForTimeout(300);
    const box = page.locator(`[data-ov] [data-ly="${id}"]`).first();
    const b = await box.boundingBox();
    const before = await S((id) => ({ ...SC.widgetStudio.state.spec.layers.find((l) => l.id === id) }), id);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 12, b.y + b.height / 2 + 9, { steps: 5 }); await page.mouse.up();
    await page.waitForTimeout(200);
    const mid = await S((id) => ({ ...SC.widgetStudio.state.spec.layers.find((l) => l.id === id) }), id);
    const h = page.locator(`[data-ov] [data-ly="${id}"] [data-h=se]`).first(); const hb = await h.boundingBox();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down(); await page.mouse.move(hb.x + hb.width / 2 - 15, hb.y + hb.height / 2 - 6, { steps: 5 }); await page.mouse.up();
    await page.waitForTimeout(200);
    const after = await S((id) => ({ ...SC.widgetStudio.state.spec.layers.find((l) => l.id === id) }), id);
    return (mid.x !== before.x && mid.y !== before.y && after.w < mid.w) || { before, mid, after };
  });

  await check("Widget Studio : police, interlettrage et bordure enregistrés dans la spec", async () => {
    await go("widget-studio?new=1"); await page.click("[data-kind=text]"); await page.waitForTimeout(300);
    await page.selectOption("[data-k='style.font']", "serif");
    await setRange("[data-k='style.letterSpacing']", 2);
    await setRange("[data-k='style.borderWidth']", 2);
    await page.waitForTimeout(200);
    const st = await S(() => SC.widgetStudio.state.spec.style);
    return (st.font === "serif" && +st.letterSpacing === 2 && +st.borderWidth === 2) || { font: st.font, ls: st.letterSpacing, bw: st.borderWidth };
  });

  await check("Fonds : repères écran verrouillé et écran d'accueil sélectionnables", async () => {
    await go("wallpaper-studio?new=1"); await page.click("[data-tab=format]"); await page.waitForTimeout(200);
    const opts = await S(() => [...document.querySelectorAll("[data-guide] option")].map((o) => o.value));
    await page.selectOption("[data-guide]", "home"); await page.waitForTimeout(150);
    const g1 = await S(() => SC.wallpaperStudio.state.guide);
    await page.selectOption("[data-guide]", "lock"); await page.waitForTimeout(150);
    const g2 = await S(() => SC.wallpaperStudio.state.guide);
    return (opts.includes("lock") && opts.includes("home") && g1 === "home" && g2 === "lock") || { opts, g1, g2 };
  });

  await check("Plan CarPlay : trois niveaux distincts affichés", async () => {
    await go("layout?new=1");
    const t = await S(() => (document.querySelector(".levels") || {}).textContent || "");
    return (/Plan Studio/.test(t) && /Widgets WidgetKit/.test(t) && /Réglages iOS/.test(t) && /Il ne s.installe pas/.test(t)) || t.slice(0, 200);
  });

  await check("Modèles : recherche, filtre par catégorie et tri par nom", async () => {
    await go("templates");
    const total = await S(() => document.querySelectorAll(".tpl[data-id]").length);
    await page.fill("[data-q]", "météo"); await page.waitForTimeout(700);
    const q = await S(() => document.querySelectorAll(".tpl[data-id]").length);
    await page.fill("[data-q]", ""); await page.waitForTimeout(700);
    await page.selectOption("[data-sort]", "name"); await page.waitForTimeout(400);
    const names = await S(() => [...document.querySelectorAll(".tpl[data-id] h3, .tpl[data-id] .tpl-name, .tpl[data-id] b")].map((e) => e.textContent.trim()).filter(Boolean));
    const sorted = names.slice().sort((a, b) => a.localeCompare(b, "fr"));
    const cat = await S(() => { const b = document.querySelector("[data-cat='weather'], [data-cat][data-v='weather'], [data-seg=cat][data-v=weather]"); if (b) b.click(); return !!b; });
    await page.waitForTimeout(400);
    const nc = await S(() => document.querySelectorAll(".tpl[data-id]").length);
    return (q > 0 && q < total && names.length > 2 && JSON.stringify(names) === JSON.stringify(sorted) && (!cat || (nc > 0 && nc < total))) || { total, q, n: names.slice(0, 5), cat, nc };
  });

  await check("Modèles : utilisation rattachée à un client et une commande", async () => {
    await go("templates");
    await S(() => { const b = document.querySelector("[data-cat='all'], [data-seg=cat][data-v=all]"); if (b) b.click(); }); await page.waitForTimeout(300);
    const o = await S(() => { const o = SC.store.state.orders[0]; return { id: o.id, c: o.clientId }; });
    await page.click(".tpl[data-id=tpl-countdown]"); await page.waitForSelector(".tpl-detail");
    await page.selectOption("[data-client]", o.c); await page.waitForTimeout(150);
    await page.selectOption("[data-order]", o.id);
    await page.click("[data-use]"); await page.waitForTimeout(900);
    const p = await S(() => { const id = new URLSearchParams(location.hash.split("?")[1] || "").get("id"); const p = id && SC.store.get("projects", id); return p && { o: p.orderId, c: p.clientId, t: p.templateId }; });
    return (p && p.o === o.id && p.c === o.c && p.t === "tpl-countdown") || p;
  });

  await check("Exports : le PNG est présenté comme aperçu, jamais comme widget installable", async () => {
    await go("exports");
    const t = await S(() => document.body.textContent);
    return (/Un PNG ne s.installe pas comme widget/.test(t) && /Aperçu seulement/.test(t)) || "mention absente";
  });

  await check("Aucune fausse synchronisation (recherche dans le code et dans l'interface)", async () => {
    const dir = path.join(ROOT, "assets", "js"); let hits = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.js$/.test(e.name)) fs.readFileSync(p, "utf8").split("\n").forEach((l, i) => { if (/synchronis|synchro\b|sync(ed|ing)?\(|\bcloud sync/i.test(l)) hits.push(`${e.name}:${i + 1}`); }); });
    walk(dir);
    const ui = await S(() => /synchronis/i.test(document.body.textContent));
    return (hits.length === 0 && ui === false) || { hits, ui };
  });

  return res;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  if (!process.env.BASE) await ctx.route("http://studio.test/**", (route) => {
    const u = new URL(route.request().url()); const f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: "introuvable" });
    route.fulfill({ status: 200, body: fs.readFileSync(f), contentType: MIME[path.extname(f).toLowerCase()] || "application/octet-stream" });
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push("pageerror : " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/simulé/.test(m.text())) errs.push("console : " + m.text()); });
  await page.goto(BASE + "index.html"); await page.waitForSelector(".page"); await page.waitForTimeout(800);
  const res = await run({ page, S: (fn, a) => page.evaluate(fn, a) });
  console.log(res.map((r) => `${r[0] === "OK" ? "✔" : "✘"} ${r[1]}${r[2] ? " — " + r[2] : ""}`).join("\n"));
  console.log(`\n${res.filter((r) => r[0] === "OK").length}/${res.length} contrôles réussis`);
  console.log(errs.length ? "Erreurs JavaScript :\n" + errs.join("\n") : "Aucune erreur JavaScript");
  await browser.close();
  process.exit(res.every((r) => r[0] === "OK") && !errs.length ? 0 : 1);
})();
