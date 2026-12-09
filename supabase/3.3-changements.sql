-- Studio CarPlay 3.3 — changements de schéma à appliquer APRÈS supabase/schema.sql
--
-- ⚠ Ce fichier n'a été exécuté NULLE PART. L'application n'est connectée à aucune base Supabase.
-- ⚠ À relire, puis à exécuter seulement avec l'accord du propriétaire du projet, sur un projet de test d'abord.
--
-- Il décrit les champs que la version 3.3 enregistre aujourd'hui dans IndexedDB et qui n'existent pas encore
-- dans schema.sql. Tout est additif : aucune colonne existante n'est supprimée, aucune donnée n'est effacée.
-- Les noms suivent la conversion camelCase (navigateur) → snake_case (base) prévue dans docs/SUPABASE.md.

-- ---------- Clients : identité détaillée, adresse, préférences ----------
alter table clients add column if not exists first_name text;
alter table clients add column if not exists last_name  text;
alter table clients add column if not exists address    text;
alter table clients add column if not exists zip        text;
alter table clients add column if not exists city       text;
alter table clients add column if not exists prefs      text;          -- préférences graphiques libres

-- ---------- Commandes : date, consignes, notes internes, éléments commandés ----------
alter table orders add column if not exists order_date    timestamptz;  -- modifiable, distincte de created_at
alter table orders add column if not exists prefs         text;          -- préférences graphiques et consignes
alter table orders add column if not exists notes         text;          -- notes internes (jamais transmises au client)
alter table orders add column if not exists universe_id   text references universes(id) on delete set null;
alter table orders add column if not exists widget_count  integer;
alter table orders add column if not exists items         jsonb not null default '[]'::jsonb;  -- ["widgets","fond-iphone",…]
alter table orders add column if not exists widget_wishes jsonb not null default '[]'::jsonb;  -- ["time","weather",…]

-- ---------- Univers : style complet (typographie, bordures, effets, catégories de modèles) ----------
alter table universes add column if not exists text_color     text;
alter table universes add column if not exists bg_style       text check (bg_style in ('gradient','solid'));
alter table universes add column if not exists angle          integer;
alter table universes add column if not exists font           text check (font in ('default','rounded','serif','monospaced'));
alter table universes add column if not exists weight         text;
alter table universes add column if not exists decoration     text check (decoration in ('none','bar','dot','ring','frame'));
alter table universes add column if not exists border_width   numeric(4,1);
alter table universes add column if not exists border_color   text;     -- vide = couleur d'accent
alter table universes add column if not exists text_shadow    boolean;
alter table universes add column if not exists shadow_color   text;
alter table universes add column if not exists shadow_blur    numeric(4,1);
alter table universes add column if not exists outline_width  numeric(4,1);
alter table universes add column if not exists outline_color  text;
alter table universes add column if not exists letter_spacing numeric(4,1);
alter table universes add column if not exists categories     jsonb not null default '[]'::jsonb;  -- catégories de modèles conseillées
alter table universes add column if not exists preset         boolean not null default false;      -- univers prédéfini du studio
-- Note : le navigateur nomme la description « desc » ; la colonne existante s'appelle « description ».

-- ---------- Créations : statut, archivage, origine ----------
alter table projects add column if not exists status         text not null default 'draft'
  check (status in ('draft','progress','review','validated','delivered'));
alter table projects add column if not exists status_at      timestamptz;
alter table projects add column if not exists archived       boolean not null default false;
alter table projects add column if not exists archived_at    timestamptz;
alter table projects add column if not exists template_id    text;      -- modèle d'origine (intégré « tpl-… » ou personnel)
alter table projects add column if not exists inspiration_id text references assets(id) on delete set null;
create index if not exists projects_status_idx on projects (owner_id, status) where archived = false;

-- ---------- Images : copie faite depuis une inspiration ----------
alter table assets add column if not exists source_asset_id text references assets(id) on delete set null;

-- ---------- Exports : fichier conservé, vérification ----------
-- Le navigateur garde le fichier lui-même (jusqu'à 25 Mo) pour permettre le retéléchargement.
-- Côté Supabase, le fichier irait dans un bucket privé « exports » ({owner_id}/{id}/{filename}).
alter table exports add column if not exists mime         text;
alter table exports add column if not exists w            integer;
alter table exports add column if not exists h            integer;
alter table exports add column if not exists kept         boolean not null default false;
alter table exports add column if not exists storage_path text;         -- null si le fichier n'est pas conservé
alter table exports add column if not exists "check"      jsonb;        -- { ok, checks:[{ok,label,detail,level}], at }

-- ---------- Journal : le navigateur écrit « label », schema.sql avait prévu « text » ----------
-- Deux possibilités, à choisir avant d'écrire l'adaptateur :
--   a) garder la colonne « text » et convertir label ↔ text dans l'adaptateur ;
--   b) renommer la colonne (ci-dessous, commenté pour ne rien faire par défaut).
-- alter table activity rename column text to label;

-- ---------- Modèles personnels (nouvelle table) ----------
-- Les 19 modèles intégrés restent dans le code (assets/js/data/templates.js) ; seuls les modèles
-- enregistrés par l'utilisateur sont stockés.
create table if not exists templates (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  category text,                                        -- clock | calendar | weather | battery | countdown | message | visual | iphone-wallpaper | widget-bg | plan | presentation
  description text,
  kind text not null check (kind in ('widget','wallpaper','layout')),
  data jsonb not null,                                  -- même contenu que projects.data
  universe_id text references universes(id) on delete set null,
  thumb text,                                           -- vignette (data URL) ; à déplacer vers Storage si volumineux
  source_project_id text references projects(id) on delete set null,
  base_template_id text,                                -- modèle dupliqué, le cas échéant
  uses integer not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table templates enable row level security;
drop policy if exists "proprietaire" on templates;
create policy "proprietaire" on templates for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create index if not exists templates_owner_idx on templates (owner_id, category);

-- ---------- Storage (à créer dans le tableau de bord Supabase, rien n'est créé ici) ----------
-- bucket privé « exports » : politiques limitant l'accès à {auth.uid()}/*
