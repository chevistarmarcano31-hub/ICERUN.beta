create table if not exists public.ice_run_player_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.ice_run_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.ice_run_admin_config (
  id integer primary key check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.ice_run_redeem_codes (
  code text primary key check (code = upper(trim(code)) and length(code) between 1 and 64),
  label text not null default 'Recompensa',
  reward_coins integer not null default 0 check (reward_coins >= 0),
  reward_gems integer not null default 0 check (reward_gems >= 0),
  visible_in_menu boolean not null default true,
  enabled boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists ice_run_redeem_codes_enabled_visible_idx
  on public.ice_run_redeem_codes (visible_in_menu, code)
  where enabled;

create table if not exists public.ice_run_redemptions (
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null references public.ice_run_redeem_codes(code) on delete restrict,
  redeemed_at timestamptz not null default now(),
  primary key (user_id, code)
);

create or replace function public.ice_run_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.ice_run_admins a
    where a.user_id = (select auth.uid())
  );
$$;

alter table public.ice_run_player_saves enable row level security;
alter table public.ice_run_admins enable row level security;
alter table public.ice_run_admin_config enable row level security;
alter table public.ice_run_redeem_codes enable row level security;
alter table public.ice_run_redemptions enable row level security;

drop policy if exists "Players read their own save" on public.ice_run_player_saves;
drop policy if exists "Players create their own save" on public.ice_run_player_saves;
drop policy if exists "Players update their own save" on public.ice_run_player_saves;
drop policy if exists "Admins can see admin membership" on public.ice_run_admins;
drop policy if exists "Authenticated users read shared game config" on public.ice_run_admin_config;
drop policy if exists "Admins insert shared game config" on public.ice_run_admin_config;
drop policy if exists "Admins update shared game config" on public.ice_run_admin_config;
drop policy if exists "Players read visible codes and admins read all codes" on public.ice_run_redeem_codes;
drop policy if exists "Admins create redeem codes" on public.ice_run_redeem_codes;
drop policy if exists "Admins update redeem codes" on public.ice_run_redeem_codes;
drop policy if exists "Admins delete redeem codes" on public.ice_run_redeem_codes;
drop policy if exists "Players and admins read redemptions" on public.ice_run_redemptions;

create policy "Players read their own save"
  on public.ice_run_player_saves for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Players create their own save"
  on public.ice_run_player_saves for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Players update their own save"
  on public.ice_run_player_saves for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Admins can see admin membership"
  on public.ice_run_admins for select to authenticated
  using ((select public.ice_run_is_admin()) or user_id = (select auth.uid()));

create policy "Authenticated users read shared game config"
  on public.ice_run_admin_config for select to authenticated
  using (true);
create policy "Admins insert shared game config"
  on public.ice_run_admin_config for insert to authenticated
  with check ((select public.ice_run_is_admin()));
create policy "Admins update shared game config"
  on public.ice_run_admin_config for update to authenticated
  using ((select public.ice_run_is_admin()))
  with check ((select public.ice_run_is_admin()));

create policy "Players read visible codes and admins read all codes"
  on public.ice_run_redeem_codes for select to authenticated
  using ((enabled and visible_in_menu) or (select public.ice_run_is_admin()));
create policy "Admins create redeem codes"
  on public.ice_run_redeem_codes for insert to authenticated
  with check ((select public.ice_run_is_admin()));
create policy "Admins update redeem codes"
  on public.ice_run_redeem_codes for update to authenticated
  using ((select public.ice_run_is_admin()))
  with check ((select public.ice_run_is_admin()));
create policy "Admins delete redeem codes"
  on public.ice_run_redeem_codes for delete to authenticated
  using ((select public.ice_run_is_admin()));

create policy "Players and admins read redemptions"
  on public.ice_run_redemptions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.ice_run_is_admin()));

grant select, insert, update on public.ice_run_player_saves to authenticated;
grant select on public.ice_run_admins to authenticated;
grant select, insert, update on public.ice_run_admin_config to authenticated;
grant select, insert, update, delete on public.ice_run_redeem_codes to authenticated;
grant select on public.ice_run_redemptions to authenticated;

insert into public.ice_run_admin_config (id, data)
values (1, '{}'::jsonb)
on conflict (id) do nothing;

insert into public.ice_run_redeem_codes (code, label, reward_coins, reward_gems, visible_in_menu)
values ('ICE-REGALO', 'Bono de bienvenida', 150, 5, true)
on conflict (code) do nothing;

create or replace function public.ice_run_redeem_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_code, '')));
  v_reward public.ice_run_redeem_codes%rowtype;
  v_save jsonb;
  v_coins integer;
  v_gems integer;
begin
  if v_user_id is null then
    raise exception 'authentication_required';
  end if;

  select *
    into v_reward
    from public.ice_run_redeem_codes c
   where c.code = v_code and c.enabled
   for share;

  if not found then
    raise exception 'code_not_found';
  end if;

  insert into public.ice_run_redemptions (user_id, code)
  values (v_user_id, v_code)
  on conflict do nothing;

  if not found then
    raise exception 'code_already_used';
  end if;

  insert into public.ice_run_player_saves (user_id, data, updated_at)
  values (v_user_id, jsonb_build_object('metaCoins', 0, 'metaGems', 0), now())
  on conflict (user_id) do nothing;

  update public.ice_run_player_saves s
     set data = jsonb_set(
           jsonb_set(
             s.data,
             '{metaCoins}',
             to_jsonb(
               (case when coalesce(s.data ->> 'metaCoins', '') ~ '^-?[0-9]+$'
                 then (s.data ->> 'metaCoins')::integer else 0 end) + v_reward.reward_coins
             ),
             true
           ),
           '{metaGems}',
           to_jsonb(
             (case when coalesce(s.data ->> 'metaGems', '') ~ '^-?[0-9]+$'
               then (s.data ->> 'metaGems')::integer else 0 end) + v_reward.reward_gems
           ),
           true
         ),
         updated_at = now()
   where s.user_id = v_user_id
   returning s.data into v_save;

  v_coins := coalesce((v_save ->> 'metaCoins')::integer, 0);
  v_gems := coalesce((v_save ->> 'metaGems')::integer, 0);

  return jsonb_build_object(
    'code', v_reward.code,
    'label', v_reward.label,
    'reward_coins', v_reward.reward_coins,
    'reward_gems', v_reward.reward_gems,
    'meta_coins', v_coins,
    'meta_gems', v_gems
  );
end;
$$;

revoke all on function public.ice_run_redeem_code(text) from public;
grant execute on function public.ice_run_redeem_code(text) to authenticated;
