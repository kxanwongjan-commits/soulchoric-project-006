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
  custom_sections jsonb not null default '[]'::jsonb check (jsonb_typeof(custom_sections) = 'array'),
  last_login timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists nickname text,
  add column if not exists personnel_code text,
  add column if not exists age integer,
  add column if not exists personality integer not null default 3,
  add column if not exists balance integer not null default 0,
  add column if not exists portrait_url text,
  add column if not exists custom_sections jsonb not null default '[]'::jsonb;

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

create table if not exists public.site_settings (
  id integer primary key check (id = 1),
  site_title text not null default 'CAM 22 • Personnel Files',
  header_label text not null default 'CAM 22 • PERSONNEL FILES',
  color_bg text not null default '#071126' check (color_bg ~ '^#[0-9A-Fa-f]{6}$'),
  color_nav text not null default '#080f20' check (color_nav ~ '^#[0-9A-Fa-f]{6}$'),
  color_nav_text text not null default '#91a1bd' check (color_nav_text ~ '^#[0-9A-Fa-f]{6}$'),
  color_nav_active_text text not null default '#e5dfcb' check (color_nav_active_text ~ '^#[0-9A-Fa-f]{6}$'),
  color_nav_hover_text text not null default '#ffffff' check (color_nav_hover_text ~ '^#[0-9A-Fa-f]{6}$'),
  color_nav_indicator text not null default '#a63022' check (color_nav_indicator ~ '^#[0-9A-Fa-f]{6}$'),
  color_paper text not null default '#eee7cf' check (color_paper ~ '^#[0-9A-Fa-f]{6}$'),
  color_accent text not null default '#a63022' check (color_accent ~ '^#[0-9A-Fa-f]{6}$'),
  color_text text not null default '#1b1a16' check (color_text ~ '^#[0-9A-Fa-f]{6}$'),
  color_muted text not null default '#65645f' check (color_muted ~ '^#[0-9A-Fa-f]{6}$'),
  color_line text not null default '#aaa180' check (color_line ~ '^#[0-9A-Fa-f]{6}$'),
  font_family text not null default 'Sarabun',
  heading_font text not null default 'Noto Serif Thai',
  mono_font text not null default 'IBM Plex Mono',
  font_scale numeric not null default 1.0 check (font_scale between 0.8 and 1.3),
  corner_radius integer not null default 0 check (corner_radius between 0 and 24),
  nav_height integer not null default 54 check (nav_height between 40 and 90),
  nav_gap integer not null default 28 check (nav_gap between 0 and 48),
  builder_pages jsonb not null default '[]'::jsonb check (jsonb_typeof(builder_pages) = 'array'),
  updated_at timestamptz not null default now()
);

alter table public.site_settings
  add column if not exists color_nav_text text not null default '#91a1bd',
  add column if not exists color_nav_active_text text not null default '#e5dfcb',
  add column if not exists color_nav_hover_text text not null default '#ffffff',
  add column if not exists color_nav_indicator text not null default '#a63022',
  add column if not exists color_text text not null default '#1b1a16',
  add column if not exists color_muted text not null default '#65645f',
  add column if not exists color_line text not null default '#aaa180',
  add column if not exists font_family text not null default 'Sarabun',
  add column if not exists heading_font text not null default 'Noto Serif Thai',
  add column if not exists mono_font text not null default 'IBM Plex Mono',
  add column if not exists font_scale numeric not null default 1.0,
  add column if not exists corner_radius integer not null default 0,
  add column if not exists nav_height integer not null default 54,
  add column if not exists nav_gap integer not null default 28,
  add column if not exists builder_pages jsonb not null default '[]'::jsonb;

insert into public.site_settings (id) values (1)
on conflict (id) do nothing;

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

