-- Habit-Tracker – komplettes Datenbankschema
-- Im Supabase-Dashboard unter "SQL Editor" komplett einfügen und ausführen.
-- Die Datei kann jederzeit erneut ausgeführt werden (z. B. nach einem App-Update):
-- vorhandene Tabellen und Daten bleiben erhalten, nur Neues wird ergänzt.

-- ===========================================================================
-- 1. Habits
-- ===========================================================================
create table if not exists public.habits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  description text check (description is null or char_length(description) <= 200),
  color       text not null default '#10b981',
  icon        text not null default '✅',
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

-- Fällige Wochentage: 0 = Montag … 6 = Sonntag
alter table public.habits add column if not exists days smallint[] not null default '{0,1,2,3,4,5,6}';
-- Optionaler Plan pro Wochentag, z. B. {"2": "Rücken"} = mittwochs Rücken
alter table public.habits add column if not exists day_notes jsonb not null default '{}'::jsonb;

alter table public.habits drop constraint if exists habits_days_valid;
alter table public.habits add constraint habits_days_valid check (
  cardinality(days) between 1 and 7
  and days <@ array[0,1,2,3,4,5,6]::smallint[]
);

create index if not exists habits_user_id_idx on public.habits (user_id);

-- ===========================================================================
-- 2. Einträge: eine Zeile = Habit an diesem Tag (halb) erledigt
--    Keine Zeile = 0 %. value: 50 = halb erledigt, 100 = erledigt.
--    Bestehende Einträge bekommen automatisch 100.
-- ===========================================================================
create table if not exists public.habit_entries (
  habit_id   uuid not null references public.habits (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date       date not null,
  created_at timestamptz not null default now(),
  primary key (habit_id, date)
);

alter table public.habit_entries add column if not exists value smallint not null default 100;
alter table public.habit_entries drop constraint if exists habit_entries_value_valid;
alter table public.habit_entries add constraint habit_entries_value_valid check (value in (50, 100));

create index if not exists habit_entries_user_date_idx on public.habit_entries (user_id, date);

-- ===========================================================================
-- 3. Profile (Premium-Status). Nur der Server (Service Role) darf schreiben.
-- ===========================================================================
create table if not exists public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  is_premium     boolean not null default false,
  premium_since  timestamptz,
  premium_source text,          -- z. B. "paypal:<orderId>" oder "promo:TEST100"
  created_at     timestamptz not null default now()
);

-- Für jeden neuen Nutzer automatisch ein Profil anlegen
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profile für bereits vorhandene Nutzer nachtragen
insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;

-- ===========================================================================
-- 4. Kostenlos-Limit: ohne Premium höchstens 3 Habits (wird in der Datenbank erzwungen)
-- ===========================================================================
create or replace function public.enforce_habit_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not coalesce((select is_premium from public.profiles where id = new.user_id), false)
     and (select count(*) from public.habits where user_id = new.user_id) >= 3 then
    raise exception 'HABIT_LIMIT' using errcode = 'P0001', hint = 'Premium erforderlich';
  end if;
  return new;
end $$;

drop trigger if exists habits_limit on public.habits;
create trigger habits_limit
  before insert on public.habits
  for each row execute function public.enforce_habit_limit();

-- ===========================================================================
-- 5. Rabattcodes
-- ===========================================================================
create table if not exists public.promo_codes (
  id                uuid primary key default gen_random_uuid(),
  code              text not null,
  rabatt_prozent    integer not null check (rabatt_prozent between 1 and 100),
  max_einloesungen  integer check (max_einloesungen is null or max_einloesungen > 0), -- null = unbegrenzt
  anzahl_eingeloest integer not null default 0,
  gueltig_bis       timestamptz,                                                       -- null = unbegrenzt
  aktiv             boolean not null default true,
  created_at        timestamptz not null default now()
);
-- Groß-/Kleinschreibung egal: "test50" und "TEST50" sind derselbe Code
create unique index if not exists promo_codes_code_lower_idx on public.promo_codes (lower(code));

create table if not exists public.promo_redemptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  code_id     uuid not null references public.promo_codes (id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  unique (user_id, code_id)  -- jeder Nutzer kann einen Code nur einmal einlösen
);

-- Protokoll aller Versuche (für die Sperre nach 5 Fehlversuchen pro Stunde)
create table if not exists public.promo_attempts (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  code_tried   text not null,
  success      boolean not null,
  attempted_at timestamptz not null default now()
);
create index if not exists promo_attempts_user_time_idx on public.promo_attempts (user_id, attempted_at);

-- ===========================================================================
-- 6. PayPal-Bestellungen und einmalige Kaufbestätigungen
-- ===========================================================================
create table if not exists public.paypal_orders (
  paypal_order_id text primary key,
  user_id         uuid not null references auth.users (id) on delete cascade,
  amount          numeric(10,2) not null check (amount between 0.50 and 2.00),
  currency        text not null check (currency = 'EUR'),
  promo_code_id   uuid references public.promo_codes (id) on delete set null,
  locale          text not null default 'de' check (locale in ('de', 'en', 'fa', 'fr', 'ar')),
  created_at      timestamptz not null default now(),
  captured_at     timestamptz
);
create index if not exists paypal_orders_user_created_idx on public.paypal_orders (user_id, created_at desc);

create table if not exists public.premium_email_notifications (
  order_id   text primary key references public.paypal_orders (paypal_order_id) on delete cascade,
  claimed_at timestamptz not null default now(),
  sent_at    timestamptz
);

-- ===========================================================================
-- 7. Server-Funktionen (nur mit Service-Role-Key aufrufbar, nie aus dem Browser)
-- ===========================================================================

