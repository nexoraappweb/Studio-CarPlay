/* Studio CarPlay — clients : fiche, véhicule, profil CarPlay (compatibilité réelle), commandes, créations, notes. */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema, ui = SC.ui;
  let q = "";

  /* Diagnostic de compatibilité à partir du profil CarPlay */
  const compat = (c) => {
    const p = c.carplay || {}, out = [];
    const v = parseFloat(p.ios);
    if (!p.ios) out.push(["warn", "Version d’iOS inconnue", "Les widgets CarPlay exigent iOS 26 ou plus récent."]);
    else if (v < 26) out.push(["danger", `iOS ${p.ios} : widgets CarPlay indisponibles`, "Mise à jour vers iOS 26+ nécessaire. Sinon, livrables iPhone uniquement."]);
    else out.push(["ok", `iOS ${p.ios} : widgets CarPlay compatibles`, "Les widgets peuvent être ajoutés dans Réglages › Général › CarPlay."]);
    if (p.touch === "non") out.push(["info", "Écran non tactile", "Widgets consultables uniquement, sans interaction (c’est le cas de tous nos widgets)."]);
    else if (p.touch === "oui") out.push(["ok", "Écran tactile", "Navigation entre les piles au toucher."]);
    else out.push(["warn", "Type d’écran inconnu", "À confirmer : tactile ou commandes physiques."]);
    if (p.screen === "ultra-large") out.push(["info", "Écran ultra-large", "Plus de piles visibles : prévoir un plan sur 3 piles ou plus."]);
    if (p.unit === "android") out.push(["info", "Autoradio Android", `Un fond d’écran peut être livré sur clé USB${p.res ? ` en ${p.res.replace("x", " × ")}` : " (résolution à confirmer)"}. Il s’affiche dans le menu de l’autoradio, pas dans CarPlay.`]);
    else if (p.unit === "origine") out.push(["warn", "Système d’origine", "Import d’image rarement possible : vérifier la procédure du constructeur avant de vendre un fond sur clé USB."]);
    else if (p.unit === "boitier") out.push(["info", "Boîtier CarPlay", "Son interface propre dépend du fabricant ; CarPlay reste identique."]);
    return out;
  };
  SC.clientCompat = compat;

  /* Historique propre au client : journal d'activité (client, ses commandes, ses créations) et changements de statut. */
  const history = (c) => {
    const st = SC.store, orders = st.state.orders.filter((o) => o.clientId === c.id);
    const ids = new Set([c.id, ...orders.map((o) => o.id), ...st.projectsOf("clientId", c.id).map((p) => p.id)]);
    const ICON = { order: "orders", client: "clients", project: "sparkle", export: "export", delivery: "delivery", asset: "image" };
    const out = st.state.activity.filter((a) => a.ref && ids.has(a.ref.id)).map((a) => ({ at: a.createdAt, label: a.label, icon: ICON[a.type] || "info" }));
    orders.forEach((o) => (o.history || []).forEach((h) => out.push({ at: h.at, label: `CMD-${o.number} : ${S.status(h.status).label}`, icon: "orders" })));
    const seen = new Set();
    return out.filter((h) => { const k = h.at.slice(0, 16) + h.label; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  };

  /* Détection des doublons : même e-mail, même téléphone (chiffres) ou même nom. */
  const norm = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  const digits = (v) => String(v || "").replace(/\D/g, "").replace(/^33/, "0");
  const duplicates = (f, selfId) => SC.store.state.clients.filter((x) => x.id !== selfId && (
    (f.email && norm(x.email) === norm(f.email)) ||
    (digits(f.phone).length >= 8 && digits(x.phone) === digits(f.phone)) ||
    (f.name && norm(x.name) === norm(f.name))));
  SC.clientDuplicates = duplicates;

  SC.pages.clients = {
    title: "Clients", icon: "clients",
    render(params) {
      const st = SC.store, all = st.state.clients.slice().sort((a, b) => a.name.localeCompare(b.name, "fr"));
      const head = ui.head({ eyebrow: "Pilotage", title: "Clients", sub: "Fiches, véhicules, profil CarPlay et historique.", actions: `<button class="btn primary" data-act="client.new">${U.icon("plus")}Nouveau client</button>` });
      if (!all.length) return head + ui.empty("clients", "Aucun client", "Ajoutez votre premier client.", `<button class="btn primary sm" data-act="client.new">Nouveau client</button>`);
      const c = st.get("clients", params.id) || all[0];
      const list = all.filter((x) => !q || `${x.name} ${(x.vehicle && x.vehicle.model) || ""} ${x.email || ""} ${x.phone || ""} ${x.city || ""}`.toLowerCase().includes(q.toLowerCase()));
      const orders = st.state.orders.filter((o) => o.clientId === c.id).sort((a, b) => b.number - a.number);
      const projects = st.projectsOf("clientId", c.id);
      const imgs = st.state.assets.filter((a) => a.clientId === c.id && a.kind === "inspiration").slice(0, 8);
      const u = st.universe(c.universeId);
      const p = c.carplay || {};
      const opt = (k, v) => (S.CARPLAY_PROFILE[k].find((x) => x[0] === v) || ["", "—"])[1];
      return head + `<div class="master">
        <aside class="card master-list" data-reveal>
          <input class="input search" data-q placeholder="Rechercher" aria-label="Rechercher un client" value="${U.esc(q)}">
          <div class="list mt-8">${list.map((x) => `<a class="list-item clickable ${x.id === c.id ? "active" : ""}" href="#clients?id=${x.id}"><span class="avatar sm">${U.esc(U.initials(x.name))}</span><div class="grow"><div class="title ellipsis" title="${U.esc(x.name)}">${U.esc(x.name)}</div><div class="meta ellipsis" title="${U.esc((x.vehicle && x.vehicle.model) || "Véhicule non renseigné")}">${U.esc((x.vehicle && x.vehicle.model) || "Véhicule non renseigné")}</div></div></a>`).join("") || `<p class="small faint mt-8">Aucun résultat</p>`}</div>
        </aside>
        <div class="stack master-detail" style="gap:14px">
          <section class="card client-head" data-reveal>
            <div class="client-band" style="--c1:${u.bg1};--c2:${u.bg2};--ac:${u.accent}"></div>
            <div class="row wrap client-id">
              <span class="avatar lg">${U.esc(U.initials(c.name))}</span>
              <div class="grow"><h2 class="client-name">${U.esc(c.name)}</h2><div class="muted">${U.esc([c.vehicle && c.vehicle.model, c.vehicle && c.vehicle.year].filter(Boolean).join(" · ") || "Véhicule non renseigné")}</div></div>
              <div class="row wrap"><button class="btn sm" data-act="order.new" data-client="${c.id}">${U.icon("plus")}Commande</button><button class="btn sm" data-act="client.edit" data-id="${c.id}">Modifier</button><button class="icon-btn" data-act="client.menu" data-id="${c.id}" aria-label="Plus d’actions">${U.icon("more")}</button></div>
            </div>
          </section>
          <div class="grid g-2">
            <section class="card" data-reveal><div class="card-head"><h3>${U.icon("display")}Profil CarPlay</h3><button class="btn ghost sm" data-act="client.edit" data-id="${c.id}">Compléter</button></div>
              <dl class="kv"><dt>iOS de l’iPhone</dt><dd>${U.esc(p.ios || "—")}</dd><dt>Connexion</dt><dd>${U.esc(opt("connection", p.connection))}</dd><dt>Écran</dt><dd>${U.esc(opt("touch", p.touch))} · ${U.esc(opt("screen", p.screen))}</dd><dt>Hors CarPlay</dt><dd>${U.esc(opt("unit", p.unit || "inconnu"))}${p.res ? " · " + U.esc(opt("res", p.res)) : ""}</dd></dl>
              <div class="stack mt-14" style="gap:8px">${compat(c).map(([t, a, b]) => `<div class="note ${t === "danger" ? "warn" : t === "ok" ? "ok" : t === "warn" ? "warn" : "info"}">${U.icon(t === "ok" ? "check" : t === "info" ? "info" : "alert")}<div><b>${U.esc(a)}</b><br>${U.esc(b)}</div></div>`).join("")}</div>
              ${["android", "origine", "boitier"].includes(p.unit) ? `<a class="btn sm mt-14" href="#wallpaper-studio?new=1&client=${c.id}${(orders.find((o) => o.status !== "livree") || {}).id ? "&order=" + orders.find((o) => o.status !== "livree").id : ""}${p.res && SC.wallpaper.usbFormat(p.res) ? "&format=" + SC.wallpaper.usbFormat(p.res).id : "&format=usb-1024x600"}">${U.icon("wallpaper")}Créer un fond d’autoradio</a>` : ""}
            </section>
            <section class="card" data-reveal><div class="card-head"><h3>${U.icon("clients")}Coordonnées</h3></div>
              <dl class="kv"><dt>E-mail</dt><dd>${c.email ? `<a class="link-u" href="mailto:${U.esc(c.email)}">${U.esc(c.email)}</a>` : "—"}</dd><dt>Téléphone</dt><dd>${c.phone ? `<a class="link-u" href="tel:${U.esc(c.phone.replace(/\s/g, ""))}">${U.esc(c.phone)}</a>` : "—"}</dd>
              <dt>Adresse</dt><dd>${[c.address, [c.zip, c.city].filter(Boolean).join(" ")].filter(Boolean).map(U.esc).join("<br>") || "—"}</dd>
              <dt>Prestation souhaitée</dt><dd>${U.esc(S.service(c.service).label)}</dd><dt>Préférences graphiques</dt><dd class="pre-line">${U.esc(c.prefs || "—")}</dd><dt>Univers</dt><dd class="row"><span class="swatch" style="background:${u.accent}"></span>${U.esc(u.name)}</dd><dt>Client depuis</dt><dd>${U.esc(U.fmt(c.createdAt, "medium"))}</dd></dl>
            </section>
          </div>
          <section class="card" data-reveal><div class="card-head"><h3>${U.icon("orders")}Commandes</h3></div>
            ${orders.length ? `<div class="list">${orders.map((o) => `<div class="list-item clickable" data-act="order.open" data-id="${o.id}"><div class="grow"><b class="num">CMD-${o.number}</b><div class="small muted clamp-2" title="${U.esc(o.request || S.service(o.service).label)}">${U.esc(o.request || S.service(o.service).label)}</div></div>${ui.statusBadge(o.status)}</div>`).join("")}</div>` : `<p class="small faint">Aucune commande.</p>`}
          </section>
          <section data-reveal><h2 class="section-title mt-0">Créations</h2>
            ${projects.length ? `<div class="grid g-3">${projects.map((x) => ui.projectCard(x)).join("")}</div>` : `<div class="empty">Aucune création pour ce client.<div class="row wrap"><button class="btn sm" data-act="project.create" data-kind="widget" data-client="${c.id}">Créer un widget</button><button class="btn sm" data-act="project.create" data-kind="wallpaper" data-client="${c.id}">Créer un fond</button></div></div>`}
          </section>
          <div class="grid g-2">
            <section class="card" data-reveal><div class="card-head"><h3>${U.icon("inspiration")}Inspirations</h3><a class="btn ghost sm" href="#inspirations?client=${c.id}">Gérer</a></div>
              ${imgs.length ? `<div class="thumbs">${imgs.map((a) => `<img src="${st.url(a)}" alt="${U.esc(a.name)}" data-act="asset.open" data-id="${a.id}">`).join("")}</div>` : `<p class="small faint">Aucune image. Importez-les depuis Inspirations.</p>`}
            </section>
            <section class="card" data-reveal><div class="card-head"><h3>${U.icon("text")}Notes internes</h3><span class="tiny faint" data-saved></span></div>
              <textarea class="textarea" data-notes rows="5" aria-label="Notes sur le client" placeholder="Préférences, contraintes, informations utiles…">${U.esc(c.notes || "")}</textarea>
            </section>
          </div>
          <section class="card" data-reveal><div class="card-head"><h3>${U.icon("history")}Historique</h3><span class="tiny faint">${U.plural(history(c).length, "évènement", "évènements")}</span></div>
            ${history(c).length ? `<div class="timeline">${history(c).slice(0, 14).map((h) => `<div class="tl-item">${U.icon(h.icon, "sm")}<div class="grow"><div>${U.esc(h.label)}</div><div class="meta">${U.esc(U.fmt(h.at, "dt"))}</div></div></div>`).join("")}</div>` : `<p class="small faint">Aucun évènement.</p>`}
          </section>
        </div></div>`;
    },
    mount(root, params) {
      const st = SC.store, c = st.get("clients", params.id) || st.state.clients.slice().sort((a, b) => a.name.localeCompare(b.name, "fr"))[0];
      const n = root.querySelector("[data-notes]");
      n && n.addEventListener("input", U.debounce(async () => { c.notes = n.value; await st.save("clients", c, { touch: false }); const s = root.querySelector("[data-saved]"); if (s) s.textContent = "Enregistré"; }, 500));
      const qs = root.querySelector("[data-q]");
      qs && qs.addEventListener("input", U.debounce(() => { q = qs.value; SC.router.refresh(); const el = document.querySelector("[data-q]"); el && (el.focus(), el.setSelectionRange(q.length, q.length)); }, 200));
    },
  };

  /* ---------- Formulaire client ---------- */
  function clientForm(id) {
    const st = SC.store;
    const c = id ? st.get("clients", id) : { name: "", email: "", phone: "", vehicle: { model: "", year: "" }, carplay: { ios: "", connection: "inconnu", touch: "inconnu", screen: "inconnu" }, service: "complet", universeId: st.meta.activeUniverse || "u-luxury", notes: "" };
    const p = c.carplay || {};
    /* Prénom et nom séparés ; une fiche ancienne (nom complet seul) est découpée au premier espace. */
    const first = c.firstName != null ? c.firstName : String(c.name || "").split(" ")[0];
    const last = c.lastName != null ? c.lastName : String(c.name || "").split(" ").slice(1).join(" ");
    ui.modal({
      title: id ? "Modifier le client" : "Nouveau client", size: "lg",
      body: `<form class="cf" onsubmit="return false"><div class="form-grid">
        <label class="field"><span>Prénom</span><input class="input" name="firstName" value="${U.esc(first)}" autocomplete="off" autofocus></label>
        <label class="field"><span>Nom</span><input class="input" name="lastName" value="${U.esc(last)}" autocomplete="off"></label>
        <label class="field"><span>E-mail</span><input class="input" type="email" name="email" value="${U.esc(c.email)}"></label>
        <label class="field"><span>Téléphone</span><input class="input" type="tel" name="phone" value="${U.esc(c.phone)}"></label>
        <label class="field full"><span>Adresse <span class="hint">facultatif</span></span><input class="input" name="address" value="${U.esc(c.address || "")}" autocomplete="off"></label>
        <label class="field"><span>Code postal</span><input class="input" name="zip" value="${U.esc(c.zip || "")}" inputmode="numeric" maxlength="10"></label>
        <label class="field"><span>Ville</span><input class="input" name="city" value="${U.esc(c.city || "")}"></label>
        <label class="field"><span>Véhicule (marque et modèle)</span><input class="input" name="model" value="${U.esc((c.vehicle || {}).model || "")}" placeholder="Ex. Audi RS3"></label>
        <label class="field"><span>Année</span><input class="input" name="year" value="${U.esc((c.vehicle || {}).year || "")}" inputmode="numeric" maxlength="4"></label>
        <label class="field"><span>Prestation souhaitée</span><select class="select" name="service">${ui.options(S.SERVICES.map((s) => [s.id, s.label]), c.service)}</select></label>
        <label class="field"><span>Univers graphique</span><select class="select" name="universeId">${ui.options(st.state.universes.map((u) => [u.id, u.name]), c.universeId)}</select></label>
        <label class="field full"><span>Préférences graphiques</span><textarea class="textarea" name="prefs" rows="2" placeholder="Couleurs aimées, style, police, à éviter…">${U.esc(c.prefs || "")}</textarea></label>
      </div>
      <h4 class="mt-14 mb-14">Profil CarPlay</h4>
      <div class="form-grid">
        <label class="field"><span>Version d’iOS de l’iPhone <span class="hint">ex. 27.1</span></span><input class="input" name="ios" value="${U.esc(p.ios || "")}" inputmode="decimal" placeholder="Réglages › Général › Informations"></label>
        <label class="field"><span>Connexion CarPlay</span><select class="select" name="connection">${ui.options(S.CARPLAY_PROFILE.connection, p.connection)}</select></label>
        <label class="field"><span>Écran du véhicule</span><select class="select" name="touch">${ui.options(S.CARPLAY_PROFILE.touch, p.touch)}</select></label>
        <label class="field"><span>Format d’écran</span><select class="select" name="screen">${ui.options(S.CARPLAY_PROFILE.screen, p.screen)}</select></label>
      </div>
      <h4 class="mt-14 mb-14">Écran hors CarPlay <span class="hint">pour un fond livré sur clé USB</span></h4>
      <div class="form-grid">
        <label class="field"><span>Système de l’écran</span><select class="select" name="unit">${ui.options(S.CARPLAY_PROFILE.unit, p.unit || "inconnu")}</select></label>
        <label class="field"><span>Résolution de l’écran <span class="hint">notice ou réglages de l’autoradio</span></span><select class="select" name="res">${ui.options(S.CARPLAY_PROFILE.res, p.res || "")}</select></label>
      </div></form>`,
      foot: `<button class="btn ghost" data-close>Annuler</button><button class="btn primary" data-save>${id ? "Enregistrer" : "Créer le client"}</button>`,
      onMount(el, close) {
        el.querySelector("[data-save]").addEventListener("click", async () => {
          const f = ui.readForm(el.querySelector(".cf"));
          f.name = `${f.firstName} ${f.lastName}`.replace(/\s+/g, " ").trim();
          if (!f.name) { ui.toast("Le prénom ou le nom du client est obligatoire", "warn"); return el.querySelector("[name=firstName]").focus(); }
          if (f.year && !/^(19|20)\d{2}$/.test(f.year)) return ui.toast("Année du véhicule invalide (ex. 2021)", "warn");
          if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return ui.toast("Adresse e-mail invalide", "warn");
          if (f.ios && !/^\d{1,2}(\.\d{1,2}){0,2}$/.test(f.ios)) return ui.toast("Version d’iOS invalide (ex. 26.4)", "warn");
          const dup = duplicates(f, c.id);
          if (dup.length) {
            const d = dup[0];
            const choice = await ui.confirm({ title: "Client déjà enregistré ?", message: `« ${U.esc(d.name)} »${d.email ? ` (${U.esc(d.email)})` : ""}${d.phone ? ` · ${U.esc(d.phone)}` : ""} a ${norm(d.email) === norm(f.email) && f.email ? "le même e-mail" : digits(d.phone) === digits(f.phone) && digits(f.phone).length >= 8 ? "le même téléphone" : "le même nom"}. Enregistrer quand même une fiche distincte ?`, confirm: id ? "Enregistrer quand même" : "Créer une fiche distincte", cancel: "Ouvrir la fiche existante" });
            if (!choice) { close(); return SC.router.go("clients", { id: d.id }); }
          }
          Object.assign(c, { name: f.name, firstName: f.firstName, lastName: f.lastName, address: f.address, zip: f.zip, city: f.city, prefs: f.prefs, email: f.email, phone: f.phone, vehicle: { model: f.model, year: f.year }, service: f.service, universeId: f.universeId, carplay: { ios: f.ios, connection: f.connection, touch: f.touch, screen: f.screen, unit: f.unit, res: f.res } });
          const row = await st.save("clients", c, { log: ["client", id ? `Fiche de ${c.name} modifiée` : `Nouveau client : ${c.name}`] });
          close(); ui.toast("Client enregistré");
          SC.router.current() === "clients" ? SC.router.go("clients", { id: row.id }) : SC.router.refresh();
        });
      },
    });
  }

  SC.actions["client.new"] = () => clientForm(null);
  SC.actions["client.edit"] = (el, e, id) => clientForm(id);
  SC.actions["client.menu"] = (el, e, id) => ui.menu(el, [
    { label: "Nouvelle commande", icon: "orders", run: () => SC.actions["order.new"](null, null, id) },
    { label: "Nouveau widget pour ce client", icon: "widget", run: () => SC.projects.create("widget", { clientId: id }) },
    "-",
    { label: "Supprimer le client", icon: "trash", danger: true, run: () => removeClient(id) },
  ]);

  async function removeClient(id) {
    const st = SC.store, c = st.get("clients", id);
    if (!c) return;
    const orders = st.state.orders.filter((o) => o.clientId === id);
    const imgs = st.state.assets.filter((a) => a.clientId === id && a.kind === "inspiration");
    const ok = await ui.confirm({ title: `Supprimer ${c.name} ?`, message: `${U.plural(orders.length, "commande", "commandes")} et ${U.plural(imgs.length, "image d’inspiration", "images d’inspiration")} seront supprimées. Les créations sont conservées dans la bibliothèque, sans client.`, confirm: "Supprimer", danger: true });
    if (!ok) return;
    for (const p of st.projectsOf("clientId", id)) { p.clientId = null; if (orders.some((o) => o.id === p.orderId)) p.orderId = null; await st.save("projects", p, { touch: false }); }
    for (const x of st.state.exports.filter((x) => x.clientId === id || orders.some((o) => o.id === x.orderId))) { x.clientId = null; if (orders.some((o) => o.id === x.orderId)) x.orderId = null; await st.save("exports", x, { touch: false }); }
    for (const o of orders) await st.remove("orders", o.id);
    for (const a of imgs) await st.remove("assets", a.id);
    await st.remove("clients", id, { log: ["client", `Client supprimé : ${c.name}`] });
    ui.toast("Client supprimé");
    SC.router.go("clients");
  }
})(window.SC);
