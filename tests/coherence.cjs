/* Studio CarPlay — cohérence entre le studio web, le schéma JSON et le code Swift (sans navigateur, sans Xcode).
   Vérifie que les trois sources décrivent le même format « studiocarplay.widget/1 » :
   - types de widgets (ContentKind), types de calques, formes, styles de batterie ;
   - bornes des valeurs numériques (clamp) des calques et des effets de style ;
   - jetons dynamiques des calques de texte ;
   - présence des nouvelles propriétés dans le schéma JSON.
   Ce test lit les fichiers sources : il ne remplace pas une compilation Xcode.
   Usage : node tests/coherence.cjs */
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const js = read("assets/js/data/schema.js");
const swiftModels = read("ios/Shared/DesignModels.swift");
const swiftLayers = read("ios/Shared/LayerRenderer.swift");
const jsonSchema = JSON.parse(read("schema/studiocarplay-pack.schema.json"));

let ok = 0, ko = 0;
const check = (label, cond, detail = "") => {
  if (cond) { ok++; console.log(`✔ ${label}`); }
  else { ko++; console.log(`✘ ${label}${detail ? " — " + detail : ""}`); }
};
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const diff = (a, b) => `web/JSON : ${[...a].sort().join(", ")} | Swift : ${[...b].sort().join(", ")}`;

