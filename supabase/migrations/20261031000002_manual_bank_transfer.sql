alter table public.orders add column if not exists order_reference text unique;

create table if not exists public.bank_settings (
  id integer primary key default 1 check (id = 1),
  bank_name text not null default '',
  account_name text not null default '',
  account_number text not null default '',
  instructions text not null default 'Transfer the exact total, then submit your payment reference and receipt below.',
  updated_at timestamptz not null default now()
);
insert into public.bank_settings (id) values (1) on conflict (id) do nothing;
update public.bank_settings
set bank_name = 'OPay',
    account_name = 'DREAL DRIP LTD',
    account_number = '9019409304'
where id = 1 and trim(bank_name || account_name || account_number) = '';

alter table public.orders add column if not exists manual_payment_status text not null default 'awaiting_payment';
alter table public.orders add column if not exists manual_order_status text not null default 'pending_verification';
alter table public.orders add column if not exists rejection_reason text;
alter table public.orders add column if not exists confirmed_at timestamptz;
alter table public.orders add column if not exists confirmed_by uuid references auth.users(id);

create table if not exists public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  payment_reference text not null,
  receipt_path text,
  notes text,
  submitted_at timestamptz not null default now()
);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  payment_status text,
  note text,
  admin_user_id uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.receipt_uploads (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  storage_path text not null,
  submitted_by_email text,
  created_at timestamptz not null default now()
);

alter table public.bank_settings enable row level security;
alter table public.payment_submissions enable row level security;
alter table public.order_status_history enable row level security;
alter table public.receipt_uploads enable row level security;

drop policy if exists "Public reads bank settings" on public.bank_settings;
create policy "Public reads bank settings" on public.bank_settings for select to anon, authenticated using (true);
drop policy if exists "Admins manage bank settings" on public.bank_settings;
create policy "Admins manage bank settings" on public.bank_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage payment submissions" on public.payment_submissions;
create policy "Admins manage payment submissions" on public.payment_submissions for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage status history" on public.order_status_history;
create policy "Admins manage status history" on public.order_status_history for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage receipt uploads" on public.receipt_uploads;
create policy "Admins manage receipt uploads" on public.receipt_uploads for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public) values ('payment-receipts', 'payment-receipts', false)
on conflict (id) do update set public = false;

drop policy if exists "Customers upload payment receipts" on storage.objects;
create policy "Customers upload payment receipts" on storage.objects for insert to anon, authenticated with check (
  bucket_id = 'payment-receipts' and (storage.foldername(name))[1] = 'payments'
);
drop policy if exists "Admins view payment receipts" on storage.objects;
create policy "Admins view payment receipts" on storage.objects for select to authenticated using (
  bucket_id = 'payment-receipts' and public.is_admin()
);
drop policy if exists "Admins delete payment receipts" on storage.objects;
create policy "Admins delete payment receipts" on storage.objects for delete to authenticated using (
  bucket_id = 'payment-receipts' and public.is_admin()
);

