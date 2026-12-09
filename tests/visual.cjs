/* Studio CarPlay — audit visuel automatique (Playwright, Chromium).
   Usage : node tests/visual.cjs            (le test sert lui-même les fichiers du projet)
   Variables : BASE (serveur déjà lancé), OUT (dossier des captures, défaut tests/out/visual),
               VIEWPORTS (ex. "390,1440"), ROUTES (ex. "dashboard,themes").
   Pour chaque page et chaque largeur d'écran : capture pleine page et mesures :
     - débordement horizontal de la page ;
     - élément qui sort de son conteneur (carte, panneau, section…) ou qui y est coupé ;
     - chevauchement de commandes (boutons, champs, liens) ;
     - image ou canvas déformé (proportions affichées ≠ proportions réelles) ;
     - texte tronqué (« … ») ou coupé ;
     - zone de clic trop petite sur écran tactile (< 32 px) ;
     - contraste du texte insuffisant (WCAG AA : 4,5:1, ou 3:1 pour un grand texte) sur fond uni ;
     - commande ou champ sans nom accessible.
   Une passe « clavier » vérifie ensuite l'ordre de tabulation, l'indicateur de focus visible,
   et la fermeture des fenêtres par Échap avec retour du focus.
   Le rapport (rapport.json, rapport.md) liste chaque constat avec un sélecteur lisible. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");

const ROOT = path.resolve(__dirname, "..");
const BASE = process.env.BASE || "http://studio.test/";
const OUT = path.resolve(process.env.OUT || path.join(__dirname, "out", "visual"));
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };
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

const ALL_VIEWPORTS = {
  375: { width: 375, height: 667, isMobile: true, hasTouch: true, deviceScaleFactor: 1, label: "Petit iPhone (375)" },
  390: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1, label: "iPhone (390)" },
  430: { width: 430, height: 932, isMobile: true, hasTouch: true, deviceScaleFactor: 1, label: "Grand iPhone (430)" },
  768: { width: 768, height: 1024, isMobile: true, hasTouch: true, deviceScaleFactor: 1, label: "Tablette (768)" },
  820: { width: 820, height: 1180, isMobile: true, hasTouch: true, deviceScaleFactor: 1, label: "Tablette (820)" },
  1024: { width: 1024, height: 768, isMobile: false, hasTouch: false, deviceScaleFactor: 1, label: "Petit portable (1024)" },
  1280: { width: 1280, height: 800, isMobile: false, hasTouch: false, deviceScaleFactor: 1, label: "Portable (1280)" },
  1440: { width: 1440, height: 900, isMobile: false, hasTouch: false, deviceScaleFactor: 1, label: "Ordinateur (1440)" },
  1920: { width: 1920, height: 1080, isMobile: false, hasTouch: false, deviceScaleFactor: 1, label: "Grand écran (1920)" },
};
const VP = (process.env.VIEWPORTS ? process.env.VIEWPORTS.split(",") : Object.keys(ALL_VIEWPORTS)).map((k) => [k, ALL_VIEWPORTS[k]]);

/* Pages et éditeurs ; les identifiants viennent des données de démonstration. */
const ROUTES = [
  ["dashboard", () => "dashboard"],
  ["orders", () => "orders"],
  ["order-detail", (ids) => "orders?id=" + ids.order],
  ["clients", (ids) => "clients?id=" + ids.client],
  ["templates", () => "templates"],
  ["themes", () => "themes"],
  ["theme-editor", (ids) => "themes?id=" + ids.theme],
  ["widget-studio", (ids) => "widget-studio?id=" + ids.widget],
  ["wallpaper-studio", (ids) => "wallpaper-studio?id=" + ids.wallpaper],
  ["layout", () => "layout"],
  ["previews", () => "previews"],
  ["exports", () => "exports"],
  ["deliveries", (ids) => "deliveries?id=" + ids.delivery],
  ["library", () => "library"],
  ["library-univers", () => "library?tab=univers"],
  /* Fenêtres : ouvertes après la navigation, mesurées, puis fermées. */
  ["universe-editor", () => "library?tab=univers", (p) => p.click('[data-act="universe.edit"][data-id="u-noel"]')],
  ["template-detail", () => "templates", (p) => p.click('.tpl[data-id="tpl-weather"]')],
  ["inspirations", () => "inspirations"],
  ["capabilities", () => "capabilities"],
  ["settings", () => "settings"],
].filter(([k]) => !process.env.ROUTES || process.env.ROUTES.split(",").includes(k));

