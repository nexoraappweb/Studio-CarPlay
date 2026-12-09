/* Studio CarPlay — test de bout en bout (Playwright, Chromium).
   Usage : node tests/smoke.cjs  — le test sert lui-même les fichiers du projet (aucun serveur à lancer).
   Variables : BASE (adresse d'un serveur déjà lancé, ex. http://localhost:8765/ ; sinon fichiers servis par le test),
               OUT (dossier des téléchargements et captures), FIX (images de test). */
const { chromium, devices } = require("playwright");
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const BASE = process.env.BASE || "http://studio.test/";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };
/* Sans BASE, les requêtes vers http://studio.test/ sont servies depuis le dossier du projet (interception Playwright). */
async function serve(ctx) {
  if (process.env.BASE) return ctx;
  await ctx.route("http://studio.test/**", (route) => {
    const u = new URL(route.request().url());
    const f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: "introuvable" });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { "content-type": TYPES[path.extname(f).toLowerCase()] || "application/octet-stream" } });
  });
  return ctx;
}
const OUT = path.resolve(process.env.OUT || path.join(__dirname, "out"));
const FIX = path.resolve(process.env.FIX || path.join(__dirname, "fixtures"));
fs.mkdirSync(OUT, { recursive: true });

const results = [], errors = [];
let page;
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
async function step(name, fn) {
  const t = Date.now();
  try { await fn(); results.push(["✔", name, Date.now() - t]); }
  catch (e) {
    results.push(["✘", name + " — " + e.message.split("\n")[0], Date.now() - t]); await shot("ECHEC-" + name.replace(/\W+/g, "_").slice(0, 40));
    /* Après un échec, fermer les fenêtres restées ouvertes pour ne pas fausser les étapes suivantes. */
    for (let i = 0; i < 3; i++) await page.keyboard.press("Escape").catch(() => {});
  }
}
const S = (fn, arg) => page.evaluate(fn, arg);
const go = async (hash) => { await S((h) => (location.hash = h), hash); await page.waitForTimeout(450); await reveal(); };
const reveal = () => S(() => document.querySelectorAll("[data-reveal]").forEach((e) => e.classList.add("in")));
const shot = (n) => page.screenshot({ path: path.join(OUT, n + ".png") }).catch(() => {});
const count = (t) => S((t) => SC.store.state[t].length, t);
async function download(trigger, timeout = 15000) {
  const [d] = await Promise.all([page.waitForEvent("download", { timeout }), trigger()]);
  const p = path.join(OUT, d.suggestedFilename());
  await d.saveAs(p);
  return p;
}
async function choose(trigger, files) {
  const [fc] = await Promise.all([page.waitForEvent("filechooser", { timeout: 8000 }), trigger()]);
  await fc.setFiles(files.map((f) => (path.isAbsolute(f) ? f : path.join(FIX, f))));
}
const setRange = (sel, v) => S(([s, v]) => { const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }, [sel, String(v)]);
const menuItem = (label) => page.locator(".menu button", { hasText: label }).first().click();

function attach(p) {
  p.on("console", (m) => { if (m.type() === "error") errors.push(`[console] ${m.text()}`); });
  p.on("pageerror", (e) => errors.push(`[pageerror] ${e.message}`));
}

