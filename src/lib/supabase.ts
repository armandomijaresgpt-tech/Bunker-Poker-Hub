import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { PokerGameState } from '../context/PokerAppContext';
import {
  ClubPaymentMethod,
  ClubSubscriptionPayment,
  ClubSubscriptionStatus,
  DirectMessage,
  EventClockInstance,
  FriendConnection,
  FriendStatus,
  GameInvite,
  GameInviteTargetType,
  HandRecord,
  JournalEntry,
  LeaderboardEntry,
  LeagueItem,
  LeagueTier,
  LiveStreamSession,
  PlayerSearchItem,
  PokerTableConfig,
  PrivateClub,
  SeasonRewardRecord,
  StreamChatMessage,
  TablePreferences,
  TournamentFormat,
  TournamentItem,
  UserProfile,
  UserRole,
} from '../types/poker';
import { DEFAULT_FRIENDLY_POINTS, hashPasswordSha256 } from '../utils/authCrypto';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('YOUR_SUPABASE')
);

let cachedClient: SupabaseClient | null = null;

/**
 * Initializes and returns the singleton Supabase client for persistence & Realtime sync.
 * Returns null gracefully when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are not yet set.
 */
export function initSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }
  return cachedClient;
}

export const supabase: SupabaseClient | null = initSupabaseClient();

