-- ============================================================================
-- BUNKER POKER HUB - ESQUEMA COMPLETO POSTGRESQL / SUPABASE (100% FUNCIONAL)
-- ============================================================================
-- Ejecuta este script completo en: Supabase Dashboard -> SQL Editor -> New Query
-- Soporta: Perfiles, Preferencias, Clubes Privados, Ligas, Mesas, Torneos,
-- Multi-Relojes por evento, Historial de Manos, Diario, Recompensas Mensuales,
-- Estado Sincronizado de Mesas, Row Level Security (RLS) y Supabase Realtime.
-- ============================================================================

-- 1. Función utilitaria para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 2. Tabla de Perfiles, Roles RBAC, Puntos Amistosos y Estadísticas de Jugadores
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'usuario_comun' CHECK (role IN ('admin', 'club_privado', 'usuario_comun')),
  avatar_color TEXT NOT NULL DEFAULT '#E11D48',
  avatar_initials TEXT NOT NULL DEFAULT 'JP',
  points_balance BIGINT NOT NULL DEFAULT 15000,
  friendly_points BIGINT NOT NULL DEFAULT 20000,
  club_fee_exempt BOOLEAN NOT NULL DEFAULT FALSE,
  club_subscription_status TEXT NOT NULL DEFAULT 'none' CHECK (club_subscription_status IN ('none', 'pending', 'active', 'exempt')),
  club_subscription_method TEXT,
  club_subscription_paid_until TIMESTAMPTZ,
  league_points BIGINT NOT NULL DEFAULT 1200,
  quick_points BIGINT NOT NULL DEFAULT 600,
  tournament_points BIGINT NOT NULL DEFAULT 600,
  tier_name TEXT NOT NULL DEFAULT 'Plata',
  xp BIGINT NOT NULL DEFAULT 100,
  hands_played INTEGER NOT NULL DEFAULT 0,
  hands_won INTEGER NOT NULL DEFAULT 0,
  quick_hands_won INTEGER NOT NULL DEFAULT 0,
  vpip_hands INTEGER NOT NULL DEFAULT 0,
  pfr_hands INTEGER NOT NULL DEFAULT 0,
  current_win_streak INTEGER NOT NULL DEFAULT 0,
  best_win_streak INTEGER NOT NULL DEFAULT 0,
  biggest_pot_won BIGINT NOT NULL DEFAULT 0,
  best_hand_name TEXT NOT NULL DEFAULT 'Sin registro',
  tournaments_won INTEGER NOT NULL DEFAULT 0,
  stats_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Columnas adicionales idempotentes si la tabla profiles ya existía
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'usuario_comun';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS friendly_points BIGINT NOT NULL DEFAULT 20000;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS club_fee_exempt BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS club_subscription_status TEXT NOT NULL DEFAULT 'none';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS club_subscription_method TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS club_subscription_paid_until TIMESTAMPTZ;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS quick_hands_won INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS xp BIGINT NOT NULL DEFAULT 100;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS stats_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 3. Preferencias de Mesa, Neón, Sonido, Atajos y Avatares 3D
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id TEXT PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Clubes Privados con Código de Invitación, Contraseña, Miembros y Cuota Mensual
CREATE TABLE IF NOT EXISTS public.private_clubs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  invite_code TEXT UNIQUE NOT NULL,
  owner_id TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  accent_color TEXT NOT NULL DEFAULT '#E11D48',
  is_private BOOLEAN NOT NULL DEFAULT TRUE,
  requires_password BOOLEAN NOT NULL DEFAULT FALSE,
  access_password_hash TEXT,
  monthly_fee_exempt BOOLEAN NOT NULL DEFAULT FALSE,
  monthly_fee_points BIGINT NOT NULL DEFAULT 5000,
  monthly_fee_usd NUMERIC(10,2) NOT NULL DEFAULT 19.99,
  default_variant TEXT NOT NULL DEFAULT 'texas_holdem',
  default_small_blind INTEGER NOT NULL DEFAULT 50,
  default_big_blind INTEGER NOT NULL DEFAULT 100,
  default_starting_stack BIGINT NOT NULL DEFAULT 10000,
  default_ante_mode TEXT NOT NULL DEFAULT 'per_player',
  allow_member_blind_control BOOLEAN NOT NULL DEFAULT TRUE,
  members JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.private_clubs ADD COLUMN IF NOT EXISTS requires_password BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.private_clubs ADD COLUMN IF NOT EXISTS access_password_hash TEXT;