/* Mesures exécutées dans la page. */
function measure() {
  const out = [];
  const vw = document.documentElement.clientWidth;
  const name = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += "#" + el.id;
    const cls = [...el.classList].filter((c) => !/^(in|on|active|show)$/.test(c)).slice(0, 3);
    if (cls.length) s += "." + cls.join(".");
    for (const a of ["data-act", "data-k", "data-set", "data-page", "data-x"]) if (el.hasAttribute(a)) { s += `[${a}=${el.getAttribute(a)}]`; break; }
    const t = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    return t ? `${s} « ${t} »` : s;
  };
  const path = (el) => { const p = []; let e = el; for (let i = 0; e && i < 3 && e !== document.body; i++, e = e.parentElement) p.unshift(name(e).split(" « ")[0]); return p.join(" > "); };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) return false;
    return !el.closest("[hidden], .sr-only, [aria-hidden='true'] *");
  };
  const add = (type, el, detail) => out.push({ type, el: name(el), path: path(el), detail });
  const fixedUp = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === "fixed" || p === "sticky") return true; } return false; };
  const inScrollX = (el) => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (/(auto|scroll)/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1) return true; } return false; };

  // 1. Débordement horizontal de la page
  const sw = document.documentElement.scrollWidth;
  if (sw > vw + 1) {
    const wide = [...document.querySelectorAll("body *")].filter((e) => visible(e) && e.getBoundingClientRect().right > vw + 1 && !inScrollX(e));
    const top = wide.filter((e) => !wide.includes(e.parentElement)).slice(0, 6);
    add("page-overflow", document.documentElement, `largeur ${sw}px pour ${vw}px · ${top.map((e) => name(e) + " (" + Math.round(e.getBoundingClientRect().right) + "px)").join(" ; ")}`);
  }

  // Conteneur de référence : ancêtre « boîte » le plus proche
  const BOX = ".card, .panel, .pcard, .sheet, .modal, .insp-sec, .list-item, .kpi, .stat, .ed-stage, .ed-inspector, .ed-bar, .editor, .page-head, .toolbar, section, aside, .th-w, .th-slot, .th-scene, .tpl-card, .menu, .field, .tabbar, .sidebar, .dl-box, .note";
  const scrolls = (e) => { const cs = getComputedStyle(e); return /(auto|scroll)/.test(cs.overflowX + cs.overflow); };
  const clips = (e) => { const cs = getComputedStyle(e); return /(hidden|clip)/.test(cs.overflowX + cs.overflow); };
  const leaves = [...document.querySelectorAll("img, canvas, video, button, input, select, textarea, a.btn, .badge, h1, h2, h3, h4, p, label > span, .chip, figcaption, b, strong, small, .tiny, .small")].filter(visible);
  for (const el of leaves) {
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1) { if (!inScrollX(el)) add("hors-ecran", el, `bord droit ${Math.round(r.right)}px > ${vw}px`); continue; }
    let box = el.parentElement;
    while (box && box !== document.body && !box.matches(BOX)) { if (scrolls(box)) break; box = box.parentElement; }
    if (!box || box === document.body || scrolls(box)) continue;
    const b = box.getBoundingClientRect();
    const dx = Math.max(b.left - r.left, r.right - b.right), dy = Math.max(b.top - r.top, r.bottom - b.bottom);
    if (dx > 1.5 || dy > 1.5) {
      // élément volontairement en débord (pastille, bouton flottant) : position absolue/fixe ignorée
      const pos = getComputedStyle(el).position;
      if (pos === "absolute" || pos === "fixed") continue;
      add(clips(box) ? "coupe" : "deborde", el, `${dx > 1.5 ? "horizontal " + Math.round(dx) + "px" : ""}${dy > 1.5 ? " vertical " + Math.round(dy) + "px" : ""} hors de ${name(box).split(" « ")[0]}`);
    }
  }

  // 2. Images et canvas déformés
  for (const img of document.querySelectorAll("img")) {
    if (!visible(img) || !img.naturalWidth) continue;
    const cs = getComputedStyle(img), r = img.getBoundingClientRect();
    if (cs.objectFit !== "fill") continue;
    const nr = img.naturalWidth / img.naturalHeight, rr = r.width / r.height;
    if (Math.abs(nr / rr - 1) > 0.02) add("image-deformee", img, `réelle ${nr.toFixed(2)} · affichée ${rr.toFixed(2)}`);
  }
  for (const c of document.querySelectorAll("canvas")) {
    if (!visible(c) || !c.width || !c.height) continue;
    const r = c.getBoundingClientRect(), cs = getComputedStyle(c);
    if (cs.objectFit !== "fill") continue;
    const nr = c.width / c.height, rr = r.width / r.height;
    if (Math.abs(nr / rr - 1) > 0.02) add("canvas-deforme", c, `réel ${nr.toFixed(2)} · affiché ${rr.toFixed(2)} (${c.width}×${c.height} → ${Math.round(r.width)}×${Math.round(r.height)})`);
  }

  // 3. Textes tronqués ou coupés
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el) || el.children.length > 2) continue;
    const txt = (el.textContent || "").trim();
    if (!txt) continue;
    const cs = getComputedStyle(el);
    /* Troncature volontaire (points de suspension ou nombre de lignes limité) dont le texte complet reste accessible
       par une infobulle (title) ou une étiquette accessible : signalée à part, à titre d'information. */
    const full = el.closest("[title], [aria-label]");
    const fullTxt = full ? (full.getAttribute("title") || full.getAttribute("aria-label") || "") : "";
    const covered = fullTxt && fullTxt.replace(/\s+/g, " ").includes(txt.replace(/\s+/g, " ").slice(0, 40));
    if (el.scrollWidth > el.clientWidth + 1 && /(hidden|clip)/.test(cs.overflowX + cs.overflow) && !/(INPUT|TEXTAREA|SELECT)/.test(el.tagName)) {
      add(cs.textOverflow === "ellipsis" ? (covered ? "tronque-info" : "texte-tronque") : "texte-coupe", el, `${el.scrollWidth}px pour ${el.clientWidth}px`);
    }
    if (+cs.webkitLineClamp > 0 && el.scrollHeight > el.clientHeight + 2) add(covered ? "tronque-info" : "texte-tronque", el, `limité à ${cs.webkitLineClamp} ligne(s)`);
  }

  // 3 bis. Accessibilité : chaque commande et chaque champ visibles ont un nom lisible par un lecteur d'écran
  for (const el of document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, [role=button], [tabindex='0']")) {
    if (!visible(el)) continue;
    const id = el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    const lab = el.closest("label");
    const name = (el.getAttribute("aria-label") || "").trim() || (el.getAttribute("aria-labelledby") ? "x" : "") || (el.getAttribute("title") || "").trim()
      || (id ? id.textContent.trim() : "") || (lab ? lab.textContent.trim() : "")
      || (/INPUT|SELECT|TEXTAREA/.test(el.tagName) ? "" : (el.textContent || "").trim())
      || (el.tagName === "INPUT" && /^(button|submit)$/.test(el.type) ? el.value : "");
    if (!name) add("sans-nom-accessible", el, el.tagName.toLowerCase() + (el.type ? "[" + el.type + "]" : ""));
  }

  // 3 ter. Contraste du texte (WCAG 2.x, niveau AA) sur fond uni ; les fonds en dégradé ou en image sont ignorés.
  const rgb = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(",").map((x) => parseFloat(x)); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== "none") return null;
      const c = rgb(cs.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    let col = { r: 10, g: 10, b: 12, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) col = over(layers[i], col);
    return col;
  };
  const seen = new Set();
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el) || el.closest("canvas, svg, .uni-swatch, .swatch, [disabled], .sheet-backdrop-ignore")) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (!own) continue;
    const cs = getComputedStyle(el);
    let fg = rgb(cs.color);
    if (!fg) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
    if (op < 0.98) continue; /* transition en cours ou élément volontairement estompé : non mesuré */
    const bg = bgOf(el);
    if (!bg) continue;
    fg = over(fg, bg);
    const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    if (ratio + 0.005 < need) {
      const k = name(el).split(" « ")[0] + "|" + cs.color;
      if (seen.has(k)) continue; seen.add(k);
      add("contraste-faible", el, `${ratio.toFixed(2)}:1 (requis ${need}:1) · ${cs.color} sur rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)}) · ${size}px`);
    }
  }

  // 4. Commandes qui se chevauchent
  const ctrls = [...document.querySelectorAll("button, a.btn, input:not([type=hidden]), select, textarea, .nav-link, .tab")].filter((e) => visible(e) && !e.closest(".menu, .toast") && !fixedUp(e));
  const R = ctrls.map((e) => e.getBoundingClientRect());
  for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) {
    const a = R[i], b = R[j];
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 2 && h > 2 && !ctrls[i].contains(ctrls[j]) && !ctrls[j].contains(ctrls[i])) {
      // éléments d'une même étiquette (case + texte) ou couches volontaires ignorés
      if (ctrls[i].closest("label") && ctrls[i].closest("label") === ctrls[j].closest("label")) continue;
      add("chevauchement", ctrls[i], `avec ${name(ctrls[j])} (${Math.round(w)}×${Math.round(h)} px)`);
    }
  }

  // 5. Zones de clic trop petites (écran tactile)
  if (matchMedia("(pointer: coarse)").matches) {
    for (const e of ctrls) {
      if (e.matches("input[type=checkbox], input[type=radio], input[type=range], input[type=color]")) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 32 || r.height < 32) add("cible-petite", e, `${Math.round(r.width)}×${Math.round(r.height)} px`);
    }
  }
  // 6. Fin de page masquée par la barre d'onglets fixe (mobile)
  const bar = document.querySelector(".tabbar");
  if (bar && visible(bar) && getComputedStyle(bar).position === "fixed") {
    const pageEl = document.querySelector(".page");
    if (pageEl) {
      const last = [...pageEl.querySelectorAll("*")].filter(visible).reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom + scrollY), 0);
      const docH = document.documentElement.scrollHeight, barH = bar.getBoundingClientRect().height;
      if (last > docH - barH + 1) add("sous-tabbar", pageEl, `fin du contenu à ${Math.round(last)}px, zone visible jusqu'à ${Math.round(docH - barH)}px`);
    }
  }
  return out;
}

