/* Studio CarPlay — utilitaires partagés.
   Scripts classiques (pas de modules ES) : l'app s'ouvre directement depuis le disque ou tout hébergement statique. */
window.SC = window.SC || {};
(function (SC) {
  "use strict";
  const U = (SC.util = {});

  U.$ = (s, r = document) => r.querySelector(s);
  U.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  U.esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESC[c]);

  U.uid = (p = "") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  U.nowISO = () => new Date().toISOString();
  U.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  U.round = (v, d = 0) => { const k = 10 ** d; return Math.round(v * k) / k; };
  U.debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  U.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  U.deepClone = (o) => (typeof structuredClone === "function" ? structuredClone(o) : JSON.parse(JSON.stringify(o)));
  U.initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((x) => x[0] || "").join("").toUpperCase() || "?";
  U.plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

  U.slug = (s) =>
    String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "_").replace(/^_+|_+$/g, "") || "fichier";

  U.bytes = (b) => (b >= 1e6 ? (b / 1e6).toFixed(1).replace(".", ",") + " Mo" : Math.max(1, Math.round(b / 1e3)) + " Ko");

  /* ---------- Dates ---------- */
  const DF = {
    short: new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }),
    medium: new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }),
    long: new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }),
    full: new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }),
    time: new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }),
    dt: new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
  };
  /* Texte de recherche : minuscules, sans accents (« Météo » trouve « meteo »). */
  U.norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  U.fmt = (iso, k = "short") => { if (!iso) return "—"; const d = new Date(iso); return isNaN(d) ? "—" : DF[k].format(d); };
  U.relTime = (iso) => {
    if (!iso) return "—";
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 45) return "à l’instant";
    if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
    if (s < 86400 * 2) return "hier";
    if (s < 86400 * 7) return `il y a ${Math.round(s / 86400)} j`;
    return U.fmt(iso, "medium");
  };
  U.daysUntil = (iso) => { if (!iso) return null; const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(iso); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 86400000); };
  U.dateInput = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : "");
  U.greeting = () => { const h = new Date().getHours(); return h < 5 ? "Bonne nuit" : h < 18 ? "Bonjour" : "Bonsoir"; };
  const MONTHS = ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"];
  /* Convertit une date courte héritée (« 4 déc. ») en ISO, en supposant l'année la plus récente non future. */
  U.parseLegacyDate = (s) => {
    const m = String(s || "").toLowerCase().match(/(\d{1,2})\s+([a-zéû]+)/);
    if (!m) return null;
    const mi = MONTHS.findIndex((x) => m[2].startsWith(x.slice(0, 3)));
    if (mi < 0) return null;
    const now = new Date();
    let d = new Date(now.getFullYear(), mi, +m[1], 12);
    if (d - now > 86400000 * 2) d = new Date(now.getFullYear() - 1, mi, +m[1], 12);
    return d.toISOString();
  };

  /* ---------- Couleurs ---------- */
  U.hexToRgb = (hex) => {
    let h = String(hex || "#000").replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h.slice(0, 6), 16) || 0;
    const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a };
  };
  U.rgba = (hex, alpha) => { const c = U.hexToRgb(hex); return `rgba(${c.r},${c.g},${c.b},${alpha == null ? c.a : alpha})`; };
  U.isHex = (s) => /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(String(s || ""));
  U.luminance = (hex) => {
    const c = U.hexToRgb(hex);
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  U.contrast = (a, b) => { const x = U.luminance(a), y = U.luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  U.mix = (a, b, t) => { const x = U.hexToRgb(a), y = U.hexToRgb(b); const h = (v) => Math.round(v).toString(16).padStart(2, "0"); return "#" + h(x.r + (y.r - x.r) * t) + h(x.g + (y.g - x.g) * t) + h(x.b + (y.b - x.b) * t); };

  /* ---------- Fichiers ---------- */
  U.download = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  U.blobToDataURL = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  U.dataURLToBlob = (url) => {
    const [head, data] = String(url).split(",");
    const mime = (head.match(/data:([^;]+)/) || [])[1] || "application/octet-stream";
    const bin = atob(data); const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], { type: mime });
  };
  U.canvasToBlob = (c, type = "image/png", q = 0.92) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Rendu impossible"))), type, q));
  U.pickFiles = ({ accept = "", multiple = false } = {}) => new Promise((ok) => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = accept; i.multiple = multiple; i.style.display = "none";
    i.onchange = () => { ok(Array.from(i.files || [])); i.remove(); };
    document.body.appendChild(i); i.click();
  });
  U.IMG_TYPES = /^image\/(jpeg|png|webp)$/;
  U.MAX_IMG = 25e6;
  U.checkImage = (f) => {
    if (!f) return "Aucun fichier";
    if (!U.IMG_TYPES.test(f.type)) return `${f.name} : format non pris en charge (JPG, PNG ou WEBP)`;
    if (f.size > U.MAX_IMG) return `${f.name} : fichier trop lourd (25 Mo maximum)`;
    return null;
  };
  /* Réduit une image à `max` px sur son plus grand côté. Renvoie un Blob. */
  U.downscale = async (blob, max = 1024, type) => {
    const bmp = await createImageBitmap(blob);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close && bmp.close();
    const t = type || (blob.type === "image/png" ? "image/png" : "image/jpeg");
    return { blob: await U.canvasToBlob(c, t, 0.9), w: c.width, h: c.height };
  };

  /* ---------- Icônes (traits 24×24) ---------- */
  const P = {
    dashboard: "M4 4h7v8H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 14h7v6H4z",
    orders: "M7 3h10a1 1 0 011 1v17l-3-2-3 2-3-2-3 2V4a1 1 0 011-1zM9 8h6M9 12h6",
    clients: "M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20a7.5 7.5 0 0115 0",
    templates: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.5 13.5v6M13.5 16.5h6",
    widget: "M7 3h10a4 4 0 014 4v10a4 4 0 01-4 4H7a4 4 0 01-4-4V7a4 4 0 014-4zM12 8v4l2.5 1.5",
    wallpaper: "M4 5h16v14H4zM4 15.5l4.5-4.5 4 4 2.5-2.5 5 5M15.5 8.5a1 1 0 100 .1",
    layout: "M4 5h6v14H4zM14 5h6v6h-6zM14 13h6v6h-6z",
    preview: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z",
    export: "M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14",
    delivery: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
    library: "M4 4h4v16H4zM10 4h4v16h-4zM16.6 4.6l3.4.8-3.1 14.7-3.4-.8",
    inspiration: "M8 8h12v12H8zM4 4h12v2M4 4v12h2M8 17l3.5-3.5 2.5 2.5 2-2 4 4",
    shield: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5",
    settings: "M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4",
    plus: "M12 5v14M5 12h14",
    search: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4",
    undo: "M9 6L4 11l5 5M4 11h10.5a5 5 0 010 10H12",
    redo: "M15 6l5 5-5 5M20 11H9.5a5 5 0 000 10H12",
    eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z",
    eyeOff: "M3 3l18 18M10.6 6.1A10 10 0 0112 6c6.5 0 10 6 10 6a17 17 0 01-3.2 3.9M6.6 6.6C3.9 8.4 2 12 2 12s3.5 6 10 6a9.7 9.7 0 004.3-1M9.9 9.9a3 3 0 004.2 4.2",
    trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
    copy: "M8 8h12v12H8zM16 8V4H4v12h4",
    upload: "M12 20V9M7.5 13.5L12 9l4.5 4.5M5 4h14",
    download: "M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14",
    battery: "M3 8h15v8H3zM18 10.5h2.5v3H18M5.5 10.5h6v3h-6",
    weather: "M8 4.5v1.5M3.5 9H5M4.8 5.8l1 1M12 9a4 4 0 00-7 2.6M9.5 20h8a3.5 3.5 0 000-7 5 5 0 00-9.6 1.3A3 3 0 009.5 20z",
    unlock: "M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 016.8-1.2",
    user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5",
    pin: "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
    edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
    star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z",
    image: "M4 5h16v14H4zM4 15.5l4.5-4.5 4 4 2.5-2.5 5 5M15.5 8.5a1 1 0 100 .1",
    text: "M5 6V4h14v2M12 4v16M9 20h6",
    shape: "M4 4h9v9H4zM16 11a4.5 4.5 0 110 9 4.5 4.5 0 010-9z",
    layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
    frame: "M7 3v18M17 3v18M3 7h18M3 17h18",
    folder: "M3 6.5A1.5 1.5 0 014.5 5H9l2 2h8.5A1.5 1.5 0 0121 8.5v9a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 17.5z",
    check: "M5 12.5l4.5 4.5L19 7.5",
    x: "M6 6l12 12M18 6L6 18",
    chevronR: "M9 6l6 6-6 6",
    chevronL: "M15 6l-6 6 6 6",
    chevronD: "M6 9l6 6 6-6",
    more: "M5 11a1 1 0 100 2 1 1 0 000-2zM12 11a1 1 0 100 2 1 1 0 000-2zM19 11a1 1 0 100 2 1 1 0 000-2z",
    up: "M12 19V5M6 11l6-6 6 6",
    down: "M12 5v14M6 13l6 6 6-6",
    left: "M19 12H5M11 6l-6 6 6 6",
    right: "M5 12h14M13 6l6 6-6 6",
    clock: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2",
    calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
    month: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M7.5 13.5h1M11.5 13.5h1M15.5 13.5h1M7.5 16.5h1M11.5 16.5h1",
    dial: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 12V7.5M12 12l3.5 2M12 4.5v1M19.5 12h-1M12 19.5v-1M4.5 12h1",
    timer: "M12 8a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM12 11v3.5M9.5 2.5h5M18 6l1.5-1.5",
    message: "M5 5h14v10H10l-5 4z",
    sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
    info: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v5M12 7.5v.01",
    alert: "M12 4l9 16H3zM12 10v4M12 17v.01",
    external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
    phone: "M8 2.5h8a2 2 0 012 2v15a2 2 0 01-2 2H8a2 2 0 01-2-2v-15a2 2 0 012-2zM11 18.5h2",
    display: "M3 5h18v12H3zM8 21h8M12 17v4",
    grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    menu: "M4 7h16M4 12h16M4 17h16",
    lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3",
    link: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
    archive: "M3 4h18v4H3zM5 8v12h14V8M10 12h4",
    palette: "M12 3a9 9 0 100 18c1.2 0 1.6-.8 1.6-1.6 0-1.2-1-1.7-1-2.6 0-.9.7-1.6 1.6-1.6H17a4 4 0 004-4c0-4.5-4-8.2-9-8.2zM7.5 12a1 1 0 100 .1M10 7.5a1 1 0 100 .1M15 7.5a1 1 0 100 .1",
    play: "M7 4.5v15l12-7.5z",
    expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
    save: "M5 4h11l4 4v12H5zM8 4v5h7V4M8 20v-6h8v6",
    tag: "M4 4h7l9 9-7 7-9-9zM8 8a.5.5 0 100 .1",
    swap: "M7 7h12M15 3l4 4-4 4M17 17H5M9 13l-4 4 4 4",
    history: "M4 12a8 8 0 102.3-5.7M4 4v4h4M12 8v4l3 2",
    bolt: "M13 3L5 13h6l-1 8 8-10h-6z",
    move: "M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3",
    sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
    moon: "M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z",
    print: "M7 8V3h10v5M7 17H4v-9h16v9h-3M7 14h10v7H7z",
  };
  U.ICONS = P;
  U.icon = (name, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[name] || P.info}"/></svg>`;
})(window.SC);