-- Premium freischalten (Webhook nach Zahlung oder 100-%-Code). Mehrfacher Aufruf ist unschädlich.
create or replace function public.grant_premium(p_user uuid, p_source text, p_code_id uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_new int;
begin
  insert into public.profiles (id, is_premium, premium_since, premium_source)
  values (p_user, true, now(), p_source)
  on conflict (id) do update
    set is_premium = true,
        premium_since = coalesce(public.profiles.premium_since, now()),
        premium_source = coalesce(public.profiles.premium_source, excluded.premium_source);

  if p_code_id is not null then
    insert into public.promo_redemptions (user_id, code_id) values (p_user, p_code_id)
    on conflict (user_id, code_id) do nothing;
    get diagnostics v_new = row_count;
    if v_new > 0 then
      update public.promo_codes set anzahl_eingeloest = anzahl_eingeloest + 1 where id = p_code_id;
    end if;
  end if;
end $$;

-- Rabattcode prüfen. Rückgabe {status, percent?, code_id?}
--   status: premium | discount | invalid | expired | used_up | already_redeemed | already_premium | rate_limited
-- Bei 100 % wird Premium sofort freigeschaltet.
create or replace function public.check_promo(p_user uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_fails  int;
  v_code   public.promo_codes%rowtype;
  v_status text;
  v_input  text := left(trim(coalesce(p_code, '')), 64);
begin
  if coalesce((select is_premium from public.profiles where id = p_user), false) then
    return jsonb_build_object('status', 'already_premium');
  end if;

  select count(*) into v_fails from public.promo_attempts
  where user_id = p_user and not success and attempted_at > now() - interval '1 hour';
  if v_fails >= 5 then
    return jsonb_build_object('status', 'rate_limited');
  end if;

  select * into v_code from public.promo_codes where lower(code) = lower(v_input) for update;

  if not found or not v_code.aktiv then
    v_status := 'invalid';
  elsif v_code.gueltig_bis is not null and v_code.gueltig_bis < now() then
    v_status := 'expired';
  elsif v_code.max_einloesungen is not null and v_code.anzahl_eingeloest >= v_code.max_einloesungen then
    v_status := 'used_up';
  end if;

  if v_status is not null then
    insert into public.promo_attempts (user_id, code_tried, success) values (p_user, v_input, false);
    return jsonb_build_object('status', v_status);
  end if;

  if exists (select 1 from public.promo_redemptions where user_id = p_user and code_id = v_code.id) then
    return jsonb_build_object('status', 'already_redeemed');
  end if;

  insert into public.promo_attempts (user_id, code_tried, success) values (p_user, v_input, true);

  if v_code.rabatt_prozent >= 100 then
    perform public.grant_premium(p_user, 'promo:' || v_code.code, v_code.id);
    return jsonb_build_object('status', 'premium', 'percent', 100);
  end if;

  return jsonb_build_object('status', 'discount', 'percent', v_code.rabatt_prozent, 'code_id', v_code.id);
end $$;

revoke all on function public.grant_premium(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.check_promo(uuid, text) from public, anon, authenticated;
grant execute on function public.grant_premium(uuid, text, uuid) to service_role;
grant execute on function public.check_promo(uuid, text) to service_role;

-- ===========================================================================
-- 8. Row Level Security: jeder Nutzer sieht und ändert nur seine eigenen Zeilen
-- ===========================================================================
alter table public.habits enable row level security;
alter table public.habit_entries enable row level security;
alter table public.profiles enable row level security;
-- Rabatt-Tabellen: RLS an, aber KEINE Policies → nur der Server (Service Role) hat Zugriff
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;
alter table public.promo_attempts enable row level security;
alter table public.paypal_orders enable row level security;
alter table public.premium_email_notifications enable row level security;
revoke all on public.paypal_orders, public.premium_email_notifications from public, anon, authenticated;
grant all on public.paypal_orders, public.premium_email_notifications to service_role;

drop policy if exists "habits_select_own" on public.habits;
drop policy if exists "habits_insert_own" on public.habits;
drop policy if exists "habits_update_own" on public.habits;
drop policy if exists "habits_delete_own" on public.habits;

create policy "habits_select_own" on public.habits
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "habits_insert_own" on public.habits
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "habits_update_own" on public.habits
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "habits_delete_own" on public.habits
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "entries_select_own" on public.habit_entries;
drop policy if exists "entries_insert_own" on public.habit_entries;
drop policy if exists "entries_update_own" on public.habit_entries;
drop policy if exists "entries_delete_own" on public.habit_entries;

create policy "entries_select_own" on public.habit_entries
  for select to authenticated using ((select auth.uid()) = user_id);
-- Beim Einfügen muss das Habit ebenfalls dem Nutzer gehören.
create policy "entries_insert_own" on public.habit_entries
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = (select auth.uid())
    )
  );
create policy "entries_update_own" on public.habit_entries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "entries_delete_own" on public.habit_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Profil: nur lesen (Premium setzt ausschließlich der Server)
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

-- ===========================================================================
-- 9. Test-Rabattcodes (gültig 1 Jahr, je 100 Einlösungen)
-- ===========================================================================
insert into public.promo_codes (code, rabatt_prozent, max_einloesungen, gueltig_bis)
select 'TEST100', 100, 100, now() + interval '1 year'
where not exists (select 1 from public.promo_codes where lower(code) = 'test100');

insert into public.promo_codes (code, rabatt_prozent, max_einloesungen, gueltig_bis)
select 'TEST50', 50, 100, now() + interval '1 year'
where not exists (select 1 from public.promo_codes where lower(code) = 'test50');