ALTER TABLE public.private_clubs ADD COLUMN IF NOT EXISTS monthly_fee_exempt BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.private_clubs ADD COLUMN IF NOT EXISTS monthly_fee_points BIGINT NOT NULL DEFAULT 5000;
ALTER TABLE public.private_clubs ADD COLUMN IF NOT EXISTS monthly_fee_usd NUMERIC(10,2) NOT NULL DEFAULT 19.99;
ALTER TABLE public.private_clubs ADD COLUMN IF NOT EXISTS default_small_blind INTEGER NOT NULL DEFAULT 50;
ALTER TABLE public.private_clubs ADD COLUMN IF NOT EXISTS default_big_blind INTEGER NOT NULL DEFAULT 100;
ALTER TABLE public.private_clubs ADD COLUMN IF NOT EXISTS default_starting_stack BIGINT NOT NULL DEFAULT 10000;
ALTER TABLE public.private_clubs ADD COLUMN IF NOT EXISTS default_ante_mode TEXT NOT NULL DEFAULT 'per_player';
ALTER TABLE public.private_clubs ADD COLUMN IF NOT EXISTS allow_member_blind_control BOOLEAN NOT NULL DEFAULT TRUE;

-- 5. Ligas Competitivas (Puntos, Premios, Jornadas, ROI y Botes)
CREATE TABLE IF NOT EXISTS public.leagues (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  league_type TEXT NOT NULL,
  season TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'Oro',
  multiplier NUMERIC(6,2) NOT NULL DEFAULT 1.00,
  total_prize_points BIGINT NOT NULL DEFAULT 50000,
  active_players_count INTEGER NOT NULL DEFAULT 1,
  ends_in_days INTEGER NOT NULL DEFAULT 14,
  leader_name TEXT NOT NULL DEFAULT 'Jugador',
  min_entry_points INTEGER NOT NULL DEFAULT 0,
  joined_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by_user_id TEXT,
  points_by_position JSONB NOT NULL DEFAULT '[50,35,25,18,12,8,5,3]'::jsonb,
  ko_points INTEGER NOT NULL DEFAULT 2,
  payout_mode TEXT NOT NULL DEFAULT 'auto',
  payout_distribution JSONB NOT NULL DEFAULT '[50,30,20]'::jsonb,
  payout_fixed_amounts JSONB NOT NULL DEFAULT '[]'::jsonb,
  side_pot_players JSONB NOT NULL DEFAULT '[]'::jsonb,
  director_players JSONB NOT NULL DEFAULT '[]'::jsonb,
  director_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Mesas y Salas de Póker (Libres, Zoom, Spin & Go, Clubes)
CREATE TABLE IF NOT EXISTS public.poker_tables (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  mode TEXT NOT NULL,
  variant TEXT NOT NULL,
  pot_structure TEXT NOT NULL DEFAULT 'Sin Límite',
  small_blind INTEGER NOT NULL DEFAULT 25,
  big_blind INTEGER NOT NULL DEFAULT 50,
  starting_stack BIGINT NOT NULL DEFAULT 5000,
  entry_points BIGINT NOT NULL DEFAULT 0,
  max_players INTEGER NOT NULL DEFAULT 6,
  league_id TEXT,
  league_name TEXT,
  club_id TEXT,
  prize_pool_points BIGINT,
  bounty_points BIGINT,
  invite_code TEXT UNIQUE,
  spin_multiplier INTEGER,
  bubble_protection BOOLEAN NOT NULL DEFAULT FALSE,
  blind_schedule JSONB NOT NULL DEFAULT '[]'::jsonb,
  payout_distribution JSONB NOT NULL DEFAULT '[]'::jsonb,
  speed_label TEXT NOT NULL DEFAULT 'Turbo',
  status TEXT NOT NULL DEFAULT 'Activa',
  created_by TEXT NOT NULL DEFAULT 'Anfitrión',
  host_user_id TEXT,
  is_friendly BOOLEAN NOT NULL DEFAULT FALSE,
  is_real_players_room BOOLEAN NOT NULL DEFAULT TRUE,
  allow_bot_fill BOOLEAN NOT NULL DEFAULT TRUE,
  ante_mode TEXT NOT NULL DEFAULT 'per_player',
  clock_levels JSONB NOT NULL DEFAULT '[]'::jsonb,
  chips JSONB NOT NULL DEFAULT '[]'::jsonb,
  side_pot_players JSONB NOT NULL DEFAULT '[]'::jsonb,
  joined_users JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.poker_tables ADD COLUMN IF NOT EXISTS is_friendly BOOLEAN NOT NULL DEFAULT FALSE;

-- 7. Torneos Configurables (Ciegas, Premios, Recompras, Fichas y Botes)
CREATE TABLE IF NOT EXISTS public.tournaments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  format TEXT NOT NULL,
  variant TEXT NOT NULL,
  entry_points BIGINT NOT NULL DEFAULT 0,
  prize_pool_points BIGINT NOT NULL DEFAULT 10000,
  bounty_points BIGINT,
  starting_stack BIGINT NOT NULL DEFAULT 10000,
  small_blind INTEGER NOT NULL DEFAULT 25,
  big_blind INTEGER NOT NULL DEFAULT 50,
  max_players INTEGER NOT NULL DEFAULT 6,
  registered_count INTEGER NOT NULL DEFAULT 1,
  league_name TEXT NOT NULL DEFAULT 'Liga Diamante Élite',
  bubble_protected BOOLEAN NOT NULL DEFAULT FALSE,
  blind_schedule JSONB NOT NULL DEFAULT '[]'::jsonb,
  payout_distribution JSONB NOT NULL DEFAULT '[65,35]'::jsonb,
  speed_label TEXT NOT NULL DEFAULT 'Turbo',
  status TEXT NOT NULL DEFAULT 'Abierto',
  is_scheduled BOOLEAN NOT NULL DEFAULT FALSE,
  scheduled_start_at BIGINT,
  invite_code TEXT UNIQUE,
  host_user_id TEXT,
  allow_bot_fill BOOLEAN NOT NULL DEFAULT TRUE,
  ante_mode TEXT NOT NULL DEFAULT 'per_player',
  clock_levels JSONB NOT NULL DEFAULT '[]'::jsonb,
  fee BIGINT NOT NULL DEFAULT 0,
  rebuy_limit_level INTEGER NOT NULL DEFAULT 4,
  rebuy_cost BIGINT NOT NULL DEFAULT 1000,
  rebuy_stack BIGINT NOT NULL DEFAULT 10000,
  addon_cost BIGINT NOT NULL DEFAULT 1000,
  addon_stack BIGINT NOT NULL DEFAULT 15000,
  payout_mode TEXT NOT NULL DEFAULT 'auto',
  payout_fixed_amounts JSONB NOT NULL DEFAULT '[]'::jsonb,
  chips JSONB NOT NULL DEFAULT '[]'::jsonb,
  side_pot_players JSONB NOT NULL DEFAULT '[]'::jsonb,
  registered_users JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Relojes Multi-Evento (Cada Torneo o Partida con su propio Reloj Activo)
CREATE TABLE IF NOT EXISTS public.event_clocks (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('tournament', 'table')),
  target_id TEXT NOT NULL,
  current_row_index INTEGER NOT NULL DEFAULT 0,
  seconds_left INTEGER NOT NULL DEFAULT 900,
  total_elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  is_running BOOLEAN NOT NULL DEFAULT FALSE,
  entries_count INTEGER NOT NULL DEFAULT 0,
  active_players_count INTEGER NOT NULL DEFAULT 0,
  rebuys_count INTEGER NOT NULL DEFAULT 0,
  addons_count INTEGER NOT NULL DEFAULT 0,
  knockouts_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Historial de Manos Resueltas
CREATE TABLE IF NOT EXISTS public.hand_summaries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  hand_number INTEGER NOT NULL,
  table_name TEXT NOT NULL,
  variant TEXT NOT NULL,
  mode TEXT NOT NULL,
  hand_name TEXT NOT NULL,
  pot_points BIGINT NOT NULL DEFAULT 0,
  delta_points BIGINT NOT NULL DEFAULT 0,
  result TEXT NOT NULL,
  pot_breakdown TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Diario de Sesiones del Jugador
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  variant TEXT NOT NULL,
  mode TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  points_delta BIGINT NOT NULL DEFAULT 0,
  mood TEXT NOT NULL DEFAULT 'Enfocado',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Recompensas Mensuales de Temporada
CREATE TABLE IF NOT EXISTS public.season_rewards (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  season_month TEXT NOT NULL,
  season_label TEXT NOT NULL,
  tier_achieved TEXT NOT NULL,
  league_points_final BIGINT NOT NULL DEFAULT 0,
  rank_position INTEGER NOT NULL DEFAULT 1,
  reward_points BIGINT NOT NULL DEFAULT 0,
  reward_xp BIGINT NOT NULL DEFAULT 0,
  claimed_at TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Estado Vivo de Mesas Multijugador
CREATE TABLE IF NOT EXISTS public.poker_room_states (
  table_id TEXT PRIMARY KEY,
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Sistema de Amigos entre Usuarios
CREATE TABLE IF NOT EXISTS public.friendships (
  id TEXT PRIMARY KEY,
  requester_id TEXT NOT NULL,
  requester_name TEXT NOT NULL,
  requester_initials TEXT NOT NULL DEFAULT 'JP',
  requester_color TEXT NOT NULL DEFAULT '#E11D48',
  recipient_id TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_initials TEXT NOT NULL DEFAULT 'JP',
  recipient_color TEXT NOT NULL DEFAULT '#2563EB',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Mensajes Privados (DM) entre Amigos + Invitaciones Embebidas
CREATE TABLE IF NOT EXISTS public.direct_messages (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_initials TEXT NOT NULL DEFAULT 'JP',
  sender_color TEXT NOT NULL DEFAULT '#E11D48',
  recipient_id TEXT NOT NULL,
  text TEXT NOT NULL,
  invite_id TEXT,
  invite_target_type TEXT,
  invite_target_id TEXT,
  invite_target_name TEXT,
  invite_code TEXT,
  read_by_recipient BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Invitaciones Directas a Partidas Amistosas, Torneos y Clubes
CREATE TABLE IF NOT EXISTS public.game_invites (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_initials TEXT NOT NULL DEFAULT 'JP',
  sender_color TEXT NOT NULL DEFAULT '#E11D48',
  recipient_id TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('table', 'tournament', 'club')),
  target_id TEXT NOT NULL,
  target_name TEXT NOT NULL,
  invite_code TEXT NOT NULL,
  variant TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Transmisiones en Vivo (Streaming Público y Privado con Contraseña)
CREATE TABLE IF NOT EXISTS public.live_streams (
  id TEXT PRIMARY KEY,
  host_user_id TEXT NOT NULL,
  host_username TEXT NOT NULL,
  host_initials TEXT NOT NULL DEFAULT 'JP',
  host_color TEXT NOT NULL DEFAULT '#E11D48',
  target_type TEXT NOT NULL CHECK (target_type IN ('table', 'tournament')),
  target_id TEXT NOT NULL,
  table_id TEXT NOT NULL,
  title TEXT NOT NULL,
  table_name TEXT NOT NULL,
  variant TEXT NOT NULL DEFAULT 'texas_holdem',
  hide_host_hole_cards BOOLEAN NOT NULL DEFAULT TRUE,
  requires_password BOOLEAN NOT NULL DEFAULT FALSE,
  stream_password TEXT,
  viewer_count INTEGER NOT NULL DEFAULT 1,
  is_live BOOLEAN NOT NULL DEFAULT TRUE,
  chat_messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  reactions JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.live_streams ADD COLUMN IF NOT EXISTS requires_password BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.live_streams ADD COLUMN IF NOT EXISTS stream_password TEXT;
ALTER TABLE public.live_streams ADD COLUMN IF NOT EXISTS reactions JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 17. Historial de Cuotas Mensuales para Cuentas de Club Privado
CREATE TABLE IF NOT EXISTS public.club_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('points', 'real_money', 'exempt')),
  amount_points BIGINT NOT NULL DEFAULT 0,
  amount_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
  reference_code TEXT,
  paid_until TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ÍNDICES DE RENDIMIENTO
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles (email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles (role);
CREATE INDEX IF NOT EXISTS idx_profiles_league_points ON public.profiles (league_points DESC);
CREATE INDEX IF NOT EXISTS idx_private_clubs_invite ON public.private_clubs (invite_code);
CREATE INDEX IF NOT EXISTS idx_poker_tables_club_id ON public.poker_tables (club_id);
CREATE INDEX IF NOT EXISTS idx_poker_tables_invite ON public.poker_tables (invite_code);
CREATE INDEX IF NOT EXISTS idx_tournaments_invite ON public.tournaments (invite_code);
CREATE INDEX IF NOT EXISTS idx_event_clocks_target ON public.event_clocks (target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_hand_summaries_user ON public.hand_summaries (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_journal_entries_user ON public.journal_entries (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_season_rewards_user ON public.season_rewards (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_friendships_users ON public.friendships (requester_id, recipient_id, status);
CREATE INDEX IF NOT EXISTS idx_direct_messages_pair ON public.direct_messages (sender_id, recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_direct_messages_recipient ON public.direct_messages (recipient_id, read_by_recipient);
CREATE INDEX IF NOT EXISTS idx_game_invites_recipient ON public.game_invites (recipient_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_live_streams_active ON public.live_streams (is_live, requires_password, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_club_subscriptions_user ON public.club_subscriptions (user_id, created_at DESC);

-- ============================================================================
-- TRIGGERS UPDATED_AT
-- ============================================================================
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_preferences_updated_at ON public.user_preferences;
CREATE TRIGGER trg_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_private_clubs_updated_at ON public.private_clubs;
CREATE TRIGGER trg_private_clubs_updated_at
  BEFORE UPDATE ON public.private_clubs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_leagues_updated_at ON public.leagues;
CREATE TRIGGER trg_leagues_updated_at
  BEFORE UPDATE ON public.leagues
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_poker_tables_updated_at ON public.poker_tables;
CREATE TRIGGER trg_poker_tables_updated_at
  BEFORE UPDATE ON public.poker_tables
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tournaments_updated_at ON public.tournaments;
CREATE TRIGGER trg_tournaments_updated_at
  BEFORE UPDATE ON public.tournaments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_event_clocks_updated_at ON public.event_clocks;
CREATE TRIGGER trg_event_clocks_updated_at
  BEFORE UPDATE ON public.event_clocks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_journal_entries_updated_at ON public.journal_entries;
CREATE TRIGGER trg_journal_entries_updated_at
  BEFORE UPDATE ON public.journal_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_poker_room_states_updated_at ON public.poker_room_states;
CREATE TRIGGER trg_poker_room_states_updated_at
  BEFORE UPDATE ON public.poker_room_states
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_friendships_updated_at ON public.friendships;
CREATE TRIGGER trg_friendships_updated_at
  BEFORE UPDATE ON public.friendships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_game_invites_updated_at ON public.game_invites;
CREATE TRIGGER trg_game_invites_updated_at
  BEFORE UPDATE ON public.game_invites
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_live_streams_updated_at ON public.live_streams;
CREATE TRIGGER trg_live_streams_updated_at
  BEFORE UPDATE ON public.live_streams
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- SEGURIDAD ROW LEVEL SECURITY (RLS) Y PERMISOS COMPLETOS CRUD
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poker_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_clocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hand_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.season_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poker_room_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_streams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_subscriptions ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'profiles',
    'user_preferences',
    'private_clubs',
    'leagues',
    'poker_tables',
    'tournaments',
    'event_clocks',
    'hand_summaries',
    'journal_entries',
    'season_rewards',
    'poker_room_states',
    'friendships',
    'direct_messages',
    'game_invites',
    'live_streams',
    'club_subscriptions'
  ];
BEGIN
  FOREACH t IN ARRAY tbls LOOP
    EXECUTE format('DROP POLICY IF EXISTS "bunker_full_crud_%s" ON public.%I', t, t);
    EXECUTE format(
      'CREATE POLICY "bunker_full_crud_%s" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true)',
      t,
      t
    );
  END LOOP;
END;
$$;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- ============================================================================
-- SUPABASE REALTIME (ACTUALIZACIONES EN VIVO ENTRE DISPOSITIVOS)
-- ============================================================================
DO $$
DECLARE
  t TEXT;
  rt_tbls TEXT[] := ARRAY[
    'profiles',
    'private_clubs',
    'leagues',
    'poker_tables',
    'tournaments',
    'event_clocks',
    'hand_summaries',
    'journal_entries',
    'poker_room_states',
    'friendships',
    'direct_messages',
    'game_invites',
    'live_streams',
    'club_subscriptions'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH t IN ARRAY rt_tbls LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = t
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
      END IF;
    END LOOP;
  END IF;
END;
$$;

-- ============================================================================
-- SEMILLAS INICIALES OFICIALES (ADMINS, BUNKER CLUB EXENTO Y MESAS BASE)
-- ============================================================================
-- Hashes SHA-256 con salt 'bunker-poker-salt:' sincronizados con src/utils/authCrypto.ts
INSERT INTO public.profiles (
  id, username, email, password_hash, role,
  avatar_color, avatar_initials, points_balance, friendly_points,
  club_fee_exempt, club_subscription_status, club_subscription_method,
  league_points, quick_points, tournament_points, tier_name, xp
)
VALUES
  (
    'user-admin-amijares',
    'amijares',
    'amijares@sasorilabs.io',
    'c4932f500de284b0dc1dcda32d52f77ac65a447225fc18f2e0dffbc89aedd918',
    'admin',
    '#E11D48',
    'AM',
    100000,
    20000,
    TRUE,
    'exempt',
    'exempt',
    7200,
    3600,
    3600,
    'Sasori Legend',
    5200
  ),
  (
    'user-admin-bunkerhub',
    'BunkerHub',
    'bunkerhub@sasorilabs.io',
    '0c85c94ccc76b5e81b8620ad871543cd7b1fbc7a92bceb837e44866c9accaaa2',
    'admin',
    '#06B6D4',
    'BH',
    100000,
    20000,
    TRUE,
    'exempt',
    'exempt',
    7100,
    3550,
    3550,
    'Sasori Legend',
    5000
  ),
  (
    'user-bunker-club',
    'Bunker Club',
    'bunkerclub@bunkerpoker.io',
    '0c85c94ccc76b5e81b8620ad871543cd7b1fbc7a92bceb837e44866c9accaaa2',
    'club_privado',
    '#E2BD6C',
    'BC',
    50000,
    20000,
    TRUE,
    'exempt',
    'exempt',
    5200,
    2600,
    2600,
    'Diamante',
    3100
  ),
  (
    'user-demo-pro',
    'Alex Mercer',
    'alex@sasorilabs.io',
    'a2fb18052d9ab8d45c3275995a9005567d594ab1eeda20e72afe6b45f3ffa5c3',
    'usuario_comun',
    '#E11D48',
    'AM',
    24500,
    20000,
    FALSE,
    'none',
    NULL,
    3420,
    2040,
    1380,
    'Oro',
    1450
  )
ON CONFLICT (id) DO UPDATE SET
  username = EXCLUDED.username,
  password_hash = EXCLUDED.password_hash,
  role = EXCLUDED.role,
  club_fee_exempt = EXCLUDED.club_fee_exempt,
  club_subscription_status = EXCLUDED.club_subscription_status,
  club_subscription_method = EXCLUDED.club_subscription_method;

INSERT INTO public.private_clubs (
  id, name, description, invite_code, owner_id, owner_name, accent_color,
  is_private, requires_password, access_password_hash,
  monthly_fee_exempt, monthly_fee_points, monthly_fee_usd,
  default_variant, default_small_blind, default_big_blind, default_starting_stack,
  default_ante_mode, allow_member_blind_control, members
)
VALUES (
  'club-bunker-oficial',
  'Bunker Club',
  'Club privado oficial de Bunker Poker Hub. Cuenta fundadora exenta de cuota mensual; acceso protegido por contraseña.',
  'BUNKER-CLUB',
  'user-bunker-club',
  'Bunker Club',
  '#E11D48',
  TRUE,
  TRUE,
  '0c85c94ccc76b5e81b8620ad871543cd7b1fbc7a92bceb837e44866c9accaaa2',
  TRUE,
  0,
  0,
  'texas_holdem',
  50,
  100,
  10000,
  'per_player',
  TRUE,
  '[
    {"userId":"user-bunker-club","username":"Bunker Club","initials":"BC","avatarColor":"#E11D48","role":"owner","joinedAt":"2026-12-01"},
    {"userId":"user-admin-amijares","username":"amijares","initials":"AM","avatarColor":"#E2BD6C","role":"admin","joinedAt":"2026-12-01"},
    {"userId":"user-admin-bunkerhub","username":"BunkerHub","initials":"BH","avatarColor":"#06B6D4","role":"admin","joinedAt":"2026-12-01"}
  ]'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  requires_password = EXCLUDED.requires_password,
  access_password_hash = EXCLUDED.access_password_hash,
  monthly_fee_exempt = EXCLUDED.monthly_fee_exempt,
  monthly_fee_points = EXCLUDED.monthly_fee_points,
  monthly_fee_usd = EXCLUDED.monthly_fee_usd;

INSERT INTO public.poker_tables (
  id, name, mode, variant, pot_structure, small_blind, big_blind,
  starting_stack, entry_points, max_players, league_name, club_id,
  invite_code, status, created_by, host_user_id, is_friendly,
  is_real_players_room, allow_bot_fill
)
VALUES
  (
    'table-amistosa-amigos',
    'Mesa Amistosa entre Amigos',
    'mesa_libre',
    'texas_holdem',
    'Sin Límite',
    50,
    100,
    20000,
    0,
    6,
    'Circuito Amistoso',
    NULL,
    'AMIGOS-20K',
    'Activa',
    'Bunker Club',
    'user-bunker-club',
    TRUE,
    TRUE,
    TRUE
  ),
  (
    'table-bunker-club-main',
    'Bunker Club · Mesa Principal',
    'club_privado',
    'texas_holdem',
    'Sin Límite',
    50,
    100,
    10000,
    0,
    6,
    'Bunker Club',
    'club-bunker-oficial',
    'BUNKER-CLUB-01',
    'Activa',
    'Bunker Club',
    'user-bunker-club',
    FALSE,
    TRUE,
    TRUE
  )
ON CONFLICT (id) DO NOTHING;
