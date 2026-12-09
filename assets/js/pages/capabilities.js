/* Studio CarPlay — Capacités Apple : ce qui est installable, guidé, iPhone seulement, aperçu, ou impossible.
   Chaque affirmation renvoie à une source officielle d'Apple. */
(function (SC) {
  "use strict";
  const U = SC.util, ui = SC.ui;

  SC.pages.capabilities = {
    title: "Capacités Apple", short: "Capacités", icon: "shield",
    render() {
      const C = SC.capabilities;
      const src = (keys) => (keys || []).map((k) => C.SRC[k]).filter(Boolean).map(([l, url]) => `<a class="ref-link" href="${url}" target="_blank" rel="noopener">${U.icon("external", "sm")}${U.esc(l)}</a>`).join("");
      return ui.head({ eyebrow: "Référentiel", title: "Ce que CarPlay permet vraiment", sub: `Vérifié le ${U.esc(U.fmt(C.verifiedAt, "long"))} sur la documentation d’Apple (${U.esc(C.iosCurrent)}). Ce référentiel guide chaque fonction du studio : rien n’est promis au-delà.` }) +
        `<section class="card journey" data-reveal><h3>Parcours d’un widget, de la commande à la voiture</h3>
          <ol class="steps mt-14">${C.journey.map(([ic, t, d], i) => `<li class="step"><span class="step-n num">${i + 1}</span><span class="step-ic">${U.icon(ic)}</span><b>${U.esc(t)}</b><p class="tiny muted">${U.esc(d)}</p></li>`).join("")}</ol></section>
        <nav class="cap-index mt-20" data-reveal>${C.groups.map((g) => `<a href="#capabilities" data-jump="${g.id}" class="cap-pill">${ui.installBadge(g.install)}<span class="small">${g.items.length}</span></a>`).join("")}</nav>
        <div class="stack mt-14">${C.groups.map((g) => `<section class="card cap-group" id="cap-${g.id}" data-reveal>
            <div class="row between wrap"><h2 class="cap-title">${U.esc(g.title)}</h2>${ui.installBadge(g.install)}</div>
            ${g.intro ? `<p class="small muted mt-8">${U.esc(g.intro)}</p>` : ""}
            <div class="cap-items mt-14">${g.items.map((it) => `<article class="cap-item"><b>${U.esc(it.title)}</b><p class="small muted">${U.esc(it.detail)}</p>${it.src && it.src.length ? `<div class="refs">${src(it.src)}</div>` : ""}</article>`).join("")}</div>
          </section>`).join("")}</div>
        <section class="card mt-14" data-reveal><h3>Conséquences pour le studio</h3>
          <ul class="bullets mt-8">
            <li>Le seul bouton qui mène à CarPlay est l’export du <b>pack .studiocarplay</b>, ouvert par l’app iOS du studio : aucune autre « installation » n’est proposée.</li>
            <li>Les aperçus CarPlay montrent le widget <b>sans arrière-plan</b>, comme le fait le système ; toute image de présentation porte un filigrane.</li>
            <li>Les fonds produits sont des <b>fonds iPhone</b> ou des visuels ; le fond de CarPlay se choisit parmi ceux d’Apple et figure dans le guide comme recommandation.</li>
            <li>Le <b>plan CarPlay</b> est un réglage guidé : le client l’applique lui-même dans Réglages.</li>
          </ul></section>`;
    },
    mount(root) {
      root.addEventListener("click", (e) => {
        const j = e.target.closest("[data-jump]");
        if (!j) return;
        e.preventDefault();
        const t = root.querySelector("#cap-" + j.dataset.jump);
        if (t) t.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      });
    },
  };
})(window.SC);
