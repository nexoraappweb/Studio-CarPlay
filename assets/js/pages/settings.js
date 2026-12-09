/* Studio CarPlay — Réglages : identité du studio, app iOS, données (sauvegarde, restauration, réinitialisation),
   préparation Supabase et informations. */
(function (SC) {
  "use strict";
  const U = SC.util, ui = SC.ui;
  const VERSION = "3.3.0";

  const TABLE_LABELS = { clients: "Clients", orders: "Commandes", projects: "Créations", assets: "Images", exports: "Exports", universes: "Univers", templates: "Modèles personnels", activity: "Activité" };

  SC.pages.settings = {
    title: "Réglages", icon: "settings",
    render() {
      const st = SC.store, s = st.settings(), init = st.meta.initialized || {};
      return ui.head({ eyebrow: "Atelier", title: "Réglages", sub: "Identité du studio, app iOS de livraison et gestion des données." }) +
        `<div class="grid g-2">
          <form class="card" data-form="studio" data-reveal onsubmit="return false"><h3>Studio</h3>
            <label class="field mt-14"><span>Nom du studio</span><input class="input" name="studioName" value="${U.esc(s.studioName)}" maxlength="40"></label>
            <label class="field"><span>E-mail d’assistance <span class="hint">repris dans le guide client</span></span><input class="input" type="email" name="supportEmail" value="${U.esc(s.supportEmail)}" placeholder="contact@…"></label>
            <div class="card-foot"><button class="btn primary sm" data-save="studio">Enregistrer</button></div></form>
          <form class="card" data-form="app" data-reveal onsubmit="return false"><div class="row between"><h3>App iOS de livraison</h3>${ui.installBadge("carplay")}</div>
            <p class="tiny faint mt-8">Ces valeurs doivent correspondre au projet Xcode (ios/project.yml). Le lien est inscrit dans chaque guide client.</p>
            <label class="field mt-14"><span>Nom de l’app</span><input class="input" name="appName" value="${U.esc(s.appName)}" maxlength="40"></label>
            <label class="field"><span>Lien TestFlight ou App Store</span><input class="input" type="url" name="appLink" value="${U.esc(s.appLink)}" placeholder="https://testflight.apple.com/join/…"></label>
            <div class="form-grid"><label class="field"><span>Bundle ID</span><input class="input mono" name="bundleId" value="${U.esc(s.bundleId)}"></label>
            <label class="field"><span>App Group</span><input class="input mono" name="appGroup" value="${U.esc(s.appGroup)}"></label></div>
            <div class="card-foot"><button class="btn primary sm" data-save="app">Enregistrer</button></div></form>
        </div>
        <div class="grid g-2 mt-14">
          <section class="card" data-reveal><div class="row between"><h3>Données</h3><span class="badge ${st.mode === "memory" ? "danger" : "ok"}">${st.mode === "memory" ? "Mémoire temporaire" : "IndexedDB · cet appareil"}</span></div>
            <dl class="kv small mt-14">${Object.entries(TABLE_LABELS).map(([t, l]) => `<dt>${l}</dt><dd class="num">${st.state[t].length}</dd>`).join("")}<dt>Espace utilisé</dt><dd data-usage>…</dd><dt>Stockage persistant</dt><dd data-persist>…</dd></dl>
            <div class="row wrap mt-14"><button class="btn sm primary" data-act="data.backup">${U.icon("save")}Sauvegarder</button><button class="btn sm" data-act="data.restore">${U.icon("upload")}Restaurer</button><button class="btn sm ghost" data-act="data.persist">${U.icon("lock")}Protéger du nettoyage</button></div>
            <p class="tiny faint mt-8">La sauvegarde est un fichier JSON unique contenant toutes les données, images et fichiers exportés conservés. Elle permet de changer d’appareil ou de navigateur.</p>
            <dl class="kv small mt-8"><dt>Dernière sauvegarde</dt><dd data-lastbackup>${st.meta.lastBackup ? `${U.esc(U.fmt(st.meta.lastBackup, "dt"))} (${U.esc(U.relTime(st.meta.lastBackup))})` : `<span class="t-warn">Jamais</span>`}</dd>
              <dt>Dernier incident</dt><dd>${st.lastError ? `<span class="t-danger">${U.esc(st.lastError.message)}</span> · ${U.esc(U.fmt(st.lastError.at, "dt"))}` : "Aucun pendant cette session"}</dd></dl>
            <p class="tiny faint mt-8">Avant toute restauration, réinstallation ou effacement, une sauvegarde de sécurité est téléchargée automatiquement.</p>
            <div class="divider"></div>
            <div class="row wrap"><button class="btn sm ghost" data-act="data.demo">${U.icon("history")}Réinstaller la démonstration</button><button class="btn sm danger" data-act="data.wipe">${U.icon("trash")}Tout effacer</button></div></section>
          <section class="card" data-reveal><div class="row between"><h3>Supabase</h3><span class="badge plain">Non connecté</span></div>
            <p class="small muted mt-8">La couche de données est prête à être branchée, sans changement dans les pages :</p>
            <ul class="bullets small mt-8">
              <li>Toutes les écritures passent par <span class="mono">SC.db.adapter</span> (all, get, put, putMany, remove, clear) : un adaptateur Supabase de même interface suffit.</li>
              <li>Tables prévues : clients, orders, projects, assets (Storage), exports, universes, activity, avec <span class="mono">owner_id</span> et politiques RLS.</li>
              <li>Schéma SQL de départ : <span class="mono">supabase/schema.sql</span> · guide : <span class="mono">docs/SUPABASE.md</span>.</li>
              <li>Identifiants préfixés (c_, o_, p_…) et dates ISO, compatibles avec une colonne <span class="mono">text</span> clé primaire.</li>
            </ul></section>
        </div>
        <section class="card mt-14" data-reveal data-integrity><div class="row between wrap"><h3>Contrôle d’intégrité</h3><div class="row wrap"><button class="btn sm" data-act="data.check">${U.icon("shield")}Vérifier les données</button></div></div>
          <div data-integrity-out class="mt-8"><p class="small faint">Vérifie les références entre clients, commandes, créations, images et exports. Rien n’est supprimé : la réparation détache seulement un lien vers un élément disparu.</p></div></section>
        <section class="card mt-14" data-reveal><h3>À propos</h3>
          <dl class="kv small mt-14"><dt>Version</dt><dd class="num">${VERSION}</dd><dt>Format des widgets</dt><dd class="mono">${SC.schema.WIDGET_SCHEMA}</dd><dt>Format des packs</dt><dd class="mono">${SC.pack.FORMAT} v${SC.pack.VERSION} (${SC.pack.EXT})</dd>
          <dt>Référentiel Apple vérifié le</dt><dd>${U.esc(U.fmt(SC.capabilities.verifiedAt, "long"))}</dd><dt>Données initialisées</dt><dd>${init.at ? `${U.esc(U.fmt(init.at, "dt"))} · ${{ legacy: "reprise de la version précédente", demo: "démonstration", empty: "studio vierge" }[init.source] || "—"}` : "—"}</dd></dl></section>`;
    },
    mount(root) {
      root.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-save]");
        if (!b) return;
        const form = root.querySelector(`[data-form="${b.dataset.save}"]`), f = ui.readForm(form);
        if (f.supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.supportEmail)) return ui.toast("Adresse e-mail invalide", "warn");
        if (f.appLink && !/^https:\/\//.test(f.appLink)) return ui.toast("Le lien doit commencer par https://", "warn");
        if (f.bundleId && !/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(f.bundleId)) return ui.toast("Bundle ID invalide (ex. com.studio.app)", "warn");
        if (f.appGroup && !/^group\.[A-Za-z0-9.-]+$/.test(f.appGroup)) return ui.toast("App Group invalide (doit commencer par group.)", "warn");
        if (f.studioName === "" || f.appName === "") return ui.toast("Le nom ne peut pas être vide", "warn");
        await SC.store.saveSettings(f);
        SC.store.log("system", "Réglages enregistrés");
        ui.toast("Réglages enregistrés"); SC.router.refresh();
      });
      const usage = root.querySelector("[data-usage]"), pers = root.querySelector("[data-persist]");
      if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then((r) => { usage.textContent = `${U.bytes(r.usage || 0)} sur ${U.bytes(r.quota || 0)}`; }).catch(() => (usage.textContent = "—"));
      else usage.textContent = "—";
      if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then((p) => (pers.textContent = p ? "Oui" : "Non (le navigateur peut effacer les données si l’espace manque)")).catch(() => (pers.textContent = "—"));
      else pers.textContent = "Non pris en charge";
    },
  };

  /* ---------- Actions sur les données ---------- */
  SC.actions["data.backup"] = async () => {
    const blob = await SC.store.backup();
    const name = `studio-carplay-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    U.download(blob, name);
    await SC.store.setMeta("lastBackup", U.nowISO());
    SC.exporter.record({ kind: "backup", filename: name, format: "JSON", size: blob.size });
    ui.toast(`Sauvegarde téléchargée · ${U.bytes(blob.size)}`);
  };
  /* Sauvegarde de sécurité téléchargée avant une opération destructive. */
  const safetyBackup = async (why) => {
    if (!SC.store.state.clients.length && !SC.store.state.projects.length && !SC.store.state.orders.length) return true;
    try {
      const blob = await SC.store.backup();
      const name = `studio-carplay-securite-avant-${why}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
      U.download(blob, name);
      await SC.store.setMeta("lastBackup", U.nowISO());
      return true;
    } catch (e) {
      return ui.confirm({ title: "Sauvegarde de sécurité impossible", message: `${U.esc(e.message)}. Continuer sans sauvegarde ?`, confirm: "Continuer", danger: true });
    }
  };
  SC.settings = { safetyBackup };

  SC.actions["data.check"] = async () => {
    const out = document.querySelector("[data-integrity-out]");
    const issues = SC.store.integrity();
    const fixable = issues.filter((i) => i.fix);
    const tone = { danger: "warn", warn: "warn", info: "info" };
    if (out) out.innerHTML = issues.length
      ? `<p class="small"><b>${U.plural(issues.length, "point à examiner", "points à examiner")}</b>${fixable.length ? ` · ${U.plural(fixable.length, "réparable", "réparables")}` : ""}</p>
         <div class="stack mt-8" style="gap:6px">${issues.slice(0, 40).map((i) => `<div class="note ${tone[i.level]}">${U.icon(i.level === "info" ? "info" : "alert")}<div class="small">${U.esc(i.label)}</div></div>`).join("")}</div>
         ${issues.length > 40 ? `<p class="tiny faint mt-8">… et ${issues.length - 40} autre(s).</p>` : ""}
         ${fixable.length ? `<button class="btn sm primary mt-14" data-act="data.repair">${U.icon("check")}Réparer les liens cassés (${fixable.length})</button>` : ""}`
      : `<div class="note ok">${U.icon("check")}<div class="small"><b>Aucun problème détecté.</b> ${Object.values(SC.store.state).reduce((n, a) => n + a.length, 0)} lignes vérifiées.</div></div>`;
    await SC.store.setMeta("lastCheck", { at: U.nowISO(), issues: issues.length });
    return issues;
  };
  SC.actions["data.repair"] = async () => {
    const n = await SC.store.repair(SC.store.integrity());
    ui.toast(n ? `${U.plural(n, "lien réparé", "liens réparés")}` : "Rien à réparer");
    SC.actions["data.check"]();
  };

  SC.actions["data.restore"] = async () => {
    const [f] = await U.pickFiles({ accept: "application/json,.json" });
    if (!f) return;
    if (!(await ui.confirm({ title: "Restaurer cette sauvegarde ?", message: `Les données actuelles de cet appareil seront remplacées par celles de « ${U.esc(f.name)} ». Une sauvegarde de sécurité des données actuelles sera d’abord téléchargée.`, confirm: "Restaurer", danger: true }))) return;
    if (!(await safetyBackup("restauration"))) return;
    try { await SC.store.restore(f); await SC.migrate.run(); SC.store.log("system", "Sauvegarde restaurée"); ui.toast("Sauvegarde restaurée"); SC.router.go("dashboard"); }
    catch (e) { ui.toast(e.message, "danger", 5000); }
  };
  SC.actions["data.persist"] = async () => {
    if (!(navigator.storage && navigator.storage.persist)) return ui.toast("Non pris en charge par ce navigateur", "warn");
    const ok = await navigator.storage.persist();
    ui.toast(ok ? "Données protégées du nettoyage automatique" : "Le navigateur a refusé (installez l’app ou ajoutez-la à l’écran d’accueil)", ok ? "ok" : "warn", 4200);
    SC.router.refresh();
  };
  SC.actions["data.demo"] = async () => {
    if (!(await ui.confirm({ title: "Réinstaller la démonstration ?", message: "Toutes les données de cet appareil seront remplacées par les données de démonstration. Une sauvegarde de sécurité sera d’abord téléchargée.", confirm: "Réinstaller", danger: true }))) return;
    if (!(await safetyBackup("demonstration"))) return;
    await SC.store.wipe();
    await SC.migrate.run({ demo: true });
    ui.toast("Démonstration réinstallée"); SC.router.go("dashboard");
  };
  SC.actions["data.wipe"] = async () => {
    if (!(await ui.confirm({ title: "Tout effacer ?", message: "Clients, commandes, créations, images et historique seront supprimés de cet appareil. Une sauvegarde de sécurité sera d’abord téléchargée.", confirm: "Tout effacer", danger: true }))) return;
    if (!(await safetyBackup("effacement"))) return;
    await SC.store.wipe();
    await SC.migrate.run({ empty: true });
    ui.toast("Toutes les données ont été effacées"); SC.router.go("dashboard");
  };
})(window.SC);
