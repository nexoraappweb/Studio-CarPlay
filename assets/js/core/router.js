/* Studio CarPlay — routage par hash, navigation (barre latérale et onglets mobiles), transitions de page. */
(function (SC) {
  "use strict";
  const U = SC.util, $ = U.$;
  SC.pages = SC.pages || {};

  const NAV = [
    ["Pilotage", ["dashboard", "orders", "clients"]],
    ["Studio", ["templates", "themes", "widget-studio", "wallpaper-studio", "layout", "previews"]],
    ["Production", ["exports", "deliveries"]],
    ["Atelier", ["library", "inspirations", "capabilities", "settings"]],
  ];
  const TABS = ["dashboard", "orders", "widget-studio", "deliveries"];
  const STUDIO = ["templates", "themes", "wallpaper-studio", "layout", "previews"];
  /* Anciennes adresses de la version précédente */
  const LEGACY = { commandes: "orders", wallpaper: "wallpaper-studio", widgets: "widget-studio", builder: "layout", preview: "previews", export: "exports", livraison: "deliveries", bibliotheque: "library" };

  const BRAND = `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#f4f4f6"/><rect x="7" y="7" width="8" height="18" rx="2.6" fill="#0a0a0c"/><rect x="17.5" y="7" width="7.5" height="8" rx="2.6" fill="#0a0a0c"/><rect x="17.5" y="17" width="7.5" height="8" rx="2.6" fill="#6cb6ff"/></svg>`;

  const parse = () => {
    const raw = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
    const [path, qs] = raw.split("?");
    const id = LEGACY[path] || path || "dashboard";
    const params = Object.fromEntries(new URLSearchParams(qs || ""));
    return { id: SC.pages[id] ? id : "dashboard", params };
  };

  let current = null, currentId = null;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const navCounts = () => {
    const st = SC.store.state;
    return {
      orders: st.orders.filter((o) => o.status !== "livree").length,
      deliveries: st.orders.filter((o) => o.status === "terminee").length,
    };
  };

  const drawNav = (active) => {
    const counts = navCounts();
    const st = SC.store, s = st.settings();
    const link = (id) => {
      const p = SC.pages[id];
      if (!p) return "";
      const c = counts[id];
      return `<a href="#${id}" class="nav-link ${id === active ? "active" : ""}" ${id === active ? 'aria-current="page"' : ""}>${U.icon(p.icon)}<span>${U.esc(p.title)}</span>${c ? `<span class="count">${c}</span>` : ""}</a>`;
    };
    $("#sidebar").innerHTML = `
      <a class="brand" href="#dashboard">${BRAND}<span><span class="brand-name">${U.esc(s.studioName)}</span><span class="brand-sub">Studio de personnalisation</span></span></a>
      <button class="search-btn" data-act="ui.palette">${U.icon("search", "sm")}<span>Rechercher</span><kbd>⌘K</kbd></button>
      ${NAV.map(([g, ids]) => `<div class="nav-group"><div class="nav-title">${g}</div>${ids.map(link).join("")}</div>`).join("")}
      <div class="sidebar-foot"><div class="storage-pill ${st.mode === "memory" ? "mem" : ""}"><span class="dot"></span><span>${st.mode === "memory" ? "Stockage temporaire : les données seront perdues à la fermeture" : "Données enregistrées sur cet appareil"}</span></div></div>`;
    $("#tabbar").innerHTML = TABS.map((id) => {
      const p = SC.pages[id];
      const on = id === active || (id === "widget-studio" && STUDIO.includes(active));
      return `<a href="#${id}" class="tab ${on ? "active" : ""}">${U.icon(p.icon)}<span>${id === "widget-studio" ? "Studio" : U.esc(p.short || p.title)}</span></a>`;
    }).join("") + `<button class="tab ${TABS.includes(active) || STUDIO.includes(active) ? "" : "active"}" data-act="ui.menu">${U.icon("menu")}<span>Menu</span></button>`;
  };

  const render = (animate) => {
    const { id, params } = parse();
    const page = SC.pages[id];
    const main = $("#main");
    const prevScroll = scrollY;
    if (current && current.unmount) { try { current.unmount(); } catch (e) { console.error(e); } }
    let root;
    const swap = () => {
      root = document.createElement("div");
      root.className = "page";
      root.dataset.page = id;
      try { root.innerHTML = page.render(params); }
      catch (e) { console.error(e); root.innerHTML = SC.ui.empty("alert", "Cette page n’a pas pu s’afficher", U.esc(e.message)); }
      /* Stockage de secours en mémoire : averti sur chaque écran (la barre latérale est masquée sur mobile). */
      if (SC.store.mode === "memory") root.insertAdjacentHTML("afterbegin", `<div class="mem-banner" role="status">${U.icon("alert", "sm")}<span><b>Stockage temporaire.</b> Ce navigateur n’autorise pas l’enregistrement local (navigation privée ou stockage désactivé) : les données seront perdues à la fermeture de l’onglet. <a href="#settings">Exporter une sauvegarde</a></span></div>`);
      main.replaceChildren(root);
      try { page.mount && page.mount(root, params); } catch (e) { console.error(e); SC.ui.toast("Erreur d’affichage : " + e.message, "danger"); }
      SC.ui.reveal(root);
      drawNav(id);
      document.title = `${page.title} · ${SC.store.settings().studioName}`;
    };
    current = page; currentId = id;
    if (animate && document.startViewTransition && !reduced()) {
      const t = document.startViewTransition(swap);
      /* Une transition interrompue (redimensionnement, navigation rapide) ne doit pas remonter d'erreur */
      [t.ready, t.finished, t.updateCallbackDone].forEach((p) => p && p.catch(() => {}));
      scrollTo(0, 0);
    } else {
      swap();
      if (animate) { root.classList.add("page-enter"); scrollTo(0, 0); } else scrollTo(0, prevScroll);
    }
  };

  SC.router = {
    go(id, params) {
      const qs = params && Object.keys(params).length ? "?" + new URLSearchParams(params).toString() : "";
      const h = "#" + id + qs;
      if (location.hash === h) render(true); else location.hash = h;
    },
    /* Met à jour les paramètres sans recharger la page (ex. id du projet ouvert dans un éditeur). */
    replaceParams(params) {
      const { id } = parse();
      const qs = params && Object.keys(params).length ? "?" + new URLSearchParams(params).toString() : "";
      history.replaceState(null, "", "#" + id + qs);
    },
    refresh() { render(false); },
    current: () => currentId,
    params: () => parse().params,
    routes: () => NAV.flatMap(([, ids]) => ids).map((id) => ({ id, ...SC.pages[id] })).filter((r) => r.title),
    drawNav: () => drawNav(currentId),
    start() {
      addEventListener("hashchange", () => render(true));
      render(true);
    },
  };

  SC.actions["ui.palette"] = () => SC.ui.palette();
  SC.actions["ui.menu"] = () => {
    const counts = navCounts();
    SC.ui.modal({
      title: "Menu",
      body: NAV.map(([g, ids]) => `<div class="nav-group"><div class="nav-title">${g}</div>${ids.map((id) => { const p = SC.pages[id]; return `<a href="#${id}" class="nav-link ${id === currentId ? "active" : ""}" data-close>${U.icon(p.icon)}<span>${U.esc(p.title)}</span>${counts[id] ? `<span class="count">${counts[id]}</span>` : ""}</a>`; }).join("")}</div>`).join("") +
        `<button class="btn mt-20" style="width:100%" data-act="ui.palette" data-close>${U.icon("search")}Rechercher</button>`,
    });
  };
})(window.SC);
