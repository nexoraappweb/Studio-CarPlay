/* Studio CarPlay — commandes : tableau (kanban) et liste, filtres (statut, client, prestation), tris,
   glisser-déposer entre statuts, fiche commande complète, images fournies, fichiers livrables, récapitulatif. */
(function (SC) {
  "use strict";
  const U = SC.util, S = SC.schema, ui = SC.ui;
  const V = { view: "board", q: "", service: "", status: "", client: "", sort: "recent" };

  const orderDate = (o) => o.orderDate || o.createdAt;
  const match = (o) => {
    const st = SC.store, c = st.get("clients", o.clientId);
    if (V.service && o.service !== V.service) return false;
    if (V.status && o.status !== V.status) return false;
    if (V.client && o.clientId !== V.client) return false;
    if (!V.q) return true;
    const hay = `cmd-${o.number} ${c ? c.name : ""} ${o.request || ""} ${o.prefs || ""} ${o.notes || ""} ${c && c.vehicle ? c.vehicle.model : ""}`.toLowerCase();
    return hay.includes(V.q.toLowerCase());
  };
  const SORTS = {
    recent: ["Plus récentes", (a, b) => String(orderDate(b)).localeCompare(String(orderDate(a)))],
    old: ["Plus anciennes", (a, b) => String(orderDate(a)).localeCompare(String(orderDate(b)))],
    due: ["Échéance proche", (a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999")],
    number: ["Numéro", (a, b) => b.number - a.number],
    price: ["Montant", (a, b) => (+b.price || 0) - (+a.price || 0)],
  };

  const card = (o) => {
    const st = SC.store, c = st.get("clients", o.clientId), i = S.statusIndex(o.status);
    const n = st.projectsOf("orderId", o.id).length;
    return `<article class="ocard" draggable="true" data-order="${o.id}" data-act="order.open" data-id="${o.id}" tabindex="0" aria-label="CMD-${o.number}, ${U.esc(c ? c.name : "sans client")}">
      <div class="row between"><b class="num">CMD-${o.number}</b>${SC.dueBadge(o.dueDate)}</div>
      <div class="row ocard-client"><span class="avatar sm">${U.esc(U.initials(c ? c.name : "?"))}</span><span class="ocard-name">${U.esc(c ? c.name : "Sans client")}</span></div>
      ${o.request ? `<p class="ocard-req" title="${U.esc(o.request)}">${U.esc(o.request)}</p>` : ""}
      <div class="ocard-foot"><span class="badge plain">${U.esc(S.service(o.service).label)}</span>
        <span class="row" style="gap:2px">${n ? `<span class="faint tiny row" style="gap:3px;margin-right:4px" data-tip="Créations liées">${U.icon("sparkle", "sm")}${n}</span>` : ""}
        <button class="icon-btn sm" data-act="order.move" data-id="${o.id}" data-dir="-1" ${i ? "" : "disabled"} aria-label="Statut précédent">${U.icon("chevronL", "sm")}</button>
        <button class="icon-btn sm" data-act="order.move" data-id="${o.id}" data-dir="1" ${i < S.STATUSES.length - 1 ? "" : "disabled"} aria-label="Statut suivant">${U.icon("chevronR", "sm")}</button></span></div>
    </article>`;
  };

  SC.pages.orders = {
    title: "Commandes", icon: "orders",
    render(params) {
      if (params && params.status != null && S.STATUSES.some((s) => s.id === params.status)) { V.status = params.status; V.view = "list"; }
      if (params && params.client && SC.store.get("clients", params.client)) V.client = params.client;
      const st = SC.store, list = st.state.orders.filter(match).sort(SORTS[V.sort][1]);
      const head = ui.head({
        eyebrow: "Pilotage", title: "Commandes",
        sub: "Du premier échange à la livraison. Glissez une carte pour changer son statut.",
        actions: `${ui.seg("view", [["board", "Tableau", "grid"], ["list", "Liste", "menu"]], V.view)}<button class="btn primary" data-act="order.new">${U.icon("plus")}Nouvelle commande</button>`,
      });
      const active = V.status || V.client || V.service || V.q;
      const tools = `<div class="toolbar orders-tools" data-reveal><input class="input search tb-search wide" data-f="q" aria-label="Rechercher une commande" placeholder="Rechercher une commande, un client, un véhicule…" value="${U.esc(V.q)}">
        <select class="select tb-select" data-f="status" aria-label="Filtrer par statut"><option value="">Tous les statuts</option>${ui.options(S.STATUSES.map((s) => [s.id, s.label]), V.status)}</select>
        <select class="select tb-select" data-f="client" aria-label="Filtrer par client"><option value="">Tous les clients</option>${ui.options(st.state.clients.slice().sort((a, b) => a.name.localeCompare(b.name, "fr")).map((c) => [c.id, c.name]), V.client)}</select>
        <select class="select tb-select" data-f="service" aria-label="Filtrer par prestation"><option value="">Toutes les prestations</option>${ui.options(S.SERVICES.map((s) => [s.id, s.label]), V.service)}</select>
        <select class="select tb-select" data-f="sort" aria-label="Trier les commandes">${ui.options(Object.entries(SORTS).map(([k, v]) => [k, v[0]]), V.sort)}</select>
        ${active ? `<button class="btn sm ghost" data-reset-filters>${U.icon("x")}Effacer les filtres</button>` : ""}
        <span class="tiny faint orders-count num" aria-live="polite">${U.plural(list.length, "commande", "commandes")}</span></div>`;
      if (!st.state.orders.length) return head + ui.empty("orders", "Aucune commande", "Créez votre première commande.", `<button class="btn primary sm" data-act="order.new">Nouvelle commande</button>`);
      const cols = V.status ? S.STATUSES.filter((s) => s.id === V.status) : S.STATUSES;
      const board = `<div class="kanban ${V.status ? "single" : ""}">${cols.map((s) => {
        const col = list.filter((o) => o.status === s.id);
        return `<section class="kcol" data-status="${s.id}"><header class="kcol-head"><span class="status-dot t-${s.tone}"></span><b>${s.label}</b><span class="faint num">${col.length}</span></header>
          <div class="kcol-body">${col.map(card).join("") || `<div class="kcol-empty">Déposez une commande ici</div>`}</div></section>`;
      }).join("")}</div>`;
      const table = list.length ? `<div class="card flush table-wrap" data-reveal><table class="table"><thead><tr><th>Commande</th><th>Client</th><th>Prestation</th><th>Statut</th><th>Échéance</th><th class="num">Montant</th><th></th></tr></thead><tbody>
        ${list.map((o) => `<tr data-act="order.open" data-id="${o.id}" class="clickable"><td><b class="num">CMD-${o.number}</b><div class="tiny faint">${U.esc(U.fmt(orderDate(o)))}</div></td><td>${U.esc(st.clientName(o.clientId))}</td><td>${U.esc(S.service(o.service).label)}</td><td>${ui.statusBadge(o.status)}</td><td>${SC.dueBadge(o.dueDate) || `<span class="faint">—</span>`}</td><td class="num">${o.price != null && o.price !== "" ? U.esc(U.money ? U.money(o.price) : `${o.price} €`) : `<span class="faint">—</span>`}</td><td>${U.icon("chevronR", "sm faint")}</td></tr>`).join("")}
        </tbody></table></div>` : ui.empty("search", "Aucun résultat", "Aucune commande ne correspond à ces filtres.");
      return head + tools + (V.view === "board" ? board : table);
    },
    mount(root) {
      root.addEventListener("input", U.debounce((e) => {
        if (e.target.dataset.f !== "q") return;
        V.q = e.target.value; const pos = e.target.selectionStart;
        SC.router.refresh();
        const el = root.ownerDocument.querySelector(`[data-f="q"]`); if (el) { el.focus(); el.setSelectionRange(pos, pos); }
      }, 200));
      root.addEventListener("change", (e) => {
        const f = e.target.dataset.f;
        if (!f || f === "q") return;
        V[f] = e.target.value;
        /* Le filtre vient de l'adresse (#orders?status=…) : on la nettoie pour que le choix fasse foi. */
        if ((f === "status" || f === "client") && location.hash.includes("?")) return SC.router.go("orders");
        SC.router.refresh();
      });
      root.addEventListener("click", (e) => {
        const b = e.target.closest("[data-seg=view]"); if (b) { V.view = b.dataset.v; SC.router.refresh(); }
        if (e.target.closest("[data-reset-filters]")) { Object.assign(V, { q: "", service: "", status: "", client: "" }); SC.router.go("orders"); }
      });
      /* Glisser-déposer entre colonnes */
      let drag = null;
      root.addEventListener("dragstart", (e) => { const c = e.target.closest("[data-order]"); if (!c) return; drag = c.dataset.order; c.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", drag); });
      root.addEventListener("dragend", (e) => { const c = e.target.closest("[data-order]"); c && c.classList.remove("dragging"); U.$$(".kcol.over", root).forEach((k) => k.classList.remove("over")); });
      root.addEventListener("dragover", (e) => { const col = e.target.closest(".kcol"); if (!col || !drag) return; e.preventDefault(); U.$$(".kcol.over", root).forEach((k) => k !== col && k.classList.remove("over")); col.classList.add("over"); });
      root.addEventListener("drop", (e) => { const col = e.target.closest(".kcol"); if (!col || !drag) return; e.preventDefault(); setStatus(drag, col.dataset.status); drag = null; });
    },
  };

  async function setStatus(id, status) {
    const o = SC.store.get("orders", id);
    if (!o || o.status === status) return;
    o.status = status;
    o.history = (o.history || []).concat([{ status, at: U.nowISO() }]);
    if (status === "livree" && !o.deliveredAt) o.deliveredAt = U.nowISO();
    await SC.store.save("orders", o, { log: ["order", `CMD-${o.number} : ${S.status(status).label}`] });
    ui.toast(`CMD-${o.number} · ${S.status(status).label}`);
    SC.router.refresh();
  }
  SC.orders = { setStatus };

  SC.actions["order.move"] = (el, e, id) => {
    e.stopPropagation();
    const o = SC.store.get("orders", id);
    const i = U.clamp(S.statusIndex(o.status) + +el.dataset.dir, 0, S.STATUSES.length - 1);
    return setStatus(id, S.STATUSES[i].id);
  };
  SC.actions["order.new"] = (el, e, presetClient) => {
    if (!SC.store.state.clients.length) { ui.toast("Ajoutez d’abord un client", "warn"); return SC.actions["client.new"](); }
    openOrder(null, presetClient || (el && el.dataset.client));
  };
  SC.actions["order.open"] = (el, e, id) => openOrder(id);
  SC.actions["order.recap"] = (el, e, id) => recap(id);

  /* ---------- Fiche commande ---------- */
  const checks = (name, list, cur) => `<div class="check-grid">${list.map(([v, l]) => `<label class="check"><input type="checkbox" data-multi="${name}" value="${v}" ${(cur || []).includes(v) ? "checked" : ""}><span>${U.esc(l)}</span></label>`).join("")}</div>`;

  function openOrder(id, presetClient) {
    const st = SC.store;
    const o = id ? st.get("orders", id) : { number: st.nextOrderNumber(), clientId: presetClient || st.state.clients[0].id, service: "complet", status: "nouvelle", request: "", prefs: "", notes: "", items: [], widgetWishes: [], widgetCount: null, orderDate: U.nowISO(), dueDate: null, price: null, history: [] };
    if (!o) return ui.toast("Commande introuvable", "warn");
    const c = st.get("clients", o.clientId);
    const linked = id ? st.projectsOf("orderId", id) : [];
    const free = id ? st.state.projects.filter((p) => p.clientId === o.clientId && !p.orderId) : [];
    const imgs = id ? st.state.assets.filter((a) => a.orderId === id) : [];
    const files = id ? st.exportsOf("orderId", id) : [];
    const contact = c ? [c.email, c.phone, [c.vehicle && c.vehicle.model, c.vehicle && c.vehicle.year].filter(Boolean).join(" "), c.carplay && c.carplay.ios ? `iOS ${c.carplay.ios}` : ""].filter(Boolean) : [];
    const m = ui.modal({
      title: id ? `CMD-${o.number}` : "Nouvelle commande", size: "xl",
      body: `<div class="order-sheet">
        <form class="order-form" onsubmit="return false">
          <fieldset class="fs"><legend>Client</legend>
            <div class="form-grid">
              <label class="field full"><span>Client</span><select class="select" name="clientId">${ui.options(st.state.clients.slice().sort((a, b) => a.name.localeCompare(b.name, "fr")).map((x) => [x.id, x.name]), o.clientId)}</select></label>
            </div>
            <p class="tiny faint" data-contact>${contact.length ? U.esc(contact.join(" · ")) : "Coordonnées non renseignées"} ${c ? `· <a class="link-u" href="#clients?id=${c.id}" data-close>Fiche client</a>` : ""}</p>
          </fieldset>
          <fieldset class="fs"><legend>Personnalisation demandée</legend>
            <div class="form-grid">
              <label class="field"><span>Prestation</span><select class="select" name="service">${ui.options(S.SERVICES.map((s) => [s.id, s.label]), o.service)}</select></label>
              <label class="field"><span>Nombre de widgets <span class="hint">facultatif</span></span><input class="input" type="number" min="0" max="20" step="1" name="widgetCount" value="${o.widgetCount ?? ""}"></label>
            </div>
            <div class="field"><span class="field-label">Éléments commandés</span>${checks("items", S.ORDER_ITEMS, o.items)}</div>
            <div class="field"><span class="field-label">Widgets souhaités</span>${checks("widgetWishes", S.WIDGET_WISHES, o.widgetWishes)}</div>
            <div class="form-grid">
              <label class="field"><span>Univers ou thème souhaité</span><select class="select" name="universeId"><option value="">Non précisé</option>${ui.options(st.state.universes.map((u) => [u.id, u.name]), o.universeId || "")}</select></label>
            </div>
            <label class="field"><span>Demande du client</span><textarea class="textarea" name="request" rows="3" placeholder="Ce que le client a demandé, avec ses mots">${U.esc(o.request || "")}</textarea></label>
            <label class="field"><span>Préférences graphiques et consignes</span><textarea class="textarea" name="prefs" rows="2" placeholder="Couleurs, police, textes exacts, éléments à éviter…">${U.esc(o.prefs || "")}</textarea></label>
          </fieldset>
          <fieldset class="fs"><legend>Suivi</legend>
            <div class="form-grid">
              <label class="field"><span>Statut</span><select class="select" name="status">${ui.options(S.STATUSES.map((s) => [s.id, s.label]), o.status)}</select></label>
              <label class="field"><span>Montant (€) <span class="hint">facultatif</span></span><input class="input" type="number" min="0" step="1" name="price" value="${o.price ?? ""}"></label>
              <label class="field"><span>Date de commande</span><input class="input" type="date" name="orderDate" value="${U.dateInput(orderDate(o))}"></label>
              <label class="field"><span>Livraison prévue</span><input class="input" type="date" name="dueDate" value="${U.dateInput(o.dueDate)}"></label>
            </div>
            <label class="field"><span>Notes internes <span class="hint">jamais transmises au client</span></span><textarea class="textarea" name="notes" rows="2">${U.esc(o.notes || "")}</textarea></label>
          </fieldset>
          <p class="tiny faint">${U.esc(S.service(o.service).desc)}</p>
        </form>
        ${id ? `<aside class="order-side">
          <div class="row wrap"><button class="btn sm" data-act="order.recap" data-id="${o.id}">${U.icon("print")}Récapitulatif</button>${["terminee", "livree"].includes(o.status) ? `<a class="btn sm" href="#deliveries?id=${o.id}" data-close>${U.icon("delivery")}Espace de livraison</a>` : ""}</div>
          <h4 class="mt-14">Créations liées <span class="faint num">${linked.length}</span></h4>
          ${linked.length ? `<div class="stack mt-8">${linked.map((p) => ui.projectCard(p, { compact: true })).join("")}</div>` : `<p class="small faint mt-8">Aucune création pour l’instant.</p>`}
          <div class="row wrap mt-8">
            <button class="btn sm" data-act="project.create" data-kind="widget" data-order="${o.id}" data-close>${U.icon("widget")}Widget</button>
            <button class="btn sm" data-act="project.create" data-kind="wallpaper" data-order="${o.id}" data-close>${U.icon("wallpaper")}Fond</button>
            <button class="btn sm" data-act="project.create" data-kind="layout" data-order="${o.id}" data-close>${U.icon("layout")}Plan</button>
          </div>
          ${free.length ? `<label class="field mt-14"><span>Associer une création existante du client</span><div class="row"><select class="select" data-link>${ui.options(free.map((p) => [p.id, p.name]), "")}</select><button class="btn sm" data-link-go>Associer</button></div></label>` : ""}
          <h4 class="mt-20">Images fournies <span class="faint num">${imgs.length}</span></h4>
          ${imgs.length ? `<div class="thumbs mt-8">${imgs.slice(0, 12).map((a) => `<img src="${st.url(a)}" alt="${U.esc(a.name)}" title="${U.esc(a.name)}" data-act="asset.open" data-id="${a.id}">`).join("")}</div>` : `<p class="small faint mt-8">Aucune image rattachée à cette commande.</p>`}
          <button class="btn sm ghost mt-8" data-img-add>${U.icon("upload")}Ajouter des images</button>
          <h4 class="mt-20">Fichiers livrables <span class="faint num">${files.length}</span></h4>
          ${files.length ? `<div class="list mt-8">${files.slice(0, 12).map((x) => SC.exporter.histItem(x, { compact: true })).join("")}</div>` : `<p class="small faint mt-8">Aucun export associé. Les exports d’une création liée s’y ajoutent automatiquement.</p>`}
          <h4 class="mt-20">Historique</h4>
          <div class="timeline mt-8">${(o.history || []).slice().reverse().map((h) => `<div class="tl-item"><span class="status-dot t-${S.status(h.status).tone}"></span><div class="grow"><div>${U.esc(S.status(h.status).label)}</div><div class="meta">${U.esc(U.fmt(h.at, "dt"))}</div></div></div>`).join("") || `<p class="small faint">—</p>`}</div>
        </aside>` : ""}
      </div>`,
      foot: `${id ? `<button class="btn danger left" data-del>${U.icon("trash")}Supprimer</button>` : ""}<button class="btn ghost" data-close>Annuler</button><button class="btn primary" data-save>${id ? "Enregistrer" : "Créer la commande"}</button>`,
      onMount(el, close) {
        const form = el.querySelector(".order-form");
        form.querySelector("[name=clientId]").addEventListener("change", (ev) => {
          const x = st.get("clients", ev.target.value), out = el.querySelector("[data-contact]");
          const info = x ? [x.email, x.phone, [x.vehicle && x.vehicle.model, x.vehicle && x.vehicle.year].filter(Boolean).join(" "), x.carplay && x.carplay.ios ? `iOS ${x.carplay.ios}` : ""].filter(Boolean) : [];
          if (out) out.textContent = info.length ? info.join(" · ") : "Coordonnées non renseignées";
        });
        el.querySelector("[data-save]").addEventListener("click", async () => {
          const f = ui.readForm(form);
          if (!f.clientId) return ui.toast("Choisissez un client", "warn");
          if (f.price != null && f.price < 0) return ui.toast("Le montant ne peut pas être négatif", "warn");
          if (f.dueDate && f.orderDate && f.dueDate < f.orderDate) return ui.toast("La livraison prévue précède la date de commande", "warn");
          const multi = (n) => U.$$(`[data-multi="${n}"]:checked`, form).map((i) => i.value);
          const prev = o.status;
          Object.assign(o, {
            clientId: f.clientId, service: f.service, status: f.status, request: f.request, prefs: f.prefs, notes: f.notes,
            items: multi("items"), widgetWishes: multi("widgetWishes"), widgetCount: f.widgetCount, universeId: f.universeId || null,
            orderDate: f.orderDate ? new Date(f.orderDate + "T12:00:00").toISOString() : (o.orderDate || U.nowISO()),
            dueDate: f.dueDate ? new Date(f.dueDate + "T12:00:00").toISOString() : null, price: f.price,
          });
          if (!id || prev !== o.status) o.history = (o.history || []).concat([{ status: o.status, at: U.nowISO() }]);
          if (o.status === "livree" && !o.deliveredAt) o.deliveredAt = U.nowISO();
          await st.save("orders", o, { log: ["order", id ? `CMD-${o.number} modifiée` : `CMD-${o.number} créée pour ${st.clientName(o.clientId)}`] });
          close(); ui.toast(id ? "Commande enregistrée" : `CMD-${o.number} créée`); SC.router.refresh();
        });
        const del = el.querySelector("[data-del]");
        del && del.addEventListener("click", async () => {
          if (!(await ui.confirm({ title: `Supprimer CMD-${o.number} ?`, message: "Les créations, images et fichiers exportés liés sont conservés et détachés de la commande.", confirm: "Supprimer", danger: true }))) return;
          for (const p of st.projectsOf("orderId", o.id)) { p.orderId = null; await st.save("projects", p, { touch: false }); }
          for (const a of st.state.assets.filter((a) => a.orderId === o.id)) { a.orderId = null; await st.save("assets", a, { touch: false }); }
          for (const x of st.exportsOf("orderId", o.id)) { x.orderId = null; await st.save("exports", x, { touch: false }); }
          await st.remove("orders", o.id, { log: ["order", `CMD-${o.number} supprimée`] });
          close(); ui.toast("Commande supprimée"); SC.router.refresh();
        });
        const go = el.querySelector("[data-link-go]");
        go && go.addEventListener("click", async () => {
          const p = st.get("projects", el.querySelector("[data-link]").value); if (!p) return;
          p.orderId = o.id; await st.save("projects", p, { touch: false, log: ["project", `« ${p.name} » associée à CMD-${o.number}`] });
          close(); ui.toast("Création associée"); openOrder(o.id);
        });
        const add = el.querySelector("[data-img-add]");
        add && add.addEventListener("click", async () => {
          const fl = await U.pickFiles({ accept: "image/jpeg,image/png,image/webp", multiple: true });
          let n = 0;
          for (const f of fl) { try { await st.addImage(f, { clientId: o.clientId, orderId: o.id, tag: "style" }); n++; } catch (err) { ui.toast(err.message, "warn", 3800); } }
          if (n) { st.log("asset", `${U.plural(n, "image ajoutée", "images ajoutées")} à CMD-${o.number}`); close(); openOrder(o.id); }
        });
      },
    });
    return m;
  }
  SC.orders.open = openOrder;

  /* ---------- Récapitulatif de commande (document HTML autonome, imprimable) ---------- */
  async function recapHTML(o) {
    const st = SC.store, c = st.get("clients", o.clientId) || {}, s = st.settings();
    const linked = st.projectsOf("orderId", o.id), files = st.exportsOf("orderId", o.id);
    const thumbs = {};
    for (const p of linked) { try { thumbs[p.id] = p.thumb || (p.kind === "widget" ? await SC.widgetRender.thumb(p.data.spec) : ""); } catch (e) { thumbs[p.id] = ""; } }
    const e = U.esc, label = (list, v) => (list.find((x) => x[0] === v) || [v, v])[1];
    const row = (k, v) => (v ? `<tr><th>${e(k)}</th><td>${v}</td></tr>` : "");
    return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Récapitulatif CMD-${o.number}</title>
<style>body{font:15px/1.5 -apple-system,"Segoe UI",Roboto,sans-serif;color:#1d1d1f;max-width:820px;margin:0 auto;padding:32px 24px}h1{font-size:26px;margin:0}h2{font-size:17px;margin:28px 0 8px;border-bottom:1px solid #ddd;padding-bottom:6px}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px;vertical-align:top;border-bottom:1px solid #eee}th{width:34%;color:#555;font-weight:600}.muted{color:#666}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.card{border:1px solid #e3e3e8;border-radius:12px;padding:10px}.card img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;background:#111}.tag{display:inline-block;background:#f0f0f4;border-radius:6px;padding:1px 7px;margin:2px 4px 2px 0;font-size:13px}
.note{background:#fff7e6;border:1px solid #f3d9a4;border-radius:10px;padding:10px 12px;font-size:14px}@media print{body{padding:0}}</style></head><body>
<p class="muted">${e(s.studioName)} · récapitulatif généré le ${e(U.fmt(U.nowISO(), "dt"))}</p>
<h1>Commande CMD-${o.number}</h1>
<h2>Client</h2><table>${row("Nom", e(c.name || "—"))}${row("E-mail", e(c.email || ""))}${row("Téléphone", e(c.phone || ""))}${row("Véhicule", e([c.vehicle && c.vehicle.model, c.vehicle && c.vehicle.year].filter(Boolean).join(" · ")))}${row("Version d’iOS", e((c.carplay && c.carplay.ios) || ""))}</table>
<h2>Commande</h2><table>${row("Statut", e(S.status(o.status).label))}${row("Prestation", e(S.service(o.service).label))}${row("Éléments commandés", (o.items || []).map((v) => `<span class="tag">${e(label(S.ORDER_ITEMS, v))}</span>`).join(""))}${row("Widgets souhaités", (o.widgetWishes || []).map((v) => `<span class="tag">${e(label(S.WIDGET_WISHES, v))}</span>`).join("") + (o.widgetCount ? ` <span class="muted">(${o.widgetCount} au total)</span>` : ""))}${row("Univers", o.universeId ? e(st.universe(o.universeId).name) : "")}${row("Demande", e(o.request || "").replace(/\n/g, "<br>"))}${row("Préférences et consignes", e(o.prefs || "").replace(/\n/g, "<br>"))}${row("Date de commande", e(U.fmt(orderDate(o), "long")))}${row("Livraison prévue", o.dueDate ? e(U.fmt(o.dueDate, "long")) : "")}${row("Montant", o.price != null && o.price !== "" ? e(`${o.price} €`) : "")}</table>
<h2>Créations (${linked.length})</h2>${linked.length ? `<div class="grid">${linked.map((p) => `<div class="card">${thumbs[p.id] ? `<img src="${thumbs[p.id]}" alt="">` : ""}<b>${e(p.name)}</b><div class="muted">${e(S.PROJECT_KINDS[p.kind] ? S.PROJECT_KINDS[p.kind].label : p.kind)}</div></div>`).join("")}</div>` : `<p class="muted">Aucune création liée.</p>`}
<h2>Fichiers livrables (${files.length})</h2>${files.length ? `<table>${files.map((x) => `<tr><td>${e(x.filename)}</td><td class="muted">${e(x.format || "")} · ${e(U.bytes(x.size || 0))}${x.check ? (x.check.ok ? " · vérifié" : " · à revoir") : ""}</td></tr>`).join("")}</table>` : `<p class="muted">Aucun fichier exporté pour cette commande.</p>`}
<h2>Historique</h2><table>${(o.history || []).map((h) => `<tr><td>${e(S.status(h.status).label)}</td><td class="muted">${e(U.fmt(h.at, "dt"))}</td></tr>`).join("")}</table>
<p class="note">Les widgets s’installent dans CarPlay uniquement via l’app iOS Studio CarPlay (iOS 26 ou plus récent), puis Réglages › Général › CarPlay. Un fichier PNG n’est pas un widget installable.</p>
</body></html>`;
  }
  async function recap(id) {
    const st = SC.store, o = st.get("orders", id);
    if (!o) return;
    const html = await recapHTML(o);
    ui.modal({
      title: `Récapitulatif CMD-${o.number}`, size: "xl", cls: "guide-sheet",
      body: `<iframe class="guide-frame" title="Récapitulatif de la commande" sandbox="allow-same-origin allow-modals"></iframe>`,
      foot: `<button class="btn ghost" data-close>Fermer</button><button class="btn" data-print>${U.icon("print")}Imprimer</button><button class="btn primary" data-dl>${U.icon("download")}Télécharger</button>`,
      onMount(el) {
        const fr = el.querySelector("iframe"); fr.srcdoc = html;
        el.querySelector("[data-print]").addEventListener("click", () => { try { fr.contentWindow.print(); } catch (e) { ui.toast("Impression impossible depuis cet aperçu : téléchargez le fichier", "warn"); } });
        el.querySelector("[data-dl]").addEventListener("click", async () => {
          const blob = new Blob([html], { type: "text/html" }), name = `recapitulatif-cmd-${o.number}.html`;
          U.download(blob, name);
          await SC.exporter.record({ blob, kind: "recap", orderId: o.id, clientId: o.clientId, filename: name, format: "HTML" });
          ui.toast("Récapitulatif téléchargé");
        });
      },
    });
  }
  SC.orders.recapHTML = recapHTML;
})(window.SC);