drop function if exists public.admin_update_explorer(uuid, text, text, text, integer, text, integer, integer, integer, integer, text);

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
  new_portrait_url text,
  new_custom_sections jsonb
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
  if jsonb_typeof(new_custom_sections) is distinct from 'array' then
    raise exception 'Custom profile sections must be an array';
  end if;
  if jsonb_array_length(new_custom_sections) > 20 then
    raise exception 'A profile can contain at most 20 custom sections';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(new_custom_sections) as sections(value)
    group by value ->> 'id'
    having count(*) > 1
  ) then
    raise exception 'Custom profile section IDs must be unique';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(new_custom_sections) as sections(value)
    where jsonb_typeof(value) is distinct from 'object'
      or coalesce(value ->> 'id', '') !~ '^[A-Za-z0-9_-]{1,40}$'
      or length(trim(coalesce(value ->> 'title', ''))) not between 1 and 100
      or length(coalesce(value ->> 'body', '')) > 5000
  ) then
    raise exception 'Each custom section needs a title and up to 5000 characters of text';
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
    portrait_url = nullif(trim(new_portrait_url), ''),
    custom_sections = new_custom_sections
  where id = target_user;

  if not found then
    raise exception 'Target explorer does not exist';
  end if;

  insert into public.activity_logs (user_id, type, detail)
  values (target_user, 'PROFILE', 'ผู้ดูแลระบบแก้ไขข้อมูลแฟ้มประวัติ');
end;
$$;

drop function if exists public.admin_save_site_settings(text, text, text, text, text, text, text, text, text, text, text, text, numeric, integer, jsonb);

create or replace function public.admin_save_site_settings(
  p_site_title text,
  p_header_label text,
  p_color_bg text,
  p_color_nav text,
  p_color_nav_text text,
  p_color_nav_active_text text,
  p_color_nav_hover_text text,
  p_color_nav_indicator text,
  p_color_paper text,
  p_color_accent text,
  p_color_text text,
  p_color_muted text,
  p_color_line text,
  p_font_family text,
  p_heading_font text,
  p_mono_font text,
  p_font_scale numeric,
  p_corner_radius integer,
  p_nav_height integer,
  p_nav_gap integer,
  p_builder_pages jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  page_doc jsonb;
  section_doc jsonb;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if length(trim(p_site_title)) not between 1 and 80
    or length(trim(p_header_label)) not between 1 and 80 then
    raise exception 'Site title and header must be between 1 and 80 characters';
  end if;
  if p_color_bg !~ '^#[0-9A-Fa-f]{6}$'
    or p_color_nav !~ '^#[0-9A-Fa-f]{6}$'
    or p_color_nav_text !~ '^#[0-9A-Fa-f]{6}$'
    or p_color_nav_active_text !~ '^#[0-9A-Fa-f]{6}$'
    or p_color_nav_hover_text !~ '^#[0-9A-Fa-f]{6}$'
    or p_color_nav_indicator !~ '^#[0-9A-Fa-f]{6}$'
    or p_color_paper !~ '^#[0-9A-Fa-f]{6}$'
    or p_color_accent !~ '^#[0-9A-Fa-f]{6}$'
    or p_color_text !~ '^#[0-9A-Fa-f]{6}$'
    or p_color_muted !~ '^#[0-9A-Fa-f]{6}$'
    or p_color_line !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'Colors must be six-digit hexadecimal values';
  end if;
  if coalesce(p_font_family, '') not in ('Sarabun', 'Noto Serif Thai', 'IBM Plex Mono')
    or coalesce(p_heading_font, '') not in ('Sarabun', 'Noto Serif Thai', 'IBM Plex Mono')
    or coalesce(p_mono_font, '') not in ('Sarabun', 'Noto Serif Thai', 'IBM Plex Mono') then
    raise exception 'Unsupported font family';
  end if;
  if p_font_scale is null or p_font_scale not between 0.8 and 1.3 then
    raise exception 'Font scale must be between 0.8 and 1.3';
  end if;
  if p_corner_radius is null or p_corner_radius not between 0 and 24 then
    raise exception 'Corner radius must be between 0 and 24';
  end if;
  if p_nav_height is null or p_nav_height not between 40 and 90
    or p_nav_gap is null or p_nav_gap not between 0 and 48 then
    raise exception 'Navigation layout values are out of range';
  end if;
  if jsonb_typeof(p_builder_pages) is distinct from 'array' then
    raise exception 'Builder must be an array';
  end if;
  if jsonb_array_length(p_builder_pages) > 20 then
    raise exception 'Builder must contain at most 20 pages';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_builder_pages) as pages(value)
    group by value ->> 'id'
    having count(*) > 1
  ) then
    raise exception 'Builder page IDs must be unique';
  end if;

  for page_doc in select value from jsonb_array_elements(p_builder_pages)
  loop
    if jsonb_typeof(page_doc) is distinct from 'object' then
      raise exception 'Invalid builder page';
    end if;
    if coalesce(page_doc ->> 'id', '') !~ '^[A-Za-z0-9_-]{1,40}$'
      or length(trim(coalesce(page_doc ->> 'title', ''))) not between 1 and 80
      or jsonb_typeof(page_doc -> 'sections') is distinct from 'array' then
      raise exception 'Invalid builder page';
    end if;
    if jsonb_array_length(page_doc -> 'sections') > 30 then
      raise exception 'Builder pages can contain at most 30 sections';
    end if;

    for section_doc in select value from jsonb_array_elements(page_doc -> 'sections')
    loop
      if jsonb_typeof(section_doc) is distinct from 'object' then
        raise exception 'Invalid builder section';
      end if;
      if coalesce(section_doc ->> 'id', '') !~ '^[A-Za-z0-9_-]{1,40}$'
        or length(trim(coalesce(section_doc ->> 'title', ''))) not between 1 and 100
        or length(coalesce(section_doc ->> 'body', '')) > 3000 then
        raise exception 'Invalid builder section';
      end if;
    end loop;
  end loop;

  update public.site_settings
  set site_title = trim(p_site_title),
      header_label = trim(p_header_label),
      color_bg = p_color_bg,
      color_nav = p_color_nav,
      color_nav_text = p_color_nav_text,
      color_nav_active_text = p_color_nav_active_text,
      color_nav_hover_text = p_color_nav_hover_text,
      color_nav_indicator = p_color_nav_indicator,
      color_paper = p_color_paper,
      color_accent = p_color_accent,
      color_text = p_color_text,
      color_muted = p_color_muted,
      color_line = p_color_line,
      font_family = p_font_family,
      heading_font = p_heading_font,
      mono_font = p_mono_font,
      font_scale = p_font_scale,
      corner_radius = p_corner_radius,
      nav_height = p_nav_height,
      nav_gap = p_nav_gap,
      builder_pages = p_builder_pages,
      updated_at = now()
  where id = 1;
