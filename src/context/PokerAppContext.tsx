import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AVATAR_COLORS,
  BOT_ROSTER,
  DEFAULT_DEMO_USER,
  INITIAL_JOURNAL_ENTRIES,
  INITIAL_LEAGUES,
  INITIAL_PRIVATE_CLUBS,
  INITIAL_RIVAL_LEADERBOARD,
  INITIAL_TABLES,
  INITIAL_TOURNAMENTS,
  MONTHLY_LEAGUE_RANKS,
  SEED_COMMUNITY_USERS,
  buildBlindSchedule,
  normalizeLeagueTier,
} from '../data/seedData';
import {
  deleteClubFromSupabase,
  deleteEventClockFromSupabase,
  deleteFriendshipFromSupabase,
  deleteJournalEntryFromSupabase,
  deleteLeagueFromSupabase,
  deleteTableFromSupabase,
  deleteTournamentFromSupabase,
  fetchAppSnapshotFromSupabase,
  fetchDirectoryProfilesFromSupabase,
  fetchLeaderboardFromSupabase,
  fetchSocialSnapshotFromSupabase,
  fetchUserPrivateSnapshotFromSupabase,
  initSupabaseClient,
  insertClubSubscriptionToSupabase,
  insertDirectMessageToSupabase,
  insertSeasonRewardToSupabase,
  isSupabaseConfigured,
  loginUserInSupabase,
  markDirectMessagesReadInSupabase,
  recordHandToSupabase,
  subscribeToPokerRealtime,
  syncPreferencesToSupabase,
  syncProfileToSupabase,
  upsertClubToSupabase,
  upsertEventClockToSupabase,
  upsertFriendshipToSupabase,
  upsertGameInviteToSupabase,
  upsertJournalEntryToSupabase,
  upsertLeagueToSupabase,
  upsertLiveStreamToSupabase,
  upsertRoomStateToSupabase,
  upsertTableToSupabase,
  upsertTournamentToSupabase,
} from '../lib/supabase';
import {
  ActionFeedEntry,
  AllInInsuranceOffer,
  AnteMode,
  AppNotification,
  AppView,
  Card,
  ClockBlindRow,
  ClubPaymentMethod,
  ClubSubscriptionPayment,
  DirectMessage,
  EventClockInstance,
  FriendConnection,
  GameInvite,
  GameInviteTargetType,
  GamePhase,
  HandRecord,
  HandResultType,
  JournalEntry,
  LeaderboardEntry,
  LeagueItem,
  LeagueTier,
  LiveStreamSession,
  PlayerActionType,
  PlayerSearchItem,
  PokerGameVariant,
  PokerTableConfig,
  PotSlice,
  PrivateClub,
  SeatHudStats,
  SeasonRewardRecord,
  StreamChatMessage,
  StreamReactionEvent,
  TableChatMessage,
  TableMode,
  TablePreferences,
  TableSeat,
  TournamentFormat,
  TournamentItem,
  UserProfile,
  UserRole,
} from '../types/poker';
import {
  CLUB_PRIVADO_MONTHLY_FEE_POINTS,
  CLUB_PRIVADO_MONTHLY_FEE_USD,
  DEFAULT_FRIENDLY_POINTS,
  canBroadcastLiveStream,
  canCreatePrivateClub,
  canCreateTournamentsOrLeagues,
  hasActiveClubPrivilege,
  hashPasswordSha256,
  isClubFeeExemptUser,
} from '../utils/authCrypto';
import {
  clockRowsToBlindSchedule,
  getClockRowsForTable,
  getClockRowsForTournament,
  playClockTone,
} from '../components/clock/clockDefaults';
import { triggerHaptic } from '../utils/haptics';
import {
  MultiplayerSyncBus,
  MultiplayerSyncEvent,
  TAB_CLIENT_ID,
  buildRoomInviteUrl,
  buildStreamSpectatorUrl,
  clearRoomParamFromUrl,
  clearStreamParamFromUrl,
  extractRoomParamFromUrl,
  extractStreamParamFromUrl,
  loadSharedRoomStates,
} from '../utils/multiplayerSync';
import {
  VARIANT_LABELS,
  computePotSlices,
  createDeck,
  decideBotAction,
  evaluateBestHand,
  formatCardShort,
  holeCardsCountForVariant,
} from '../utils/pokerEngine';
import { soundEngine } from '../utils/soundEngine';
import { sanitizeTableChatMessage, speakTableVoice } from '../utils/tableVoice';

const STORAGE_USERS_KEY = 'sasori_poker_users_v2';
const STORAGE_SESSION_KEY = 'sasori_poker_session_v2';
const STORAGE_TABLES_KEY = 'sasori_poker_tables_v2';
const STORAGE_TOURNAMENTS_KEY = 'sasori_poker_tournaments_v2';
const STORAGE_LEAGUES_KEY = 'sasori_poker_leagues_v2';
const STORAGE_CLUBS_KEY = 'sasori_poker_clubs_v1';
const STORAGE_SEASON_KEY = 'sasori_poker_monthly_season_v1';
const STORAGE_SEASON_REWARDS_KEY = 'sasori_poker_season_rewards_v1';
const STORAGE_EVENT_CLOCKS_KEY = 'sasori_event_clocks_v1';
const STORAGE_FRIENDS_KEY = 'bunker_poker_friends_v1';
const STORAGE_DMS_KEY = 'bunker_poker_dms_v1';
const STORAGE_INVITES_KEY = 'bunker_poker_invites_v1';
const STORAGE_STREAMS_KEY = 'bunker_poker_streams_v1';

function getCurrentCalendarMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatSeasonMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = (Number(mStr) || 1) - 1;
  const dt = new Date(y, m, 1);
  const raw = dt.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function getDaysRemainingInMonth(): number {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return Math.max(1, end.getDate() - now.getDate() + 1);
}
const STORAGE_PREFS_KEY = 'sasori_poker_prefs_v1';
const STORAGE_JOURNAL_KEY = 'sasori_poker_journal_v1';

const DEFAULT_PREFERENCES: TablePreferences = {
  tableTheme: 'emerald',
  cardBack: 'sasori_crimson',
  speed: 'normal',
  aiSpeechRate: 0.8,
  neonColor: 'crimson',
  neonIntensity: 1.0,
  cardSqueeze: false,
  voiceModeEnabled: false,
  toxicityFilter: true,
  hapticsEnabled: true,
  hotkeysEnabled: true,
  hotkeys: {
    fold: 'F',
    call: 'C',
    raise: 'R',
    spin: 'S',
  },
  casinoAmbienceEnabled: true,
  casinoAmbienceVolume: 0.65,
  avatarCustomization: {
    hatStyle: 'mixed',
    eyewearStyle: 'mixed',
    suitTheme: 'mixed',
    accessory: 'gold_watch',
    scale: 1.08,
  },
};

function getTurnDurationForSpeed(speed: TablePreferences['speed']): number {
  switch (speed) {
    case 'slow':
      return 45;
    case 'turbo':
      return 25;
    case 'instant':
      return 18;
    default:
      return 35;
  }
}

export interface PokerGameState {
  tableId: string;
  phase: GamePhase;
  handNumber: number;
  pot: number;
  potSlices: PotSlice[];
  highestBet: number;
  minRaiseDelta: number;
  effectiveSmallBlind: number;
  effectiveBigBlind: number;
  dealerSeatIndex: number;
  activeSeatIndex: number | null;
  deck: Card[];
  communityCards: Card[];
  seats: TableSeat[];
  winnerIds: string[];
  winningHandName: string | null;
  refereeRuling: string;
  actionFeed: ActionFeedEntry[];
  turnSecondsLeft: number;
  humanPutPointsPreflop: boolean;
  humanRaisedPreflop: boolean;
  handStartHumanStack: number;
  commitmentHash: string;
  allInInsurance: AllInInsuranceOffer | null;
  pendingInsuranceRunout: boolean;
  pendingSqueezeCard: Card | null;
  rabbitHuntRevealed: boolean;
  blindLevel: number;
  ante: number;
  handsInCurrentLevel: number;
  handsPerLevel: number;
  eliminatedOrder: { id: string; name: string; finishPosition: number; eliminatedHand: number }[];
  tournamentFinished: boolean;
  tournamentChampionId: string | null;
  tournamentPlacement: number | null;
  tournamentPayoutPoints: number;
}

export interface OpenTableSummary {
  table: PokerTableConfig;
  humanCards: Card[];
  isHumanTurn: boolean;
  phase: GamePhase;
  pot: number;
}

export interface SpinGoPendingModal {
  table: PokerTableConfig;
  multiplier: number;
}

interface PokerAppContextValue {
  // Auth & RBAC
  currentUser: UserProfile | null;
  allUsers: Omit<UserProfile, 'password' | 'passwordHash'>[];
  isAuthLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  login: (identifier: string, password: string) => Promise<boolean>;
  register: (
    username: string,
    email: string,
    password: string,
    avatarColor?: string,
    role?: 'usuario_comun' | 'club_privado',
    payNowWithPoints?: boolean
  ) => Promise<boolean>;
  loginDemo: () => Promise<void>;
  logout: () => void;
  updateProfile: (username: string, avatarColor: string) => void;
  rechargePracticePoints: () => void;
  resetFriendlyPoints: () => void;
  payClubMonthlyFee: (method: ClubPaymentMethod, referenceCode?: string) => Promise<boolean>;
  adminUpdateUserAccount: (
    targetUserId: string,
    patch: {
      role?: UserRole;
      clubFeeExempt?: boolean;
      clubSubscriptionStatus?: UserProfile['clubSubscriptionStatus'];
      resetFriendlyPoints?: boolean;
    }
  ) => void;

  // Navigation
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  inspectedPlayerId: string | null;
  setInspectedPlayerId: (id: string | null) => void;

  // Lobby & Competitions
  tables: PokerTableConfig[];
  tournaments: TournamentItem[];
  leagues: LeagueItem[];
  privateClubs: PrivateClub[];
  activeTable: PokerTableConfig;
  createTable: (config: Omit<PokerTableConfig, 'id' | 'status' | 'createdBy'>) => void;
  updateTableConfig: (tableId: string, patch: Partial<PokerTableConfig>) => void;
  deleteTable: (tableId: string) => void;
  createTournament: (config: Omit<TournamentItem, 'id' | 'registeredCount' | 'status'>) => TournamentItem | null;
  updateTournament: (tournamentId: string, patch: Partial<TournamentItem>) => void;
  deleteTournament: (tournamentId: string) => void;
  createLeague: (config: Omit<LeagueItem, 'id' | 'activePlayersCount' | 'leaderName'>) => LeagueItem | null;
  updateLeague: (leagueId: string, patch: Partial<LeagueItem>) => void;
  deleteLeague: (leagueId: string) => void;
  createPrivateClub: (config: {
    name: string;
    description: string;
    inviteCode?: string;
    defaultVariant: PokerGameVariant;
    accentColor: string;
    isPrivate: boolean;
    requiresPassword?: boolean;
    clubPassword?: string;
    defaultSmallBlind?: number;
    defaultBigBlind?: number;
    defaultStartingStack?: number;
    defaultAnteMode?: AnteMode;
    allowMemberBlindControl?: boolean;
  }) => Promise<PrivateClub | null>;
  updatePrivateClub: (
    clubId: string,
    patch: Partial<
      Pick<
        PrivateClub,
        | 'name'
        | 'description'
        | 'defaultVariant'
        | 'accentColor'
        | 'isPrivate'
        | 'defaultSmallBlind'
        | 'defaultBigBlind'
        | 'defaultStartingStack'
        | 'defaultAnteMode'
        | 'allowMemberBlindControl'
      >
    >
  ) => void;
  regenerateClubCode: (clubId: string) => void;
  deletePrivateClub: (clubId: string) => void;
  leavePrivateClub: (clubId: string) => void;
  removeClubMember: (clubId: string, userId: string) => void;
  createClubTable: (
    clubId: string,
    config: Omit<PokerTableConfig, 'id' | 'status' | 'createdBy' | 'clubId'>
  ) => void;
  adjustClubTableBlinds: (clubId: string, tableId: string, smallBlind: number, bigBlind: number) => boolean;
  joinTable: (tableId: string) => void;
  leaveFriendlyMatch: (tableId?: string) => void;
  joinLeague: (leagueId: string) => void;
  joinTournament: (tournamentId: string) => void;
  preRegisterTournament: (tournamentId: string) => void;
  cancelTournamentPreReg: (tournamentId: string) => void;
  toggleTournamentReminder: (tournamentId: string) => void;
  tournamentClockNow: number;
  quickSeat: (preferredVariant?: PokerGameVariant | 'all') => void;
  joinPrivateClubByCode: (inviteCode: string, clubPassword?: string) => Promise<boolean>;
  copyRoomInvite: (codeOrTableId: string, label?: string) => void;

  // Multi-Clock Director Engine (per Tournament / Table)
  eventClocks: EventClockInstance[];
  focusedClockId: string | null;
  clockAudioMuted: boolean;
  setClockAudioMuted: (muted: boolean) => void;
  assignClockToTarget: (targetType: 'tournament' | 'table', targetId: string, navigateToClock?: boolean) => EventClockInstance | null;
  removeEventClock: (clockId: string) => void;
  focusEventClock: (clockId: string) => void;
  toggleEventClockRun: (clockId: string) => void;
  adjustEventClockMinutes: (clockId: string, deltaMin: number) => void;
  resetEventClockLevel: (clockId: string) => void;
  resetEventClockMatch: (clockId: string) => void;
  stepEventClockLevel: (clockId: string, dir: -1 | 1) => void;
  jumpEventClockRow: (clockId: string, rowIndex: number) => void;
  updateEventClockCounters: (
    clockId: string,
    patch: Partial<Pick<EventClockInstance, 'entriesCount' | 'activePlayersCount' | 'rebuysCount' | 'addonsCount' | 'knockoutsCount'>>
  ) => void;
  updateClockLevelsLive: (
    clockId: string,
    nextLevels: ClockBlindRow[],
    anteModeOverride?: AnteMode
  ) => void;

  // Social: Friends, Private Messages & Game Invites
  friends: FriendConnection[];
  directMessages: DirectMessage[];
  gameInvites: GameInvite[];
  searchablePlayers: PlayerSearchItem[];
  unreadSocialCount: number;
  showFriendsModal: boolean;
  friendsModalTab: 'friends' | 'messages' | 'requests' | 'search';
  activeDmPeerId: string | null;
  openFriendsModal: (tab?: 'friends' | 'messages' | 'requests' | 'search', peerId?: string | null) => void;
  closeFriendsModal: () => void;
  sendFriendRequest: (target: PlayerSearchItem | string) => void;
  respondFriendRequest: (friendshipId: string, accept: boolean) => void;
  removeFriend: (friendshipId: string) => void;
  sendDirectMessage: (recipientId: string, text: string) => void;
  markConversationRead: (peerId: string) => void;
  sendGameInvite: (
    recipientId: string,
    targetType: GameInviteTargetType,
    targetId: string,
    customMessage?: string
  ) => void;
  respondGameInvite: (inviteId: string, accept: boolean) => void;

  // Live Streaming (Gamer Studio, Stream Marketplace & Password Streams)
  liveStreams: LiveStreamSession[];
  activeStreamId: string | null;
  isStreamHubOpen: boolean;
  streamHubTab: 'market' | 'my_games' | 'viewer';
  preselectedStreamTarget: { targetType: 'table' | 'tournament'; targetId: string } | null;
  unlockedStreamIds: string[];
  openLiveStreamHub: (
    tab?: 'market' | 'my_games' | 'viewer',
    preselect?: { targetType: 'table' | 'tournament'; targetId: string } | null
  ) => void;
  closeLiveStreamHub: () => void;
  startLiveStream: (options: {
    targetType: 'table' | 'tournament';
    targetId: string;
    title?: string;
    hideHostHoleCards?: boolean;
    requiresPassword?: boolean;
    streamPassword?: string;
  }) => LiveStreamSession | null;
  updateLiveStreamSettings: (
    streamId: string,
    patch: {
      title?: string;
      hideHostHoleCards?: boolean;
      requiresPassword?: boolean;
      streamPassword?: string;
    }
  ) => void;
  stopLiveStream: (streamId: string) => void;
  toggleStreamHideHoleCards: (streamId: string) => void;
  watchLiveStream: (streamId: string) => void;
  verifyAndWatchStream: (streamId: string, passwordInput?: string) => boolean;
  closeLiveStreamViewer: () => void;
  sendStreamChatMessage: (streamId: string, text: string) => void;
  sendStreamReaction: (streamId: string, emoji: string, label: string) => void;
  copyStreamLink: (streamId: string) => void;
  getStreamStateForSession: (stream: LiveStreamSession) => {
    table: PokerTableConfig | null;
    tournament: TournamentItem | null;
    game: PokerGameState | null;
    clock: EventClockInstance | null;
  };

  // Multi-Tabling
  openTableSummaries: OpenTableSummary[];
  switchOpenTable: (tableId: string) => void;
  addQuickMultiTable: () => void;
  closeOpenTable: (tableId: string) => void;

  // Spin & Go Wheel
  spinGoPending: SpinGoPendingModal | null;
  openSpinGoWheel: () => void;
  closeSpinGoModal: () => void;
  confirmSpinGoModal: () => void;

  // Live Poker Table State & Advanced Mechanics
  gameState: PokerGameState;
  startNewHand: (targetTableId?: string) => void;
  addPlayerToTable: () => void;
  performHumanAction: (action: PlayerActionType, raiseToAmount?: number) => void;
  rebuyTableStack: () => void;
  respondAllInInsurance: (accept: boolean) => void;
  triggerRabbitHunt: () => void;
  completeCardSqueeze: () => void;

  // Preferences, Chat & Journal
  preferences: TablePreferences;
  updatePreferences: (patch: Partial<TablePreferences>) => void;
  chatMessages: TableChatMessage[];
  sendTableChat: (rawText: string, isVoice?: boolean) => void;
  journalEntries: JournalEntry[];
  addJournalEntry: (entry: Omit<JournalEntry, 'id'>) => void;
  deleteJournalEntry: (id: string) => void;

  // Monthly League Season & Automatic Rewards
  activeSeasonMonth: string;
  activeSeasonLabel: string;
  daysLeftInSeason: number;
  seasonRewards: SeasonRewardRecord[];
  closeMonthlySeasonNow: () => void;

  // Leaderboard & Notifications
  leaderboard: LeaderboardEntry[];
  notifications: AppNotification[];
  pushNotification: (title: string, message: string, type?: AppNotification['type']) => void;
  dismissNotification: (id: string) => void;

  // Audio & Backend Status
  isMuted: boolean;
  toggleMute: () => void;
  supabaseReady: boolean;
}

const PokerAppContext = createContext<PokerAppContextValue | null>(null);

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'JP';
}

function generateCommitmentHash(handNumber: number, deck: Card[]): string {
  const raw = `${handNumber}:${deck.slice(0, 12).map((c) => c.id).join('-')}:${Date.now()}`;
  let h1 = 0xdeadbeef ^ raw.length;
  let h2 = 0x41c6ce57 ^ raw.length;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const partA = ((h1 >>> 0).toString(16)).padStart(8, '0');
  const partB = ((h2 >>> 0).toString(16)).padStart(8, '0');
  const partC = ((Math.imul(h1 ^ h2, 2246822519) >>> 0).toString(16)).padStart(8, '0');
  return `sha256:rust-engine-${partA}${partB}${partC}`;
}

function buildBaselineHud(id: string, isHuman: boolean, user?: UserProfile | null): SeatHudStats {
  if (isHuman && user) {
    const hp = Math.max(1, user.stats.handsPlayed);
    return {
      hands: user.stats.handsPlayed,
      vpip: user.stats.handsPlayed > 0 ? Math.round((user.stats.vpipHands / hp) * 100) : 24,
      pfr: user.stats.handsPlayed > 0 ? Math.round((user.stats.pfrHands / hp) * 100) : 18,
      threeBet: 7,
      af:
        user.stats.passiveActions > 0
          ? Number((user.stats.aggressiveActions / user.stats.passiveActions).toFixed(1))
          : 2.1,
    };
  }
  const rival = INITIAL_RIVAL_LEADERBOARD.find((r) => r.id === id);
  if (rival) {
    return {
      hands: rival.handsPlayed,
      vpip: Math.round(rival.vpip),
      pfr: Math.round(rival.pfr),
      threeBet: Math.max(4, Math.round(rival.pfr * 0.4)),
      af: rival.af,
    };
  }
  return { hands: 45, vpip: 25, pfr: 18, threeBet: 6, af: 2.2 };
}

function findNextSeatIndex(
  seats: TableSeat[],
  fromIndex: number,
  activeInHandOnly = false
): number {
  const len = seats.length;
  for (let offset = 1; offset <= len; offset++) {
    const idx = (fromIndex + offset) % len;
    const s = seats[idx];
    if (!s || s.isEliminated) continue;
    if (activeInHandOnly && (s.folded || s.allIn)) continue;
    return idx;
  }
  return fromIndex;
}

function normalizeSeatsForViewer(seats: TableSeat[], viewerUserId: string | undefined): TableSeat[] {
  return seats.map((s) => {
    const uid = s.userId ?? s.id;
    const isReal = s.isRealPlayer ?? !s.id.startsWith('bot-');
    const isMe = Boolean(viewerUserId && uid === viewerUserId);
    return {
      ...s,
      isRealPlayer: isReal,
      userId: isReal ? uid : undefined,
      isHuman: isMe,
    };
  });
}

function getEffectiveStackForTable(table: PokerTableConfig, user: UserProfile | null): number {
  if (table.isFriendly) {
    return Math.min(
      table.startingStack || DEFAULT_FRIENDLY_POINTS,
      Math.max(table.bigBlind * 10, user?.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS)
    );
  }
  const isTour = table.mode === 'torneo' || table.mode === 'spin_go';
  if (isTour) {
    return table.startingStack;
  }
  return Math.min(
    table.startingStack,
    Math.max(table.bigBlind * 10, user?.pointsBalance ?? table.startingStack)
  );
}

function buildSeatsForTable(table: PokerTableConfig, user: UserProfile | null, rotateOffset = 0): TableSeat[] {
  const seats: TableSeat[] = [];
  const humanStack = getEffectiveStackForTable(table, user);

  const realMembers: {
    userId: string;
    username: string;
    initials: string;
    avatarColor: string;
  }[] = [...(table.joinedUsers ?? [])];

  if (user && !realMembers.some((m) => m.userId === user.id)) {
    realMembers.unshift({
      userId: user.id,
      username: user.username,
      initials: user.avatarInitials,
      avatarColor: user.avatarColor,
    });
  } else if (!user && realMembers.length === 0) {
    realMembers.push({
      userId: 'human-player',
      username: 'Jugador',
      initials: 'JP',
      avatarColor: '#E11D48',
    });
  }

  realMembers.slice(0, table.maxPlayers).forEach((member, idx) => {
    const isMe = Boolean(user ? member.userId === user.id : idx === 0);
    seats.push({
      seatIndex: idx,
      id: member.userId,
      userId: member.userId,
      name: member.username,
      initials: member.initials,
      avatarColor: member.avatarColor,
      isHuman: isMe,
      isRealPlayer: true,
      points: isMe ? humanStack : table.startingStack,
      currentBet: 0,
      totalBetInHand: 0,
      cards: [],
      folded: false,
      allIn: false,
      hasActedThisRound: false,
      lastActionLabel: null,
      isEliminated: false,
      hud: buildBaselineHud(member.userId, isMe, isMe ? user : null),
    });
  });

  if (table.allowBotFill !== false) {
    const remainingSlots = Math.max(0, Math.min(table.maxPlayers - seats.length, BOT_ROSTER.length));
    for (let i = 0; i < remainingSlots; i++) {
      const bot = BOT_ROSTER[(i + rotateOffset) % BOT_ROSTER.length];
      seats.push({
        seatIndex: seats.length,
        id: bot.id,
        name: bot.name,
        initials: bot.initials,
        avatarColor: bot.avatarColor,
        isHuman: false,
        isRealPlayer: false,
        points: table.startingStack,
        currentBet: 0,
        totalBetInHand: 0,
        cards: [],
        folded: false,
        allIn: false,
        hasActedThisRound: false,
        lastActionLabel: null,
        isEliminated: false,
        botStyle: bot.botStyle,
        hud: buildBaselineHud(bot.id, false),
      });
    }
  }

  return seats;
}

function createInitialGameState(table: PokerTableConfig, user: UserProfile | null): PokerGameState {
  const isTour = table.mode === 'torneo' || table.mode === 'spin_go';
  const schedule =
    table.blindSchedule ?? buildBlindSchedule(table.smallBlind, table.bigBlind, table.speedLabel ?? 'Turbo');
  const lvl1 = schedule[0] ?? {
    level: 1,
    smallBlind: table.smallBlind,
    bigBlind: table.bigBlind,
    ante: 0,
    handsDuration: 4,
  };

  const modeNote =
    table.mode === 'fast_fold'
      ? 'Modo Zoom Fast-Fold: al retirarte entras en una nueva mano al instante.'
      : table.mode === 'spin_go'
        ? `Spin & Go 3-Max (${table.spinMultiplier ?? 5}x) · Bote de ${
            table.prizePoolPoints?.toLocaleString('es-ES') ?? '5,000'
          } pts.`
        : isTour
          ? `Sit & Go Nivel 1 (${lvl1.smallBlind}/${lvl1.bigBlind} pts) · Eliminación directa.`
          : `Modalidad ${VARIANT_LABELS[table.variant]} · Estructura ${table.potStructure}.`;

  return {
    tableId: table.id,
    phase: 'waiting',
    handNumber: 0,
    pot: 0,
    potSlices: [],
    highestBet: 0,
    minRaiseDelta: lvl1.bigBlind,
    effectiveSmallBlind: lvl1.smallBlind,
    effectiveBigBlind: lvl1.bigBlind,
    dealerSeatIndex: 0,
    activeSeatIndex: null,
    deck: [],
    communityCards: [],
    seats: buildSeatsForTable(table, user),
    winnerIds: [],
    winningHandName: null,
    refereeRuling: `Árbitro 3D listo · ${modeNote}`,
    actionFeed: [
      {
        id: `init-msg-${table.id}`,
        playerName: 'Árbitro 3D',
        text: `Mesa verificada (${lvl1.smallBlind}/${lvl1.bigBlind} pts). Pulsa "Repartir Mano" para iniciar.`,
        phase: 'waiting',
        isReferee: true,
      },
    ],
    turnSecondsLeft: 25,
    humanPutPointsPreflop: false,
    humanRaisedPreflop: false,
    handStartHumanStack: getEffectiveStackForTable(table, user),
    commitmentHash: '',
    allInInsurance: null,
    pendingInsuranceRunout: false,
    pendingSqueezeCard: null,
    rabbitHuntRevealed: false,
    blindLevel: 1,
    ante: lvl1.ante,
    handsInCurrentLevel: 0,
    handsPerLevel: lvl1.handsDuration,
    eliminatedOrder: [],
    tournamentFinished: false,
    tournamentChampionId: null,
    tournamentPlacement: null,
    tournamentPayoutPoints: 0,
  };
}

function computeTier(leaguePoints: number): LeagueTier {
  if (leaguePoints >= 7000) return 'Sasori Legend';
  if (leaguePoints >= 4500) return 'Diamante';
  if (leaguePoints >= 2500) return 'Oro';
  if (leaguePoints >= 1200) return 'Plata';
  return 'Bronce';
}

function normalizeUserRecord(u: UserProfile): UserProfile {
  const seedMatch = SEED_COMMUNITY_USERS.find((s) => s.id === u.id);
  const role: UserRole =
    seedMatch && (seedMatch.id === 'user-admin-amijares' || seedMatch.id === 'user-admin-bunkerhub' || seedMatch.id === 'user-bunker-club')
      ? seedMatch.role
      : u.role === 'admin' || u.role === 'club_privado' || u.role === 'usuario_comun'
        ? u.role
        : seedMatch?.role ?? 'usuario_comun';
  const exempt =
    seedMatch?.id === 'user-bunker-club'
      ? true
      : Boolean(u.clubFeeExempt ?? seedMatch?.clubFeeExempt);
  return {
    ...u,
    password: '',
    passwordHash: u.passwordHash || seedMatch?.passwordHash,
    role,
    friendlyPoints:
      typeof u.friendlyPoints === 'number' && Number.isFinite(u.friendlyPoints)
        ? u.friendlyPoints
        : DEFAULT_FRIENDLY_POINTS,
    clubFeeExempt: exempt,
    clubSubscriptionStatus: exempt
      ? 'exempt'
      : u.clubSubscriptionStatus ?? (role === 'club_privado' ? 'pending' : 'none'),
    tierName: normalizeLeagueTier(u.tierName),
  };
}