// ============================================================================
// REALTIME SUBSCRIPTIONS
// ============================================================================
export function subscribeToPokerRealtime(
  client: SupabaseClient,
  handlers: {
    onProfilesChange?: () => void;
    onHandsChange?: () => void;
    onTablesChange?: () => void;
    onTournamentsChange?: () => void;
    onLeaguesChange?: () => void;
    onClubsChange?: () => void;
    onClocksChange?: () => void;
    onRoomStatesChange?: () => void;
    onFriendshipsChange?: () => void;
    onDirectMessagesChange?: () => void;
    onGameInvitesChange?: () => void;
    onLiveStreamsChange?: () => void;
  }
): () => void {
  const channels: RealtimeChannel[] = [];

  const registerTable = (table: string, cb?: () => void) => {
    if (!cb) return;
    const ch = client
      .channel(`bunker-rt-${table}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, () => cb())
      .subscribe();
    channels.push(ch);
  };

  registerTable('profiles', handlers.onProfilesChange);
  registerTable('hand_summaries', handlers.onHandsChange);
  registerTable('poker_tables', handlers.onTablesChange);
  registerTable('tournaments', handlers.onTournamentsChange);
  registerTable('leagues', handlers.onLeaguesChange);
  registerTable('private_clubs', handlers.onClubsChange);
  registerTable('event_clocks', handlers.onClocksChange);
  registerTable('poker_room_states', handlers.onRoomStatesChange);
  registerTable('friendships', handlers.onFriendshipsChange);
  registerTable('direct_messages', handlers.onDirectMessagesChange);
  registerTable('game_invites', handlers.onGameInvitesChange);
  registerTable('live_streams', handlers.onLiveStreamsChange);

  return () => {
    for (const ch of channels) {
      void client.removeChannel(ch);
    }
  };
}

// ============================================================================
// PROFILES, AUTH & LEADERBOARD
// ============================================================================
function normalizeRole(rawRole: unknown): UserRole {
  if (rawRole === 'admin' || rawRole === 'club_privado' || rawRole === 'usuario_comun') {
    return rawRole;
  }
  return 'usuario_comun';
}

function mapProfileRowToUser(row: Record<string, unknown>, fallbackPassword = ''): UserProfile {
  const rawStats = (row.stats_json as Partial<UserProfile['stats']> | null) ?? {};
  const role = normalizeRole(row.role);
  const subStatus = (row.club_subscription_status ?? (role === 'club_privado' ? 'pending' : 'none')) as ClubSubscriptionStatus;
  return {
    id: String(row.id),
    username: String(row.username ?? 'Jugador'),
    email: String(row.email ?? ''),
    password: fallbackPassword,
    passwordHash: row.password_hash ? String(row.password_hash) : undefined,
    role,
    friendlyPoints: Number(row.friendly_points ?? DEFAULT_FRIENDLY_POINTS),
    clubFeeExempt: Boolean(row.club_fee_exempt),
    clubSubscriptionStatus: row.club_fee_exempt ? 'exempt' : subStatus,
    clubSubscriptionMethod: row.club_subscription_method
      ? (String(row.club_subscription_method) as ClubPaymentMethod)
      : undefined,
    clubSubscriptionPaidUntil: row.club_subscription_paid_until
      ? String(row.club_subscription_paid_until)
      : undefined,
    avatarColor: String(row.avatar_color ?? '#E11D48'),
    avatarInitials: String(row.avatar_initials ?? 'JP'),
    pointsBalance: Number(row.points_balance ?? 15000),
    leaguePoints: Number(row.league_points ?? 1200),
    quickPoints: Number(row.quick_points ?? 600),
    tournamentPoints: Number(row.tournament_points ?? 600),
    tierName: (row.tier_name ?? 'Plata') as LeagueTier,
    xp: Number(row.xp ?? 100),
    createdAt: String(row.created_at ?? new Date().toISOString()).slice(0, 10),
    stats: {
      handsPlayed: Number(rawStats.handsPlayed ?? row.hands_played ?? 0),
      handsWon: Number(rawStats.handsWon ?? row.hands_won ?? 0),
      showdownsReached: Number(rawStats.showdownsReached ?? 0),
      showdownsWon: Number(rawStats.showdownsWon ?? 0),
      vpipHands: Number(rawStats.vpipHands ?? row.vpip_hands ?? 0),
      pfrHands: Number(rawStats.pfrHands ?? row.pfr_hands ?? 0),
      aggressiveActions: Number(rawStats.aggressiveActions ?? 0),
      passiveActions: Number(rawStats.passiveActions ?? 0),
      biggestPotWon: Number(rawStats.biggestPotWon ?? row.biggest_pot_won ?? 0),
      bestHandName: String(rawStats.bestHandName ?? row.best_hand_name ?? 'Sin registro'),
      bestHandScore: Number(rawStats.bestHandScore ?? 0),
      tournamentsPlayed: Number(rawStats.tournamentsPlayed ?? 0),
      tournamentsWon: Number(rawStats.tournamentsWon ?? row.tournaments_won ?? 0),
      currentWinStreak: Number(rawStats.currentWinStreak ?? row.current_win_streak ?? 0),
      bestWinStreak: Number(rawStats.bestWinStreak ?? row.best_win_streak ?? 0),
      quickHandsPlayed: Number(rawStats.quickHandsPlayed ?? 0),
      quickHandsWon: Number(rawStats.quickHandsWon ?? row.quick_hands_won ?? 0),
      tournamentHandsPlayed: Number(rawStats.tournamentHandsPlayed ?? 0),
      tournamentHandsWon: Number(rawStats.tournamentHandsWon ?? 0),
      weeklyPoints: Number(rawStats.weeklyPoints ?? Math.round(Number(row.league_points ?? 1200) * 0.34)),
      tournamentPointsByFormat:
        rawStats.tournamentPointsByFormat && typeof rawStats.tournamentPointsByFormat === 'object'
          ? (rawStats.tournamentPointsByFormat as Partial<Record<TournamentFormat, number>>)
          : {},
      pointsHistory: Array.isArray(rawStats.pointsHistory)
        ? rawStats.pointsHistory
        : [{ hand: 0, balance: Number(row.points_balance ?? 15000), mode: 'mesa_libre' }],
      recentHands: Array.isArray(rawStats.recentHands) ? rawStats.recentHands : [],
      sessionHistory: Array.isArray(rawStats.sessionHistory) ? rawStats.sessionHistory : [],
    },
  };
}

export async function syncProfileToSupabase(
  profile: UserProfile,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    const passwordHash =
      profile.passwordHash || (profile.password ? await hashPasswordSha256(profile.password) : undefined);
    const payload: Record<string, unknown> = {
      id: profile.id,
      username: profile.username,
      email: profile.email.trim().toLowerCase(),
      role: profile.role ?? 'usuario_comun',
      friendly_points: profile.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS,
      club_fee_exempt: Boolean(profile.clubFeeExempt),
      club_subscription_status: profile.clubSubscriptionStatus ?? (profile.role === 'club_privado' ? 'pending' : 'none'),
      club_subscription_method: profile.clubSubscriptionMethod ?? null,
      club_subscription_paid_until: profile.clubSubscriptionPaidUntil ?? null,
      avatar_color: profile.avatarColor,
      avatar_initials: profile.avatarInitials,
      points_balance: profile.pointsBalance,
      league_points: profile.leaguePoints,
      quick_points: profile.quickPoints,
      tournament_points: profile.tournamentPoints,
      tier_name: profile.tierName,
      xp: profile.xp ?? 100,
      hands_played: profile.stats.handsPlayed,
      hands_won: profile.stats.handsWon,
      quick_hands_won: profile.stats.quickHandsWon,
      vpip_hands: profile.stats.vpipHands,
      pfr_hands: profile.stats.pfrHands,
      current_win_streak: profile.stats.currentWinStreak,
      best_win_streak: profile.stats.bestWinStreak,
      biggest_pot_won: profile.stats.biggestPotWon,
      best_hand_name: profile.stats.bestHandName,
      tournaments_won: profile.stats.tournamentsWon,
      stats_json: {
        ...profile.stats,
        recentHands: profile.stats.recentHands.slice(0, 25),
      },
      updated_at: new Date().toISOString(),
    };
    if (passwordHash) {
      payload.password_hash = passwordHash;
    }
    await client.from('profiles').upsert(payload, { onConflict: 'id' });
  } catch (err) {
    console.warn('Supabase profile sync skipped:', err);
  }
}

export async function loginUserInSupabase(
  identifier: string,
  password: string,
  clientOverride?: SupabaseClient | null
): Promise<UserProfile | null> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return null;
  try {
    const clean = identifier.trim();
    const cleanLower = clean.toLowerCase();
    if (!clean) return null;

    let data: Record<string, unknown> | null = null;
    if (clean.includes('@')) {
      const res = await client.from('profiles').select('*').eq('email', cleanLower).maybeSingle();
      if (!res.error && res.data) data = res.data as Record<string, unknown>;
    }
    if (!data) {
      const res = await client.from('profiles').select('*').ilike('username', clean).maybeSingle();
      if (!res.error && res.data) data = res.data as Record<string, unknown>;
    }

    if (!data) return null;

    const storedHash = data.password_hash ? String(data.password_hash) : null;
    if (!storedHash) return null;
    const candidateHash = await hashPasswordSha256(password);
    if (storedHash !== candidateHash) {
      return null;
    }
    return mapProfileRowToUser(data, '');
  } catch {
    return null;
  }
}

export async function insertClubSubscriptionToSupabase(
  payment: ClubSubscriptionPayment,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('club_subscriptions').upsert(
      {
        id: payment.id,
        user_id: payment.userId,
        payment_method: payment.paymentMethod,
        amount_points: payment.amountPoints ?? 0,
        amount_usd: payment.amountUsd ?? 0,
        reference_code: payment.referenceCode ?? null,
        paid_until: payment.paidUntil,
        created_at: payment.createdAt,
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase club subscription insert skipped:', err);
  }
}

export async function recordHandToSupabase(
  userId: string,
  hand: HandRecord,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('hand_summaries').upsert(
      {
        id: hand.id,
        user_id: userId,
        hand_number: hand.handNumber,
        table_name: hand.tableName,
        variant: hand.variant,
        mode: hand.mode,
        hand_name: hand.handName,
        pot_points: hand.potPoints,
        delta_points: hand.deltaPoints,
        result: hand.result,
        pot_breakdown: hand.potBreakdownLabel ?? null,
        created_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase hand summary insert skipped:', err);
  }
}

export async function fetchLeaderboardFromSupabase(
  clientOverride?: SupabaseClient | null
): Promise<LeaderboardEntry[] | null> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .order('league_points', { ascending: false })
      .limit(50);

    if (error || !data) return null;

    return data.map((row) => {
      const hp = Number(row.hands_played ?? 0);
      const hw = Number(row.hands_won ?? 0);
      const rawStats = (row.stats_json as Partial<UserProfile['stats']> | null) ?? {};
      const tPts = Number(row.tournament_points ?? 0);
      const lPts = Number(row.league_points ?? 1200);
      return {
        id: String(row.id),
        username: String(row.username),
        avatarColor: String(row.avatar_color ?? '#E11D48'),
        avatarInitials: String(row.avatar_initials ?? 'JP'),
        leaguePoints: lPts,
        quickPoints: Number(row.quick_points ?? 0),
        tournamentPoints: tPts,
        weeklyPoints: Number(rawStats.weeklyPoints ?? Math.round(lPts * 0.34)),
        tournamentPointsByFormat:
          rawStats.tournamentPointsByFormat && typeof rawStats.tournamentPointsByFormat === 'object'
            ? (rawStats.tournamentPointsByFormat as Partial<Record<TournamentFormat, number>>)
            : {
                'Sit & Go Estructurado': Math.round(tPts * 0.3),
                'Sit & Go Turbo': Math.round(tPts * 0.22),
                'Multi-Mesa (MTT) Profundo': Math.round(tPts * 0.25),
                'Knockout Progresivo (Bounty)': Math.round(tPts * 0.13),
                'Spin & Go 3-Max': Math.round(tPts * 0.1),
              },
        pointsBalance: Number(row.points_balance ?? 15000),
        handsPlayed: hp,
        quickHandsWon: Number(row.quick_hands_won ?? 0),
        winRate: hp > 0 ? Number(((hw / hp) * 100).toFixed(1)) : 0,
        vpip: hp > 0 ? Number(((Number(row.vpip_hands ?? 0) / hp) * 100).toFixed(1)) : 0,
        pfr: hp > 0 ? Number(((Number(row.pfr_hands ?? 0) / hp) * 100).toFixed(1)) : 0,
        af: 2.2,
        tournamentsWon: Number(row.tournaments_won ?? 0),
        currentWinStreak: Number(row.current_win_streak ?? 0),
        bestWinStreak: Number(row.best_win_streak ?? 0),
        biggestPotWon: Number(row.biggest_pot_won ?? 0),
        bestHandName: String(row.best_hand_name ?? 'Sin registro'),
        tierName: (row.tier_name ?? 'Oro') as LeaderboardEntry['tierName'],
        trend: 'flat',
        isHuman: false,
        pointsHistory: [],
      };
    });
  } catch {
    return null;
  }
}

export async function fetchDirectoryProfilesFromSupabase(
  clientOverride?: SupabaseClient | null
): Promise<PlayerSearchItem[] | null> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('profiles')
      .select('id, username, email, role, avatar_color, avatar_initials, tier_name, league_points')
      .order('league_points', { ascending: false })
      .limit(80);
    if (error || !data) return null;
    return data.map((row) => ({
      id: String(row.id),
      username: String(row.username ?? 'Jugador'),
      email: row.email ? String(row.email) : undefined,
      role: normalizeRole(row.role),
      avatarColor: String(row.avatar_color ?? '#E11D48'),
      avatarInitials: String(row.avatar_initials ?? 'JP'),
      tierName: (row.tier_name ?? 'Plata') as LeagueTier,
      leaguePoints: Number(row.league_points ?? 1200),
    }));
  } catch {
    return null;
  }
}

// ============================================================================
// TABLES CRUD
// ============================================================================
function mapTableRow(row: Record<string, unknown>): PokerTableConfig {
  return {
    id: String(row.id),
    name: String(row.name),
    mode: row.mode as PokerTableConfig['mode'],
    variant: row.variant as PokerTableConfig['variant'],
    potStructure: row.pot_structure as PokerTableConfig['potStructure'],
    smallBlind: Number(row.small_blind ?? 25),
    bigBlind: Number(row.big_blind ?? 50),
    startingStack: Number(row.starting_stack ?? 5000),
    entryPoints: Number(row.entry_points ?? 0),
    maxPlayers: Number(row.max_players ?? 6),
    leagueId: row.league_id ? String(row.league_id) : undefined,
    leagueName: row.league_name ? String(row.league_name) : undefined,
    clubId: row.club_id ? String(row.club_id) : undefined,
    prizePoolPoints: row.prize_pool_points !== null && row.prize_pool_points !== undefined ? Number(row.prize_pool_points) : undefined,
    bountyPoints: row.bounty_points !== null && row.bounty_points !== undefined ? Number(row.bounty_points) : undefined,
    inviteCode: row.invite_code ? String(row.invite_code) : undefined,
    spinMultiplier: row.spin_multiplier !== null && row.spin_multiplier !== undefined ? Number(row.spin_multiplier) : undefined,
    bubbleProtection: Boolean(row.bubble_protection),
    blindSchedule: Array.isArray(row.blind_schedule) && row.blind_schedule.length > 0 ? row.blind_schedule : undefined,
    payoutDistribution: Array.isArray(row.payout_distribution) && row.payout_distribution.length > 0 ? row.payout_distribution : undefined,
    speedLabel: (row.speed_label ?? 'Turbo') as PokerTableConfig['speedLabel'],
    status: (row.status ?? 'Activa') as PokerTableConfig['status'],
    createdBy: String(row.created_by ?? 'Anfitrión'),
    hostUserId: row.host_user_id ? String(row.host_user_id) : undefined,
    isFriendly: Boolean(row.is_friendly),
    isRealPlayersRoom: row.is_real_players_room !== false,
    allowBotFill: row.allow_bot_fill !== false,
    anteMode: (row.ante_mode ?? 'per_player') as PokerTableConfig['anteMode'],
    clockLevels: Array.isArray(row.clock_levels) && row.clock_levels.length > 0 ? row.clock_levels : undefined,
    chips: Array.isArray(row.chips) && row.chips.length > 0 ? row.chips : undefined,
    sidePotPlayers: Array.isArray(row.side_pot_players) && row.side_pot_players.length > 0 ? row.side_pot_players : undefined,
    joinedUsers: Array.isArray(row.joined_users) ? row.joined_users : [],
  };
}

export async function upsertTableToSupabase(
  table: PokerTableConfig,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('poker_tables').upsert(
      {
        id: table.id,
        name: table.name,
        mode: table.mode,
        variant: table.variant,
        pot_structure: table.potStructure,
        small_blind: table.smallBlind,
        big_blind: table.bigBlind,
        starting_stack: table.startingStack,
        entry_points: table.entryPoints,
        max_players: table.maxPlayers,
        league_id: table.leagueId ?? null,
        league_name: table.leagueName ?? null,
        club_id: table.clubId ?? null,
        prize_pool_points: table.prizePoolPoints ?? null,
        bounty_points: table.bountyPoints ?? null,
        invite_code: table.inviteCode ?? null,
        spin_multiplier: table.spinMultiplier ?? null,
        bubble_protection: Boolean(table.bubbleProtection),
        blind_schedule: table.blindSchedule ?? [],
        payout_distribution: table.payoutDistribution ?? [],
        speed_label: table.speedLabel ?? 'Turbo',
        status: table.status,
        created_by: table.createdBy,
        host_user_id: table.hostUserId ?? null,
        is_friendly: Boolean(table.isFriendly),
        is_real_players_room: table.isRealPlayersRoom !== false,
        allow_bot_fill: table.allowBotFill !== false,
        ante_mode: table.anteMode ?? 'per_player',
        clock_levels: table.clockLevels ?? [],
        chips: table.chips ?? [],
        side_pot_players: table.sidePotPlayers ?? [],
        joined_users: table.joinedUsers ?? [],
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase table upsert skipped:', err);
  }
}

export async function deleteTableFromSupabase(
  tableId: string,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('poker_tables').delete().eq('id', tableId);
    await client.from('poker_room_states').delete().eq('table_id', tableId);
    await client.from('event_clocks').delete().eq('id', `table:${tableId}`);
  } catch (err) {
    console.warn('Supabase table delete skipped:', err);
  }
}

// ============================================================================
// TOURNAMENTS CRUD
// ============================================================================
function mapTournamentRow(row: Record<string, unknown>): TournamentItem {
  return {
    id: String(row.id),
    name: String(row.name),
    format: row.format as TournamentItem['format'],
    variant: row.variant as TournamentItem['variant'],
    entryPoints: Number(row.entry_points ?? 0),
    prizePoolPoints: Number(row.prize_pool_points ?? 10000),
    bountyPoints: row.bounty_points !== null && row.bounty_points !== undefined ? Number(row.bounty_points) : undefined,
    startingStack: Number(row.starting_stack ?? 10000),
    smallBlind: Number(row.small_blind ?? 25),
    bigBlind: Number(row.big_blind ?? 50),
    maxPlayers: Number(row.max_players ?? 6),
    registeredCount: Number(row.registered_count ?? 1),
    leagueName: String(row.league_name ?? 'Liga Diamante Élite'),
    bubbleProtected: Boolean(row.bubble_protected),
    blindSchedule: Array.isArray(row.blind_schedule) && row.blind_schedule.length > 0 ? row.blind_schedule : undefined,
    payoutDistribution: Array.isArray(row.payout_distribution) && row.payout_distribution.length > 0 ? row.payout_distribution : undefined,
    speedLabel: (row.speed_label ?? 'Turbo') as TournamentItem['speedLabel'],
    status: (row.status ?? 'Abierto') as TournamentItem['status'],
    isScheduled: Boolean(row.is_scheduled),
    scheduledStartAt: row.scheduled_start_at !== null && row.scheduled_start_at !== undefined ? Number(row.scheduled_start_at) : undefined,
    inviteCode: row.invite_code ? String(row.invite_code) : undefined,
    hostUserId: row.host_user_id ? String(row.host_user_id) : undefined,
    allowBotFill: row.allow_bot_fill !== false,
    anteMode: (row.ante_mode ?? 'per_player') as TournamentItem['anteMode'],
    clockLevels: Array.isArray(row.clock_levels) && row.clock_levels.length > 0 ? row.clock_levels : undefined,
    fee: Number(row.fee ?? 0),
    rebuyLimitLevel: Number(row.rebuy_limit_level ?? 4),
    rebuyCost: Number(row.rebuy_cost ?? 1000),
    rebuyStack: Number(row.rebuy_stack ?? 10000),
    addonCost: Number(row.addon_cost ?? 1000),
    addonStack: Number(row.addon_stack ?? 15000),
    payoutMode: (row.payout_mode ?? 'auto') as TournamentItem['payoutMode'],
    payoutFixedAmounts: Array.isArray(row.payout_fixed_amounts) && row.payout_fixed_amounts.length > 0 ? row.payout_fixed_amounts : undefined,
    chips: Array.isArray(row.chips) && row.chips.length > 0 ? row.chips : undefined,
    sidePotPlayers: Array.isArray(row.side_pot_players) && row.side_pot_players.length > 0 ? row.side_pot_players : undefined,
    registeredUsers: Array.isArray(row.registered_users) ? row.registered_users : [],
  };
}

export async function upsertTournamentToSupabase(
  tour: TournamentItem,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('tournaments').upsert(
      {
        id: tour.id,
        name: tour.name,
        format: tour.format,
        variant: tour.variant,
        entry_points: tour.entryPoints,
        prize_pool_points: tour.prizePoolPoints,
        bounty_points: tour.bountyPoints ?? null,
        starting_stack: tour.startingStack,
        small_blind: tour.smallBlind,
        big_blind: tour.bigBlind,
        max_players: tour.maxPlayers,
        registered_count: tour.registeredCount,
        league_name: tour.leagueName,
        bubble_protected: Boolean(tour.bubbleProtected),
        blind_schedule: tour.blindSchedule ?? [],
        payout_distribution: tour.payoutDistribution ?? [65, 35],
        speed_label: tour.speedLabel ?? 'Turbo',
        status: tour.status,
        is_scheduled: Boolean(tour.isScheduled),
        scheduled_start_at: tour.scheduledStartAt ?? null,
        invite_code: tour.inviteCode ?? null,
        host_user_id: tour.hostUserId ?? null,
        allow_bot_fill: tour.allowBotFill !== false,
        ante_mode: tour.anteMode ?? 'per_player',
        clock_levels: tour.clockLevels ?? [],
        fee: tour.fee ?? 0,
        rebuy_limit_level: tour.rebuyLimitLevel ?? 4,
        rebuy_cost: tour.rebuyCost ?? 1000,
        rebuy_stack: tour.rebuyStack ?? 10000,
        addon_cost: tour.addonCost ?? 1000,
        addon_stack: tour.addonStack ?? 15000,
        payout_mode: tour.payoutMode ?? 'auto',
        payout_fixed_amounts: tour.payoutFixedAmounts ?? [],
        chips: tour.chips ?? [],
        side_pot_players: tour.sidePotPlayers ?? [],
        registered_users: tour.registeredUsers ?? [],
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase tournament upsert skipped:', err);
  }
}

export async function deleteTournamentFromSupabase(
  tournamentId: string,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('tournaments').delete().eq('id', tournamentId);
    await client.from('event_clocks').delete().eq('id', `tournament:${tournamentId}`);
  } catch (err) {
    console.warn('Supabase tournament delete skipped:', err);
  }
}

// ============================================================================
// LEAGUES CRUD
// ============================================================================
function mapLeagueRow(row: Record<string, unknown>): LeagueItem {
  return {
    id: String(row.id),
    name: String(row.name),
    leagueType: row.league_type as LeagueItem['leagueType'],
    season: String(row.season ?? 'Temporada IV'),
    tier: (row.tier ?? 'Oro') as LeagueItem['tier'],
    multiplier: Number(row.multiplier ?? 1.0),
    totalPrizePoints: Number(row.total_prize_points ?? 50000),
    activePlayersCount: Number(row.active_players_count ?? 1),
    endsInDays: Number(row.ends_in_days ?? 14),
    leaderName: String(row.leader_name ?? 'Jugador'),
    minEntryPoints: Number(row.min_entry_points ?? 0),
    joinedUserIds: Array.isArray(row.joined_user_ids) ? row.joined_user_ids : [],
    createdByUserId: row.created_by_user_id ? String(row.created_by_user_id) : undefined,
    pointsByPosition: Array.isArray(row.points_by_position) && row.points_by_position.length > 0 ? row.points_by_position : undefined,
    koPoints: Number(row.ko_points ?? 2),
    payoutMode: (row.payout_mode ?? 'auto') as LeagueItem['payoutMode'],
    payoutDistribution: Array.isArray(row.payout_distribution) && row.payout_distribution.length > 0 ? row.payout_distribution : undefined,
    payoutFixedAmounts: Array.isArray(row.payout_fixed_amounts) && row.payout_fixed_amounts.length > 0 ? row.payout_fixed_amounts : undefined,
    sidePotPlayers: Array.isArray(row.side_pot_players) && row.side_pot_players.length > 0 ? row.side_pot_players : undefined,
    directorPlayers: Array.isArray(row.director_players) ? row.director_players : [],
    directorHistory: Array.isArray(row.director_history) ? row.director_history : [],
  };
}

export async function upsertLeagueToSupabase(
  league: LeagueItem,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('leagues').upsert(
      {
        id: league.id,
        name: league.name,
        league_type: league.leagueType,
        season: league.season,
        tier: league.tier,
        multiplier: league.multiplier,
        total_prize_points: league.totalPrizePoints,
        active_players_count: league.activePlayersCount,
        ends_in_days: league.endsInDays,
        leader_name: league.leaderName,
        min_entry_points: league.minEntryPoints,
        joined_user_ids: league.joinedUserIds ?? [],
        created_by_user_id: league.createdByUserId ?? null,
        points_by_position: league.pointsByPosition ?? [50, 35, 25, 18, 12, 8, 5, 3],
        ko_points: league.koPoints ?? 2,
        payout_mode: league.payoutMode ?? 'auto',
        payout_distribution: league.payoutDistribution ?? [50, 30, 20],
        payout_fixed_amounts: league.payoutFixedAmounts ?? [],
        side_pot_players: league.sidePotPlayers ?? [],
        director_players: league.directorPlayers ?? [],
        director_history: league.directorHistory ?? [],
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase league upsert skipped:', err);
  }
}

export async function deleteLeagueFromSupabase(
  leagueId: string,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('leagues').delete().eq('id', leagueId);
  } catch (err) {
    console.warn('Supabase league delete skipped:', err);
  }
}

// ============================================================================
// PRIVATE CLUBS CRUD
// ============================================================================
function mapClubRow(row: Record<string, unknown>): PrivateClub {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ''),
    inviteCode: String(row.invite_code),
    ownerId: String(row.owner_id),
    ownerName: String(row.owner_name ?? 'Anfitrión'),
    accentColor: String(row.accent_color ?? '#E11D48'),
    isPrivate: Boolean(row.is_private),
    requiresPassword: Boolean(row.requires_password),
    accessPasswordHash: row.access_password_hash ? String(row.access_password_hash) : undefined,
    monthlyFeeExempt: Boolean(row.monthly_fee_exempt),
    monthlyFeePoints: row.monthly_fee_points ? Number(row.monthly_fee_points) : 5000,
    monthlyFeeUsd: row.monthly_fee_usd ? Number(row.monthly_fee_usd) : 19.99,
    defaultVariant: (row.default_variant ?? 'texas_holdem') as PrivateClub['defaultVariant'],
    defaultSmallBlind: row.default_small_blind ? Number(row.default_small_blind) : 50,
    defaultBigBlind: row.default_big_blind ? Number(row.default_big_blind) : 100,
    defaultStartingStack: row.default_starting_stack ? Number(row.default_starting_stack) : 10000,
    defaultAnteMode: (row.default_ante_mode ?? 'per_player') as PrivateClub['defaultAnteMode'],
    allowMemberBlindControl: row.allow_member_blind_control !== false,
    members: Array.isArray(row.members) ? row.members : [],
    createdAt: String(row.created_at ?? new Date().toISOString()).slice(0, 10),
  };
}

export async function upsertClubToSupabase(
  club: PrivateClub,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('private_clubs').upsert(
      {
        id: club.id,
        name: club.name,
        description: club.description,
        invite_code: club.inviteCode,
        owner_id: club.ownerId,
        owner_name: club.ownerName,
        accent_color: club.accentColor,
        is_private: club.isPrivate,
        requires_password: Boolean(club.requiresPassword),
        access_password_hash: club.accessPasswordHash ?? null,
        monthly_fee_exempt: Boolean(club.monthlyFeeExempt),
        monthly_fee_points: club.monthlyFeePoints ?? 5000,
        monthly_fee_usd: club.monthlyFeeUsd ?? 19.99,
        default_variant: club.defaultVariant,
        default_small_blind: club.defaultSmallBlind ?? 50,
        default_big_blind: club.defaultBigBlind ?? 100,
        default_starting_stack: club.defaultStartingStack ?? 10000,
        default_ante_mode: club.defaultAnteMode ?? 'per_player',
        allow_member_blind_control: club.allowMemberBlindControl ?? true,
        members: club.members,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase club upsert skipped:', err);
  }
}

export async function deleteClubFromSupabase(
  clubId: string,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('private_clubs').delete().eq('id', clubId);
  } catch (err) {
    console.warn('Supabase club delete skipped:', err);
  }
}

// ============================================================================
// EVENT CLOCKS CRUD
// ============================================================================
function mapClockRow(row: Record<string, unknown>): EventClockInstance {
  return {
    id: String(row.id),
    targetType: row.target_type as EventClockInstance['targetType'],
    targetId: String(row.target_id),
    currentRowIndex: Number(row.current_row_index ?? 0),
    secondsLeft: Number(row.seconds_left ?? 900),
    totalElapsedSeconds: Number(row.total_elapsed_seconds ?? 0),
    isRunning: Boolean(row.is_running),
    entriesCount: Number(row.entries_count ?? 1),
    activePlayersCount: Number(row.active_players_count ?? 1),
    rebuysCount: Number(row.rebuys_count ?? 0),
    addonsCount: Number(row.addons_count ?? 0),
    knockoutsCount: Number(row.knockouts_count ?? 0),
  };
}

export async function upsertEventClockToSupabase(
  clock: EventClockInstance,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('event_clocks').upsert(
      {
        id: clock.id,
        target_type: clock.targetType,
        target_id: clock.targetId,
        current_row_index: clock.currentRowIndex,
        seconds_left: clock.secondsLeft,
        total_elapsed_seconds: clock.totalElapsedSeconds,
        is_running: clock.isRunning,
        entries_count: clock.entriesCount,
        active_players_count: clock.activePlayersCount,
        rebuys_count: clock.rebuysCount,
        addons_count: clock.addonsCount,
        knockouts_count: clock.knockoutsCount,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase clock upsert skipped:', err);
  }
}

export async function deleteEventClockFromSupabase(
  clockId: string,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('event_clocks').delete().eq('id', clockId);
  } catch (err) {
    console.warn('Supabase clock delete skipped:', err);
  }
}

// ============================================================================
// PREFERENCES, JOURNAL, SEASON REWARDS & ROOM STATES
// ============================================================================
export async function syncPreferencesToSupabase(
  userId: string,
  prefs: TablePreferences,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('user_preferences').upsert(
      {
        user_id: userId,
        preferences: prefs,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
  } catch (err) {
    console.warn('Supabase preferences sync skipped:', err);
  }
}

export async function upsertJournalEntryToSupabase(
  userId: string,
  entry: JournalEntry,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('journal_entries').upsert(
      {
        id: entry.id,
        user_id: userId,
        date: entry.date,
        title: entry.title,
        variant: entry.variant,
        mode: entry.mode,
        duration_minutes: entry.durationMinutes,
        points_delta: entry.pointsDelta,
        mood: entry.mood,
        notes: entry.notes,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase journal upsert skipped:', err);
  }
}

export async function deleteJournalEntryFromSupabase(
  entryId: string,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('journal_entries').delete().eq('id', entryId);
  } catch (err) {
    console.warn('Supabase journal delete skipped:', err);
  }
}

export async function insertSeasonRewardToSupabase(
  userId: string,
  reward: SeasonRewardRecord,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('season_rewards').upsert(
      {
        id: reward.id,
        user_id: userId,
        season_month: reward.seasonMonth,
        season_label: reward.seasonLabel,
        tier_achieved: reward.tierAchieved,
        league_points_final: reward.leaguePointsFinal,
        rank_position: reward.rankPosition,
        reward_points: reward.rewardPoints,
        reward_xp: reward.rewardXp,
        claimed_at: reward.claimedAt,
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase season reward insert skipped:', err);
  }
}

export async function upsertRoomStateToSupabase(
  tableId: string,
  state: PokerGameState,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('poker_room_states').upsert(
      {
        table_id: tableId,
        state_json: state,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'table_id' }
    );
  } catch (err) {
    console.warn('Supabase room state sync skipped:', err);
  }
}

// ============================================================================
// FULL SNAPSHOT HYDRATION
// ============================================================================
export interface SupabaseAppSnapshot {
  tables: PokerTableConfig[] | null;
  tournaments: TournamentItem[] | null;
  leagues: LeagueItem[] | null;
  clubs: PrivateClub[] | null;
  clocks: EventClockInstance[] | null;
  roomStates: Record<string, PokerGameState> | null;
}

export async function fetchAppSnapshotFromSupabase(
  clientOverride?: SupabaseClient | null
): Promise<SupabaseAppSnapshot | null> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return null;
  try {
    const [tablesRes, toursRes, leaguesRes, clubsRes, clocksRes, roomsRes] = await Promise.all([
      client.from('poker_tables').select('*').order('created_at', { ascending: false }),
      client.from('tournaments').select('*').order('created_at', { ascending: false }),
      client.from('leagues').select('*').order('created_at', { ascending: false }),
      client.from('private_clubs').select('*').order('created_at', { ascending: false }),
      client.from('event_clocks').select('*').order('updated_at', { ascending: false }),
      client.from('poker_room_states').select('*'),
    ]);

    const roomStates: Record<string, PokerGameState> = {};
    if (!roomsRes.error && Array.isArray(roomsRes.data)) {
      for (const r of roomsRes.data) {
        if (r.table_id && r.state_json) {
          roomStates[String(r.table_id)] = r.state_json as PokerGameState;
        }
      }
    }

    return {
      tables: !tablesRes.error && Array.isArray(tablesRes.data) && tablesRes.data.length > 0
        ? tablesRes.data.map((r) => mapTableRow(r as Record<string, unknown>))
        : null,
      tournaments: !toursRes.error && Array.isArray(toursRes.data) && toursRes.data.length > 0
        ? toursRes.data.map((r) => mapTournamentRow(r as Record<string, unknown>))
        : null,
      leagues: !leaguesRes.error && Array.isArray(leaguesRes.data) && leaguesRes.data.length > 0
        ? leaguesRes.data.map((r) => mapLeagueRow(r as Record<string, unknown>))
        : null,
      clubs: !clubsRes.error && Array.isArray(clubsRes.data) && clubsRes.data.length > 0
        ? clubsRes.data.map((r) => mapClubRow(r as Record<string, unknown>))
        : null,
      clocks: !clocksRes.error && Array.isArray(clocksRes.data) && clocksRes.data.length > 0
        ? clocksRes.data.map((r) => mapClockRow(r as Record<string, unknown>))
        : null,
      roomStates: Object.keys(roomStates).length > 0 ? roomStates : null,
    };
  } catch (err) {
    console.warn('Supabase snapshot fetch skipped:', err);
    return null;
  }
}

export async function fetchUserPrivateSnapshotFromSupabase(
  userId: string,
  clientOverride?: SupabaseClient | null
): Promise<{
  preferences: Partial<TablePreferences> | null;
  journalEntries: JournalEntry[] | null;
  seasonRewards: SeasonRewardRecord[] | null;
} | null> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client || !userId) return null;
  try {
    const [prefsRes, journalRes, rewardsRes] = await Promise.all([
      client.from('user_preferences').select('preferences').eq('user_id', userId).maybeSingle(),
      client.from('journal_entries').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      client.from('season_rewards').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    ]);

    return {
      preferences:
        !prefsRes.error && prefsRes.data?.preferences
          ? (prefsRes.data.preferences as Partial<TablePreferences>)
          : null,
      journalEntries:
        !journalRes.error && Array.isArray(journalRes.data) && journalRes.data.length > 0
          ? journalRes.data.map((row) => ({
              id: String(row.id),
              date: String(row.date),
              title: String(row.title),
              variant: row.variant as JournalEntry['variant'],
              mode: row.mode as JournalEntry['mode'],
              durationMinutes: Number(row.duration_minutes ?? 0),
              pointsDelta: Number(row.points_delta ?? 0),
              mood: row.mood as JournalEntry['mood'],
              notes: String(row.notes ?? ''),
            }))
          : null,
      seasonRewards:
        !rewardsRes.error && Array.isArray(rewardsRes.data) && rewardsRes.data.length > 0
          ? rewardsRes.data.map((row) => ({
              id: String(row.id),
              seasonMonth: String(row.season_month),
              seasonLabel: String(row.season_label),
              tierAchieved: row.tier_achieved as LeagueTier,
              leaguePointsFinal: Number(row.league_points_final ?? 0),
              rankPosition: Number(row.rank_position ?? 1),
              rewardPoints: Number(row.reward_points ?? 0),
              rewardXp: Number(row.reward_xp ?? 0),
              claimedAt: String(row.claimed_at),
            }))
          : null,
    };
  } catch {
    return null;
  }
}

// ============================================================================
// SOCIAL: FRIENDSHIPS, DIRECT MESSAGES, GAME INVITES & LIVE STREAMS
// ============================================================================
function mapFriendshipRow(row: Record<string, unknown>): FriendConnection {
  return {
    id: String(row.id),
    requesterId: String(row.requester_id),
    requesterName: String(row.requester_name ?? 'Jugador'),
    requesterInitials: String(row.requester_initials ?? 'JP'),
    requesterColor: String(row.requester_color ?? '#E11D48'),
    recipientId: String(row.recipient_id),
    recipientName: String(row.recipient_name ?? 'Jugador'),
    recipientInitials: String(row.recipient_initials ?? 'JP'),
    recipientColor: String(row.recipient_color ?? '#2563EB'),
    status: (row.status ?? 'pending') as FriendStatus,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapDirectMessageRow(row: Record<string, unknown>): DirectMessage {
  return {
    id: String(row.id),
    senderId: String(row.sender_id),
    senderName: String(row.sender_name ?? 'Jugador'),
    senderInitials: String(row.sender_initials ?? 'JP'),
    senderColor: String(row.sender_color ?? '#E11D48'),
    recipientId: String(row.recipient_id),
    text: String(row.text ?? ''),
    inviteId: row.invite_id ? String(row.invite_id) : undefined,
    inviteTargetType: row.invite_target_type ? (String(row.invite_target_type) as GameInviteTargetType) : undefined,
    inviteTargetId: row.invite_target_id ? String(row.invite_target_id) : undefined,
    inviteTargetName: row.invite_target_name ? String(row.invite_target_name) : undefined,
    inviteCode: row.invite_code ? String(row.invite_code) : undefined,
    readByRecipient: Boolean(row.read_by_recipient),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapGameInviteRow(row: Record<string, unknown>): GameInvite {
  return {
    id: String(row.id),
    senderId: String(row.sender_id),
    senderName: String(row.sender_name ?? 'Jugador'),
    senderInitials: String(row.sender_initials ?? 'JP'),
    senderColor: String(row.sender_color ?? '#E11D48'),
    recipientId: String(row.recipient_id),
    targetType: row.target_type as GameInviteTargetType,
    targetId: String(row.target_id),
    targetName: String(row.target_name ?? 'Partida'),
    inviteCode: String(row.invite_code ?? ''),
    variant: row.variant ? (String(row.variant) as GameInvite['variant']) : undefined,
    message: row.message ? String(row.message) : undefined,
    status: (row.status ?? 'pending') as GameInvite['status'],
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapLiveStreamRow(row: Record<string, unknown>): LiveStreamSession {
  return {
    id: String(row.id),
    hostUserId: String(row.host_user_id),
    hostUsername: String(row.host_username ?? 'Anfitrión'),
    hostInitials: String(row.host_initials ?? 'AN'),
    hostColor: String(row.host_color ?? '#E11D48'),
    targetType: (row.target_type ?? 'table') as LiveStreamSession['targetType'],
    targetId: String(row.target_id),
    tableId: String(row.table_id ?? row.target_id ?? ''),
    title: String(row.title ?? 'Transmisión en Vivo'),
    tableName: String(row.table_name ?? 'Mesa en Vivo'),
    variant: (row.variant ?? 'texas_holdem') as LiveStreamSession['variant'],
    hideHostHoleCards: row.hide_host_hole_cards !== false,
    requiresPassword: Boolean(row.requires_password),
    streamPassword: row.stream_password ? String(row.stream_password) : undefined,
    viewerCount: Number(row.viewer_count ?? 1),
    isLive: row.is_live !== false,
    startedAt: String(row.started_at ?? new Date().toISOString()),
    chatMessages: Array.isArray(row.chat_messages) ? (row.chat_messages as StreamChatMessage[]) : [],
    reactions: Array.isArray(row.reactions) ? (row.reactions as LiveStreamSession['reactions']) : [],
  };
}

export async function upsertFriendshipToSupabase(
  conn: FriendConnection,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('friendships').upsert(
      {
        id: conn.id,
        requester_id: conn.requesterId,
        requester_name: conn.requesterName,
        requester_initials: conn.requesterInitials,
        requester_color: conn.requesterColor,
        recipient_id: conn.recipientId,
        recipient_name: conn.recipientName,
        recipient_initials: conn.recipientInitials,
        recipient_color: conn.recipientColor,
        status: conn.status,
        created_at: conn.createdAt,
        updated_at: conn.updatedAt,
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase friendship upsert skipped:', err);
  }
}

export async function deleteFriendshipFromSupabase(
  friendshipId: string,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('friendships').delete().eq('id', friendshipId);
  } catch (err) {
    console.warn('Supabase friendship delete skipped:', err);
  }
}

export async function insertDirectMessageToSupabase(
  msg: DirectMessage,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('direct_messages').upsert(
      {
        id: msg.id,
        sender_id: msg.senderId,
        sender_name: msg.senderName,
        sender_initials: msg.senderInitials,
        sender_color: msg.senderColor,
        recipient_id: msg.recipientId,
        text: msg.text,
        invite_id: msg.inviteId ?? null,
        invite_target_type: msg.inviteTargetType ?? null,
        invite_target_id: msg.inviteTargetId ?? null,
        invite_target_name: msg.inviteTargetName ?? null,
        invite_code: msg.inviteCode ?? null,
        read_by_recipient: msg.readByRecipient,
        created_at: msg.createdAt,
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase DM insert skipped:', err);
  }
}

export async function markDirectMessagesReadInSupabase(
  recipientId: string,
  senderId: string,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client
      .from('direct_messages')
      .update({ read_by_recipient: true })
      .eq('recipient_id', recipientId)
      .eq('sender_id', senderId)
      .eq('read_by_recipient', false);
  } catch (err) {
    console.warn('Supabase DM read update skipped:', err);
  }
}

export async function upsertGameInviteToSupabase(
  invite: GameInvite,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('game_invites').upsert(
      {
        id: invite.id,
        sender_id: invite.senderId,
        sender_name: invite.senderName,
        sender_initials: invite.senderInitials,
        sender_color: invite.senderColor,
        recipient_id: invite.recipientId,
        target_type: invite.targetType,
        target_id: invite.targetId,
        target_name: invite.targetName,
        invite_code: invite.inviteCode,
        variant: invite.variant ?? null,
        message: invite.message ?? null,
        status: invite.status,
        created_at: invite.createdAt,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase game invite upsert skipped:', err);
  }
}

export async function upsertLiveStreamToSupabase(
  stream: LiveStreamSession,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('live_streams').upsert(
      {
        id: stream.id,
        host_user_id: stream.hostUserId,
        host_username: stream.hostUsername,
        host_initials: stream.hostInitials,
        host_color: stream.hostColor,
        target_type: stream.targetType,
        target_id: stream.targetId,
        table_id: stream.tableId,
        title: stream.title,
        table_name: stream.tableName,
        variant: stream.variant,
        hide_host_hole_cards: stream.hideHostHoleCards,
        requires_password: Boolean(stream.requiresPassword),
        stream_password: stream.streamPassword ?? null,
        viewer_count: stream.viewerCount,
        is_live: stream.isLive,
        chat_messages: stream.chatMessages.slice(-60),
        reactions: (stream.reactions ?? []).slice(-20),
        started_at: stream.startedAt,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase live stream upsert skipped:', err);
  }
}

export async function fetchSocialSnapshotFromSupabase(
  userId?: string,
  clientOverride?: SupabaseClient | null
): Promise<{
  friends: FriendConnection[] | null;
  directMessages: DirectMessage[] | null;
  gameInvites: GameInvite[] | null;
  liveStreams: LiveStreamSession[] | null;
} | null> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return null;
  try {
    const friendsQuery = userId
      ? client
          .from('friendships')
          .select('*')
          .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`)
          .order('updated_at', { ascending: false })
      : Promise.resolve({ data: null, error: null });

    const dmsQuery = userId
      ? client
          .from('direct_messages')
          .select('*')
          .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
          .order('created_at', { ascending: true })
          .limit(300)
      : Promise.resolve({ data: null, error: null });

    const invitesQuery = userId
      ? client
          .from('game_invites')
          .select('*')
          .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
          .order('created_at', { ascending: false })
          .limit(80)
      : Promise.resolve({ data: null, error: null });

    const streamsQuery = client
      .from('live_streams')
      .select('*')
      .eq('is_live', true)
      .order('started_at', { ascending: false })
      .limit(30);

    const [friendsRes, dmsRes, invitesRes, streamsRes] = await Promise.all([
      friendsQuery,
      dmsQuery,
      invitesQuery,
      streamsQuery,
    ]);

    return {
      friends:
        !friendsRes.error && Array.isArray(friendsRes.data)
          ? friendsRes.data.map((r) => mapFriendshipRow(r as Record<string, unknown>))
          : null,
      directMessages:
        !dmsRes.error && Array.isArray(dmsRes.data)
          ? dmsRes.data.map((r) => mapDirectMessageRow(r as Record<string, unknown>))
          : null,
      gameInvites:
        !invitesRes.error && Array.isArray(invitesRes.data)
          ? invitesRes.data.map((r) => mapGameInviteRow(r as Record<string, unknown>))
          : null,
      liveStreams:
        !streamsRes.error && Array.isArray(streamsRes.data)
          ? streamsRes.data.map((r) => mapLiveStreamRow(r as Record<string, unknown>))
          : null,
    };
  } catch (err) {
    console.warn('Supabase social snapshot skipped:', err);
    return null;
  }
}