/* 1. Types de widgets */
const jsKinds = [...js.matchAll(/\{ id: "([a-z]+)", label: "[^"]+", icon:/g)].map((m) => m[1]);
const swKinds = (swiftModels.match(/enum ContentKind[^{]*\{([\s\S]*?)var label/) || [])[1]
  .match(/case ([^\n]+)/g).flatMap((l) => l.replace("case ", "").split(",").map((s) => s.trim()));
check("Types de widgets : web = Swift", sameSet(jsKinds, swKinds), diff(jsKinds, swKinds));
const findKindEnum = (o) => {
  if (!o || typeof o !== "object") return null;
  if (o.kind && Array.isArray(o.kind.enum)) return o.kind.enum;
  for (const v of Object.values(o)) { const r = findKindEnum(v); if (r) return r; }
  return null;
};
const schemaKinds = findKindEnum(jsonSchema) || [];
check("Types de widgets : schéma JSON = Swift", sameSet(schemaKinds, swKinds), diff(schemaKinds, swKinds));

/* Types composés */
const jsLayered = [...js.matchAll(/\{ id: "([a-z]+)", label: "[^"]+", icon: "[^"]+", layered: true/g)].map((m) => m[1]);
const swLayered = ((swiftModels.match(/var isLayered: Bool \{[\s\S]*?case ([^:]+): return true/) || [])[1] || "").split(",").map((s) => s.trim().replace(".", ""));
check("Types composés (calques) : web = Swift", sameSet(jsLayered, swLayered), diff(jsLayered, swLayered));

/* 2. Calques : types, formes, styles */
const jsLayerTypes = [...(js.match(/S\.LAYER_TYPES = \[([\s\S]*?)\];/) || [])[1].matchAll(/\["([a-z]+)", "/g)].map((m) => m[1]);
const swLayerTypes = (swiftModels.match(/enum LayerType[^{]*\{ case ([^}]+)\}/) || [])[1].split(",").map((s) => s.trim());
check("Types de calques : web = Swift", sameSet(jsLayerTypes, swLayerTypes), diff(jsLayerTypes, swLayerTypes));
const jsShapes = [...(js.match(/S\.SHAPES = \[(.*?)\];/) || [])[1].matchAll(/\["([a-z]+)"/g)].map((m) => m[1]);
const swShapes = (swiftModels.match(/enum LayerShape[^{]*\{ case ([^}]+)\}/) || [])[1].split(",").map((s) => s.trim());
check("Formes : web = Swift", sameSet(jsShapes, swShapes), diff(jsShapes, swShapes));
const jsBattery = (js.match(/\["ring", "bar", "text"\]\.includes\(n\.style\)/) ? ["ring", "bar", "text"] : []);
const swBattery = (swiftModels.match(/enum BatteryStyle[^{]*\{ case ([^}]+)\}/) || [])[1].split(",").map((s) => s.trim());
check("Styles de batterie : web = Swift", sameSet(jsBattery, swBattery), diff(jsBattery, swBattery));
const jsMax = +(js.match(/S\.MAX_LAYERS = (\d+)/) || [])[1];
const swMax = +(swiftModels.match(/static let maxCount = (\d+)/) || [])[1];
check(`Nombre maximal de calques : ${jsMax} = ${swMax}`, jsMax === swMax && jsMax > 0);

/* 3. Bornes numériques */
const jsBounds = (src) => {
  const out = {};
  for (const m of src.matchAll(/(?:n|st)\.(\w+) = U\.clamp\(nb\((?:n|st)\.\w+, (-?[\d.]+)\), (-?[\d.]+), (-?[\d.]+)\)/g)) out[m[1]] = [+m[3], +m[4]];
  return out;
};
const swBounds = (src) => {
  const out = {};
  for (const m of src.matchAll(/(\w+) = clamp\(c\.double\(\.\w+, (-?[\d.]+)\), (-?[\d.]+), (-?[\d.]+)\)/g)) out[m[1]] = [+m[3], +m[4]];
  return out;
};
const layerJs = jsBounds((js.match(/S\.normalizeLayer = [\s\S]*?return n;\n  \};/) || [""])[0]);
const layerSw = swBounds((swiftModels.match(/struct WidgetLayer[\s\S]*?\n\}\n/) || [""])[0]);
/* Les valeurs qui dépendent du type (size) sont contrôlées par type ci-dessous. */
["w", "h", "opacity", "letterSpacing", "lineHeight", "fillOpacity", "strokeWidth", "radius", "lat", "lon"].forEach((k) => {
  check(`Borne du calque « ${k} » : [${layerJs[k]}] = [${layerSw[k]}]`, layerJs[k] && layerSw[k] && layerJs[k].join() === layerSw[k].join(), JSON.stringify({ web: layerJs[k], swift: layerSw[k] }));
});
const sizeJs = [...((js.match(/S\.normalizeLayer = [\s\S]*?return n;\n  \};/) || [""])[0]).matchAll(/n\.size = U\.clamp\(nb\(n\.size, ([\d.]+)\), ([\d.]+), ([\d.]+)\)/g)].map((m) => [+m[2], +m[3]].join());
const sizeSw = [...((swiftModels.match(/struct WidgetLayer[\s\S]*?\n\}\n/) || [""])[0]).matchAll(/size = clamp\(c\.double\(\.size, ([\d.]+)\), ([\d.]+), ([\d.]+)\)/g)].map((m) => [+m[2], +m[3]].join());
check(`Bornes de taille par type de calque : ${sizeJs.join(" | ")}`, sizeJs.join("|") === sizeSw.join("|"), `Swift : ${sizeSw.join(" | ")}`);

const styleJs = jsBounds((js.match(/Effets de texte \(types classiques\)[\s\S]*?st\.borderColor/) || [""])[0]);
const styleSw = swBounds((swiftModels.match(/letterSpacing = clamp\(c\.double\(\.letterSpacing, 0\), -2, 8\)[\s\S]*?borderColor/) || [""])[0]);
["letterSpacing", "lineHeight", "textOpacity", "shadowBlur", "outlineWidth", "borderWidth"].forEach((k) => {
  check(`Borne de style « ${k} » : [${styleJs[k]}] = [${styleSw[k]}]`, styleJs[k] && styleSw[k] && styleJs[k].join() === styleSw[k].join(), JSON.stringify({ web: styleJs[k], swift: styleSw[k] }));
});

/* 4. Jetons dynamiques */
const jsTokens = [...(js.match(/S\.TOKENS = \[([\s\S]*?)\];/) || [])[1].matchAll(/\["(\{[a-z_]+\})"/g)].map((m) => m[1]);
const swTokens = [...swiftLayers.matchAll(/\("(\{[a-z_]+\})", /g)].map((m) => m[1]);
check(`Jetons : ${jsTokens.length} côté web, ${swTokens.length} côté Swift, mêmes noms`, sameSet(jsTokens, swTokens), diff(jsTokens, swTokens));
const render = read("assets/js/engine/widget-render.js");
const rTokens = [...((render.match(/const map = \{([\s\S]*?)\};/) || [])[1] || "").matchAll(/"(\{[a-z_]+\})"/g)].map((m) => m[1]);
check("Jetons : liste du studio = jetons calculés par le moteur web", sameSet(jsTokens, rTokens), diff(jsTokens, rTokens));
/* Salutations : mêmes seuils horaires. */
const sal = (src) => (src.match(/Bonjour|Bon après-midi|Bonsoir|Bonne nuit/g) || []).join(",");
check("Salutations identiques (web et Swift)", sal(render.match(/const SALUT = [^\n]+/)[0]) === "Bonjour,Bon après-midi,Bonsoir,Bonne nuit" && /h >= 5 && h < 12/.test(swiftLayers) && /h >= 12 && h < 18/.test(swiftLayers) && /h >= 18 && h < 22/.test(swiftLayers));

/* 5. Schéma JSON */
const defs = jsonSchema.$defs || jsonSchema.definitions || {};
check("Schéma JSON : définition « layer »", !!defs.layer);
const layerProps = Object.keys((defs.layer && defs.layer.properties) || {});
const swLayerKeys = ((swiftModels.match(/struct WidgetLayer[\s\S]*?enum CodingKeys: String, CodingKey \{([\s\S]*?)\}/) || [])[1] || "").match(/case ([^\n]+)/g).flatMap((l) => l.replace("case ", "").split(",").map((s) => s.trim()));
const missing = swLayerKeys.filter((k) => !layerProps.includes(k));
check(`Schéma JSON : les ${swLayerKeys.length} champs de calque lus par Swift y sont décrits`, missing.length === 0, `absents : ${missing.join(", ")}`);
const styleKeys = ["letterSpacing", "lineHeight", "textOpacity", "textShadow", "shadowColor", "shadowBlur", "outlineWidth", "outlineColor", "borderWidth", "borderColor"];
const schemaText = JSON.stringify(jsonSchema);
check("Schéma JSON : effets de style décrits", styleKeys.every((k) => schemaText.includes(`"${k}"`)));
check("Swift : effets de style décodés", styleKeys.every((k) => swiftModels.includes(`${k} = `)));

/* 6. Honnêteté des données en direct */
const fetcher = read("ios/Widget/LiveDataFetcher.swift");
check("Swift : aucune valeur météo ou batterie d'exemple dans l'extension", !/(temperatureC|battery)\s*[:=]\s*[0-9]/.test(fetcher) && !/temperatureC: [0-9]/.test(swiftLayers));
check("Swift : « --° » et « --% » quand la donnée manque", swiftLayers.includes('"--°"') && swiftLayers.includes('"--%"'));
check("Web : valeurs d'exemple réservées à l'aperçu (badge EXEMPLE)", render.includes('"EXEMPLE"') && /o\.sample/.test(render));

/* 7. Univers graphiques (studio web) */
const uniRows = [...js.matchAll(/UNI\("([^"]+)", "([^"]+)", "[^"]*", "(#[0-9A-Fa-f]{6})", "(#[0-9A-Fa-f]{6})", "(#[0-9A-Fa-f]{6})", \{([^\n]*)\}\)/g)].map((m) => ({ id: m[1], name: m[2], opts: m[6] }));
const fontIds = [...js.matchAll(/\{ id: "([a-z]+)", label: "[^"]+", css:/g)].map((m) => m[1]);
const weightIds = [...(js.match(/S\.WEIGHTS = \[([^\n]+)\];/) || ["", ""])[1].matchAll(/\["([a-z]+)", "/g)].map((m) => m[1]);
const decoIds = [...(js.match(/S\.DECORATIONS = \[([^\n]+)\];/) || ["", ""])[1].matchAll(/\["([a-z]+)", "/g)].map((m) => m[1]);
const tplSrc = read("assets/js/data/templates.js");
const catIds = [...(tplSrc.match(/SC\.templateCategories = \[([^\n]+)\];/) || ["", ""])[1].matchAll(/\["([a-z-]+)", "/g)].map((m) => m[1]).filter((c) => c !== "all");
const required = ["Noël", "Hiver", "Été", "Luxe", "Minimaliste", "Sport", "Gaming", "Élégant", "Coloré", "Personnalisé"];
check(`Univers : les ${required.length} univers demandés sont prédéfinis`, required.every((n) => uniRows.some((u) => u.name === n)), `présents : ${uniRows.map((u) => u.name).join(", ")}`);
check("Univers : les 8 univers de la version précédente gardent leur position (reprise des anciennes données)", uniRows.slice(0, 8).map((u) => u.id).join(",") === "u-luxury,u-pink,u-sport,u-cyber,u-minimal,u-dark,u-jdm,u-season");
const optVals = (k) => uniRows.map((u) => (u.opts.match(new RegExp(`${k}: "([a-z-]+)"`)) || [])[1]).filter(Boolean);
check("Univers : polices connues du moteur et de Swift", optVals("font").every((f) => fontIds.includes(f)) && fontIds.length === 4, `polices : ${optVals("font").join(",")}`);
check("Univers : graisses et décors connus", optVals("weight").every((w) => weightIds.includes(w)) && optVals("decoration").every((d) => decoIds.includes(d)));
const uniCats = uniRows.flatMap((u) => [...((u.opts.match(/categories: \[([^\]]*)\]/) || ["", ""])[1].matchAll(/"([a-z-]+)"/g))].map((m) => m[1]));
check("Univers : catégories de modèles conseillées existantes", uniCats.length > 0 && uniCats.every((c) => catIds.includes(c)), `inconnues : ${uniCats.filter((c) => !catIds.includes(c)).join(",")}`);
const applyBody = (js.match(/S\.applyUniverse = [\s\S]*?return S\.normalizeWidget\(n\);/) || [""])[0];
check("Univers : l'application ne modifie ni positions, ni tailles, ni textes, ni type", !!applyBody && !/l\.(x|y|w|h|text|type|name|hidden)\s*=[^=]/.test(applyBody) && !/content\.kind\s*=[^=]/.test(applyBody) && !/layers\s*=[^=]/.test(applyBody));
const migSrc = read("assets/js/core/migrate.js");
check("Univers : la reprise n'écrase aucun champ existant ni ne supprime d'univers", /row\[k\] === undefined/.test(migSrc) && !/remove\(\s*"universes"/.test(migSrc) && /legacyName && row\.name === legacyName/.test(migSrc));

console.log(`\n${ok}/${ok + ko} contrôles réussis`);
process.exit(ko ? 1 : 0);
