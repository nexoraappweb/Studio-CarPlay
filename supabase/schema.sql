-- Studio CarPlay — schéma Supabase de départ (NON connecté : préparation uniquement).
-- Correspond aux tables IndexedDB de assets/js/core/db.js. Identifiants texte préfixés (c_, o_, p_, a_…),
-- dates ISO, et un propriétaire par ligne protégé par RLS. Les images (assets.blob) vont dans Storage.

create table if not exists clients (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  email text, phone text,
  vehicle jsonb not null default '{}'::jsonb,           -- { model, year }
  carplay jsonb not null default '{}'::jsonb,           -- { ios, connection, touch, screen, unit, res }
  service text, universe_id text, notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists orders (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  number integer not null,
  client_id text references clients(id) on delete set null,
  service text not null,
  status text not null check (status in ('nouvelle','etude','creation','validation','modifications','terminee','livree')),
  request text, due_date date, price numeric(10,2),
  checklist jsonb not null default '{}'::jsonb,         -- { files, previews, guide, ios, limits, usb }
  history jsonb not null default '[]'::jsonb,           -- [{ status, at }]
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, number)
);

create table if not exists universes (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, accent text, bg1 text, bg2 text, description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists projects (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('widget','wallpaper','layout','theme')),
  name text not null,
  client_id text references clients(id) on delete set null,
  order_id text references orders(id) on delete set null,
  universe_id text references universes(id) on delete set null,
  theme_id text references projects(id) on delete set null,   -- widget généré par un thème
  data jsonb not null,                                  -- widget : { spec: studiocarplay.widget/1 } · thème : { items, illustrations, product, widgetIds… }
  thumb text,                                           -- vignette JPEG (data URL) ; à déplacer vers Storage si volumineux
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists assets (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null,                                   -- inspiration | project
  tag text,                                             -- vehicule | capture | style | ressource
  name text, mime text, size integer, w integer, h integer, note text,
  storage_path text not null,                           -- bucket « assets » : {owner_id}/{id}
  client_id text references clients(id) on delete set null,
  order_id text references orders(id) on delete set null,
  template_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists exports (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null,                                   -- pack | png | jpg | pdf | guide | delivery | backup…
  project_id text, client_id text, order_id text,
  filename text, format text, size integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists activity (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null, text text not null, ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists meta (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,                                     -- settings, initialized, activeUniverse, lastBackup…
  value jsonb,
  updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);

-- Catalogue de thèmes à vendre (copie publiée d'un projet « theme »). Lecture publique des thèmes publiés,
-- pour une boutique web ou le catalogue de l'app iOS. Les fichiers vont dans Storage :
--   bucket public « catalogue » : couvertures et aperçus ; bucket privé « packs » : fichiers .studiocarplay,
--   remis par URL signée après un achat vérifié (fonction Edge : App Store Server API ou webhook Stripe).
create table if not exists catalog_themes (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id text references projects(id) on delete set null,
  slug text not null unique,
  name text not null, tagline text, description text,
  category text,                                        -- fetes | saison | luxe | sport | nature | minimal | perso
  model text not null default 'unique' check (model in ('unique','abonnement','offert')),
  price numeric(10,2), currency text not null default 'EUR',
  status text not null default 'brouillon' check (status in ('brouillon','pret','publie')),
  rights text not null check (rights in ('original','generee','licence','libre','ia')),   -- jamais « inconnu » au catalogue
  rights_note text,
  widget_count integer not null default 0,
  cover_path text,                                      -- catalogue/{owner_id}/{id}/couverture.png
  pack_path text,                                       -- packs/{owner_id}/{id}/theme.studiocarplay
  app_store_product_id text,                            -- achat intégré (StoreKit), si vendu dans l'app
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Achats vérifiés côté serveur (fonction Edge avec la clé de service ; jamais depuis le navigateur).
create table if not exists purchases (
  id text primary key,
  theme_id text not null references catalog_themes(id) on delete restrict,
  buyer_id uuid references auth.users(id) on delete set null,
  source text not null check (source in ('app_store','stripe','offert')),
  transaction_id text not null,
  amount numeric(10,2), currency text,
  created_at timestamptz not null default now(),
  unique (source, transaction_id)
);

-- Sécurité : chaque studio ne voit que ses lignes.
do $$
declare t text;
begin
  foreach t in array array['clients','orders','universes','projects','assets','exports','activity','meta'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "proprietaire" on %I', t);
    execute format('create policy "proprietaire" on %I for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;

-- Catalogue : lecture publique des thèmes publiés, écriture par le propriétaire seulement.
alter table catalog_themes enable row level security;
drop policy if exists "lecture_publique" on catalog_themes;
create policy "lecture_publique" on catalog_themes for select using (status = 'publie');
drop policy if exists "proprietaire" on catalog_themes;
create policy "proprietaire" on catalog_themes for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Achats : l'acheteur voit les siens, le studio voit ceux de ses thèmes. Aucune écriture côté client :
-- seule la fonction Edge (clé de service, qui contourne RLS) enregistre un achat vérifié.
alter table purchases enable row level security;
drop policy if exists "acheteur" on purchases;
create policy "acheteur" on purchases for select using (buyer_id = auth.uid());
drop policy if exists "studio" on purchases;
create policy "studio" on purchases for select using (exists (select 1 from catalog_themes t where t.id = theme_id and t.owner_id = auth.uid()));

create index if not exists orders_client_idx on orders(client_id);
create index if not exists projects_theme_idx on projects(theme_id);
create index if not exists catalog_status_idx on catalog_themes(status, category);
create index if not exists projects_order_idx on projects(order_id);
create index if not exists projects_client_idx on projects(client_id);
create index if not exists assets_client_idx on assets(client_id);
create index if not exists activity_created_idx on activity(created_at desc);

-- Storage : créer un bucket privé « assets », avec des politiques limitant l'accès au dossier {auth.uid()}/.
