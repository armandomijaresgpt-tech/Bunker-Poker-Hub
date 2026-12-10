import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { HandRecord, LeaderboardEntry, UserProfile } from '../types/poker';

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

export function subscribeToPokerRealtime(
  client: SupabaseClient,
  handlers: {
    onProfilesChange?: () => void;
    onHandsChange?: () => void;
  }
): () => void {
  const channels: RealtimeChannel[] = [];

  if (handlers.onProfilesChange) {
    const profilesChannel = client
      .channel('sasori-realtime-profiles')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => handlers.onProfilesChange?.()
      )
      .subscribe();
    channels.push(profilesChannel);
  }

  if (handlers.onHandsChange) {
    const handsChannel = client
      .channel('sasori-realtime-hands')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'hand_summaries' },
        () => handlers.onHandsChange?.()
      )
      .subscribe();
    channels.push(handsChannel);
  }

  return () => {
    for (const ch of channels) {
      client.removeChannel(ch);
    }
  };
}

export async function syncProfileToSupabase(
  profile: UserProfile,
  clientOverride?: SupabaseClient | null
): Promise<void> {
  const client = clientOverride ?? initSupabaseClient();
  if (!client) return;
  try {
    await client.from('profiles').upsert(
      {
        id: profile.id,
        username: profile.username,
        email: profile.email,
        avatar_color: profile.avatarColor,
        avatar_initials: profile.avatarInitials,
        points_balance: profile.pointsBalance,
        league_points: profile.leaguePoints,
        quick_points: profile.quickPoints,
        tournament_points: profile.tournamentPoints,
        tier_name: profile.tierName,
        hands_played: profile.stats.handsPlayed,
        hands_won: profile.stats.handsWon,
        vpip_hands: profile.stats.vpipHands,
        pfr_hands: profile.stats.pfrHands,
        current_win_streak: profile.stats.currentWinStreak,
        best_win_streak: profile.stats.bestWinStreak,
        biggest_pot_won: profile.stats.biggestPotWon,
        best_hand_name: profile.stats.bestHandName,
        tournaments_won: profile.stats.tournamentsWon,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase profile sync skipped:', err);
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
    await client.from('hand_summaries').insert({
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
    });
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
      return {
        id: String(row.id),
        username: String(row.username),
        avatarColor: String(row.avatar_color ?? '#E11D48'),
        avatarInitials: String(row.avatar_initials ?? 'JP'),
        leaguePoints: Number(row.league_points ?? 1200),
        quickPoints: Number(row.quick_points ?? 0),
        tournamentPoints: Number(row.tournament_points ?? 0),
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
