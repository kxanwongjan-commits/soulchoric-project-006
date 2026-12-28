create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default 'นักสำรวจ',
  nickname text,
  personnel_code text,
  age integer check (age between 0 and 150),
  role text not null default 'user' check (role in ('user', 'admin')),
  status text not null default 'ปกติ',
  hp integer not null default 100 check (hp between 0 and 100),
  sanity integer not null default 100 check (sanity between 0 and 100),
  personality integer not null default 3 check (personality between 0 and 5),
  balance integer not null default 0,
  portrait_url text,
  last_login timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists nickname text,
  add column if not exists personnel_code text,
  add column if not exists age integer,
  add column if not exists personality integer not null default 3,
  add column if not exists balance integer not null default 0,
  add column if not exists portrait_url text;

create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_name text not null check (length(trim(item_name)) between 1 and 120),
  quantity integer not null default 1 check (quantity between -999999 and 999999),
  unique (user_id, item_name)
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  type text not null,
  detail text not null
);

create index if not exists inventory_user_id_idx on public.inventory(user_id);
create index if not exists activity_logs_user_created_idx on public.activity_logs(user_id, created_at desc);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'นักสำรวจ'),
    (case
      when lower(new.email) in (
        'kxanwongjanloy@gmail.com',
        'manunchaya.ff@gmail.com'
      ) then 'admin'
      else 'user'
    end)
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Promote the two authorized operators and keep this allowlist explicit.
update public.profiles
set role = 'admin'
where lower(email) in (
  'kxanwongjanloy@gmail.com',
  'manunchaya.ff@gmail.com'
);

create or replace function public.record_my_login()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set last_login = now() where id = (select auth.uid());
  if not found then
    raise exception 'Explorer profile does not exist';
  end if;
end;
$$;

create or replace function public.admin_add_inventory_item(target_user uuid, item_name text, item_quantity integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_name text := trim(item_name);
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if clean_name is null or length(clean_name) not between 1 and 120 then
    raise exception 'Item name must be between 1 and 120 characters';
  end if;
  if item_quantity is null or item_quantity not between -9999 and 9999 or item_quantity = 0 then
    raise exception 'Item quantity must be between -9999 and 9999 and cannot be zero';
  end if;
  if not exists (select 1 from public.profiles where id = target_user) then
    raise exception 'Target explorer does not exist';
  end if;

  insert into public.inventory (user_id, item_name, quantity)
  values (target_user, clean_name, item_quantity)
  on conflict (user_id, item_name)
  do update set quantity = public.inventory.quantity + excluded.quantity;

  insert into public.activity_logs (user_id, type, detail)
  values (target_user, 'ITEM', 'ได้รับ "' || clean_name || '" x' || item_quantity::text || ' จากผู้ดูแลระบบ');
end;
$$;

create or replace function public.admin_update_explorer(
  target_user uuid,
  new_display_name text,
  new_nickname text,
  new_personnel_code text,
  new_age integer,
  new_status text,
  new_hp integer,
  new_sanity integer,
  new_personality integer,
  new_balance integer,
  new_portrait_url text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if new_age is not null and new_age not between 0 and 150 then
    raise exception 'Age must be between 0 and 150';
  end if;
  if new_hp not between 0 and 100 or new_sanity not between 0 and 100 then
    raise exception 'HP and sanity must be between 0 and 100';
  end if;
  if new_personality not between 0 and 5 then
    raise exception 'Personality must be between 0 and 5';
  end if;

  update public.profiles
  set
    display_name = coalesce(nullif(trim(new_display_name), ''), 'นักสำรวจ'),
    nickname = nullif(trim(new_nickname), ''),
    personnel_code = nullif(trim(new_personnel_code), ''),
    age = new_age,
    status = coalesce(nullif(trim(new_status), ''), 'ปกติ'),
    hp = new_hp,
    sanity = new_sanity,
    personality = new_personality,
    balance = new_balance,
    portrait_url = nullif(trim(new_portrait_url), '')
  where id = target_user;

  if not found then
    raise exception 'Target explorer does not exist';
  end if;

  insert into public.activity_logs (user_id, type, detail)
  values (target_user, 'PROFILE', 'ผู้ดูแลระบบแก้ไขข้อมูลแฟ้มประวัติ');
end;
$$;

alter table public.profiles enable row level security;
alter table public.inventory enable row level security;
alter table public.activity_logs enable row level security;

drop policy if exists "profiles_read_self_or_admin" on public.profiles;
create policy "profiles_read_self_or_admin" on public.profiles
for select to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "inventory_read_self_or_admin" on public.inventory;
create policy "inventory_read_self_or_admin" on public.inventory
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "logs_read_self_or_admin" on public.activity_logs;
create policy "logs_read_self_or_admin" on public.activity_logs
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

revoke all on function public.record_my_login() from public, anon;
revoke all on function public.admin_add_inventory_item(uuid, text, integer) from public, anon;
revoke all on function public.admin_update_explorer(uuid, text, text, text, integer, text, integer, integer, integer, integer, text) from public, anon;
grant execute on function public.record_my_login() to authenticated;
grant execute on function public.admin_add_inventory_item(uuid, text, integer) to authenticated;
grant execute on function public.admin_update_explorer(uuid, text, text, text, integer, text, integer, integer, integer, integer, text) to authenticated;
grant select on public.profiles, public.inventory, public.activity_logs to authenticated;
revoke insert, update, delete on public.profiles, public.inventory, public.activity_logs from anon, authenticated;
