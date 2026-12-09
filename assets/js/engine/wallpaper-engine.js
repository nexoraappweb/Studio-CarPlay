/* Studio CarPlay — moteur de composition des fonds et visuels (canvas).
   Repris de l'éditeur existant (image importée, réglages, textes, formes, calques) et rendu indépendant de l'interface. */
(function (SC) {
  "use strict";
  const U = SC.util;
  const FILTER_OK = typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;

  const E = (SC.wallpaper = { FILTER_OK });

  /* Formats proposés. « install » indique où le fichier est réellement utilisable. */
  E.FORMATS = [
    { id: "iphone-pro-max", group: "iPhone", label: "iPhone 6,9 po (Pro Max)", w: 1320, h: 2868, install: "iphone", note: "Dimensions natives de l’écran" },
    { id: "iphone-pro", group: "iPhone", label: "iPhone 6,3 po (Pro, iPhone 17)", w: 1206, h: 2622, install: "iphone", note: "Dimensions natives de l’écran" },
    { id: "iphone-air", group: "iPhone", label: "iPhone Air", w: 1260, h: 2736, install: "iphone", note: "Dimensions natives de l’écran" },
    { id: "iphone-61", group: "iPhone", label: "iPhone 6,1 po (15, 16)", w: 1179, h: 2556, install: "iphone", note: "Dimensions natives de l’écran" },
    { id: "widget-bg", group: "Widget", label: "Arrière-plan de widget", w: 1024, h: 1024, install: "iphone", note: "Visible sur iPhone, retiré dans CarPlay" },
    { id: "pres-wide", group: "Présentation", label: "Présentation ultra-large", w: 1920, h: 720, install: "preview", note: "Support de présentation, non installable" },
    { id: "pres-169", group: "Présentation", label: "Présentation 16:9", w: 1920, h: 1080, install: "preview", note: "Support de présentation, non installable" },
    { id: "square", group: "Présentation", label: "Carré (réseaux sociaux)", w: 1080, h: 1080, install: "preview", note: "Publication, non installable" },
    { id: "usb-800x480", group: "Autoradio · clé USB (hors CarPlay)", label: "Autoradio 800 × 480", w: 800, h: 480, install: "oem", note: "Fond de l’autoradio, livré sur clé USB. Visible dans le menu de l’autoradio, pas dans CarPlay" },
    { id: "usb-1024x600", group: "Autoradio · clé USB (hors CarPlay)", label: "Autoradio 1024 × 600 (7 à 9 po)", w: 1024, h: 600, install: "oem", note: "Fond de l’autoradio, livré sur clé USB. Visible dans le menu de l’autoradio, pas dans CarPlay" },
    { id: "oem", group: "Autoradio · clé USB (hors CarPlay)", label: "Autoradio 1280 × 720", w: 1280, h: 720, install: "oem", note: "Fond de l’autoradio, livré sur clé USB. Visible dans le menu de l’autoradio, pas dans CarPlay" },
    { id: "usb-1280x800", group: "Autoradio · clé USB (hors CarPlay)", label: "Autoradio 1280 × 800", w: 1280, h: 800, install: "oem", note: "Fond de l’autoradio, livré sur clé USB. Visible dans le menu de l’autoradio, pas dans CarPlay" },
    { id: "usb-1920x720", group: "Autoradio · clé USB (hors CarPlay)", label: "Autoradio 1920 × 720 (ultra-large)", w: 1920, h: 720, install: "oem", note: "Fond de l’autoradio, livré sur clé USB. Visible dans le menu de l’autoradio, pas dans CarPlay" },
    { id: "usb-1920x1080", group: "Autoradio · clé USB (hors CarPlay)", label: "Autoradio 1920 × 1080", w: 1920, h: 1080, install: "oem", note: "Fond de l’autoradio, livré sur clé USB. Visible dans le menu de l’autoradio, pas dans CarPlay" },
    { id: "usb-2000x1200", group: "Autoradio · clé USB (hors CarPlay)", label: "Autoradio 2000 × 1200 (QLED 10 po)", w: 2000, h: 1200, install: "oem", note: "Fond de l’autoradio, livré sur clé USB. Visible dans le menu de l’autoradio, pas dans CarPlay" },
  ];
  /* 1920 × 1080 existe en présentation et en autoradio : la présentation reste prioritaire pour les anciens fonds. */
  E.format = (w, h) => E.FORMATS.find((f) => f.w === w && f.h === h) || null;
  /* Format d'une création : l'identifiant mémorisé l'emporte (deux formats peuvent partager une taille). */
  E.formatOf = (d) => (d && d.fmt && E.FORMATS.find((f) => f.id === d.fmt && f.w === d.w && f.h === d.h)) || (d ? E.format(d.w, d.h) : null);
  E.usbFormat = (res) => E.FORMATS.find((f) => f.install === "oem" && `${f.w}x${f.h}` === res) || null;

  E.FONTS = [
    ["system", "SF Pro", '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", sans-serif'],
    ["rounded", "SF Pro Rounded", 'ui-rounded, "SF Pro Rounded", -apple-system, "Segoe UI", sans-serif'],
    ["serif", "New York", 'ui-serif, "New York", Georgia, serif'],
    ["mono", "SF Mono", 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'],
    ["black", "Display Black", '"Arial Black", "Helvetica Neue", Impact, sans-serif'],
    ["condensed", "Condensed", 'Impact, "Arial Narrow", "Helvetica Neue", sans-serif'],
  ];

  /* Univers → fond : police et graisse des textes, couleurs qui suivaient l'univers précédent, couleurs du fond.
     Positions, tailles, textes, images et calques ne changent pas. */
  E.FONT_OF_UNIVERSE = { default: "system", rounded: "rounded", serif: "serif", monospaced: "mono" };
  E.applyUniverse = (data, uIn, prevIn) => {
    const S = SC.schema, u = S.normalizeUniverse(uIn), prev = prevIn ? S.normalizeUniverse(prevIn) : null;
    const css = (E.FONTS.find((f) => f[0] === E.FONT_OF_UNIVERSE[u.font]) || E.FONTS[0])[2];
    const wt = (S.WEIGHTS.find((w) => w[0] === u.weight) || [0, 0, 700])[2];
    const same = (a, b) => String(a || "").toUpperCase() === String(b || "").toUpperCase();
    (data.els || []).forEach((e) => {
      if (e.k === "img") return;
      if (e.k === "txt") {
        e.f = css; e.wt = wt;
        if (prev && same(e.c, prev.accent)) e.c = u.accent;
        else if (same(e.c, prev ? prev.text : "#FFFFFF")) e.c = u.text;
      } else if (prev && same(e.c, prev.accent)) e.c = u.accent;
      else if (!prev && e.k !== "glow") e.c = e.c && same(e.c, "#FFFFFF") ? e.c : u.accent;
    });
    if (data.bgMode === "gradient") Object.assign(data, { bgColor: u.bg1, bgColor2: u.bg2, bgAngle: u.angle });
    else if (data.bgMode === "solid") data.bgColor = u.bg1;
    data.uniApplied = u.id;
    return data;
  };

  E.SHAPES = [["txt", "Texte", "text"], ["rect", "Rectangle", "shape"], ["circ", "Cercle", "shape"], ["ring", "Anneau", "shape"], ["line", "Ligne", "shape"], ["band", "Bande", "shape"], ["glow", "Halo", "sparkle"]];

  /* Préréglages de filtres : simples valeurs de réglage, modifiables ensuite curseur par curseur. */
  E.FILTERS = [
    ["none", "Aucun", { bri: 100, con: 100, sat: 100, gray: 0, sepia: 0, hue: 0, vignette: 0 }],
    ["bw", "Noir et blanc", { bri: 100, con: 115, sat: 100, gray: 100, sepia: 0, hue: 0, vignette: 0.25 }],
    ["sepia", "Sépia", { bri: 104, con: 95, sat: 90, gray: 0, sepia: 70, hue: 0, vignette: 0.3 }],
    ["warm", "Chaud", { bri: 104, con: 104, sat: 118, gray: 0, sepia: 18, hue: -8, vignette: 0 }],
    ["cold", "Froid", { bri: 100, con: 106, sat: 92, gray: 0, sepia: 0, hue: 14, vignette: 0 }],
    ["vintage", "Vintage", { bri: 108, con: 88, sat: 78, gray: 0, sepia: 35, hue: -6, vignette: 0.45 }],
    ["punch", "Contrasté", { bri: 98, con: 135, sat: 125, gray: 0, sepia: 0, hue: 0, vignette: 0.2 }],
    ["soft", "Doux", { bri: 108, con: 86, sat: 92, gray: 0, sepia: 0, hue: 0, vignette: 0 }],
    ["night", "Nuit", { bri: 72, con: 118, sat: 85, gray: 0, sepia: 0, hue: 0, vignette: 0.55 }],
  ];
  E.filterOf = (d) => (E.FILTERS.find(([, , v]) => Object.keys(v).every((k) => Math.abs((+d[k] || 0) - v[k]) < 0.001)) || [null, "Personnalisé"]);

  /* Repères d'aide à la composition (jamais exportés). */
  E.GUIDES = [["lock", "Écran verrouillé"], ["home", "Écran d’accueil"], ["widget", "Widget (marges, coins)"], ["safe", "Zone de sécurité"], ["off", "Aucun"]];
  E.defaultGuide = (f) => (!f ? "safe" : f.group === "iPhone" ? "lock" : f.id === "widget-bg" ? "widget" : "safe");

  E.newData = (fmtId = "iphone-pro", over = {}) => {
    const f = E.FORMATS.find((x) => x.id === fmtId) || E.FORMATS[1];
    return { fmt: f.id, w: f.w, h: f.h, els: [], ix: 0, iy: 0, zoom: 1, rot: 0, bri: 100, con: 100, sat: 100, blur: 0, gray: 0, sepia: 0, hue: 0, vignette: 0, veil: "#000000", veilOp: 0,
      imageAssetId: null, bgMode: "universe", bgColor: "#0A0A0C", bgColor2: "#3B2016", bgAngle: 160, sc: 1, ...over };
  };
  /* Identifiants des images utilisées (image principale et éléments « Logo / image »). */
  E.assetIds = (d) => [...new Set([d && d.imageAssetId, ...((d && d.els) || []).filter((e) => e.k === "img").map((e) => e.assetId)].filter(Boolean))];
  E.loadImages = async (d) => {
    const out = {};
    for (const e of (d && d.els) || []) if (e.k === "img" && e.assetId && !out[e.assetId]) out[e.assetId] = await SC.store.bitmap(e.assetId);
    return out;
  };

  /* Texte ajouté : police, graisse et couleur de texte de l'univers courant. */
  const uniText = (u) => {
    if (!u) return {};
    const S = SC.schema, n = S.normalizeUniverse(u);
    return { f: (E.FONTS.find((f) => f[0] === E.FONT_OF_UNIVERSE[n.font]) || E.FONTS[0])[2], wt: (S.WEIGHTS.find((w) => w[0] === n.weight) || [0, 0, 700])[2], c: n.text };
  };
  E.newEl = (kind, d, universe) => {
    const acc = (universe && universe.accent) || "#FFFFFF";
    const big = Math.min(d.w, d.h);
    const base = { id: U.uid("e"), x: d.w / 2, y: d.h / 2, r: 0, op: 1, c: acc, hidden: false };
    const k = {
      txt: { k: "txt", t: "STUDIO", f: E.FONTS[0][2], size: Math.round(big * 0.11), al: "center", w: 400, h: 100, c: "#FFFFFF", ...uniText(universe) },
      rect: { k: "rect", w: big * 0.4, h: big * 0.24 },
      circ: { k: "circ", w: big * 0.3 },
      ring: { k: "ring", w: big * 0.34 },
      line: { k: "rect", w: big * 0.7, h: Math.max(4, big * 0.006) },
      band: { k: "rect", w: Math.max(d.w, d.h) * 1.4, h: big * 0.1, r: -18, op: 0.35 },
      glow: { k: "glow", w: big * 0.7, op: 0.8 },
      img: { k: "img", w: big * 0.3, h: big * 0.3, ratio: 1, assetId: null, rad: 0 },
    }[kind] || {};
    return { ...base, ...k };
  };

  E.label = (e) => (e.name ? String(e.name).slice(0, 30) : e.k === "txt" ? String(e.t || "Texte").split("\n")[0].slice(0, 22) : { rect: "Rectangle", circ: "Cercle", ring: "Anneau", glow: "Halo", img: "Logo / image" }[e.k] || e.k);

  const imgBase = (d, bmp) => (bmp ? Math.max(d.w / bmp.width, d.h / bmp.height) : 1);

  E.paintBg = (x, d, universe) => {
    const W = d.w, H = d.h;
    if (d.bgMode === "transparent") { x.clearRect(0, 0, W, H); return; }
    if (d.bgMode === "solid") { x.fillStyle = d.bgColor || "#000"; x.fillRect(0, 0, W, H); return; }
    if (d.bgMode === "gradient") {
      /* Dégradé linéaire : angle en degrés, 0 = de bas en haut (même convention que les widgets). */
      const a = ((+d.bgAngle || 0) * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), L = (Math.abs(W * dx) + Math.abs(H * dy)) / 2;
      const g = x.createLinearGradient(W / 2 - dx * L, H / 2 - dy * L, W / 2 + dx * L, H / 2 + dy * L);
      g.addColorStop(0, d.bgColor || "#0A0A0C"); g.addColorStop(1, d.bgColor2 || "#3B2016");
      x.fillStyle = g; x.fillRect(0, 0, W, H); return;
    }
    const u = universe || SC.schema.UNIVERSES[0];
    let g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, u.bg1); g.addColorStop(1, u.bg2);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    g = x.createRadialGradient(W * 0.85, H * 0.05, 0, W * 0.85, H * 0.05, Math.max(W, H) * 0.7);
    g.addColorStop(0, U.rgba(u.accent, 0.33)); g.addColorStop(1, U.rgba(u.accent, 0));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  };

  E.drawEl = (x, e, images = {}) => {
    if (e.hidden) return;
    x.save();
    x.globalAlpha = e.op;
    x.translate(e.x, e.y);
    x.rotate((e.r * Math.PI) / 180);
    x.fillStyle = x.strokeStyle = e.c;
    if (e.k !== "rect" && e.k !== "txt") e.h = e.w;
    if (e.k === "txt") {
      x.font = `${e.wt || 700} ${e.size}px ${e.f}`;
      x.textBaseline = "middle";
      x.textAlign = e.al === "left" ? "left" : e.al === "right" ? "right" : "center";
      const L = String(e.t).split("\n");
      e.w = Math.max(10, ...L.map((l) => x.measureText(l).width));
      e.h = e.size * 1.2 * L.length;
      L.forEach((l, i) => x.fillText(l, e.al === "left" ? -e.w / 2 : e.al === "right" ? e.w / 2 : 0, (i - (L.length - 1) / 2) * e.size * 1.2));
    } else if (e.k === "img") {
      const b = e.assetId ? images[e.assetId] : null;
      if (b) {
        e.ratio = b.height / b.width; e.h = e.w * e.ratio;
        if (e.rad > 0) { const r = Math.min(e.rad, e.w / 2, e.h / 2); x.beginPath(); x.roundRect ? x.roundRect(-e.w / 2, -e.h / 2, e.w, e.h, r) : x.rect(-e.w / 2, -e.h / 2, e.w, e.h); x.clip(); }
        x.drawImage(b, -e.w / 2, -e.h / 2, e.w, e.h);
      } else {
        e.h = e.w * (e.ratio || 1);
        x.setLineDash([e.w / 20, e.w / 30]); x.lineWidth = Math.max(2, e.w / 120); x.strokeStyle = "rgba(255,255,255,.5)"; x.strokeRect(-e.w / 2, -e.h / 2, e.w, e.h);
      }
    } else if (e.k === "rect") x.fillRect(-e.w / 2, -e.h / 2, e.w, e.h);
    else if (e.k === "glow") {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, e.w / 2);
      g.addColorStop(0, e.c); g.addColorStop(1, U.rgba(e.c, 0));
      x.fillStyle = g; x.fillRect(-e.w / 2, -e.w / 2, e.w, e.w);
    } else {
      x.beginPath(); x.arc(0, 0, e.w / 2, 0, Math.PI * 2);
      if (e.k === "ring") { x.lineWidth = Math.max(4, e.w / 30); x.stroke(); } else x.fill();
    }
    x.restore();
  };

  /* Dessine la composition complète à l'échelle s. */
  E.paint = (x, d, s, { bitmap, universe, images = {} } = {}) => {
    x.setTransform(s, 0, 0, s, 0, 0);
    E.paintBg(x, d, universe);
    if (bitmap) {
      x.save();
      if (FILTER_OK) x.filter = `brightness(${d.bri}%) contrast(${d.con}%) saturate(${d.sat}%) grayscale(${+d.gray || 0}%) sepia(${+d.sepia || 0}%) hue-rotate(${+d.hue || 0}deg) blur(${d.blur * s}px)`;
      x.translate(d.w / 2 + d.ix, d.h / 2 + d.iy);
      x.rotate((d.rot * Math.PI) / 180);
      const k = imgBase(d, bitmap) * d.zoom;
      x.scale(k, k);
      x.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
      x.restore();
    }
    /* Voile coloré et vignettage : sur toute la composition, sous les textes et formes. */
    if (+d.veilOp > 0) { x.save(); x.globalAlpha = +d.veilOp; x.fillStyle = d.veil || "#000000"; x.fillRect(0, 0, d.w, d.h); x.restore(); }
    if (+d.vignette > 0) {
      const R = Math.hypot(d.w, d.h) / 2, g = x.createRadialGradient(d.w / 2, d.h / 2, R * 0.35, d.w / 2, d.h / 2, R);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${Math.min(0.9, +d.vignette)})`);
      x.save(); x.fillStyle = g; x.fillRect(0, 0, d.w, d.h); x.restore();
    }
    d.els.forEach((e) => E.drawEl(x, e, images));
  };

  E.hit = (d, px, py) => {
    for (let i = d.els.length - 1; i >= 0; i--) {
      const e = d.els[i];
      if (e.hidden || e.locked) continue;
      const a = (-e.r * Math.PI) / 180, dx = px - e.x, dy = py - e.y;
      const u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(u) <= e.w / 2 + 8 && Math.abs(v) <= e.h / 2 + 8) return i;
    }
    return -1;
  };

  E.overlay = (oc, d, sel) => {
    const x = oc.getContext("2d");
    const k = oc.width / (oc.getBoundingClientRect().width || oc.width);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, oc.width, oc.height);
    const e = d.els[sel];
    if (!e || e.hidden) return;
    x.save();
    x.translate(e.x, e.y); x.rotate((e.r * Math.PI) / 180);
    x.strokeStyle = "#6cb6ff"; x.lineWidth = 2 * k; x.setLineDash([8 * k, 5 * k]);
    x.strokeRect(-e.w / 2 - 6 * k, -e.h / 2 - 6 * k, e.w + 12 * k, e.h + 12 * k);
    x.setLineDash([]); x.fillStyle = "#fff";
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => x.fillRect(a * (e.w / 2 + 6 * k) - 4 * k, b * (e.h / 2 + 6 * k) - 4 * k, 8 * k, 8 * k));
    x.restore();
  };

  E.resize = (d, w, h) => {
    const sx = w / d.w, sy = h / d.h;
    d.els.forEach((e) => { e.x *= sx; e.y *= sy; });
    d.ix *= sx; d.iy *= sy; d.w = w; d.h = h;
  };

  /* Rendu hors écran (miniature, export) */
  E.renderTo = async (d, s = 1, universe) => {
    const c = document.createElement("canvas");
    c.width = Math.round(d.w * s); c.height = Math.round(d.h * s);
    const bitmap = d.imageAssetId ? await SC.store.bitmap(d.imageAssetId) : null;
    E.paint(c.getContext("2d"), d, s, { bitmap, universe, images: await E.loadImages(d) });
    return c;
  };
  E.thumb = async (d, universe) => {
    const s = 320 / Math.max(d.w, d.h);
    const c = await E.renderTo(d, s, universe);
    return c.toDataURL(d.bgMode === "transparent" ? "image/png" : "image/jpeg", 0.8);
  };
})(window.SC);
