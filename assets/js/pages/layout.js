/* Studio CarPlay — Plan CarPlay : répartition des widgets dans les piles de l'écran Widgets et réglages natifs recommandés.
   C'est un livrable « réglage guidé » : le client l'applique lui-même dans les réglages d'Apple, à l'aide du guide généré. */
(function (SC) {
  "use strict";
  const U = SC.util, ui = SC.ui, R = SC.widgetRender;
  const L = { id: null, name: "Plan CarPlay", clientId: null, orderId: null, universeId: null, data: null, hist: [], hi: -1, dirty: false, active: 0, scope: "client" };
  let root = null, keyH = null, unloadH = null, dragSrc = null;

  /* Widgets d'autres apps : libellés de planification, jamais simulés visuellement. */
  const OTHER = ["Calendrier", "Météo", "Horloge", "Rappels", "Maison", "Musique", "Podcasts", "Contacts"];
  const APPS = ["Plans", "Musique", "Téléphone", "Messages", "Podcasts", "Livres", "Calendrier", "Réglages"];

  const pushHist = () => {
    const s = JSON.stringify(L.data);
    if (L.hist[L.hi] === s) return;
    L.hist = L.hist.slice(0, L.hi + 1); L.hist.push(s);
    if (L.hist.length > 80) L.hist.shift();
    L.hi = L.hist.length - 1; L.dirty = true; state();
  };
  const normalize = (d) => {
    d.stacks = Array.isArray(d.stacks) ? d.stacks : [[]];
    while (d.stacks.length < 4) d.stacks.push([]);
    d.visibleStacks = U.clamp(+d.visibleStacks || 2, 1, 4);
    d.appOrder = Array.isArray(d.appOrder) ? d.appOrder : [];
    d.appearance = d.appearance || "automatique";
    d.wallpaper = d.wallpaper || ""; d.notes = d.notes || ""; d.internal = d.internal || "";
    return d;
  };

  /* ---------- Recommandations (profil du client, commande, widgets du plan) ----------
     Uniquement des constats vérifiables dans les données : rien n'est supposé sur le véhicule. */
  const studioIds = (d) => [...new Set(d.stacks.slice(0, d.visibleStacks).flat().filter((it) => it.type === "design").map((it) => it.id))];
  /* Emplacements de l'app iOS : les designs Studio, dans l'ordre d'apparition, vont dans « Emplacement 1, 2, 3 ». */
  const slotMap = (d) => studioIds(d).map((id, i) => ({ id, slot: i < 3 ? `Emplacement ${i + 1}` : "À attribuer : 3 emplacements seulement" }));
  const recommendations = (from = L) => {
    const st = SC.store, d = from.data, out = [];
    const c = st.get("clients", from.clientId), o = st.get("orders", from.orderId);
    if (!c) out.push(["info", "Aucun client rattaché", "Rattachez le plan à un client pour vérifier sa version d’iOS et son écran."]);
    else (SC.clientCompat ? SC.clientCompat(c) : []).forEach(([t, a, b]) => { if (t !== "ok") out.push([t === "danger" ? "danger" : t === "warn" ? "warn" : "info", a, b]); });
    const ids = studioIds(d), all = d.stacks.slice(0, d.visibleStacks);
    if (!ids.length) out.push(["warn", "Aucun widget Studio dans le plan", "Ajoutez au moins un widget créé dans Widget Studio."]);
    if (ids.length > 3) out.push(["warn", `${ids.length} widgets Studio différents`, "L’app iOS propose 3 emplacements CarPlay (et un emplacement « fond conservé », expérimental). Au-delà, regroupez ou remplacez des widgets."]);
    all.forEach((stack, i) => { if (!stack.length) out.push(["info", `Pile ${i + 1} vide`, "Une pile vide n’apparaît pas : réduisez le nombre de piles visibles ou ajoutez un widget."]); });
    all.forEach((stack, i) => { if (stack.length > 4) out.push(["info", `Pile ${i + 1} : ${stack.length} widgets`, "Au-delà de 3 ou 4 widgets, le conducteur fait beaucoup défiler : gardez l’essentiel en tête de pile."]); });
    const missing = all.flat().filter((it) => it.type === "design" && !st.get("projects", it.id)).length;
    if (missing) out.push(["danger", `${missing} widget(s) supprimé(s)`, "Retirez-les du plan ou remplacez-les."]);
    ids.forEach((id) => {
      const p = st.get("projects", id);
      if (!p || !p.data || !p.data.spec) return;
      const spec = p.data.spec, bad = R.checks(spec).contrasts.filter((x) => x.tone === "danger" && !/clair/.test(x.k));
      if (bad.length) out.push(["warn", `« ${p.name} » : contraste insuffisant`, bad.map((x) => x.k).join(" · ")]);
      if (spec.options && spec.options.keepBackgroundInCarPlay) out.push(["info", `« ${p.name} » garde son arrière-plan`, "À placer dans l’emplacement « Fond conservé » (expérimental : Apple peut l’atténuer)."]);
      const ly = (spec.layers || []).filter((l) => !l.hidden);
      if (SC.schema.isLayered(spec.content.kind) && ly.some((l) => l.type === "weather")) out.push(["info", `« ${p.name} » affiche la météo`, "Données WeatherKit : nécessite la capacité WeatherKit de l’app et une connexion de l’iPhone. Sans données, le widget affiche « --° »."]);
    });
    if (o && o.widgetCount != null && o.widgetCount !== "" && +o.widgetCount !== ids.length) out.push(["info", `Commande CMD-${o.number} : ${o.widgetCount} widget(s) demandé(s)`, `Le plan en contient ${ids.length}.`]);
    if (d.appearance !== "toujours-sombre" && ids.some((id) => { const p = st.get("projects", id); return p && R.checks(p.data.spec).contrasts.some((x) => /clair/.test(x.k) && x.tone !== "ok"); }))
      out.push(["info", "Apparence conseillée : toujours sombre", "Au moins un widget est peu lisible sur le fond clair de CarPlay."]);
    return out;
  };
  SC.layoutPlan = { recommendations, slotMap };
  const fresh = ({ clientId = null, orderId = null } = {}) => {
    const o = SC.store.get("orders", orderId);
    clientId = clientId || (o && o.clientId) || null;
    const d = SC.projects.defaults("layout", { clientId }), c = SC.store.get("clients", clientId);
    Object.assign(L, { id: null, name: "Plan CarPlay" + (c ? " · " + c.name.split(" ")[0] : ""), clientId, orderId, universeId: d.universeId, data: normalize(d.data), hist: [], hi: -1, active: 0 });
    pushHist(); L.dirty = false;
  };
  const load = (id) => {
    const p = SC.store.get("projects", id);
    if (!p || p.kind !== "layout") { ui.toast("Plan introuvable", "warn"); return fresh(); }
    Object.assign(L, { id: p.id, name: p.name, clientId: p.clientId, orderId: p.orderId, universeId: p.universeId, data: normalize(U.deepClone(p.data || {})), hist: [], hi: -1, active: 0 });
    pushHist(); L.dirty = false;
  };
  const flush = () => {
    if (!L.dirty || !L.data) return;
    const copy = { ...L, data: U.deepClone(L.data) };
    L.dirty = false;
    save({ silent: true, from: copy }).then(() => ui.toast(copy.id ? `« ${copy.name} » enregistré` : "Brouillon enregistré dans Créations"));
  };
  const prepare = (params) => {
    /* Création supprimée ou données restaurées entre-temps : on repart d'un état propre */
    if (L.id && !SC.store.get("projects", L.id)) Object.assign(L, { id: null, data: null, dirty: false });
    if (L.clientId && !SC.store.get("clients", L.clientId)) L.clientId = null;
    if (L.orderId && !SC.store.get("orders", L.orderId)) L.orderId = null;
    if (params.id) { if (L.id !== params.id) { flush(); load(params.id); } }
    else if (params.new) { flush(); fresh({ clientId: params.client, orderId: params.order }); SC.router.replaceParams({}); }
    else if (!L.data) fresh();
    else if (L.id) SC.router.replaceParams({ id: L.id });
  };
  async function save({ silent = false, from = L } = {}) {
    const st = SC.store;
    const p = (from.id && st.get("projects", from.id)) || { kind: "layout", thumb: "" };
    Object.assign(p, { name: (from.name || "").trim() || "Plan CarPlay", clientId: from.clientId, orderId: from.orderId, universeId: from.universeId, data: U.deepClone(from.data) });
    const isNew = !from.id;
    await st.save("projects", p, { log: ["project", `${isNew ? "Plan CarPlay créé" : "Plan CarPlay enregistré"} : ${p.name}`] });
    if (from === L) { L.id = p.id; L.dirty = false; if (SC.router.current() === "layout") SC.router.replaceParams({ id: p.id }); state(); }
    if (!silent) ui.toast("Plan enregistré");
    return p;
  }

  /* ---------- Rendu ---------- */
  const widgetName = (id) => (SC.store.get("projects", id) || {}).name || "Widget supprimé";
  const itemHTML = (it, s, i) => {
    const isD = it.type === "design", exists = !isD || SC.store.get("projects", it.id);
    return `<li class="st-item ${isD ? "design" : "other"} ${exists ? "" : "missing"}" draggable="true" data-from="${s},${i}">
      <span class="st-vis">${isD ? `<canvas data-w="${it.id}"></canvas>` : U.icon("widget", "sm")}</span>
      <span class="grow"><span class="small ellipsis" title="${isD ? U.esc(widgetName(it.id)) : U.esc(it.label)}">${isD ? U.esc(widgetName(it.id)) : U.esc(it.label)}</span><span class="tiny faint">${isD ? "Studio CarPlay" : "Autre app · non simulé"}</span></span>
      <span class="st-act"><button class="icon-btn sm" data-mv="${s},${i},-1" aria-label="Monter">${U.icon("up", "sm")}</button><button class="icon-btn sm" data-mv="${s},${i},1" aria-label="Descendre">${U.icon("down", "sm")}</button><button class="icon-btn sm" data-rm="${s},${i}" aria-label="Retirer">${U.icon("x", "sm")}</button></span></li>`;
  };
  const stacksHTML = () => {
    const d = L.data;
    return d.stacks.slice(0, d.visibleStacks).map((st, s) => `<div class="stack-col ${L.active === s ? "on" : ""}" data-stack="${s}">
        <div class="row between"><b class="small">Pile ${s + 1}</b><span class="tiny faint">${U.plural(st.length, "widget", "widgets")}</span></div>
        <ol class="st-list">${st.map((it, i) => itemHTML(it, s, i)).join("") || `<li class="st-empty">Déposez ou ajoutez des widgets</li>`}</ol>
        ${L.active === s ? "" : `<button class="btn sm ghost st-target" data-target="${s}">Ajouter ici</button>`}</div>`).join("");
  };
  const schemaHTML = () => `<div class="schema" style="--n:${L.data.visibleStacks}">${L.data.stacks.slice(0, L.data.visibleStacks).map((st, s) => {
      const top = st[0];
      return `<div class="schema-slot">${!top ? `<div class="schema-empty">Pile ${s + 1} vide</div>` : top.type === "design" && SC.store.get("projects", top.id) ? `<canvas data-top="${top.id}"></canvas>` : `<div class="schema-other">${U.icon("widget")}<span>${U.esc(top.label || widgetName(top.id))}</span><small>Autre app, non simulé</small></div>`}
        ${st.length > 1 ? `<span class="schema-more">+${st.length - 1} dans la pile</span>` : ""}</div>`;
    }).join("")}</div>`;

  const sourceHTML = () => {
    const st = SC.store;
    const mine = st.state.projects.filter((p) => p.kind === "widget" && (L.scope === "all" || !L.clientId || p.clientId === L.clientId));
    return `<div class="row between"><h4>Widgets Studio</h4>${L.clientId ? ui.seg("scope", [["client", "Client"], ["all", "Tous"]], L.scope) : ""}</div>
      <div class="src-list">${mine.map((p) => `<button class="src" draggable="true" data-add='${U.esc(JSON.stringify({ type: "design", id: p.id }))}'><canvas data-w="${p.id}"></canvas><span class="small ellipsis" title="${U.esc(p.name)}">${U.esc(p.name)}</span>${U.icon("plus", "sm")}</button>`).join("") || `<p class="tiny faint">Aucun widget${L.clientId ? " pour ce client" : ""}. <a class="link-u" href="#widget-studio?new=1${L.clientId ? "&client=" + L.clientId : ""}">Créer un widget</a></p>`}</div>
      <h4 class="mt-20">Widgets d’autres apps</h4>
      <p class="tiny faint mb-6">Libellés de planification. Disponibilité à confirmer sur l’iPhone du client.</p>
      <div class="chips">${OTHER.map((l) => `<button class="chip" draggable="true" data-add='${U.esc(JSON.stringify({ type: "system", label: l + " (Apple)" }))}'>${U.icon("plus", "sm")}${l}</button>`).join("")}<button class="chip" data-custom>${U.icon("plus", "sm")}Autre app…</button></div>`;
  };

  const recoHTML = () => {
    const list = recommendations();
    return list.length ? list.map(([t, a, b]) => `<div class="note ${t === "danger" || t === "warn" ? "warn" : "info"}">${U.icon(t === "info" ? "info" : "alert")}<div><b>${U.esc(a)}</b><br>${U.esc(b)}</div></div>`).join("")
      : `<div class="note ok">${U.icon("check")}<div><b>Aucun point bloquant détecté</b><br>À confirmer sur l’iPhone et dans le véhicule du client.</div></div>`;
  };
  /* Trois niveaux, jamais confondus : ce plan, les widgets réels de l'app iOS, les réglages faits par le client. */
  const levelsHTML = () => `<div class="levels">
      <div class="level"><b>${U.icon("layout", "sm")}Plan Studio</b><span>Ce document : organisation conseillée des piles et réglages. Il ne s’installe pas.</span></div>
      <div class="level"><b>${U.icon("widget", "sm")}Widgets WidgetKit</b><span>Les widgets réels, affichés par l’app iOS Studio CarPlay (pack importé, emplacements 1 à 3).</span></div>
      <div class="level"><b>${U.icon("settings", "sm")}Réglages iOS</b><span>Faits par le client : Réglages › Général › CarPlay › véhicule › Widgets. Rien n’est installé automatiquement.</span></div></div>`;
  const settingsHTML = () => {
    const d = L.data, st = SC.store, orders = st.state.orders.filter((o) => !L.clientId || o.clientId === L.clientId);
    return `<h4>Réglages natifs recommandés</h4>
      <label class="field"><span>Fond d’écran CarPlay (parmi ceux d’Apple)</span><input class="input" data-f="wallpaper" value="${U.esc(d.wallpaper)}" placeholder="Ex. fond Apple sombre, teinte violette" maxlength="120"><span class="hint">Aucune image personnalisée n’est possible : décrivez le fond Apple conseillé.</span></label>
      <div class="field"><span class="field-label">Apparence</span>${ui.seg("appearance", [["automatique", "Automatique"], ["toujours-sombre", "Toujours sombre"]], d.appearance, 'style="width:100%"')}</div>
      <div class="field"><span class="field-label">Ordre des apps sur l’écran d’accueil</span>
        <ol class="app-order">${d.appOrder.map((a, i) => `<li><span class="num faint">${i + 1}</span><span class="grow">${U.esc(a)}</span><button class="icon-btn sm" data-app-mv="${i},-1" aria-label="Monter">${U.icon("up", "sm")}</button><button class="icon-btn sm" data-app-mv="${i},1" aria-label="Descendre">${U.icon("down", "sm")}</button><button class="icon-btn sm" data-app-rm="${i}" aria-label="Retirer">${U.icon("x", "sm")}</button></li>`).join("")}</ol>
        <div class="chips mt-8">${APPS.filter((a) => !d.appOrder.includes(a)).map((a) => `<button class="chip" data-app-add="${a}">${U.icon("plus", "sm")}${a}</button>`).join("")}<button class="chip" data-app-custom>${U.icon("plus", "sm")}Autre…</button></div></div>
      <label class="field"><span>Remarques pour le client <span class="hint">figurent dans le guide et le récapitulatif</span></span><textarea class="textarea" rows="3" data-f="notes" maxlength="400">${U.esc(d.notes)}</textarea></label>
      <label class="field"><span>Notes internes <span class="hint">jamais transmises au client</span></span><textarea class="textarea" rows="2" data-f="internal" maxlength="400">${U.esc(d.internal)}</textarea></label>
      <h4 class="mt-20">Recommandations</h4>
      <div class="stack reco-list" style="gap:8px" data-reco>${recoHTML()}</div>
      <h4 class="mt-20">Rattachement</h4>
      <label class="field"><span>Client</span><select class="select" data-meta="clientId"><option value="">Sans client</option>${ui.options(st.state.clients.map((c) => [c.id, c.name]), L.clientId)}</select></label>
      <label class="field"><span>Commande</span><select class="select" data-meta="orderId"><option value="">Aucune commande</option>${ui.options(orders.map((o) => [o.id, `CMD-${o.number} · ${st.clientName(o.clientId)}`]), L.orderId)}</select></label>`;
  };

  const draw = () => {
    if (!root) return;
    U.$$("canvas[data-w]", root).forEach((c) => { const p = SC.store.get("projects", c.dataset.w); if (p) R.render(c, p.data.spec, { context: "carplay", scale: 0.6 }); });
    U.$$("canvas[data-top]", root).forEach((c) => { const p = SC.store.get("projects", c.dataset.top); if (p) R.render(c, p.data.spec, { context: "carplay", scale: 1.6 }); });
  };
  const redraw = () => {
    if (!root) return;
    root.querySelector("[data-stacks]").innerHTML = stacksHTML();
    root.querySelector("[data-schema]").innerHTML = schemaHTML();
    root.querySelector("[data-src]").innerHTML = sourceHTML();
    root.querySelector("[data-vis-n]").innerHTML = ui.seg("visible", [["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]], String(L.data.visibleStacks));
    const sp = root.querySelector("[data-settings]"), sc = sp.scrollTop; sp.innerHTML = settingsHTML(); sp.scrollTop = sc;
    draw(); state();
  };
  const state = () => {
    if (!root) return;
    const el = root.querySelector("[data-state]");
    if (el) el.innerHTML = (!L.id ? ui.badge("Brouillon", "warn") : L.dirty ? ui.badge("Modifié", "warn") : ui.badge("Enregistré", "ok")) + ui.installBadge("guide");
    const u = root.querySelector("[data-undo]"), r = root.querySelector("[data-redo]");
    if (u) u.disabled = L.hi <= 0;
    if (r) r.disabled = L.hi >= L.hist.length - 1;
  };
  const changed = () => { pushHist(); redraw(); };

  /* ---------- Page ---------- */
  SC.pages.layout = {
    title: "Plan CarPlay", icon: "layout",
    render(params) {
      prepare(params);
      return `<div class="editor-head" data-reveal><div><div class="eyebrow">Studio · Configuration guidée</div><h1 class="page-title">Plan CarPlay</h1></div><div class="row wrap" data-state></div></div>
        <div class="editor" data-reveal>
          <div class="ed-bar">
            <input class="input ed-name" data-name value="${U.esc(L.name)}" maxlength="60" aria-label="Nom du plan">
            <span class="grow"></span>
            <button class="icon-btn" data-undo data-act="ly.undo" aria-label="Annuler" data-tip="Annuler (⌘Z)">${U.icon("undo")}</button>
            <button class="icon-btn" data-redo data-act="ly.redo" aria-label="Rétablir" data-tip="Rétablir (⇧⌘Z)">${U.icon("redo")}</button>
            <span class="ed-sep"></span>
            <button class="btn sm ghost" data-act="ly.open" aria-label="Ouvrir">${U.icon("folder")}<span class="lbl">Ouvrir</span></button>
            <button class="btn sm ghost" data-act="ly.duplicate" aria-label="Dupliquer">${U.icon("copy")}<span class="lbl">Dupliquer</span></button>
            <button class="btn sm ghost" data-act="ly.asTemplate" aria-label="Enregistrer comme modèle" data-tip="Enregistrer comme modèle réutilisable">${U.icon("templates")}<span class="lbl">Modèle</span></button>
            <button class="btn sm ghost" data-act="ly.recap" aria-label="Récapitulatif">${U.icon("print")}<span class="lbl">Récapitulatif</span></button>
            <button class="btn sm" data-act="ly.guide" aria-label="Guide client">${U.icon("eye")}<span class="lbl">Guide client</span></button>
            <button class="btn sm primary" data-act="ly.save">${U.icon("save")}Enregistrer</button>
          </div>
          <div class="ed-body three layout-body">
            <aside class="ed-inspector left" data-src>${sourceHTML()}</aside>
            <section class="ed-stage layout-stage">
              ${levelsHTML()}
              <div class="row between wrap mt-14"><div><h4>Piles de l’écran Widgets</h4><p class="tiny faint">Dans chaque pile, le premier widget est affiché ; les suivants se font défiler par le conducteur.</p></div>
                <div class="row"><span class="tiny faint">Piles visibles</span><span data-vis-n>${ui.seg("visible", [["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]], String(L.data.visibleStacks))}</span></div></div>
              <div class="stacks-grid" data-stacks>${stacksHTML()}</div>
              <div class="row between mt-20"><h4>Schéma de l’écran Widgets</h4>${ui.installBadge("preview")}</div>
              <div data-schema>${schemaHTML()}</div>
              <p class="stage-legend">${U.icon("info", "sm")}<span>Schéma indicatif, pas une capture de CarPlay. Le nombre de piles et la grille dépendent de l’écran du véhicule ; les widgets Studio apparaissent comme dans CarPlay (en couleur, sans arrière-plan). Les widgets d’autres apps ne sont pas reproduits.</span></p>
            </section>
            <aside class="ed-inspector" data-settings>${settingsHTML()}</aside>
          </div>
        </div>`;
    },
    mount(r) {
      root = r; state(); draw();
      r.querySelector("[data-name]").addEventListener("input", (e) => { L.name = e.target.value; L.dirty = true; state(); });
      r.addEventListener("input", (e) => { const f = e.target.dataset.f; if (f) { L.data[f] = e.target.value; L.dirty = true; state(); } });
      r.addEventListener("change", (e) => {
        const t = e.target;
        if (t.dataset.f) return pushHist();
        if (t.dataset.meta) {
          L[t.dataset.meta] = t.value || null;
          if (t.dataset.meta === "clientId" && L.orderId && (SC.store.get("orders", L.orderId) || {}).clientId !== L.clientId) L.orderId = null;
          L.dirty = true; redraw();
        }
      });
      r.addEventListener("click", async (e) => {
        const g = (s) => e.target.closest(s), d = L.data;
        let b;
        if ((b = g("[data-seg]"))) {
          const k = b.dataset.seg, v = b.dataset.v;
          if (k === "visible") { d.visibleStacks = +v; L.active = Math.min(L.active, d.visibleStacks - 1); return changed(); }
          if (k === "appearance") { d.appearance = v; return changed(); }
          if (k === "scope") { L.scope = v; return redraw(); }
        }
        if ((b = g("[data-target]"))) { L.active = +b.dataset.target; return redraw(); }
        if ((b = g("[data-add]"))) { d.stacks[L.active].push(JSON.parse(b.dataset.add)); return changed(); }
        if (g("[data-custom]")) { const v = await ui.prompt({ title: "Widget d’une autre app", label: "Nom de l’app et du widget", value: "" }); if (v) { d.stacks[L.active].push({ type: "system", label: v }); changed(); } return; }
        if ((b = g("[data-mv]"))) { const [s, i, k] = b.dataset.mv.split(",").map(Number), arr = d.stacks[s], j = i + k; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; return changed(); }
        if ((b = g("[data-rm]"))) { const [s, i] = b.dataset.rm.split(",").map(Number); d.stacks[s].splice(i, 1); return changed(); }
        if ((b = g("[data-app-add]"))) { d.appOrder.push(b.dataset.appAdd); return changed(); }
        if (g("[data-app-custom]")) { const v = await ui.prompt({ title: "Ajouter une app", label: "Nom de l’app", value: "" }); if (v) { d.appOrder.push(v); changed(); } return; }
        if ((b = g("[data-app-mv]"))) { const [i, k] = b.dataset.appMv.split(",").map(Number), j = i + k; if (j < 0 || j >= d.appOrder.length) return; [d.appOrder[i], d.appOrder[j]] = [d.appOrder[j], d.appOrder[i]]; return changed(); }
        if ((b = g("[data-app-rm]"))) { d.appOrder.splice(+b.dataset.appRm, 1); return changed(); }
        if ((b = g(".stack-col")) && !g("button")) { L.active = +b.dataset.stack; redraw(); }
      });
      /* Glisser-déposer : depuis la liste des sources ou entre piles */
      r.addEventListener("dragstart", (e) => {
        const it = e.target.closest("[data-from],[data-add]");
        if (!it) return;
        dragSrc = it.dataset.from ? { from: it.dataset.from.split(",").map(Number) } : { add: JSON.parse(it.dataset.add) };
        e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", "studio");
        it.classList.add("dragging");
      });
      r.addEventListener("dragend", (e) => { const it = e.target.closest("[draggable]"); if (it) it.classList.remove("dragging"); U.$$(".stack-col.over", r).forEach((c) => c.classList.remove("over")); dragSrc = null; });
      r.addEventListener("dragover", (e) => { const c = e.target.closest(".stack-col"); if (c && dragSrc) { e.preventDefault(); U.$$(".stack-col.over", r).forEach((x) => x !== c && x.classList.remove("over")); c.classList.add("over"); } });
      r.addEventListener("drop", (e) => {
        const c = e.target.closest(".stack-col");
        if (!c || !dragSrc) return;
        e.preventDefault();
        const to = +c.dataset.stack, li = e.target.closest(".st-item"), d = L.data;
        let item;
        if (dragSrc.from) { const [s, i] = dragSrc.from; item = d.stacks[s].splice(i, 1)[0]; }
        else item = dragSrc.add;
        let at = d.stacks[to].length;
        /* Déposé sur un widget : prend sa place (avant lui en remontant, après lui en descendant) */
        if (li && li.dataset.from) { const [s2, i2] = li.dataset.from.split(",").map(Number); if (s2 === to) at = i2; }
        d.stacks[to].splice(Math.min(at, d.stacks[to].length), 0, item);
        L.active = to; dragSrc = null; changed();
      });
      keyH = (e) => {
        if (ui.hasModal()) return;
        const mod = e.metaKey || e.ctrlKey;
        if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
        else if (mod && e.key.toLowerCase() === "z" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); SC.actions[e.shiftKey ? "ly.redo" : "ly.undo"](); }
      };
      document.addEventListener("keydown", keyH);
      unloadH = (e) => { if (L.dirty) { e.preventDefault(); e.returnValue = ""; } };
      addEventListener("beforeunload", unloadH);
    },
    unmount() { document.removeEventListener("keydown", keyH); removeEventListener("beforeunload", unloadH); root = null; if (L.id) flush(); },
  };

  /* ---------- Actions ---------- */
  const step = (k) => { const j = L.hi + k; if (j < 0 || j >= L.hist.length) return; L.hi = j; L.data = JSON.parse(L.hist[j]); L.dirty = true; redraw(); };
  /* ---------- Récapitulatif du plan (document HTML autonome, imprimable, sans notes internes) ---------- */
  async function recapHTML(p) {
    const st = SC.store, d = normalize(U.deepClone(p.data)), e = U.esc, s = st.settings();
    const c = st.get("clients", p.clientId), o = st.get("orders", p.orderId);
    const imgs = {};
    for (const id of studioIds(d)) {
      const w = st.get("projects", id);
      if (!w) continue;
      try { const cv = document.createElement("canvas"); await R.render(cv, w.data.spec, { context: "carplay", scale: 2, showBounds: false, stage: "#1C1C1E" }); imgs[id] = cv.toDataURL("image/png"); } catch (err) { imgs[id] = ""; }
    }
    const name = (it) => (it.type === "design" ? (st.get("projects", it.id) || {}).name || "Widget supprimé" : it.label);
    const slots = slotMap(d), reco = recommendations({ ...p, data: d });
    const stacks = d.stacks.slice(0, d.visibleStacks).map((stack, i) => `<div class="pile"><h3>Pile ${i + 1}</h3>${stack.length ? `<ol>${stack.map((it, j) => `<li>${it.type === "design" && imgs[it.id] ? `<img src="${imgs[it.id]}" alt="">` : `<span class="other">Autre app</span>`}<span><b>${e(name(it))}</b><br><span class="muted">${it.type === "design" ? (j === 0 ? "Studio CarPlay · affiché en premier" : "Studio CarPlay") : "Widget d’une autre app (non reproduit)"}</span></span></li>`).join("")}</ol>` : `<p class="muted">Vide</p>`}</div>`).join("");
    return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Plan CarPlay · ${e(p.name)}</title>
<style>body{font:15px/1.5 -apple-system,"Segoe UI",Roboto,sans-serif;color:#1d1d1f;max-width:860px;margin:0 auto;padding:32px 24px}h1{font-size:26px;margin:0}h2{font-size:17px;margin:28px 0 8px;border-bottom:1px solid #ddd;padding-bottom:6px}h3{font-size:15px;margin:0 0 8px}
.muted{color:#666}.levels{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.levels div{border:1px solid #e3e3e8;border-radius:12px;padding:10px 12px;font-size:14px}
.piles{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}.pile{border:1px solid #e3e3e8;border-radius:12px;padding:12px}.pile ol{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.pile li{display:flex;gap:10px;align-items:center}.pile img{width:64px;height:64px;border-radius:14px;flex:none}.other{width:64px;height:64px;border-radius:14px;flex:none;display:grid;place-items:center;background:#f0f0f4;font-size:11px;color:#666;text-align:center}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px;vertical-align:top;border-bottom:1px solid #eee}th{width:34%;color:#555;font-weight:600}
.reco{border-radius:10px;padding:8px 12px;margin:6px 0;font-size:14px;background:#f5f5f7}.reco.warn,.reco.danger{background:#fff7e6;border:1px solid #f3d9a4}.note{background:#eef5ff;border:1px solid #c9dcf7;border-radius:10px;padding:10px 12px;font-size:14px}
@media (max-width:640px){.levels{grid-template-columns:1fr}}@media print{body{padding:0}}</style></head><body>
<p class="muted">${e(s.studioName)} · récapitulatif généré le ${e(U.fmt(U.nowISO(), "dt"))}</p>
<h1>${e(p.name)}</h1>
<p class="muted">${c ? e(c.name) : "Sans client"}${o ? ` · commande CMD-${o.number}` : ""}${c && c.vehicle && c.vehicle.model ? ` · ${e(c.vehicle.model)}${c.vehicle.year ? " " + e(c.vehicle.year) : ""}` : ""}</p>
<h2>Trois niveaux à ne pas confondre</h2>
<div class="levels"><div><b>Ce plan</b><br>Organisation conseillée. Il ne s’installe pas.</div><div><b>Widgets réels</b><br>Affichés par l’app iOS Studio CarPlay (iOS 26 ou plus récent), à partir du pack importé.</div><div><b>Réglages iOS</b><br>Faits par vous : Réglages › Général › CarPlay › votre véhicule › Widgets.</div></div>
<h2>Piles de l’écran Widgets (${d.visibleStacks})</h2><div class="piles">${stacks}</div>
<p class="muted">Aperçus des widgets Studio tels que CarPlay les affiche (en couleur, sans arrière-plan, sur fond sombre). La grille réelle dépend de l’écran du véhicule.</p>
<h2>Emplacements dans l’app Studio CarPlay</h2>${slots.length ? `<table>${slots.map((x) => `<tr><th>${e((st.get("projects", x.id) || {}).name || "Widget supprimé")}</th><td>${e(x.slot)}</td></tr>`).join("")}</table>` : `<p class="muted">Aucun widget Studio.</p>`}
<h2>Réglages conseillés</h2><table><tr><th>Apparence de CarPlay</th><td>${d.appearance === "toujours-sombre" ? "Toujours sombre" : "Automatique"}</td></tr>${d.wallpaper ? `<tr><th>Fond d’écran CarPlay (Apple)</th><td>${e(d.wallpaper)}</td></tr>` : ""}${d.appOrder.length ? `<tr><th>Ordre des apps</th><td>${d.appOrder.map((a, i) => `${i + 1}. ${e(a)}`).join("<br>")}</td></tr>` : ""}</table>
${d.notes ? `<h2>Remarques</h2><p>${e(d.notes).replace(/\n/g, "<br>")}</p>` : ""}
<h2>Points de vigilance</h2>${reco.length ? reco.map(([t, a, b]) => `<div class="reco ${t}"><b>${e(a)}</b><br>${e(b)}</div>`).join("") : `<p class="muted">Aucun point bloquant détecté dans les données. À confirmer sur l’iPhone et dans le véhicule.</p>`}
<p class="note">Rien n’est installé automatiquement : les widgets s’ajoutent dans les réglages de l’iPhone, à partir de l’app iOS. Le fond d’écran de CarPlay se choisit parmi ceux d’Apple ; une image personnelle n’est pas possible.</p>
</body></html>`;
  }
  SC.actions["ly.recap"] = async () => {
    const p = await save({ silent: true });
    const html = await recapHTML(p);
    ui.modal({
      title: `Récapitulatif · ${p.name}`, size: "xl", cls: "guide-sheet",
      body: `<iframe class="guide-frame" title="Récapitulatif du plan CarPlay" sandbox="allow-same-origin allow-modals"></iframe>`,
      foot: `<span class="tiny faint left">Les notes internes ne figurent pas dans ce document.</span><button class="btn ghost" data-close>Fermer</button><button class="btn" data-print>${U.icon("print")}Imprimer</button><button class="btn primary" data-dl>${U.icon("download")}Télécharger</button>`,
      onMount(el) {
        const fr = el.querySelector("iframe"); fr.srcdoc = html;
        el.querySelector("[data-print]").addEventListener("click", () => { try { fr.contentWindow.print(); } catch (e) { ui.toast("Impression impossible depuis cet aperçu : téléchargez le fichier", "warn"); } });
        el.querySelector("[data-dl]").addEventListener("click", async () => {
          const blob = new Blob([html], { type: "text/html" }), name = `plan-carplay-${U.slug(p.name)}.html`;
          U.download(blob, name);
          await SC.exporter.record({ blob, kind: "recap", projectId: p.id, clientId: p.clientId, orderId: p.orderId, filename: name, format: "HTML" });
          ui.toast("Récapitulatif téléchargé");
        });
      },
    });
  };
  SC.layoutPlan.recapHTML = recapHTML;
  SC.actions["ly.undo"] = () => step(-1);
  SC.actions["ly.redo"] = () => step(1);
  SC.actions["ly.save"] = () => save();
  SC.actions["ly.asTemplate"] = async () => { const p = await save({ silent: true }); if (p) SC.projects.saveAsTemplate(p.id); };
  SC.actions["ly.duplicate"] = async () => { const p = await save({ silent: true }); const c = await SC.projects.duplicate(p.id); if (c) SC.router.go("layout", { id: c.id }); };
  SC.actions["ly.open"] = () => {
    const list = SC.store.state.projects.filter((p) => p.kind === "layout");
    ui.modal({
      title: "Ouvrir un plan CarPlay", size: "lg",
      body: list.length ? `<div class="grid g-3">${list.map((p) => ui.projectCard(p, { compact: true }).replace("data-reveal", "")).join("")}</div>` : ui.empty("layout", "Aucun plan enregistré"),
      foot: `<button class="btn ghost" data-close>Fermer</button><a class="btn primary" href="#layout?new=1" data-close>${U.icon("plus")}Nouveau plan</a>`,
      onMount: (el, close) => el.addEventListener("click", (e) => { if (e.target.closest(".pcard")) close(); }),
    });
  };
  SC.actions["ly.guide"] = async () => {
    const p = await save({ silent: true }), st = SC.store;
    const ids = [...new Set(p.data.stacks.flat().filter((it) => it.type === "design").map((it) => it.id))];
    const widgets = ids.map((id) => st.get("projects", id)).filter(Boolean);
    const renders = {};
    for (const w of widgets) renders[w.id] = await U.blobToDataURL(await R.png(w.data.spec, { context: "carplay", scale: 2 }));
    const html = SC.guide.html({ order: st.get("orders", p.orderId), client: st.get("clients", p.clientId), widgets, wallpapers: [], layouts: [p], renders, files: [], packName: "widgets" + SC.pack.EXT });
    ui.modal({
      title: "Guide client · aperçu", size: "xl", cls: "guide-sheet",
      body: `<iframe class="guide-frame" title="Guide d’installation" sandbox="allow-same-origin"></iframe>`,
      foot: `<span class="tiny faint left">Le guide complet (widgets, fonds, fichiers) est généré dans Livraisons.</span><button class="btn ghost" data-close>Fermer</button><button class="btn primary" data-dl>${U.icon("export")}Télécharger le guide</button>`,
      onMount(el) {
        el.querySelector("iframe").srcdoc = html;
        el.querySelector("[data-dl]").addEventListener("click", () => {
          const name = `guide-${U.slug(p.name)}.html`;
          U.download(new Blob([html], { type: "text/html" }), name);
          SC.exporter.record({ blob: new Blob([html], { type: "text/html" }), kind: "guide", projectId: p.id, clientId: p.clientId, orderId: p.orderId, filename: name, format: "HTML", size: html.length });
        });
      },
    });
  };
})(window.SC);
