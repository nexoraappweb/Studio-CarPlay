/* Studio CarPlay — démarrage de l'application */
(async function (SC) {
  "use strict";
  document.documentElement.classList.add("js-reveal");
  try {
    await SC.store.load();
    const source = await SC.migrate.run();
    await missingThumbs();
    SC.router.start();
    SC.store.on(SC.util.debounce(() => SC.router.drawNav(), 120));
    if (source === "legacy") SC.ui.toast("Vos données de la version précédente ont été reprises", "ok", 4200);
    if (SC.store.mode === "memory") SC.ui.toast("Stockage local indisponible : pensez à exporter vos données", "warn", 5200);
  } catch (e) {
    console.error(e);
    document.getElementById("main").innerHTML = `<div class="page"><div class="empty">Le studio n’a pas pu démarrer : ${SC.util.esc(e.message)}</div></div>`;
  }

  /* Vignettes absentes (données de démonstration, reprise de l'ancienne version, restauration) */
  async function missingThumbs() {
    const st = SC.store;
    for (const p of st.state.projects.filter((x) => !x.thumb && x.kind !== "layout")) {
      try {
        p.thumb = p.kind === "widget" ? await SC.widgetRender.thumb(p.data.spec) : p.kind === "theme" ? await SC.themeEngine.thumb({ ...p, data: SC.themeEngine.normalize(p.data) }) : await SC.wallpaper.thumb(p.data, st.universe(p.universeId));
        await st.save("projects", p, { touch: false });
      } catch (e) { console.warn("Vignette impossible :", p.name, e); }
    }
  }
})(window.SC);
