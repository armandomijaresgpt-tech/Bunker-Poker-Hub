-- Sasori Poker Pro · Esquema de Base de Datos para Supabase (PostgreSQL)
-- Ejecuta este archivo en el SQL Editor de tu proyecto Supabase antes del despliegue en Vercel.

create extension if not exists "pgcrypto";

-- 1. Perfiles de Jugadores y Estadísticas Agregadas
create table if not exists public.profiles (
  id text primary key,
  auth_uid uuid references auth.users(id) on delete set null,
  username text not null,
  email text not null unique,
  avatar_color text not null default '#E11D48',
  avatar_initials text not null default 'JP',
  points_balance bigint not null default 15000 check (points_balance >= 0),
  league_points bigint not null default 1200 check (league_points >= 0),
  quick_points bigint not null default 0,
  tournament_points bigint not null default 0,
  tier_name text not null default 'Oro',
  hands_played integer not null default 0,
  hands_won integer not null default 0,
  quick_hands_won integer not null default 0,
  vpip_hands integer not null default 0,
  pfr_hands integer not null default 0,
  current_win_streak integer not null default 0,
  best_win_streak integer not null default 0,
  biggest_pot_won bigint not null default 0,
  best_hand_name text not null default 'Sin registro',
  tournaments_won integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Sistema de Ligas Competitivas
create table if not exists public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  league_type text not null,
  season text not null,
  tier text not null,
  multiplier numeric(4,2) not null default 1.00,
  total_prize_points bigint not null default 50000,
  min_entry_points bigint not null default 0,
  ends_at timestamptz not null default (now() + interval '14 days'),
  created_at timestamptz not null default now()
);

-- 3. Torneos Oficiales y Sit & Go
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  format text not null,
  variant text not null default 'texas_holdem',
  entry_points bigint not null default 1000,
  prize_pool_points bigint not null default 25000,
  bounty_points bigint not null default 0,
  starting_stack bigint not null default 10000,
  small_blind integer not null default 50,
  big_blind integer not null default 100,
  max_players integer not null default 6,
  league_id uuid references public.leagues(id) on delete set null,
  status text not null default 'Abierto',
  created_at timestamptz not null default now()
);

-- 4. Mesas Libres y Salas 3D
create table if not exists public.poker_tables (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mode text not null default 'mesa_libre',
  variant text not null default 'texas_holdem',
  pot_structure text not null default 'Sin Límite',
  small_blind integer not null default 25,
  big_blind integer not null default 50,
  starting_stack bigint not null default 5000,
  max_players integer not null default 6,
  league_id uuid references public.leagues(id) on delete set null,
  created_by text not null,
  status text not null default 'Activa',
  created_at timestamptz not null default now()
);

-- 5. Historial de Manos y Resumen de Botes
create table if not exists public.hand_summaries (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  hand_number integer not null,
  table_name text not null,
  variant text not null,
  mode text not null,
  hand_name text not null,
  pot_points bigint not null,
  delta_points bigint not null,
  result text not null check (result in ('ganador', 'perdedor', 'empate')),
  pot_breakdown text,
  created_at timestamptz not null default now()
);

-- Índices para consultas de clasificación en tiempo real
create index if not exists idx_profiles_league_points on public.profiles (league_points desc);
create index if not exists idx_profiles_tournament_points on public.profiles (tournament_points desc);
create index if not exists idx_profiles_quick_points on public.profiles (quick_points desc);
create index if not exists idx_hand_summaries_user on public.hand_summaries (user_id, created_at desc);

-- Habilitar Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.leagues enable row level security;
alter table public.tournaments enable row level security;
alter table public.poker_tables enable row level security;
alter table public.hand_summaries enable row level security;

-- Políticas de lectura pública para tablas de clasificación y salas
create policy "Public leaderboard read" on public.profiles for select using (true);
create policy "Users manage own profile" on public.profiles for all using (auth.uid() = auth_uid);

create policy "Public leagues read" on public.leagues for select using (true);
create policy "Public tournaments read" on public.tournaments for select using (true);
create policy "Public tables read" on public.poker_tables for select using (true);

create policy "Users read own hand summaries" on public.hand_summaries for select
  using (exists (select 1 from public.profiles p where p.id = hand_summaries.user_id and p.auth_uid = auth.uid()));
create policy "Users insert own hand summaries" on public.hand_summaries for insert
  with check (exists (select 1 from public.profiles p where p.id = hand_summaries.user_id and p.auth_uid = auth.uid()));

-- Habilitar Realtime en la clasificación de perfiles
alter publication supabase_realtime add table public.profiles;
