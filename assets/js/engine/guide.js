/* Studio CarPlay — guide d'installation généré pour chaque livraison.
   Rédigé uniquement d'après ce qui est réellement livré, avec les limites d'Apple. Fichier HTML autonome et imprimable. */
(function (SC) {
  "use strict";
  const U = SC.util, esc = U.esc;

  const CSS = `
  :root{color-scheme:light}*{box-sizing:border-box}body{margin:0;font:15px/1.55 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,Arial,sans-serif;color:#1d1d1f;background:#f5f5f7}
  .w{max-width:820px;margin:0 auto;padding:48px 28px 64px}h1{font:700 34px/1.1 -apple-system,"SF Pro Display",sans-serif;letter-spacing:-.02em;margin:6px 0 10px}
  h2{font:650 21px/1.25 -apple-system,"SF Pro Display",sans-serif;letter-spacing:-.01em;margin:38px 0 12px}h3{font-size:16px;margin:18px 0 6px}
  .eyebrow{font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#6e6e73}.lead{font-size:17px;color:#424245}
  .card{background:#fff;border-radius:18px;padding:20px 22px;margin:12px 0;box-shadow:0 1px 2px rgba(0,0,0,.05)}
  .tag{display:inline-block;font-size:12px;font-weight:600;padding:3px 10px;border-radius:99px;margin-right:6px}
  .ok{background:#e3f8ea;color:#137333}.info{background:#ecebff;color:#4b45c6}.acc{background:#e5f1ff;color:#0a64d6}.sim{background:#fff3df;color:#9a5b00}.no{background:#ffe9e8;color:#b3261e}.warn{background:#fff3df;color:#8a4b00}
  ol{padding-left:22px}li{margin:6px 0}.path{font-weight:600;background:#f0f0f3;border-radius:6px;padding:1px 6px;white-space:nowrap}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}.grid figure{margin:0;background:#fff;border-radius:16px;padding:12px;text-align:center}
  .grid img{width:100%;border-radius:12px;display:block}.grid figcaption{font-size:13px;color:#424245;margin-top:8px}
  .stacks{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}.stack{background:#fff;border-radius:14px;padding:14px}.stack b{display:block;margin-bottom:6px}
  .warn{border-left:4px solid #ff9f0a}.foot{margin-top:40px;font-size:13px;color:#6e6e73}
  table{width:100%;border-collapse:collapse;font-size:14px}td{padding:7px 0;border-bottom:1px solid #eee;vertical-align:top}td:first-child{color:#6e6e73;width:42%}
  @media print{body{background:#fff}.card,.grid figure,.stack{box-shadow:none;border:1px solid #e5e5ea}.w{padding:0}}`;

  SC.guide = {
    /* d : { order, client, widgets, wallpapers, usb (fonds d'autoradio), layouts, renders: {projectId: dataURL}, files: [chemins], packName } */
    html(d) {
      const st = SC.store.settings();
      const c = d.client || {}, o = d.order || {};
      const ios = parseFloat((c.carplay && c.carplay.ios) || "");
      const touch = c.carplay && c.carplay.touch;
      const app = st.appLink ? `<a href="${esc(st.appLink)}">${esc(st.appLink)}</a>` : "lien transmis séparément par le studio (TestFlight ou App Store)";
      const W = d.widgets || [], F = d.wallpapers || [], L = d.layouts || [], USB = d.usb || [];
      const sections = [];

      sections.push(`<div class="card"><table>
        <tr><td>Commande</td><td>${o.number ? "CMD-" + esc(o.number) : "—"} · ${esc(SC.schema.service(o.service).label)}</td></tr>
        <tr><td>Client</td><td>${esc(c.name || "—")}</td></tr>
        <tr><td>Véhicule</td><td>${esc([c.vehicle && c.vehicle.model, c.vehicle && c.vehicle.year].filter(Boolean).join(" · ") || "—")}</td></tr>
        <tr><td>Livré le</td><td>${esc(U.fmt(U.nowISO(), "full"))}</td></tr></table></div>`);

      sections.push(`<h2>Ce que contient votre livraison</h2><div class="card">
        ${W.length ? `<p><span class="tag ok">Installable dans CarPlay</span><b>${W.length} widget${W.length > 1 ? "s" : ""}</b> : ${W.map((p) => esc(p.name)).join(", ")}. Fichier <span class="path">${esc(d.packName || "widgets.studiocarplay")}</span>.</p>` : ""}
        ${F.length ? `<p><span class="tag info">Installable sur iPhone</span><b>${F.length} fond${F.length > 1 ? "s" : ""} / visuel${F.length > 1 ? "s" : ""}</b> dans le dossier <span class="path">fonds-iphone</span>.</p>` : ""}
        ${USB.length ? `<p><span class="tag warn">Hors CarPlay</span><b>${USB.length} fond${USB.length > 1 ? "s" : ""} d’autoradio</b> dans le dossier <span class="path">cle-usb</span>, à copier sur une clé USB.</p>` : ""}
        ${L.length ? `<p><span class="tag acc">Réglages guidés</span><b>Plan de votre écran Widgets</b> et réglages CarPlay recommandés, ci-dessous.</p>` : ""}
        <p><span class="tag sim">Aperçus</span>Les images du dossier <span class="path">apercus</span> sont des aperçus de présentation. Elles ne s’installent pas.</p></div>`);

      if (W.length) {
        sections.push(`<h2>Installer vos widgets CarPlay</h2>
        ${!isNaN(ios) && ios < 26 ? `<div class="card warn"><b>Mise à jour nécessaire.</b> Votre iPhone est indiqué en iOS ${esc(c.carplay.ios)}. Les widgets dans CarPlay nécessitent iOS 26 ou plus récent : mettez à jour votre iPhone dans Réglages › Général › Mise à jour logicielle.</div>` : ""}
        <div class="card"><ol>
          <li>Installez l’app <b>${esc(st.appName)}</b> sur votre iPhone : ${app}.</li>
          <li>Ouvrez le fichier <span class="path">${esc(d.packName || "widgets.studiocarplay")}</span> sur l’iPhone (depuis Mail, Messages, AirDrop ou Fichiers), puis choisissez <b>${esc(st.appName)}</b>. Vos designs apparaissent dans l’app.</li>
          <li>Facultatif, sur l’écran d’accueil de l’iPhone : maintenez le doigt sur l’écran › <b>Modifier</b> › <b>Ajouter un widget</b> › ${esc(st.appName)}.</li>
          <li>Pour CarPlay, sur l’iPhone : <span class="path">Réglages › Général › CarPlay</span> › votre véhicule › <span class="path">Widgets</span> › ajoutez <b>${esc(st.appName)}</b>. Dans l’app, choisissez le design de chaque emplacement.</li>
          <li>Dans la voiture : depuis le Dashboard CarPlay, balayez vers la droite pour afficher l’écran Widgets.</li>
        </ol></div>
        ${Object.keys(d.renders || {}).length ? `<div class="grid">${W.map((p) => d.renders[p.id] ? `<figure><img src="${d.renders[p.id]}" alt=""><figcaption>${esc(p.name)}<br><small>Rendu CarPlay : sans arrière-plan</small></figcaption></figure>` : "").join("")}</div>` : ""}
        <div class="card"><h3>Bon à savoir</h3><ul>
          <li>Dans CarPlay, Apple affiche les widgets <b>en couleur et sans leur arrière-plan</b>. L’arrière-plan reste visible sur l’iPhone.</li>
          <li>Les widgets sont informatifs : toucher le widget dans la voiture n’ouvre rien.${touch === "non" ? " Votre écran n’étant pas tactile, ils se consultent uniquement." : ""}</li>
          <li>Le nombre de piles visibles dépend de l’écran de votre véhicule.</li>
        </ul></div>`);
      }

      if (L.length) {
        L.forEach((p) => {
          const dd = p.data || {};
          const label = (it) => it.type === "design" ? esc((SC.store.get("projects", it.id) || {}).name || "Widget Studio") + " <small>(Studio CarPlay)</small>" : esc(it.label || "Widget");
          sections.push(`<h2>${esc(p.name)}</h2>
          <p class="lead">Ajoutez les widgets dans cet ordre, dans <span class="path">Réglages › Général › CarPlay › votre véhicule › Widgets</span>.</p>
          <div class="stacks">${(dd.stacks || []).slice(0, dd.visibleStacks || 2).map((s, i) => `<div class="stack"><b>Pile ${i + 1}</b><ol>${s.map((it) => `<li>${label(it)}</li>`).join("") || "<li>Vide</li>"}</ol></div>`).join("")}</div>
          <div class="card"><h3>Réglages CarPlay recommandés</h3><table>
            ${dd.wallpaper ? `<tr><td>Fond d’écran (choisi parmi ceux d’Apple)</td><td>${esc(dd.wallpaper)}<br><small>Sur l’écran CarPlay : Réglages › Fond d’écran</small></td></tr>` : ""}
            ${dd.appearance ? `<tr><td>Apparence</td><td>${dd.appearance === "toujours-sombre" ? "Toujours sombre" : "Automatique"}<br><small>Sur l’écran CarPlay : Réglages › Apparence</small></td></tr>` : ""}
            ${dd.appOrder && dd.appOrder.length ? `<tr><td>Ordre des apps</td><td>${dd.appOrder.map(esc).join(" · ")}<br><small>iPhone : Réglages › Général › CarPlay › votre véhicule › Personnaliser</small></td></tr>` : ""}
            ${dd.notes ? `<tr><td>Remarque</td><td>${esc(dd.notes)}</td></tr>` : ""}
          </table></div>`);
        });
      }

      if (F.length) {
        sections.push(`<h2>Installer vos fonds d’écran iPhone</h2><div class="card"><ol>
          <li>Enregistrez l’image du dossier <span class="path">fonds-iphone</span> dans Photos.</li>
          <li>Ouvrez-la dans Photos › bouton Partager › <b>Utiliser en fond d’écran</b>.</li>
          <li>Ajustez le cadrage puis choisissez l’écran verrouillé, l’écran d’accueil ou les deux.</li></ol>
          <p><span class="tag no">Important</span>Ces images ne peuvent pas devenir le fond d’écran de CarPlay : Apple ne propose que ses propres fonds dans CarPlay.</p></div>`);
      }

      if (USB.length) {
        const res = c.carplay && c.carplay.res ? c.carplay.res.replace("x", " × ") : "";
        sections.push(`<h2>Fond de l’autoradio (clé USB)</h2><div class="card"><ol>
          <li>Prenez une clé USB formatée en <b>FAT32</b> (exFAT si votre autoradio l’accepte).</li>
          <li>Copiez les fichiers du dossier <span class="path">cle-usb</span> à la <b>racine</b> de la clé.</li>
          <li>Véhicule à l’arrêt, branchez la clé sur un port USB du véhicule.</li>
          <li>Dans les réglages de l’autoradio, ouvrez le menu du fond d’écran et importez l’image depuis la clé. Si le PNG n’est pas reconnu, utilisez le JPG.</li></ol>
          ${res ? `<p>Images prévues pour un écran de <b>${esc(res)}</b>.</p>` : ""}
          <p><span class="tag no">Important</span>Ce fond s’affiche dans le menu de l’autoradio, pas dans CarPlay. Une clé USB ne peut pas modifier CarPlay, qui est affiché par l’iPhone. La possibilité d’importer une image dépend du modèle d’autoradio.</p></div>`);
      }

      sections.push(`<h2>Limites fixées par Apple</h2><div class="card"><ul>
        <li>Le fond d’écran, les icônes et les couleurs de l’interface CarPlay ne peuvent pas être personnalisés par une app.</li>
        <li>Seuls les widgets s’installent dans CarPlay, en taille unique, placés par le système.</li>
        <li>Les aperçus de présentation fournis sont des simulations, sans valeur contractuelle sur le rendu exact dans votre véhicule.</li></ul></div>`);

      if (d.files && d.files.length) sections.push(`<h2>Fichiers</h2><div class="card"><ul>${d.files.map((f) => `<li><span class="path">${esc(f)}</span></li>`).join("")}</ul></div>`);

      return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Guide d’installation · ${o.number ? "CMD-" + esc(o.number) : esc(c.name || "")}</title><style>${CSS}</style></head><body><div class="w">
        <div class="eyebrow">${esc(st.studioName)} · Guide d’installation</div>
        <h1>Votre personnalisation CarPlay</h1>
        <p class="lead">Bonjour ${esc((c.name || "").split(" ")[0] || "")}, voici comment installer ce que nous avons créé pour vous, étape par étape.</p>
        ${sections.join("\n")}
        <p class="foot">${esc(st.studioName)}${st.supportEmail ? " · " + esc(st.supportEmail) : ""} · Document généré le ${esc(U.fmt(U.nowISO(), "full"))}. CarPlay, iPhone et iOS sont des marques d’Apple Inc.</p>
        </div></body></html>`;
    },
  };
})(window.SC);