export const PokerAppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<UserProfile[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_USERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as UserProfile[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const existingIds = new Set(parsed.map((u) => u.id));
          const additions = SEED_COMMUNITY_USERS.filter((u) => !existingIds.has(u.id));
          return [...parsed, ...additions].map(normalizeUserRecord);
        }
      }
    } catch {
      // ignore
    }
    return SEED_COMMUNITY_USERS.map(normalizeUserRecord);
  });

  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_SESSION_KEY);
    } catch {
      return null;
    }
  });

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) ?? null,
    [users, currentUserId]
  );

  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AppView>('table');
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);

  const [tables, setTables] = useState<PokerTableConfig[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_TABLES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PokerTableConfig[];
        // Merge in newly seeded modes (fast_fold, spin_go, club_privado, friendly) if missing from older localStorage
        const existingIds = new Set(parsed.map((t) => t.id));
        const additions = INITIAL_TABLES.filter((t) => !existingIds.has(t.id));
        return [...parsed, ...additions].map((t) => ({
          ...t,
          isFriendly: t.isFriendly ?? t.id === 'table-amistosa-amigos',
        }));
      }
    } catch {
      // ignore
    }
    return INITIAL_TABLES;
  });

  const [tournaments, setTournaments] = useState<TournamentItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_TOURNAMENTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as TournamentItem[];
        const existingIds = new Set(parsed.map((t) => t.id));
        const additions = INITIAL_TOURNAMENTS.filter((t) => !existingIds.has(t.id));
        const seedById = new Map(INITIAL_TOURNAMENTS.map((s) => [s.id, s]));
        const now = Date.now();
        const hydrated = parsed.map((t, idx) => {
          const seed = seedById.get(t.id);
          const isScheduled = t.isScheduled ?? seed?.isScheduled ?? false;
          let scheduledStartAt = t.scheduledStartAt ?? seed?.scheduledStartAt;
          if (isScheduled && t.status === 'Abierto' && (!scheduledStartAt || scheduledStartAt < now + 15_000)) {
            scheduledStartAt = now + (95 + idx * 65) * 1000;
          }
          return {
            ...t,
            isScheduled,
            scheduledStartAt,
            notifiedPreStart: t.status === 'Abierto' ? false : t.notifiedPreStart,
            notifiedImminent: t.status === 'Abierto' ? false : t.notifiedImminent,
            blindSchedule:
              t.blindSchedule ?? buildBlindSchedule(t.smallBlind, t.bigBlind, t.speedLabel ?? 'Turbo'),
            payoutDistribution: t.payoutDistribution ?? (t.maxPlayers <= 3 ? [100] : [65, 35]),
            speedLabel: t.speedLabel ?? 'Turbo',
          };
        });
        return [...hydrated, ...additions];
      }
    } catch {
      // ignore
    }
    return INITIAL_TOURNAMENTS;
  });

  const [tournamentClockNow, setTournamentClockNow] = useState<number>(() => Date.now());

  const [leagues, setLeagues] = useState<LeagueItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LEAGUES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LeagueItem[];
        return parsed.map((l) => ({
          ...l,
          tier: normalizeLeagueTier(l.tier),
        }));
      }
    } catch {
      // ignore
    }
    return INITIAL_LEAGUES;
  });

  const [privateClubs, setPrivateClubs] = useState<PrivateClub[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CLUBS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PrivateClub[];
        const seedById = new Map(INITIAL_PRIVATE_CLUBS.map((c) => [c.id, c]));
        const existingIds = new Set(parsed.map((c) => c.id));
        const additions = INITIAL_PRIVATE_CLUBS.filter((c) => !existingIds.has(c.id));
        return [...parsed, ...additions].map((c) => {
          const seed = seedById.get(c.id);
          if (seed && seed.id === 'club-bunker-oficial') {
            return {
              ...c,
              requiresPassword: seed.requiresPassword,
              accessPasswordHash: c.accessPasswordHash || seed.accessPasswordHash,
              monthlyFeeExempt: true,
            };
          }
          return c;
        });
      }
    } catch {
      // ignore
    }
    return INITIAL_PRIVATE_CLUBS;
  });

  const [activeSeasonMonth, setActiveSeasonMonth] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_SEASON_KEY) || getCurrentCalendarMonthKey();
    } catch {
      return getCurrentCalendarMonthKey();
    }
  });

  const [seasonRewards, setSeasonRewards] = useState<SeasonRewardRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SEASON_REWARDS_KEY);
      if (raw) return JSON.parse(raw) as SeasonRewardRecord[];
    } catch {
      // ignore
    }
    return [];
  });

  const [preferences, setPreferences] = useState<TablePreferences>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<TablePreferences>;
        return {
          ...DEFAULT_PREFERENCES,
          ...parsed,
          aiSpeechRate:
            typeof parsed.aiSpeechRate === 'number' && Number.isFinite(parsed.aiSpeechRate)
              ? parsed.aiSpeechRate
              : DEFAULT_PREFERENCES.aiSpeechRate,
          hapticsEnabled:
            typeof parsed.hapticsEnabled === 'boolean'
              ? parsed.hapticsEnabled
              : DEFAULT_PREFERENCES.hapticsEnabled,
          hotkeysEnabled:
            typeof parsed.hotkeysEnabled === 'boolean'
              ? parsed.hotkeysEnabled
              : DEFAULT_PREFERENCES.hotkeysEnabled,
          hotkeys: {
            ...DEFAULT_PREFERENCES.hotkeys,
            ...(parsed.hotkeys ?? {}),
          },
          casinoAmbienceEnabled:
            typeof parsed.casinoAmbienceEnabled === 'boolean'
              ? parsed.casinoAmbienceEnabled
              : DEFAULT_PREFERENCES.casinoAmbienceEnabled,
          casinoAmbienceVolume:
            typeof parsed.casinoAmbienceVolume === 'number' && Number.isFinite(parsed.casinoAmbienceVolume)
              ? parsed.casinoAmbienceVolume
              : DEFAULT_PREFERENCES.casinoAmbienceVolume,
          avatarCustomization: {
            ...DEFAULT_PREFERENCES.avatarCustomization,
            ...(parsed.avatarCustomization ?? {}),
          },
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_PREFERENCES;
  });

  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_JOURNAL_KEY);
      if (raw) return JSON.parse(raw) as JournalEntry[];
    } catch {
      // ignore
    }
    return INITIAL_JOURNAL_ENTRIES;
  });

  const [activeTableId, setActiveTableId] = useState<string>(() => INITIAL_TABLES[0].id);
  const [openTableIds, setOpenTableIds] = useState<string[]>(() => [INITIAL_TABLES[0].id]);
  const [sessionsMap, setSessionsMap] = useState<Record<string, PokerGameState>>(() => {
    const shared = loadSharedRoomStates();
    const normalizedShared: Record<string, PokerGameState> = {};
    for (const [tid, st] of Object.entries(shared)) {
      if (st && Array.isArray(st.seats)) {
        normalizedShared[tid] = {
          ...st,
          seats: normalizeSeatsForViewer(st.seats, currentUserId ?? undefined),
        };
      }
    }
    if (!normalizedShared[INITIAL_TABLES[0].id]) {
      normalizedShared[INITIAL_TABLES[0].id] = createInitialGameState(
        INITIAL_TABLES[0],
        currentUser ?? DEFAULT_DEMO_USER
      );
    }
    return normalizedShared;
  });
  const [spinGoPending, setSpinGoPending] = useState<SpinGoPendingModal | null>(null);
  const [chatByTable, setChatByTable] = useState<Record<string, TableChatMessage[]>>({});

  const activeTable = useMemo(
    () => tables.find((t) => t.id === activeTableId) ?? tables[0],
    [tables, activeTableId]
  );

  const gameState = useMemo(
    () => sessionsMap[activeTable.id] ?? createInitialGameState(activeTable, currentUser),
    [sessionsMap, activeTable, currentUser]
  );

  const [rivals, setRivals] = useState<LeaderboardEntry[]>(INITIAL_RIVAL_LEADERBOARD);
  const [remoteLeaderboard, setRemoteLeaderboard] = useState<LeaderboardEntry[] | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isMuted, setIsMuted] = useState(() => soundEngine.isMuted());

  const [eventClocks, setEventClocks] = useState<EventClockInstance[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_EVENT_CLOCKS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as EventClockInstance[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    const firstTour = INITIAL_TOURNAMENTS[0];
    const firstRows = getClockRowsForTournament(firstTour);
    return [
      {
        id: `tournament:${firstTour.id}`,
        targetType: 'tournament',
        targetId: firstTour.id,
        currentRowIndex: 0,
        secondsLeft: Math.max(60, (firstRows[0]?.durationMin ?? 15) * 60),
        totalElapsedSeconds: 0,
        isRunning: false,
        entriesCount: Math.max(1, firstTour.registeredCount),
        activePlayersCount: Math.max(1, firstTour.registeredCount),
        rebuysCount: 0,
        addonsCount: 0,
        knockoutsCount: 0,
      },
    ];
  });

  const [focusedClockId, setFocusedClockId] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_EVENT_CLOCKS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as EventClockInstance[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed[0].id;
      }
    } catch {
      // ignore
    }
    return `tournament:${INITIAL_TOURNAMENTS[0].id}`;
  });
  const [clockAudioMuted, setClockAudioMuted] = useState<boolean>(false);

  const [friends, setFriends] = useState<FriendConnection[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FRIENDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FriendConnection[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'friend-seed-demo-valeria',
        requesterId: 'user-demo-pro',
        requesterName: 'Alex Mercer',
        requesterInitials: 'AM',
        requesterColor: '#E11D48',
        recipientId: 'user-valeria-vip',
        recipientName: 'Valeria Ortiz',
        recipientInitials: 'VO',
        recipientColor: '#DB2777',
        status: 'accepted',
        createdAt: new Date(Date.now() - 86400_000).toISOString(),
        updatedAt: new Date(Date.now() - 86400_000).toISOString(),
      },
    ];
  });

  const [directMessages, setDirectMessages] = useState<DirectMessage[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_DMS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DirectMessage[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'dm-seed-1',
        senderId: 'user-valeria-vip',
        senderName: 'Valeria Ortiz',
        senderInitials: 'VO',
        senderColor: '#DB2777',
        recipientId: 'user-demo-pro',
        text: '¿Listo para una mesa privada o el torneo nocturno hoy?',
        readByRecipient: false,
        createdAt: new Date(Date.now() - 1800_000).toISOString(),
      },
    ];
  });

  const [gameInvites, setGameInvites] = useState<GameInvite[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_INVITES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GameInvite[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [liveStreams, setLiveStreams] = useState<LiveStreamSession[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_STREAMS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LiveStreamSession[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [remoteDirectoryProfiles, setRemoteDirectoryProfiles] = useState<PlayerSearchItem[]>([]);
  const [showFriendsModal, setShowFriendsModal] = useState(false);
  const [friendsModalTab, setFriendsModalTab] = useState<'friends' | 'messages' | 'requests' | 'search'>('friends');
  const [activeDmPeerId, setActiveDmPeerId] = useState<string | null>(null);
  const [activeStreamId, setActiveStreamId] = useState<string | null>(null);
  const [isStreamHubOpen, setIsStreamHubOpen] = useState(false);
  const [streamHubTab, setStreamHubTab] = useState<'market' | 'my_games' | 'viewer'>('market');
  const [preselectedStreamTarget, setPreselectedStreamTarget] = useState<{
    targetType: 'table' | 'tournament';
    targetId: string;
  } | null>(null);
  const [unlockedStreamIds, setUnlockedStreamIds] = useState<string[]>([]);
  const pendingStreamInviteRef = useRef<string | null>(extractStreamParamFromUrl());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
    } catch {
      // ignore
    }
  }, [users]);

  useEffect(() => {
    try {
      if (currentUserId) localStorage.setItem(STORAGE_SESSION_KEY, currentUserId);
      else localStorage.removeItem(STORAGE_SESSION_KEY);
    } catch {
      // ignore
    }
  }, [currentUserId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TABLES_KEY, JSON.stringify(tables));
    } catch {
      // ignore
    }
  }, [tables]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TOURNAMENTS_KEY, JSON.stringify(tournaments));
    } catch {
      // ignore
    }
  }, [tournaments]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LEAGUES_KEY, JSON.stringify(leagues));
    } catch {
      // ignore
    }
  }, [leagues]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CLUBS_KEY, JSON.stringify(privateClubs));
    } catch {
      // ignore
    }
  }, [privateClubs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SEASON_KEY, activeSeasonMonth);
    } catch {
      // ignore
    }
  }, [activeSeasonMonth]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SEASON_REWARDS_KEY, JSON.stringify(seasonRewards));
    } catch {
      // ignore
    }
  }, [seasonRewards]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EVENT_CLOCKS_KEY, JSON.stringify(eventClocks));
    } catch {
      // ignore
    }
  }, [eventClocks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // ignore
    }
  }, [preferences]);

  // Keep Web Audio VIP casino ambience (crowd murmur + distant chip clinks) synced safely after user gesture
  useEffect(() => {
    const shouldPlay = Boolean(currentUserId) && !isMuted && preferences.casinoAmbienceEnabled;
    const vol = preferences.casinoAmbienceVolume ?? 0.65;

    const unlock = () => {
      soundEngine.unlockAndSyncAmbience(shouldPlay, vol);
    };

    if (!shouldPlay) {
      soundEngine.setAmbienceEnabled(false);
      return;
    }

    soundEngine.setAmbienceVolume(vol);
    soundEngine.setAmbienceEnabled(true);

    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [currentUserId, isMuted, preferences.casinoAmbienceEnabled, preferences.casinoAmbienceVolume]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_JOURNAL_KEY, JSON.stringify(journalEntries));
    } catch {
      // ignore
    }
  }, [journalEntries]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FRIENDS_KEY, JSON.stringify(friends));
    } catch {
      // ignore
    }
  }, [friends]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DMS_KEY, JSON.stringify(directMessages.slice(-250)));
    } catch {
      // ignore
    }
  }, [directMessages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_INVITES_KEY, JSON.stringify(gameInvites.slice(0, 80)));
    } catch {
      // ignore
    }
  }, [gameInvites]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STREAMS_KEY, JSON.stringify(liveStreams.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [liveStreams]);

  // Initialize Supabase client & hydrate + subscribe Realtime inside PokerAppProvider
  const supabaseClient = useMemo(() => initSupabaseClient(), []);

  useEffect(() => {
    if (!supabaseClient) return;
    let active = true;

    const refreshLeaderboard = () => {
      fetchLeaderboardFromSupabase(supabaseClient).then((rows) => {
        if (active && rows && rows.length > 0) {
          setRemoteLeaderboard(rows);
        }
      });
      fetchDirectoryProfilesFromSupabase(supabaseClient).then((dirRows) => {
        if (active && dirRows) {
          setRemoteDirectoryProfiles(dirRows);
        }
      });
    };

    const refreshSocialState = () => {
      const uid = currentUserRef.current?.id;
      fetchSocialSnapshotFromSupabase(uid, supabaseClient).then((soc) => {
        if (!active || !soc) return;
        if (soc.friends) {
          setFriends((prev) => {
            const byId = new Map(prev.map((f) => [f.id, f]));
            for (const f of soc.friends!) byId.set(f.id, f);
            return Array.from(byId.values());
          });
        }
        if (soc.directMessages) {
          setDirectMessages((prev) => {
            const byId = new Map(prev.map((m) => [m.id, m]));
            for (const m of soc.directMessages!) byId.set(m.id, m);
            return Array.from(byId.values())
              .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
              .slice(-250);
          });
        }
        if (soc.gameInvites) {
          setGameInvites((prev) => {
            const byId = new Map(prev.map((inv) => [inv.id, inv]));
            for (const inv of soc.gameInvites!) byId.set(inv.id, inv);
            return Array.from(byId.values())
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .slice(0, 80);
          });
        }
        if (soc.liveStreams) {
          setLiveStreams((prev) => {
            const byId = new Map(prev.map((s) => [s.id, s]));
            for (const s of soc.liveStreams!) byId.set(s.id, s);
            return Array.from(byId.values()).sort(
              (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
            );
          });
        }
      });
    };

    const refreshSharedCatalogs = () => {
      fetchAppSnapshotFromSupabase(supabaseClient).then((snap) => {
        if (!active || !snap) return;
        if (snap.tables) {
          setTables((prev) => {
            const seedIds = new Set(INITIAL_TABLES.map((t) => t.id));
            const remoteIds = new Set(snap.tables!.map((t) => t.id));
            const localUnsynced = prev.filter((t) => seedIds.has(t.id) && !remoteIds.has(t.id));
            return [...snap.tables!, ...localUnsynced];
          });
        }
        if (snap.tournaments) {
          const uid = currentUserRef.current?.id;
          setTournaments(
            snap.tournaments.map((t) => ({
              ...t,
              joinedByUser: uid ? Boolean(t.registeredUsers?.some((m) => m.userId === uid)) : false,
            }))
          );
        }
        if (snap.leagues) setLeagues(snap.leagues);
        if (snap.clubs) setPrivateClubs(snap.clubs);
        if (snap.clocks) {
          setEventClocks(snap.clocks);
          setFocusedClockId((cur) => cur ?? snap.clocks![0]?.id ?? null);
        }
        if (snap.roomStates) {
          const viewerId = currentUserRef.current?.id;
          setSessionsMap((prev) => {
            const merged = { ...prev };
            for (const [tid, st] of Object.entries(snap.roomStates!)) {
              if (!dirtySyncTablesRef.current.has(tid) && st && Array.isArray(st.seats)) {
                merged[tid] = {
                  ...st,
                  seats: normalizeSeatsForViewer(st.seats, viewerId),
                };
              }
            }
            return merged;
          });
        }
      });
    };

    refreshLeaderboard();
    refreshSharedCatalogs();
    refreshSocialState();

    const unsubscribe = subscribeToPokerRealtime(supabaseClient, {
      onProfilesChange: refreshLeaderboard,
      onHandsChange: refreshLeaderboard,
      onTablesChange: refreshSharedCatalogs,
      onTournamentsChange: refreshSharedCatalogs,
      onLeaguesChange: refreshSharedCatalogs,
      onClubsChange: refreshSharedCatalogs,
      onClocksChange: refreshSharedCatalogs,
      onRoomStatesChange: refreshSharedCatalogs,
      onFriendshipsChange: refreshSocialState,
      onDirectMessagesChange: refreshSocialState,
      onGameInvitesChange: refreshSocialState,
      onLiveStreamsChange: refreshSocialState,
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [supabaseClient]);

  // Hydrate private user preferences, journal entries, and season rewards on user switch
  useEffect(() => {
    if (!supabaseClient || !currentUserId) return;
    let active = true;
    fetchUserPrivateSnapshotFromSupabase(currentUserId, supabaseClient).then((snap) => {
      if (!active || !snap) return;
      if (snap.preferences) {
        setPreferences((prev) => ({
          ...prev,
          ...snap.preferences,
          hotkeys: {
            ...prev.hotkeys,
            ...(snap.preferences?.hotkeys ?? {}),
          },
          avatarCustomization: {
            ...prev.avatarCustomization,
            ...(snap.preferences?.avatarCustomization ?? {}),
          },
        }));
      }
      if (snap.journalEntries) setJournalEntries(snap.journalEntries);
      if (snap.seasonRewards) setSeasonRewards(snap.seasonRewards);
    });
    return () => {
      active = false;
    };
  }, [supabaseClient, currentUserId]);

  const pushNotification = useCallback(
    (title: string, message: string, type: AppNotification['type'] = 'info') => {
      const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setNotifications((prev) => [{ id, title, message, type, createdAt: Date.now() }, ...prev].slice(0, 4));
      if (type !== 'info') {
        soundEngine.playNotification();
      }
      setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }, 4600);
    },
    []
  );

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const toggleMute = useCallback(() => {
    const next = !soundEngine.isMuted();
    soundEngine.setMuted(next);
    setIsMuted(next);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const updatePreferences = useCallback((patch: Partial<TablePreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      const uid = currentUserRef.current?.id;
      if (uid) void syncPreferencesToSupabase(uid, next);
      return next;
    });
  }, []);

  const login = useCallback(
    async (identifier: string, password: string): Promise<boolean> => {
      setIsAuthLoading(true);
      setAuthError(null);
      await new Promise((r) => setTimeout(r, 240));
      const clean = identifier.trim();
      const cleanLower = clean.toLowerCase();
      if (!clean || !password) {
        setAuthError('Introduce tu usuario o correo electrónico y contraseña.');
        setIsAuthLoading(false);
        return false;
      }

      let found = users.find(
        (u) => u.email.toLowerCase() === cleanLower || u.username.toLowerCase() === cleanLower
      );
      const candidateHash = await hashPasswordSha256(password);

      let authenticatedUser: UserProfile | null = null;
      if (found) {
        const hashMatches = Boolean(found.passwordHash && found.passwordHash === candidateHash);
        const legacyPlainMatches = Boolean(!found.passwordHash && found.password && found.password === password);
        if (hashMatches || legacyPlainMatches) {
          authenticatedUser = { ...found, password: '', passwordHash: found.passwordHash || candidateHash };
        }
      }

      if (!authenticatedUser) {
        const remoteProfile = await loginUserInSupabase(clean, password);
        if (remoteProfile) {
          authenticatedUser = normalizeUserRecord(remoteProfile);
          setUsers((prev) => [
            authenticatedUser!,
            ...prev.filter((u) => u.id !== authenticatedUser!.id),
          ]);
        }
      }

      if (!authenticatedUser) {
        setAuthError('Credenciales incorrectas. Verifica tu usuario/correo y contraseña.');
        setIsAuthLoading(false);
        return false;
      }

      setCurrentUserId(authenticatedUser.id);
      setIsAuthLoading(false);
      soundEngine.playNotification();
      pushNotification(
        'Sesión iniciada',
        `Bienvenido a la mesa, ${authenticatedUser.username}.`,
        'success'
      );
      return true;
    },
    [users, pushNotification]
  );

  const register = useCallback(
    async (
      username: string,
      email: string,
      password: string,
      avatarColor?: string,
      role: 'usuario_comun' | 'club_privado' = 'usuario_comun',
      payNowWithPoints = false
    ): Promise<boolean> => {
      setIsAuthLoading(true);
      setAuthError(null);
      await new Promise((r) => setTimeout(r, 320));

      const cleanName = username.trim();
      const cleanEmail = email.trim().toLowerCase();

      if (cleanName.length < 3) {
        setAuthError('El nombre de jugador debe tener al menos 3 caracteres.');
        setIsAuthLoading(false);
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setAuthError('Introduce un correo electrónico válido.');
        setIsAuthLoading(false);
        return false;
      }
      if (password.length < 6) {
        setAuthError('La contraseña debe tener al menos 6 caracteres.');
        setIsAuthLoading(false);
        return false;
      }
      if (
        users.some(
          (u) =>
            u.email.toLowerCase() === cleanEmail || u.username.toLowerCase() === cleanName.toLowerCase()
        )
      ) {
        setAuthError('Ya existe una cuenta registrada con este usuario o correo.');
        setIsAuthLoading(false);
        return false;
      }

      const safeRole: 'usuario_comun' | 'club_privado' =
        role === 'club_privado' ? 'club_privado' : 'usuario_comun';
      const passwordHash = await hashPasswordSha256(password);
      const initialRealPoints = 15000;
      const activateNow = safeRole === 'club_privado' && payNowWithPoints;
      const nextRealPoints = activateNow
        ? initialRealPoints - CLUB_PRIVADO_MONTHLY_FEE_POINTS
        : initialRealPoints;
      const paidUntil = activateNow
        ? new Date(Date.now() + 30 * 86400_000).toISOString()
        : undefined;

      const userId = `user-${Date.now()}`;
      const newUser: UserProfile = {
        id: userId,
        username: cleanName,
        email: cleanEmail,
        password: '',
        passwordHash,
        role: safeRole,
        friendlyPoints: DEFAULT_FRIENDLY_POINTS,
        clubFeeExempt: false,
        clubSubscriptionStatus:
          safeRole === 'club_privado' ? (activateNow ? 'active' : 'pending') : 'none',
        clubSubscriptionMethod: activateNow ? 'points' : undefined,
        clubSubscriptionPaidUntil: paidUntil,
        avatarColor: avatarColor ?? AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
        avatarInitials: makeInitials(cleanName),
        pointsBalance: nextRealPoints,
        leaguePoints: 1200,
        quickPoints: 600,
        tournamentPoints: 600,
        tierName: 'Plata',
        xp: 100,
        createdAt: new Date().toISOString().slice(0, 10),
        stats: {
          handsPlayed: 0,
          handsWon: 0,
          showdownsReached: 0,
          showdownsWon: 0,
          vpipHands: 0,
          pfrHands: 0,
          aggressiveActions: 0,
          passiveActions: 0,
          biggestPotWon: 0,
          bestHandName: 'Sin registro',
          bestHandScore: 0,
          tournamentsPlayed: 0,
          tournamentsWon: 0,
          currentWinStreak: 0,
          bestWinStreak: 0,
          quickHandsPlayed: 0,
          quickHandsWon: 0,
          tournamentHandsPlayed: 0,
          tournamentHandsWon: 0,
          pointsHistory: [{ hand: 0, balance: nextRealPoints, mode: 'mesa_libre' }],
          recentHands: [],
          sessionHistory: [],
        },
      };

      setUsers((prev) => [...prev, newUser]);
      setCurrentUserId(newUser.id);
      setIsAuthLoading(false);
      void syncProfileToSupabase(newUser);
      if (activateNow && paidUntil) {
        const payment: ClubSubscriptionPayment = {
          id: `sub-${Date.now()}`,
          userId: newUser.id,
          paymentMethod: 'points',
          amountPoints: CLUB_PRIVADO_MONTHLY_FEE_POINTS,
          amountUsd: 0,
          periodMonths: 1,
          status: 'completed',
          paidUntil,
          createdAt: new Date().toISOString(),
        };
        void insertClubSubscriptionToSupabase(payment);
      }
      soundEngine.playWin();
      pushNotification(
        'Cuenta creada',
        safeRole === 'club_privado'
          ? activateNow
            ? `Club Privado activado (${nextRealPoints.toLocaleString('es-ES')} pts reales) + 20,000 pts amistosos.`
            : 'Cuenta Club Privado creada. Activa tu cuota mensual en Clubes o Perfil para organizar torneos y clubes.'
          : 'Recibiste 15,000 pts reales y 20,000 pts amistosos para jugar con amigos.',
        'success'
      );
      return true;
    },
    [users, pushNotification]
  );

  const loginDemo = useCallback(async () => {
    setIsAuthLoading(true);
    setAuthError(null);
    await new Promise((r) => setTimeout(r, 220));
    const demoExists = users.find((u) => u.id === DEFAULT_DEMO_USER.id);
    if (!demoExists) {
      setUsers((prev) => [normalizeUserRecord(DEFAULT_DEMO_USER), ...prev]);
    }
    setCurrentUserId(DEFAULT_DEMO_USER.id);
    setIsAuthLoading(false);
    soundEngine.playNotification();
    pushNotification(
      'Acceso Jugador Demo',
      'Ingresaste como Alex Mercer (24,500 pts reales · 20,000 pts amistosos).',
      'success'
    );
  }, [users, pushNotification]);

  const logout = useCallback(() => {
    setCurrentUserId(null);
    setActiveView('table');
  }, []);

  const updateProfile = useCallback(
    (username: string, avatarColor: string) => {
      if (!currentUserId) return;
      const cleanName = username.trim();
      if (cleanName.length < 3) return;
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== currentUserId) return u;
          const updated = {
            ...u,
            username: cleanName,
            avatarColor,
            avatarInitials: makeInitials(cleanName),
          };
          void syncProfileToSupabase(updated);
          return updated;
        })
      );
      pushNotification('Perfil actualizado', 'Tus datos de jugador se guardaron correctamente.', 'success');
    },
    [currentUserId, pushNotification]
  );

  const rechargePracticePoints = useCallback(() => {
    if (!currentUserId) return;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== currentUserId) return u;
        const nextBalance = Math.max(u.pointsBalance, 0) + 10000;
        const updated: UserProfile = {
          ...u,
          pointsBalance: nextBalance,
          stats: {
            ...u.stats,
            pointsHistory: [
              ...u.stats.pointsHistory.slice(-29),
              { hand: u.stats.handsPlayed, balance: nextBalance, mode: 'mesa_libre' },
            ],
          },
        };
        void syncProfileToSupabase(updated);
        return updated;
      })
    );
    soundEngine.playChipStack();
    pushNotification('Recarga de Puntos Reales', '+10,000 puntos reales añadidos a tu reserva.', 'success');
  }, [currentUserId, pushNotification]);

  const resetFriendlyPoints = useCallback(() => {
    if (!currentUserId) return;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== currentUserId) return u;
        const updated: UserProfile = {
          ...u,
          friendlyPoints: DEFAULT_FRIENDLY_POINTS,
        };
        void syncProfileToSupabase(updated);
        return updated;
      })
    );
    soundEngine.playChipStack();
    pushNotification(
      'Puntos Amistosos Restablecidos',
      `Saldo amistoso restaurado a ${DEFAULT_FRIENDLY_POINTS.toLocaleString('es-ES')} pts (sin afectar tus puntos reales).`,
      'info'
    );
  }, [currentUserId, pushNotification]);

  const payClubMonthlyFee = useCallback(
    async (method: ClubPaymentMethod, referenceCode?: string): Promise<boolean> => {
      const user = currentUserRef.current;
      if (!user) return false;
      if (user.role !== 'club_privado' && user.role !== 'admin') {
        pushNotification('Rol requerido', 'Solo las cuentas Club Privado pagan cuota mensual.', 'warning');
        return false;
      }
      if (isClubFeeExemptUser(user)) {
        pushNotification(
          'Cuenta Exenta',
          `${user.username} está exento de pagar cuota mensual de Club Privado.`,
          'info'
        );
        return true;
      }
      if (method === 'points' && user.pointsBalance < CLUB_PRIVADO_MONTHLY_FEE_POINTS) {
        pushNotification(
          'Puntos reales insuficientes',
          `Necesitas ${CLUB_PRIVADO_MONTHLY_FEE_POINTS.toLocaleString('es-ES')} pts reales para pagar la cuota mensual o selecciona pago con dinero real ($${CLUB_PRIVADO_MONTHLY_FEE_USD} USD).`,
          'error'
        );
        return false;
      }

      const paidUntil = new Date(Date.now() + 30 * 86400_000).toISOString();
      const ref =
        referenceCode?.trim() ||
        (method === 'real_money'
          ? `USD-${Date.now().toString(36).toUpperCase()}`
          : `PTS-${Date.now().toString(36).toUpperCase()}`);

      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== user.id) return u;
          const nextReal =
            method === 'points'
              ? Math.max(0, u.pointsBalance - CLUB_PRIVADO_MONTHLY_FEE_POINTS)
              : u.pointsBalance;
          const updated: UserProfile = {
            ...u,
            pointsBalance: nextReal,
            clubSubscriptionStatus: 'active',
            clubSubscriptionMethod: method,
            clubSubscriptionPaidUntil: paidUntil,
            stats: {
              ...u.stats,
              pointsHistory:
                method === 'points'
                  ? [
                      ...u.stats.pointsHistory.slice(-29),
                      { hand: u.stats.handsPlayed, balance: nextReal, mode: 'club_privado' },
                    ]
                  : u.stats.pointsHistory,
            },
          };
          void syncProfileToSupabase(updated);
          return updated;
        })
      );

      const payment: ClubSubscriptionPayment = {
        id: `csub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: user.id,
        paymentMethod: method === 'real_money' ? 'real_money' : 'points',
        amountPoints: method === 'points' ? CLUB_PRIVADO_MONTHLY_FEE_POINTS : 0,
        amountUsd: method === 'real_money' ? CLUB_PRIVADO_MONTHLY_FEE_USD : 0,
        periodMonths: 1,
        status: 'completed',
        referenceCode: ref,
        paidUntil,
        createdAt: new Date().toISOString(),
      };
      void insertClubSubscriptionToSupabase(payment);

      soundEngine.playWin();
      pushNotification(
        'Cuota Mensual Club Privado Activa',
        method === 'points'
          ? `Pagados ${CLUB_PRIVADO_MONTHLY_FEE_POINTS.toLocaleString('es-ES')} pts reales. Membresía activa por 30 días.`
          : `Pago en dinero real ($${CLUB_PRIVADO_MONTHLY_FEE_USD} USD · Ref ${ref}) confirmado por 30 días.`,
        'success'
      );
      return true;
    },
    [pushNotification]
  );

  const adminUpdateUserAccount = useCallback(
    (
      targetUserId: string,
      patch: {
        role?: UserRole;
        clubFeeExempt?: boolean;
        clubSubscriptionStatus?: UserProfile['clubSubscriptionStatus'];
        resetFriendlyPoints?: boolean;
      }
    ) => {
      const actor = currentUserRef.current;
      if (!actor || actor.role !== 'admin') {
        pushNotification('Acceso Denegado', 'Solo los administradores pueden modificar roles y exenciones.', 'error');
        return;
      }
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== targetUserId) return u;
          const nextRole = patch.role ?? u.role;
          const nextExempt = patch.clubFeeExempt !== undefined ? patch.clubFeeExempt : Boolean(u.clubFeeExempt);
          const nextSubStatus = nextExempt
            ? 'exempt'
            : patch.clubSubscriptionStatus ??
              (nextRole === 'club_privado'
                ? u.clubSubscriptionStatus === 'active'
                  ? 'active'
                  : 'pending'
                : 'none');
          const updated: UserProfile = {
            ...u,
            role: nextRole,
            clubFeeExempt: nextExempt,
            clubSubscriptionStatus: nextSubStatus,
            friendlyPoints: patch.resetFriendlyPoints ? DEFAULT_FRIENDLY_POINTS : u.friendlyPoints,
          };
          void syncProfileToSupabase(updated);
          return updated;
        })
      );
      soundEngine.playNotification();
      pushNotification('Cuenta Actualizada (Admin)', 'Permisos y estado de cuenta actualizados.', 'success');
    },
    [pushNotification]
  );

  // Keep human seat identity synced across open tables for the current viewer
  useEffect(() => {
    if (!currentUser) return;
    setSessionsMap((prevMap) => {
      const nextMap: Record<string, PokerGameState> = {};
      for (const [tid, st] of Object.entries(prevMap)) {
        const tbl = tables.find((t) => t.id === tid) ?? INITIAL_TABLES[0];
        const hasMySeat = st.seats.some((s) => (s.userId ?? s.id) === currentUser.id);
        nextMap[tid] = {
          ...st,
          seats: st.seats.map((s) => {
            const seatUid = s.userId ?? s.id;
            const isMe = hasMySeat ? seatUid === currentUser.id : s.isHuman;
            if (isMe) {
              return {
                ...s,
                id: currentUser.id,
                userId: currentUser.id,
                name: currentUser.username,
                initials: currentUser.avatarInitials,
                avatarColor: currentUser.avatarColor,
                isHuman: true,
                isRealPlayer: true,
                hud: buildBaselineHud(currentUser.id, true, currentUser),
                points:
                  st.phase === 'waiting'
                    ? getEffectiveStackForTable(tbl, currentUser)
                    : s.points,
              };
            }
            return {
              ...s,
              isHuman: false,
            };
          }),
        };
      }
      return nextMap;
    });
  }, [currentUser, tables]);

  const tablesRef = useRef(tables);
  tablesRef.current = tables;
  const activeTableRef = useRef(activeTable);
  activeTableRef.current = activeTable;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const leaguesRef = useRef(leagues);
  leaguesRef.current = leagues;
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;
  const sessionsMapRef = useRef(sessionsMap);
  sessionsMapRef.current = sessionsMap;
  const syncBusRef = useRef<MultiplayerSyncBus | null>(null);
  const dirtySyncTablesRef = useRef<Set<string>>(new Set());
  const recordedRemoteHandsRef = useRef<Set<string>>(new Set());
  const pendingRoomInviteRef = useRef<string | null>(extractRoomParamFromUrl());

  const recordCompletedHand = useCallback(
    (
      table: PokerTableConfig,
      finalState: PokerGameState,
      humanSeatBeforeBetting: number,
      humanSeatAfter: TableSeat | undefined,
      winners: TableSeat[],
      handName: string,
      reachedShowdown: boolean,
      bountyEarned: number = 0,
      insuranceRefund: number = 0
    ) => {
      const user = currentUserRef.current;
      if (!user || !humanSeatAfter) return;

      const isFriendlyMatch = Boolean(table.isFriendly);
      const isTourMode = table.mode === 'torneo' || table.mode === 'spin_go';
      const humanWon = winners.some((w) => w.id === user.id);
      const isSplit = winners.length > 1 && humanWon;
      let deltaPoints = humanSeatAfter.points - humanSeatBeforeBetting + bountyEarned + insuranceRefund;

      // Bubble Protection in tournaments: if human busts with 0 points, refund entry points once!
      let bubbleRefundApplied = false;
      if (isTourMode && !isFriendlyMatch && table.bubbleProtection && humanSeatAfter.points === 0 && !humanWon) {
        deltaPoints += table.entryPoints;
        bubbleRefundApplied = true;
      }

      // Friendly matches ONLY adjust friendlyPoints and NEVER affect real points or competitive league points!
      const reserveDelta = isFriendlyMatch
        ? 0
        : isTourMode
          ? bountyEarned + insuranceRefund + (bubbleRefundApplied ? table.entryPoints : 0)
          : deltaPoints;
      const newBalance = Math.max(0, user.pointsBalance + reserveDelta);
      const newFriendlyPoints = isFriendlyMatch
        ? Math.max(0, (user.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS) + deltaPoints)
        : user.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS;

      const evalHuman =
        humanSeatAfter.cards.length >= 2 && finalState.communityCards.length >= 3
          ? evaluateBestHand(humanSeatAfter.cards, finalState.communityCards, table.variant)
          : null;

      const result: HandResultType = isSplit
        ? 'empate'
        : humanWon || deltaPoints > 0
          ? 'ganador'
          : 'perdedor';

      const potBreakdownLabel = isFriendlyMatch
        ? `Mesa Amistosa · Bote (${finalState.pot.toLocaleString('es-ES')} pts amistosos)`
        : finalState.potSlices.length > 1
          ? `${finalState.potSlices.length} botes (${finalState.potSlices.map((s) => `${s.label}: ${s.amount}`).join(' · ')})`
          : `Bote Principal (${finalState.pot.toLocaleString('es-ES')} pts)`;

      const record: HandRecord = {
        id: `hand-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        handNumber: finalState.handNumber,
        timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
        tableName: isFriendlyMatch ? `${table.name} (Amistosa)` : table.name,
        variant: table.variant,
        mode: table.mode,
        holeCards: humanSeatAfter.cards,
        communityCards: finalState.communityCards,
        handName: evalHuman ? evalHuman.name : humanSeatAfter.folded ? 'Retirada' : handName,
        potPoints: finalState.pot,
        deltaPoints,
        won: humanWon,
        result,
        winnerName: winners.map((w) => w.name).join(' y '),
        potBreakdownLabel,
        actions: [...finalState.actionFeed].reverse(),
      };

      const matchedLeague = leaguesRef.current.find((l) => l.name === table.leagueName);
      const multiplier = matchedLeague?.multiplier ?? 1.0;

      const isTournament = table.mode === 'torneo' || table.mode === 'spin_go';
      const baseDelta = isFriendlyMatch
        ? 0
        : humanWon
          ? Math.round(55 * multiplier)
          : deltaPoints >= 0
            ? 12
            : -14;
      const quickDelta = isTournament ? 0 : baseDelta;
      const tourDelta = isTournament ? Math.round(baseDelta * 1.35) : 0;

      const linkedTournament = table.id.startsWith('tour-table-')
        ? tournamentsRef.current.find((t) => `tour-table-${t.id}` === table.id)
        : undefined;
      const resolvedTourFormat: TournamentFormat | null = isTournament
        ? linkedTournament?.format ??
          (table.mode === 'spin_go'
            ? 'Spin & Go 3-Max'
            : (table.createdBy as TournamentFormat))
        : null;

      setUsers((prevUsers) =>
        prevUsers.map((u) => {
          if (u.id !== user.id) return u;
          const nextHands = u.stats.handsPlayed + 1;
          const nextQuickPts = isFriendlyMatch ? u.quickPoints : Math.max(200, u.quickPoints + quickDelta);
          const nextTourPts = isFriendlyMatch ? u.tournamentPoints : Math.max(200, u.tournamentPoints + tourDelta);
          const nextLeaguePts = isFriendlyMatch ? u.leaguePoints : nextQuickPts + nextTourPts;
          const baseWeekly = u.stats.weeklyPoints ?? Math.round(u.leaguePoints * 0.34);
          const nextWeeklyPts = isFriendlyMatch
            ? baseWeekly
            : Math.max(100, baseWeekly + quickDelta + tourDelta);
          const nextFormatMap = { ...(u.stats.tournamentPointsByFormat ?? {}) };
          if (!isFriendlyMatch && isTournament && resolvedTourFormat) {
            nextFormatMap[resolvedTourFormat] = Math.max(
              0,
              (nextFormatMap[resolvedTourFormat] ?? 0) + Math.max(10, tourDelta)
            );
          }

          const nextStreak = isFriendlyMatch ? u.stats.currentWinStreak : humanWon ? u.stats.currentWinStreak + 1 : 0;
          const nextBestStreak = Math.max(u.stats.bestWinStreak, nextStreak);

          const nextBestScore =
            !isFriendlyMatch && evalHuman && evalHuman.score > u.stats.bestHandScore
              ? evalHuman.score
              : u.stats.bestHandScore;
          const nextBestName =
            !isFriendlyMatch && evalHuman && evalHuman.score > u.stats.bestHandScore
              ? evalHuman.name
              : u.stats.bestHandName;

          const updated: UserProfile = {
            ...u,
            pointsBalance: newBalance,
            friendlyPoints: newFriendlyPoints,
            quickPoints: nextQuickPts,
            tournamentPoints: nextTourPts,
            leaguePoints: nextLeaguePts,
            tierName: computeTier(nextLeaguePts),
            xp: (u.xp ?? 400) + (isFriendlyMatch ? 5 : humanWon ? 45 : 15),
            stats: {
              ...u.stats,
              handsPlayed: nextHands,
              handsWon: u.stats.handsWon + (humanWon ? 1 : 0),
              showdownsReached: u.stats.showdownsReached + (reachedShowdown && !humanSeatAfter.folded ? 1 : 0),
              showdownsWon: u.stats.showdownsWon + (reachedShowdown && humanWon ? 1 : 0),
              vpipHands: u.stats.vpipHands + (finalState.humanPutPointsPreflop ? 1 : 0),
              pfrHands: u.stats.pfrHands + (finalState.humanRaisedPreflop ? 1 : 0),
              biggestPotWon:
                !isFriendlyMatch && humanWon
                  ? Math.max(u.stats.biggestPotWon, finalState.pot)
                  : u.stats.biggestPotWon,
              bestHandName: nextBestName,
              bestHandScore: nextBestScore,
              currentWinStreak: nextStreak,
              bestWinStreak: nextBestStreak,
              quickHandsPlayed: u.stats.quickHandsPlayed + (isTournament ? 0 : 1),
              quickHandsWon: u.stats.quickHandsWon + (!isTournament && humanWon ? 1 : 0),
              tournamentHandsPlayed: u.stats.tournamentHandsPlayed + (isTournament ? 1 : 0),
              tournamentHandsWon: u.stats.tournamentHandsWon + (isTournament && humanWon ? 1 : 0),
              weeklyPoints: nextWeeklyPts,
              tournamentPointsByFormat: nextFormatMap,
              tournamentsWon:
                u.stats.tournamentsWon +
                (!isFriendlyMatch &&
                isTournament &&
                humanWon &&
                finalState.seats.filter((s) => !s.isHuman && s.points === 0).length >= 1
                  ? 1
                  : 0),
              pointsHistory: isFriendlyMatch
                ? u.stats.pointsHistory
                : [
                    ...u.stats.pointsHistory.slice(-29),
                    { hand: nextHands, balance: newBalance, mode: table.mode },
                  ],
              recentHands: [record, ...u.stats.recentHands].slice(0, 25),
              sessionHistory: isFriendlyMatch
                ? u.stats.sessionHistory
                : (() => {
                    const now = new Date();
                    const dayKey = now.toISOString().slice(0, 10);
                    const dateLabel = now.toLocaleDateString('es-ES', {
                      day: '2-digit',
                      month: 'short',
                    });
                    const sessionId = `sess-${dayKey}-${table.mode}`;
                    const existing = [...(u.stats.sessionHistory ?? [])];
                    const idx = existing.findIndex((s) => s.id === sessionId);
                    if (idx >= 0) {
                      const cur = existing[idx];
                      existing[idx] = {
                        ...cur,
                        handsPlayed: cur.handsPlayed + 1,
                        handsWon: cur.handsWon + (humanWon ? 1 : 0),
                        netPoints: cur.netPoints + deltaPoints,
                      };
                      return existing.slice(-12);
                    }
                    return [
                      ...existing,
                      {
                        id: sessionId,
                        sessionLabel: `Sesión ${existing.length + 1}`,
                        dateLabel,
                        handsPlayed: 1,
                        handsWon: humanWon ? 1 : 0,
                        netPoints: deltaPoints,
                        mode: table.mode,
                      },
                    ].slice(-12);
                  })(),
            },
          };

          void syncProfileToSupabase(updated);
          void recordHandToSupabase(updated.id, record);
          return updated;
        })
      );

      recordedRemoteHandsRef.current.add(`${table.id}:${finalState.handNumber}`);

      if (bubbleRefundApplied) {
        pushNotification(
          'Protección Burbuja Activada',
          `Se devolvieron ${table.entryPoints.toLocaleString('es-ES')} pts de inscripción a tu reserva.`,
          'success'
        );
      }

      if (!isFriendlyMatch) {
        // Real-time update for rival players only on competitive tables
        setRivals((prevRivals) =>
          prevRivals.map((r) => {
            const wonThisHand = winners.some((w) => w.id === r.id);
            const delta = wonThisHand ? 42 : Math.random() > 0.55 ? 9 : -7;
            const nextQuick = isTournament ? r.quickPoints : Math.max(400, r.quickPoints + delta);
            const nextTour = isTournament ? Math.max(400, r.tournamentPoints + delta) : r.tournamentPoints;
            const nextLp = nextQuick + nextTour;
            const nextStreak = wonThisHand ? r.currentWinStreak + 1 : 0;

            return {
              ...r,
              quickPoints: nextQuick,
              tournamentPoints: nextTour,
              leaguePoints: nextLp,
              pointsBalance: Math.max(2000, r.pointsBalance + (wonThisHand ? finalState.pot : -120)),
              handsPlayed: r.handsPlayed + 1,
              quickHandsWon: r.quickHandsWon + (!isTournament && wonThisHand ? 1 : 0),
              currentWinStreak: nextStreak,
              bestWinStreak: Math.max(r.bestWinStreak, nextStreak),
              tierName: computeTier(nextLp),
              trend: delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat',
            };
          })
        );
      }
    },
    [pushNotification]
  );

  const finalizeShowdown = useCallback(
    (
      table: PokerTableConfig,
      prev: PokerGameState,
      seats: TableSeat[],
      pot: number,
      updatedSlices: PotSlice[],
      nextCommunity: Card[],
      remainingDeck: Card[],
      newFeed: ActionFeedEntry[],
      humanPutPreflop: boolean,
      humanRaisedPreflop: boolean
    ): PokerGameState => {
      const activeInHand = seats.filter((s) => !s.folded);
      const evaluations = activeInHand.map((seat) => ({
        seat,
        evalResult: evaluateBestHand(seat.cards, nextCommunity, table.variant),
      }));

      const slicesToResolve =
        updatedSlices.length > 0
          ? updatedSlices
          : [{ id: 'pot-main', label: 'Bote Principal', amount: pot, eligibleSeatIds: activeInHand.map((s) => s.id) }];

      const allWinnerIds = new Set<string>();
      let primaryHandName = 'Carta Alta';
      let humanPayout = 0;

      const resolvedSlices: PotSlice[] = slicesToResolve.map((slice, sliceIdx) => {
        const eligibleEvals = evaluations.filter((ev) => slice.eligibleSeatIds.includes(ev.seat.id));
        const pool = eligibleEvals.length > 0 ? eligibleEvals : evaluations;

        let bestScore = -1;
        for (const item of pool) {
          if (item.evalResult.score > bestScore) {
            bestScore = item.evalResult.score;
          }
        }
        const sliceWinners = pool
          .filter((item) => item.evalResult.score === bestScore)
          .map((item) => item.seat);

        if (sliceIdx === 0) {
          primaryHandName =
            pool.find((item) => item.evalResult.score === bestScore)?.evalResult.name ?? 'Carta Alta';
        }

        const share = Math.floor(slice.amount / sliceWinners.length);
        const remainder = slice.amount - share * sliceWinners.length;
        sliceWinners.forEach((w, wIdx) => {
          const awarded = share + (wIdx === 0 ? remainder : 0);
          w.points += awarded;
          allWinnerIds.add(w.id);
          if (w.isHuman) humanPayout += awarded;
        });

        return {
          ...slice,
          winnerNames: sliceWinners.map((w) => w.name),
          isSplit: sliceWinners.length > 1,
        };
      });

      const winners = seats.filter((s) => allWinnerIds.has(s.id));
      const winnerNames = winners.map((w) => w.name).join(' y ');

      const humanSeat = seats.find((s) => s.isHuman);
      const humanWon = humanSeat ? allWinnerIds.has(humanSeat.id) : false;

      let bountyEarned = 0;
      if (table.bountyPoints && humanWon) {
        const bustedBots = seats.filter((s) => !s.isHuman && s.points === 0 && !s.folded).length;
        if (bustedBots > 0) {
          bountyEarned = bustedBots * table.bountyPoints;
        }
      }

      // Check All-In Insurance compensation payout if human accepted insurance & lost showdown
      let insuranceRefund = 0;
      let resolvedInsurance = prev.allInInsurance;
      if (resolvedInsurance?.accepted && !resolvedInsurance.resolved) {
        if (!humanWon && humanSeat) {
          insuranceRefund = resolvedInsurance.compensationPoints;
          humanSeat.points += insuranceRefund;
          resolvedInsurance = { ...resolvedInsurance, resolved: true, refunded: true };
          pushNotification(
            'Seguro All-In Activado',
            `Recibiste +${insuranceRefund.toLocaleString('es-ES')} pts de compensación por tu póliza All-In.`,
            'success'
          );
        } else {
          resolvedInsurance = { ...resolvedInsurance, resolved: true, refunded: false };
        }
      }

      const hasSidePots = resolvedSlices.length > 1;
      const hasSplitPot = resolvedSlices.some((s) => s.isSplit);
      const rulingSummary = hasSidePots
        ? `Árbitro 3D: Repartición de ${resolvedSlices.length} botes completada (${resolvedSlices.map((s) => `${s.label}: ${s.winnerNames?.join('/')}`).join(' · ')}).`
        : hasSplitPot
          ? `Árbitro 3D: Bote dividido equitativamente entre ${winnerNames} (${primaryHandName}).`
          : `Árbitro 3D: ${winnerNames} gana ${pot.toLocaleString('es-ES')} pts con ${primaryHandName}.`;

      let nextEliminatedOrder = [...prev.eliminatedOrder];
      let tournamentFinished = prev.tournamentFinished;
      let tournamentChampionId = prev.tournamentChampionId;
      let tournamentPlacement = prev.tournamentPlacement;
      let tournamentPayoutPoints = prev.tournamentPayoutPoints;
      const eliminationFeedItems: ActionFeedEntry[] = [];

      const isTourMode = table.mode === 'torneo' || table.mode === 'spin_go';
      if (isTourMode) {
        const newlyBusted = seats.filter((s) => !s.isEliminated && s.points <= 0);
        if (newlyBusted.length > 0) {
          soundEngine.playElimination();
          for (const busted of newlyBusted) {
            busted.isEliminated = true;
            busted.folded = true;
            busted.lastActionLabel = 'Eliminado';
            const finishPosition = seats.length - nextEliminatedOrder.length;
            nextEliminatedOrder.push({
              id: busted.id,
              name: busted.name,
              finishPosition,
              eliminatedHand: prev.handNumber,
            });
            eliminationFeedItems.push({
              id: `elim-${Date.now()}-${busted.id}`,
              playerName: 'Árbitro 3D',
              text: `${busted.name} eliminado en ${finishPosition}.º puesto.`,
              phase: 'showdown',
              highlight: true,
              isReferee: true,
            });
          }
        }

        const survivors = seats.filter((s) => !s.isEliminated);
        const totalPool = table.prizePoolPoints ?? table.entryPoints * table.maxPlayers;
        const dist = table.payoutDistribution ?? (table.maxPlayers <= 3 ? [100] : [65, 35]);

        if (survivors.length <= 1 || humanSeat?.isEliminated) {
          tournamentFinished = true;
          const sortedSurvivors = [...survivors].sort((a, b) => b.points - a.points);
          tournamentChampionId = sortedSurvivors[0]?.id ?? null;

          if (humanSeat && !humanSeat.isEliminated && survivors.length === 1) {
            tournamentPlacement = 1;
          } else if (humanSeat?.isEliminated) {
            tournamentPlacement = survivors.length + 1;
          }

          if (tournamentPlacement && tournamentPlacement <= dist.length) {
            const pct = dist[tournamentPlacement - 1] ?? 0;
            tournamentPayoutPoints = Math.round((totalPool * pct) / 100);
          }

          if (tournamentPayoutPoints > 0 && currentUserRef.current) {
            const uid = currentUserRef.current.id;
            const prizeAward = tournamentPayoutPoints;
            const winIncrement = tournamentPlacement === 1 ? 1 : 0;
            setUsers((uList) =>
              uList.map((u) =>
                u.id === uid
                  ? {
                      ...u,
                      pointsBalance: u.pointsBalance + prizeAward,
                      xp: (u.xp ?? 400) + (winIncrement ? 150 : 60),
                      stats: {
                        ...u.stats,
                        tournamentsWon: u.stats.tournamentsWon + winIncrement,
                      },
                    }
                  : u
              )
            );
            pushNotification(
              tournamentPlacement === 1 ? '¡Campeón Sit & Go!' : `Podio ${tournamentPlacement}.º puesto`,
              `Ganaste ${prizeAward.toLocaleString('es-ES')} pts del bote del torneo.`,
              'success'
            );
          } else if (humanSeat?.isEliminated) {
            pushNotification(
              `Eliminado en ${tournamentPlacement}.º puesto`,
              `${table.name} ha finalizado. Pulsa "Nuevo Sit & Go" en la mesa para revancha.`,
              'warning'
            );
          }
        }
      }

      const finalState: PokerGameState = {
        ...prev,
        phase: 'showdown',
        pot,
        potSlices: resolvedSlices,
        highestBet: 0,
        minRaiseDelta: prev.effectiveBigBlind,
        activeSeatIndex: null,
        deck: remainingDeck,
        communityCards: nextCommunity,
        seats,
        winnerIds: Array.from(allWinnerIds),
        winningHandName: primaryHandName,
        refereeRuling: rulingSummary,
        actionFeed: [
          ...eliminationFeedItems,
          {
            id: `showdown-${Date.now()}`,
            playerName: 'Árbitro 3D',
            text: `${winnerNames} obtiene ${pot.toLocaleString('es-ES')} pts (${primaryHandName}).`,
            phase: 'showdown' as GamePhase,
            highlight: true,
            isReferee: true,
          },
          ...newFeed,
        ].slice(0, 16),
        humanPutPointsPreflop: humanPutPreflop,
        humanRaisedPreflop: humanRaisedPreflop,
        allInInsurance: resolvedInsurance,
        pendingInsuranceRunout: false,
        pendingSqueezeCard: null,
        eliminatedOrder: nextEliminatedOrder,
        tournamentFinished,
        tournamentChampionId,
        tournamentPlacement,
        tournamentPayoutPoints,
      };

      if (pot > 0) {
        soundEngine.playChipCascade(Math.min(1.25, 0.75 + pot / Math.max(1, prev.effectiveBigBlind * 12)));
      }

      if (humanWon || tournamentPlacement === 1) {
        soundEngine.playWin();
        if (!tournamentFinished) {
          pushNotification(
            hasSplitPot ? 'Bote Dividido' : '¡Showdown ganado!',
            `${primaryHandName} te otorga ${humanPayout.toLocaleString('es-ES')} puntos${bountyEarned > 0 ? ` (+${bountyEarned} bounty)` : ''}.`,
            'success'
          );
        }
      } else if (!tournamentFinished) {
        pushNotification('Resultado de Showdown', `${winnerNames} gana con ${primaryHandName}.`, 'info');
      }

      recordCompletedHand(
        table,
        finalState,
        prev.handStartHumanStack,
        humanSeat,
        winners,
        primaryHandName,
        true,
        bountyEarned,
        insuranceRefund
      );

      return finalState;
    },
    [pushNotification, recordCompletedHand]
  );

  const startNewHand = useCallback((targetTableId?: string, fromRemote = false) => {
    const tid =
      typeof targetTableId === 'string' && targetTableId.trim().length > 0
        ? targetTableId
        : activeTableRef.current.id;
    const table = tablesRef.current.find((t) => t.id === tid) ?? activeTableRef.current;
    const user = currentUserRef.current;
    const isTourMode = table.mode === 'torneo' || table.mode === 'spin_go';

    if (!fromRemote && user && syncBusRef.current) {
      const currentSession = sessionsMapRef.current?.[tid];
      if (currentSession) {
        const activeReal = currentSession.seats.filter((s) => s.isRealPlayer && !s.isEliminated);
        const coordinatorId = activeReal[0]?.userId ?? activeReal[0]?.id;
        if (coordinatorId && coordinatorId !== user.id) {
          syncBusRef.current.emit({
            type: 'ROOM_DEAL_REQUEST',
            senderTabId: TAB_CLIENT_ID,
            tableId: tid,
            requesterUserId: user.id,
          });
          soundEngine.playCardDeal();
          return;
        }
      }
    }

    setSessionsMap((prevMap) => {
      const existing = prevMap[tid] ?? createInitialGameState(table, user);
      const isFreshRestart = isTourMode && existing.tournamentFinished;
      const prev = isFreshRestart ? createInitialGameState(table, user) : existing;

      const aliveCount = prev.seats.filter((s) => !s.isEliminated).length;
      if (aliveCount < 2) {
        pushNotification(
          'Esperando jugadores',
          'Se necesitan al menos 2 jugadores en mesa. Comparte el enlace de invitación o añade un jugador.',
          'warning'
        );
        return prevMap;
      }

      const nextHandNum = prev.handNumber + 1;
      dirtySyncTablesRef.current.add(tid);

      if (isFreshRestart && user && table.entryPoints > 0 && user.pointsBalance >= table.entryPoints) {
        setUsers((uList) =>
          uList.map((u) =>
            u.id === user.id ? { ...u, pointsBalance: u.pointsBalance - table.entryPoints } : u
          )
        );
      }

      const schedule =
        table.blindSchedule ?? buildBlindSchedule(table.smallBlind, table.bigBlind, table.speedLabel ?? 'Turbo');

      let nextBlindLevel = prev.blindLevel || 1;
      let nextHandsInLevel = prev.handsInCurrentLevel + 1;
      let leveledUp = false;

      if (prev.handNumber === 0) {
        nextBlindLevel = 1;
        nextHandsInLevel = 1;
      } else if (
        (isTourMode || table.potStructure === 'Ciegas Progresivas') &&
        prev.handsInCurrentLevel >= (prev.handsPerLevel || 3)
      ) {
        if (nextBlindLevel < schedule.length) {
          nextBlindLevel += 1;
          leveledUp = true;
        }
        nextHandsInLevel = 1;
      }

      const levelCfg = schedule[Math.min(nextBlindLevel - 1, schedule.length - 1)] ?? {
        level: nextBlindLevel,
        smallBlind: prev.effectiveSmallBlind,
        bigBlind: prev.effectiveBigBlind,
        ante: prev.ante || 0,
        handsDuration: prev.handsPerLevel || 3,
      };
      const effSb = levelCfg.smallBlind;
      const effBb = levelCfg.bigBlind;
      const effAnte = isTourMode ? levelCfg.ante : 0;

      if (leveledUp) {
        soundEngine.playBlindLevelUp();
        pushNotification(
          `Nivel ${nextBlindLevel} de Ciegas`,
          `Ciegas: ${effSb}/${effBb} pts${effAnte > 0 ? ` · Ante: ${effAnte} pts` : ''}.`,
          'info'
        );
      }

      // In Fast-Fold mode, rotate bots cleanly every new hand to simulate moving to a fresh table
      const baseSeats =
        table.mode === 'fast_fold'
          ? buildSeatsForTable(table, user, nextHandNum % BOT_ROSTER.length)
          : prev.seats;

      const refreshedSeats: TableSeat[] = baseSeats.map((seat) => {
        if (isTourMode && seat.isEliminated) {
          return {
            ...seat,
            points: 0,
            currentBet: 0,
            totalBetInHand: 0,
            cards: [],
            folded: true,
            allIn: false,
            hasActedThisRound: true,
            lastActionLabel: 'Eliminado',
            isEliminated: true,
          };
        }

        if (seat.isHuman) {
          const available = user
            ? table.isFriendly
              ? Math.max(0, user.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS)
              : Math.max(0, user.pointsBalance)
            : seat.points;
          const stack = table.isFriendly
            ? seat.points >= effBb
              ? seat.points
              : DEFAULT_FRIENDLY_POINTS
            : isTourMode
              ? seat.points
              : table.mode === 'fast_fold'
                ? Math.min(table.startingStack, Math.max(effBb * 10, available))
                : seat.points >= effBb
                  ? seat.points
                  : Math.min(table.startingStack, available);
          return {
            ...seat,
            points: stack > 0 ? stack : table.isFriendly ? DEFAULT_FRIENDLY_POINTS : table.startingStack,
            currentBet: 0,
            totalBetInHand: 0,
            cards: [],
            folded: false,
            allIn: false,
            hasActedThisRound: false,
            lastActionLabel: null,
            isEliminated: false,
            hud: buildBaselineHud(seat.id, true, user),
          };
        }

        return {
          ...seat,
          points: isTourMode
            ? seat.points
            : seat.points < effBb * 2
              ? table.startingStack
              : seat.points,
          currentBet: 0,
          totalBetInHand: 0,
          cards: [],
          folded: false,
          allIn: false,
          hasActedThisRound: false,
          lastActionLabel: null,
          isEliminated: false,
          hud: seat.hud ?? buildBaselineHud(seat.id, false),
        };
      });

      const humanSeat = refreshedSeats.find((s) => s.isHuman);
      const handStartHumanStack = humanSeat?.points ?? table.startingStack;

      const deck = createDeck(table.variant);
      let deckIdx = 0;
      const cardsPerPlayer = holeCardsCountForVariant(table.variant);

      for (const seat of refreshedSeats) {
        if (!seat.isEliminated) {
          seat.cards = deck.slice(deckIdx, deckIdx + cardsPerPlayer);
          deckIdx += cardsPerPlayer;
        }
      }

      // Collect antes in structured tournament levels
      let antePot = 0;
      if (effAnte > 0) {
        for (const seat of refreshedSeats) {
          if (seat.isEliminated) continue;
          const paidAnte = Math.min(effAnte, seat.points);
          seat.points -= paidAnte;
          seat.totalBetInHand += paidAnte;
          antePot += paidAnte;
          if (seat.points === 0) seat.allIn = true;
        }
      }

      const aliveSeats = refreshedSeats.filter((s) => !s.isEliminated);
      const nextDealer =
        prev.handNumber === 0
          ? 0
          : findNextSeatIndex(refreshedSeats, prev.dealerSeatIndex, false);
      const sbIndex =
        aliveSeats.length === 2
          ? nextDealer
          : findNextSeatIndex(refreshedSeats, nextDealer, false);
      const bbIndex = findNextSeatIndex(refreshedSeats, sbIndex, false);
      const firstToAct = findNextSeatIndex(refreshedSeats, bbIndex, false);

      const sbAmount = Math.min(effSb, refreshedSeats[sbIndex].points);
      refreshedSeats[sbIndex].points -= sbAmount;
      refreshedSeats[sbIndex].currentBet = sbAmount;
      refreshedSeats[sbIndex].totalBetInHand += sbAmount;
      refreshedSeats[sbIndex].lastActionLabel = `Ciega P. ${sbAmount}`;
      if (refreshedSeats[sbIndex].points === 0) refreshedSeats[sbIndex].allIn = true;

      const bbAmount = Math.min(effBb, refreshedSeats[bbIndex].points);
      refreshedSeats[bbIndex].points -= bbAmount;
      refreshedSeats[bbIndex].currentBet = bbAmount;
      refreshedSeats[bbIndex].totalBetInHand += bbAmount;
      refreshedSeats[bbIndex].lastActionLabel = `Ciega G. ${bbAmount}`;
      if (refreshedSeats[bbIndex].points === 0) refreshedSeats[bbIndex].allIn = true;

      const pot = antePot + sbAmount + bbAmount;
      const potSlices = computePotSlices(refreshedSeats);
      const commitmentHash = generateCommitmentHash(nextHandNum, deck);
      soundEngine.playCardDeal();
      soundEngine.playDealerSpatialReverbCue('deal');

      const variantRuleNote =
        table.variant === 'omaha'
          ? 'Regla Omaha: usa exactamente 2 cartas propias y 3 comunitarias.'
          : table.variant === 'short_deck'
            ? 'Regla Short Deck 6+: Color supera a Full House.'
            : table.variant === 'pineapple'
              ? 'Regla Pineapple: 3 cartas propias en mano.'
              : "Regla Texas Hold'em estándar.";

      const ruling = leveledUp
        ? `Árbitro 3D: Nivel ${nextBlindLevel} (${effSb}/${effBb} pts${effAnte > 0 ? `, Ante ${effAnte}` : ''}). ${variantRuleNote}`
        : `Árbitro 3D: Mano #${nextHandNum} en curso (${VARIANT_LABELS[table.variant]}). ${variantRuleNote}`;

      return {
        ...prevMap,
        [tid]: {
          tableId: table.id,
          phase: 'preflop',
          handNumber: nextHandNum,
          pot,
          potSlices,
          highestBet: Math.max(sbAmount, bbAmount),
          minRaiseDelta: effBb,
          effectiveSmallBlind: effSb,
          effectiveBigBlind: effBb,
          dealerSeatIndex: nextDealer,
          activeSeatIndex: firstToAct,
          deck: deck.slice(deckIdx),
          communityCards: [],
          seats: refreshedSeats,
          winnerIds: [],
          winningHandName: null,
          refereeRuling: ruling,
          actionFeed: [
            {
              id: `hand-start-${Date.now()}`,
              playerName: 'Árbitro 3D',
              text: `Mano #${nextHandNum} · Nivel ${nextBlindLevel} · Ciegas ${effSb}/${effBb} pts${effAnte > 0 ? ` (Ante ${effAnte})` : ''}.`,
              phase: 'preflop',
              isReferee: true,
            },
          ],
          turnSecondsLeft: getTurnDurationForSpeed(preferencesRef.current.speed),
          humanPutPointsPreflop: false,
          humanRaisedPreflop: false,
          handStartHumanStack,
          commitmentHash,
          allInInsurance: null,
          pendingInsuranceRunout: false,
          pendingSqueezeCard: null,
          rabbitHuntRevealed: false,
          blindLevel: nextBlindLevel,
          ante: effAnte,
          handsInCurrentLevel: nextHandsInLevel,
          handsPerLevel: levelCfg.handsDuration,
          eliminatedOrder: prev.eliminatedOrder,
          tournamentFinished: false,
          tournamentChampionId: null,
          tournamentPlacement: null,
          tournamentPayoutPoints: 0,
        },
      };
    });
  }, [pushNotification]);

  const applyAction = useCallback(
    (tableId: string, seatIndex: number, action: PlayerActionType, raiseToAmount?: number) => {
      const table = tablesRef.current.find((t) => t.id === tableId) ?? activeTableRef.current;

      setSessionsMap((prevMap) => {
        const prev = prevMap[tableId];
        if (!prev) return prevMap;
        if (prev.phase === 'waiting' || prev.phase === 'showdown') return prevMap;
        if (prev.pendingInsuranceRunout || prev.pendingSqueezeCard) return prevMap;
        if (prev.activeSeatIndex !== seatIndex) return prevMap;

        dirtySyncTablesRef.current.add(tableId);
        const seats = prev.seats.map((s) => ({ ...s, hud: s.hud ? { ...s.hud } : undefined }));
        const actor = seats[seatIndex];
        if (!actor || actor.folded || actor.allIn) return prevMap;

        let pot = prev.pot;
        let highestBet = prev.highestBet;
        let minRaiseDelta = prev.minRaiseDelta;
        let actionLabel = '';
        let feedText = '';
        let humanPutPreflop = prev.humanPutPointsPreflop;
        let humanRaisedPreflop = prev.humanRaisedPreflop;
        let humanAggressiveDelta = 0;
        let humanPassiveDelta = 0;
        let refereeRuling = prev.refereeRuling;

        const isPotLimit = table.potStructure === 'Pot-Limit';
        const toCallNow = Math.max(0, highestBet - actor.currentBet);
        const potLimitMaxTotal = isPotLimit ? highestBet + pot + toCallNow : Infinity;

        const seatSpatial = soundEngine.getSeatSpatialCoords(seatIndex, seats.length);

        if (action === 'fold') {
          actor.folded = true;
          actor.hasActedThisRound = true;
          actionLabel = 'Retirado';
          feedText = 'se retira de la mano.';
          soundEngine.playFold(seatSpatial.x, seatSpatial.z);
        } else if (action === 'check') {
          actor.hasActedThisRound = true;
          actionLabel = 'Pasa';
          feedText = 'pasa.';
          if (actor.isHuman) humanPassiveDelta = 1;
          soundEngine.playCheck(seatSpatial.x, seatSpatial.z);
        } else if (action === 'call') {
          const toCall = Math.min(actor.points, toCallNow);
          actor.points -= toCall;
          actor.currentBet += toCall;
          actor.totalBetInHand += toCall;
          pot += toCall;
          actor.hasActedThisRound = true;
          if (actor.points === 0) {
            actor.allIn = true;
            actionLabel = `All-In ${actor.currentBet}`;
            feedText = `va All-In con ${actor.currentBet} pts.`;
            refereeRuling = `Árbitro 3D: ${actor.name} queda All-In (${actor.totalBetInHand} pts). Verificando botes secundarios.`;
            soundEngine.playAllIn(seatSpatial.x, seatSpatial.z);
          } else {
            actionLabel = `Iguala ${toCall}`;
            feedText = `iguala ${toCall} pts.`;
            soundEngine.playChipStack(seatSpatial.x, seatSpatial.z);
          }
          if (actor.isHuman) {
            if (prev.phase === 'preflop') humanPutPreflop = true;
            humanPassiveDelta = 1;
          }
        } else if (action === 'raise' || action === 'allin') {
          const stackCap = actor.currentBet + actor.points;
          const allowedMax = Math.min(stackCap, potLimitMaxTotal);
          let targetTotal =
            action === 'allin'
              ? allowedMax
              : Math.min(
                  allowedMax,
                  Math.max(highestBet + minRaiseDelta, raiseToAmount ?? highestBet + prev.effectiveBigBlind)
                );

          const added = Math.max(0, targetTotal - actor.currentBet);
          targetTotal = actor.currentBet + added;
          actor.points -= added;
          actor.currentBet = targetTotal;
          actor.totalBetInHand += added;
          pot += added;
          actor.hasActedThisRound = true;

          if (targetTotal > highestBet) {
            const raiseDelta = targetTotal - highestBet;
            if (raiseDelta >= minRaiseDelta) {
              minRaiseDelta = raiseDelta;
            }
            highestBet = targetTotal;
            for (const other of seats) {
              if (other.seatIndex !== seatIndex && !other.folded && !other.allIn && !other.isEliminated) {
                other.hasActedThisRound = false;
              }
            }
          }

          if (actor.points === 0 || action === 'allin') {
            actor.allIn = true;
            actionLabel = `All-In ${targetTotal}`;
            feedText = `apuesta todo al bote (${targetTotal} pts).`;
            refereeRuling = `Árbitro 3D: All-In de ${actor.name} por ${actor.totalBetInHand} pts. Calculando elegibilidad de botes.`;
            soundEngine.playAllIn(seatSpatial.x, seatSpatial.z);
          } else {
            actionLabel = `Sube a ${targetTotal}`;
            feedText = `sube la apuesta a ${targetTotal} pts.`;
            if (added >= prev.effectiveBigBlind * 4) {
              soundEngine.playChipCascade(0.85, seatSpatial.x, seatSpatial.z);
            } else {
              soundEngine.playRaise(seatSpatial.x, seatSpatial.z);
            }
          }

          if (actor.isHuman) {
            if (prev.phase === 'preflop') {
              humanPutPreflop = true;
              humanRaisedPreflop = true;
            }
            humanAggressiveDelta = 1;
          }
        }

        actor.lastActionLabel = actionLabel;

        // Live per-seat HUD adjustment
        if (actor.hud) {
          if (action === 'raise' || action === 'allin') {
            actor.hud.vpip = Math.min(85, actor.hud.vpip + 1);
            actor.hud.pfr = Math.min(70, actor.hud.pfr + 1);
            actor.hud.af = Number(Math.min(6, actor.hud.af + 0.1).toFixed(1));
          } else if (action === 'call') {
            actor.hud.vpip = Math.min(85, actor.hud.vpip + 1);
          }
        }

        const updatedSlices = computePotSlices(seats);

        if (actor.isHuman && (humanAggressiveDelta > 0 || humanPassiveDelta > 0) && currentUserRef.current) {
          const uid = currentUserRef.current.id;
          setUsers((prevUsers) =>
            prevUsers.map((u) =>
              u.id === uid
                ? {
                    ...u,
                    stats: {
                      ...u.stats,
                      aggressiveActions: u.stats.aggressiveActions + humanAggressiveDelta,
                      passiveActions: u.stats.passiveActions + humanPassiveDelta,
                    },
                  }
                : u
            )
          );
        }

        const newFeed: ActionFeedEntry[] = [
          {
            id: `act-${Date.now()}-${seatIndex}`,
            playerName: actor.name,
            text: feedText,
            phase: prev.phase,
            highlight: action === 'raise' || action === 'allin',
          },
          ...prev.actionFeed,
        ].slice(0, 16);

        // Zoom / Fast-Fold instant hand jump when human folds!
        if (actor.isHuman && action === 'fold' && table.mode === 'fast_fold') {
          const remaining = seats.filter((s) => !s.folded);
          const tempWinner = remaining[0] ?? seats[1];
          const fastEndState: PokerGameState = {
            ...prev,
            phase: 'showdown',
            pot,
            potSlices: updatedSlices,
            seats,
            activeSeatIndex: null,
            winnerIds: [tempWinner.id],
            winningHandName: 'Fast-Fold',
            actionFeed: newFeed,
            humanPutPointsPreflop: humanPutPreflop,
            humanRaisedPreflop: humanRaisedPreflop,
          };
          recordCompletedHand(
            table,
            fastEndState,
            prev.handStartHumanStack,
            actor,
            [tempWinner],
            'Fast-Fold',
            false
          );
          pushNotification('Fast-Fold Instantáneo', 'Cambiando de mesa a nueva mano sin espera.', 'info');
          window.setTimeout(() => startNewHand(tableId), 180);
          return { ...prevMap, [tableId]: fastEndState };
        }

        const activeInHand = seats.filter((s) => !s.folded);

        // Case 1: Only 1 active player remaining -> instant award + Sit & Go elimination check
        if (activeInHand.length === 1) {
          const soleWinner = activeInHand[0];
          soleWinner.points += pot;
          if (pot >= prev.effectiveBigBlind * 3) {
            soundEngine.playChipCascade(0.92);
          }
          const resolvedSlices = updatedSlices.map((sl) => ({
            ...sl,
            winnerNames: [soleWinner.name],
          }));

          const humanSeat = seats.find((s) => s.isHuman);
          let nextEliminatedOrder = [...prev.eliminatedOrder];
          let tournamentFinished = prev.tournamentFinished;
          let tournamentChampionId = prev.tournamentChampionId;
          let tournamentPlacement = prev.tournamentPlacement;
          let tournamentPayoutPoints = prev.tournamentPayoutPoints;
          const elimFeed: ActionFeedEntry[] = [];

          if (table.mode === 'torneo' || table.mode === 'spin_go') {
            const newlyBusted = seats.filter((s) => !s.isEliminated && s.points <= 0);
            if (newlyBusted.length > 0) {
              soundEngine.playElimination();
              for (const b of newlyBusted) {
                b.isEliminated = true;
                b.folded = true;
                b.lastActionLabel = 'Eliminado';
                const pos = seats.length - nextEliminatedOrder.length;
                nextEliminatedOrder.push({
                  id: b.id,
                  name: b.name,
                  finishPosition: pos,
                  eliminatedHand: prev.handNumber,
                });
                elimFeed.push({
                  id: `elim-fold-${Date.now()}-${b.id}`,
                  playerName: 'Árbitro 3D',
                  text: `${b.name} eliminado en ${pos}.º puesto.`,
                  phase: 'showdown',
                  highlight: true,
                  isReferee: true,
                });
              }
            }
            const survivors = seats.filter((s) => !s.isEliminated);
            const totalPool = table.prizePoolPoints ?? table.entryPoints * table.maxPlayers;
            const dist = table.payoutDistribution ?? (table.maxPlayers <= 3 ? [100] : [65, 35]);

            if (survivors.length <= 1 || humanSeat?.isEliminated) {
              tournamentFinished = true;
              tournamentChampionId = [...survivors].sort((a, b) => b.points - a.points)[0]?.id ?? null;
              if (humanSeat && !humanSeat.isEliminated && survivors.length === 1) {
                tournamentPlacement = 1;
              } else if (humanSeat?.isEliminated) {
                tournamentPlacement = survivors.length + 1;
              }
              if (tournamentPlacement && tournamentPlacement <= dist.length) {
                tournamentPayoutPoints = Math.round((totalPool * (dist[tournamentPlacement - 1] ?? 0)) / 100);
              }
              if (tournamentPayoutPoints > 0 && currentUserRef.current) {
                const uid = currentUserRef.current.id;
                const award = tournamentPayoutPoints;
                const winInc = tournamentPlacement === 1 ? 1 : 0;
                setUsers((uList) =>
                  uList.map((u) =>
                    u.id === uid
                      ? {
                          ...u,
                          pointsBalance: u.pointsBalance + award,
                          xp: (u.xp ?? 400) + (winInc ? 150 : 60),
                          stats: { ...u.stats, tournamentsWon: u.stats.tournamentsWon + winInc },
                        }
                      : u
                  )
                );
                pushNotification(
                  tournamentPlacement === 1 ? '¡Campeón Sit & Go!' : `Podio ${tournamentPlacement}.º puesto`,
                  `Ganaste ${award.toLocaleString('es-ES')} pts del torneo.`,
                  'success'
                );
              }
            }
          }

          const finalState: PokerGameState = {
            ...prev,
            phase: 'showdown',
            pot,
            potSlices: resolvedSlices,
            highestBet,
            minRaiseDelta,
            activeSeatIndex: null,
            seats,
            winnerIds: [soleWinner.id],
            winningHandName: 'Por retirada rival',
            refereeRuling: `Árbitro 3D: ${soleWinner.name} gana ${pot.toLocaleString('es-ES')} pts sin showdown.`,
            actionFeed: [
              ...elimFeed,
              {
                id: `win-fold-${Date.now()}`,
                playerName: soleWinner.name,
                text: `gana el bote de ${pot.toLocaleString('es-ES')} pts (rivales retirados).`,
                phase: 'showdown' as GamePhase,
                highlight: true,
              },
              ...newFeed,
            ].slice(0, 16),
            humanPutPointsPreflop: humanPutPreflop,
            humanRaisedPreflop: humanRaisedPreflop,
            eliminatedOrder: nextEliminatedOrder,
            tournamentFinished,
            tournamentChampionId,
            tournamentPlacement,
            tournamentPayoutPoints,
          };

          if (soleWinner.isHuman || tournamentPlacement === 1) {
            soundEngine.playWin();
            if (!tournamentFinished) {
              pushNotification('Bote ganado', `Sumaste ${pot.toLocaleString('es-ES')} puntos al ganar la mano.`, 'success');
            }
          }
          recordCompletedHand(
            table,
            finalState,
            prev.handStartHumanStack,
            humanSeat,
            [soleWinner],
            'Por retirada rival',
            false
          );
          return { ...prevMap, [tableId]: finalState };
        }

        const canStillAct = seats.filter((s) => !s.folded && !s.allIn && !s.isEliminated);
        const allActedAndMatched = canStillAct.every(
          (s) => s.hasActedThisRound && s.currentBet === highestBet
        );

        if (!allActedAndMatched && canStillAct.length > 0) {
          const nextIdx = findNextSeatIndex(seats, seatIndex, true);
          if (seats[nextIdx]?.isHuman) {
            soundEngine.playTurnAlert();
          }
          return {
            ...prevMap,
            [tableId]: {
              ...prev,
              pot,
              potSlices: updatedSlices,
              highestBet,
              minRaiseDelta,
              activeSeatIndex: nextIdx,
              seats,
              refereeRuling,
              actionFeed: newFeed,
              turnSecondsLeft: getTurnDurationForSpeed(preferencesRef.current.speed),
              humanPutPointsPreflop: humanPutPreflop,
              humanRaisedPreflop: humanRaisedPreflop,
            },
          };
        }

        // Advance betting street
        for (const s of seats) {
          s.currentBet = 0;
          s.hasActedThisRound = false;
          if (!s.folded && !s.allIn) s.lastActionLabel = null;
        }

        let nextPhase: GamePhase = prev.phase;
        let nextCommunity = [...prev.communityCards];
        let remainingDeck = [...prev.deck];

        const stepStreet = (
          p: GamePhase,
          comm: Card[],
          dk: Card[]
        ): { p: GamePhase; comm: Card[]; dk: Card[] } => {
          if (p === 'preflop') {
            soundEngine.playCardDeal();
            soundEngine.playDealerSpatialReverbCue('street');
            return { p: 'flop', comm: [dk[0], dk[1], dk[2]], dk: dk.slice(3) };
          }
          if (p === 'flop') {
            soundEngine.playCardDeal();
            soundEngine.playDealerSpatialReverbCue('street');
            return { p: 'turn', comm: [...comm, dk[0]], dk: dk.slice(1) };
          }
          if (p === 'turn') {
            soundEngine.playCardDeal();
            soundEngine.playDealerSpatialReverbCue('street');
            return { p: 'river', comm: [...comm, dk[0]], dk: dk.slice(1) };
          }
          soundEngine.playDealerSpatialReverbCue('showdown');
          return { p: 'showdown', comm, dk };
        };

        const humanSeat = seats.find((s) => s.isHuman);
        const humanAllInAndActive =
          Boolean(humanSeat && !humanSeat.folded && humanSeat.allIn) &&
          canStillAct.length <= 1 &&
          nextCommunity.length < 5 &&
          !prev.allInInsurance;

        // Offer All-In Insurance before running out remaining cards (skip on friendly tables so real points are never touched)
        if (!table.isFriendly && humanAllInAndActive && pot >= prev.effectiveBigBlind * 4 && humanSeat && humanSeat.points >= 0) {
          const cost = Math.max(25, Math.round(pot * 0.12));
          const comp = Math.round(pot * 0.7);
          const userBalance = currentUserRef.current?.pointsBalance ?? 0;
          if (userBalance >= cost) {
            return {
              ...prevMap,
              [tableId]: {
                ...prev,
                pot,
                potSlices: updatedSlices,
                highestBet: 0,
                minRaiseDelta: prev.effectiveBigBlind,
                activeSeatIndex: null,
                seats,
                communityCards: nextCommunity,
                deck: remainingDeck,
                refereeRuling: `Árbitro 3D: All-In detectado antes del River. Seguro All-In disponible (${comp} pts).`,
                actionFeed: newFeed,
                humanPutPointsPreflop: humanPutPreflop,
                humanRaisedPreflop: humanRaisedPreflop,
                pendingInsuranceRunout: true,
                allInInsurance: {
                  eligible: true,
                  costPoints: cost,
                  compensationPoints: comp,
                  accepted: false,
                  declined: false,
                  resolved: false,
                  refunded: false,
                },
              },
            };
          }
        }

        // Card Squeeze pause when transitioning Turn -> River and preference enabled
        if (
          prev.phase === 'turn' &&
          preferencesRef.current.cardSqueeze &&
          humanSeat &&
          !humanSeat.folded &&
          remainingDeck.length > 0 &&
          canStillAct.length > 1
        ) {
          const riverCard = remainingDeck[0];
          return {
            ...prevMap,
            [tableId]: {
              ...prev,
              phase: 'river',
              pot,
              potSlices: updatedSlices,
              highestBet: 0,
              minRaiseDelta: prev.effectiveBigBlind,
              activeSeatIndex: null,
              deck: remainingDeck.slice(1),
              communityCards: nextCommunity,
              seats,
              refereeRuling: 'Árbitro 3D: Card Squeeze activo · Pellizca la carta del River para revelarla.',
              actionFeed: newFeed,
              turnSecondsLeft: getTurnDurationForSpeed(preferencesRef.current.speed),
              humanPutPointsPreflop: humanPutPreflop,
              humanRaisedPreflop: humanRaisedPreflop,
              pendingSqueezeCard: riverCard,
            },
          };
        }

        const firstStep = stepStreet(nextPhase, nextCommunity, remainingDeck);
        nextPhase = firstStep.p;
        nextCommunity = firstStep.comm;
        remainingDeck = firstStep.dk;

        if (nextPhase !== 'showdown' && canStillAct.length <= 1) {
          while (nextPhase !== 'showdown') {
            const runStep = stepStreet(nextPhase, nextCommunity, remainingDeck);
            nextPhase = runStep.p;
            nextCommunity = runStep.comm;
            remainingDeck = runStep.dk;
          }
        }

        if (nextPhase === 'showdown') {
          const finalized = finalizeShowdown(
            table,
            prev,
            seats,
            pot,
            updatedSlices,
            nextCommunity,
            remainingDeck,
            newFeed,
            humanPutPreflop,
            humanRaisedPreflop
          );
          return { ...prevMap, [tableId]: finalized };
        }

        const firstNextStreet = findNextSeatIndex(seats, prev.dealerSeatIndex, true);

        const streetLabel =
          nextPhase === 'flop'
            ? `Flop: ${nextCommunity.map(formatCardShort).join(' ')}`
            : nextPhase === 'turn'
              ? `Turn: ${formatCardShort(nextCommunity[3])}`
              : `River: ${formatCardShort(nextCommunity[4])}`;

        if (seats[firstNextStreet].isHuman) {
          soundEngine.playTurnAlert();
        }

        return {
          ...prevMap,
          [tableId]: {
            ...prev,
            phase: nextPhase,
            pot,
            potSlices: updatedSlices,
            highestBet: 0,
            minRaiseDelta: prev.effectiveBigBlind,
            activeSeatIndex: firstNextStreet,
            deck: remainingDeck,
            communityCards: nextCommunity,
            seats,
            refereeRuling: `Árbitro 3D: ${streetLabel}. Turno de ${seats[firstNextStreet].name}.`,
            actionFeed: [
              {
                id: `street-${Date.now()}`,
                playerName: 'Árbitro 3D',
                text: streetLabel,
                phase: nextPhase,
                isReferee: true,
              },
              ...newFeed,
            ].slice(0, 16),
            turnSecondsLeft: getTurnDurationForSpeed(preferencesRef.current.speed),
            humanPutPointsPreflop: humanPutPreflop,
            humanRaisedPreflop: humanRaisedPreflop,
          },
        };
      });
    },
    [finalizeShowdown, pushNotification, recordCompletedHand, startNewHand]
  );

  const respondAllInInsurance = useCallback(
    (accept: boolean) => {
      const tid = activeTableRef.current.id;
      const table = activeTableRef.current;

      setSessionsMap((prevMap) => {
        const prev = prevMap[tid];
        if (!prev || !prev.pendingInsuranceRunout || !prev.allInInsurance) return prevMap;
        dirtySyncTablesRef.current.add(tid);

        const cost = accept ? prev.allInInsurance.costPoints : 0;
        if (accept && currentUserRef.current) {
          const uid = currentUserRef.current.id;
          setUsers((uList) =>
            uList.map((u) =>
              u.id === uid ? { ...u, pointsBalance: Math.max(0, u.pointsBalance - cost) } : u
            )
          );
          pushNotification(
            'Seguro All-In Contratado',
            `Cobertura activa por ${prev.allInInsurance.compensationPoints.toLocaleString('es-ES')} pts.`,
            'info'
          );
        }

        let comm = [...prev.communityCards];
        let dk = [...prev.deck];
        while (comm.length < 5 && dk.length > 0) {
          comm.push(dk[0]);
          dk = dk.slice(1);
        }

        const updatedState: PokerGameState = {
          ...prev,
          allInInsurance: {
            ...prev.allInInsurance,
            accepted: accept,
            declined: !accept,
          },
          pendingInsuranceRunout: false,
        };

        const seatsCopy = prev.seats.map((s) => ({ ...s }));
        const finalized = finalizeShowdown(
          table,
          updatedState,
          seatsCopy,
          prev.pot,
          prev.potSlices,
          comm,
          dk,
          prev.actionFeed,
          prev.humanPutPointsPreflop,
          prev.humanRaisedPreflop
        );

        return { ...prevMap, [tid]: finalized };
      });
    },
    [finalizeShowdown, pushNotification]
  );

  const completeCardSqueeze = useCallback(() => {
    const tid = activeTableRef.current.id;
    setSessionsMap((prevMap) => {
      const prev = prevMap[tid];
      if (!prev || !prev.pendingSqueezeCard) return prevMap;
      dirtySyncTablesRef.current.add(tid);

      const nextComm = [...prev.communityCards, prev.pendingSqueezeCard];
      const seats = prev.seats;
      const firstNextStreet = findNextSeatIndex(seats, prev.dealerSeatIndex, true);

      const riverLabel = `River (Squeeze): ${formatCardShort(prev.pendingSqueezeCard)}`;
      soundEngine.playCardDeal();

      return {
        ...prevMap,
        [tid]: {
          ...prev,
          phase: 'river',
          communityCards: nextComm,
          pendingSqueezeCard: null,
          activeSeatIndex: firstNextStreet,
          refereeRuling: `Árbitro 3D: ${riverLabel}. Turno de ${seats[firstNextStreet].name}.`,
          actionFeed: [
            {
              id: `squeeze-${Date.now()}`,
              playerName: 'Árbitro 3D',
              text: riverLabel,
              phase: 'river' as GamePhase,
              isReferee: true,
            },
            ...prev.actionFeed,
          ].slice(0, 16),
          turnSecondsLeft: getTurnDurationForSpeed(preferencesRef.current.speed),
        },
      };
    });
  }, []);

  const triggerRabbitHunt = useCallback(() => {
    const tid = activeTableRef.current.id;
    setSessionsMap((prevMap) => {
      const prev = prevMap[tid];
      if (!prev || prev.phase !== 'showdown' || prev.communityCards.length >= 5 || prev.rabbitHuntRevealed) {
        return prevMap;
      }
      dirtySyncTablesRef.current.add(tid);
      const missing = 5 - prev.communityCards.length;
      const extra = prev.deck.slice(0, missing);
      if (extra.length === 0) return prevMap;

      soundEngine.playCardDeal();
      const cardsLabel = extra.map(formatCardShort).join(' ');
      pushNotification('Rabbit Hunting', `La mesa votó revelar las cartas restantes: ${cardsLabel}.`, 'info');

      return {
        ...prevMap,
        [tid]: {
          ...prev,
          communityCards: [...prev.communityCards, ...extra],
          deck: prev.deck.slice(missing),
          rabbitHuntRevealed: true,
          refereeRuling: `Árbitro 3D: Rabbit Hunt activado · Habrían salido ${cardsLabel}.`,
          actionFeed: [
            {
              id: `rabbit-${Date.now()}`,
              playerName: 'Rabbit Hunt',
              text: `cartas no repartidas reveladas: ${cardsLabel}.`,
              phase: 'showdown' as GamePhase,
              isReferee: true,
            },
            ...prev.actionFeed,
          ].slice(0, 16),
        },
      };
    });
  }, [pushNotification]);

  const performHumanAction = useCallback(
    (action: PlayerActionType, raiseToAmount?: number) => {
      const tid = activeTableRef.current.id;
      const st = sessionsMap[tid];
      if (!st) return;
      const uid = currentUserRef.current?.id;
      const humanIndex = st.seats.findIndex(
        (s) => s.isHuman || (uid && (s.userId ?? s.id) === uid)
      );
      if (humanIndex === -1 || st.activeSeatIndex !== humanIndex) return;
      const hapticKind = action === 'raise' && st.highestBet === 0 ? 'bet' : action;
      triggerHaptic(hapticKind, preferencesRef.current.hapticsEnabled);

      const activeReal = st.seats.filter((s) => s.isRealPlayer && !s.isEliminated);
      const coordinatorId = activeReal[0]?.userId ?? activeReal[0]?.id;
      if (coordinatorId && uid && coordinatorId !== uid && syncBusRef.current) {
        syncBusRef.current.emit({
          type: 'ROOM_ACTION_REQUEST',
          senderTabId: TAB_CLIENT_ID,
          tableId: tid,
          actorUserId: uid,
          action,
          raiseToAmount,
        });
        return;
      }

      applyAction(tid, humanIndex, action, raiseToAmount);
    },
    [sessionsMap, applyAction]
  );

  const addPlayerToTable = useCallback(() => {
    const table = activeTableRef.current;
    const tid = table.id;
    const curState = sessionsMap[tid];
    if (!curState) return;
    if (curState.seats.length >= 9) {
      pushNotification('Mesa Completa', 'La mesa ya alcanzó el máximo de 9 jugadores.', 'info');
      return;
    }

    const existingIds = new Set(curState.seats.map((s) => s.id));
    const candidate =
      BOT_ROSTER.find((b) => !existingIds.has(b.id)) ??
      BOT_ROSTER[curState.seats.length % BOT_ROSTER.length];
    const nextSeatIndex = curState.seats.length;
    const uniqueId = existingIds.has(candidate.id)
      ? `${candidate.id}-${nextSeatIndex}`
      : candidate.id;
    const isMidHand = curState.phase !== 'waiting' && curState.phase !== 'showdown';

    const newSeat: TableSeat = {
      seatIndex: nextSeatIndex,
      id: uniqueId,
      name: candidate.name,
      initials: candidate.initials,
      avatarColor: candidate.avatarColor,
      isHuman: false,
      isRealPlayer: false,
      points: table.startingStack,
      currentBet: 0,
      totalBetInHand: 0,
      cards: [],
      folded: isMidHand,
      allIn: false,
      hasActedThisRound: isMidHand,
      lastActionLabel: isMidHand ? 'Espera sig. mano' : 'Recién sentado',
      isEliminated: false,
      botStyle: candidate.botStyle,
      hud: buildBaselineHud(candidate.id, false),
    };

    dirtySyncTablesRef.current.add(tid);
    setSessionsMap((prevMap) => {
      const prev = prevMap[tid];
      if (!prev || prev.seats.length >= 9) return prevMap;
      return {
        ...prevMap,
        [tid]: {
          ...prev,
          seats: [...prev.seats, newSeat],
          actionFeed: [
            {
              id: `join-${Date.now()}-${nextSeatIndex}`,
              playerName: candidate.name,
              text: isMidHand
                ? 'se sentó en la mesa (entra en la siguiente mano).'
                : 'se sentó en la mesa listo para jugar.',
              phase: prev.phase,
              isReferee: true,
            },
            ...prev.actionFeed,
          ].slice(0, 16),
        },
      };
    });

    const updatedTable: PokerTableConfig = {
      ...table,
      maxPlayers: Math.max(table.maxPlayers, nextSeatIndex + 1),
    };
    setTables((prevTables) =>
      prevTables.map((t) => (t.id === tid ? updatedTable : t))
    );
    void upsertTableToSupabase(updatedTable);
    syncBusRef.current?.emit({
      type: 'TABLE_UPSERT',
      senderTabId: TAB_CLIENT_ID,
      table: updatedTable,
    });

    triggerHaptic('chip', preferencesRef.current.hapticsEnabled);
    soundEngine.playNotification();
    pushNotification(
      'Nuevo Jugador en Mesa',
      `${candidate.name} se unió a la sala (${nextSeatIndex + 1}/9 asientos).`,
      'success'
    );
  }, [sessionsMap, pushNotification]);

  // Bot turn runner across active table (single-coordinator guarded for multi-user tables)
  useEffect(() => {
    const st = gameState;
    if (
      st.phase === 'waiting' ||
      st.phase === 'showdown' ||
      st.pendingInsuranceRunout ||
      st.pendingSqueezeCard ||
      st.activeSeatIndex === null
    ) {
      return;
    }

    const activeReal = st.seats.filter((s) => s.isRealPlayer && !s.isEliminated);
    const coordinatorId = activeReal[0]?.userId ?? activeReal[0]?.id;
    const isCoordinator = !coordinatorId || (currentUser?.id ? coordinatorId === currentUser.id : true);
    if (!isCoordinator) return;

    const activeSeat = st.seats[st.activeSeatIndex];
    if (!activeSeat || activeSeat.isHuman || activeSeat.isRealPlayer) return;

    const delayMs =
      preferences.speed === 'instant'
        ? 950
        : preferences.speed === 'turbo'
          ? 1800
          : preferences.speed === 'slow'
            ? 4200
            : 3000;

    const timer = window.setTimeout(() => {
      const decision = decideBotAction(
        activeSeat,
        st.communityCards,
        st.phase,
        st.highestBet,
        st.minRaiseDelta,
        st.pot,
        st.effectiveBigBlind,
        activeTable.variant,
        activeTable.potStructure === 'Pot-Limit'
      );
      applyAction(activeTable.id, activeSeat.seatIndex, decision.action, decision.raiseTo);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    gameState,
    currentUser?.id,
    activeTable.id,
    activeTable.variant,
    activeTable.potStructure,
    preferences.speed,
    applyAction,
  ]);

  // Turn countdown timer
  useEffect(() => {
    if (
      gameState.phase === 'waiting' ||
      gameState.phase === 'showdown' ||
      gameState.pendingInsuranceRunout ||
      gameState.pendingSqueezeCard ||
      gameState.activeSeatIndex === null
    ) {
      return;
    }
    const activeSeat = gameState.seats[gameState.activeSeatIndex];
    if (!activeSeat?.isHuman) return;

    const tid = activeTable.id;
    const interval = window.setInterval(() => {
      setSessionsMap((prevMap) => {
        const cur = prevMap[tid];
        if (!cur) return prevMap;
        if (cur.turnSecondsLeft <= 1) return { ...prevMap, [tid]: { ...cur, turnSecondsLeft: 0 } };
        return { ...prevMap, [tid]: { ...cur, turnSecondsLeft: cur.turnSecondsLeft - 1 } };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [
    gameState.phase,
    gameState.activeSeatIndex,
    gameState.seats,
    gameState.pendingInsuranceRunout,
    gameState.pendingSqueezeCard,
    activeTable.id,
  ]);

  useEffect(() => {
    if (
      gameState.phase !== 'waiting' &&
      gameState.phase !== 'showdown' &&
      !gameState.pendingInsuranceRunout &&
      !gameState.pendingSqueezeCard &&
      gameState.activeSeatIndex !== null &&
      gameState.seats[gameState.activeSeatIndex]?.isHuman &&
      gameState.turnSecondsLeft >= 1 &&
      gameState.turnSecondsLeft <= 8
    ) {
      if (gameState.turnSecondsLeft <= 5) {
        soundEngine.playCriticalCountdown(gameState.turnSecondsLeft);
      } else {
        soundEngine.playCountdownTick(gameState.turnSecondsLeft);
      }
    }
  }, [
    gameState.turnSecondsLeft,
    gameState.phase,
    gameState.activeSeatIndex,
    gameState.seats,
    gameState.pendingInsuranceRunout,
    gameState.pendingSqueezeCard,
  ]);

  useEffect(() => {
    if (
      gameState.turnSecondsLeft === 0 &&
      gameState.activeSeatIndex !== null &&
      gameState.seats[gameState.activeSeatIndex]?.isHuman
    ) {
      const human = gameState.seats[gameState.activeSeatIndex];
      const canCheck = human.currentBet >= gameState.highestBet;
      applyAction(activeTable.id, human.seatIndex, canCheck ? 'check' : 'fold');
    }
  }, [
    gameState.turnSecondsLeft,
    gameState.activeSeatIndex,
    gameState.seats,
    gameState.highestBet,
    activeTable.id,
    applyAction,
  ]);

  const seatUserIntoRoom = useCallback((target: PokerTableConfig) => {
    const user = currentUserRef.current;
    if (!user) return target;

    const member = {
      userId: user.id,
      username: user.username,
      initials: user.avatarInitials,
      avatarColor: user.avatarColor,
    };

    const existingMembers = target.joinedUsers ?? [];
    const updatedTable: PokerTableConfig = existingMembers.some((m) => m.userId === user.id)
      ? target
      : {
          ...target,
          joinedUsers: [...existingMembers, member],
        };

    setTables((prev) => prev.map((t) => (t.id === updatedTable.id ? updatedTable : t)));

    setSessionsMap((prevMap) => {
      const existing = prevMap[updatedTable.id] ?? createInitialGameState(updatedTable, user);
      const alreadySeated = existing.seats.some((s) => (s.userId ?? s.id) === user.id);
      if (alreadySeated) {
        return {
          ...prevMap,
          [updatedTable.id]: {
            ...existing,
            seats: normalizeSeatsForViewer(existing.seats, user.id),
          },
        };
      }

      const isMidHand = existing.phase !== 'waiting' && existing.phase !== 'showdown';
      const botIndex = existing.seats.findIndex((s) => !s.isRealPlayer);
      const nextSeats = [...existing.seats];
      const userStack = getEffectiveStackForTable(updatedTable, user);

      if (nextSeats.length < updatedTable.maxPlayers) {
        nextSeats.push({
          seatIndex: nextSeats.length,
          id: user.id,
          userId: user.id,
          name: user.username,
          initials: user.avatarInitials,
          avatarColor: user.avatarColor,
          isHuman: true,
          isRealPlayer: true,
          points: userStack,
          currentBet: 0,
          totalBetInHand: 0,
          cards: [],
          folded: isMidHand,
          allIn: false,
          hasActedThisRound: isMidHand,
          lastActionLabel: isMidHand ? 'Espera sig. mano' : 'Listo',
          isEliminated: false,
          hud: buildBaselineHud(user.id, true, user),
        });
      } else if (botIndex >= 0) {
        nextSeats[botIndex] = {
          ...nextSeats[botIndex],
          id: user.id,
          userId: user.id,
          name: user.username,
          initials: user.avatarInitials,
          avatarColor: user.avatarColor,
          isHuman: true,
          isRealPlayer: true,
          points: userStack,
          botStyle: undefined,
          hud: buildBaselineHud(user.id, true, user),
        };
      }

      dirtySyncTablesRef.current.add(updatedTable.id);
      return {
        ...prevMap,
        [updatedTable.id]: {
          ...existing,
          seats: normalizeSeatsForViewer(nextSeats, user.id),
          actionFeed: [
            {
              id: `seat-real-${Date.now()}`,
              playerName: user.username,
              text: 'se ha unido a la sala.',
              phase: existing.phase,
              isReferee: true,
            },
            ...existing.actionFeed,
          ].slice(0, 16),
        },
      };
    });

    syncBusRef.current?.emit({
      type: 'TABLE_UPSERT',
      senderTabId: TAB_CLIENT_ID,
      table: updatedTable,
    });
    syncBusRef.current?.emit({
      type: 'ROOM_SEAT_CLAIM',
      senderTabId: TAB_CLIENT_ID,
      tableId: updatedTable.id,
      user: {
        id: user.id,
        username: user.username,
        initials: user.avatarInitials,
        avatarColor: user.avatarColor,
        pointsBalance: user.pointsBalance,
      },
    });
    return updatedTable;
  }, []);

  const openOrFocusTable = useCallback(
    (target: PokerTableConfig) => {
      const updatedTarget = seatUserIntoRoom(target);
      setOpenTableIds((prev) => {
        if (prev.includes(updatedTarget.id)) return prev;
        if (prev.length >= 4) {
          return [...prev.slice(1), updatedTarget.id];
        }
        return [...prev, updatedTarget.id];
      });

      setSessionsMap((prevMap) => {
        if (prevMap[updatedTarget.id]) return prevMap;
        return {
          ...prevMap,
          [updatedTarget.id]: createInitialGameState(updatedTarget, currentUserRef.current),
        };
      });

      setActiveTableId(updatedTarget.id);
      setActiveView('table');
    },
    [seatUserIntoRoom]
  );

  const joinTable = useCallback(
    (tableId: string) => {
      const target = tables.find((t) => t.id === tableId);
      if (!target) return;

      if (target.mode === 'spin_go') {
        const pool = [2, 3, 5, 10, 25];
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        setSpinGoPending({ table: target, multiplier: chosen });
        return;
      }

      openOrFocusTable(target);
      soundEngine.playNotification();
      pushNotification('Mesa lista', `Sentado en ${target.name}.`, 'info');
    },
    [tables, openOrFocusTable, pushNotification]
  );

  const openSpinGoWheel = useCallback(() => {
    const spinTable =
      tables.find((t) => t.mode === 'spin_go') ?? {
        ...activeTableRef.current,
        id: 'table-spin-go-3max',
        name: 'Spin & Go 3-Max Turbo',
        mode: 'spin_go' as TableMode,
        maxPlayers: 3,
      };
    const pool = [2, 3, 5, 10, 25, 100];
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    triggerHaptic('spin', preferencesRef.current.hapticsEnabled);
    soundEngine.playNotification();
    setSpinGoPending({ table: spinTable, multiplier: chosen });
  }, [tables]);

  const closeSpinGoModal = useCallback(() => {
    setSpinGoPending(null);
  }, []);

  const confirmSpinGoModal = useCallback(() => {
    if (!spinGoPending) return;
    const { table, multiplier } = spinGoPending;
    const prizePoolPoints = table.entryPoints * 3 * multiplier;
    const updatedTable: PokerTableConfig = {
      ...table,
      spinMultiplier: multiplier,
      prizePoolPoints,
    };
    setTables((prev) => prev.map((t) => (t.id === table.id ? updatedTable : t)));
    void upsertTableToSupabase(updatedTable);
    setSessionsMap((prevMap) => ({
      ...prevMap,
      [table.id]: createInitialGameState(updatedTable, currentUserRef.current),
    }));
    openOrFocusTable(updatedTable);
    setSpinGoPending(null);
    soundEngine.playWin();
    pushNotification(
      `Spin & Go ${multiplier}x`,
      `Mesa iniciada por un premio de ${prizePoolPoints.toLocaleString('es-ES')} pts.`,
      'success'
    );
  }, [spinGoPending, openOrFocusTable, pushNotification]);

  const quickSeat = useCallback(
    (preferredVariant: PokerGameVariant | 'all' = 'all') => {
      const pool =
        preferredVariant === 'all' ? tables : tables.filter((t) => t.variant === preferredVariant);
      const chosen = pool[0] ?? tables[0];
      if (!chosen) return;
      openOrFocusTable(chosen);
      soundEngine.playCardDeal();
      pushNotification('Asiento Rápido (Quick Seat)', `Conectado a ${chosen.name}.`, 'success');
    },
    [tables, openOrFocusTable, pushNotification]
  );


  const copyRoomInvite = useCallback(
    (codeOrTableId: string, label?: string) => {
      const url = buildRoomInviteUrl(codeOrTableId);
      try {
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(url);
        }
      } catch {
        // ignore clipboard restrictions
      }
      soundEngine.playNotification();
      pushNotification(
        'Invitación Lista',
        label
          ? `Enlace y código ${codeOrTableId} copiados para ${label}.`
          : `Enlace de sala (${codeOrTableId}) copiado al portapapeles.`,
        'success'
      );
    },
    [pushNotification]
  );

  const switchOpenTable = useCallback((tableId: string) => {
    setActiveTableId(tableId);
    setActiveView('table');
  }, []);

  const addQuickMultiTable = useCallback(() => {
    if (openTableIds.length >= 4) {
      pushNotification('Límite Multi-Mesa', 'Puedes mantener hasta 4 mesas activas simultáneamente.', 'warning');
      return;
    }
    const candidate = tables.find((t) => !openTableIds.includes(t.id) && t.mode !== 'spin_go') ?? tables[0];
    if (!candidate) return;
    openOrFocusTable(candidate);
    pushNotification('Multi-Mesa Activa', `Mesa ${candidate.name} añadida a tu barra superior.`, 'info');
  }, [openTableIds, tables, openOrFocusTable, pushNotification]);

  const leaveFriendlyMatch = useCallback(
    (tableId?: string) => {
      const tid = tableId ?? activeTableRef.current.id;
      const targetTable = tablesRef.current.find((t) => t.id === tid) ?? activeTableRef.current;
      const user = currentUserRef.current;

      if (user) {
        setUsers((prev) =>
          prev.map((u) => {
            if (u.id !== user.id) return u;
            const updated: UserProfile = {
              ...u,
              friendlyPoints: DEFAULT_FRIENDLY_POINTS,
            };
            void syncProfileToSupabase(updated);
            return updated;
          })
        );

        const nextJoined = (targetTable.joinedUsers ?? []).filter((m) => m.userId !== user.id);
        const updatedTable: PokerTableConfig = {
          ...targetTable,
          joinedUsers: nextJoined,
        };
        setTables((prev) => prev.map((t) => (t.id === tid ? updatedTable : t)));
        void upsertTableToSupabase(updatedTable);
        syncBusRef.current?.emit({
          type: 'TABLE_UPSERT',
          senderTabId: TAB_CLIENT_ID,
          table: updatedTable,
        });

        setSessionsMap((prevMap) => ({
          ...prevMap,
          [tid]: createInitialGameState(
            updatedTable,
            { ...user, friendlyPoints: DEFAULT_FRIENDLY_POINTS }
          ),
        }));
      }

      const remaining = openTableIds.filter((id) => id !== tid);
      if (remaining.length > 0) {
        setOpenTableIds(remaining);
        if (activeTableId === tid) {
          setActiveTableId(remaining[0]);
        }
      } else {
        const fallback = tablesRef.current.find((t) => t.id !== tid) ?? tablesRef.current[0];
        if (fallback) {
          setOpenTableIds([fallback.id]);
          setActiveTableId(fallback.id);
        }
        setActiveView('lobby');
      }

      soundEngine.playNotification();
      pushNotification(
        'Saliste de la Partida Amistosa',
        `Tus ${DEFAULT_FRIENDLY_POINTS.toLocaleString('es-ES')} pts amistosos se han restablecido automáticamente (sin afectar tus puntos reales).`,
        'success'
      );
    },
    [openTableIds, activeTableId, pushNotification]
  );

  const closeOpenTable = useCallback(
    (tableId: string) => {
      const tbl = tablesRef.current.find((t) => t.id === tableId);
      if (tbl?.isFriendly && currentUserRef.current) {
        leaveFriendlyMatch(tableId);
        return;
      }
      if (openTableIds.length <= 1) return;
      const remaining = openTableIds.filter((id) => id !== tableId);
      setOpenTableIds(remaining);
      if (activeTableId === tableId) {
        setActiveTableId(remaining[0]);
      }
    },
    [openTableIds, activeTableId, leaveFriendlyMatch]
  );

  const openTableSummaries = useMemo<OpenTableSummary[]>(() => {
    return openTableIds
      .map((tid) => {
        const tbl = tables.find((t) => t.id === tid);
        const st = sessionsMap[tid];
        if (!tbl) return null;
        const human = st?.seats.find((s) => s.isHuman);
        return {
          table: tbl,
          humanCards: human?.cards ?? [],
          isHumanTurn:
            Boolean(st && human) &&
            st.activeSeatIndex === human?.seatIndex &&
            st.phase !== 'waiting' &&
            st.phase !== 'showdown',
          phase: st?.phase ?? 'waiting',
          pot: st?.pot ?? 0,
        };
      })
      .filter((x): x is OpenTableSummary => x !== null);
  }, [openTableIds, tables, sessionsMap]);

  const createTable = useCallback(
    (config: Omit<PokerTableConfig, 'id' | 'status' | 'createdBy'>) => {
      const user = currentUserRef.current;
      const isCommonUser = !user || user.role === 'usuario_comun';
      const canCompetitive = Boolean(user && (user.role === 'admin' || hasActiveClubPrivilege(user)));
      const forceFriendly = isCommonUser || !canCompetitive || Boolean(config.isFriendly);

      if (isCommonUser && !config.isFriendly) {
        pushNotification(
          'Mesa Amistosa Activada',
          'Los usuarios comunes crean mesas amistosas (20,000 pts amistosos) sin afectar puntos reales.',
          'info'
        );
      } else if (!canCompetitive && !config.isFriendly && user?.role === 'club_privado') {
        pushNotification(
          'Cuota Club Privado Pendiente',
          'Se abrió como Mesa Amistosa. Activa tu cuota mensual para crear mesas competitivas de puntos reales.',
          'warning'
        );
      }

      const inviteCode =
        config.inviteCode?.trim().toUpperCase() ||
        `BUNKER-${Math.floor(1000 + Math.random() * 8999)}`;
      const newTable: PokerTableConfig = {
        ...config,
        mode: forceFriendly
          ? config.mode === 'club_privado'
            ? 'club_privado'
            : 'mesa_libre'
          : config.mode,
        isFriendly: forceFriendly,
        startingStack: forceFriendly ? DEFAULT_FRIENDLY_POINTS : config.startingStack,
        entryPoints: forceFriendly ? 0 : config.entryPoints,
        inviteCode,
        id: `table-${Date.now()}`,
        status: 'Activa',
        createdBy: user?.username ?? 'Jugador',
        hostUserId: user?.id,
        isRealPlayersRoom: true,
        allowBotFill: config.allowBotFill ?? true,
        joinedUsers: user
          ? [
              {
                userId: user.id,
                username: user.username,
                initials: user.avatarInitials,
                avatarColor: user.avatarColor,
              },
            ]
          : [],
      };
      setTables((prev) => [newTable, ...prev]);
      void upsertTableToSupabase(newTable);
      syncBusRef.current?.emit({
        type: 'TABLE_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        table: newTable,
      });
      openOrFocusTable(newTable);
      pushNotification(
        forceFriendly ? 'Mesa Amistosa Lista (20,000 pts)' : 'Sala Competitiva Creada',
        `${newTable.name} (${VARIANT_LABELS[newTable.variant]}) · Código: ${inviteCode}`,
        'success'
      );
    },
    [openOrFocusTable, pushNotification]
  );

  const updateTableConfig = useCallback(
    (tableId: string, patch: Partial<PokerTableConfig>) => {
      setTables((prev) =>
        prev.map((tb) => {
          if (tb.id !== tableId) return tb;
          const updated: PokerTableConfig = { ...tb, ...patch };
          void upsertTableToSupabase(updated);
          syncBusRef.current?.emit({
            type: 'TABLE_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            table: updated,
          });
          return updated;
        })
      );
      pushNotification('Mesa Actualizada', 'Configuración y estructura guardadas.', 'success');
    },
    [pushNotification]
  );

  const deleteTable = useCallback(
    (tableId: string) => {
      const remainingTables = tablesRef.current.filter((t) => t.id !== tableId);
      if (remainingTables.length === 0) {
        pushNotification('Acción no permitida', 'Debe quedar al menos una sala disponible.', 'warning');
        return;
      }
      const fallbackId = remainingTables[0].id;
      setTables(remainingTables);
      setOpenTableIds((prev) => {
        const filtered = prev.filter((id) => id !== tableId);
        return filtered.length > 0 ? filtered : [fallbackId];
      });
      setActiveTableId((cur) => (cur === tableId ? fallbackId : cur));
      setSessionsMap((prev) => {
        const next = { ...prev };
        delete next[tableId];
        return next;
      });
      setEventClocks((prev) => {
        const filtered = prev.filter((c) => !(c.targetType === 'table' && c.targetId === tableId));
        setFocusedClockId((cur) =>
          cur === `table:${tableId}` ? filtered[0]?.id ?? null : cur
        );
        return filtered;
      });
      void deleteTableFromSupabase(tableId);
      syncBusRef.current?.emit({
        type: 'TABLE_DELETE',
        senderTabId: TAB_CLIENT_ID,
        tableId,
      });
      pushNotification('Sala Eliminada', 'La mesa y su reloj asociado fueron eliminados.', 'warning');
    },
    [pushNotification]
  );

  const createTournament = useCallback(
    (config: Omit<TournamentItem, 'id' | 'registeredCount' | 'status'>): TournamentItem | null => {
      const user = currentUserRef.current;
      if (!canCreateTournamentsOrLeagues(user)) {
        pushNotification(
          'Permiso Denegado',
          user?.role === 'club_privado'
            ? 'Activa tu cuota mensual de Club Privado (5,000 pts o $19.99 USD/mes) para crear torneos.'
            : 'Los jugadores comunes no pueden crear torneos ni ligas. Puedes inscribirte si cumples los requisitos.',
          'error'
        );
        return null;
      }
      const isSched = Boolean(config.isScheduled);
      const inviteCode = `TOUR-${Math.floor(1000 + Math.random() * 8999)}`;
      const newTour: TournamentItem = {
        ...config,
        id: `tour-${Date.now()}`,
        inviteCode,
        hostUserId: user?.id,
        allowBotFill: config.allowBotFill ?? true,
        registeredUsers: user
          ? [
              {
                userId: user.id,
                username: user.username,
                initials: user.avatarInitials,
                avatarColor: user.avatarColor,
              },
            ]
          : [],
        registeredCount: 1,
        status: 'Abierto',
        joinedByUser: !isSched,
        preRegisteredByUser: isSched,
        reminderEnabled: isSched,
      };
      setTournaments((prev) => [newTour, ...prev]);
      void upsertTournamentToSupabase(newTour);
      syncBusRef.current?.emit({
        type: 'TOURNAMENT_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        tournament: newTour,
      });
      pushNotification(
        isSched ? 'Torneo Oficial Programado' : 'Torneo creado para usuarios',
        `${newTour.name} abierto · Código: ${inviteCode}`,
        'success'
      );
      return newTour;
    },
    [pushNotification]
  );

  const updateTournament = useCallback(
    (tournamentId: string, patch: Partial<TournamentItem>) => {
      const user = currentUserRef.current;
      if (!canCreateTournamentsOrLeagues(user)) {
        pushNotification('Permiso Denegado', 'Solo Admin o Club Privado activo pueden editar torneos.', 'error');
        return;
      }
      setTournaments((prev) =>
        prev.map((t) => {
          if (t.id !== tournamentId) return t;
          const updated: TournamentItem = { ...t, ...patch };
          if (updated.clockLevels && updated.clockLevels.length > 0) {
            const firstPlaying = updated.clockLevels.find((r) => r.type === 'level');
            if (firstPlaying) {
              updated.smallBlind = firstPlaying.smallBlind;
              updated.bigBlind = firstPlaying.bigBlind;
            }
            updated.blindSchedule = clockRowsToBlindSchedule(
              updated.clockLevels,
              updated.anteMode ?? 'per_player'
            );
          }
          void upsertTournamentToSupabase(updated);
          syncBusRef.current?.emit({
            type: 'TOURNAMENT_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            tournament: updated,
          });
          return updated;
        })
      );
      // Keep linked table synced if open
      setTables((prev) =>
        prev.map((tb) => {
          if (tb.id !== `tour-table-${tournamentId}`) return tb;
          const nextClockLevels = patch.clockLevels ?? tb.clockLevels;
          const firstLvl = nextClockLevels?.find((r) => r.type === 'level');
          const syncedTable: PokerTableConfig = {
            ...tb,
            name: patch.name ?? tb.name,
            variant: patch.variant ?? tb.variant,
            startingStack: patch.startingStack ?? tb.startingStack,
            entryPoints: patch.entryPoints ?? tb.entryPoints,
            prizePoolPoints: patch.prizePoolPoints ?? tb.prizePoolPoints,
            bountyPoints: patch.bountyPoints ?? tb.bountyPoints,
            smallBlind: firstLvl?.smallBlind ?? patch.smallBlind ?? tb.smallBlind,
            bigBlind: firstLvl?.bigBlind ?? patch.bigBlind ?? tb.bigBlind,
            anteMode: patch.anteMode ?? tb.anteMode,
            clockLevels: nextClockLevels,
            blindSchedule:
              nextClockLevels && nextClockLevels.length > 0
                ? clockRowsToBlindSchedule(nextClockLevels, patch.anteMode ?? tb.anteMode ?? 'per_player')
                : patch.blindSchedule ?? tb.blindSchedule,
            payoutDistribution: patch.payoutDistribution ?? tb.payoutDistribution,
            chips: patch.chips ?? tb.chips,
            sidePotPlayers: patch.sidePotPlayers ?? tb.sidePotPlayers,
          };
          void upsertTableToSupabase(syncedTable);
          return syncedTable;
        })
      );
      pushNotification('Torneo Actualizado', 'Niveles, premios, fichas y botes guardados.', 'success');
    },
    [pushNotification]
  );

  const deleteTournament = useCallback(
    (tournamentId: string) => {
      const user = currentUserRef.current;
      if (!canCreateTournamentsOrLeagues(user)) {
        pushNotification('Permiso Denegado', 'Solo Admin o Club Privado activo pueden eliminar torneos.', 'error');
        return;
      }
      setTournaments((prev) => prev.filter((t) => t.id !== tournamentId));
      setEventClocks((prev) => {
        const filtered = prev.filter(
          (c) => !(c.targetType === 'tournament' && c.targetId === tournamentId)
        );
        setFocusedClockId((cur) =>
          cur === `tournament:${tournamentId}` ? filtered[0]?.id ?? null : cur
        );
        return filtered;
      });
      void deleteTournamentFromSupabase(tournamentId);
      syncBusRef.current?.emit({
        type: 'TOURNAMENT_DELETE',
        senderTabId: TAB_CLIENT_ID,
        tournamentId,
      });
      pushNotification('Torneo Eliminado', 'El torneo y su reloj asignado fueron eliminados.', 'warning');
    },
    [pushNotification]
  );

  const joinTournament = useCallback(
    (tournamentId: string) => {
      const tour = tournaments.find((t) => t.id === tournamentId);
      if (!tour) return;

      const user = currentUserRef.current;
      const alreadyPaid = Boolean(
        tour.joinedByUser ||
          tour.preRegisteredByUser ||
          (user && tour.registeredUsers?.some((m) => m.userId === user.id))
      );
      if (user && !alreadyPaid && user.pointsBalance < tour.entryPoints) {
        pushNotification(
          'Puntos insuficientes',
          `Necesitas ${tour.entryPoints} pts para inscribirte en este torneo.`,
          'error'
        );
        return;
      }

      if (user && !alreadyPaid && tour.entryPoints > 0) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === user.id
              ? {
                  ...u,
                  pointsBalance: Math.max(0, u.pointsBalance - tour.entryPoints),
                  stats: {
                    ...u.stats,
                    tournamentsPlayed: u.stats.tournamentsPlayed + 1,
                  },
                }
              : u
          )
        );
      }

      const nextRegisteredUsers =
        user && !(tour.registeredUsers ?? []).some((m) => m.userId === user.id)
          ? [
              ...(tour.registeredUsers ?? []),
              {
                userId: user.id,
                username: user.username,
                initials: user.avatarInitials,
                avatarColor: user.avatarColor,
              },
            ]
          : tour.registeredUsers ?? [];

      const updatedTour: TournamentItem = {
        ...tour,
        registeredUsers: nextRegisteredUsers,
        registeredCount: Math.max(
          nextRegisteredUsers.length,
          Math.min(tour.maxPlayers, tour.registeredCount + (alreadyPaid ? 0 : 1))
        ),
        status: 'En Curso',
        joinedByUser: true,
        preRegisteredByUser: true,
      };

      setTournaments((prev) => prev.map((t) => (t.id === tournamentId ? updatedTour : t)));
      void upsertTournamentToSupabase(updatedTour);
      syncBusRef.current?.emit({
        type: 'TOURNAMENT_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        tournament: updatedTour,
      });

      const isSpin = tour.format === 'Spin & Go 3-Max';
      const existingTourTable = tablesRef.current.find((tb) => tb.id === `tour-table-${tour.id}`);
      const tourTable: PokerTableConfig = existingTourTable
        ? {
            ...existingTourTable,
            joinedUsers: nextRegisteredUsers,
          }
        : {
            id: `tour-table-${tour.id}`,
            name: tour.name,
            mode: isSpin ? 'spin_go' : 'torneo',
            variant: tour.variant,
            potStructure: 'Ciegas Progresivas',
            smallBlind: tour.smallBlind,
            bigBlind: tour.bigBlind,
            startingStack: tour.startingStack,
            entryPoints: tour.entryPoints,
            maxPlayers: tour.maxPlayers,
            leagueName: tour.leagueName,
            prizePoolPoints: tour.prizePoolPoints,
            bountyPoints: tour.bountyPoints,
            bubbleProtection: tour.bubbleProtected ?? true,
            blindSchedule:
              tour.blindSchedule ?? buildBlindSchedule(tour.smallBlind, tour.bigBlind, tour.speedLabel ?? 'Turbo'),
            payoutDistribution: tour.payoutDistribution ?? (tour.maxPlayers <= 3 ? [100] : [65, 35]),
            speedLabel: tour.speedLabel ?? 'Turbo',
            status: 'En Torneo',
            createdBy: tour.format,
            inviteCode: tour.inviteCode,
            isRealPlayersRoom: true,
            allowBotFill: tour.allowBotFill ?? true,
            joinedUsers: nextRegisteredUsers,
          };

      setTables((prev) => [tourTable, ...prev.filter((tb) => tb.id !== tourTable.id)]);
      void upsertTableToSupabase(tourTable);

      if (isSpin) {
        const pool = [2, 3, 5, 10, 25];
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        setSpinGoPending({ table: tourTable, multiplier: chosen });
        return;
      }

      openOrFocusTable(tourTable);
      soundEngine.playWin();
      pushNotification('Inscrito en torneo', `Mesa de ${tour.name} iniciada.`, 'success');
    },
    [tournaments, openOrFocusTable, pushNotification]
  );

  const createPrivateClub = useCallback(
    async (config: {
      name: string;
      description: string;
      inviteCode?: string;
      defaultVariant: PokerGameVariant;
      accentColor: string;
      isPrivate: boolean;
      requiresPassword?: boolean;
      clubPassword?: string;
      defaultSmallBlind?: number;
      defaultBigBlind?: number;
      defaultStartingStack?: number;
      defaultAnteMode?: AnteMode;
      allowMemberBlindControl?: boolean;
    }): Promise<PrivateClub | null> => {
      const user = currentUserRef.current;
      if (!user) return null;
      if (!canCreatePrivateClub(user)) {
        pushNotification(
          'Permiso de Club Privado Requerido',
          user.role === 'club_privado'
            ? 'Activa tu cuota mensual (5,000 pts o $19.99 USD/mes) para crear clubes privados.'
            : 'Solo cuentas Admin o Club Privado activas pueden fundar un club privado. Puedes unirte a clubes mediante código.',
          'error'
        );
        return null;
      }

      const cleanCode =
        config.inviteCode?.trim().toUpperCase().replace(/\s+/g, '-') ||
        `CLUB-${Math.floor(1000 + Math.random() * 8999)}`;
      const sb = Math.max(5, Math.round(config.defaultSmallBlind ?? 50));
      const bb = Math.max(sb * 2, Math.round(config.defaultBigBlind ?? sb * 2));
      const cleanPwd = config.clubPassword?.trim() || '';
      const hasPwd = Boolean(config.requiresPassword && cleanPwd.length > 0);
      const accessPasswordHash = hasPwd ? await hashPasswordSha256(cleanPwd) : undefined;

      const newClub: PrivateClub = {
        id: `club-${Date.now()}`,
        name: config.name.trim() || `Club de ${user.username}`,
        description:
          config.description.trim() ||
          'Club privado con mesas personalizadas, control de ciegas para miembros y acceso mediante código de invitación.',
        inviteCode: cleanCode,
        ownerId: user.id,
        ownerName: user.username,
        accentColor: config.accentColor || '#E11D48',
        isPrivate: config.isPrivate,
        requiresPassword: hasPwd,
        accessPasswordHash,
        monthlyFeeExempt: isClubFeeExemptUser(user),
        monthlyFeePoints: CLUB_PRIVADO_MONTHLY_FEE_POINTS,
        monthlyFeeUsd: CLUB_PRIVADO_MONTHLY_FEE_USD,
        defaultVariant: config.defaultVariant,
        defaultSmallBlind: sb,
        defaultBigBlind: bb,
        defaultStartingStack: Math.max(1000, Math.round(config.defaultStartingStack ?? 10000)),
        defaultAnteMode: config.defaultAnteMode ?? 'per_player',
        allowMemberBlindControl: config.allowMemberBlindControl ?? true,
        createdAt: new Date().toISOString().slice(0, 10),
        members: [
          {
            userId: user.id,
            username: user.username,
            initials: user.avatarInitials,
            avatarColor: user.avatarColor,
            role: 'owner',
            joinedAt: new Date().toISOString().slice(0, 10),
          },
        ],
      };
      setPrivateClubs((prev) => [newClub, ...prev]);
      void upsertClubToSupabase(newClub);
      syncBusRef.current?.emit({
        type: 'CLUB_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        club: newClub,
      });
      soundEngine.playWin();
      pushNotification('Club Privado Creado', `${newClub.name} · Código: ${newClub.inviteCode}`, 'success');
      return newClub;
    },
    [pushNotification]
  );

  const updatePrivateClub = useCallback(
    (
      clubId: string,
      patch: Partial<
        Pick<
          PrivateClub,
          | 'name'
          | 'description'
          | 'defaultVariant'
          | 'accentColor'
          | 'isPrivate'
          | 'defaultSmallBlind'
          | 'defaultBigBlind'
          | 'defaultStartingStack'
          | 'defaultAnteMode'
          | 'allowMemberBlindControl'
        >
      >
    ) => {
      setPrivateClubs((prev) =>
        prev.map((c) => {
          if (c.id !== clubId) return c;
          const updated: PrivateClub = { ...c, ...patch };
          void upsertClubToSupabase(updated);
          syncBusRef.current?.emit({
            type: 'CLUB_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            club: updated,
          });
          return updated;
        })
      );
      pushNotification('Club Actualizado', 'Configuración de club y ciegas guardada.', 'success');
    },
    [pushNotification]
  );

  const regenerateClubCode = useCallback(
    (clubId: string) => {
      const nextCode = `VIP-${Math.floor(1000 + Math.random() * 8999)}`;
      setPrivateClubs((prev) =>
        prev.map((c) => {
          if (c.id !== clubId) return c;
          const updated: PrivateClub = { ...c, inviteCode: nextCode };
          void upsertClubToSupabase(updated);
          syncBusRef.current?.emit({
            type: 'CLUB_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            club: updated,
          });
          return updated;
        })
      );
      pushNotification('Código Renovado', `Nuevo código de invitación: ${nextCode}`, 'info');
    },
    [pushNotification]
  );

  const deletePrivateClub = useCallback(
    (clubId: string) => {
      const target = privateClubs.find((c) => c.id === clubId);
      setPrivateClubs((prev) => prev.filter((c) => c.id !== clubId));
      void deleteClubFromSupabase(clubId);
      if (target) {
        syncBusRef.current?.emit({
          type: 'CLUB_UPSERT',
          senderTabId: TAB_CLIENT_ID,
          club: target,
          deleted: true,
        });
      }
      pushNotification('Club Cerrado', 'El club privado fue eliminado.', 'warning');
    },
    [privateClubs, pushNotification]
  );

  const leavePrivateClub = useCallback(
    (clubId: string) => {
      const user = currentUserRef.current;
      if (!user) return;
      setPrivateClubs((prev) =>
        prev.map((c) => {
          if (c.id !== clubId) return c;
          const updated: PrivateClub = {
            ...c,
            members: c.members.filter((m) => m.userId !== user.id),
          };
          void upsertClubToSupabase(updated);
          syncBusRef.current?.emit({
            type: 'CLUB_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            club: updated,
          });
          return updated;
        })
      );
      pushNotification('Saliste del Club', 'Ya no formas parte de este club privado.', 'info');
    },
    [pushNotification]
  );

  const removeClubMember = useCallback(
    (clubId: string, memberUserId: string) => {
      setPrivateClubs((prev) =>
        prev.map((c) => {
          if (c.id !== clubId) return c;
          const updated: PrivateClub = {
            ...c,
            members: c.members.filter((m) => m.userId !== memberUserId || m.role === 'owner'),
          };
          void upsertClubToSupabase(updated);
          syncBusRef.current?.emit({
            type: 'CLUB_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            club: updated,
          });
          return updated;
        })
      );
      pushNotification('Miembro Removido', 'El jugador fue retirado del club privado.', 'info');
    },
    [pushNotification]
  );

  const createClubTable = useCallback(
    (clubId: string, config: Omit<PokerTableConfig, 'id' | 'status' | 'createdBy' | 'clubId'>) => {
      const user = currentUserRef.current;
      const club = privateClubs.find((c) => c.id === clubId);
      const isFriendlyClubTable = Boolean(config.isFriendly || user?.role === 'usuario_comun');
      const inviteCode =
        config.inviteCode?.trim().toUpperCase() ||
        `MESA-${Math.floor(1000 + Math.random() * 8999)}`;
      const newTable: PokerTableConfig = {
        ...config,
        isFriendly: isFriendlyClubTable,
        startingStack: isFriendlyClubTable ? DEFAULT_FRIENDLY_POINTS : config.startingStack,
        entryPoints: isFriendlyClubTable ? 0 : config.entryPoints,
        id: `table-club-${Date.now()}`,
        clubId,
        mode: 'club_privado',
        inviteCode,
        status: 'Activa',
        createdBy: user?.username ?? 'Anfitrión',
        hostUserId: user?.id,
        isRealPlayersRoom: true,
        allowBotFill: config.allowBotFill ?? false,
        leagueName: club?.name ?? config.leagueName,
        joinedUsers: user
          ? [
              {
                userId: user.id,
                username: user.username,
                initials: user.avatarInitials,
                avatarColor: user.avatarColor,
              },
            ]
          : [],
      };
      setTables((prev) => [newTable, ...prev]);
      void upsertTableToSupabase(newTable);
      syncBusRef.current?.emit({
        type: 'TABLE_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        table: newTable,
      });
      openOrFocusTable(newTable);
      pushNotification(
        'Mesa Privada de Club Creada',
        `${newTable.name} en ${club?.name ?? 'Club Privado'} · Código: ${inviteCode}`,
        'success'
      );
    },
    [privateClubs, openOrFocusTable, pushNotification]
  );

  const adjustClubTableBlinds = useCallback(
    (clubId: string, tableId: string, smallBlind: number, bigBlind: number): boolean => {
      const user = currentUserRef.current;
      const club = privateClubs.find((c) => c.id === clubId);
      if (!club || !user) return false;
      const isOwnerOrAdmin =
        user.role === 'admin' ||
        club.ownerId === user.id ||
        club.members.some((m) => m.userId === user.id && (m.role === 'owner' || m.role === 'admin'));
      const isMember = club.members.some((m) => m.userId === user.id);
      if (!isOwnerOrAdmin && !(isMember && club.allowMemberBlindControl !== false)) {
        pushNotification(
          'Control de Ciegas Restringido',
          'Solo el anfitrión del club puede ajustar ciegas en este momento.',
          'warning'
        );
        return false;
      }

      const sb = Math.max(5, Math.round(smallBlind));
      const bb = Math.max(sb * 2, Math.round(bigBlind));

      setTables((prev) =>
        prev.map((tb) => {
          if (tb.id !== tableId) return tb;
          const updated: PokerTableConfig = {
            ...tb,
            smallBlind: sb,
            bigBlind: bb,
          };
          void upsertTableToSupabase(updated);
          syncBusRef.current?.emit({
            type: 'TABLE_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            table: updated,
          });
          return updated;
        })
      );

      setSessionsMap((prev) => {
        const cur = prev[tableId];
        if (!cur) return prev;
        const notice: ActionFeedEntry = {
          id: `blind-ctrl-${Date.now()}`,
          playerName: 'Control de Club',
          text: `${user.username} ajustó las ciegas de la mesa a ${sb}/${bb} pts.`,
          phase: cur.phase,
          isReferee: true,
        };
        const nextState: PokerGameState = {
          ...cur,
          effectiveSmallBlind: sb,
          effectiveBigBlind: bb,
          actionFeed: [notice, ...cur.actionFeed].slice(0, 22),
          refereeRuling: `Ciegas del club actualizadas a ${sb}/${bb} pts por ${user.username}.`,
        };
        void upsertRoomStateToSupabase(tableId, nextState);
        syncBusRef.current?.emit({
          type: 'ROOM_STATE_SYNC',
          senderTabId: TAB_CLIENT_ID,
          tableId,
          state: nextState,
          sentAt: Date.now(),
        });
        return { ...prev, [tableId]: nextState };
      });

      soundEngine.playNotification();
      pushNotification('Ciegas Actualizadas', `Nueva estructura ${sb}/${bb} pts aplicada en la mesa.`, 'success');
      return true;
    },
    [privateClubs, pushNotification]
  );

  const joinPrivateClubByCode = useCallback(
    async (inviteCode: string, clubPassword?: string): Promise<boolean> => {
      const clean = inviteCode.trim().toUpperCase();
      if (!clean) return false;

      const clubMatch = privateClubs.find(
        (c) =>
          c.inviteCode.toUpperCase() === clean ||
          c.id.toUpperCase() === clean ||
          c.name.trim().toUpperCase() === clean
      );
      if (clubMatch) {
        const user = currentUserRef.current;
        const alreadyMember = Boolean(user && clubMatch.members.some((m) => m.userId === user.id));
        const isAdminOrOwner = Boolean(
          user && (user.role === 'admin' || clubMatch.ownerId === user.id)
        );
        if (clubMatch.requiresPassword && clubMatch.accessPasswordHash && !alreadyMember && !isAdminOrOwner) {
          const cleanPwd = clubPassword?.trim() || '';
          if (!cleanPwd) {
            pushNotification(
              'Contraseña Requerida',
              `El club ${clubMatch.name} requiere contraseña para acceder.`,
              'warning'
            );
            return false;
          }
          const candidateHash = await hashPasswordSha256(cleanPwd);
          if (candidateHash !== clubMatch.accessPasswordHash) {
            pushNotification(
              'Contraseña de Club Incorrecta',
              `Verifica la contraseña para ingresar a ${clubMatch.name}.`,
              'error'
            );
            return false;
          }
        }

        if (user && !alreadyMember) {
          const updatedClub: PrivateClub = {
            ...clubMatch,
            members: [
              ...clubMatch.members,
              {
                userId: user.id,
                username: user.username,
                initials: user.avatarInitials,
                avatarColor: user.avatarColor,
                role: 'member',
                joinedAt: new Date().toISOString().slice(0, 10),
              },
            ],
          };
          setPrivateClubs((prev) => prev.map((c) => (c.id === clubMatch.id ? updatedClub : c)));
          void upsertClubToSupabase(updatedClub);
          syncBusRef.current?.emit({
            type: 'CLUB_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            club: updatedClub,
          });
        }
        const clubTable = tables.find((t) => t.clubId === clubMatch.id);
        soundEngine.playWin();
        if (clubTable) {
          openOrFocusTable(clubTable);
          pushNotification('Acceso al Club', `Bienvenido a ${clubMatch.name}. Entrando a ${clubTable.name}.`, 'success');
        } else {
          setActiveView('lobby');
          pushNotification('Acceso al Club', `Te uniste a ${clubMatch.name}.`, 'success');
        }
        return true;
      }

      const match = tables.find(
        (t) => t.inviteCode?.toUpperCase() === clean || t.id.toUpperCase() === clean
      );
      if (match) {
        openOrFocusTable(match);
        soundEngine.playWin();
        pushNotification('Sala Multijugador', `Conectado a ${match.name}.`, 'success');
        return true;
      }
      const tourMatch = tournaments.find(
        (t) => t.inviteCode?.toUpperCase() === clean || t.id.toUpperCase() === clean
      );
      if (tourMatch) {
        joinTournament(tourMatch.id);
        return true;
      }
      pushNotification('Código no encontrado', 'Verifica el código de invitación del club, sala o torneo.', 'error');
      return false;
    },
    [privateClubs, tables, tournaments, openOrFocusTable, joinTournament, pushNotification]
  );

  const preRegisterTournament = useCallback(
    (tournamentId: string) => {
      const tour = tournaments.find((t) => t.id === tournamentId);
      if (!tour || tour.preRegisteredByUser || tour.joinedByUser) return;
      const user = currentUserRef.current;
      if (user && user.pointsBalance < tour.entryPoints) {
        pushNotification(
          'Puntos insuficientes',
          `Necesitas ${tour.entryPoints.toLocaleString('es-ES')} pts para reservar asiento en ${tour.name}.`,
          'error'
        );
        return;
      }

      if (user && tour.entryPoints > 0) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === user.id
              ? {
                  ...u,
                  pointsBalance: Math.max(0, u.pointsBalance - tour.entryPoints),
                  stats: {
                    ...u.stats,
                    tournamentsPlayed: u.stats.tournamentsPlayed + 1,
                  },
                }
              : u
          )
        );
      }

      setTournaments((prev) =>
        prev.map((t) => {
          if (t.id !== tournamentId) return t;
          const updated: TournamentItem = {
            ...t,
            registeredCount: Math.min(t.maxPlayers, t.registeredCount + 1),
            preRegisteredByUser: true,
            reminderEnabled: true,
          };
          void upsertTournamentToSupabase(updated);
          return updated;
        })
      );

      soundEngine.playChipStack();
      pushNotification(
        'Asiento Reservado',
        `Pre-registro confirmado en ${tour.name}. Recibirás alertas antes del inicio.`,
        'success'
      );
    },
    [tournaments, pushNotification]
  );

  const cancelTournamentPreReg = useCallback(
    (tournamentId: string) => {
      const tour = tournaments.find((t) => t.id === tournamentId);
      if (!tour || !tour.preRegisteredByUser || tour.joinedByUser || tour.status !== 'Abierto') return;
      const user = currentUserRef.current;
      if (user && tour.entryPoints > 0) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === user.id
              ? {
                  ...u,
                  pointsBalance: u.pointsBalance + tour.entryPoints,
                  stats: {
                    ...u.stats,
                    tournamentsPlayed: Math.max(0, u.stats.tournamentsPlayed - 1),
                  },
                }
              : u
          )
        );
      }

      setTournaments((prev) =>
        prev.map((t) => {
          if (t.id !== tournamentId) return t;
          const updated: TournamentItem = {
            ...t,
            registeredCount: Math.max(1, t.registeredCount - 1),
            preRegisteredByUser: false,
            reminderEnabled: false,
          };
          void upsertTournamentToSupabase(updated);
          return updated;
        })
      );

      pushNotification(
        'Reserva Cancelada',
        `Se reembolsaron ${tour.entryPoints.toLocaleString('es-ES')} pts de ${tour.name}.`,
        'info'
      );
    },
    [tournaments, pushNotification]
  );

  const toggleTournamentReminder = useCallback(
    (tournamentId: string) => {
      const target = tournaments.find((t) => t.id === tournamentId);
      if (!target) return;
      const nextVal = !target.reminderEnabled;
      setTournaments((prev) =>
        prev.map((t) => {
          if (t.id !== tournamentId) return t;
          const updated = { ...t, reminderEnabled: nextVal };
          void upsertTournamentToSupabase(updated);
          return updated;
        })
      );
      pushNotification(
        nextVal ? 'Alerta Activada' : 'Alerta Desactivada',
        nextVal
          ? `Te avisaremos antes de que comience ${target.name}.`
          : `Recordatorio desactivado para ${target.name}.`,
        'info'
      );
    },
    [tournaments, pushNotification]
  );

  const joinTournamentRef = useRef(joinTournament);
  joinTournamentRef.current = joinTournament;

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setTournamentClockNow(now);

      const toAutoLaunch: string[] = [];
      const notificationsToSend: { title: string; message: string; type: AppNotification['type']; sound?: 'tick' | 'critical' }[] = [];

      setTournaments((prev) => {
        let changed = false;
        const next = prev.map((t) => {
          if (!t.isScheduled || !t.scheduledStartAt || t.status !== 'Abierto') return t;
          const remainingMs = t.scheduledStartAt - now;
          const watchActive = Boolean(t.preRegisteredByUser || t.reminderEnabled);

          if (remainingMs <= 0) {
            changed = true;
            if (t.preRegisteredByUser && !t.joinedByUser) {
              toAutoLaunch.push(t.id);
              return t;
            }
            // Refresh next Sit & Go scheduled slot automatically if nobody joined
            return {
              ...t,
              scheduledStartAt: now + 180_000,
              notifiedPreStart: false,
              notifiedImminent: false,
            };
          }

          if (watchActive && remainingMs <= 60_000 && remainingMs > 15_000 && !t.notifiedPreStart) {
            changed = true;
            notificationsToSend.push({
              title: 'Sit & Go inicia en < 1 min',
              message: `${t.name} comenzará en ${Math.ceil(remainingMs / 1000)}s.`,
              type: 'warning',
              sound: 'tick',
            });
            return { ...t, notifiedPreStart: true };
          }

          if (watchActive && remainingMs <= 15_000 && !t.notifiedImminent) {
            changed = true;
            notificationsToSend.push({
              title: '¡Mesa Sit & Go lista en 15s!',
              message: `Prepárate: tu asiento en ${t.name} abrirá automáticamente.`,
              type: 'success',
              sound: 'critical',
            });
            return { ...t, notifiedImminent: true };
          }

          return t;
        });
        return changed ? next : prev;
      });

      notificationsToSend.forEach((n) => {
        pushNotification(n.title, n.message, n.type);
        if (n.sound === 'critical') soundEngine.playCriticalCountdown(5);
        else if (n.sound === 'tick') soundEngine.playCountdownTick(7);
      });

      toAutoLaunch.forEach((tid) => {
        joinTournamentRef.current(tid);
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [pushNotification]);

  const createLeague = useCallback(
    (config: Omit<LeagueItem, 'id' | 'activePlayersCount' | 'leaderName'>): LeagueItem | null => {
      const user = currentUserRef.current;
      if (!canCreateTournamentsOrLeagues(user)) {
        pushNotification(
          'Permiso Denegado',
          user?.role === 'club_privado'
            ? 'Activa tu cuota mensual de Club Privado (5,000 pts o $19.99 USD/mes) para crear ligas.'
            : 'Los jugadores comunes no pueden crear ligas ni torneos.',
          'error'
        );
        return null;
      }
      const newLeague: LeagueItem = {
        ...config,
        id: `league-${Date.now()}`,
        activePlayersCount: 1,
        leaderName: user?.username ?? 'Jugador',
        joinedUserIds: user ? [user.id] : [],
        createdByUserId: user?.id,
        pointsByPosition: config.pointsByPosition ?? [50, 35, 25, 18, 12, 8, 5, 3],
        koPoints: config.koPoints ?? 2,
        payoutMode: config.payoutMode ?? 'auto',
        payoutDistribution: config.payoutDistribution ?? [50, 30, 20],
      };
      setLeagues((prev) => [newLeague, ...prev]);
      void upsertLeagueToSupabase(newLeague);
      syncBusRef.current?.emit({
        type: 'LEAGUE_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        league: newLeague,
      });
      pushNotification('Liga creada', `${newLeague.name} añadida al circuito competitivo.`, 'success');
      return newLeague;
    },
    [pushNotification]
  );

  const updateLeague = useCallback(
    (leagueId: string, patch: Partial<LeagueItem>) => {
      const user = currentUserRef.current;
      if (!canCreateTournamentsOrLeagues(user)) {
        pushNotification('Permiso Denegado', 'Solo Admin o Club Privado activo pueden editar ligas.', 'error');
        return;
      }
      setLeagues((prev) =>
        prev.map((l) => {
          if (l.id !== leagueId) return l;
          const updated: LeagueItem = { ...l, ...patch };
          void upsertLeagueToSupabase(updated);
          syncBusRef.current?.emit({
            type: 'LEAGUE_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            league: updated,
          });
          return updated;
        })
      );
      pushNotification('Liga Actualizada', 'Sistema de puntos, botes y temporada guardados.', 'success');
    },
    [pushNotification]
  );

  const deleteLeague = useCallback(
    (leagueId: string) => {
      const user = currentUserRef.current;
      if (!canCreateTournamentsOrLeagues(user)) {
        pushNotification('Permiso Denegado', 'Solo Admin o Club Privado activo pueden eliminar ligas.', 'error');
        return;
      }
      setLeagues((prev) => prev.filter((l) => l.id !== leagueId));
      void deleteLeagueFromSupabase(leagueId);
      syncBusRef.current?.emit({
        type: 'LEAGUE_DELETE',
        senderTabId: TAB_CLIENT_ID,
        leagueId,
      });
      pushNotification('Liga Eliminada', 'La liga fue eliminada permanentemente.', 'warning');
    },
    [pushNotification]
  );

  // =========================================================================
  // Multi-Clock Director Engine (concurrent clocks per tournament / table)
  // =========================================================================
  const tournamentsRef = useRef(tournaments);
  tournamentsRef.current = tournaments;
  const clockAudioMutedRef = useRef(clockAudioMuted);
  clockAudioMutedRef.current = clockAudioMuted;

  const getRowsForClockTarget = useCallback(
    (targetType: 'tournament' | 'table', targetId: string): ClockBlindRow[] => {
      if (targetType === 'tournament') {
        const tour = tournamentsRef.current.find((t) => t.id === targetId);
        return tour ? getClockRowsForTournament(tour) : [];
      }
      const tb = tablesRef.current.find((t) => t.id === targetId);
      return tb ? getClockRowsForTable(tb) : [];
    },
    []
  );

  const assignClockToTarget = useCallback(
    (
      targetType: 'tournament' | 'table',
      targetId: string,
      navigateToClock = false
    ): EventClockInstance | null => {
      const clockId = `${targetType}:${targetId}`;
      const existing = eventClocks.find(
        (c) => c.id === clockId || (c.targetType === targetType && c.targetId === targetId)
      );
      if (existing) {
        setFocusedClockId(existing.id);
        if (navigateToClock) setActiveView('clock');
        return existing;
      }

      const rows = getRowsForClockTarget(targetType, targetId);
      if (rows.length === 0) return null;

      let initialPlayers = 6;
      if (targetType === 'tournament') {
        const tour = tournamentsRef.current.find((t) => t.id === targetId);
        initialPlayers = Math.max(1, tour?.registeredCount ?? 6);
      } else {
        const tb = tablesRef.current.find((t) => t.id === targetId);
        initialPlayers = Math.max(1, tb?.joinedUsers?.length ?? tb?.maxPlayers ?? 6);
      }

      const created: EventClockInstance = {
        id: clockId,
        targetType,
        targetId,
        currentRowIndex: 0,
        secondsLeft: Math.max(60, (rows[0]?.durationMin ?? 15) * 60),
        totalElapsedSeconds: 0,
        isRunning: false,
        entriesCount: initialPlayers,
        activePlayersCount: initialPlayers,
        rebuysCount: 0,
        addonsCount: 0,
        knockoutsCount: 0,
      };
      setEventClocks((prev) => [created, ...prev]);
      void upsertEventClockToSupabase(created);
      setFocusedClockId(created.id);
      if (navigateToClock) setActiveView('clock');
      pushNotification('Reloj Asignado', 'Reloj individual vinculado y listo para controlar.', 'success');
      return created;
    },
    [eventClocks, getRowsForClockTarget, pushNotification]
  );

  const removeEventClock = useCallback((clockId: string) => {
    setEventClocks((prev) => {
      const remaining = prev.filter((c) => c.id !== clockId);
      setFocusedClockId((cur) => (cur === clockId ? remaining[0]?.id ?? null : cur));
      return remaining;
    });
    void deleteEventClockFromSupabase(clockId);
  }, []);

  const focusEventClock = useCallback((clockId: string) => {
    setFocusedClockId(clockId);
  }, []);

  const toggleEventClockRun = useCallback((clockId: string) => {
    setEventClocks((prev) =>
      prev.map((c) => {
        if (c.id !== clockId) return c;
        const updated = { ...c, isRunning: !c.isRunning };
        void upsertEventClockToSupabase(updated);
        return updated;
      })
    );
  }, []);

  const adjustEventClockMinutes = useCallback((clockId: string, deltaMin: number) => {
    setEventClocks((prev) =>
      prev.map((c) => {
        if (c.id !== clockId) return c;
        const updated = { ...c, secondsLeft: Math.max(0, c.secondsLeft + deltaMin * 60) };
        void upsertEventClockToSupabase(updated);
        return updated;
      })
    );
  }, []);

  const resetEventClockLevel = useCallback(
    (clockId: string) => {
      setEventClocks((prev) =>
        prev.map((c) => {
          if (c.id !== clockId) return c;
          const rows = getRowsForClockTarget(c.targetType, c.targetId);
          const row = rows[c.currentRowIndex] ?? rows[0];
          const updated = {
            ...c,
            secondsLeft: Math.max(60, (row?.durationMin ?? 15) * 60),
          };
          void upsertEventClockToSupabase(updated);
          return updated;
        })
      );
    },
    [getRowsForClockTarget]
  );

  const resetEventClockMatch = useCallback(
    (clockId: string) => {
      setEventClocks((prev) =>
        prev.map((c) => {
          if (c.id !== clockId) return c;
          const rows = getRowsForClockTarget(c.targetType, c.targetId);
          const updated = {
            ...c,
            isRunning: false,
            currentRowIndex: 0,
            secondsLeft: Math.max(60, (rows[0]?.durationMin ?? 15) * 60),
            totalElapsedSeconds: 0,
          };
          void upsertEventClockToSupabase(updated);
          return updated;
        })
      );
    },
    [getRowsForClockTarget]
  );

  const jumpEventClockRow = useCallback(
    (clockId: string, rowIndex: number) => {
      setEventClocks((prev) =>
        prev.map((c) => {
          if (c.id !== clockId) return c;
          const rows = getRowsForClockTarget(c.targetType, c.targetId);
          if (rowIndex < 0 || rowIndex >= rows.length) return c;
          const updated = {
            ...c,
            currentRowIndex: rowIndex,
            secondsLeft: Math.max(60, (rows[rowIndex]?.durationMin ?? 15) * 60),
          };
          void upsertEventClockToSupabase(updated);
          return updated;
        })
      );
    },
    [getRowsForClockTarget]
  );

  const stepEventClockLevel = useCallback(
    (clockId: string, dir: -1 | 1) => {
      setEventClocks((prev) =>
        prev.map((c) => {
          if (c.id !== clockId) return c;
          const rows = getRowsForClockTarget(c.targetType, c.targetId);
          const nextIdx = c.currentRowIndex + dir;
          if (nextIdx < 0 || nextIdx >= rows.length) return c;
          const updated = {
            ...c,
            currentRowIndex: nextIdx,
            secondsLeft: Math.max(60, (rows[nextIdx]?.durationMin ?? 15) * 60),
          };
          void upsertEventClockToSupabase(updated);
          return updated;
        })
      );
    },
    [getRowsForClockTarget]
  );

  const updateEventClockCounters = useCallback(
    (
      clockId: string,
      patch: Partial<
        Pick<
          EventClockInstance,
          'entriesCount' | 'activePlayersCount' | 'rebuysCount' | 'addonsCount' | 'knockoutsCount'
        >
      >
    ) => {
      setEventClocks((prev) =>
        prev.map((c) => {
          if (c.id !== clockId) return c;
          const updated = { ...c, ...patch };
          void upsertEventClockToSupabase(updated);
          return updated;
        })
      );
    },
    []
  );

  const updateClockLevelsLive = useCallback(
    (clockId: string, nextLevels: ClockBlindRow[], anteModeOverride?: AnteMode) => {
      const targetClock = eventClocks.find((c) => c.id === clockId);
      if (!targetClock || nextLevels.length === 0) return;

      const prevRows = getRowsForClockTarget(targetClock.targetType, targetClock.targetId);
      const safeIdx = Math.min(Math.max(0, targetClock.currentRowIndex), nextLevels.length - 1);
      const prevRow = prevRows[safeIdx];
      const nextRow = nextLevels[safeIdx];

      if (targetClock.targetType === 'tournament') {
        const tour = tournamentsRef.current.find((t) => t.id === targetClock.targetId);
        if (tour) {
          const effAnteMode = anteModeOverride ?? tour.anteMode ?? 'per_player';
          const firstPlaying = nextLevels.find((r) => r.type === 'level');
          const updatedTour: TournamentItem = {
            ...tour,
            anteMode: effAnteMode,
            clockLevels: nextLevels,
            smallBlind: firstPlaying?.smallBlind ?? tour.smallBlind,
            bigBlind: firstPlaying?.bigBlind ?? tour.bigBlind,
            blindSchedule: clockRowsToBlindSchedule(nextLevels, effAnteMode),
          };
          setTournaments((prev) => prev.map((t) => (t.id === tour.id ? updatedTour : t)));
          void upsertTournamentToSupabase(updatedTour);
          syncBusRef.current?.emit({
            type: 'TOURNAMENT_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            tournament: updatedTour,
          });
          setTables((prev) =>
            prev.map((tb) => {
              if (tb.id !== `tour-table-${tour.id}`) return tb;
              const syncedTable: PokerTableConfig = {
                ...tb,
                anteMode: effAnteMode,
                clockLevels: nextLevels,
                smallBlind: firstPlaying?.smallBlind ?? tb.smallBlind,
                bigBlind: firstPlaying?.bigBlind ?? tb.bigBlind,
                blindSchedule: clockRowsToBlindSchedule(nextLevels, effAnteMode),
              };
              void upsertTableToSupabase(syncedTable);
              return syncedTable;
            })
          );
        }
      } else {
        const tbl = tablesRef.current.find((t) => t.id === targetClock.targetId);
        if (tbl) {
          const effAnteMode = anteModeOverride ?? tbl.anteMode ?? 'per_player';
          const firstPlaying = nextLevels.find((r) => r.type === 'level');
          const updatedTbl: PokerTableConfig = {
            ...tbl,
            anteMode: effAnteMode,
            clockLevels: nextLevels,
            smallBlind: firstPlaying?.smallBlind ?? tbl.smallBlind,
            bigBlind: firstPlaying?.bigBlind ?? tbl.bigBlind,
            blindSchedule: clockRowsToBlindSchedule(nextLevels, effAnteMode),
          };
          setTables((prev) => prev.map((t) => (t.id === tbl.id ? updatedTbl : t)));
          void upsertTableToSupabase(updatedTbl);
          syncBusRef.current?.emit({
            type: 'TABLE_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            table: updatedTbl,
          });
        }
      }

      setEventClocks((prev) =>
        prev.map((c) => {
          if (c.id !== clockId) return c;
          const nextDurSec = Math.max(60, (nextRow?.durationMin ?? 15) * 60);
          const prevDurSec = prevRow ? Math.max(60, prevRow.durationMin * 60) : nextDurSec;
          const deltaSec = nextDurSec - prevDurSec;
          const adjustedSeconds =
            deltaSec !== 0
              ? Math.min(nextDurSec, Math.max(10, c.secondsLeft + deltaSec))
              : Math.min(nextDurSec, c.secondsLeft);
          const updated: EventClockInstance = {
            ...c,
            currentRowIndex: safeIdx,
            secondsLeft: adjustedSeconds,
          };
          void upsertEventClockToSupabase(updated);
          return updated;
        })
      );
    },
    [eventClocks, getRowsForClockTarget]
  );

  // Concurrent 1-second tick for ALL running event clocks
  useEffect(() => {
    const anyRunning = eventClocks.some((c) => c.isRunning);
    if (!anyRunning) return;

    const timer = window.setInterval(() => {
      setEventClocks((prev) =>
        prev.map((c) => {
          if (!c.isRunning) return c;
          const rows = getRowsForClockTarget(c.targetType, c.targetId);
          if (rows.length === 0) return { ...c, isRunning: false };

          const safeIdx = Math.min(Math.max(0, c.currentRowIndex), rows.length - 1);
          if (c.secondsLeft > 1) {
            const nextSec = c.secondsLeft - 1;
            if (!clockAudioMutedRef.current) {
              if (nextSec === 60) playClockTone('warning');
              else if (nextSec <= 5) playClockTone('tick');
            }
            return {
              ...c,
              currentRowIndex: safeIdx,
              secondsLeft: nextSec,
              totalElapsedSeconds: c.totalElapsedSeconds + 1,
            };
          }

          if (safeIdx < rows.length - 1) {
            const nextIdx = safeIdx + 1;
            const nextRow = rows[nextIdx];
            if (!clockAudioMutedRef.current) {
              playClockTone(nextRow?.type === 'break' ? 'break' : 'level_up');
            }
            return {
              ...c,
              currentRowIndex: nextIdx,
              secondsLeft: Math.max(60, (nextRow?.durationMin ?? 15) * 60),
              totalElapsedSeconds: c.totalElapsedSeconds + 1,
            };
          }

          return {
            ...c,
            currentRowIndex: safeIdx,
            secondsLeft: 0,
            isRunning: false,
            totalElapsedSeconds: c.totalElapsedSeconds + 1,
          };
        })
      );
    }, 1000);

    return () => window.clearInterval(timer);
  }, [eventClocks, getRowsForClockTarget]);

  const joinLeague = useCallback(
    (leagueId: string) => {
      const user = currentUserRef.current;
      if (!user) return;
      const target = leaguesRef.current.find((l) => l.id === leagueId);
      if (!target) return;

      const joinedIds = target.joinedUserIds ?? [];
      if (joinedIds.includes(user.id)) {
        pushNotification('Ya estás inscrito', `Ya formas parte de ${target.name}.`, 'info');
        return;
      }

      const updated: LeagueItem = {
        ...target,
        joinedUserIds: [...joinedIds, user.id],
        activePlayersCount: target.activePlayersCount + 1,
      };
      setLeagues((prev) => prev.map((l) => (l.id === leagueId ? updated : l)));
      void upsertLeagueToSupabase(updated);
      syncBusRef.current?.emit({
        type: 'LEAGUE_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        league: updated,
      });
      soundEngine.playWin();
      pushNotification('Inscrito en Liga', `Ahora compites oficialmente en ${target.name}.`, 'success');
    },
    [pushNotification]
  );

  const rebuyTableStack = useCallback(() => {
    const table = activeTableRef.current;
    const user = currentUserRef.current;
    if (!user) return;
    if (table.isFriendly) {
      resetFriendlyPoints();
      dirtySyncTablesRef.current.add(table.id);
      setSessionsMap((prevMap) => {
        const prev = prevMap[table.id];
        if (!prev) return prevMap;
        return {
          ...prevMap,
          [table.id]: {
            ...prev,
            seats: prev.seats.map((s) =>
              s.isHuman ? { ...s, points: DEFAULT_FRIENDLY_POINTS } : s
            ),
          },
        };
      });
      return;
    }
    if (user.pointsBalance < gameState.effectiveBigBlind * 10) {
      rechargePracticePoints();
      return;
    }
    dirtySyncTablesRef.current.add(table.id);
    setSessionsMap((prevMap) => {
      const prev = prevMap[table.id];
      if (!prev) return prevMap;
      return {
        ...prevMap,
        [table.id]: {
          ...prev,
          seats: prev.seats.map((s) =>
            s.isHuman ? { ...s, points: Math.min(table.startingStack, user.pointsBalance) } : s
          ),
        },
      };
    });
    soundEngine.playChipStack();
    pushNotification(
      'Fichas renovadas',
      `Tu pila en mesa se ajustó a ${Math.min(table.startingStack, user.pointsBalance).toLocaleString('es-ES')} pts.`,
      'info'
    );
  }, [gameState.effectiveBigBlind, rechargePracticePoints, resetFriendlyPoints, pushNotification]);

  const sendTableChat = useCallback(
    (rawText: string, isVoice = false) => {
      const user = currentUserRef.current;
      const tid = activeTableRef.current.id;
      if (!user) return;
      const { cleanText, wasFiltered } = sanitizeTableChatMessage(
        rawText,
        preferencesRef.current.toxicityFilter
      );
      if (!cleanText) return;

      const msg: TableChatMessage = {
        id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        senderName: user.username,
        senderColor: user.avatarColor,
        text: cleanText,
        timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
        isVoice,
        wasFiltered,
      };
      setChatByTable((prev) => ({
        ...prev,
        [tid]: [msg, ...(prev[tid] ?? [])].slice(0, 20),
      }));
      syncBusRef.current?.emit({
        type: 'ROOM_CHAT',
        senderTabId: TAB_CLIENT_ID,
        tableId: tid,
        message: msg,
      });

      if (preferencesRef.current.voiceModeEnabled && !soundEngine.isMuted()) {
        speakTableVoice(
          `${user.username} dice: ${cleanText}`,
          true,
          preferencesRef.current.aiSpeechRate
        );
      }
      if (wasFiltered) {
        pushNotification('Filtro Antitoxicidad', 'Se moderaron términos inapropiados del mensaje.', 'warning');
      }
    },
    [pushNotification]
  );

  const chatMessages = useMemo(
    () => chatByTable[activeTable.id] ?? [],
    [chatByTable, activeTable.id]
  );

  const addJournalEntry = useCallback(
    (entry: Omit<JournalEntry, 'id'>) => {
      const created: JournalEntry = { ...entry, id: `journal-${Date.now()}` };
      setJournalEntries((prev) => [created, ...prev]);
      const uid = currentUserRef.current?.id;
      if (uid) void upsertJournalEntryToSupabase(uid, created);
      pushNotification('Nota guardada', 'Tu sesión quedó registrada en tu diario.', 'success');
    },
    [pushNotification]
  );

  const deleteJournalEntry = useCallback((id: string) => {
    setJournalEntries((prev) => prev.filter((j) => j.id !== id));
    void deleteJournalEntryFromSupabase(id);
  }, []);

  // Broadcast dirty table states whenever sessionsMap updates
  useEffect(() => {
    const dirty = Array.from(dirtySyncTablesRef.current);
    if (dirty.length === 0) return;
    dirtySyncTablesRef.current.clear();
    dirty.forEach((tid) => {
      const st = sessionsMap[tid];
      if (st) {
        void upsertRoomStateToSupabase(tid, st);
        syncBusRef.current?.emit({
          type: 'ROOM_STATE_SYNC',
          senderTabId: TAB_CLIENT_ID,
          tableId: tid,
          state: st,
          sentAt: Date.now(),
        });
      }
    });
  }, [sessionsMap]);

  // Real-time Multiplayer Sync Bus (Cross-tab BroadcastChannel + localStorage + Supabase Realtime)
  useEffect(() => {
    const bus = new MultiplayerSyncBus(supabaseClient);
    syncBusRef.current = bus;

    const unsubscribe = bus.subscribe((evt: MultiplayerSyncEvent) => {
      if (evt.senderTabId === TAB_CLIENT_ID) return;

      if (evt.type === 'TABLE_UPSERT') {
        setTables((prev) => {
          const exists = prev.some((t) => t.id === evt.table.id);
          return exists
            ? prev.map((t) => (t.id === evt.table.id ? evt.table : t))
            : [evt.table, ...prev];
        });
      } else if (evt.type === 'TABLE_DELETE') {
        setTables((prev) => prev.filter((t) => t.id !== evt.tableId));
      } else if (evt.type === 'TOURNAMENT_UPSERT') {
        const uid = currentUserRef.current?.id;
        const normalizedTour: TournamentItem = {
          ...evt.tournament,
          joinedByUser: uid
            ? Boolean(evt.tournament.registeredUsers?.some((m) => m.userId === uid))
            : evt.tournament.joinedByUser,
        };
        setTournaments((prev) => {
          const exists = prev.some((t) => t.id === normalizedTour.id);
          return exists
            ? prev.map((t) => (t.id === normalizedTour.id ? normalizedTour : t))
            : [normalizedTour, ...prev];
        });
      } else if (evt.type === 'TOURNAMENT_DELETE') {
        setTournaments((prev) => prev.filter((t) => t.id !== evt.tournamentId));
      } else if (evt.type === 'LEAGUE_UPSERT') {
        setLeagues((prev) => {
          const exists = prev.some((l) => l.id === evt.league.id);
          return exists
            ? prev.map((l) => (l.id === evt.league.id ? evt.league : l))
            : [evt.league, ...prev];
        });
      } else if (evt.type === 'LEAGUE_DELETE') {
        setLeagues((prev) => prev.filter((l) => l.id !== evt.leagueId));
      } else if (evt.type === 'CLUB_UPSERT') {
        if (evt.deleted) {
          setPrivateClubs((prev) => prev.filter((c) => c.id !== evt.club.id));
        } else {
          setPrivateClubs((prev) => {
            const exists = prev.some((c) => c.id === evt.club.id);
            return exists
              ? prev.map((c) => (c.id === evt.club.id ? evt.club : c))
              : [evt.club, ...prev];
          });
        }
      } else if (evt.type === 'ROOM_CHAT') {
        setChatByTable((prev) => {
          const cur = prev[evt.tableId] ?? [];
          if (cur.some((m) => m.id === evt.message.id)) return prev;
          return {
            ...prev,
            [evt.tableId]: [evt.message, ...cur].slice(0, 20),
          };
        });
      } else if (evt.type === 'ROOM_SEAT_CLAIM') {
        const tbl = tablesRef.current.find((t) => t.id === evt.tableId);
        if (!tbl) return;
        const viewerId = currentUserRef.current?.id;
        const claimed = evt.user;
        const memberRecord = {
          userId: claimed.id,
          username: claimed.username,
          initials: claimed.initials,
          avatarColor: claimed.avatarColor,
        };
        setTables((prev) =>
          prev.map((t) => {
            if (t.id !== evt.tableId) return t;
            const list = t.joinedUsers ?? [];
            if (list.some((m) => m.userId === claimed.id)) return t;
            return { ...t, joinedUsers: [...list, memberRecord] };
          })
        );
        setSessionsMap((prevMap) => {
          const existing = prevMap[evt.tableId] ?? createInitialGameState(tbl, currentUserRef.current);
          if (existing.seats.some((s) => (s.userId ?? s.id) === claimed.id)) {
            return prevMap;
          }
          const isMidHand = existing.phase !== 'waiting' && existing.phase !== 'showdown';
          const nextSeats = [...existing.seats];
          const botIdx = nextSeats.findIndex((s) => !s.isRealPlayer);
          const remoteStack =
            tbl.mode === 'torneo' || tbl.mode === 'spin_go'
              ? tbl.startingStack
              : Math.min(tbl.startingStack, Math.max(tbl.bigBlind * 10, claimed.pointsBalance));
          if (nextSeats.length < tbl.maxPlayers) {
            nextSeats.push({
              seatIndex: nextSeats.length,
              id: claimed.id,
              userId: claimed.id,
              name: claimed.username,
              initials: claimed.initials,
              avatarColor: claimed.avatarColor,
              isHuman: Boolean(viewerId && claimed.id === viewerId),
              isRealPlayer: true,
              points: remoteStack,
              currentBet: 0,
              totalBetInHand: 0,
              cards: [],
              folded: isMidHand,
              allIn: false,
              hasActedThisRound: isMidHand,
              lastActionLabel: isMidHand ? 'Espera sig. mano' : 'Listo',
              isEliminated: false,
              hud: buildBaselineHud(claimed.id, false),
            });
          } else if (botIdx >= 0) {
            nextSeats[botIdx] = {
              ...nextSeats[botIdx],
              id: claimed.id,
              userId: claimed.id,
              name: claimed.username,
              initials: claimed.initials,
              avatarColor: claimed.avatarColor,
              isHuman: Boolean(viewerId && claimed.id === viewerId),
              isRealPlayer: true,
              points: remoteStack,
              botStyle: undefined,
              hud: buildBaselineHud(claimed.id, false),
            };
          }
          const activeReal = existing.seats.filter((s) => s.isRealPlayer && !s.isEliminated);
          const coordId = activeReal[0]?.userId ?? activeReal[0]?.id;
          if (!coordId || coordId === viewerId) {
            dirtySyncTablesRef.current.add(evt.tableId);
          }
          return {
            ...prevMap,
            [evt.tableId]: {
              ...existing,
              seats: normalizeSeatsForViewer(nextSeats, viewerId),
              actionFeed: [
                {
                  id: `remote-join-${Date.now()}`,
                  playerName: claimed.username,
                  text: 'se ha unido a la sala.',
                  phase: existing.phase,
                  isReferee: true,
                },
                ...existing.actionFeed,
              ].slice(0, 16),
            },
          };
        });
      } else if (evt.type === 'ROOM_STATE_SYNC') {
        const raw = evt.state as PokerGameState;
        if (!raw || !Array.isArray(raw.seats)) return;
        const viewerId = currentUserRef.current?.id;
        const normalizedSeats = normalizeSeatsForViewer(raw.seats, viewerId);
        const normalizedState: PokerGameState = {
          ...raw,
          seats: normalizedSeats,
        };
        setSessionsMap((prevMap) => ({
          ...prevMap,
          [evt.tableId]: normalizedState,
        }));

        if (normalizedState.phase === 'showdown' && normalizedState.handNumber > 0 && viewerId) {
          const handKey = `${evt.tableId}:${normalizedState.handNumber}`;
          if (!recordedRemoteHandsRef.current.has(handKey)) {
            recordedRemoteHandsRef.current.add(handKey);
            const tbl = tablesRef.current.find((t) => t.id === evt.tableId);
            const mySeat = normalizedSeats.find((s) => s.isHuman);
            if (tbl && mySeat && (!mySeat.folded || mySeat.totalBetInHand > 0)) {
              const winSet = new Set(normalizedState.winnerIds);
              const winners = normalizedSeats.filter((s) => winSet.has(s.id));
              recordCompletedHand(
                tbl,
                normalizedState,
                normalizedState.handStartHumanStack,
                mySeat,
                winners,
                normalizedState.winningHandName ?? 'Showdown',
                normalizedState.communityCards.length >= 3
              );
            }
          }
        }
      } else if (evt.type === 'ROOM_ACTION_REQUEST') {
        const viewerId = currentUserRef.current?.id;
        setSessionsMap((prevMap) => {
          const st = prevMap[evt.tableId];
          if (!st) return prevMap;
          const activeReal = st.seats.filter((s) => s.isRealPlayer && !s.isEliminated);
          const coordId = activeReal[0]?.userId ?? activeReal[0]?.id;
          if (coordId && coordId !== viewerId) return prevMap;
          const seatIdx = st.seats.findIndex((s) => (s.userId ?? s.id) === evt.actorUserId);
          if (seatIdx >= 0) {
            window.setTimeout(() => applyAction(evt.tableId, seatIdx, evt.action, evt.raiseToAmount), 0);
          }
          return prevMap;
        });
      } else if (evt.type === 'ROOM_DEAL_REQUEST') {
        startNewHand(evt.tableId, true);
      } else if (evt.type === 'FRIEND_UPSERT') {
        setFriends((prev) => {
          const exists = prev.some((f) => f.id === evt.friendship.id);
          return exists
            ? prev.map((f) => (f.id === evt.friendship.id ? evt.friendship : f))
            : [evt.friendship, ...prev];
        });
        const uid = currentUserRef.current?.id;
        if (uid && evt.friendship.recipientId === uid && evt.friendship.status === 'pending') {
          pushNotification(
            'Nueva solicitud de amistad',
            `${evt.friendship.requesterName} quiere agregarte como amigo.`,
            'info'
          );
        }
      } else if (evt.type === 'FRIEND_DELETE') {
        setFriends((prev) => prev.filter((f) => f.id !== evt.friendshipId));
      } else if (evt.type === 'DM_SEND') {
        setDirectMessages((prev) => {
          if (prev.some((m) => m.id === evt.message.id)) return prev;
          return [...prev, evt.message].slice(-250);
        });
        const uid = currentUserRef.current?.id;
        if (uid && evt.message.recipientId === uid) {
          pushNotification(
            `Mensaje de ${evt.message.senderName}`,
            evt.message.text.slice(0, 80),
            'info'
          );
        }
      } else if (evt.type === 'DM_READ') {
        setDirectMessages((prev) =>
          prev.map((m) =>
            m.recipientId === evt.readerId && m.senderId === evt.peerId && !m.readByRecipient
              ? { ...m, readByRecipient: true }
              : m
          )
        );
      } else if (evt.type === 'GAME_INVITE_UPSERT') {
        setGameInvites((prev) => {
          const exists = prev.some((i) => i.id === evt.invite.id);
          return exists
            ? prev.map((i) => (i.id === evt.invite.id ? evt.invite : i))
            : [evt.invite, ...prev].slice(0, 80);
        });
        const uid = currentUserRef.current?.id;
        if (uid && evt.invite.recipientId === uid && evt.invite.status === 'pending') {
          pushNotification(
            `Invitación de ${evt.invite.senderName}`,
            `Te invitó a ${evt.invite.targetName}.`,
            'success'
          );
        }
      } else if (evt.type === 'STREAM_UPSERT') {
        setLiveStreams((prev) => {
          const exists = prev.some((s) => s.id === evt.stream.id);
          return exists
            ? prev.map((s) => (s.id === evt.stream.id ? evt.stream : s))
            : [evt.stream, ...prev];
        });
      } else if (evt.type === 'STREAM_CHAT') {
        setLiveStreams((prev) =>
          prev.map((s) => {
            if (s.id !== evt.streamId) return s;
            if (s.chatMessages.some((m) => m.id === evt.message.id)) return s;
            return {
              ...s,
              chatMessages: [...s.chatMessages, evt.message].slice(-60),
            };
          })
        );
      }
    });

    return () => {
      unsubscribe();
      bus.destroy(supabaseClient);
      syncBusRef.current = null;
    };
  }, [supabaseClient, applyAction, recordCompletedHand, startNewHand, pushNotification]);

  // Handle ?room=CODE invite deep-links once the user is authenticated
  useEffect(() => {
    if (!currentUser || !pendingRoomInviteRef.current) return;
    const code = pendingRoomInviteRef.current.trim().toUpperCase();
    pendingRoomInviteRef.current = null;
    clearRoomParamFromUrl();

    const matchedTable = tables.find(
      (t) => t.inviteCode?.toUpperCase() === code || t.id.toUpperCase() === code
    );
    if (matchedTable) {
      openOrFocusTable(matchedTable);
      pushNotification('Invitación de Sala', `Conectado directamente a ${matchedTable.name}.`, 'success');
      return;
    }

    const matchedTour = tournaments.find(
      (t) => t.inviteCode?.toUpperCase() === code || t.id.toUpperCase() === code
    );
    if (matchedTour) {
      joinTournament(matchedTour.id);
    }
  }, [currentUser, tables, tournaments, openOrFocusTable, joinTournament, pushNotification]);

  // Handle ?stream=ID spectator deep-link once authenticated
  useEffect(() => {
    if (!currentUser || !pendingStreamInviteRef.current) return;
    const sid = pendingStreamInviteRef.current.trim();
    pendingStreamInviteRef.current = null;
    clearStreamParamFromUrl();
    const matched = liveStreams.find((s) => s.id === sid);
    if (matched) {
      setIsStreamHubOpen(true);
      if (matched.requiresPassword && matched.hostUserId !== currentUser.id) {
        setActiveStreamId(matched.id);
        setStreamHubTab('market');
        pushNotification('Stream Privado con Contraseña', `Introduce la clave de acceso para ver ${matched.title}.`, 'info');
      } else {
        setUnlockedStreamIds((prev) => (prev.includes(matched.id) ? prev : [...prev, matched.id]));
        setActiveStreamId(matched.id);
        setStreamHubTab('viewer');
        pushNotification('Streaming en Vivo', `Conectado a la transmisión: ${matched.title}`, 'info');
      }
    } else {
      pushNotification('Transmisión no disponible', 'El streaming finalizó o no está activo en este momento.', 'warning');
    }
  }, [currentUser, liveStreams, pushNotification]);

  // =========================================================================
  // Social: Friends, Private Direct Messages & Game Invitations
  // =========================================================================
  const searchablePlayers = useMemo<PlayerSearchItem[]>(() => {
    const map = new Map<string, PlayerSearchItem>();
    for (const u of users) {
      if (u.id === currentUserId) continue;
      map.set(u.id, {
        id: u.id,
        username: u.username,
        email: u.email,
        role: u.role,
        avatarColor: u.avatarColor,
        avatarInitials: u.avatarInitials,
        tierName: u.tierName,
        leaguePoints: u.leaguePoints,
      });
    }
    for (const r of remoteDirectoryProfiles) {
      if (r.id === currentUserId) continue;
      if (!map.has(r.id)) map.set(r.id, r);
    }
    return Array.from(map.values()).sort((a, b) => b.leaguePoints - a.leaguePoints);
  }, [users, remoteDirectoryProfiles, currentUserId]);

  const markConversationRead = useCallback((peerId: string) => {
    const uid = currentUserRef.current?.id;
    if (!uid) return;
    let changed = false;
    setDirectMessages((prev) =>
      prev.map((m) => {
        if (m.recipientId === uid && m.senderId === peerId && !m.readByRecipient) {
          changed = true;
          return { ...m, readByRecipient: true };
        }
        return m;
      })
    );
    if (changed) {
      void markDirectMessagesReadInSupabase(uid, peerId);
      syncBusRef.current?.emit({
        type: 'DM_READ',
        senderTabId: TAB_CLIENT_ID,
        readerId: uid,
        peerId,
      });
    }
  }, []);

  const openFriendsModal = useCallback(
    (
      tab: 'friends' | 'messages' | 'requests' | 'search' = 'friends',
      peerId: string | null = null
    ) => {
      setFriendsModalTab(tab);
      if (peerId !== undefined) {
        setActiveDmPeerId(peerId);
        if (peerId && tab === 'messages') {
          markConversationRead(peerId);
        }
      }
      setShowFriendsModal(true);
    },
    [markConversationRead]
  );

  const closeFriendsModal = useCallback(() => {
    setShowFriendsModal(false);
  }, []);

  const sendFriendRequest = useCallback(
    (targetInput: PlayerSearchItem | string) => {
      const me = currentUserRef.current;
      if (!me) return;
      const target: PlayerSearchItem | undefined =
        typeof targetInput === 'string'
          ? searchablePlayers.find((p) => p.id === targetInput) ??
            (() => {
              const lb = remoteLeaderboard?.find((r) => r.id === targetInput);
              if (!lb) return undefined;
              return {
                id: lb.id,
                username: lb.username,
                avatarColor: lb.avatarColor,
                avatarInitials: lb.avatarInitials,
                tierName: lb.tierName,
                leaguePoints: lb.leaguePoints,
              };
            })()
          : targetInput;

      if (!target || target.id === me.id || target.id.startsWith('bot-')) return;

      const existing = friends.find(
        (f) =>
          (f.requesterId === me.id && f.recipientId === target.id) ||
          (f.requesterId === target.id && f.recipientId === me.id)
      );
      if (existing) {
        if (existing.status === 'accepted') {
          pushNotification('Ya son amigos', `${target.username} ya está en tu lista de amigos.`, 'info');
          return;
        }
        if (existing.requesterId === target.id && existing.status === 'pending') {
          const acceptedConn: FriendConnection = {
            ...existing,
            status: 'accepted',
            updatedAt: new Date().toISOString(),
          };
          setFriends((prev) => prev.map((f) => (f.id === existing.id ? acceptedConn : f)));
          void upsertFriendshipToSupabase(acceptedConn);
          syncBusRef.current?.emit({
            type: 'FRIEND_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            friendship: acceptedConn,
          });
          soundEngine.playWin();
          pushNotification('Amistad confirmada', `Ahora eres amigo de ${target.username}.`, 'success');
          return;
        }
        pushNotification('Solicitud pendiente', `Ya enviaste una solicitud a ${target.username}.`, 'info');
        return;
      }

      const nowIso = new Date().toISOString();
      const conn: FriendConnection = {
        id: `fr-${[me.id, target.id].sort().join('--')}`,
        requesterId: me.id,
        requesterName: me.username,
        requesterInitials: me.avatarInitials,
        requesterColor: me.avatarColor,
        recipientId: target.id,
        recipientName: target.username,
        recipientInitials: target.avatarInitials,
        recipientColor: target.avatarColor,
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setFriends((prev) => [conn, ...prev]);
      void upsertFriendshipToSupabase(conn);
      syncBusRef.current?.emit({
        type: 'FRIEND_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        friendship: conn,
      });
      soundEngine.playNotification();
      pushNotification('Solicitud enviada', `Invitación de amistad enviada a ${target.username}.`, 'success');
    },
    [friends, searchablePlayers, remoteLeaderboard, pushNotification]
  );

  const respondFriendRequest = useCallback(
    (friendshipId: string, accept: boolean) => {
      const target = friends.find((f) => f.id === friendshipId);
      if (!target) return;
      if (!accept) {
        setFriends((prev) => prev.filter((f) => f.id !== friendshipId));
        void deleteFriendshipFromSupabase(friendshipId);
        syncBusRef.current?.emit({
          type: 'FRIEND_DELETE',
          senderTabId: TAB_CLIENT_ID,
          friendshipId,
        });
        pushNotification('Solicitud rechazada', `Se descartó la solicitud de ${target.requesterName}.`, 'info');
        return;
      }
      const updated: FriendConnection = {
        ...target,
        status: 'accepted',
        updatedAt: new Date().toISOString(),
      };
      setFriends((prev) => prev.map((f) => (f.id === friendshipId ? updated : f)));
      void upsertFriendshipToSupabase(updated);
      syncBusRef.current?.emit({
        type: 'FRIEND_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        friendship: updated,
      });
      soundEngine.playWin();
      pushNotification('Amigo agregado', `${target.requesterName} y tú ya están conectados.`, 'success');
    },
    [friends, pushNotification]
  );

  const removeFriend = useCallback(
    (friendshipId: string) => {
      setFriends((prev) => prev.filter((f) => f.id !== friendshipId));
      void deleteFriendshipFromSupabase(friendshipId);
      syncBusRef.current?.emit({
        type: 'FRIEND_DELETE',
        senderTabId: TAB_CLIENT_ID,
        friendshipId,
      });
      pushNotification('Amistad eliminada', 'El usuario fue retirado de tu lista de amigos.', 'info');
    },
    [pushNotification]
  );

  const sendDirectMessage = useCallback(
    (recipientId: string, rawText: string) => {
      const me = currentUserRef.current;
      const clean = rawText.trim();
      if (!me || !recipientId || !clean) return;
      const msg: DirectMessage = {
        id: `dm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: me.id,
        senderName: me.username,
        senderInitials: me.avatarInitials,
        senderColor: me.avatarColor,
        recipientId,
        text: clean.slice(0, 400),
        readByRecipient: false,
        createdAt: new Date().toISOString(),
      };
      setDirectMessages((prev) => [...prev, msg].slice(-250));
      void insertDirectMessageToSupabase(msg);
      syncBusRef.current?.emit({
        type: 'DM_SEND',
        senderTabId: TAB_CLIENT_ID,
        message: msg,
      });
      soundEngine.playNotification();
    },
    []
  );

  const sendGameInvite = useCallback(
    (
      recipientId: string,
      targetType: GameInviteTargetType,
      targetId: string,
      customMessage?: string
    ) => {
      const me = currentUserRef.current;
      if (!me || !recipientId) return;

      let targetName = 'Mesa Privada';
      let variant: PokerGameVariant | undefined;
      let blindsLabel = '';
      let inviteCode = targetId;

      if (targetType === 'table') {
        const tbl = tablesRef.current.find((t) => t.id === targetId);
        if (!tbl) return;
        targetName = tbl.name;
        variant = tbl.variant;
        blindsLabel = `${tbl.smallBlind}/${tbl.bigBlind}`;
        inviteCode = tbl.inviteCode ?? tbl.id;
      } else if (targetType === 'tournament') {
        const tour = tournamentsRef.current.find((t) => t.id === targetId);
        if (!tour) return;
        targetName = tour.name;
        variant = tour.variant;
        blindsLabel = `${tour.smallBlind}/${tour.bigBlind}`;
        inviteCode = tour.inviteCode ?? tour.id;
      } else {
        const club = privateClubs.find((c) => c.id === targetId);
        if (!club) return;
        targetName = club.name;
        variant = club.defaultVariant;
        inviteCode = club.inviteCode;
      }

      const nowIso = new Date().toISOString();
      const invite: GameInvite = {
        id: `ginv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: me.id,
        senderName: me.username,
        senderInitials: me.avatarInitials,
        senderColor: me.avatarColor,
        recipientId,
        targetType,
        targetId,
        targetName,
        inviteCode,
        variant,
        message: customMessage?.trim() || undefined,
        status: 'pending',
        createdAt: nowIso,
      };

      setGameInvites((prev) => [invite, ...prev].slice(0, 80));
      void upsertGameInviteToSupabase(invite);
      syncBusRef.current?.emit({
        type: 'GAME_INVITE_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        invite,
      });

      const dmMsg: DirectMessage = {
        id: `dm-inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: me.id,
        senderName: me.username,
        senderInitials: me.avatarInitials,
        senderColor: me.avatarColor,
        recipientId,
        text:
          customMessage?.trim() ||
          `Te invito a unirte a ${targetName}${blindsLabel ? ` (${blindsLabel})` : ''}.`,
        inviteId: invite.id,
        inviteTargetType: targetType,
        inviteTargetId: targetId,
        inviteTargetName: targetName,
        inviteCode,
        readByRecipient: false,
        createdAt: nowIso,
      };
      setDirectMessages((prev) => [...prev, dmMsg].slice(-250));
      void insertDirectMessageToSupabase(dmMsg);
      syncBusRef.current?.emit({
        type: 'DM_SEND',
        senderTabId: TAB_CLIENT_ID,
        message: dmMsg,
      });

      soundEngine.playNotification();
      pushNotification('Invitación enviada', `Invitación a ${targetName} enviada correctamente.`, 'success');
    },
    [privateClubs, pushNotification]
  );

  const respondGameInvite = useCallback(
    (inviteId: string, accept: boolean) => {
      const invite = gameInvites.find((i) => i.id === inviteId);
      if (!invite) return;
      const updated: GameInvite = {
        ...invite,
        status: accept ? 'accepted' : 'declined',
      };
      setGameInvites((prev) => prev.map((i) => (i.id === inviteId ? updated : i)));
      void upsertGameInviteToSupabase(updated);
      syncBusRef.current?.emit({
        type: 'GAME_INVITE_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        invite: updated,
      });

      if (!accept) {
        pushNotification('Invitación rechazada', `Descartaste la invitación a ${invite.targetName}.`, 'info');
        return;
      }

      setShowFriendsModal(false);
      if (invite.targetType === 'table') {
        const tbl = tablesRef.current.find((t) => t.id === invite.targetId);
        if (tbl) {
          openOrFocusTable(tbl);
          pushNotification('Entrando a partida amistosa', `Conectado a ${tbl.name}.`, 'success');
        } else {
          pushNotification('Mesa no encontrada', 'La mesa invitada ya fue cerrada.', 'warning');
        }
      } else if (invite.targetType === 'tournament') {
        joinTournament(invite.targetId);
      } else if (invite.targetType === 'club') {
        const club = privateClubs.find((c) => c.id === invite.targetId);
        if (club) {
          joinPrivateClubByCode(club.inviteCode);
        } else if (invite.inviteCode) {
          joinPrivateClubByCode(invite.inviteCode);
        }
      }
    },
    [gameInvites, openOrFocusTable, joinTournament, privateClubs, joinPrivateClubByCode, pushNotification]
  );

  const unreadSocialCount = useMemo(() => {
    if (!currentUserId) return 0;
    const unreadDms = directMessages.filter(
      (m) => m.recipientId === currentUserId && !m.readByRecipient
    ).length;
    const pendingFriends = friends.filter(
      (f) => f.recipientId === currentUserId && f.status === 'pending'
    ).length;
    const pendingInvites = gameInvites.filter(
      (i) => i.recipientId === currentUserId && i.status === 'pending'
    ).length;
    return unreadDms + pendingFriends + pendingInvites;
  }, [currentUserId, directMessages, friends, gameInvites]);

  // =========================================================================
  // Live Streaming (Gamer Studio, Marketplace, My Games & Password Access)
  // =========================================================================
  const openLiveStreamHub = useCallback(
    (
      tab: 'market' | 'my_games' | 'viewer' = 'market',
      preselect: { targetType: 'table' | 'tournament'; targetId: string } | null = null
    ) => {
      setPreselectedStreamTarget(preselect);
      setStreamHubTab(tab);
      setIsStreamHubOpen(true);
    },
    []
  );

  const closeLiveStreamHub = useCallback(() => {
    setIsStreamHubOpen(false);
    setActiveStreamId(null);
    setPreselectedStreamTarget(null);
  }, []);

  const startLiveStream = useCallback(
    (options: {
      targetType: 'table' | 'tournament';
      targetId: string;
      title?: string;
      hideHostHoleCards?: boolean;
      requiresPassword?: boolean;
      streamPassword?: string;
    }): LiveStreamSession | null => {
      const me = currentUserRef.current;
      if (!me) return null;
      if (!canBroadcastLiveStream(me)) {
        pushNotification(
          'Streaming Solo Lectura',
          me.role === 'club_privado'
            ? 'Activa tu cuota mensual de Club Privado para transmitir partidas en vivo.'
            : 'Tu cuenta de Usuario Común puede ver cualquier transmisión en vivo, pero no emitir streamings.',
          'warning'
        );
        return null;
      }

      const existing = liveStreams.find(
        (s) => s.isLive && s.targetType === options.targetType && s.targetId === options.targetId
      );
      if (existing) {
        setUnlockedStreamIds((prev) => (prev.includes(existing.id) ? prev : [...prev, existing.id]));
        setActiveStreamId(existing.id);
        setStreamHubTab('viewer');
        setIsStreamHubOpen(true);
        return existing;
      }

      let tableName = 'Mesa en Vivo';
      let tableId = options.targetId;
      let variant: PokerGameVariant = 'texas_holdem';
      if (options.targetType === 'tournament') {
        const tour = tournamentsRef.current.find((t) => t.id === options.targetId);
        if (tour) {
          tableName = tour.name;
          variant = tour.variant;
          tableId = `tour-table-${tour.id}`;
        }
      } else {
        const tbl = tablesRef.current.find((t) => t.id === options.targetId);
        if (tbl) {
          tableName = tbl.name;
          variant = tbl.variant;
          tableId = tbl.id;
        }
      }

      const cleanPwd = options.streamPassword?.trim() || '';
      const isProtected = Boolean(options.requiresPassword && cleanPwd.length > 0);

      const stream: LiveStreamSession = {
        id: `stream-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        hostUserId: me.id,
        hostUsername: me.username,
        hostInitials: me.avatarInitials,
        hostColor: me.avatarColor,
        targetType: options.targetType,
        targetId: options.targetId,
        tableId,
        title: options.title?.trim() || `En Vivo · ${tableName}`,
        tableName,
        variant,
        hideHostHoleCards: options.hideHostHoleCards ?? true,
        requiresPassword: isProtected,
        streamPassword: isProtected ? cleanPwd : undefined,
        viewerCount: 1,
        isLive: true,
        startedAt: new Date().toISOString(),
        reactions: [],
        chatMessages: [
          {
            id: `schat-${Date.now()}`,
            senderId: 'system-broadcast',
            senderName: 'Bunker Studio',
            senderColor: '#E11D48',
            text: isProtected
              ? `Stream privado con contraseña iniciado para ${tableName}.`
              : `Transmisión pública en vivo iniciada para ${tableName}.`,
            timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
          },
        ],
      };

      setLiveStreams((prev) => [stream, ...prev]);
      setUnlockedStreamIds((prev) => (prev.includes(stream.id) ? prev : [...prev, stream.id]));
      setActiveStreamId(stream.id);
      setStreamHubTab('viewer');
      setIsStreamHubOpen(true);
      void upsertLiveStreamToSupabase(stream);
      syncBusRef.current?.emit({
        type: 'STREAM_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        stream,
      });
      soundEngine.playWin();
      pushNotification(
        isProtected ? 'Stream Privado Activo' : 'Transmisión Pública en Vivo',
        `Transmitiendo ${tableName} en directo.`,
        'success'
      );
      return stream;
    },
    [liveStreams, pushNotification]
  );

  const updateLiveStreamSettings = useCallback(
    (
      streamId: string,
      patch: {
        title?: string;
        hideHostHoleCards?: boolean;
        requiresPassword?: boolean;
        streamPassword?: string;
      }
    ) => {
      setLiveStreams((prev) =>
        prev.map((s) => {
          if (s.id !== streamId) return s;
          const nextReqPwd =
            patch.requiresPassword !== undefined ? patch.requiresPassword : Boolean(s.requiresPassword);
          const nextPwd =
            patch.streamPassword !== undefined ? patch.streamPassword.trim() : s.streamPassword;
          const validProtected = nextReqPwd && Boolean(nextPwd);
          const updated: LiveStreamSession = {
            ...s,
            title: patch.title?.trim() || s.title,
            hideHostHoleCards:
              patch.hideHostHoleCards !== undefined ? patch.hideHostHoleCards : s.hideHostHoleCards,
            requiresPassword: validProtected,
            streamPassword: validProtected ? nextPwd : undefined,
          };
          void upsertLiveStreamToSupabase(updated);
          syncBusRef.current?.emit({
            type: 'STREAM_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            stream: updated,
          });
          return updated;
        })
      );
      pushNotification('Configuración de Stream Guardada', 'Ajustes de transmisión actualizados en vivo.', 'success');
    },
    [pushNotification]
  );

  const stopLiveStream = useCallback(
    (streamId: string) => {
      const target = liveStreams.find((s) => s.id === streamId);
      if (!target) return;
      const ended: LiveStreamSession = {
        ...target,
        isLive: false,
      };
      setLiveStreams((prev) => prev.map((s) => (s.id === streamId ? ended : s)));
      setActiveStreamId((cur) => (cur === streamId ? null : cur));
      setStreamHubTab((cur) => (cur === 'viewer' ? 'my_games' : cur));
      void upsertLiveStreamToSupabase(ended);
      syncBusRef.current?.emit({
        type: 'STREAM_UPSERT',
        senderTabId: TAB_CLIENT_ID,
        stream: ended,
      });
      pushNotification('Transmisión finalizada', `El streaming de ${target.tableName} ha terminado.`, 'info');
    },
    [liveStreams, pushNotification]
  );

  const toggleStreamHideHoleCards = useCallback((streamId: string) => {
    setLiveStreams((prev) =>
      prev.map((s) => {
        if (s.id !== streamId) return s;
        const updated: LiveStreamSession = {
          ...s,
          hideHostHoleCards: !s.hideHostHoleCards,
        };
        void upsertLiveStreamToSupabase(updated);
        syncBusRef.current?.emit({
          type: 'STREAM_UPSERT',
          senderTabId: TAB_CLIENT_ID,
          stream: updated,
        });
        return updated;
      })
    );
  }, []);

  const verifyAndWatchStream = useCallback(
    (streamId: string, passwordInput = ''): boolean => {
      const stream = liveStreams.find((s) => s.id === streamId);
      if (!stream) return false;
      const me = currentUserRef.current;
      const isHost = Boolean(me && stream.hostUserId === me.id);
      const alreadyUnlocked = unlockedStreamIds.includes(streamId);

      if (stream.requiresPassword && !isHost && !alreadyUnlocked) {
        if (passwordInput.trim() !== (stream.streamPassword ?? '').trim()) {
          pushNotification('Acceso Denegado', 'La contraseña del stream es incorrecta.', 'error');
          return false;
        }
      }

      setUnlockedStreamIds((prev) => (prev.includes(streamId) ? prev : [...prev, streamId]));
      setLiveStreams((prev) =>
        prev.map((s) => {
          if (s.id !== streamId) return s;
          const updated: LiveStreamSession = {
            ...s,
            viewerCount: isHost ? s.viewerCount : s.viewerCount + 1,
          };
          void upsertLiveStreamToSupabase(updated);
          syncBusRef.current?.emit({
            type: 'STREAM_UPSERT',
            senderTabId: TAB_CLIENT_ID,
            stream: updated,
          });
          return updated;
        })
      );
      setActiveStreamId(streamId);
      setStreamHubTab('viewer');
      setIsStreamHubOpen(true);
      soundEngine.playNotification();
      return true;
    },
    [liveStreams, unlockedStreamIds, pushNotification]
  );

  const watchLiveStream = useCallback(
    (streamId: string) => {
      const stream = liveStreams.find((s) => s.id === streamId);
      if (!stream) return;
      const me = currentUserRef.current;
      const isHost = Boolean(me && stream.hostUserId === me.id);
      const alreadyUnlocked = unlockedStreamIds.includes(streamId);

      if (stream.requiresPassword && !isHost && !alreadyUnlocked) {
        setActiveStreamId(streamId);
        setStreamHubTab('market');
        setIsStreamHubOpen(true);
        return;
      }

      verifyAndWatchStream(streamId);
    },
    [liveStreams, unlockedStreamIds, verifyAndWatchStream]
  );

  const closeLiveStreamViewer = useCallback(() => {
    setActiveStreamId(null);
    setIsStreamHubOpen(false);
    setPreselectedStreamTarget(null);
  }, []);

  const sendStreamChatMessage = useCallback((streamId: string, rawText: string) => {
    const me = currentUserRef.current;
    const clean = rawText.trim();
    if (!me || !clean) return;
    const msg: StreamChatMessage = {
      id: `schat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: me.id,
      senderName: me.username,
      senderColor: me.avatarColor,
      text: clean.slice(0, 240),
      timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
    };
    setLiveStreams((prev) =>
      prev.map((s) => {
        if (s.id !== streamId) return s;
        const updated: LiveStreamSession = {
          ...s,
          chatMessages: [...s.chatMessages, msg].slice(-60),
        };
        void upsertLiveStreamToSupabase(updated);
        return updated;
      })
    );
    syncBusRef.current?.emit({
      type: 'STREAM_CHAT',
      senderTabId: TAB_CLIENT_ID,
      streamId,
      message: msg,
    });
  }, []);

  const sendStreamReaction = useCallback((streamId: string, emoji: string, label: string) => {
    const me = currentUserRef.current;
    if (!me) return;
    const evt: StreamReactionEvent = {
      id: `react-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      emoji,
      label,
      senderName: me.username,
      createdAt: Date.now(),
    };
    setLiveStreams((prev) =>
      prev.map((s) => {
        if (s.id !== streamId) return s;
        const updated: LiveStreamSession = {
          ...s,
          reactions: [...(s.reactions ?? []), evt].slice(-18),
        };
        void upsertLiveStreamToSupabase(updated);
        syncBusRef.current?.emit({
          type: 'STREAM_UPSERT',
          senderTabId: TAB_CLIENT_ID,
          stream: updated,
        });
        return updated;
      })
    );
  }, []);

  const copyStreamLink = useCallback(
    (streamId: string) => {
      const url = buildStreamSpectatorUrl(streamId);
      try {
        void navigator.clipboard.writeText(url);
      } catch {
        // ignore
      }
      pushNotification('Enlace de Streaming Copiado', 'Comparte la URL con tus amigos para ver la mesa en vivo.', 'success');
    },
    [pushNotification]
  );

  const getStreamStateForSession = useCallback(
    (stream: LiveStreamSession) => {
      if (stream.targetType === 'tournament') {
        const tournament = tournaments.find((t) => t.id === stream.targetId) ?? null;
        const table = tables.find((t) => t.id === `tour-table-${stream.targetId}`) ?? null;
        const game = table ? sessionsMap[table.id] ?? null : null;
        const clock =
          eventClocks.find((c) => c.targetType === 'tournament' && c.targetId === stream.targetId) ?? null;
        return { table, tournament, game, clock };
      }
      const table = tables.find((t) => t.id === stream.targetId) ?? null;
      const game = table ? sessionsMap[table.id] ?? null : null;
      const clock =
        eventClocks.find((c) => c.targetType === 'table' && c.targetId === stream.targetId) ?? null;
      return { table, tournament: null, game, clock };
    },
    [tables, tournaments, sessionsMap, eventClocks]
  );

  const leaderboard = useMemo<LeaderboardEntry[]>(() => {
    const humanEntries: LeaderboardEntry[] = users.map((u) => {
      const hp = u.stats.handsPlayed;
      const winRate = hp > 0 ? Number(((u.stats.handsWon / hp) * 100).toFixed(1)) : 0;
      const vpip = hp > 0 ? Number(((u.stats.vpipHands / hp) * 100).toFixed(1)) : 0;
      const pfr = hp > 0 ? Number(((u.stats.pfrHands / hp) * 100).toFixed(1)) : 0;
      const af =
        u.stats.passiveActions > 0
          ? Number((u.stats.aggressiveActions / u.stats.passiveActions).toFixed(2))
          : u.stats.aggressiveActions > 0
            ? 3.0
            : 1.0;

      return {
        id: u.id,
        username: u.username,
        avatarColor: u.avatarColor,
        avatarInitials: u.avatarInitials,
        leaguePoints: u.leaguePoints,
        quickPoints: u.quickPoints,
        tournamentPoints: u.tournamentPoints,
        weeklyPoints: u.stats.weeklyPoints ?? Math.round(u.leaguePoints * 0.34),
        tournamentPointsByFormat: u.stats.tournamentPointsByFormat ?? {},
        pointsBalance: u.pointsBalance,
        handsPlayed: hp,
        quickHandsWon: u.stats.quickHandsWon,
        winRate,
        vpip,
        pfr,
        af,
        tournamentsWon: u.stats.tournamentsWon,
        currentWinStreak: u.stats.currentWinStreak,
        bestWinStreak: u.stats.bestWinStreak,
        biggestPotWon: u.stats.biggestPotWon,
        bestHandName: u.stats.bestHandName,
        tierName: u.tierName,
        trend: winRate >= 50 ? 'up' : 'flat',
        isHuman: u.id === currentUserId,
        pointsHistory: u.stats.pointsHistory.map((p) => ({ hand: p.hand, balance: p.balance })),
      };
    });

    const mergedMap = new Map<string, LeaderboardEntry>();
    for (const r of rivals) mergedMap.set(r.id, r);
    if (remoteLeaderboard) {
      for (const rem of remoteLeaderboard) {
        if (!mergedMap.has(rem.id)) mergedMap.set(rem.id, rem);
      }
    }
    for (const h of humanEntries) mergedMap.set(h.id, h);

    return Array.from(mergedMap.values()).sort((a, b) => b.leaguePoints - a.leaguePoints);
  }, [users, rivals, remoteLeaderboard, currentUserId]);

  const settleMonthlySeason = useCallback(
    (nextMonthKey: string, closedMonthKey: string) => {
      const user = currentUserRef.current;
      if (!user) return;
      const tierAchieved = computeTier(user.leaguePoints);
      const spec =
        MONTHLY_LEAGUE_RANKS.find((r) => r.tier === tierAchieved) ?? MONTHLY_LEAGUE_RANKS[0];
      const rankPos =
        leaderboard.findIndex((e) => e.id === user.id) >= 0
          ? leaderboard.findIndex((e) => e.id === user.id) + 1
          : 1;
      const topBonus = rankPos === 1 ? 5000 : rankPos <= 3 ? 2000 : 0;
      const totalRewardPts = spec.rewardPoints + topBonus;

      const record: SeasonRewardRecord = {
        id: `season-${closedMonthKey}-${Date.now()}`,
        seasonMonth: closedMonthKey,
        seasonLabel: formatSeasonMonthLabel(closedMonthKey),
        tierAchieved,
        leaguePointsFinal: user.leaguePoints,
        rankPosition: rankPos,
        rewardPoints: totalRewardPts,
        rewardXp: spec.rewardXp,
        claimedAt: new Date().toLocaleDateString('es-ES', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setSeasonRewards((prev) => [record, ...prev].slice(0, 12));
      void insertSeasonRewardToSupabase(user.id, record);
      setActiveSeasonMonth(nextMonthKey);

      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== user.id) return u;
          const carryOverLeague = Math.max(400, Math.round(u.leaguePoints * 0.25));
          const updated: UserProfile = {
            ...u,
            pointsBalance: u.pointsBalance + totalRewardPts,
            leaguePoints: carryOverLeague,
            tierName: computeTier(carryOverLeague),
            xp: (u.xp ?? 0) + spec.rewardXp,
            stats: {
              ...u.stats,
              pointsHistory: [
                ...u.stats.pointsHistory.slice(-29),
                {
                  hand: u.stats.handsPlayed,
                  balance: u.pointsBalance + totalRewardPts,
                  mode: 'liga',
                },
              ],
            },
          };
          syncProfileToSupabase(updated);
          return updated;
        })
      );

      soundEngine.playWin();
      pushNotification(
        `Temporada ${formatSeasonMonthLabel(closedMonthKey)} cerrada`,
        `Rango ${tierAchieved} (#${rankPos}): +${totalRewardPts.toLocaleString('es-ES')} pts y +${spec.rewardXp} XP automáticos.`,
        'success'
      );
    },
    [leaderboard, pushNotification]
  );

  // Automatic calendar month rollover settlement
  useEffect(() => {
    if (!currentUser) return;
    const realMonth = getCurrentCalendarMonthKey();
    if (activeSeasonMonth < realMonth) {
      settleMonthlySeason(realMonth, activeSeasonMonth);
    }
  }, [currentUser, activeSeasonMonth, settleMonthlySeason]);

  const closeMonthlySeasonNow = useCallback(() => {
    const [yStr, mStr] = activeSeasonMonth.split('-');
    let y = Number(yStr) || new Date().getFullYear();
    let m = (Number(mStr) || 1) + 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    const nextMonthKey = `${y}-${String(m).padStart(2, '0')}`;
    settleMonthlySeason(nextMonthKey, activeSeasonMonth);
  }, [activeSeasonMonth, settleMonthlySeason]);

  const activeSeasonLabel = useMemo(
    () => formatSeasonMonthLabel(activeSeasonMonth),
    [activeSeasonMonth]
  );
  const daysLeftInSeason = useMemo(() => getDaysRemainingInMonth(), []);

  const allUsers = useMemo(
    () =>
      users.map(({ password: _p, passwordHash: _ph, ...safe }) => safe),
    [users]
  );

  const value: PokerAppContextValue = {
    currentUser,
    allUsers,
    isAuthLoading,
    authError,
    clearAuthError,
    login,
    register,
    loginDemo,
    logout,
    updateProfile,
    rechargePracticePoints,
    resetFriendlyPoints,
    payClubMonthlyFee,
    adminUpdateUserAccount,
    activeView,
    setActiveView,
    inspectedPlayerId,
    setInspectedPlayerId,
    tables,
    tournaments,
    leagues,
    privateClubs,
    activeTable,
    createTable,
    updateTableConfig,
    deleteTable,
    createTournament,
    updateTournament,
    deleteTournament,
    createLeague,
    updateLeague,
    deleteLeague,
    createPrivateClub,
    updatePrivateClub,
    regenerateClubCode,
    deletePrivateClub,
    leavePrivateClub,
    removeClubMember,
    createClubTable,
    adjustClubTableBlinds,
    joinTable,
    leaveFriendlyMatch,
    joinLeague,
    joinTournament,
    preRegisterTournament,
    cancelTournamentPreReg,
    toggleTournamentReminder,
    tournamentClockNow,
    quickSeat,
    joinPrivateClubByCode,
    copyRoomInvite,
    eventClocks,
    focusedClockId,
    clockAudioMuted,
    setClockAudioMuted,
    assignClockToTarget,
    removeEventClock,
    focusEventClock,
    toggleEventClockRun,
    adjustEventClockMinutes,
    resetEventClockLevel,
    resetEventClockMatch,
    stepEventClockLevel,
    jumpEventClockRow,
    updateEventClockCounters,
    updateClockLevelsLive,
    friends,
    directMessages,
    gameInvites,
    searchablePlayers,
    unreadSocialCount,
    showFriendsModal,
    friendsModalTab,
    activeDmPeerId,
    openFriendsModal,
    closeFriendsModal,
    sendFriendRequest,
    respondFriendRequest,
    removeFriend,
    sendDirectMessage,
    markConversationRead,
    sendGameInvite,
    respondGameInvite,
    liveStreams,
    activeStreamId,
    isStreamHubOpen,
    streamHubTab,
    preselectedStreamTarget,
    unlockedStreamIds,
    openLiveStreamHub,
    closeLiveStreamHub,
    startLiveStream,
    updateLiveStreamSettings,
    stopLiveStream,
    toggleStreamHideHoleCards,
    watchLiveStream,
    verifyAndWatchStream,
    closeLiveStreamViewer,
    sendStreamChatMessage,
    sendStreamReaction,
    copyStreamLink,
    getStreamStateForSession,
    openTableSummaries,
    switchOpenTable,
    addQuickMultiTable,
    closeOpenTable,
    spinGoPending,
    openSpinGoWheel,
    closeSpinGoModal,
    confirmSpinGoModal,
    gameState,
    startNewHand,
    addPlayerToTable,
    performHumanAction,
    rebuyTableStack,
    respondAllInInsurance,
    triggerRabbitHunt,
    completeCardSqueeze,
    preferences,
    updatePreferences,
    chatMessages,
    sendTableChat,
    journalEntries,
    addJournalEntry,
    deleteJournalEntry,
    activeSeasonMonth,
    activeSeasonLabel,
    daysLeftInSeason,
    seasonRewards,
    closeMonthlySeasonNow,
    leaderboard,
    notifications,
    pushNotification,
    dismissNotification,
    isMuted,
    toggleMute,
    supabaseReady: isSupabaseConfigured,
  };

  return <PokerAppContext.Provider value={value}>{children}</PokerAppContext.Provider>;
};

export function usePokerApp(): PokerAppContextValue {
  const ctx = useContext(PokerAppContext);
  if (!ctx) throw new Error('usePokerApp must be used inside PokerAppProvider');
  return ctx;
}
