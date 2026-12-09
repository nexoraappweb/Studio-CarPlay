# Préparation Supabase (non connecté)

Le studio fonctionne aujourd'hui sur l'appareil (IndexedDB). Toutes les lectures et écritures passent par
`SC.db.adapter`, dont l'interface est :

```js
all(table) · get(table, id) · put(table, row) · putMany(table, rows) · remove(table, id) · clear(table)
```

## État en version 3.3

- **L'application n'est connectée à aucune base Supabase.** Le studio n'envoie aucune donnée hors du navigateur ; aucune synchronisation n'est simulée.
- `supabase/schema.sql` et `supabase/3.3-changements.sql` n'ont été **exécutés nulle part**. Ce sont des points de départ, à relire avant usage.
- Aucune clé (publique ou de service) ne figure dans le code.
- Le stockage local a été préparé pour un futur branchement :
  - toutes les écritures passent par `SC.store` puis `SC.db.adapter` (interface ci-dessus) ; une erreur d'écriture est mémorisée (`SC.store.lastError`) et signalée ;
  - contrôle d'intégrité (`SC.store.integrity()`) et réparation qui ne supprime rien (`SC.store.repair()`) ;
  - sauvegarde de sécurité automatique avant une restauration, un effacement ou une réinstallation de la démonstration ;
  - une nouvelle table locale `templates` (modèles personnels).

### Champs ajoutés en 3.3, absents de `schema.sql`

Ils sont décrits dans `supabase/3.3-changements.sql` (instructions additives `add column if not exists`, nouvelle table `templates`) :

| Table | Champs ajoutés |
|---|---|
| `clients` | `first_name`, `last_name`, `address`, `zip`, `city`, `prefs` |
| `orders` | `order_date`, `prefs`, `notes` (internes), `universe_id`, `widget_count`, `items`, `widget_wishes` |
| `universes` | style complet : `text_color`, `bg_style`, `angle`, `font`, `weight`, `decoration`, `border_width`, `border_color`, `text_shadow`, `shadow_color`, `shadow_blur`, `outline_width`, `outline_color`, `letter_spacing`, `categories`, `preset` |
| `projects` | `status`, `status_at`, `archived`, `archived_at`, `template_id`, `inspiration_id` |
| `assets` | `source_asset_id` (copie faite depuis une inspiration) |
| `exports` | `mime`, `w`, `h`, `kept`, `storage_path`, `check` (résultat de la vérification) |
| `templates` | nouvelle table : modèles personnels (les 19 modèles intégrés restent dans le code) |

Deux écarts à trancher avant d'écrire l'adaptateur :

- le journal d'activité écrit `label` dans le navigateur, alors que `schema.sql` a prévu une colonne `text` : convertir dans l'adaptateur, ou renommer la colonne (instruction fournie, commentée) ;
- la description d'un univers s'appelle `desc` dans le navigateur et `description` en base.

Les exports conservés (fichier gardé jusqu'à 25 Mo pour être retéléchargé) iraient dans un bucket privé `exports`.

Avant tout branchement, les changements nécessaires vous seront présentés pour accord : création du projet, exécution du SQL, création des buckets, ajout de l'adaptateur et de l'écran de connexion (étapes ci-dessous).

## Brancher Supabase

1. Créer le projet, puis exécuter `supabase/schema.sql` puis `supabase/3.3-changements.sql` : tables, RLS par `owner_id`, index.
2. Créer les buckets Storage privés `assets` et `exports`, avec des politiques limitant l'accès à `{auth.uid()}/*`.
3. Écrire `assets/js/core/db-supabase.js`, un adaptateur avec la même interface :
   - conversion `camelCase` ↔ `snake_case` (`clientId` ↔ `client_id`) ;
   - `assets` : envoyer `blob` dans Storage et enregistrer `storage_path` ; à la lecture, recharger le blob (ou une URL signée) ;
   - `meta` : clé composite `(owner_id, id)`.
4. Ajouter un écran de connexion (Supabase Auth, lien magique ou e-mail et mot de passe), puis choisir l'adaptateur au démarrage dans `SC.db.init`.
5. Migration : la sauvegarde JSON (Réglages › Sauvegarder) contient tout. Un script d'import peut la pousser via `putMany`.

## Catalogue de thèmes et achats (préparé, non branché)

- `catalog_themes` : la copie publiée d'un thème. Elle contient :
  - nom, accroche, catégorie, prix, modèle de vente ;
  - droits (jamais « non vérifiés ») ;
  - chemins Storage de la couverture et du pack ;
  - identifiant du produit App Store.

  RLS : tout le monde lit les thèmes au statut `publie`, seul le propriétaire écrit.
- Storage :
  - bucket **public** `catalogue` : couvertures et aperçus ;
  - bucket **privé** `packs` : fichiers `.studiocarplay`.
- `purchases` : achats vérifiés. Aucune politique d'écriture : seule une **fonction Edge** avec la clé de service enregistre un achat, après vérification :
  - App Store Server API pour un achat intégré ;
  - webhook Stripe signé pour une vente web.

  La fonction remet ensuite le pack par **URL signée** de courte durée.
- Le choix du modèle de vente (fichiers sur le web, achat intégré, abonnement) est expliqué dans `docs/THEMES.md`. Il conditionne ce qu'il faut brancher.

## Points d'attention

- Les identifiants restent générés côté client (`c_…`, `o_…`) : clé primaire `text`.
- `projects.thumb` est une image en data URL : passer par Storage si le volume grandit.
- Pas de clé de service dans le navigateur : uniquement la clé publique (anon), avec RLS.
- L'app iOS reste indépendante : elle reçoit des packs, elle ne lit pas Supabase. Un catalogue dans l'app lirait `catalog_themes` avec la clé publique, puis téléchargerait le pack après un achat vérifié.