(async () => {
  const browser = await chromium.launch();
  const report = [], jsErrors = [];
  let ids = null;
  for (const [key, vp] of VP) {
    const ctx = await serve(await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor, reducedMotion: "reduce", locale: "fr-FR", timezoneId: "Europe/Paris" }));
    const page = await ctx.newPage();
    page.on("pageerror", (e) => jsErrors.push(`[${key}] ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") jsErrors.push(`[${key}] ${m.text()}`); });
    await page.goto(BASE + "index.html");
    await page.waitForSelector(".page", { timeout: 15000 });
    await page.waitForTimeout(900);
    ids = await page.evaluate(() => {
      const P = SC.store.state.projects, O = SC.store.state.orders;
      return {
        order: O[0] && O[0].id, client: SC.store.state.clients[0] && SC.store.state.clients[0].id,
        theme: (P.find((p) => p.kind === "theme") || {}).id, widget: (P.find((p) => p.kind === "widget" && !p.themeId) || {}).id,
        wallpaper: (P.find((p) => p.kind === "wallpaper") || {}).id, delivery: (O.find((o) => o.number === 1046) || O[0] || {}).id,
      };
    });
    for (const [rk, fn] of ROUTES) {
      const hash = fn(ids);
      await page.evaluate((h) => (location.hash = h), hash);
      await page.waitForTimeout(700);
      await page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach((e) => e.classList.add("in")));
      await page.waitForTimeout(250);
      const opener = ROUTES.find(([k]) => k === rk)[2];
      if (opener) { await page.evaluate(() => scrollTo(0, 0)); await opener(page); await page.waitForSelector(".sheet", { timeout: 5000 }); await page.waitForTimeout(450); }
      const found = await page.evaluate(measure);
      const file = `${rk}-${key}.png`;
      await page.screenshot({ path: path.join(OUT, file), fullPage: !opener });
      report.push({ route: rk, hash, viewport: key, file, issues: found });
      if (opener) { await page.keyboard.press("Escape"); await page.waitForTimeout(350); }
    }
    await ctx.close();
  }
  /* Passe clavier (1440 px) : tabulation, focus visible, nom accessible, Échap et retour du focus. */
  const kctx = await serve(await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "fr-FR", reducedMotion: "reduce" }));
  const kp = await kctx.newPage();
  kp.on("pageerror", (e) => jsErrors.push(`[clavier] ${e.message}`));
  await kp.goto(BASE + "index.html");
  await kp.waitForSelector(".page", { timeout: 15000 });
  await kp.waitForTimeout(800);
  const keyboard = [];
  for (const [rk, hash] of [["dashboard", "dashboard"], ["orders", "orders"], ["templates", "templates"], ["widget-studio", "widget-studio?id=" + ids.widget], ["library-univers", "library?tab=univers"], ["settings", "settings"]]) {
    await kp.evaluate((h) => (location.hash = h), hash);
    await kp.waitForTimeout(700);
    await kp.evaluate(() => { document.activeElement && document.activeElement.blur(); document.body.focus(); scrollTo(0, 0); });
    const steps = [];
    for (let i = 0; i < 30; i++) {
      await kp.keyboard.press("Tab");
      steps.push(await kp.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return { none: true };
        const cs = getComputedStyle(el), r = el.getBoundingClientRect();
        const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== "none");
        const label = (el.getAttribute("aria-label") || el.getAttribute("title") || (el.labels && el.labels[0] && el.labels[0].textContent) || el.closest("label")?.textContent || el.textContent || el.value || "").trim().replace(/\s+/g, " ").slice(0, 40);
        return { tag: el.tagName.toLowerCase(), label, ring, visible: r.width > 0 && r.height > 0 };
      }));
    }
    const reached = steps.filter((x) => !x.none);
    keyboard.push({ route: rk, reached: reached.length, noRing: reached.filter((x) => !x.ring).map((x) => `${x.tag} « ${x.label} »`), noName: reached.filter((x) => !x.label).map((x) => x.tag), hidden: reached.filter((x) => !x.visible).length });
  }
  /* Échap ferme la fenêtre et rend le focus au bouton qui l'a ouverte. */
  await kp.evaluate(() => (location.hash = "library?tab=univers")); await kp.waitForTimeout(700);
  await kp.focus('[data-act="universe.edit"][data-id="u-hiver"]'); await kp.keyboard.press("Enter"); await kp.waitForTimeout(400);
  const opened = await kp.evaluate(() => !!document.querySelector(".sheet") && document.querySelector(".sheet").contains(document.activeElement));
  await kp.keyboard.press("Escape"); await kp.waitForTimeout(400);
  const back = await kp.evaluate(() => !document.querySelector(".sheet") && document.activeElement && document.activeElement.matches('[data-act="universe.edit"][data-id="u-hiver"]'));
  keyboard.push({ route: "fenêtre (univers)", reached: 0, noRing: [], noName: [], hidden: 0, modal: { focusInside: opened, escapeRestores: back } });
  await kctx.close();

  /* Centrage mesuré sur les pixels du rendu widget (moteur web, identique en géométrie à DesignRenderer.swift) :
     boîte englobante du texte dessiné, comparée au centre du widget de 170 pt. */
  const pctx = await serve(await browser.newContext({ viewport: { width: 980, height: 300 }, deviceScaleFactor: 1, locale: "fr-FR", reducedMotion: "reduce" }));
  const pp = await pctx.newPage();
  await pp.goto(BASE + "index.html");
  await pp.waitForSelector(".page", { timeout: 15000 });
  const centering = await pp.evaluate(async () => {
    const base = (over) => SC.schema.normalizeWidget(SC.schema.newWidgetSpec({ content: { kind: "text", eyebrow: "", primary: "Bonne route", secondary: "" },
      style: { hAlign: "center", vAlign: "center", decoration: "none", textColor: "#FFFFFF", primarySize: 30, ...over }, background: { type: "solid", color1: "#000000" } }));
    const K = 4, cases = [
      ["Centré", {}, 0, 0], ["Décalé de +10 pt / −8 pt", { offsetX: 10, offsetY: -8 }, 10, -8],
      ["Gauche, marges 16 pt", { hAlign: "leading" }, null, 0], ["Gauche, marges 28 pt", { hAlign: "leading", inset: 28 }, null, 0],
    ];
    const out = [];
    for (const [label, over, ex, ey] of cases) {
      const c = document.createElement("canvas");
      await SC.widgetRender.render(c, base(over), { context: "home", scale: K });
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (d[i] > 140 && d[i + 1] > 140 && d[i + 2] > 140) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      const cx = (x0 + x1) / 2 / K - 85, cy = (y0 + y1) / 2 / K - 85, left = x0 / K;
      out.push({ label, dx: +cx.toFixed(2), dy: +cy.toFixed(2), left: +left.toFixed(2), ex, ey, inset: over.inset || 16, url: c.toDataURL() });
    }
    return out;
  });
  await pp.setContent(`<body style="margin:0;background:#0b0b0d;color:#ddd;font:13px -apple-system,sans-serif;display:flex;gap:18px;padding:18px">${centering.map((r) => `<figure style="margin:0;text-align:center"><img src="${r.url}" style="width:220px;height:220px;display:block;outline:1px dashed #555"><figcaption style="margin-top:8px">${r.label}<br>écart au centre : ${r.dx} pt / ${r.dy} pt</figcaption></figure>`).join("")}</body>`);
  await pp.screenshot({ path: path.join(OUT, "positionnement-widget.png"), fullPage: true });
  await pctx.close();
  await browser.close();
  const centerRows = centering.map((r) => {
    const okX = r.ex == null ? Math.abs(r.left - r.inset) <= 2.5 : Math.abs(r.dx - r.ex) <= 1.5;
    const okY = Math.abs(r.dy - r.ey) <= 3;
    return { label: r.label, dx: r.dx, dy: r.dy, left: r.left, attendu: r.ex == null ? `bord gauche à ${r.inset} pt` : `${r.ex} pt / ${r.ey} pt`, ok: okX && okY };
  });

  fs.writeFileSync(path.join(OUT, "rapport.json"), JSON.stringify({ date: new Date().toISOString(), jsErrors, report, centering: centerRows, keyboard }, null, 1));
  const types = {};
  report.forEach((r) => r.issues.forEach((i) => { types[i.type] = (types[i.type] || 0) + 1; }));
  const md = [`# Audit visuel automatique`, ``, `Date : ${new Date().toLocaleString("fr-FR")}`, ``, `Largeurs : ${VP.map(([, v]) => v.label).join(", ")}. Pages et éditeurs : ${ROUTES.length}. Captures : ${report.length}.`, ``,
    `## Synthèse`, ``, `| Constat | Nombre |`, `|---|---|`, ...Object.entries(types).map(([t, n]) => `| ${t} | ${n} |`), Object.keys(types).length ? "" : "| aucun | 0 |", ``,
    `Erreurs JavaScript : ${jsErrors.length ? jsErrors.length : "aucune"}`, ``,
    `## Centrage mesuré du rendu widget`, ``, `Boîte englobante des pixels du texte, en points (widget de 170 pt). Tolérance : 1,5 pt horizontalement, 3 pt verticalement (jambages des lettres). Planche : positionnement-widget.png.`, ``,
    `| Cas | Écart horizontal | Écart vertical | Bord gauche | Attendu | Résultat |`, `|---|---|---|---|---|---|`,
    ...centerRows.map((r) => `| ${r.label} | ${r.dx} pt | ${r.dy} pt | ${r.left} pt | ${r.attendu} | ${r.ok ? "conforme" : "**écart**"} |`), ``,
    `## Navigation au clavier (1440 px, 30 tabulations par page)`, ``,
    `| Page | Éléments atteints | Sans indicateur de focus | Sans nom | Invisibles |`, `|---|---|---|---|---|`,
    ...keyboard.filter((k) => !k.modal).map((k) => `| ${k.route} | ${k.reached} | ${k.noRing.length ? k.noRing.slice(0, 4).join(", ") + (k.noRing.length > 4 ? "…" : "") : "0"} | ${k.noName.length} | ${k.hidden} |`), ``,
    ...keyboard.filter((k) => k.modal).map((k) => `Fenêtre « Modifier l’univers » : focus placé dans la fenêtre à l’ouverture : ${k.modal.focusInside ? "oui" : "**non**"} · Échap ferme et rend le focus au bouton d’origine : ${k.modal.escapeRestores ? "oui" : "**non**"}.`), ``,
    `## Détail`, ``,
    ...report.filter((r) => r.issues.length).map((r) => `### ${r.route} · ${r.viewport}\n\n${r.issues.map((i) => `- **${i.type}** : ${i.el} — ${i.detail}\n  \`${i.path}\``).join("\n")}\n`)].join("\n");
  fs.writeFileSync(path.join(OUT, "rapport.md"), md);
  console.log(Object.entries(types).map(([t, n]) => `${t}: ${n}`).join("\n") || "Aucun constat");
  console.log(`${report.length} captures · erreurs JS : ${jsErrors.length}`);
  console.log("Clavier : " + keyboard.map((k) => k.modal ? `fenêtre focus=${k.modal.focusInside} échap=${k.modal.escapeRestores}` : `${k.route} ${k.reached} atteints, ${k.noRing.length} sans focus visible, ${k.noName.length} sans nom`).join(" · "));
  console.log("Centrage : " + centerRows.map((r) => `${r.label} ${r.dx}/${r.dy} pt (bord ${r.left}) ${r.ok ? "OK" : "ÉCART"}`).join(" · "));
  if (jsErrors.length) console.log([...new Set(jsErrors)].slice(0, 10).join("\n"));
})();