end;
$$;

alter table public.profiles enable row level security;
alter table public.inventory enable row level security;
alter table public.activity_logs enable row level security;
alter table public.site_settings enable row level security;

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

drop policy if exists "site_settings_public_read" on public.site_settings;
create policy "site_settings_public_read" on public.site_settings
for select to anon, authenticated
using (true);

revoke all on function public.record_my_login() from public, anon;
revoke all on function public.admin_add_inventory_item(uuid, text, integer) from public, anon;
revoke all on function public.admin_update_explorer(uuid, text, text, text, integer, text, integer, integer, integer, integer, text, jsonb) from public, anon;
revoke all on function public.admin_save_site_settings(text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, numeric, integer, integer, integer, jsonb) from public, anon;
grant execute on function public.record_my_login() to authenticated;
grant execute on function public.admin_add_inventory_item(uuid, text, integer) to authenticated;
grant execute on function public.admin_update_explorer(uuid, text, text, text, integer, text, integer, integer, integer, integer, text, jsonb) to authenticated;
grant execute on function public.admin_save_site_settings(text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, numeric, integer, integer, integer, jsonb) to authenticated;
grant select on public.profiles, public.inventory, public.activity_logs to authenticated;
grant select on public.site_settings to anon, authenticated;
revoke insert, update, delete on public.profiles, public.inventory, public.activity_logs, public.site_settings from anon, authenticated;
