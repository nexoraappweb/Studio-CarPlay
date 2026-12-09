/* Studio CarPlay — moteur de rendu des widgets (canvas).
   Reproduit la mise en page SwiftUI de ios/Shared/DesignRenderer.swift :
   ZStack { décor ; VStack(alignment) { surtitre ; principal ; secondaire } } + containerBackground.
   Contextes :
   - home    : écran d'accueil iPhone, rendu couleur, arrière-plan visible ;
   - tinted  : écran d'accueil iPhone en mode teinté (approximation du rendu « accented ») ;
   - carplay : CarPlay, plein couleur, arrière-plan retiré (documenté par Apple). */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema;
  const PT = 170;            // taille de référence d'un widget systemSmall (points, iPhone 6,7")
  const RADIUS = 23;         // rayon approximatif du conteneur système (points)
  const MARGIN = 16;         // marges de contenu par défaut (points)
  const R = (SC.widgetRender = { PT, RADIUS, MARGIN });

  const fontCss = (id) => (S.FONTS.find((f) => f.id === id) || S.FONTS[0]).css;
  const weightNum = (id) => (S.WEIGHTS.find((w) => w[0] === id) || S.WEIGHTS[3])[2];

  /* ---------- Contenu textuel (identique à la logique Swift) ---------- */
  const fmtDate = (d, style) => {
    if (style === "long") return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(d);
    if (style === "numeric") return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit" }).format(d);
    const wd = new Intl.DateTimeFormat("fr-FR", { weekday: "short" }).format(d);
    return `${wd} ${d.getDate()}`;
  };
  R.daysTo = (target, now = new Date()) => {
    if (!target) return null;
    const t = new Date(target + (String(target).length <= 10 ? "T00:00:00" : ""));
    if (isNaN(t)) return null;
    const a = new Date(now); a.setHours(0, 0, 0, 0);
    t.setHours(0, 0, 0, 0);
    return Math.round((t - a) / 86400000);
  };
  R.lines = (spec, now = new Date()) => {
    const c = spec.content, st = spec.style;
    const up = (s) => (st.uppercaseEyebrow ? String(s).toLocaleUpperCase("fr-FR") : s);
    switch (c.kind) {
      case "time": {
        const h = now.getHours(), m = String(now.getMinutes()).padStart(2, "0");
        const hh = c.hour12 ? String(h % 12 || 12) : String(h).padStart(2, "0");
        return { eyebrow: c.eyebrow ? up(c.eyebrow) : "", primary: `${hh}:${m}`, secondary: c.showDate ? fmtDate(now, c.dateStyle) : (c.secondary || "") };
      }
      case "date": {
        const wd = new Intl.DateTimeFormat("fr-FR", { weekday: "long" }).format(now);
        const mo = new Intl.DateTimeFormat("fr-FR", { month: "long" }).format(now);
        return { eyebrow: up(c.eyebrow || wd), primary: String(now.getDate()), secondary: c.secondary || mo };
      }
      case "countdown": {
        const d = R.daysTo(c.countdownTarget, now);
        if (d == null) return { eyebrow: up(c.eyebrow || "Événement"), primary: "—", secondary: "Date à définir" };
        if (d < 0) return { eyebrow: up(c.eyebrow || "Événement"), primary: "0", secondary: "Terminé" };
        if (d === 0) return { eyebrow: up(c.eyebrow || "Événement"), primary: "0", secondary: "C’est aujourd’hui" };
        let unit = c.countdownUnit || "jours";
        if (d === 1 && /s$/.test(unit)) unit = unit.slice(0, -1);
        return { eyebrow: up(c.eyebrow || "Événement"), primary: String(d), secondary: unit };
      }
      case "text":
        return { eyebrow: c.eyebrow ? up(c.eyebrow) : "", primary: c.primary || "", secondary: c.secondary || "" };
      case "calendar": {
        const my = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(now);
        return { eyebrow: up(c.eyebrow || my.charAt(0).toLocaleUpperCase("fr-FR") + my.slice(1)), primary: "", secondary: "" };
      }
      case "analog":
        return { eyebrow: c.eyebrow ? up(c.eyebrow) : "", primary: "", secondary: c.showDate ? fmtDate(now, c.dateStyle) : "" };
      default:
        return { eyebrow: "", primary: "", secondary: "" };
    }
  };

  /* ---------- Outils de dessin ---------- */
  const rr = (x, a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else { x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); } };
  /* Points de départ et d'arrivée d'un dégradé selon un angle CSS (0 = vers le haut). Même calcul côté Swift (UnitPoint). */
  R.gradientPoints = (angle) => {
    const a = (angle * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a);
    return { sx: 0.5 - dx / 2, sy: 0.5 - dy / 2, ex: 0.5 + dx / 2, ey: 0.5 + dy / 2 };
  };
  /* Image remplie ou ajustée, multipliée par le zoom, placée selon le point de cadrage (même formule que FocusedImage en Swift). */
  const drawImage = (x, bmp, X, Y, W, H, fit, f) => {
    const z = (f && f.zoom) || 1, fx = f && f.focusX != null ? f.focusX : 0.5, fy = f && f.focusY != null ? f.focusY : 0.5;
    const k = (fit === "fit" ? Math.min(W / bmp.width, H / bmp.height) : Math.max(W / bmp.width, H / bmp.height)) * z;
    const w = bmp.width * k, h = bmp.height * k;
    x.drawImage(bmp, X + (W - w) * fx, Y + (H - h) * fy, w, h);
  };
  R.drawImage = drawImage;
  const setFont = (x, weight, size, family) => { x.font = `${weight} ${size}px ${family}`; };
  /* Ajuste la taille jusqu'à ce que le texte tienne (équivalent de .minimumScaleFactor(0.5)). */
  const fit = (x, text, weight, size, family, maxW) => {
    let s = size;
    setFont(x, weight, s, family);
    while (s > size * 0.5 && x.measureText(text).width > maxW) { s -= Math.max(0.5, s * 0.04); setFont(x, weight, s, family); }
    return s;
  };
  const wrap2 = (x, text, maxW) => {
    const words = String(text).split(/\s+/).filter(Boolean);
    if (x.measureText(text).width <= maxW || words.length < 2) return [text];
    let best = [text];
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
      const w = Math.max(x.measureText(a).width, x.measureText(b).width);
      if (w <= maxW) return [a, b];
      if (!best[1] || w < Math.max(x.measureText(best[0]).width, x.measureText(best[1]).width)) best = [a, b];
    }
    return best;
  };

  /* Couleur lisible (noir ou blanc) sur une couleur donnée : même règle côté Swift. */
  R.onColor = (hex) => (U.contrast("#000000", hex) > U.contrast("#FFFFFF", hex) ? "#000000" : "#FFFFFF");
  /* Mois affiché : décalage du 1er (semaine commençant le lundi), nombre de jours et de semaines. */
  R.month = (now) => {
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7, days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return { offset, days, rows: Math.ceil((offset + days) / 7), today: now.getDate() };
  };
  R.WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];
  const dayWeight = (wn) => Math.min(wn, 600);

  /* Calendrier du mois : titre, initiales des jours, grille ; aujourd'hui dans un disque d'accent. */
  const drawCalendar = (x, spec, area, now, accent, tc, L) => {
    const st = spec.style, M = R.month(now);
    const fam = fontCss(st.font), def = fontCss("default");
    const hs = st.eyebrowSize + 2, hh = hs * 1.4, wh = 12;
    const colW = area.w / 7, rowH = Math.min(colW, (area.h - hh - wh) / M.rows);
    const block = hh + wh + M.rows * rowH;
    let y = st.vAlign === "top" ? area.y : st.vAlign === "bottom" ? area.y + area.h - block : area.y + (area.h - block) / 2;
    const align = st.hAlign === "center" ? "center" : st.hAlign === "trailing" ? "right" : "left";
    x.save(); x.textBaseline = "middle";
    x.letterSpacing = "0.6px";
    fit(x, L.eyebrow, 600, hs, def, area.w);
    x.fillStyle = accent; x.textAlign = align;
    x.fillText(L.eyebrow, align === "center" ? area.x + area.w / 2 : align === "right" ? area.x + area.w : area.x, y + hh / 2);
    x.letterSpacing = "0px";
    y += hh;
    x.textAlign = "center"; setFont(x, 600, 8, def); x.fillStyle = tc(st.secondaryColor); x.globalAlpha = st.secondaryOpacity;
    R.WEEKDAYS.forEach((d, i) => x.fillText(d, area.x + colW * (i + 0.5), y + wh / 2));
    x.globalAlpha = 1; y += wh;
    const fs = Math.min(rowH * 0.56, 11), wn = dayWeight(weightNum(st.weight));
    for (let d = 1; d <= M.days; d++) {
      const i = M.offset + d - 1, cx = area.x + colW * ((i % 7) + 0.5), cy = y + rowH * (Math.floor(i / 7) + 0.5);
      if (d === M.today) {
        x.fillStyle = accent; x.beginPath(); x.arc(cx, cy, Math.min(colW, rowH) * 0.46, 0, Math.PI * 2); x.fill();
        x.fillStyle = R.onColor(accent);
      } else x.fillStyle = tc(st.textColor);
      setFont(x, d === M.today ? 700 : wn, fs, fam);
      x.fillText(String(d), cx, cy + fs * 0.04);
    }
    x.restore();
  };

  /* Horloge à aiguilles : cadran, surtitre, date, aiguilles des heures et des minutes. */
  R.handAngles = (now) => ({ minute: (now.getMinutes() / 60) * 360, hour: (((now.getHours() % 12) + now.getMinutes() / 60) / 12) * 360 });
  const capsule = (x, cx, cy, angle, w, from, len) => {
    x.save(); x.translate(cx, cy); x.rotate((angle * Math.PI) / 180);
    rr(x, -w / 2, -from, w, len, w / 2); x.fill(); x.restore();
  };
  const drawAnalog = (x, spec, area, now, accent, tc, L) => {
    const st = spec.style, c = spec.content;
    const cx = area.x + area.w / 2, cy = area.y + area.h / 2, r = Math.min(area.w, area.h) / 2;
    const fam = fontCss(st.font), def = fontCss("default"), sec = tc(st.secondaryColor);
    x.save(); x.fillStyle = sec; x.globalAlpha = st.secondaryOpacity; x.textAlign = "center"; x.textBaseline = "middle";
    for (let i = 0; i < 12; i++) {
      const major = i % 3 === 0, a = i * 30;
      if (c.dial === "ticks") capsule(x, cx, cy, a, major ? 3 : 1.6, r - 2, major ? 9 : 5);
      else if (c.dial === "numbers" && major) { setFont(x, 600, st.secondarySize, fam); const k = r - st.secondarySize * 0.85, t = (a * Math.PI) / 180; x.fillText(String(i === 0 ? 12 : i), cx + Math.sin(t) * k, cy - Math.cos(t) * k); }
      else if (c.dial === "numbers" || major) { const k = r - 4, t = (a * Math.PI) / 180; x.beginPath(); x.arc(cx + Math.sin(t) * k, cy - Math.cos(t) * k, major ? 2.5 : 1.5, 0, Math.PI * 2); x.fill(); }
    }
    x.restore();
    x.save(); x.textAlign = "center"; x.textBaseline = "middle";
    if (L.eyebrow) { x.letterSpacing = "0.6px"; const s = fit(x, L.eyebrow, 600, st.eyebrowSize, def, r * 1.1); x.fillStyle = accent; setFont(x, 600, s, def); x.fillText(L.eyebrow, cx, cy - r * 0.42); x.letterSpacing = "0px"; }
    if (L.secondary) { const s = fit(x, L.secondary, 500, st.secondarySize, fam, r * 1.1); x.fillStyle = tc(st.secondaryColor); x.globalAlpha = st.secondaryOpacity; setFont(x, 500, s, fam); x.fillText(L.secondary, cx, cy + r * 0.42); }
    x.restore();
    const h = R.handAngles(now);
    x.save(); x.fillStyle = tc(st.textColor);
    capsule(x, cx, cy, h.hour, 5, r * 0.5, r * 0.5 + 2.5);
    capsule(x, cx, cy, h.minute, 3.5, r * 0.78, r * 0.78 + 1.75);
    x.fillStyle = accent; x.beginPath(); x.arc(cx, cy, 4, 0, Math.PI * 2); x.fill();
    x.restore();
  };

  /* ---------- Calques (types composés) ----------
     Chaque calque occupe un cadre x, y, w, h (points, repère 170 × 170). Même logique dans LayerRenderer.swift. */
  const SALUT = (h) => (h >= 5 && h < 12 ? "Bonjour" : h >= 12 && h < 18 ? "Bon après-midi" : h >= 18 && h < 22 ? "Bonsoir" : "Bonne nuit");
  R.salutation = SALUT;
  /* Jetons dynamiques : uniquement des valeurs calculées depuis l'horloge du système et la date cible. */
  R.tokens = (text, now = new Date(), layer = {}, spec = {}) => {
    const c = spec.content || {};
    const h = now.getHours(), mm = String(now.getMinutes()).padStart(2, "0");
    const hh = c.hour12 ? String(h % 12 || 12) : String(h).padStart(2, "0");
    const fr = (o) => new Intl.DateTimeFormat("fr-FR", o).format(now);
    const target = layer.target || c.countdownTarget || "";
    const d = R.daysTo(target, now);
    const map = {
      "{heure}": `${hh}:${mm}`, "{date}": fmtDate(now, "weekday"), "{date_longue}": fmtDate(now, "long"),
      "{jour}": fr({ weekday: "long" }), "{mois}": fr({ month: "long" }), "{annee}": String(now.getFullYear()),
      "{salutation}": SALUT(h), "{compte}": d == null ? "—" : String(Math.max(0, d)),
    };
    let out = String(text || "").replace(/\{[a-z_]+\}/g, (k) => (k in map ? map[k] : k));
    if (layer.uppercase) out = out.toLocaleUpperCase("fr-FR");
    return out;
  };
  /* Pictogramme météo neutre (aucune donnée) ou d'exemple (soleil et nuage, uniquement avec « valeurs d'exemple »). */
  const weatherGlyph = (x, cx, cy, s, color, sample) => {
    x.save(); x.strokeStyle = color; x.fillStyle = color; x.lineWidth = Math.max(1.2, s * 0.08); x.lineCap = "round";
    const cloud = (ox, oy, k) => { x.beginPath(); x.arc(ox - k * 0.28, oy + k * 0.05, k * 0.26, Math.PI * 0.5, Math.PI * 1.5); x.arc(ox, oy - k * 0.12, k * 0.34, Math.PI, 0); x.arc(ox + k * 0.3, oy + k * 0.05, k * 0.24, Math.PI * 1.5, Math.PI * 0.5); x.closePath(); };
    if (sample) {
      x.beginPath(); x.arc(cx - s * 0.12, cy - s * 0.12, s * 0.22, 0, Math.PI * 2); x.fill();
      cloud(cx + s * 0.06, cy + s * 0.12, s * 0.62); x.fillStyle = "#FFFFFF"; x.globalAlpha = 0.92; x.fill();
    } else { cloud(cx, cy + s * 0.05, s * 0.8); x.stroke(); }
    x.restore();
  };
  const alignX = (a, l) => (a === "center" ? l.x + l.w / 2 : a === "trailing" ? l.x + l.w : l.x);
  const canvasAlign = (a) => (a === "center" ? "center" : a === "trailing" ? "right" : "left");
  /* Texte d'un calque : lignes (retours à la ligne explicites, 3 au plus), ajustement automatique de la taille
     (comme .minimumScaleFactor(0.4) en SwiftUI), interlettrage, interligne, ombre et contour. */
  const drawTextLayer = (x, l, now, spec, tc) => {
    const fam = fontCss(l.font), wn = weightNum(l.weight);
    const lines = R.tokens(l.text, now, l, spec).split("\n").slice(0, 3);
    if (!lines.join("").trim()) return;
    x.letterSpacing = `${l.letterSpacing}px`;
    let s = l.size;
    const widest = () => Math.max(...lines.map((ln) => x.measureText(ln).width));
    setFont(x, wn, s, fam);
    while (s > l.size * 0.4 && (widest() > l.w || lines.length * s * l.lineHeight > l.h + 0.5)) { s -= Math.max(0.5, s * 0.04); setFont(x, wn, s, fam); }
    const lh = s * l.lineHeight, total = lines.length * lh;
    let y = l.vAlign === "top" ? l.y : l.vAlign === "bottom" ? l.y + l.h - total : l.y + (l.h - total) / 2;
    x.textAlign = canvasAlign(l.align); x.textBaseline = "middle";
    const ax = alignX(l.align, l);
    lines.forEach((ln) => {
      const cy = y + lh / 2 + s * 0.02;
      if (l.shadow.on) { x.save(); x.shadowColor = l.shadow.color; x.shadowBlur = l.shadow.blur; x.shadowOffsetX = l.shadow.x; x.shadowOffsetY = l.shadow.y; x.fillStyle = tc(l.color); x.fillText(ln, ax, cy); x.restore(); }
      if (l.outline.on) { x.save(); x.strokeStyle = l.outline.color; x.lineWidth = l.outline.width * 2; x.lineJoin = "round"; x.strokeText(ln, ax, cy); x.restore(); }
      x.fillStyle = tc(l.color); x.fillText(ln, ax, cy);
      y += lh;
    });
    x.letterSpacing = "0px";
  };
  const drawLayer = (x, l, spec, o, now, tc, accentOf) => {
    const sample = !!o.sample, tinted = o.context === "tinted";
    x.save(); x.globalAlpha = l.opacity;
    switch (l.type) {
      case "text": drawTextLayer(x, l, now, spec, tc); break;
      case "shape": {
        const fill = tinted ? accentOf(l.fill) : l.fill, stroke = tinted ? accentOf(l.stroke) : l.stroke;
        const r = Math.min(l.radius, l.w / 2, l.h / 2);
        if (l.shape === "ring") {
          const sw = Math.max(1, l.strokeWidth || 3);
          x.strokeStyle = stroke; x.lineWidth = sw; x.beginPath(); x.ellipse(l.x + l.w / 2, l.y + l.h / 2, Math.max(0.5, l.w / 2 - sw / 2), Math.max(0.5, l.h / 2 - sw / 2), 0, 0, Math.PI * 2); x.stroke();
          break;
        }
        x.beginPath();
        if (l.shape === "circle") x.ellipse(l.x + l.w / 2, l.y + l.h / 2, l.w / 2, l.h / 2, 0, 0, Math.PI * 2);
        else rr(x, l.x, l.y, l.w, l.h, l.shape === "line" ? Math.min(l.w, l.h) / 2 : r);
        if (l.fillOpacity > 0) { x.save(); x.globalAlpha *= l.fillOpacity; x.fillStyle = fill; x.fill(); x.restore(); }
        if (l.strokeWidth > 0) { x.strokeStyle = stroke; x.lineWidth = l.strokeWidth; x.stroke(); }
        break;
      }
      case "image": {
        const bmp = o.layerImages && l.assetId ? o.layerImages[l.assetId] : null;
        if (bmp) {
          rr(x, l.x, l.y, l.w, l.h, Math.min(l.radius, l.w / 2, l.h / 2)); x.clip();
          if (tinted && "filter" in x) x.filter = "grayscale(1) brightness(1.1)";
          drawImage(x, bmp, l.x, l.y, l.w, l.h, l.fit);
        } else if (o.placeholders !== false) {
          x.strokeStyle = "rgba(255,255,255,.35)"; x.setLineDash([4, 4]); x.lineWidth = 1; rr(x, l.x + 0.5, l.y + 0.5, l.w - 1, l.h - 1, Math.min(l.radius, 12)); x.stroke();
          x.setLineDash([]); x.fillStyle = "rgba(255,255,255,.5)"; x.font = `600 10px ${fontCss("default")}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("Image", l.x + l.w / 2, l.y + l.h / 2);
        }
        break;
      }
      case "weather": {
        const fam = fontCss(l.font), wn = weightNum(l.weight), col = tc(l.color), acc = tinted ? accentOf(l.accent) : l.accent;
        const temp = sample ? (l.unit === "F" ? "64°" : "18°") : "--°";
        const rows = [];
        if (l.showIcon) rows.push({ k: "icon", h: l.size * 0.72 });
        rows.push({ k: "temp", h: l.size * 1.02, size: l.size, t: temp });
        if (l.showCondition) rows.push({ k: "t", h: Math.max(9, l.size * 0.3) * 1.3, size: Math.max(9, l.size * 0.3), t: sample ? "Éclaircies" : "Météo en direct sur l’iPhone", w: 600, a: 0.85 });
        if (l.showPlace && l.place) rows.push({ k: "t", h: Math.max(8, l.size * 0.27) * 1.3, size: Math.max(8, l.size * 0.27), t: l.place, w: 500, a: 0.65 });
        const total = rows.reduce((a, r0) => a + r0.h, 0), k = Math.min(1, l.h / total);
        let y = l.y + (l.h - total * k) / 2;
        x.textAlign = canvasAlign(l.align); x.textBaseline = "middle";
        rows.forEach((r0) => {
          const h = r0.h * k;
          if (r0.k === "icon") { const s = h; const cx = l.align === "center" ? l.x + l.w / 2 : l.align === "trailing" ? l.x + l.w - s / 2 : l.x + s / 2; weatherGlyph(x, cx, y + h / 2, s, acc, sample); }
          else {
            const size = r0.size * k, wt = r0.k === "temp" ? wn : r0.w;
            const f = fit(x, r0.t, wt, size, fam, l.w);
            x.save(); x.fillStyle = col; x.globalAlpha *= r0.a || 1; setFont(x, wt, f, fam); x.fillText(r0.t, alignX(l.align, l), y + h / 2); x.restore();
          }
          y += h;
        });
        break;
      }
      case "battery": {
        const fam = fontCss(l.font), wn = weightNum(l.weight), col = tc(l.color), acc = tinted ? accentOf(l.accent) : l.accent;
        const level = sample ? 0.8 : null, label = level == null ? "--%" : `${Math.round(level * 100)} %`;
        x.textAlign = "center"; x.textBaseline = "middle";
        if (l.style === "ring") {
          const r = Math.min(l.w, l.h) / 2, lw = Math.max(2, r * 0.16), cx = l.x + l.w / 2, cy = l.y + l.h / 2;
          x.lineCap = "round"; x.lineWidth = lw;
          x.save(); x.strokeStyle = acc; x.globalAlpha *= 0.25; x.beginPath(); x.arc(cx, cy, r - lw / 2, 0, Math.PI * 2); x.stroke(); x.restore();
          if (level != null) { x.strokeStyle = acc; x.beginPath(); x.arc(cx, cy, r - lw / 2, -Math.PI / 2, -Math.PI / 2 + level * Math.PI * 2); x.stroke(); }
          const f = fit(x, label, wn, Math.min(l.size, r * 0.75), fam, (r - lw) * 1.6);
          x.fillStyle = col; setFont(x, wn, f, fam); x.fillText(label, cx, cy - (l.showLabel ? f * 0.25 : 0));
          if (l.showLabel) { const fs = Math.max(7, f * 0.42); x.save(); x.globalAlpha *= 0.7; setFont(x, 600, fs, fam); x.fillText("iPhone", cx, cy + f * 0.6); x.restore(); }
        } else if (l.style === "bar") {
          const bh = Math.min(l.h * 0.32, 24), by = l.y + l.h - bh - (l.showLabel ? 0 : 2);
          const f = fit(x, label, wn, Math.min(l.size, l.h - bh - 4), fam, l.w);
          x.textAlign = "left"; x.fillStyle = col; setFont(x, wn, f, fam); x.fillText(label, l.x, l.y + (l.h - bh) / 2);
          x.save(); x.strokeStyle = col; x.globalAlpha *= 0.45; x.lineWidth = 1.5; rr(x, l.x + 0.75, by + 0.75, l.w - 1.5, bh - 1.5, bh / 2); x.stroke(); x.restore();
          if (level != null) { x.fillStyle = acc; rr(x, l.x + 3, by + 3, Math.max(bh - 6, (l.w - 6) * level), bh - 6, (bh - 6) / 2); x.fill(); }
        } else {
          const f = fit(x, label, wn, Math.min(l.size, l.h * (l.showLabel ? 0.62 : 0.9)), fam, l.w);
          x.fillStyle = col; setFont(x, wn, f, fam); x.fillText(label, l.x + l.w / 2, l.y + l.h / 2 - (l.showLabel ? f * 0.3 : 0));
          if (l.showLabel) { x.save(); x.globalAlpha *= 0.7; setFont(x, 600, Math.max(7, f * 0.38), fam); x.fillText("Batterie iPhone", l.x + l.w / 2, l.y + l.h / 2 + f * 0.55); x.restore(); }
        }
        break;
      }
      case "calendar": case "analog": {
        const fake = { ...spec, content: { ...spec.content, eyebrow: l.title || "", dial: l.dial || "ticks", showDate: false }, style: { ...spec.style, font: l.font || spec.style.font, textColor: l.color, secondaryColor: l.color, accentColor: l.accent, hAlign: "center", vAlign: "center", eyebrowSize: Math.max(8, Math.min(12, l.w / 14)), secondarySize: Math.max(8, Math.min(14, l.w / 12)) } };
        const acc = tinted ? accentOf(l.accent) : l.accent, area = { x: l.x, y: l.y, w: l.w, h: l.h };
        if (l.type === "calendar") { fake.content.kind = "calendar"; drawCalendar(x, fake, area, now, acc, tc, R.lines(fake, now)); }
        else { fake.content.kind = "analog"; drawAnalog(x, fake, area, now, acc, tc, { eyebrow: "", secondary: "" }); }
        break;
      }
    }
    x.restore();
  };
  R.drawLayers = (x, spec, o, tc, accentOf) => {
    const now = o.now || new Date();
    (spec.layers || []).forEach((l) => { if (!l.hidden) drawLayer(x, l, spec, o, now, tc, accentOf); });
  };

  /* ---------- Rendu principal ---------- */
  R.draw = (canvas, specIn, o = {}) => {
    const spec = specIn;
    const ctxName = o.context || "home";
    const dark = o.appearance !== "light";
    const k = o.scale || 2;
    const size = PT * k;
    if (canvas.width !== size) { canvas.width = size; canvas.height = size; }
    const x = canvas.getContext("2d");
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, size, size);
    x.scale(k, k);
    const st = spec.style, bg = spec.background, c = spec.content, opt = spec.options || {};
    const tinted = ctxName === "tinted";
    const tint = o.tint || "#64D2FF";
    const carplay = ctxName === "carplay";
    const showBg = !carplay || opt.keepBackgroundInCarPlay;

    if (o.stage) { x.fillStyle = o.stage; x.fillRect(0, 0, PT, PT); }

    x.save();
    rr(x, 0, 0, PT, PT, RADIUS);
    x.clip();

    /* Arrière-plan (containerBackground) */
    if (showBg) {
      x.save();
      if (carplay) x.globalAlpha = 0.75; // fond non amovible : Apple indique un rendu possiblement atténué
      if (tinted) {
        x.fillStyle = U.mix("#1C1C1E", tint, 0.22); x.fillRect(0, 0, PT, PT);
      } else if (bg.type === "image" && o.bg) {
        drawImage(x, o.bg, 0, 0, PT, PT, "fill");
        if (bg.imageDim > 0) { x.fillStyle = `rgba(0,0,0,${bg.imageDim})`; x.fillRect(0, 0, PT, PT); }
      } else if (bg.type === "gradient") {
        const g = R.gradientPoints(bg.angle);
        const gr = x.createLinearGradient(g.sx * PT, g.sy * PT, g.ex * PT, g.ey * PT);
        gr.addColorStop(0, bg.color1); gr.addColorStop(1, bg.color2);
        x.fillStyle = gr; x.fillRect(0, 0, PT, PT);
      } else {
        x.fillStyle = bg.color1; x.fillRect(0, 0, PT, PT);
      }
      x.restore();
    }

    /* Marge intérieure réglable (style.inset) ; décalage fin du contenu (offsetX/Y) : mêmes règles que DesignLayout (Swift). */
    const m = opt.contentMarginsDisabled ? 0 : (st.inset == null ? MARGIN : st.inset);
    const nudge = (fn) => { x.save(); x.translate(st.offsetX || 0, st.offsetY || 0); fn(); x.restore(); };
    const area = { x: m, y: m, w: PT - 2 * m, h: PT - 2 * m };
    const tc = (col) => (tinted ? U.mix("#FFFFFF", tint, 0.25) : col);
    const accent = tinted ? tint : st.accentColor;
    const fgSpec = spec.foreground || {};

    /* Visuel plein cadre derrière le contenu : c'est du contenu, CarPlay le conserve. */
    if (c.kind !== "image" && fgSpec.underlay && o.fg) {
      x.save(); x.globalAlpha = fgSpec.opacity;
      if (tinted && "filter" in x) x.filter = "grayscale(1) brightness(1.1)";
      drawImage(x, o.fg, 0, 0, PT, PT, "fill", fgSpec);
      x.restore();
      if (fgSpec.dim > 0) { x.fillStyle = `rgba(0,0,0,${fgSpec.dim})`; x.fillRect(0, 0, PT, PT); }
    }

    /* Décor au premier plan */
    if (st.decoration === "ring") {
      x.save(); x.strokeStyle = accent; x.lineWidth = 5; x.globalAlpha = 0.95;
      const r = Math.min(PT, PT) / 2 - 14;
      x.beginPath(); x.arc(PT / 2, PT / 2, r, 0, Math.PI * 2); x.stroke(); x.restore();
    } else if (st.decoration === "frame") {
      x.save(); x.strokeStyle = accent; x.lineWidth = 1.5; rr(x, 8, 8, PT - 16, PT - 16, RADIUS - 8); x.stroke(); x.restore();
    } else if (st.decoration === "dot") {
      x.save(); x.fillStyle = accent; const dx = st.hAlign === "trailing" ? area.x + 4 : area.x + area.w - 4;
      x.beginPath(); x.arc(dx, area.y + 4, 4, 0, Math.PI * 2); x.fill(); x.restore();
    }

    /* Types composés : rendu par calques */
    if (S.isLayered(c.kind)) {
      R.drawLayers(x, spec, { ...o, context: ctxName }, tc, (col) => (tinted ? tint : col));
    } else
    /* Visuel au premier plan */
    if (c.kind === "image") {
      const fg = spec.foreground || {};
      if (o.fg) {
        x.save(); x.globalAlpha = fg.opacity;
        if (tinted && "filter" in x) x.filter = "grayscale(1) brightness(1.1)";
        const box = opt.contentMarginsDisabled ? { x: 0, y: 0, w: PT, h: PT } : area;
        if (!opt.contentMarginsDisabled) { rr(x, box.x, box.y, box.w, box.h, 8); x.clip(); }
        drawImage(x, o.fg, box.x, box.y, box.w, box.h, fg.fit, fg);
        x.restore();
      } else {
        x.save(); x.strokeStyle = dark || !carplay ? "rgba(255,255,255,.28)" : "rgba(0,0,0,.25)"; x.setLineDash([4, 4]); rr(x, area.x, area.y, area.w, area.h, 8); x.stroke();
        x.fillStyle = x.strokeStyle; x.font = `600 11px ${fontCss("default")}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("Importer une image", PT / 2, PT / 2); x.restore();
      }
      if (fg.caption) {
        const fam = fontCss(st.font);
        x.save(); x.textBaseline = "alphabetic"; x.fillStyle = tc(st.textColor);
        x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = 6;
        const s = fit(x, fg.caption, 600, st.secondarySize, fam, area.w);
        x.textAlign = st.hAlign === "center" ? "center" : st.hAlign === "trailing" ? "right" : "left";
        const tx = st.hAlign === "center" ? PT / 2 : st.hAlign === "trailing" ? area.x + area.w : area.x;
        setFont(x, 600, s, fam); x.fillText(fg.caption, tx, PT - m + 2);
        x.restore();
      }
    } else if (c.kind === "calendar") {
      nudge(() => drawCalendar(x, spec, area, o.now || new Date(), accent, tc, R.lines(spec, o.now || new Date())));
    } else if (c.kind === "analog") {
      nudge(() => drawAnalog(x, spec, area, o.now || new Date(), accent, tc, R.lines(spec, o.now || new Date())));
    } else nudge(() => {
      /* Bloc de texte */
      const L = R.lines(spec, o.now || new Date());
      const fam = fontCss(st.font), wn = weightNum(st.weight);
      const items = [];
      if (L.eyebrow) {
        x.letterSpacing = "0.6px";
        const s = fit(x, L.eyebrow, 600, st.eyebrowSize, fontCss("default"), area.w);
        items.push({ t: L.eyebrow, size: s, weight: 600, fam: fontCss("default"), color: accent, lh: s * 1.25, ls: 0.6 });
        x.letterSpacing = "0px";
      }
      if (L.primary) {
        setFont(x, wn, st.primarySize, fam);
        let lines = c.kind === "text" ? wrap2(x, L.primary, area.w) : [L.primary];
        let s = st.primarySize;
        lines.forEach((ln) => { s = Math.min(s, fit(x, ln, wn, st.primarySize, fam, area.w)); });
        // limite verticale : le bloc doit tenir dans la zone
        const groups = (L.eyebrow ? 1 : 0) + 1 + (st.decoration === "bar" ? 1 : 0) + (L.secondary ? 1 : 0);
        const maxH = area.h - (L.eyebrow ? st.eyebrowSize * 1.4 : 0) - (L.secondary ? st.secondarySize * 1.4 : 0) - (st.decoration === "bar" ? 10 : 0) - (groups - 1) * (st.spacing || 0);
        while (lines.length * s * st.lineHeight > maxH && s > st.primarySize * 0.5) s -= 1;
        lines.forEach((ln) => items.push({ t: ln, size: s, weight: wn, fam, color: tc(st.textColor), lh: s * st.lineHeight, primary: true, ls: st.letterSpacing, alpha: st.textOpacity }));
      }
      if (st.decoration === "bar") items.push({ bar: true, lh: 10 });
      if (L.secondary) {
        const s = fit(x, L.secondary, 500, st.secondarySize, fam, area.w);
        items.push({ t: L.secondary, size: s, weight: 500, fam, color: tc(st.secondaryColor), alpha: st.secondaryOpacity, lh: s * 1.3 });
      }
      /* Espacement réglable entre les éléments (comme VStack(spacing:) côté Swift) ; les deux lignes du texte principal restent un seul élément. */
      const sp = st.spacing || 0;
      items.forEach((it, i) => { const nx = items[i + 1]; it.gap = nx && !(it.primary && nx.primary) ? sp : 0; });
      const total = items.reduce((a, it) => a + it.lh + it.gap, 0);
      let y = st.vAlign === "top" ? area.y : st.vAlign === "bottom" ? area.y + area.h - total : area.y + (area.h - total) / 2;
      const align = st.hAlign === "center" ? "center" : st.hAlign === "trailing" ? "right" : "left";
      const ax = align === "center" ? area.x + area.w / 2 : align === "right" ? area.x + area.w : area.x;
      x.textAlign = align; x.textBaseline = "middle";
      items.forEach((it) => {
        if (it.bar) {
          const bw = 22, bx = align === "center" ? ax - bw / 2 : align === "right" ? ax - bw : ax;
          x.fillStyle = accent; rr(x, bx, y + 3, bw, 3, 1.5); x.fill();
        } else {
          x.save();
          setFont(x, it.weight, it.size, it.fam);
          if (it.ls) x.letterSpacing = it.ls + "px";
          x.globalAlpha = it.alpha || 1;
          const ty = y + it.lh / 2 + (it.primary ? it.size * 0.02 : 0);
          /* Ombre et contour : appliqués à toutes les lignes de texte (mêmes réglages que .shadow et le contour Swift). */
          if (st.textShadow) { x.save(); x.shadowColor = st.shadowColor; x.shadowBlur = st.shadowBlur; x.shadowOffsetY = 1; x.fillStyle = it.color; x.fillText(it.t, ax, ty); x.restore(); }
          if (st.outlineWidth > 0) { x.save(); x.strokeStyle = st.outlineColor; x.lineWidth = st.outlineWidth * 2; x.lineJoin = "round"; x.strokeText(it.t, ax, ty); x.restore(); }
          x.fillStyle = it.color;
          x.fillText(it.t, ax, ty);
          x.restore();
        }
        y += it.lh + (it.gap || 0);
      });
    });
    /* Bordure intérieure : suit la forme du widget (ContainerRelativeShape côté Swift). C'est du contenu : visible dans CarPlay. */
    if (st.borderWidth > 0) { x.save(); x.strokeStyle = tinted ? tint : st.borderColor; x.lineWidth = st.borderWidth; rr(x, st.borderWidth / 2, st.borderWidth / 2, PT - st.borderWidth, PT - st.borderWidth, Math.max(2, RADIUS - st.borderWidth / 2)); x.stroke(); x.restore(); }
    x.restore();

    /* Valeurs d'exemple (météo, batterie) : signalées sur l'aperçu, jamais présentes dans un export. */
    if (o.sample && S.isLayered(c.kind) && (spec.layers || []).some((l) => !l.hidden && (l.type === "weather" || l.type === "battery"))) {
      x.save(); x.font = `700 8px ${fontCss("default")}`; const t = "EXEMPLE", w = x.measureText(t).width + 10;
      x.fillStyle = "rgba(255,59,48,.92)"; rr(x, PT - w - 6, 6, w, 13, 6.5); x.fill(); x.fillStyle = "#FFFFFF"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, PT - w / 2 - 6, 12.8); x.restore();
    }

    /* Limites de la zone du widget dans CarPlay (le fond étant retiré) */
    if (carplay && o.showBounds !== false && !opt.keepBackgroundInCarPlay) {
      x.save(); x.strokeStyle = dark ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.2)"; x.lineWidth = 1; x.setLineDash([5, 5]);
      rr(x, 0.5, 0.5, PT - 1, PT - 1, RADIUS); x.stroke(); x.restore();
    }
  };

  /* Charge les images de la spec puis dessine. */
  R.images = async (spec) => {
    const layerImages = {};
    if (S.isLayered(spec.content.kind)) for (const l of spec.layers || []) if (l.type === "image" && l.assetId && !layerImages[l.assetId]) layerImages[l.assetId] = await SC.store.bitmap(l.assetId);
    return {
      bg: spec.background.type === "image" ? await SC.store.bitmap(spec.background.imageAssetId) : null,
      fg: spec.content.kind === "image" || (spec.foreground && spec.foreground.underlay) ? await SC.store.bitmap(spec.foreground && spec.foreground.imageAssetId) : null,
      layerImages,
    };
  };
  R.render = async (canvas, spec, o = {}) => { const im = await R.images(spec); R.draw(canvas, spec, { ...o, ...im }); return canvas; };

  /* Vignette JPEG pour les listes (rendu iPhone couleur) */
  R.thumb = async (spec) => {
    const c = document.createElement("canvas");
    await R.render(c, spec, { context: "home", scale: 1.5, stage: "#0e0e11" });
    return c.toDataURL("image/jpeg", 0.82);
  };

  /* Export PNG d'un contexte, avec scène et filigrane facultatif */
  R.png = async (spec, { context = "home", appearance = "dark", scale = 3, watermark = false } = {}) => {
    const w = document.createElement("canvas");
    await R.render(w, spec, { context, appearance, scale, showBounds: false });
    if (!watermark && context !== "carplay") return U.canvasToBlob(w);
    const pad = 24 * scale, out = document.createElement("canvas");
    out.width = w.width + pad * 2; out.height = w.height + pad * 2 + (watermark ? 22 * scale : 0);
    const x = out.getContext("2d");
    x.fillStyle = context === "carplay" ? (appearance === "light" ? "#EDEDF2" : "#0B0B0D") : "#0B0B0D";
    x.fillRect(0, 0, out.width, out.height);
    x.drawImage(w, pad, pad);
    if (watermark) {
      x.fillStyle = context === "carplay" && appearance === "light" ? "rgba(0,0,0,.55)" : "rgba(255,255,255,.6)";
      x.font = `600 ${10 * scale}px ${fontCss("default")}`; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillText(context === "carplay" ? "Aperçu de présentation · rendu CarPlay (fond retiré)" : "Aperçu de présentation", out.width / 2, out.height - 16 * scale);
    }
    return U.canvasToBlob(out);
  };

  /* Contrôles de lisibilité : contraste du texte sur chaque fond possible */
  R.checks = (spec) => {
    const st = spec.style, bg = spec.background, c = spec.content, out = [];
    const base = bg.type === "gradient" ? U.mix(bg.color1, bg.color2, 0.5) : bg.color1;
    const grade = (r) => (r >= 4.5 ? "ok" : r >= 3 ? "warn" : "danger");
    if (S.isLayered(c.kind)) {
      /* Calques : contraste de chaque texte visible sur les fonds possibles (le plus faible est retenu). */
      (spec.layers || []).filter((l) => !l.hidden && l.color && ["text", "weather", "battery", "calendar", "analog"].includes(l.type)).forEach((l) => {
        const rd = U.contrast(l.color, "#1C1C1E"), rl = U.contrast(l.color, "#F2F2F7");
        const rb = bg.type !== "image" ? U.contrast(l.color, base) : null;
        const worst = Math.min(rd, rb == null ? rd : rb);
        out.push({ k: `${l.name} · iPhone et CarPlay sombre`, r: worst, tone: grade(worst) });
        if (rl < 3) out.push({ k: `${l.name} · CarPlay clair`, r: rl, tone: grade(rl) });
      });
    } else if (c.kind !== "image") {
      if (bg.type !== "image") { const r = U.contrast(st.textColor, base); out.push({ k: "iPhone · texte sur l’arrière-plan", r, tone: grade(r) }); }
      const rd = U.contrast(st.textColor, "#1C1C1E"), rl = U.contrast(st.textColor, "#F2F2F7");
      out.push({ k: "CarPlay sombre · texte sans arrière-plan", r: rd, tone: grade(rd) });
      out.push({ k: "CarPlay clair · texte sans arrière-plan", r: rl, tone: grade(rl) });
      const ra = Math.max(U.contrast(st.accentColor, "#1C1C1E"), 0);
      out.push({ k: "Accent sur CarPlay sombre", r: ra, tone: ra >= 3 ? "ok" : "warn" });
    }
    const notes = [];
    if (S.isLayered(c.kind)) {
      const L = (spec.layers || []).filter((l) => !l.hidden);
      if (!L.length) notes.push("Aucun calque visible : le widget sera vide.");
      if (L.some((l) => l.type === "image" && !l.assetId)) notes.push("Un calque image n’a pas d’image : importez-la ou supprimez le calque.");
      if (L.some((l) => l.type === "text" && /\{compte\}/.test(l.text) && !l.target && !c.countdownTarget)) notes.push("Le jeton {compte} n’a pas de date cible : renseignez-la dans le calque.");
      if (L.some((l) => l.type === "weather")) notes.push("Météo : données WeatherKit lues par l’iPhone (réseau, capacité WeatherKit et attribution Apple obligatoires). Le studio n’affiche que des tirets.");
      if (L.some((l) => l.type === "battery")) notes.push("Batterie : niveau de l’iPhone, actualisé à chaque mise à jour du widget (pas en temps réel). Aucun widget ne peut lire la batterie du véhicule.");
      if (L.some((l) => l.x < 0 || l.y < 0 || l.x + l.w > 170 || l.y + l.h > 170)) notes.push("Un calque dépasse du widget : la partie extérieure sera coupée.");
      if (L.length > 6) notes.push("Plus de 6 calques : Apple recommande une information lisible d’un coup d’œil en conduite.");
    }
    if (!S.isLayered(c.kind) && rlWarn(st.textColor)) notes.push("En apparence claire, CarPlay affiche un fond clair : un texte blanc sera peu lisible. Conseillez « Apparence : toujours sombre » ou choisissez une couleur plus contrastée.");
    if (c.kind === "text" && (c.primary || "").length > 22) notes.push("Texte principal long : Apple recommande une information lisible d’un coup d’œil.");
    if (c.kind === "countdown" && !c.countdownTarget) notes.push("Définissez la date cible du compte à rebours.");
    if (c.kind === "image" && !(spec.foreground && spec.foreground.imageAssetId)) notes.push("Importez l’image du visuel.");
    if (c.kind !== "image" && spec.foreground.underlay) notes.push(spec.foreground.imageAssetId ? "Visuel plein cadre : il reste visible dans CarPlay. Assombrissez-le si le texte manque de contraste, et évitez les images très chargées (lecture d’un coup d’œil)." : "Importez le visuel plein cadre.");
    if (bg.type === "image" && !bg.imageAssetId) notes.push("Importez l’image d’arrière-plan (visible sur iPhone uniquement).");
    if (spec.options.keepBackgroundInCarPlay) notes.push("Fond conservé : le widget peut devenir inéligible à certains emplacements et son fond peut être atténué. À valider dans le simulateur CarPlay avant de le vendre.");
    return { contrasts: out, notes };
    function rlWarn(col) { return U.contrast(col, "#F2F2F7") < 3; }
  };
})(window.SC);
