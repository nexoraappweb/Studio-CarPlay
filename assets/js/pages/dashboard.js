/* Studio CarPlay — tableau de bord : indicateurs réels, priorités, créations récentes, activité. */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema, ui = SC.ui;
  let timer = null;

  const dueBadge = (iso) => {
    const d = U.daysUntil(iso);
    if (d == null) return "";
    if (d < 0) return ui.badge(`En retard · ${-d} j`, "danger");
    if (d === 0) return ui.badge("Aujourd’hui", "warn");
    if (d <= 3) return ui.badge(`J-${d}`, "warn");
    return ui.badge(`J-${d}`, "plain");
  };
  SC.dueBadge = dueBadge;

  /* Alertes calculées : chaque alerte mène à l'élément concerné. */
  SC.dashboardAlerts = () => {
    const st = SC.store, out = [], now = Date.now();
    const lastChange = (o) => { const h = (o.history || []).filter((x) => x.status === o.status).pop(); return h ? new Date(h.at).getTime() : new Date(o.updatedAt || o.createdAt).getTime(); };
    st.state.orders.filter((o) => o.status !== "livree").forEach((o) => {
      const d = U.daysUntil(o.dueDate), who = st.clientName(o.clientId);
      if (d != null && d < 0) out.push({ level: "danger", rank: 0, title: `CMD-${o.number} en retard de ${-d} j`, detail: `${who} · ${S.status(o.status).label}`, act: "order.open", id: o.id });
      else if (d != null && d <= 2) out.push({ level: "warn", rank: 1, title: `CMD-${o.number} à livrer ${d === 0 ? "aujourd’hui" : `dans ${d} j`}`, detail: `${who} · ${S.status(o.status).label}`, act: "order.open", id: o.id });
      const days = Math.floor((now - lastChange(o)) / 864e5);
      if (o.status === "validation" && days >= 5) out.push({ level: "warn", rank: 2, title: `CMD-${o.number} attend la validation depuis ${days} j`, detail: `Relancer ${who}`, act: "order.open", id: o.id });
      if (["creation", "modifications"].includes(o.status) && !st.projectsOf("orderId", o.id).length) out.push({ level: "info", rank: 3, title: `CMD-${o.number} sans création liée`, detail: `${S.status(o.status).label} · ${who}`, act: "order.open", id: o.id });
      if (o.status === "terminee" && !st.exportsOf("orderId", o.id).some((x) => x.kind === "delivery")) out.push({ level: "info", rank: 3, title: `CMD-${o.number} prête, livraison non générée`, detail: "Préparer l’archive de livraison", href: `#deliveries?id=${o.id}` });
      const c = st.get("clients", o.clientId), v = c && parseFloat((c.carplay || {}).ios);
      if (c && (o.items || []).includes("widgets") && !isNaN(v) && v < 26) out.push({ level: "warn", rank: 2, title: `${c.name} : iOS ${c.carplay.ios}`, detail: `Widgets CarPlay commandés (CMD-${o.number}) mais iOS 26 requis`, href: `#clients?id=${c.id}` });
    });
    const hasData = st.state.clients.length + st.state.projects.length > 0;
    const lb = st.meta.lastBackup ? new Date(st.meta.lastBackup).getTime() : 0;
    if (hasData && now - lb > 7 * 864e5) out.push({ level: "warn", rank: 2, title: lb ? `Dernière sauvegarde il y a ${Math.floor((now - lb) / 864e5)} j` : "Aucune sauvegarde réalisée", detail: "Les données ne sont que sur cet appareil : téléchargez une sauvegarde", href: "#settings" });
    /* Créations marquées « À valider » : à présenter au client. */
    const toReview = st.state.projects.filter((p) => !p.archived && p.status === "review");
    if (toReview.length) out.push({ level: "info", rank: 3, title: `${U.plural(toReview.length, "création à valider", "créations à valider")}`, detail: toReview.slice(0, 3).map((p) => p.name).join(" · ") + (toReview.length > 3 ? "…" : ""), href: "#library?status=review" });
    if (st.lastError) out.push({ level: "danger", rank: 0, title: "Échec d’enregistrement local", detail: st.lastError.message, href: "#settings" });
    if (st.mode === "memory") out.push({ level: "danger", rank: 0, title: "Stockage temporaire", detail: "Les données seront perdues à la fermeture de l’onglet", href: "#settings" });
    const broken = st.integrity().filter((i) => i.level !== "info").length;
    if (broken) out.push({ level: "warn", rank: 2, title: U.plural(broken, "incohérence de données", "incohérences de données"), detail: "Ouvrir le contrôle d’intégrité dans les Réglages", href: "#settings" });
    return out.sort((a, b) => a.rank - b.rank);
  };

  const ACT_ICON = { order: "orders", client: "clients", project: "sparkle", export: "export", delivery: "delivery", asset: "image", system: "info", template: "templates" };

  SC.pages.dashboard = {
    title: "Tableau de bord", short: "Accueil", icon: "dashboard",
    render() {
      const st = SC.store, s = st.settings(), O = st.state.orders;
      const active = O.filter((o) => o.status !== "livree");
      const todo = O.filter((o) => ["nouvelle", "etude"].includes(o.status));
      const making = O.filter((o) => ["creation", "validation", "modifications"].includes(o.status));
      const ready = O.filter((o) => o.status === "terminee");
      const delivered = O.filter((o) => o.status === "livree" && o.deliveredAt && Date.now() - new Date(o.deliveredAt) < 30 * 864e5);
      const late = active.filter((o) => o.dueDate && U.daysUntil(o.dueDate) < 0);
      const prio = active.slice().sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999")).slice(0, 6);
      const featured = st.state.projects.find((p) => p.kind === "widget");
      const recent = st.state.projects.filter((p) => !p.archived).slice(0, 6);
      const toCheck = st.state.clients.filter((c) => { const v = parseFloat((c.carplay || {}).ios); return isNaN(v) || v < 26; });
      const by = (id) => O.filter((o) => o.status === id).length;
      const used = st.state.projects.map((p) => ({ p, u: st.usage(p) })).filter((x) => x.u.total > 0).sort((a, b) => b.u.total - a.u.total).slice(0, 5);
      const alerts = SC.dashboardAlerts();

      const summary = [
        todo.length ? U.plural(todo.length, "commande à qualifier", "commandes à qualifier") : "",
        ready.length ? U.plural(ready.length, "livraison à préparer", "livraisons à préparer") : "",
        late.length ? `<span class="t-danger">${U.plural(late.length, "commande en retard", "commandes en retard")}</span>` : "",
      ].filter(Boolean);

      /* Chaque indicateur est calculé depuis les commandes enregistrées et ouvre la liste filtrée correspondante. */
      const kpis = [
        ["Commandes au total", O.length, "orders", "orders", `${active.length} en cours`],
        ["À qualifier", todo.length, "orders?status=nouvelle", "orders", `${U.plural(by("nouvelle"), "nouvelle", "nouvelles")} · ${by("etude")} à étudier`],
        ["En création", by("creation"), "orders?status=creation", "sparkle", ""],
        ["En attente de validation", by("validation"), "orders?status=validation", "clock", ""],
        ["Modifications demandées", by("modifications"), "orders?status=modifications", "edit", ""],
        ["Prêtes à livrer", ready.length, "orders?status=terminee", "delivery", ""],
        ["Livrées", by("livree"), "orders?status=livree", "check", `${delivered.length} sur 30 jours`],
        ["Clients", st.state.clients.length, "clients", "clients", `${toCheck.length} compatibilité(s) à vérifier`],
      ];

      return `
      <section class="hero" data-reveal>
        <div class="hero-text">
          <div class="eyebrow">${U.esc(U.fmt(U.nowISO(), "long"))}</div>
          <h1 class="hero-title">${U.greeting()}, ${U.esc(s.studioName)}</h1>
          <p class="hero-sub">${summary.length ? summary.join(" · ") : "Aucune action urgente. Bonne création."}</p>
          <div class="row wrap mt-20">
            <button class="btn primary" data-act="order.new">${U.icon("plus")}Nouvelle commande</button>
            <a class="btn" href="#widget-studio?new=1">${U.icon("widget")}Nouveau widget</a>
            <a class="btn ghost" href="#capabilities">${U.icon("shield")}Ce qu’Apple permet</a>
          </div>
        </div>
        <div class="hero-visual">
          ${featured ? `
            <figure class="hero-fig"><div class="ctx-stage ctx-home"><canvas data-hero="home"></canvas></div><figcaption>${U.icon("phone", "sm")}iPhone · avec fond</figcaption></figure>
            <figure class="hero-fig"><div class="ctx-stage ctx-carplay"><canvas data-hero="carplay"></canvas></div><figcaption>${U.icon("display", "sm")}CarPlay · sans fond</figcaption></figure>
            <a class="hero-link" href="#widget-studio?id=${featured.id}">${U.esc(featured.name)} ${U.icon("right", "sm")}</a>`
            : ui.empty("widget", "Aucun widget pour l’instant", "Créez votre premier widget installable dans CarPlay.", `<a class="btn sm" href="#widget-studio?new=1">Créer un widget</a>`)}
        </div>
      </section>

      <section class="grid g-kpi mt-14">
        ${kpis.map(([l, n, route, ic, sub]) => `<a class="card stat hoverable" href="#${route}" data-reveal aria-label="${U.esc(l)} : ${n}"><div class="row between"><span class="stat-label">${l}</span>${U.icon(ic, "sm")}</div><div class="stat-num num">${n}</div>${sub ? `<div class="stat-sub tiny faint" title="${U.esc(sub)}">${U.esc(sub)}</div>` : ""}</a>`).join("")}
      </section>

      <div class="split mt-14">
        <div class="stack" style="gap:14px">
          <section class="card" data-reveal data-alerts>
            <div class="card-head"><h3>${U.icon("alert")}Alertes</h3><span class="tiny faint num">${alerts.length}</span></div>
            ${alerts.length ? `<div class="list">${alerts.slice(0, 8).map((a) => `<${a.href ? `a href="${a.href}"` : `div data-act="${a.act}" data-id="${a.id}" role="button" tabindex="0"`} class="list-item clickable alert-item t-${a.level}">
                <span class="alert-dot ${a.level}"></span><div class="grow"><div class="title">${U.esc(a.title)}</div><div class="meta clamp-2">${U.esc(a.detail)}</div></div>${U.icon("chevronR", "sm faint")}</${a.href ? "a" : "div"}>`).join("")}</div>${alerts.length > 8 ? `<p class="tiny faint mt-8">… et ${alerts.length - 8} autre(s).</p>` : ""}` : ui.empty("check", "Aucune alerte", "Échéances, validations, sauvegarde et données sont à jour.")}
          </section>

          <section class="card" data-reveal>
            <div class="card-head"><h3>${U.icon("bolt")}Priorités</h3><a class="btn ghost sm" href="#orders">Toutes les commandes ${U.icon("right", "sm")}</a></div>
            ${prio.length ? `<div class="list">${prio.map((o) => {
              const c = st.get("clients", o.clientId), stt = S.status(o.status);
              return `<div class="list-item clickable" data-act="order.open" data-id="${o.id}">
                <span class="status-dot t-${stt.tone}"></span>
                <div class="grow"><div class="title">CMD-${o.number} · ${U.esc(c ? c.name : "Sans client")}</div><div class="meta clamp-2">${U.esc(stt.label)} — ${U.esc(stt.next)}</div></div>
                ${dueBadge(o.dueDate)}${U.icon("chevronR", "sm faint")}</div>`;
            }).join("")}</div>` : ui.empty("check", "Rien en attente", "Toutes les commandes sont livrées.")}
          </section>

          ${used.length ? `<section data-reveal>
            <h2 class="section-title mt-0">Créations les plus utilisées <span class="tiny faint">exports, plans et thèmes</span></h2>
            <div class="card flush"><div class="list">${used.map(({ p, u }) => `<div class="list-item clickable" data-act="project.open" data-id="${p.id}" role="button" tabindex="0"><span class="mini-thumb">${ui.projectThumb(p)}</span><div class="grow"><div class="title ellipsis" title="${U.esc(p.name)}">${U.esc(p.name)}</div><div class="meta">${[u.exports ? U.plural(u.exports, "export", "exports") : "", u.plans ? U.plural(u.plans, "plan", "plans") : "", u.themes ? U.plural(u.themes, "thème", "thèmes") : ""].filter(Boolean).join(" · ")}</div></div><b class="num">${u.total}</b></div>`).join("")}</div></div>
          </section>` : ""}

          <section data-reveal>
            <h2 class="section-title mt-0">Créations récentes <a class="link" href="#library">Voir tout</a></h2>
            ${recent.length ? `<div class="grid g-3">${recent.map((p) => ui.projectCard(p)).join("")}</div>` : ui.empty("sparkle", "Aucune création", "Commencez par un modèle.", `<a class="btn sm" href="#templates">Parcourir les modèles</a>`)}
          </section>
        </div>

        <aside class="stack" style="gap:14px">
          <section class="card" data-reveal>
            <div class="card-head"><h3>${U.icon("shield")}Ce que nous livrons</h3></div>
            <div class="list">
              <div class="list-item"><div class="grow"><div class="title">Widgets</div><div class="meta">WidgetKit, via l’app Studio CarPlay</div></div>${ui.installBadge("carplay")}</div>
              <div class="list-item"><div class="grow"><div class="title">Fonds d’écran</div><div class="meta">Écran verrouillé et accueil iPhone</div></div>${ui.installBadge("iphone")}</div>
              <div class="list-item"><div class="grow"><div class="title">Plan et réglages</div><div class="meta">Appliqués par le client</div></div>${ui.installBadge("guide")}</div>
              <div class="list-item"><div class="grow"><div class="title">Fond CarPlay personnalisé</div><div class="meta">Aucune API Apple</div></div>${ui.installBadge("impossible")}</div>
            </div>
          </section>

          ${toCheck.length ? `<section class="card" data-reveal>
            <div class="card-head"><h3>${U.icon("alert")}Compatibilité à vérifier</h3></div>
            <div class="list">${toCheck.slice(0, 5).map((c) => { const v = (c.carplay || {}).ios; return `<a class="list-item clickable" href="#clients?id=${c.id}"><span class="avatar sm">${U.esc(U.initials(c.name))}</span><div class="grow"><div class="title">${U.esc(c.name)}</div><div class="meta">${v ? `iOS ${U.esc(v)} : widgets CarPlay dès iOS 26` : "Version d’iOS inconnue"}</div></div>${U.icon("chevronR", "sm faint")}</a>`; }).join("")}</div>
          </section>` : ""}

          <section class="card" data-reveal>
            <div class="card-head"><h3>${U.icon("history")}Activité</h3></div>
            ${st.state.activity.length ? `<div class="timeline">${st.state.activity.slice(0, 8).map((a) => `<div class="tl-item">${U.icon(ACT_ICON[a.type] || "info", "sm")}<div class="grow"><div>${U.esc(a.label)}</div><div class="meta">${U.esc(U.relTime(a.createdAt))}</div></div></div>`).join("")}</div>` : `<p class="small faint">L’historique apparaîtra ici.</p>`}
          </section>
        </aside>
      </div>`;
    },
    mount(root) {
      const p = SC.store.state.projects.find((x) => x.kind === "widget");
      if (!p) return;
      const draw = () => U.$$("canvas[data-hero]", root).forEach((c) => SC.widgetRender.render(c, p.data.spec, { context: c.dataset.hero, scale: 2 }));
      draw();
      timer = setInterval(draw, 20000);
    },
    unmount() { clearInterval(timer); timer = null; },
  };
})(window.SC);