(async () => {
  const browser = await chromium.launch();

  /* ===== 1. Reprise des données de l'ancienne version ===== */
  {
    const ctx = await serve(await browser.newContext({ viewport: { width: 1440, height: 900 } }));
    page = await ctx.newPage(); attach(page);
    await step("Ancienne version : création de données (archive/index-v2.html)", async () => {
      await page.goto(BASE + "archive/index-v2.html");
      await page.waitForTimeout(1200);
      await S(async () => {
        CL.push(["Test Reprise", "BMW M2 · 2024", "reprise@example.com", "0600000000", "Widgets", 2, "Client repris de la v2"]);
        OR.push(["1099", CL.length - 1, "Widgets", 1, "8 déc.", "Widget heure rouge"]);
        await saveState();
        const c = document.createElement("canvas"); c.width = 320; c.height = 200; const x = c.getContext("2d"); x.fillStyle = "#c33"; x.fillRect(0, 0, 320, 200);
        const blob = await new Promise((r) => c.toBlob(r, "image/png"));
        await imSave({ id: "im_test", name: "inspiration-v2.png", blob, at: Date.now(), cl: CL.length - 1 });
      });
    });
    await step("Nouvelle version : reprise automatique des clients, commandes et images", async () => {
      await page.goto(BASE + "index.html");
      await page.waitForSelector(".page", { timeout: 15000 });
      await page.waitForTimeout(800);
      const r = await S(() => ({ src: SC.store.meta.initialized.source, c: SC.store.state.clients.map((c) => c.name), o: SC.store.state.orders.map((o) => o.number), a: SC.store.state.assets.map((a) => a.id) }));
      ok(r.src === "legacy", "source = " + r.src);
      ok(r.c.includes("Test Reprise"), "client repris absent");
      ok(r.o.includes(1099), "commande 1099 absente");
      ok(r.a.includes("a_legacy_im_test"), "image reprise absente");
    });
    await step("Ancienne base laissée intacte", async () => {
      const n = await S(() => new Promise((ok) => { const r = indexedDB.open("studio-carplay"); r.onsuccess = () => { const d = r.result; const t = d.transaction("kv").objectStore("kv").getAll(); t.onsuccess = () => { ok(t.result.length); d.close(); }; }; }));
      ok(n >= 1, "kv vide");
    });
    await ctx.close();
  }

  /* ===== 2. Parcours complet sur données de démonstration ===== */
  const ctx = await serve(await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }));
  page = await ctx.newPage(); attach(page);
  await page.goto(BASE + "index.html");
  await page.waitForSelector(".page", { timeout: 15000 });
  await page.waitForTimeout(600);

  await step("Démarrage : démonstration installée, vignettes générées", async () => {
    const r = await S(() => ({ src: SC.store.meta.initialized.source, c: SC.store.state.clients.length, o: SC.store.state.orders.length, p: SC.store.state.projects.length, thumbs: SC.store.state.projects.filter((p) => p.kind !== "layout" && !p.thumb).length }));
    ok(r.src === "demo" && r.c === 6 && r.o === 7 && r.p === 11, JSON.stringify(r));  // 6 créations + 1 fond iPhone + 1 thème + ses 3 widgets
    ok(r.thumbs === 0, r.thumbs + " vignettes manquantes");
  });

  await step("Toutes les pages s'affichent", async () => {
    for (const r of ["dashboard", "orders", "clients", "templates", "themes", "widget-studio", "wallpaper-studio", "layout", "previews", "exports", "deliveries", "library", "inspirations", "capabilities", "settings"]) {
      await go(r);
      const t = await S(() => ({ id: document.querySelector(".page").dataset.page, err: !!document.querySelector(".page > .empty .ic") && document.querySelector(".page").textContent.includes("n’a pas pu s’afficher") }));
      ok(t.id === r && !t.err, "page " + r);
    }
  });

  await step("Anciennes adresses redirigées (#commandes, #builder…)", async () => {
    await go("commandes"); ok((await S(() => document.querySelector(".page").dataset.page)) === "orders", "commandes");
    await go("builder"); ok((await S(() => document.querySelector(".page").dataset.page)) === "layout", "builder");
  });

  await step("Palette ⌘K : recherche et navigation", async () => {
    await go("dashboard");
    await page.keyboard.press("Control+k");
    await page.waitForSelector(".palette-input");
    await page.fill(".palette-input", "Lucas");
    await page.waitForTimeout(150);
    ok((await page.locator(".palette-item").count()) >= 1, "aucun résultat");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    ok(/clients|orders/.test(await S(() => location.hash)) || (await page.locator(".order-sheet").count()) > 0, "navigation palette");
    await page.keyboard.press("Escape");
  });

  /* Commandes */
  let newOrderId;
  await step("Commandes : création", async () => {
    await go("orders");
    const before = await count("orders");
    await page.click(".page-actions [data-act='order.new']");
    await page.waitForSelector(".order-form");
    await page.fill(".order-form [name=request]", "Widget compte à rebours pour le circuit");
    await page.fill(".order-form [name=dueDate]", "2026-12-20");
    await page.click(".sheet [data-save]");
    await page.waitForTimeout(400);
    ok((await count("orders")) === before + 1, "commande non créée");
    newOrderId = await S(() => SC.store.state.orders[0].id);
  });
  await step("Commandes : changement de statut (flèche et glisser-déposer)", async () => {
    await go("orders");
    await page.click(`.ocard[data-order="${newOrderId}"] [data-dir="1"]`);
    await page.waitForTimeout(300);
    ok((await S((id) => SC.store.get("orders", id).status, newOrderId)) === "etude", "flèche");
    await page.dragAndDrop(`.ocard[data-order="${newOrderId}"]`, `.kcol[data-status="creation"]`);
    await page.waitForTimeout(400);
    ok((await S((id) => SC.store.get("orders", id).status, newOrderId)) === "creation", "glisser-déposer");
    ok((await S((id) => SC.store.get("orders", id).history.length, newOrderId)) >= 3, "historique");
  });
  await step("Commandes : vue liste et filtre", async () => {
    await page.click("[data-seg=view][data-v=list]");
    await page.waitForTimeout(250);
    ok((await page.locator(".table tbody tr").count()) >= 8, "liste");
    await page.fill("[data-f=q]", "circuit");
    await page.waitForTimeout(500);
    ok((await page.locator(".table tbody tr").count()) >= 1, "filtre");
    await page.fill("[data-f=q]", "");
    await page.waitForTimeout(400);
    await page.click("[data-seg=view][data-v=board]");
  });
  let wid;
  await step("Commande → création d'un widget lié", async () => {
    await page.click(`.ocard[data-order="${newOrderId}"]`);
    await page.waitForSelector(".order-side");
    await page.click(".order-side [data-act='project.create'][data-kind=widget]");
    await page.waitForTimeout(700);
    ok((await S(() => location.hash)).startsWith("#widget-studio?id="), "pas d’ouverture du studio");
    wid = await S(() => SC.router.params().id);
    ok((await S((id) => SC.store.get("projects", id).orderId, wid)) === newOrderId, "widget non lié");
  });

  /* Widget Studio */
  await step("Widget Studio : contenu, réglages, annuler / rétablir", async () => {
    await reveal();
    await page.click("[data-kind=countdown]");
    await page.fill("[data-k='content.countdownTarget']", "2027-01-15");
    await page.fill("[data-k='content.eyebrow']", "Circuit");
    await page.locator("[data-k='content.eyebrow']").blur();
    await setRange("[data-k='style.primarySize']", 60);
    ok((await S(() => SC.widgetStudio.state.spec.style.primarySize)) === 60, "taille");
    await page.click("[data-act='ws.undo']");
    ok((await S(() => SC.widgetStudio.state.spec.style.primarySize)) !== 60, "annuler");
    await page.click("[data-act='ws.redo']");
    ok((await S(() => SC.widgetStudio.state.spec.style.primarySize)) === 60, "rétablir");
    await page.click("[data-set='style.hAlign'][data-v=center]");
    await page.click(".uni-dot >> nth=3");
    ok((await S(() => SC.widgetStudio.state.spec.content.kind)) === "countdown", "type");
  });
  await step("Widget Studio : contextes d'aperçu et lisibilité", async () => {
    for (const v of ["home", "tinted", "carplay", "all"]) { await page.click(`[data-seg=ctx][data-v=${v}]`); await page.waitForTimeout(120); }
    await page.click("[data-seg=app][data-v=light]");
    ok((await page.locator("canvas[data-ctx]").count()) === 3, "3 aperçus");
    ok((await page.locator("[data-checks] .check-row").count()) >= 3, "contrôles de contraste");
  });
  await step("Widget Studio : positionnement (marges, décalages, espacement) et réinitialisation", async () => {
    const W = () => S(() => ({ ...SC.widgetStudio.state.spec.style }));
    /* Rendu de référence, puis réglages : le dessin doit réellement changer */
    const png = () => S(async () => { const c = document.createElement("canvas"); await SC.widgetRender.render(c, SC.widgetStudio.state.spec, { context: "home", scale: 1, now: new Date(2026, 11, 8, 10, 9) }); return c.toDataURL(); });
    const ref = await png();
    await setRange("[data-k='style.inset']", 24);
    await setRange("[data-k='style.offsetX']", 10);
    await setRange("[data-k='style.offsetY']", -8);
    await setRange("[data-k='style.spacing']", 6);
    let st = await W();
    ok(st.inset === 24 && st.offsetX === 10 && st.offsetY === -8 && st.spacing === 6, "réglages : " + JSON.stringify(st));
    ok((await png()) !== ref, "le rendu ne tient pas compte du positionnement");
    await page.click("[data-act='ws.undo']");
    ok((await W()).spacing === 0, "annuler l’espacement");
    await page.click("[data-act='ws.recenter']");
    st = await W();
    ok(st.inset === 16 && st.offsetX === 0 && st.offsetY === 0 && st.spacing === 0, "réinitialisation : " + JSON.stringify(st));
    ok((await png()) === ref, "rendu réinitialisé différent du rendu d’origine");
    /* Valeur hors bornes (pack modifié à la main) : ramenée dans les limites, comme dans l'app iOS */
    const n = await S(() => SC.schema.normalizeWidget({ ...SC.widgetStudio.state.spec, style: { ...SC.widgetStudio.state.spec.style, offsetX: 90, inset: 2, spacing: -3 } }).style);
    ok(n.offsetX === 24 && n.inset === 8 && n.spacing === 0, "bornes : " + JSON.stringify(n));
    await setRange("[data-k='style.offsetX']", 6);
  });
  await step("Widget Studio : image d'arrière-plan importée", async () => {
    await page.click("[data-set='background.type'][data-v=image]");
    await choose(() => page.click("[data-img-import='background.imageAssetId']"), ["logo.png"]);
    await page.waitForTimeout(700);
    ok(!!(await S(() => SC.widgetStudio.state.spec.background.imageAssetId)), "image non associée");
  });
  await step("Widget Studio : calendrier, horloge et visuel plein cadre", async () => {
    await page.click("[data-kind=calendar]");
    ok((await S(() => SC.widgetStudio.state.spec.content.kind)) === "calendar", "calendrier");
    await page.click("[data-kind=analog]");
    await page.click("[data-set='content.dial'][data-v=numbers]");
    ok((await S(() => SC.widgetStudio.state.spec.content.dial)) === "numbers", "cadran");
    await page.check("[data-k='foreground.underlay']", { force: true });
    await page.waitForTimeout(250);
    await choose(() => page.click("[data-img-import='foreground.imageAssetId']"), ["vehicule.jpg"]);
    await page.waitForTimeout(800);
    await setRange("[data-k='foreground.dim']", 30);
    const r = await S(() => ({ refs: SC.pack.assetRefs(SC.widgetStudio.state.spec).length, dim: SC.widgetStudio.state.spec.foreground.dim }));
    ok(r.refs === 2 && Math.abs(r.dim - 0.3) < 0.01, "visuel plein cadre non inclus dans le pack : " + JSON.stringify(r));
    await page.uncheck("[data-k='foreground.underlay']", { force: true });
    ok((await S(() => SC.pack.assetRefs(SC.widgetStudio.state.spec).length)) === 1, "visuel désactivé encore inclus");
    await page.click("[data-kind=countdown]");
  });
  await step("Widget Studio : enregistrement (⌘S) et duplication", async () => {
    await page.keyboard.press("Control+s");
    await page.waitForTimeout(600);
    ok((await S((id) => SC.store.get("projects", id).data.spec.content.kind, wid)) === "countdown", "non enregistré");
    ok((await S((id) => SC.store.get("projects", id).data.spec.style.offsetX, wid)) === 6, "décalage horizontal non enregistré");
    const before = await count("projects");
    await page.click("[data-act='ws.duplicate']");
    await page.waitForTimeout(800);
    ok((await count("projects")) === before + 1, "duplication");
    ok((await S(() => SC.router.params().id)) !== wid, "copie non ouverte");
  });
  let packPath;
  await step("Widget Studio : export du pack .studiocarplay", async () => {
    await page.click("[data-act='ws.export']");
    packPath = await download(() => menuItem("Pack"));
    const j = JSON.parse(fs.readFileSync(packPath, "utf8"));
    ok(j.format === "studiocarplay.pack" && j.version === 1, "format");
    ok(j.designs.length === 1 && j.designs[0].spec.schema === "studiocarplay.widget/1", "design");
    ok(Object.keys(j.assets).length === 1, "image d’arrière-plan absente du pack");
    ok(j.designs[0].spec.style.offsetX === 6 && j.designs[0].spec.style.inset === 16, "positionnement absent du pack");
  });
  await step("Widget Studio : exports PNG iPhone et aperçu CarPlay", async () => {
    await page.click("[data-act='ws.export']");
    const a = await download(() => menuItem("PNG · iPhone"));
    await page.click("[data-act='ws.export']");
    const b = await download(() => menuItem("PNG · CarPlay"));
    ok(fs.statSync(a).size > 2000 && fs.statSync(b).size > 2000, "PNG vides");
  });
  await step("Widget Studio : ouvrir un autre widget", async () => {
    await page.click("[data-act='ws.open']");
    await page.waitForSelector(".sheet .pcard");
    await page.click(".sheet .pcard >> nth=2");
    await page.waitForTimeout(600);
    ok((await S(() => location.hash)).includes("widget-studio?id="), "ouverture");
  });
  await shot("widget-studio-edite");

  /* Fonds & visuels */
  await step("Fonds : import d'image, texte, déplacement, annuler", async () => {
    await go("wallpaper-studio?new=1");
    await page.waitForTimeout(400);
    await choose(() => page.click("[data-do=import]"), ["vehicule.jpg"]);
    await page.waitForTimeout(800);
    ok(!!(await S(() => SC.wallpaperStudio.state.data.imageAssetId)), "image");
    await setRange("[data-k=bri]", 130);
    await page.click("[data-tab=text]");
    await page.click("[data-add=txt]");
    await page.fill("textarea[data-k=t]", "BONNE ROUTE");
    await page.locator("textarea[data-k=t]").blur();
    await page.waitForTimeout(200);
    ok((await S(() => SC.wallpaperStudio.state.data.els[0].t)) === "BONNE ROUTE", "texte");
    const box = await page.locator("canvas[data-oc]").boundingBox();
    const x0 = await S(() => SC.wallpaperStudio.state.data.els[0].x);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 60, { steps: 6 }); await page.mouse.up();
    const x1 = await S(() => SC.wallpaperStudio.state.data.els[0].x);
    ok(x1 > x0, "déplacement");
    await page.click("[data-act='wp.undo']");
    ok(Math.abs((await S(() => SC.wallpaperStudio.state.data.els[0].x)) - x0) < 1, "annuler le déplacement");
    await page.click("[data-tab=shapes]"); await page.click("[data-add=glow]");
    await page.click("[data-tab=layers]");
    await page.click("[data-vis] >> nth=0");
    ok((await S(() => SC.wallpaperStudio.state.data.els.some((e) => e.hidden))) === true, "masquer un calque");
    await page.click("[data-tab=background]"); await page.click("[data-seg=bg][data-v=solid]");
  });
  await step("Fonds : enregistrement et exports PNG / JPG / PDF", async () => {
    await page.click("[data-act='wp.save']");
    await page.waitForTimeout(500);
    ok(!!(await S(() => SC.wallpaperStudio.state.id)), "non enregistré");
    for (const k of ["PNG", "JPG", "PDF"]) {
      await page.click("[data-act='wp.export']");
      const p = await download(() => menuItem(k));
      ok(fs.statSync(p).size > 5000, k + " vide");
      if (k === "PDF") ok(fs.readFileSync(p).slice(0, 5).toString() === "%PDF-", "PDF invalide");
    }
  });
  await step("Fonds : format carré de widget et envoi vers Widget Studio", async () => {
    await page.click("[data-tab=format]");
    await page.click("[data-fmt=widget-bg]");
    await page.waitForTimeout(500);
    ok((await S(() => SC.wallpaperStudio.state.data.w)) === 1024, "format");
    await page.click("[data-act='wp.preview']"); await page.waitForSelector(".wp-preview canvas"); await page.keyboard.press("Escape");
    await page.click("[data-act='wp.export']");
    await menuItem("Envoyer vers Widget Studio");
    await page.waitForTimeout(1200);
    ok((await S(() => location.hash)).startsWith("#widget-studio"), "navigation");
    ok((await S(() => SC.widgetStudio.state.spec.background.type)) === "image", "arrière-plan transmis");
  });

  /* Plan CarPlay */
  await step("Plan CarPlay : piles, réglages natifs, guide", async () => {
    await go("layout?new=1");
    await page.click(".src >> nth=0");
    await page.click(".chip[data-add] >> nth=1");
    await page.click("[data-target='1']");
    await page.click(".chip[data-add] >> nth=0");
    ok((await S(() => SC.store && document.querySelectorAll(".stack-col").length)) === 2, "2 piles");
    await page.click("[data-seg=visible][data-v='3']");
    await page.click("[data-seg=appearance][data-v=toujours-sombre]");
    await page.click("[data-app-add=Plans]"); await page.click("[data-app-add=Musique]");
    await page.click("[data-app-mv='1,-1']");
    await page.fill("[data-f=wallpaper]", "Fond Apple sombre");
    await page.locator("[data-f=wallpaper]").blur();
    await page.hover(".stack-col[data-stack='0'] .st-item >> nth=1");
    await page.click("[data-mv='0,1,-1']");
    await page.click("[data-act='ly.save']");
    await page.waitForTimeout(500);
    const d = await S(() => { const p = SC.store.state.projects.find((x) => x.kind === "layout" && x.name === "Plan CarPlay"); return p && p.data; });
    ok(d && d.visibleStacks === 3 && d.appearance === "toujours-sombre" && d.appOrder[0] === "Musique" && d.stacks[0].length === 2 && d.stacks[1].length === 1, JSON.stringify(d && { v: d.visibleStacks, a: d.appOrder, s: d.stacks.map((s) => s.length) }));
    await page.click("[data-act='ly.guide']");
    await page.waitForSelector(".guide-frame");
    const g = await download(() => page.click(".sheet [data-dl]"));
    const html = fs.readFileSync(g, "utf8");
    ok(html.includes("Pile 1") && html.includes("Toujours sombre") && html.includes("Fond Apple sombre"), "guide incomplet");
    await page.keyboard.press("Escape");
  });
  await step("Plan CarPlay : glisser-déposer entre piles", async () => {
    const before = await S(() => document.querySelectorAll(".stack-col")[2].querySelectorAll(".st-item").length);
    await page.dragAndDrop(".stack-col >> nth=0 >> .st-item >> nth=0", ".stack-col >> nth=2");
    await page.waitForTimeout(300);
    const after = await S(() => document.querySelectorAll(".stack-col")[2].querySelectorAll(".st-item").length);
    ok(after === before + 1, `pile 3 : ${before} → ${after}`);
  });
  await shot("plan-carplay");

  /* Aperçus */
  await step("Aperçus : contextes avec fond iPhone du studio", async () => {
    await go("previews?tab=contextes");
    const wp = await S(() => SC.store.state.projects.find((p) => p.kind === "wallpaper").id);
    await page.selectOption("[data-v=wallpaperId]", wp);
    await page.waitForTimeout(600);
    ok((await page.locator("canvas[data-pv]").count()) === 4, "4 contextes");
  });
  await step("Aperçus : comparaison et planche PNG", async () => {
    await page.click("[data-tab=comparer]");
    await page.click("[data-seg=cctx][data-v=carplay-light]");
    const p = await download(() => page.click("[data-act='pv.compareExport']"));
    ok(fs.statSync(p).size > 3000, "planche vide");
  });
  await step("Aperçus : mise en situation sur photo authentique", async () => {
    await page.click("[data-tab=situation]");
    await choose(() => page.click(".situ-side [data-act='pv.importPhoto']"), ["vehicule.jpg"]);
    await page.click(".sheet [data-k=vehicule]");
    await page.waitForTimeout(900);
    await reveal();
    ok((await page.locator("canvas[data-situ]").count()) === 1, "montage absent");
    const c = await page.locator("canvas[data-situ]").boundingBox();
    await page.mouse.click(c.x + c.width * 0.3, c.y + c.height * 0.4);
    await setRange("[data-size]", 30);
    const p = await download(() => page.click("[data-act='pv.situExport']"));
    ok(fs.statSync(p).size > 10000, "montage vide");
  });
  await shot("apercus-situation");
  await step("Aperçus : présentation plein écran", async () => {
    await page.click("[data-tab=presentation]");
    await page.click("[data-act='pv.deck']");
    await page.waitForSelector(".deck-slide");
    await page.waitForTimeout(400);
    await page.click(".deck [data-next]");
    await page.waitForTimeout(300);
    ok((await page.textContent(".deck-count")).startsWith("2 /"), "navigation");
    await shot("presentation");
    await page.click(".deck-nav [data-close]");
    await page.waitForTimeout(300);
  });

  /* Thèmes (collections de widgets assortis) */
  const pngSize = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  const zipList = (z) => execFileSync("python3", ["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);print('BAD' if z.testzip() else 'OK');print('\\n'.join(z.namelist()))", z]).toString();
  let themeId = null;
  await step("Thèmes : thème de démonstration et scènes de départ", async () => {
    await go("themes");
    const r = await S(() => {
      const t = SC.store.state.projects.filter((p) => p.kind === "theme"), W = t.length ? SC.themeEngine.widgets(t[0]) : [];
      return { n: t.length, w: W.length, own: W.every((w) => w.themeId === t[0].id), scenes: document.querySelectorAll(".th-scene").length, cards: document.querySelectorAll(".pcard").length };
    });
    ok(r.n === 1 && r.w === 3 && r.own && r.scenes === 5 && r.cards === 1, JSON.stringify(r));
  });
  await shot("themes-liste");
  await step("Thèmes : création depuis une scène, panorama, widget ajouté, enregistrement", async () => {
    await page.click(".th-scene >> nth=1");
    await page.waitForSelector("canvas[data-board]", { timeout: 15000 });
    ok((await S(() => location.hash)).includes("themes?draft=1"), "brouillon non ouvert");
    await page.click("[data-set='spread'][data-v='panorama']");
    await page.click("[data-act='th.addItem']"); await menuItem("Message");
    await page.waitForTimeout(500);
    await page.click("[data-act='th.save']");
    await page.waitForFunction(() => location.hash.includes("themes?id="), null, { timeout: 15000 });
    await page.waitForTimeout(500);
    const r = await S(() => {
      const id = SC.router.params().id, t = SC.store.get("projects", id), W = SC.themeEngine.widgets(t);
      return { id, spread: t.data.spread, on: t.data.items.filter((i) => i.on).length, w: W.length, fx: W.slice(0, 3).map((w) => w.data.spec.foreground.focusX), z: W[0].data.spec.foreground.zoom, own: W.every((w) => w.themeId === id), thumb: !!t.thumb, rights: t.data.product.rights, saved: !!document.querySelector(".th-w a.btn") };
    });
    themeId = r.id;
    ok(r.spread === "panorama" && r.on === 4 && r.w === 4 && r.own && r.thumb && r.saved && r.rights === "generee", JSON.stringify(r));
    ok(Math.abs(r.fx[0]) < 0.01 && Math.abs(r.fx[1] - 0.5) < 0.01 && Math.abs(r.fx[2] - 1) < 0.01 && r.z > 1, "cadrage panorama : " + JSON.stringify(r));
  });
  await shot("theme-editeur");
  await step("Thèmes : publication refusée tant que les droits ne sont pas vérifiés", async () => {
    await page.selectOption("[data-k='product.rights']", "inconnu");
    await page.waitForTimeout(300);
    await page.click("[data-set='product.status'][data-v='publie']");
    await page.waitForTimeout(200);
    ok((await S(() => SC.themes.state.data.product.status)) !== "publie", "publication acceptée malgré des droits inconnus");
    ok(await page.locator("[data-checks] .note.danger").count() >= 1, "point bloquant non signalé");
    await page.selectOption("[data-k='product.rights']", "generee");
    await page.waitForTimeout(300);
    await page.click("[data-set='product.status'][data-v='publie']");
    await page.waitForTimeout(200);
    ok((await S(() => SC.themes.state.data.product.status)) === "publie", "publication refusée");
    const oid = await S(() => SC.store.state.orders.find((o) => o.number === 1046).id);
    await page.selectOption("[data-meta='orderId']", oid);
    await page.click("[data-act='th.save']"); await page.waitForTimeout(800);
    const r = await S((id) => { const t = SC.store.get("projects", id); return { st: t.data.product.status, o: t.orderId, c: t.clientId, w: SC.themeEngine.widgets(t).every((w) => w.orderId === t.orderId) }; }, themeId);
    ok(r.st === "publie" && r.o === oid && r.c && r.w, JSON.stringify(r));
  });
  await step("Thèmes : kit de vente ZIP, pack, page de vente, couverture, visuel vertical", async () => {
    await page.click("[data-act='th.export']");
    const list = zipList(await download(() => menuItem("Kit de vente complet")));
    ok(list.startsWith("OK"), "ZIP corrompu");
    for (const re of [/pack\/theme-.*\.studiocarplay/, /vente\/couverture-1600x1000\.png/, /vente\/story-1080x1920\.png/, /vente\/page-de-vente\.html/, /widgets\/01-.*-iphone\.png/, /widgets\/04-.*-carplay\.png/, /LISEZ-MOI\.txt/]) ok(re.test(list), "kit : " + re + "\n" + list);
    await page.click("[data-act='th.export']");
    const j = JSON.parse(fs.readFileSync(await download(() => menuItem("Pack du thème")), "utf8"));
    ok(j.theme && j.theme.id === themeId && j.theme.designIds.length === 4 && j.designs.length === 4 && Object.keys(j.assets).length >= 1, "pack du thème : " + JSON.stringify(j.theme));
    ok(j.designs.every((d) => typeof d.spec.foreground.focusX === "number" && d.spec.foreground.zoom >= 1), "cadrage absent du pack");
    await page.click("[data-act='th.export']");
    const html = fs.readFileSync(await download(() => menuItem("Page de vente")), "utf8");
    const name = await S(() => SC.themes.state.name);
    ok(html.startsWith("<!DOCTYPE html>") && html.includes(name) && html.includes("marques d’Apple Inc.") && html.includes("data:image/"), "page de vente");
    await page.click("[data-act='th.export']");
    ok(pngSize(await download(() => menuItem("Couverture"))).join("x") === "1600x1000", "couverture");
    await page.click("[data-act='th.export']");
    ok(pngSize(await download(() => menuItem("Visuel vertical"))).join("x") === "1080x1920", "visuel vertical");
  });
  await step("Thèmes : retouche dans Widget Studio (cadrage, badge) conservée", async () => {
    await page.click(".th-w a.btn >> nth=0");
    await page.waitForFunction(() => location.hash.includes("widget-studio?id="), null, { timeout: 8000 });
    await page.waitForTimeout(700); await reveal();
    const wid = await S(() => SC.router.params().id);
    ok((await page.locator(`a.badge[href='#themes?id=${themeId}']`).count()) === 1, "badge du thème absent");
    ok((await page.locator("[data-k='foreground.focusX']").count()) === 1 && (await page.locator("[data-k='foreground.zoom']").count()) === 1, "réglages de cadrage absents");
    await setRange("[data-k='foreground.focusX']", 20);
    await page.click("[data-act='ws.save']"); await page.waitForTimeout(600);
    const fx = () => S((id) => SC.store.get("projects", id).data.spec.foreground.focusX, wid);
    ok(Math.abs((await fx()) - 0.2) < 0.01, "cadrage non enregistré");
    await page.click(`a.badge[href='#themes?id=${themeId}']`);
    await page.waitForSelector("canvas[data-board]", { timeout: 10000 });
    await page.click("[data-set='textMode'][data-v='light']");
    await page.click("[data-act='th.save']");
    await page.waitForSelector(".sheet [data-yes]");
    await page.click(".sheet [data-close]");
    await page.waitForTimeout(900);
    ok(Math.abs((await fx()) - 0.2) < 0.01, "retouche remplacée malgré « Annuler »");
    ok((await S((id) => SC.store.get("projects", id).data.textMode, themeId)) === "light", "thème non enregistré");
  });
  await shot("theme-retouche");

  /* Exports */
  await step("Exports : pack, PNG, historique", async () => {
    await go("exports");
    const before = await count("exports");
    await download(() => page.click("[data-x=pack] >> nth=0"));
    await page.waitForTimeout(300);
    await download(() => page.click("[data-x=png] >> nth=0"));
    await page.waitForTimeout(300);
    ok((await count("exports")) === before + 2, "historique non alimenté");
  });

  await step("Exports : filtre Thèmes, kit et page de vente", async () => {
    await page.click("[data-fk=theme]");
    await page.waitForTimeout(300);
    ok((await page.locator("[data-x=tkit]").count()) === 2, "thèmes non listés");
    const before = await count("exports");
    ok(zipList(await download(() => page.click("[data-x=tkit] >> nth=0"))).startsWith("OK"), "kit corrompu");
    await page.waitForTimeout(300);
    await download(() => page.click("[data-x=tpage] >> nth=0"));
    await page.waitForTimeout(300);
    ok((await count("exports")) === before + 2, "historique non alimenté");
  });

  /* Livraisons */
  await step("Livraisons : vérifications, guide, archive ZIP, livrée", async () => {
    const oid = await S(() => SC.store.state.orders.find((o) => o.number === 1046).id);
    await go("deliveries?id=" + oid);
    for (const k of ["files", "previews", "guide", "ios", "limits"]) { await page.check(`[data-ck=${k}]`); await page.waitForTimeout(150); }
    ok(await S((id) => Object.values(SC.store.get("orders", id).checklist).filter(Boolean).length === 5, oid), "checklist");
    await page.click("[data-act='dl.guide']");
    await page.waitForSelector(".guide-frame");
    await page.keyboard.press("Escape");
    await page.waitForSelector(".guide-frame", { state: "detached" });
    const z = await download(() => page.click("[data-act='dl.zip']"), 40000).catch(async (e) => { throw new Error(e.message.split("\n")[0] + " · étape : " + (await S(() => (document.querySelector("[data-progress]") || {}).textContent))); });
    const list = execFileSync("python3", ["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);bad=z.testzip();print('BAD' if bad else 'OK');print('\\n'.join(z.namelist()))", z]).toString();
    ok(list.startsWith("OK"), "ZIP corrompu");
    ok(/guide-installation\.html/.test(list) && /widgets\/widgets-cmd-1046\.studiocarplay/.test(list) && /apercus\/.*carplay\.png/.test(list), "contenu ZIP :\n" + list);
    const inner = JSON.parse(execFileSync("python3", ["-c", "import sys,zipfile,json;z=zipfile.ZipFile(sys.argv[1]);n=[x for x in z.namelist() if x.endswith('.studiocarplay')][0];j=json.loads(z.read(n));print(json.dumps({'theme':j.get('theme'),'ids':[d['id'] for d in j['designs']]}))", z]).toString());
    ok(inner.theme && inner.theme.id === themeId && inner.theme.designIds.length === 4 && inner.theme.designIds.every((id) => inner.ids.includes(id)) && inner.ids.length > 4, "thème absent de la livraison : " + JSON.stringify(inner));
    await page.click("[data-act='dl.done']");
    await page.waitForTimeout(400);
    ok((await S((id) => SC.store.get("orders", id).status, oid)) === "livree", "statut livrée");
  });
  await shot("livraison");

  /* Créations, univers, ressources */
  await step("Créations : filtres, renommer, dupliquer, supprimer", async () => {
    await go("library");
    await page.click("[data-fk=widget]");
    const n = await page.locator(".pcard").count();
    ok(n === (await S(() => SC.store.state.projects.filter((p) => p.kind === "widget").length)), "filtre widgets");
    await page.locator(".pcard").first().hover();
    await page.click(".pcard-more >> nth=0");
    await menuItem("Renommer");
    await page.fill(".sheet [data-v]", "Widget renommé");
    await page.click(".sheet [data-yes]");
    await page.waitForTimeout(400);
    ok(await S(() => SC.store.state.projects.some((p) => p.name === "Widget renommé")), "renommer");
    const before = await count("projects");
    await page.locator(".pcard").first().hover();
    await page.click(".pcard-more >> nth=0"); await menuItem("Dupliquer"); await page.waitForTimeout(400);
    ok((await count("projects")) === before + 1, "dupliquer");
    await page.locator(".pcard").first().hover();
    await page.click(".pcard-more >> nth=0"); await menuItem("Supprimer");
    await page.click(".sheet [data-yes]"); await page.waitForTimeout(400);
    ok((await count("projects")) === before, "supprimer");
  });
  await step("Créations : import d'un pack .studiocarplay", async () => {
    const before = await count("projects");
    await choose(() => page.click("[data-act='pack.import']"), [packPath]);
    await page.waitForTimeout(1000);
    ok((await count("projects")) === before + 1, "pack non importé");
  });
  await step("Thèmes : dupliquer et supprimer (widgets compris)", async () => {
    await go("themes");
    const before = await count("projects");
    const card = (id) => page.locator(".pcard", { has: page.locator(`[data-act='th.menu'][data-id='${id}']`) });
    await card(themeId).hover();
    await page.click(`[data-act='th.menu'][data-id='${themeId}']`);
    await menuItem("Dupliquer"); await page.waitForTimeout(1500);
    ok((await count("projects")) === before + 5, "duplication : " + ((await count("projects")) - before));
    const copy = await S(() => { const t = SC.store.state.projects.find((p) => p.kind === "theme" && / \(copie\)$/.test(p.name)); return { id: t.id, st: t.data.product.status, w: SC.themeEngine.widgets(t).every((w) => w.themeId === t.id) }; });
    ok(copy.st === "brouillon" && copy.w, JSON.stringify(copy));
    await card(copy.id).hover();
    await page.click(`[data-act='th.menu'][data-id='${copy.id}']`);
    await menuItem("Supprimer"); await page.click(".sheet [data-yes]"); await page.waitForTimeout(800);
    ok((await count("projects")) === before, "suppression : " + ((await count("projects")) - before));
  });
  await step("Univers : création", async () => {
    await go("library?tab=univers");
    await page.click(".page-actions [data-act='universe.edit']");
    await page.fill(".uf [name=name]", "Bleu glacier");
    await page.fill(".uf [name=accent]", "#6CB6FF");
    await page.click(".sheet [data-ok]");
    await page.waitForTimeout(300);
    ok(await S(() => SC.store.state.universes.some((u) => u.name === "Bleu glacier")), "univers");
  });
  await step("Univers : 10 univers demandés, éditeur complet, application sans changer la structure", async () => {
    const names = await S(() => SC.store.state.universes.map((u) => u.name));
    ok(["Noël", "Hiver", "Été", "Luxe", "Minimaliste", "Sport", "Gaming", "Élégant", "Coloré", "Personnalisé"].every((n) => names.includes(n)), "univers demandés : " + names.join(","));
    await go("library?tab=univers");
    ok((await page.$$eval("canvas[data-uprev]", (c) => c.length)) === names.length, "aperçu par univers");
    await page.click("[data-act='universe.edit'][data-id='u-gaming']");
    await page.selectOption(".uni-editor [name=font]", "serif");
    await page.$eval(".uni-editor [name=shadowBlur]", (r) => { r.value = "12"; r.dispatchEvent(new Event("input", { bubbles: true })); });
    await page.click(".sheet [data-ok]"); await page.waitForTimeout(300);
    ok(await S(() => { const u = SC.store.get("universes", "u-gaming"); return u.font === "serif" && u.shadowBlur === 12 && u.borderWidth === 2; }), "édition de l’univers (police, flou, bordure conservée)");
    const r = await S(() => {
      const S2 = SC.schema, sp = S2.newWidgetSpec({ content: { kind: "composition" } });
      const geo = (s) => s.layers.map((l) => [l.type, l.x, l.y, l.w, l.h, l.text || ""].join(":")).join("|");
      const out = S2.applyUniverse(sp, SC.store.get("universes", "u-noel"));
      return { same: geo(sp) === geo(out), kind: out.content.kind, accent: out.style.accentColor, font: out.style.font };
    });
    ok(r.same && r.kind === "composition" && r.accent === "#E63946" && r.font === "serif", "application : " + JSON.stringify(r));
  });
  await step("Créations : statut, archivage, tris", async () => {
    await go("library");
    const id = await page.$eval(".pcard", (n) => n.dataset.id);
    await S((id) => SC.projects.setStatus(id, "validated"), id);
    await S(async (id) => { await SC.projects.archive(id, true); SC.router.refresh(); }, id); await page.waitForTimeout(300);
    ok(!(await page.$(`.pcard[data-id="${id}"]`)), "archivée masquée des créations actives");
    await page.click("[data-seg=arch][data-v=archived]"); await page.waitForTimeout(250);
    ok(!!(await page.$(`.pcard[data-id="${id}"]`)), "visible dans « Archivées »");
    await page.click("[data-seg=arch][data-v=all]"); await page.waitForTimeout(250);
    await page.selectOption("[data-fst]", "validated"); await page.waitForTimeout(250);
    ok((await page.$$eval(".pcard", (n) => n.length)) >= 1, "filtre par statut");
    await page.selectOption("[data-fst]", ""); await page.selectOption("[data-fs]", "name"); await page.waitForTimeout(250);
    const ns = await page.$$eval(".pcard .pcard-name", (n) => n.map((x) => x.textContent));
    ok(ns.every((v, i) => !i || ns[i - 1].localeCompare(v, "fr") <= 0), "tri par nom");
    await S((id) => SC.projects.archive(id, false), id);
    ok(await S((id) => { const p = SC.store.get("projects", id); return p.status === "validated" && !p.archived; }, id), "statut conservé, désarchivée");
    await page.click("[data-seg=arch][data-v=active]").catch(() => {}); await page.selectOption("[data-fs]", "recent").catch(() => {});
  });
  await step("Ressources : import", async () => {
    await go("library?tab=ressources");
    await choose(() => page.click(".page-actions [data-act='resource.import']"), ["logo.png"]);
    await page.waitForTimeout(500);
    ok((await page.locator(".asset").count()) >= 1, "ressource");
  });

  /* Inspirations */
  await step("Inspirations : import, fiche, modification, suppression", async () => {
    await go("inspirations");
    const before = await count("assets");
    await choose(() => page.click(".page-actions [data-act='insp.import']"), ["style.webp", "vehicule.jpg"]);
    await page.waitForTimeout(700);
    ok((await count("assets")) === before + 2, "import");
    await reveal();
    await page.click(".insp >> nth=0");
    await page.waitForSelector(".asset-form");
    await page.fill(".asset-form [name=name]", "Référence client");
    await page.selectOption(".asset-form [name=tag]", "vehicule");
    await page.click(".sheet [data-save]");
    await page.waitForTimeout(300);
    ok(await S(() => SC.store.state.assets.some((a) => a.name === "Référence client" && a.tag === "vehicule")), "modification");
    await page.click("[data-tag=vehicule]");
    await reveal();
    await page.click(".insp >> nth=0");
    await page.click(".sheet [data-del]");
    await page.click(".sheet [data-yes]");
    await page.waitForTimeout(300);
    ok((await count("assets")) === before + 1, "suppression");
  });
  await step("Inspirations : nouvelle création sur une copie de l’image", async () => {
    const iid = await S(() => (SC.store.state.assets.find((x) => x.kind === "inspiration" && x.blob) || {}).id);
    ok(!!iid, "inspiration disponible");
    const tagBefore = await S((id) => SC.store.get("assets", id).tag, iid);
    await go("inspirations");
    await page.click('[data-tag=""]'); await page.waitForTimeout(300); await reveal();
    await page.click(`.insp[data-id="${iid}"]`); await page.waitForSelector(".asset-form");
    await page.click('.asset-form [data-use="wallpaper"]'); await page.waitForTimeout(1200);
    const r = await S((iid) => { const id = new URLSearchParams(location.hash.split("?")[1]).get("id"); const p = SC.store.get("projects", id); const a = p && SC.store.get("assets", p.data.imageAssetId); const o = SC.store.get("assets", iid); return { page: location.hash.split("?")[0], copy: !!a && a.id !== iid && a.sourceAssetId === iid, origKind: o.kind, origTag: o.tag }; }, iid);
    ok(r.page === "#wallpaper-studio" && r.copy && r.origKind === "inspiration" && r.origTag === tagBefore, "copie, original intact : " + JSON.stringify(r));
  });

  /* Modèles */
  await step("Modèles : fiche et utilisation", async () => {
    await go("templates");
    await page.click(".tpl[data-id=tpl-countdown]");
    await page.waitForSelector(".tpl-detail");
    const before = await count("projects");
    await page.click(".sheet [data-use]");
    await page.waitForTimeout(800);
    /* un brouillon non enregistré est conservé dans Créations avant d'ouvrir le nouveau widget */
    ok((await count("projects")) >= before + 1 && (await S(() => location.hash)).startsWith("#widget-studio?id="), "modèle non utilisé");
    ok((await S(() => SC.widgetStudio.state.spec.content.kind)) === "countdown", "spec du modèle");
    await go("templates");
    await page.click(".tpl[data-id=tpl-iphone-wallpaper]");
    await page.click(".sheet [data-use]");
    await page.waitForTimeout(800);
    ok((await S(() => location.hash)).startsWith("#wallpaper-studio?id="), "modèle fond");
  });

  /* Clients */
  await step("Clients : création, profil CarPlay, notes", async () => {
    await go("clients");
    await page.click(".page-actions [data-act='client.new']");
    await page.fill(".sheet [name=firstName]", "Nora");
    await page.fill(".sheet [name=lastName]", "Test");
    await page.fill(".sheet [name=email]", "nora@example.com");
    await page.fill(".sheet [name=ios]", "26.2");
    await page.selectOption(".sheet [name=touch]", "oui");
    await page.selectOption(".sheet [name=unit]", "android");
    await page.selectOption(".sheet [name=res]", "1024x600");
    await page.click(".sheet [data-save]");
    await page.waitForTimeout(500);
    const id = await S(() => (SC.store.state.clients.find((c) => c.name === "Nora Test") || {}).id);
    ok(!!id, "client non créé");
    await go("clients?id=" + id);
    await page.fill("[data-notes]", "Préfère le noir et l’or");
    await page.waitForTimeout(900);
    ok((await S((id) => SC.store.get("clients", id).notes, id)) === "Préfère le noir et l’or", "notes");
  });

  await step("Clients : fond d'autoradio et livraison sur clé USB", async () => {
    const id = await S(() => SC.store.state.clients.find((c) => c.name === "Nora Test").id);
    const oid = await S(async (cid) => (await SC.store.save("orders", { number: 2001, clientId: cid, service: "usb", status: "terminee", request: "Fond d’autoradio", checklist: {}, history: [] })).id, id);
    await go("clients?id=" + id);
    await S(() => SC.router.refresh()); await page.waitForTimeout(400);
    ok(/Autoradio Android/.test(await page.textContent(".page")), "diagnostic autoradio");
    await page.click("a[href*='format=usb-1024x600']");
    await page.waitForTimeout(900);
    const d = await S(() => ({ w: SC.wallpaperStudio.state.data.w, h: SC.wallpaperStudio.state.data.h, fmt: SC.wallpaperStudio.state.data.fmt, order: SC.wallpaperStudio.state.orderId }));
    ok(d.w === 1024 && d.h === 600 && d.fmt === "usb-1024x600" && d.order === oid, "format autoradio : " + JSON.stringify(d));
    await page.click("[data-act='wp.save']");
    await page.waitForTimeout(700);
    await go("deliveries?id=" + oid);
    ok((await page.locator("[data-ck=usb]").count()) === 1, "vérification clé USB absente");
    const z = await download(() => page.click("[data-act='dl.zip']"));
    const list = execFileSync("python3", ["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);print('BAD' if z.testzip() else 'OK');print('\\n'.join(z.namelist()));t=[n for n in z.namelist() if n.endswith('LISEZ-MOI-USB.txt')];print(z.read(t[0]).decode('utf-8') if t else '')", z]).toString();
    ok(list.startsWith("OK"), "ZIP corrompu");
    ok(/cle-usb\/LISEZ-MOI-USB\.txt/.test(list) && /cle-usb\/.*-1024x600\.png/.test(list) && /cle-usb\/.*-1024x600\.jpg/.test(list), "contenu clé USB :\n" + list);
    ok(/ne modifie pas CarPlay/.test(list) && /1024 × 600/.test(list), "mode d’emploi USB");
  });

  /* Capacités */
  await step("Capacités Apple : groupes et sources", async () => {
    await go("capabilities");
    ok((await page.locator(".cap-group").count()) === 6, "6 groupes");
    ok((await page.locator(".cap-group .ref-link").count()) >= 8, "sources");
  });

  /* Réglages : sauvegarde, effacement, restauration, démonstration */
  let backup;
  /* ===== Nouveautés 3.3 (stockage, commandes, clients, calques, exports, modèles, fonds, plans) ===== */
  await step("3.3 Tableau de bord : indicateurs calculés depuis les données", async () => {
    await go("dashboard");
    const r = await S(() => {
      const labels = [...document.querySelectorAll("a.stat")].map((a) => a.getAttribute("aria-label") || "");
      const val = (l) => { const s = labels.find((x) => x.startsWith(l + " :")); return s == null ? null : Number(s.split(":").pop().trim()); };
      const O = SC.store.state.orders;
      return { total: val("Commandes au total"), o: O.length, clients: val("Clients"), c: SC.store.state.clients.length,
        livrees: val("Livrées"), l: O.filter((o) => o.status === "livree").length, valid: val("En attente de validation"), v: O.filter((o) => o.status === "validation").length, n: labels.length };
    });
    ok(r.n === 8 && r.total === r.o && r.clients === r.c && r.livrees === r.l && r.valid === r.v, JSON.stringify(r));
  });

  await step("3.3 Commandes : filtres statut et client, tri, notes internes, récapitulatif conservé", async () => {
    await go("orders");
    await page.click("[data-seg=view][data-v=list]");
    await page.selectOption("[data-f=status]", "creation"); await page.waitForTimeout(300);
    const nStatus = await S(() => document.querySelectorAll("tr[data-act='order.open']").length);
    ok(nStatus === (await S(() => SC.store.state.orders.filter((o) => o.status === "creation").length)), "filtre statut : " + nStatus);
    await page.selectOption("[data-f=status]", "");
    const cid = await S(() => SC.store.state.orders.find((o) => o.clientId).clientId);
    await page.selectOption("[data-f=client]", cid); await page.waitForTimeout(300);
    const nClient = await S(() => document.querySelectorAll("tr[data-act='order.open']").length);
    ok(nClient === (await S((c) => SC.store.state.orders.filter((o) => o.clientId === c).length, cid)) && nClient > 0, "filtre client : " + nClient);
    await page.click("[data-reset-filters]"); await page.waitForTimeout(300);
    const sorts = await S(() => [...document.querySelectorAll("[data-f=sort] option")].map((o) => o.value));
    ok(sorts.length >= 3, "tris : " + sorts.join(","));
    for (const s of sorts) { await page.selectOption("[data-f=sort]", s); await page.waitForTimeout(150); }
    ok((await S(() => document.querySelectorAll("tr[data-act='order.open']").length)) === (await count("orders")), "toutes les commandes après tri");
    const oid = await S(() => SC.store.state.orders.find((o) => o.number === 1046).id);
    const openO = async () => { await go("orders"); await page.click(`tr[data-act='order.open'][data-id="${oid}"]`); await page.waitForSelector(".order-form"); };
    await openO();
    await page.fill(".order-form [name=notes]", "Note interne de test");
    await page.click(".sheet [data-save]"); await page.waitForTimeout(400);
    ok((await S((id) => SC.store.get("orders", id).notes, oid)) === "Note interne de test", "notes internes");
    await openO();
    await page.waitForSelector(".order-side [data-act='order.recap']");
    await page.click(".order-side [data-act='order.recap']");
    await page.waitForSelector(".guide-frame");
    const before = await count("exports");
    const f = await download(() => page.click(".sheet [data-dl]"));
    const html = fs.readFileSync(f, "utf8");
    ok(html.includes("CMD-1046") && !html.includes("Note interne de test"), "récapitulatif (numéro présent, notes internes absentes)");
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape"); await page.waitForTimeout(200); await page.keyboard.press("Escape"); await page.waitForTimeout(200);
    const x = await S(() => { const e = SC.store.state.exports.filter((r) => r.filename === "recapitulatif-cmd-1046.html").sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]; return e && { orderId: e.orderId, blob: e.blob instanceof Blob, kept: e.kept }; });
    ok((await count("exports")) === before + 1 && x && x.orderId === oid && x.blob && x.kept, "récapitulatif non conservé dans les exports : " + JSON.stringify(x));
  });

  await step("3.3 Clients : doublon détecté avant enregistrement, historique", async () => {
    await go("clients");
    const before = await count("clients");
    const existing = await S(() => SC.store.state.clients.find((c) => c.email).email);
    await page.click(".page-actions [data-act='client.new']");
    await page.fill(".sheet [name=firstName]", "Homonyme");
    await page.fill(".sheet [name=lastName]", "Essai");
    await page.fill(".sheet [name=email]", existing.toUpperCase());
    await page.click(".sheet [data-save]");
    await page.waitForTimeout(400);
    ok((await page.locator(".sheet h2, .sheet .sheet-title, .sheet header").filter({ hasText: "Client déjà enregistré" }).count()) >= 1, "doublon non signalé");
    await page.locator(".sheet [data-close]", { hasText: "Ouvrir la fiche existante" }).click();
    await page.waitForTimeout(500);
    ok((await count("clients")) === before, "fiche créée malgré le doublon");
    ok((await S(() => location.hash)).includes("clients?id="), "fiche existante non ouverte");
    ok((await page.locator("section.card", { hasText: "Historique" }).count()) >= 1, "historique du client absent");
  });

  await step("3.3 Widget Studio : météo et batterie sans valeur inventée, calques complets", async () => {
    await go("widget-studio?new=1"); await page.waitForTimeout(300);
    await page.click("[data-kind=weather]"); await page.waitForTimeout(300);
    const w = await S(() => ({ kind: SC.widgetStudio.state.spec.content.kind, n: SC.widgetStudio.state.spec.layers.length, types: SC.widgetStudio.state.spec.layers.map((l) => l.type), sample: SC.widgetStudio.state.sample }));
    ok(w.kind === "weather" && w.types.includes("weather") && w.sample === false, JSON.stringify(w));
    ok(!/"(temperature|temp|level|value)"\s*:\s*-?\d/.test(await S(() => JSON.stringify(SC.widgetStudio.state.spec))), "valeur météo enregistrée dans la spécification");
    await page.click("[data-kind=battery]"); await page.waitForTimeout(300);
    ok((await S(() => SC.widgetStudio.state.spec.layers.some((l) => l.type === "battery"))), "calque batterie");
    await page.click("[data-kind=composition]"); await page.waitForTimeout(300);
    const n0 = await S(() => SC.widgetStudio.state.spec.layers.length);
    await page.click("[data-ly-add]"); await menuItem("Texte"); await page.waitForTimeout(200);
    ok((await S(() => SC.widgetStudio.state.spec.layers.length)) === n0 + 1, "ajout de calque");
    await page.click("[data-ly-do=dup]"); await page.waitForTimeout(200);
    ok((await S(() => SC.widgetStudio.state.spec.layers.length)) === n0 + 2, "duplication de calque");
    await page.click("[data-ly-do=rename]");
    await page.fill(".sheet [data-v]", "Titre principal"); await page.click(".sheet [data-yes]"); await page.waitForTimeout(200);
    const sel = await S(() => SC.widgetStudio.state.sel);
    ok((await S((id) => SC.widgetStudio.state.spec.layers.find((l) => l.id === id).name, sel)) === "Titre principal", "renommer");
    const idx = () => S((id) => SC.widgetStudio.state.spec.layers.findIndex((l) => l.id === id), sel);
    const i0 = await idx();
    await page.click("[data-ly-do=down]"); await page.waitForTimeout(150);
    ok((await idx()) === i0 - 1, "ordre des calques");
    await page.click(`[data-ly-vis="${sel}"]`); await page.click(`[data-ly-lock="${sel}"]`); await page.waitForTimeout(150);
    const l = await S((id) => SC.widgetStudio.state.spec.layers.find((x) => x.id === id), sel);
    ok(l.hidden === true && l.locked === true, "masquer / verrouiller");
    await page.click(`[data-ly-pick="${sel}"]`).catch(() => {});
    await page.click("[data-ly-do=del]"); await page.waitForTimeout(200);
    ok((await S(() => SC.widgetStudio.state.spec.layers.length)) === n0 + 1, "suppression de calque");
    await setRange("[data-k='style.shadowBlur']", 6).catch(() => {});
    await page.click("[data-act='ws.save']"); await page.waitForTimeout(500);
    const saved = await S(() => { const p = SC.store.get("projects", SC.widgetStudio.state.id); return p && { kind: p.data.spec.content.kind, n: p.data.spec.layers.length }; });
    ok(saved && saved.kind === "composition" && saved.n === n0 + 1, "calques non enregistrés : " + JSON.stringify(saved));
  });

  await step("3.3 Exports : JSON, WebP, vérification, fichier conservé et retéléchargé", async () => {
    await go("exports");
    await page.click("[data-fk=widget]"); await page.waitForTimeout(300);
    const j = await download(() => page.click("[data-x=json] >> nth=0"));
    const cfg = JSON.parse(fs.readFileSync(j, "utf8"));
    ok(cfg.format && (cfg.spec || cfg.data), "JSON de configuration");
    await page.waitForTimeout(300);
    const wp = await download(() => page.click("[data-x=wwebp] >> nth=0"));
    const b = fs.readFileSync(wp);
    ok(b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP", "fichier WebP invalide");
    await page.waitForTimeout(500);
    const x = await S(() => { const e = SC.store.state.exports.find((r) => r.format === "WEBP"); return e && { id: e.id, kept: e.kept, size: e.size, blob: e.blob instanceof Blob, check: e.check && e.check.ok }; });
    ok(x && x.kept && x.blob && x.check === true, "export WebP non conservé ou non vérifié : " + JSON.stringify(x));
    await go("exports");
    const again = await download(() => page.click(`[data-act='exports.redownload'][data-id="${x.id}"]`));
    ok(fs.statSync(again).size === x.size, "retéléchargement différent du fichier d’origine");
  });

  await step("3.3 Modèles : enregistrer une création comme modèle, dupliquer, supprimer", async () => {
    const pid = await S(() => SC.store.state.projects.find((p) => p.kind === "widget").id);
    const before = await count("templates");
    await S((id) => SC.projects.saveAsTemplate(id), pid);
    await page.waitForSelector(".sheet [data-n]");
    await page.fill(".sheet [data-n]", "Modèle de test 3.3");
    await page.click(".sheet [data-ok]"); await page.waitForTimeout(500);
    const t = await S(() => SC.store.state.templates.find((x) => x.name === "Modèle de test 3.3"));
    ok((await count("templates")) === before + 1 && t, "modèle non enregistré");
    await go("templates");
    await page.click(`[data-act='template.menu'][data-id="${t.id}"]`); await menuItem("Dupliquer"); await page.waitForTimeout(500);
    ok((await count("templates")) === before + 2, "duplication du modèle");
    await go("templates");
    await page.click(`[data-act='template.menu'][data-id="${t.id}"]`); await menuItem("Supprimer");
    await page.click(".sheet [data-yes]"); await page.waitForTimeout(500);
    ok((await count("templates")) === before + 1 && !(await S((id) => !!SC.store.get("templates", id), t.id)), "suppression du modèle");
    ok(await S((id) => !!SC.store.get("projects", id), pid), "la création d’origine ne doit pas être touchée");
  });

  await step("3.3 Fonds : filtre prédéfini, dégradé, logo en calque, calque renommé", async () => {
    await go("wallpaper-studio?new=1"); await page.waitForTimeout(400);
    await page.click("[data-tab=image]");
    await choose(() => page.click("[data-do=import]"), ["vehicule.jpg"]); await page.waitForTimeout(800);
    await page.click("[data-filter=bw]"); await page.waitForTimeout(200);
    ok((await S(() => SC.wallpaperStudio.state.data.gray)) === 100, "filtre noir et blanc");
    await page.click("[data-tab=background]"); await page.click("[data-seg=bg][data-v=gradient]"); await page.waitForTimeout(200);
    ok((await S(() => SC.wallpaperStudio.state.data.bgMode)) === "gradient", "dégradé");
    await page.click("[data-tab=shapes]");
    await choose(() => page.click("[data-do=addimg]"), ["logo.png"]); await page.waitForTimeout(800);
    const el = await S(() => { const d = SC.wallpaperStudio.state.data; return d.els[d.els.length - 1]; });
    ok(el && el.k === "img" && !!el.assetId, "logo non ajouté en calque");
    await page.fill("[data-k=name]", "Logo client"); await page.locator("[data-k=name]").blur(); await page.waitForTimeout(200);
    await page.click("[data-act='wp.save']"); await page.waitForTimeout(600);
    const d = await S(() => SC.store.get("projects", SC.wallpaperStudio.state.id).data);
    ok(d.gray === 100 && d.bgMode === "gradient" && d.els.some((e) => e.k === "img" && e.name === "Logo client"), "fond non enregistré : " + JSON.stringify({ g: d.gray, bg: d.bgMode, n: d.els.map((e) => e.name) }));
  });

  await step("3.3 Plan CarPlay : remarques, recommandations, récapitulatif sans notes internes", async () => {
    await go("layout?new=1"); await page.waitForTimeout(300);
    await page.click(".src >> nth=0");
    await page.fill("[data-f=notes]", "Remarque pour le client 3.3"); await page.locator("[data-f=notes]").blur();
    await page.fill("[data-f=internal]", "Secret interne 3.3"); await page.locator("[data-f=internal]").blur();
    await page.waitForTimeout(200);
    ok((await page.locator("[data-reco] > *").count()) >= 1, "aucune recommandation");
    await page.click("[data-act='ly.recap']");
    await page.waitForSelector(".guide-frame");
    const f = await download(() => page.click(".sheet [data-dl]"));
    const html = fs.readFileSync(f, "utf8");
    ok(html.includes("Remarque pour le client 3.3") && !html.includes("Secret interne 3.3"), "récapitulatif du plan");
    await page.keyboard.press("Escape");
    ok((await S(() => SC.store.state.projects.find((p) => p.kind === "layout" && p.data.internal === "Secret interne 3.3"))) != null, "notes internes non enregistrées");
  });

  await step("3.3 Stockage : contrôle d’intégrité et réparation sans suppression", async () => {
    const oid = await S(async () => { const o = SC.store.state.orders[SC.store.state.orders.length - 1]; o.clientId = "c_introuvable"; await SC.store.save("orders", o, { touch: false }); return o.id; });
    const n = { o: await count("orders"), c: await count("clients"), p: await count("projects") };
    await go("settings");
    await page.click("[data-act='data.check']"); await page.waitForTimeout(300);
    ok((await page.locator("[data-integrity-out]").innerText()).includes("client introuvable"), "référence cassée non détectée");
    await page.click("[data-act='data.repair']"); await page.waitForTimeout(500);
    ok((await S((id) => SC.store.get("orders", id).clientId, oid)) === null, "référence non détachée");
    ok((await count("orders")) === n.o && (await count("clients")) === n.c && (await count("projects")) === n.p, "la réparation a supprimé des données");
  });

  await step("Réglages : enregistrement", async () => {
    await go("settings");
    await page.fill("[data-form=app] [name=appLink]", "https://testflight.apple.com/join/EXEMPLE");
    await page.click("[data-save=app]");
    await page.waitForTimeout(300);
    ok((await S(() => SC.store.settings().appLink)).includes("testflight"), "réglage");
  });
  await step("Réglages : sauvegarde, tout effacer, restauration", async () => {
    const before = await S(() => ({ c: SC.store.state.clients.length, p: SC.store.state.projects.length, a: SC.store.state.assets.length }));
    backup = await download(() => page.click("[data-act='data.backup']"));
    ok(JSON.parse(fs.readFileSync(backup, "utf8")).format === "studiocarplay.backup", "sauvegarde");
    await go("settings");
    await page.click("[data-act='data.wipe']");
    const safety = await download(() => page.click(".sheet [data-yes]"));
    ok(/securite-avant-effacement/.test(path.basename(safety)) && JSON.parse(fs.readFileSync(safety, "utf8")).counts.clients === before.c, "sauvegarde de sécurité avant effacement");
    await page.waitForTimeout(600);
    ok((await count("clients")) === 0 && (await count("universes")) === (await S(() => SC.schema.UNIVERSES.length)), "effacement (univers prédéfinis réinstallés)");
    await go("settings");
    await choose(() => page.click("[data-act='data.restore']"), [backup]);
    await page.click(".sheet [data-yes]"); await page.waitForTimeout(1500);
    const after = await S(() => ({ c: SC.store.state.clients.length, p: SC.store.state.projects.length, a: SC.store.state.assets.length }));
    ok(JSON.stringify(after) === JSON.stringify(before), JSON.stringify({ before, after }));
    ok(await S(() => SC.store.state.assets.every((a) => a.blob instanceof Blob)), "images restaurées");
  });
  await step("Réglages : réinstaller la démonstration", async () => {
    await go("settings");
    await page.click("[data-act='data.demo']"); await page.click(".sheet [data-yes]"); await page.waitForTimeout(1200);
    ok((await count("clients")) === 6 && (await count("orders")) === 7, "démonstration");
  });
  await step("Persistance après rechargement", async () => {
    await go("clients");
    await page.reload(); await page.waitForSelector(".page"); await page.waitForTimeout(600);
    ok((await count("clients")) === 6, "données perdues au rechargement");
  });

  /* ===== 3. Mobile ===== */
  const m = await serve(await browser.newContext({ ...devices["iPhone 14"] }));
  page = await m.newPage(); attach(page);
  await page.goto(BASE + "index.html"); await page.waitForSelector(".page"); await page.waitForTimeout(800);
  await step("Mobile : barre d'onglets, menu, éditeur", async () => {
    ok(await page.locator(".tabbar .tab").first().isVisible(), "barre d’onglets");
    await reveal(); await shot("mobile-dashboard");
    await page.click(".tabbar [data-act='ui.menu']");
    await page.waitForSelector(".sheet .nav-link");
    await page.click(".sheet .nav-link[href='#deliveries']");
    await page.waitForTimeout(600);
    ok((await S(() => location.hash)) === "#deliveries", "menu");
    await go("widget-studio"); await shot("mobile-widget-studio");
    await go("orders"); await shot("mobile-orders");
    await go("wallpaper-studio"); await shot("mobile-wallpaper");
    const overflow = await S(() => document.documentElement.scrollWidth > innerWidth + 1);
    ok(!overflow, "débordement horizontal");
    await go("themes"); await shot("mobile-themes");
    ok(!(await S(() => document.documentElement.scrollWidth > innerWidth + 1)), "débordement horizontal (thèmes)");
    await go("themes?id=" + (await S(() => SC.store.state.projects.find((p) => p.kind === "theme").id)));
    await page.waitForSelector("canvas[data-board]", { timeout: 10000 }); await page.waitForTimeout(500); await shot("mobile-theme-editeur");
    ok(!(await S(() => document.documentElement.scrollWidth > innerWidth + 1)), "débordement horizontal (éditeur de thème)");
  });
  await m.close();

  /* ===== 4. Navigateur sans stockage local (navigation privée stricte) ===== */
  const nm = await serve(await browser.newContext());
  await nm.addInitScript(() => { Object.defineProperty(window, "indexedDB", { get() { throw new Error("IndexedDB indisponible (test)"); } }); });
  page = await nm.newPage(); attach(page);
  await page.goto(BASE + "index.html"); await page.waitForSelector(".page"); await page.waitForTimeout(800);
  await step("Stockage de secours en mémoire : signalé sur chaque écran", async () => {
    ok((await S(() => SC.store.mode)) === "memory", "mode : " + (await S(() => SC.store.mode)));
    for (const r of ["dashboard", "widget-studio", "settings"]) {
      await go(r);
      ok(await page.locator(".mem-banner").first().isVisible(), "bandeau absent sur " + r);
    }
    ok(/temporaire/i.test(await page.locator(".storage-pill").innerText()), "indication dans la barre latérale");
  });
  await nm.close();

  await browser.close();
  const pass = results.filter((r) => r[0] === "✔").length;
  console.log(results.map((r) => `${r[0]} ${r[1]} (${r[2]} ms)`).join("\n"));
  console.log(`\n${pass}/${results.length} étapes réussies`);
  console.log(errors.length ? "Erreurs console :\n" + [...new Set(errors)].join("\n") : "Aucune erreur JavaScript");
  process.exit(pass === results.length && !errors.length ? 0 : 1);
})();
