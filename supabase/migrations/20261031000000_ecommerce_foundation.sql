create extension if not exists pgcrypto;

create type public.order_payment_status as enum ('pending', 'paid', 'failed', 'refunded');
create type public.order_delivery_status as enum ('pending', 'processing', 'shipped', 'delivered', 'cancelled');

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price integer not null check (price >= 0),
  image_url text not null default '',
  category text not null default 'Collection 001',
  edition text,
  sizes text[] not null default array['S','M','L','XL']::text[],
  colors text[] not null default array['Black']::text[],
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null,
  color text not null,
  stock integer not null default 0 check (stock >= 0),
  unique(product_id, size, color)
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text not null,
  phone text,
  address text,
  city text,
  state text,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id),
  order_reference text unique,
  subtotal integer not null check (subtotal >= 0),
  delivery_fee integer not null default 0 check (delivery_fee >= 0),
  total integer not null check (total >= 0),
  payment_status public.order_payment_status not null default 'pending',
  delivery_status public.order_delivery_status not null default 'pending',
  customer_snapshot jsonb not null default '{}'::jsonb,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  product_image text,
  size text,
  color text,
  quantity integer not null check (quantity > 0),
  unit_price integer not null check (unit_price >= 0)
);

create table if not exists public.customer_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products for each row execute function public.set_updated_at();
drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at before update on public.orders for each row execute function public.set_updated_at();

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.customer_messages enable row level security;

create policy "Public can view active products" on public.products for select to anon, authenticated using (active = true);
create policy "Admins manage products" on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Public can view variants" on public.product_variants for select to anon, authenticated using (exists (select 1 from public.products p where p.id = product_id and p.active = true));
create policy "Admins manage variants" on public.product_variants for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Anyone can submit a customer message" on public.customer_messages for insert to anon, authenticated with check (true);
create policy "Admins manage messages" on public.customer_messages for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins manage customers" on public.customers for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins manage orders" on public.orders for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins manage order items" on public.order_items for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
on conflict (id) do update set public = excluded.public;

create policy "Public product images are viewable" on storage.objects for select to anon, authenticated using (bucket_id = 'product-images');
create policy "Admins upload product images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());
create policy "Admins update product images" on storage.objects for update to authenticated using (bucket_id = 'product-images' and public.is_admin()) with check (bucket_id = 'product-images' and public.is_admin());
create policy "Admins delete product images" on storage.objects for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());

insert into public.products (name, description, price, image_url, category, edition, sizes, colors, stock) values
('Timeless Vibes', 'A premium statement piece from the Dreal 001 collection.', 26000, '/products/drip01.JPG', 'DROP â€” 001', 'CORE / BLACK', array['S','M','L','XL'], array['Black'], 20),
('Different Mindset', 'A bold everyday essential designed for the modern street lifestyle.', 25400, '/products/drip02.JPG', 'DROP â€” 002', 'OFF DUTY / WHITE', array['S','M','L','XL'], array['White'], 20),
('It''s A Lifestyle', 'Limited Dreal Drip energy built for everyday wear.', 21000, '/products/drip03.JPG', 'DROP â€” 003', 'LIMITED / BLACK', array['S','M','L','XL'], array['Black'], 20)
on conflict do nothing;


