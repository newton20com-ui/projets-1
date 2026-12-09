-- Atlas Store — schéma PostgreSQL Neon (initial, sans fonctions Supabase).\n-- Création additive, sans impact sur le projet Neon entra.
create extension if not exists pgcrypto;

create table if not exists public.atlas_admins (
  user_id text primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.atlas_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,64}$'),
  name text not null check (char_length(name) between 2 and 120),
  description text not null default '',
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.atlas_products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  name text not null check (char_length(name) between 2 and 180),
  subtitle text not null default '',
  description text not null default '',
  tagline text not null default '',
  features jsonb not null default '[]'::jsonb check (jsonb_typeof(features)='array'),
  keywords jsonb not null default '[]'::jsonb check (jsonb_typeof(keywords)='array'),
  base_price integer not null check (base_price between 0 and 100000000),
  category_id uuid not null references public.atlas_categories(id),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  is_demo boolean not null default false,
  featured boolean not null default false,
  badge text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.atlas_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.atlas_products(id) on delete cascade,
  sku text not null check (char_length(sku) between 1 and 80),
  label text not null check (char_length(label) between 1 and 120),
  color text,
  price_delta integer not null default 0,
  stock integer not null default 0 check (stock >= 0 and stock <= 1000000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id,sku)
);

create table if not exists public.atlas_product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.atlas_products(id) on delete cascade,
  url text not null check (char_length(url) between 8 and 2000 and (url like 'https://%' or url like 'assets/images/%')),
  alt text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.atlas_settings (
  id integer primary key default 1 check (id=1),
  store_name text not null default 'Atlas Store',
  phone text not null default '',
  whatsapp text not null default '',
  email text not null default '',
  notification_email text not null default '',
  city text not null default '',
  pickup_description text not null default '',
  pickup_enabled boolean not null default true,
  delivery_enabled boolean not null default false,
  delivery_fee integer not null default 0 check (delivery_fee between 0 and 10000000),
  legal_notice text not null default '',
  privacy_notice text not null default '',
  terms text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.atlas_settings (id) values (1) on conflict do nothing;

create table if not exists public.atlas_orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  request_key uuid not null unique,
  payload_hash text not null,
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  customer_contact text not null check (char_length(customer_contact) between 6 and 120),
  city text not null default '',
  address text not null default '',
  notes text not null default '',
  fulfillment text not null check (fulfillment in ('pickup','delivery')),
  subtotal integer not null check (subtotal>=0),
  delivery_fee integer not null check (delivery_fee>=0),
  total integer not null check (total>=0),
  currency text not null default 'XOF' check (currency='XOF'),
  status text not null default 'new' check (status in ('new','confirmed','preparing','ready','shipped','delivered','cancelled')),
  payment_method text not null default 'offline' check (payment_method='offline'),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid')),
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists atlas_orders_created_at_idx on public.atlas_orders(created_at desc);
create index if not exists atlas_orders_status_idx on public.atlas_orders(status);

create table if not exists public.atlas_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.atlas_orders(id) on delete restrict,
  product_id uuid references public.atlas_products(id) on delete set null,
  variant_id uuid references public.atlas_variants(id) on delete set null,
  product_name text not null,
  product_slug text not null,
  variant_label text not null,
  variant_sku text not null,
  unit_price integer not null check (unit_price>=0),
  quantity integer not null check (quantity between 1 and 10),
  line_total integer not null check (line_total>=0),
  created_at timestamptz not null default now()
);
create index if not exists atlas_order_items_order_idx on public.atlas_order_items(order_id);

create table if not exists public.atlas_order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.atlas_orders(id) on delete restrict,
  from_status text,
  to_status text not null,
  actor_id text,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.atlas_tracking_tokens (
  order_id uuid primary key references public.atlas_orders(id) on delete cascade,
  token_hash text not null check (char_length(token_hash)=64),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.atlas_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.atlas_orders(id) on delete cascade,
  kind text not null default 'new_order',
  status text not null default 'pending' check (status in ('pending','sent','failed','unconfigured')),
  attempts integer not null default 0 check (attempts between 0 and 100),
  last_error text not null default '',
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique(order_id,kind)
);

create table if not exists public.atlas_rate_limits (
  key_hash text not null,
  window_start timestamptz not null,
  requests integer not null default 1,
  primary key(key_hash,window_start)
);

create table if not exists public.atlas_audit (
  id bigint generated always as identity primary key,
  actor_id text,
  action text not null,
  resource_type text not null,
  resource_id text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Aucune des tables administratives ou privées n'est exposée aux visiteurs.

-- Deny all client roles until audited Neon policies and handlers are ready.
alter table public.atlas_admins enable row level security;
revoke all privileges on public.atlas_admins from anonymous, authenticated;
alter table public.atlas_categories enable row level security;
revoke all privileges on public.atlas_categories from anonymous, authenticated;
alter table public.atlas_products enable row level security;
revoke all privileges on public.atlas_products from anonymous, authenticated;
alter table public.atlas_variants enable row level security;
revoke all privileges on public.atlas_variants from anonymous, authenticated;
alter table public.atlas_product_images enable row level security;
revoke all privileges on public.atlas_product_images from anonymous, authenticated;
alter table public.atlas_settings enable row level security;
revoke all privileges on public.atlas_settings from anonymous, authenticated;
alter table public.atlas_orders enable row level security;
revoke all privileges on public.atlas_orders from anonymous, authenticated;
alter table public.atlas_order_items enable row level security;
revoke all privileges on public.atlas_order_items from anonymous, authenticated;
alter table public.atlas_order_events enable row level security;
revoke all privileges on public.atlas_order_events from anonymous, authenticated;
alter table public.atlas_tracking_tokens enable row level security;
revoke all privileges on public.atlas_tracking_tokens from anonymous, authenticated;
alter table public.atlas_notifications enable row level security;
revoke all privileges on public.atlas_notifications from anonymous, authenticated;
alter table public.atlas_rate_limits enable row level security;
revoke all privileges on public.atlas_rate_limits from anonymous, authenticated;
alter table public.atlas_audit enable row level security;
revoke all privileges on public.atlas_audit from anonymous, authenticated;