create or replace function public.create_manual_order(customer jsonb, items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  customer_id uuid;
  order_id uuid;
  reference text;
  item jsonb;
  product record;
  subtotal integer := 0;
  quantity integer;
begin
  if coalesce(jsonb_array_length(items), 0) = 0 then raise exception 'Your cart is empty'; end if;
  reference := 'DD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.customers(email, full_name, phone, address, city, state)
  values (lower(trim(customer->>'email')), trim(customer->>'name'), trim(customer->>'phone'), trim(customer->>'address'), trim(customer->>'city'), trim(customer->>'state'))
  returning id into customer_id;

  for item in select * from jsonb_array_elements(items) loop
    quantity := greatest(1, least(coalesce((item->>'quantity')::integer, 1), 99));
    select * into product from public.products where id = (item->>'product_id')::uuid and active = true for update;
    if product.id is null then raise exception 'A product is no longer available'; end if;
        if product.stock < quantity then raise exception '% has only % available', product.name, product.stock; end if;
    subtotal := subtotal + product.price * quantity;
  end loop;

  insert into public.orders(customer_id, order_reference, subtotal, delivery_fee, total, customer_snapshot, manual_payment_status, manual_order_status)
  values (customer_id, reference, subtotal, 0, subtotal, customer, 'awaiting_payment', 'pending_verification')
  returning id into order_id;

  for item in select * from jsonb_array_elements(items) loop
    quantity := greatest(1, least(coalesce((item->>'quantity')::integer, 1), 99));
    select * into product from public.products where id = (item->>'product_id')::uuid and active = true;
    insert into public.order_items(order_id, product_id, product_name, product_image, size, color, quantity, unit_price)
    values (order_id, product.id, product.name, product.image_url, nullif(item->>'size',''), nullif(item->>'color',''), quantity, product.price);
  end loop;

  insert into public.order_status_history(order_id, status, payment_status, note)
  values (order_id, 'pending_verification', 'awaiting_payment', 'Manual bank transfer order created');
  return jsonb_build_object('order_id', order_id, 'reference', reference, 'total', subtotal);
end;
$$;

create or replace function public.submit_manual_payment(order_reference text, customer_email text, transfer_reference text, receipt_path text default null, notes text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare order_row record; submission_id uuid;
begin
  select o.* into order_row from public.orders o join public.customers c on c.id=o.customer_id
  where o.order_reference=upper(trim(order_reference)) and lower(c.email)=lower(trim(customer_email));
  if order_row.id is null then raise exception 'Order not found. Check the order reference and email.'; end if;
    if transfer_reference is null or length(trim(transfer_reference)) < 3 then raise exception 'Enter a valid bank payment reference.'; end if;
  update public.orders set manual_payment_status='awaiting_verification', manual_order_status='pending_verification', rejection_reason=null, updated_at=now()
  where id=order_row.id;
  insert into public.payment_submissions(order_id,payment_reference,receipt_path,notes) values (order_row.id,trim(transfer_reference),receipt_path,notes) returning id into submission_id;
  if receipt_path is not null and length(receipt_path)>0 then
    insert into public.receipt_uploads(order_id,storage_path,submitted_by_email) values (order_row.id,receipt_path,lower(trim(customer_email)));
  end if;
  insert into public.order_status_history(order_id,status,payment_status,note) values (order_row.id,'pending_verification','awaiting_verification','Customer submitted payment details');
  return jsonb_build_object('order_id',order_row.id,'submission_id',submission_id,'status','awaiting_verification');
end;
$$;

create or replace function public.lookup_manual_order(order_reference text, customer_email text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare result jsonb;
begin
  select jsonb_build_object('id',o.id,'reference',o.order_reference,'total',o.total,'payment_status',o.manual_payment_status,'order_status',o.manual_order_status,'rejection_reason',o.rejection_reason,'created_at',o.created_at,'items',coalesce((select jsonb_agg(jsonb_build_object('name',oi.product_name,'quantity',oi.quantity,'unit_price',oi.unit_price,'size',oi.size,'color',oi.color)) from public.order_items oi where oi.order_id=o.id),'[]'::jsonb))
  into result from public.orders o join public.customers c on c.id=o.customer_id
  where o.order_reference=upper(trim(order_reference)) and lower(c.email)=lower(trim(customer_email));
  if result is null then raise exception 'Order not found'; end if;
  return result;
end;
$$;

create or replace function public.confirm_manual_payment(order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare item record;
begin
  if not public.is_admin() then raise exception 'Not authorized'; end if;
    if exists (select 1 from public.orders where id=confirm_manual_payment.order_id and manual_payment_status='paid') then return; end if;
  for item in select oi.* from public.order_items oi where oi.order_id=confirm_manual_payment.order_id loop
    if coalesce((select stock from public.products where id=item.product_id for update),0)<item.quantity then raise exception 'Insufficient stock for %',item.product_name; end if;
  end loop;
  for item in select oi.* from public.order_items oi where oi.order_id=confirm_manual_payment.order_id loop
    update public.products set stock=stock-item.quantity where id=item.product_id;
  end loop;
  update public.orders set manual_payment_status='paid', manual_order_status='processing', payment_status='paid', delivery_status='processing', paid_at=coalesce(paid_at,now()), confirmed_at=now(), confirmed_by=auth.uid(), rejection_reason=null, updated_at=now() where id=confirm_manual_payment.order_id;
  insert into public.order_status_history(order_id,status,payment_status,note,admin_user_id) values(confirm_manual_payment.order_id,'processing','paid','Payment confirmed by admin',auth.uid());
end;
$$;

create or replace function public.reject_manual_payment(order_id uuid, reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not authorized'; end if;
    if trim(coalesce(reason,''))='' then raise exception 'A rejection reason is required'; end if;
  update public.orders set manual_payment_status='rejected', manual_order_status='pending_verification', rejection_reason=trim(reason), delivery_status='pending', confirmed_at=null, confirmed_by=null, updated_at=now() where id=reject_manual_payment.order_id;
  insert into public.order_status_history(order_id,status,payment_status,note,admin_user_id) values(reject_manual_payment.order_id,'pending_verification','rejected',trim(reason),auth.uid());
end;
$$;

grant execute on function public.create_manual_order(jsonb,jsonb) to anon, authenticated;
grant execute on function public.submit_manual_payment(text,text,text,text,text) to anon, authenticated;
grant execute on function public.lookup_manual_order(text,text) to anon, authenticated;
grant execute on function public.confirm_manual_payment(uuid) to authenticated;
grant execute on function public.reject_manual_payment(uuid,text) to authenticated;

