-- Vibe Store: ticket chat fixes + orders
-- Run in Supabase SQL Editor as project owner.

-- Ticket messages: allow unlimited message rows and image-only rows.
alter table public.support_ticket_messages add column if not exists attachment_path text;
alter table public.support_ticket_messages add column if not exists attachment_name text;
alter table public.support_ticket_messages add column if not exists attachment_mime text;
alter table public.support_ticket_messages alter column message drop not null;
alter table public.support_ticket_messages alter column message set default '';
alter table public.support_ticket_messages drop constraint if exists support_ticket_messages_message_check;
alter table public.support_ticket_messages drop constraint if exists ticket_message_or_image_required;
alter table public.support_ticket_messages add constraint ticket_message_or_image_required check (coalesce(length(trim(message)),0)>0 or attachment_path is not null);

drop policy if exists "Ticket participants view attachments" on storage.objects;
drop policy if exists "Ticket participants upload attachments" on storage.objects;
drop policy if exists "Participants read ticket messages" on public.support_ticket_messages;
drop policy if exists "Participants send ticket messages" on public.support_ticket_messages;
drop policy if exists "Owner delete tickets" on public.support_tickets;
create policy "Participants read ticket messages" on public.support_ticket_messages for select to authenticated using (exists(select 1 from public.support_tickets t where t.id=ticket_id and (t.user_id=auth.uid() or lower(auth.jwt()->>'email')='vibestore@vibe.store')));
create policy "Participants send ticket messages" on public.support_ticket_messages for insert to authenticated with check (sender_id=auth.uid() and exists(select 1 from public.support_tickets t where t.id=ticket_id and t.status <> 'closed' and ((t.user_id=auth.uid() and sender_role='customer') or (lower(auth.jwt()->>'email')='vibestore@vibe.store' and sender_role='owner'))));
create policy "Owner delete tickets" on public.support_tickets for delete to authenticated using (lower(auth.jwt()->>'email')='vibestore@vibe.store');

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('ticket-attachments','ticket-attachments',false,5242880,array['image/jpeg','image/png','image/webp','image/gif']) on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;
create policy "Ticket participants view attachments" on storage.objects for select to authenticated using (bucket_id='ticket-attachments' and exists(select 1 from public.support_tickets t where t.id::text=(storage.foldername(name))[1] and (t.user_id=auth.uid() or lower(auth.jwt()->>'email')='vibestore@vibe.store')));
create policy "Ticket participants upload attachments" on storage.objects for insert to authenticated with check (bucket_id='ticket-attachments' and (storage.foldername(name))[2]=auth.uid()::text and exists(select 1 from public.support_tickets t where t.id::text=(storage.foldername(name))[1] and (t.user_id=auth.uid() or lower(auth.jwt()->>'email')='vibestore@vibe.store')));

-- Orders table. Customer sees own orders; owner sees and updates all.
create table if not exists public.store_orders (
 id uuid primary key default gen_random_uuid(), order_number text not null unique, user_id uuid not null references auth.users(id) on delete cascade,
 customer_email text, customer_name text, discord_id text, discord_username text, items jsonb not null default '[]'::jsonb,
 total numeric(12,2) not null, payment_method text not null, wallet_address text, txid text not null,
 status text not null default 'pending' check(status in ('pending','accepted','rejected','delivered')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.store_orders enable row level security;
drop policy if exists "Customers create own orders" on public.store_orders;
drop policy if exists "Customers read own orders" on public.store_orders;
drop policy if exists "Owner reads all orders" on public.store_orders;
drop policy if exists "Owner updates orders" on public.store_orders;
create policy "Customers create own orders" on public.store_orders for insert to authenticated with check(auth.uid()=user_id and status='pending');
create policy "Customers read own orders" on public.store_orders for select to authenticated using(auth.uid()=user_id or lower(auth.jwt()->>'email')='vibestore@vibe.store');
create policy "Owner updates orders" on public.store_orders for update to authenticated using(lower(auth.jwt()->>'email')='vibestore@vibe.store') with check(lower(auth.jwt()->>'email')='vibestore@vibe.store');
