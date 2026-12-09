/* Studio CarPlay — composants d'interface : notifications, feuilles modales, confirmations,
   menus contextuels, palette de commandes, apparitions au défilement, actions déclaratives. */
(function (SC) {
  "use strict";
  const U = SC.util, $ = U.$;
  const ui = (SC.ui = {});
  SC.actions = SC.actions || {};

  /* ---------- Notifications ---------- */
  ui.toast = (msg, tone = "ok", ms = 2600) => {
    const host = $("#toasts");
    if (!host) return;
    const icon = { ok: "check", warn: "alert", danger: "alert", info: "info" }[tone] || "info";
    const t = document.createElement("div");
    t.className = "toast " + tone;
    t.setAttribute("role", "status");
    t.innerHTML = U.icon(icon) + `<span>${U.esc(msg)}</span>`;
    host.appendChild(t);
    while (host.children.length > 3) host.firstChild.remove();
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 240); }, ms);
  };

  /* ---------- Feuilles modales ---------- */
  const stack = [];
  ui.modal = ({ title = "", body = "", foot = "", size = "", cls = "", onMount, onClose, dismissable = true } = {}) => {
    const back = document.createElement("div");
    back.className = "layer-backdrop";
    back.innerHTML = `<div class="sheet ${size} ${cls}" role="dialog" aria-modal="true" aria-label="${U.esc(title)}">
      ${title ? `<div class="sheet-head"><h2>${U.esc(title)}</h2><button class="icon-btn" data-close aria-label="Fermer">${U.icon("x")}</button></div>` : ""}
      <div class="sheet-body">${body}</div>
      ${foot ? `<div class="sheet-foot">${foot}</div>` : ""}</div>`;
    const prevFocus = document.activeElement;
    let closed = false;
    const close = (result) => {
      if (closed) return; closed = true;
      const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1);
      back.classList.add("closing");
      setTimeout(() => back.remove(), 190);
      onClose && onClose(result);
      prevFocus && prevFocus.focus && prevFocus.focus({ preventScroll: true });
    };
    const api = { el: back.querySelector(".sheet"), close, dismissable };
    back.addEventListener("mousedown", (e) => { if (e.target === back && dismissable) close(); });
    back.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) close(); });
    document.body.appendChild(back);
    stack.push(api);
    onMount && onMount(api.el, close);
    requestAnimationFrame(() => {
      const f = api.el.querySelector("[autofocus], .sheet-body input:not([type=hidden]):not([type=color]), .sheet-body textarea, .sheet-body select");
      (f || api.el.querySelector("button")) && (f || api.el.querySelector("button")).focus({ preventScroll: true });
    });
    return api;
  };
  ui.closeTop = () => { const m = stack[stack.length - 1]; if (m && m.dismissable) { m.close(); return true; } return false; };
  ui.hasModal = () => stack.length > 0;

  ui.confirm = ({ title = "Confirmer", message = "", confirm = "Confirmer", cancel = "Annuler", danger = false } = {}) =>
    new Promise((ok) => {
      let answered = false;
      ui.modal({
        title, size: "sm",
        body: `<p>${message}</p>`,
        foot: `<button class="btn ghost" data-close>${U.esc(cancel)}</button><button class="btn ${danger ? "danger" : "primary"}" data-yes>${U.esc(confirm)}</button>`,
        onMount: (el, close) => el.querySelector("[data-yes]").addEventListener("click", () => { answered = true; ok(true); close(true); }),
        onClose: () => { if (!answered) ok(false); },
      });
    });

  ui.prompt = ({ title = "", label = "", value = "", confirm = "Enregistrer", max = 80 } = {}) =>
    new Promise((ok) => {
      let done = false;
      ui.modal({
        title, size: "sm",
        body: `<label class="field"><span>${U.esc(label)}</span><input class="input" data-v maxlength="${max}" value="${U.esc(value)}"></label>`,
        foot: `<button class="btn ghost" data-close>Annuler</button><button class="btn primary" data-yes>${U.esc(confirm)}</button>`,
        onMount: (el, close) => {
          const inp = el.querySelector("[data-v]");
          const go = () => { const v = inp.value.trim(); if (!v) return inp.focus(); done = true; ok(v); close(); };
          el.querySelector("[data-yes]").addEventListener("click", go);
          inp.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
          setTimeout(() => inp.select(), 30);
        },
        onClose: () => { if (!done) ok(null); },
      });
    });

  /* ---------- Menu contextuel ---------- */
  ui.menu = (anchor, items) => {
    document.querySelectorAll(".menu").forEach((m) => m.remove());
    const m = document.createElement("div");
    m.className = "menu";
    m.innerHTML = items.map((it, i) => (it === "-" ? "<hr>" : `<button data-i="${i}" class="${it.danger ? "danger" : ""}">${U.icon(it.icon || "chevronR")}<span>${U.esc(it.label)}</span></button>`)).join("");
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    const mw = m.offsetWidth, mh = m.offsetHeight;
    m.style.left = U.clamp(r.right - mw, 8, innerWidth - mw - 8) + "px";
    m.style.top = (r.bottom + mh + 8 > innerHeight ? Math.max(8, r.top - mh - 6) : r.bottom + 6) + "px";
    const off = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("mousedown", off, true); } };
    setTimeout(() => document.addEventListener("mousedown", off, true), 0);
    m.addEventListener("click", (e) => {
      const b = e.target.closest("[data-i]");
      if (!b) return;
      m.remove(); document.removeEventListener("mousedown", off, true);
      const it = items[+b.dataset.i];
      it && it.run && it.run();
    });
  };

  /* ---------- Formulaires ---------- */
  ui.readForm = (root) => {
    const o = {};
    root.querySelectorAll("[name]").forEach((el) => {
      if (el.type === "checkbox") o[el.name] = el.checked;
      else if (el.type === "number" || el.type === "range") o[el.name] = el.value === "" ? null : +el.value;
      else o[el.name] = el.value.trim();
    });
    return o;
  };
  ui.options = (list, cur) => list.map(([v, l]) => `<option value="${U.esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${U.esc(l)}</option>`).join("");
  ui.badge = (label, tone = "", tip = "") => `<span class="badge ${tone}" ${tip ? `data-tip="${U.esc(tip)}"` : ""}>${U.esc(label)}</span>`;
  ui.statusBadge = (id) => { const s = SC.schema.status(id); return ui.badge(s.label, s.tone); };
  ui.installBadge = (k) => { const i = SC.schema.INSTALL[k]; return i ? ui.badge(i.label, i.tone, i.tip) : ""; };
  ui.empty = (icon, title, text = "", action = "") => `<div class="empty">${U.icon(icon)}<b>${U.esc(title)}</b>${text ? `<span>${text}</span>` : ""}${action}</div>`;
  /* Segment : un bouton réduit à son icône reçoit un nom accessible (4e valeur, ou nom déduit de l'icône). */
  const SEG_NAMES = { moon: "Apparence sombre", sun: "Apparence claire", grid: "Tableau", menu: "Liste" };
  ui.seg = (name, opts, cur, attrs = "") => `<div class="seg" ${attrs}>${opts.map(([v, l, ic, al]) => { const an = !l ? al || SEG_NAMES[ic] || String(v) : ""; return `<button type="button" data-seg="${name}" data-v="${U.esc(v)}" class="${String(v) === String(cur) ? "on" : ""}" ${an ? `aria-label="${U.esc(an)}" data-tip="${U.esc(an)}"` : ""} aria-pressed="${String(v) === String(cur)}">${ic ? U.icon(ic, "sm") : ""}${U.esc(l)}</button>`; }).join("")}</div>`;

  /* ---------- Blocs partagés entre les pages ---------- */
  ui.head = ({ eyebrow = "", title = "", sub = "", actions = "" }) =>
    `<header class="page-head" data-reveal><div class="grow">${eyebrow ? `<div class="eyebrow">${U.esc(eyebrow)}</div>` : ""}<h1 class="page-title">${U.esc(title)}</h1>${sub ? `<p class="page-sub">${sub}</p>` : ""}</div>${actions ? `<div class="page-actions">${actions}</div>` : ""}</header>`;

  ui.projectThumb = (p) => {
    const K = SC.schema.PROJECT_KINDS[p.kind] || SC.schema.PROJECT_KINDS.widget;
    if (p.thumb) return `<img src="${p.thumb}" alt="" loading="lazy">`;
    return `<div class="thumb-icon">${U.icon(K.icon, "lg")}</div>`;
  };
  /* Statut de la création et archivage : badges discrets, sur la même ligne que le badge d'installation. */
  ui.creationBadge = (p) => {
    const s = SC.schema.creationStatus(p);
    return `<span class="badge ${s.tone === "neutral" ? "" : s.tone}" title="Statut de la création">${U.esc(s.label)}</span>${p.archived ? `<span class="badge plain" title="Création archivée">Archivée</span>` : ""}`;
  };
  ui.projectCard = (p, { compact = false } = {}) => {
    const K = SC.schema.PROJECT_KINDS[p.kind] || SC.schema.PROJECT_KINDS.widget;
    const st = SC.store;
    const meta = `${K.short} · ${st.clientName(p.clientId)}${p.orderId ? " · " + st.orderLabel(p.orderId) : ""} · ${U.relTime(p.updatedAt)}`;
    /* Nom et informations sur deux lignes au plus, badge sur sa propre ligne en pied de carte : rien ne déborde, les cartes d'une rangée gardent la même hauteur. */
    return `<article class="pcard ${compact ? "compact" : ""}" data-act="project.open" data-id="${p.id}" tabindex="0" aria-label="${U.esc(p.name)} — ${U.esc(meta)}" data-reveal>
      <div class="pcard-thumb k-${p.kind}">${ui.projectThumb(p)}</div>
      <div class="pcard-body"><b class="pcard-name" title="${U.esc(p.name)}">${U.esc(p.name)}</b>
      <div class="meta" title="${U.esc(meta)}">${U.esc(meta)}</div>
      ${compact ? "" : `<div class="pcard-foot">${ui.installBadge(K.install)}${ui.creationBadge(p)}</div>`}</div></article>`;
  };
  SC.actions["project.open"] = (el, e, id) => {
    const p = SC.store.get("projects", id);
    if (!p) return ui.toast("Création introuvable", "warn");
    SC.router.go(SC.schema.PROJECT_KINDS[p.kind].route, { id });
  };

  /* ---------- Apparitions au défilement ---------- */
  let io = null;
  ui.reveal = (root) => {
    const els = U.$$("[data-reveal]", root);
    if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
    io = io || new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -6% 0px" });
    let n = 0;
    els.forEach((e) => { if (!e.style.getPropertyValue("--d")) e.style.setProperty("--d", Math.min(n++, 8) * 45 + "ms"); io.observe(e); });
  };

  /* ---------- Palette de commandes (⌘K) ---------- */
  ui.palette = () => {
    if (document.querySelector(".palette")) return;
    const st = SC.store;
    const base = [];
    SC.router.routes().forEach((r) => base.push({ label: r.title, kind: "Aller à", icon: r.icon, run: () => SC.router.go(r.id) }));
    [
      ["Nouvelle commande", "orders", () => SC.actions["order.new"]()],
      ["Nouveau client", "clients", () => SC.actions["client.new"]()],
      ["Nouveau widget", "widget", () => SC.router.go("widget-studio", { new: "1" })],
      ["Nouveau fond ou visuel", "wallpaper", () => SC.router.go("wallpaper-studio", { new: "1" })],
      ["Nouveau plan CarPlay", "layout", () => SC.router.go("layout", { new: "1" })],
      ["Sauvegarder toutes les données", "save", () => SC.actions["data.backup"]()],
    ].forEach(([label, icon, run]) => base.push({ label, kind: "Action", icon, run }));
    const dyn = () => [
      ...st.state.clients.map((c) => ({ label: c.name, kind: "Client", icon: "clients", run: () => SC.router.go("clients", { id: c.id }) })),
      ...st.state.orders.map((o) => ({ label: `CMD-${o.number} · ${st.clientName(o.clientId)}`, kind: "Commande", icon: "orders", run: () => SC.actions["order.open"](null, null, o.id) })),
      ...st.state.projects.map((p) => ({ label: p.name, kind: SC.schema.PROJECT_KINDS[p.kind].label, icon: SC.schema.PROJECT_KINDS[p.kind].icon, run: () => SC.router.go(SC.schema.PROJECT_KINDS[p.kind].route, { id: p.id }) })),
    ];
    let sel = 0, items = [];
    const m = ui.modal({
      cls: "palette",
      body: `<div class="palette-list"></div>`,
      onMount: (el) => {
        el.insertAdjacentHTML("afterbegin", `<input class="palette-input" placeholder="Rechercher une page, un client, une commande, une création…" aria-label="Recherche">`);
        const inp = el.querySelector(".palette-input"), list = el.querySelector(".palette-list");
        const draw = () => {
          const q = inp.value.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
          const all = q ? base.concat(dyn()) : base;
          items = all.filter((i) => !q || (i.label + " " + i.kind).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(q)).slice(0, 40);
          sel = Math.min(sel, Math.max(0, items.length - 1));
          list.innerHTML = items.length ? items.map((it, i) => `<div class="palette-item ${i === sel ? "on" : ""}" data-i="${i}">${U.icon(it.icon)}<span>${U.esc(it.label)}</span><span class="kind">${U.esc(it.kind)}</span></div>`).join("") : `<div class="empty">Aucun résultat</div>`;
        };
        const run = (i) => { const it = items[i]; if (!it) return; m.close(); setTimeout(it.run, 60); };
        inp.addEventListener("input", () => { sel = 0; draw(); });
        inp.addEventListener("keydown", (e) => {
          if (e.key === "ArrowDown") { sel = Math.min(items.length - 1, sel + 1); draw(); e.preventDefault(); }
          else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
          else if (e.key === "Enter") run(sel);
        });
        list.addEventListener("click", (e) => { const it = e.target.closest("[data-i]"); if (it) run(+it.dataset.i); });
        draw();
        setTimeout(() => inp.focus(), 20);
      },
    });
  };

  /* ---------- Délégation globale des actions ---------- */
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el || el.disabled) return;
    const fn = SC.actions[el.dataset.act];
    if (!fn) { console.warn("Action inconnue :", el.dataset.act); return; }
    e.preventDefault();
    try { const r = fn(el, e, el.dataset.id); if (r && r.catch) r.catch((err) => { console.error(err); ui.toast(err.message || "Erreur", "danger"); }); }
    catch (err) { console.error(err); ui.toast(err.message || "Erreur", "danger"); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && ui.closeTop()) { e.preventDefault(); return; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ui.palette(); }
    /* Accessibilité clavier : Entrée ou Espace active un élément cliquable qui n'est ni un bouton ni un lien. */
    if ((e.key === "Enter" || e.key === " ") && e.target instanceof HTMLElement && e.target.matches("[data-act][tabindex]:not(button):not(a):not(input):not(select):not(textarea)")) {
      e.preventDefault(); e.target.click();
    }
  });
})(window.SC);
