# Studio CarPlay — version 3.3

Studio professionnel de personnalisation CarPlay : commandes, clients, création de widgets (calques, météo, batterie, univers graphiques) destinés à CarPlay, **thèmes à vendre** (collections de widgets assortis, avec kit de vente), fonds iPhone et d'autoradio, aperçus, livraisons. Il est accompagné d'une app iOS native qui affiche les widgets dans la voiture.

> Le studio respecte les capacités réelles d'Apple. Il ne crée pas de faux fond CarPlay, de fausses icônes ni de fausse installation. Le seul chemin vers CarPlay est le widget WidgetKit, livré par l'app iOS (iOS 26 ou plus récent). Voir la page **Capacités Apple** et `docs/CARPLAY-CAPACITES.md`.

## Démarrer le studio web

Le studio n'a besoin d'aucune installation ni d'aucune compilation.

```bash
python3 -m http.server 8765      # depuis ce dossier
# puis ouvrir http://localhost:8765/
```

Le studio peut aussi être hébergé tel quel sur un hébergement statique (GitHub Pages, Netlify, Vercel…). Les données restent dans le navigateur (IndexedDB) : pensez à **Réglages › Sauvegarder**.

## Organisation

| Dossier | Contenu |
|---|---|
| `index.html`, `assets/` | Studio web (CSS, JS, icône) |
| `ios/` | App iOS SwiftUI et extension WidgetKit, projet XcodeGen (voir `ios/README.md`) |
| `schema/` | Schéma JSON du pack `.studiocarplay`, partagé entre web et iOS |
| `supabase/` | Schéma SQL de départ et changements 3.3 (`3.3-changements.sql`). **Non connecté, jamais exécuté** |
| `docs/` | Audit, cahier des charges, rapports de tests, compatibilité Apple, guide Xcode, installation, limites, architecture, livraison, thèmes, Supabase |
| `tests/` | Cohérence web/Swift (`coherence.cjs`), tests Playwright fonctionnel (`smoke.cjs`), cahier des charges (`cahier.cjs`) et visuel (`visual.cjs`), images de test |
| `archive/index-v2.html` | Version précédente du studio, conservée pour la reprise des données |

## Tests

```bash
node tests/coherence.cjs   # cohérence web / Swift / schéma : 41 contrôles, quelques secondes
node tests/smoke.cjs       # tests fonctionnels : 65 étapes, environ 4 min
node tests/cahier.cjs      # 18 contrôles ciblés du cahier des charges, environ 1 min
node tests/visual.cjs      # audit visuel : 20 écrans × 9 largeurs (375 à 1920 px), contraste, clavier ; environ 25 min
```

Les scripts Playwright nécessitent Playwright et Chromium. Ils servent eux-mêmes les fichiers : aucun serveur à lancer.

Résultats attendus (obtenus le 9 décembre 2026, voir `docs/RAPPORT-TESTS.md`) :

- `coherence.cjs` : `41/41 contrôles réussis` ;
- `smoke.cjs` : `65/65 étapes réussies · Aucune erreur JavaScript` ;
- `cahier.cjs` : `18/18 contrôles réussis · Aucune erreur JavaScript` ;
- `visual.cjs` : aucun constat bloquant, aucun contraste faible, clavier sans défaut, centrage « OK ». Captures et `rapport.md` dans `tests/out/visual/`.

Pour tester un serveur déjà lancé : `BASE=http://localhost:8765/ node tests/smoke.cjs`.

> L'app iOS **n'a pas été compilée** et **rien n'a été testé dans CarPlay** : l'environnement de travail n'a ni Mac ni Xcode. Voir `docs/GUIDE-XCODE.md`.

## Documentation

Version 3.3 :

- `docs/AUDIT-3.3.md` : audit initial de la 3.2 (architecture, fonctions, interface) et priorités.
- `docs/CAHIER-DES-CHARGES.md` : chaque fonction demandée, réalisée ou restante, avec son statut et sa preuve.
- `docs/RAPPORT-TESTS.md` : résultats des tests fonctionnels, de cohérence et du re-test sur la copie décompressée.
- `docs/RAPPORT-VISUEL.md` : audit visuel à 9 largeurs, contraste, clavier, captures (`docs/captures-v3.3/`).
- `docs/COMPATIBILITE-APPLE.md` : ce qui fonctionne où (iPhone, CarPlay), type par type, et ce qui reste à valider.
- `docs/GUIDE-XCODE.md` : compiler l'app iOS sur Mac, activer WeatherKit, tester.
- `docs/INSTALLATION.md` : installer le studio web, mettre à jour depuis la 3.2, installer l'app iOS.
- `docs/LIMITATIONS.md` : liste précise des limites restantes.
- `docs/SUPABASE.md` : préparation (non connectée) et changements de schéma 3.3.

Références toujours valables :

- `docs/LIVRAISON.md` : de la commande à l'installation chez le client (widgets CarPlay, fonds iPhone, clé USB d'autoradio).
- `docs/THEMES.md` : créer et vendre des thèmes CarPlay, modèles de vente et règles d'Apple.
- `docs/CARPLAY-CAPACITES.md` : ce qu'Apple permet, avec les sources.
- `docs/ARCHITECTURE.md` : architecture web et iOS, format partagé.
- `ios/README.md` : structure de l'app iOS et état au 8 décembre 2026.

Historique : `docs/AUDIT.md` (audits 3.0 et 3.1), `docs/BILAN.md` (bilan de la 3.2), `docs/captures-v3.2/`.
