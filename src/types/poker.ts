export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
}

export type PokerGameVariant = 'texas_holdem' | 'omaha' | 'short_deck' | 'pineapple';

export type PotLimitStructure = 'Sin Límite' | 'Pot-Limit' | 'Ciegas Progresivas';

export interface HandEvaluation {
  category: number; // 0 = High Card .. 9 = Royal Flush
  name: string;
  score: number;
  bestFive: Card[];
}

export interface PotSlice {
  id: string;
  label: string;
  amount: number;
  eligibleSeatIds: string[];
  winnerNames?: string[];
  isSplit?: boolean;
}

export type GamePhase = 'waiting' | 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';

export type PlayerActionType = 'fold' | 'check' | 'call' | 'raise' | 'allin';

export type BotStyle = 'Calculador' | 'Agresivo' | 'Conservador' | 'Equilibrado';

export interface SeatHudStats {
  hands: number;
  vpip: number;
  pfr: number;
  threeBet: number;
  af: number;
}

export interface TableSeat {
  seatIndex: number;
  id: string;
  name: string;
  initials: string;
  avatarColor: string;
  isHuman: boolean;
  points: number;
  currentBet: number;
  totalBetInHand: number;
  cards: Card[];
  folded: boolean;
  allIn: boolean;
  hasActedThisRound: boolean;
  lastActionLabel: string | null;
  isEliminated: boolean;
  isRealPlayer?: boolean;
  userId?: string;
  botStyle?: BotStyle;
  hud?: SeatHudStats;
}

export type TableMode =
  | 'mesa_libre'
  | 'fast_fold'
  | 'spin_go'
  | 'torneo'
  | 'liga'
  | 'club_privado';

export type TableThemeId = 'emerald' | 'crimson' | 'obsidian' | 'sapphire' | 'royal';

export type CardBackThemeId = 'sasori_crimson' | 'imperial_gold' | 'cyber_jade' | 'minimal_noir';

export type GameSpeedPreset = 'slow' | 'normal' | 'turbo' | 'instant';

export type NeonColorPreset =
  | 'crimson'
  | 'cyber_cyan'
  | 'emerald'
  | 'gold'
  | 'violet'
  | 'rainbow'
  | 'off';

export type AvatarHatStyle = 'mixed' | 'fedora' | 'cap' | 'none';
export type AvatarEyewearStyle = 'mixed' | 'sunglasses' | 'gold_frames' | 'none';
export type AvatarSuitTheme = 'mixed' | 'midnight' | 'crimson_velvet' | 'emerald_vip' | 'gold_tux';
export type AvatarAccessoryStyle = 'gold_watch' | 'bowtie_gold' | 'all' | 'none';

export interface AvatarCustomizationConfig {
  hatStyle: AvatarHatStyle;
  eyewearStyle: AvatarEyewearStyle;
  suitTheme: AvatarSuitTheme;
  accessory: AvatarAccessoryStyle;
  scale: number;
}

export interface TableHotkeyConfig {
  fold: string;
  call: string;
  raise: string;
  spin: string;
}

export interface TablePreferences {
  tableTheme: TableThemeId;
  cardBack: CardBackThemeId;
  speed: GameSpeedPreset;
  aiSpeechRate: number;
  neonColor: NeonColorPreset;
  neonIntensity: number;
  cardSqueeze: boolean;
  voiceModeEnabled: boolean;
  toxicityFilter: boolean;
  hapticsEnabled: boolean;
  hotkeysEnabled: boolean;
  hotkeys: TableHotkeyConfig;
  casinoAmbienceEnabled: boolean;
  casinoAmbienceVolume: number;
  avatarCustomization: AvatarCustomizationConfig;
}

export interface BlindLevel {
  level: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  handsDuration: number;
}

export interface PokerTableConfig {
  id: string;
  name: string;
  mode: TableMode;
  variant: PokerGameVariant;
  potStructure: PotLimitStructure;
  smallBlind: number;
  bigBlind: number;
  startingStack: number;
  entryPoints: number;
  maxPlayers: number;
  leagueId?: string;
  leagueName?: string;
  clubId?: string;
  isFriendly?: boolean;
  prizePoolPoints?: number;
  bountyPoints?: number;
  inviteCode?: string;
  spinMultiplier?: number;
  bubbleProtection?: boolean;
  blindSchedule?: BlindLevel[];
  payoutDistribution?: number[];
  speedLabel?: 'Regular' | 'Turbo' | 'Hyper-Turbo';
  status: 'Activa' | 'Esperando' | 'En Torneo';
  createdBy: string;
  hostUserId?: string;
  isRealPlayersRoom?: boolean;
  allowBotFill?: boolean;
  anteMode?: AnteMode;
  clockLevels?: ClockBlindRow[];
  chips?: ChipSpec[];
  sidePotPlayers?: SidePotPlayerConfig[];
  joinedUsers?: {
    userId: string;
    username: string;
    initials: string;
    avatarColor: string;
  }[];
}

export type TournamentFormat =
  | 'Sit & Go Estructurado'
  | 'Sit & Go Turbo'
  | 'Multi-Mesa (MTT) Profundo'
  | 'Knockout Progresivo (Bounty)'
  | 'Freeroll de Puntos'
  | 'Heads-Up Eliminatorio'
  | 'Spin & Go 3-Max'
  | 'Liga Nocturna';

export interface TournamentItem {
  id: string;
  name: string;
  format: TournamentFormat;
  variant: PokerGameVariant;
  entryPoints: number;
  prizePoolPoints: number;
  bountyPoints?: number;
  startingStack: number;
  smallBlind: number;
  bigBlind: number;
  maxPlayers: number;
  registeredCount: number;
  leagueName: string;
  bubbleProtected?: boolean;
  blindSchedule?: BlindLevel[];
  payoutDistribution?: number[];
  speedLabel?: 'Regular' | 'Turbo' | 'Hyper-Turbo';
  status: 'Abierto' | 'En Curso' | 'Finalizado';
  joinedByUser?: boolean;
  isScheduled?: boolean;
  scheduledStartAt?: number;
  preRegisteredByUser?: boolean;
  reminderEnabled?: boolean;
  notifiedPreStart?: boolean;
  notifiedImminent?: boolean;
  inviteCode?: string;
  hostUserId?: string;
  allowBotFill?: boolean;
  anteMode?: AnteMode;
  clockLevels?: ClockBlindRow[];
  fee?: number;
  rebuyLimitLevel?: number;
  rebuyCost?: number;
  rebuyStack?: number;
  addonCost?: number;
  addonStack?: number;
  payoutMode?: 'auto' | 'manual';
  payoutFixedAmounts?: number[];
  chips?: ChipSpec[];
  sidePotPlayers?: SidePotPlayerConfig[];
  registeredUsers?: {
    userId: string;
    username: string;
    initials: string;
    avatarColor: string;
  }[];
}

export type LeagueType =
  | 'Liga Semanal Sprint'
  | 'Liga Mensual Élite'
  | 'Liga por Clubes'
  | 'Clasificatoria Abierta';

export type LeagueTier = 'Bronce' | 'Plata' | 'Oro' | 'Diamante' | 'Sasori Legend';

export interface MonthlyRankSpec {
  tier: LeagueTier;
  minPoints: number;
  rewardPoints: number;
  rewardXp: number;
  multiplierBonus: number;
  accentColor: string;
  badgeBg: string;
}

export interface SeasonRewardRecord {
  id: string;
  seasonMonth: string;
  seasonLabel: string;
  tierAchieved: LeagueTier;
  leaguePointsFinal: number;
  rankPosition: number;
  rewardPoints: number;
  rewardXp: number;
  claimedAt: string;
}

export interface LeagueItem {
  id: string;
  name: string;
  leagueType: LeagueType;
  season: string;
  tier: LeagueTier;
  multiplier: number;
  totalPrizePoints: number;
  activePlayersCount: number;
  endsInDays: number;
  leaderName: string;
  minEntryPoints: number;
  joinedUserIds?: string[];
  createdByUserId?: string;
  pointsByPosition?: number[];
  koPoints?: number;
  payoutMode?: 'auto' | 'manual';
  payoutDistribution?: number[];
  payoutFixedAmounts?: number[];
  sidePotPlayers?: SidePotPlayerConfig[];
  directorPlayers?: DirectorPlayerEntry[];
  directorHistory?: DirectorSessionHistory[];
}

export type HandResultType = 'ganador' | 'perdedor' | 'empate';

export interface HandRecord {
  id: string;
  handNumber: number;
  timestamp: string;
  tableName: string;
  variant: PokerGameVariant;
  mode: TableMode;
  holeCards: Card[];
  communityCards: Card[];
  handName: string;
  potPoints: number;
  deltaPoints: number;
  won: boolean;
  result: HandResultType;
  potBreakdownLabel?: string;
  winnerName?: string;
  actions?: ActionFeedEntry[];
}

export interface SessionStatRecord {
  id: string;
  sessionLabel: string;
  dateLabel: string;
  handsPlayed: number;
  handsWon: number;
  netPoints: number;
  mode: TableMode;
}

export interface PlayerStats {
  handsPlayed: number;
  handsWon: number;
  showdownsReached: number;
  showdownsWon: number;
  vpipHands: number;
  pfrHands: number;
  aggressiveActions: number;
  passiveActions: number;
  biggestPotWon: number;
  bestHandName: string;
  bestHandScore: number;
  tournamentsPlayed: number;
  tournamentsWon: number;
  currentWinStreak: number;
  bestWinStreak: number;
  quickHandsPlayed: number;
  quickHandsWon: number;
  tournamentHandsPlayed: number;
  tournamentHandsWon: number;
  weeklyPoints?: number;
  tournamentPointsByFormat?: Partial<Record<TournamentFormat, number>>;
  pointsHistory: { hand: number; balance: number; mode: TableMode }[];
  recentHands: HandRecord[];
  sessionHistory?: SessionStatRecord[];
}

export type UserRole = 'admin' | 'club_privado' | 'usuario_comun';

export type ClubPaymentMethod = 'points' | 'real_money' | 'exempt';

export type ClubSubscriptionStatus = 'active' | 'pending' | 'exempt' | 'none';

export interface ClubSubscriptionPayment {
  id: string;
  userId: string;
  clubId?: string;
  paymentMethod: 'points' | 'real_money';
  amountPoints: number;
  amountUsd: number;
  periodMonths: number;
  status: 'completed';
  referenceCode?: string;
  paidUntil: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  password: string;
  passwordHash?: string;
  role: UserRole;
  avatarColor: string;
  avatarInitials: string;
  pointsBalance: number;
  friendlyPoints: number;
  leaguePoints: number;
  quickPoints: number;
  tournamentPoints: number;
  tierName: LeagueTier;
  xp?: number;
  clubFeeExempt?: boolean;
  clubSubscriptionStatus?: ClubSubscriptionStatus;
  clubSubscriptionMethod?: ClubPaymentMethod;
  clubSubscriptionPaidUntil?: string;
  createdAt: string;
  stats: PlayerStats;
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  avatarColor: string;
  avatarInitials: string;
  leaguePoints: number;
  weeklyPoints?: number;
  quickPoints: number;
  tournamentPoints: number;
  tournamentPointsByFormat?: Partial<Record<TournamentFormat, number>>;
  pointsBalance: number;
  handsPlayed: number;
  quickHandsWon: number;
  winRate: number;
  vpip: number;
  pfr: number;
  af: number;
  tournamentsWon: number;
  currentWinStreak: number;
  bestWinStreak: number;
  biggestPotWon: number;
  bestHandName: string;
  tierName: LeagueTier;
  trend: 'up' | 'down' | 'flat';
  isHuman: boolean;
  pointsHistory: { hand: number; balance: number }[];
}

export interface ActionFeedEntry {
  id: string;
  playerName: string;
  text: string;
  phase: GamePhase;
  highlight?: boolean;
  isReferee?: boolean;
}

export interface AllInInsuranceOffer {
  eligible: boolean;
  costPoints: number;
  compensationPoints: number;
  accepted: boolean;
  declined: boolean;
  resolved: boolean;
  refunded: boolean;
}

export interface TableChatMessage {
  id: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: string;
  isVoice?: boolean;
  wasFiltered?: boolean;
}

export interface JournalEntry {
  id: string;
  date: string;
  title: string;
  variant: PokerGameVariant;
  mode: TableMode;
  durationMinutes: number;
  pointsDelta: number;
  mood: 'Enfocado' | 'Agresivo' | 'Paciente' | 'Tilt Controlado';
  notes: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  createdAt: number;
}

export interface PrivateClubMember {
  userId: string;
  username: string;
  initials: string;
  avatarColor: string;
  role: 'owner' | 'admin' | 'member';
  joinedAt: string;
}

export interface PrivateClub {
  id: string;
  name: string;
  description: string;
  inviteCode: string;
  ownerId: string;
  ownerName: string;
  accentColor: string;
  isPrivate: boolean;
  requiresPassword?: boolean;
  accessPasswordHash?: string;
  monthlyFeeExempt?: boolean;
  monthlyFeePoints?: number;
  monthlyFeeUsd?: number;
  defaultVariant: PokerGameVariant;
  defaultSmallBlind?: number;
  defaultBigBlind?: number;
  defaultStartingStack?: number;
  defaultAnteMode?: AnteMode;
  allowMemberBlindControl?: boolean;
  members: PrivateClubMember[];
  createdAt: string;
}

export type AnteMode = 'none' | 'per_player' | 'big_blind_ante';

export interface ClockBlindRow {
  id: string;
  type: 'level' | 'break';
  label?: string;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  durationMin: number;
}

export interface ChipSpec {
  id: string;
  value: number;
  color: string;
}

export interface ClockBlindTemplate {
  id: string;
  name: string;
  starred: boolean;
  anteMode: AnteMode;
  rows: ClockBlindRow[];
  isCustom?: boolean;
}

export interface ClockTournamentPreset {
  id: string;
  name: string;
  tagLabel: string;
  starred: boolean;
  anteMode: AnteMode;
  levels: ClockBlindRow[];
  buyIn: number;
  fee: number;
  rebuyLimitLevel: number;
  rebuyCost: number;
  rebuyStack: number;
  addonCost: number;
  addonStack: number;
  payoutMode: 'auto' | 'manual';
  payoutPercentages: number[];
  payoutFixedAmounts: number[];
  chips: ChipSpec[];
  startingStack: number;
  variant?: PokerGameVariant;
}

export interface DirectorPlayerEntry {
  id: string;
  name: string;
  seatNumber: number | null;
  active: boolean;
  rebuys: number;
  addons: number;
  knockouts: number;
  finishPosition?: number;
}

export interface DirectorLeagueSeason {
  id: string;
  name: string;
  seasonLabel: string;
  pointsByPosition: number[];
  koPoints: number;
}

export interface DirectorSessionStanding {
  name: string;
  position: number;
  knockouts: number;
  rebuys: number;
  addons: number;
  pointsEarned: number;
  prizeWon: number;
  netDelta: number;
}

export interface DirectorSessionHistory {
  id: string;
  date: string;
  tournamentName: string;
  leagueId: string | null;
  entriesCount: number;
  totalPool: number;
  standings: DirectorSessionStanding[];
}

export interface SidePotPlayerConfig {
  id: string;
  name: string;
  bet: number;
  active: boolean;
}

export interface EventClockInstance {
  id: string;
  targetType: 'tournament' | 'table';
  targetId: string;
  currentRowIndex: number;
  secondsLeft: number;
  totalElapsedSeconds: number;
  isRunning: boolean;
  entriesCount: number;
  activePlayersCount: number;
  rebuysCount: number;
  addonsCount: number;
  knockoutsCount: number;
}

export type FriendStatus = 'pending' | 'accepted' | 'declined';

export interface FriendConnection {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterInitials: string;
  requesterColor: string;
  recipientId: string;
  recipientName: string;
  recipientInitials: string;
  recipientColor: string;
  status: FriendStatus;
  createdAt: string;
  updatedAt: string;
}

export type GameInviteTargetType = 'table' | 'tournament' | 'club';

export interface GameInvite {
  id: string;
  senderId: string;
  senderName: string;
  senderInitials: string;
  senderColor: string;
  recipientId: string;
  targetType: GameInviteTargetType;
  targetId: string;
  targetName: string;
  inviteCode: string;
  variant?: PokerGameVariant;
  message?: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderInitials: string;
  senderColor: string;
  recipientId: string;
  text: string;
  inviteId?: string;
  inviteTargetType?: GameInviteTargetType;
  inviteTargetId?: string;
  inviteTargetName?: string;
  inviteCode?: string;
  readByRecipient: boolean;
  createdAt: string;
}

export interface StreamChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: string;
}

export interface StreamReactionEvent {
  id: string;
  emoji: string;
  label: string;
  senderName: string;
  createdAt: number;
}

export interface LiveStreamSession {
  id: string;
  hostUserId: string;
  hostUsername: string;
  hostInitials: string;
  hostColor: string;
  targetType: 'table' | 'tournament';
  targetId: string;
  tableId: string;
  title: string;
  tableName: string;
  variant: PokerGameVariant;
  hideHostHoleCards: boolean;
  requiresPassword?: boolean;
  streamPassword?: string;
  viewerCount: number;
  isLive: boolean;
  startedAt: string;
  chatMessages: StreamChatMessage[];
  reactions?: StreamReactionEvent[];
}

export interface PlayerSearchItem {
  id: string;
  username: string;
  email?: string;
  role?: UserRole;
  avatarColor: string;
  avatarInitials: string;
  tierName: LeagueTier;
  leaguePoints: number;
}

export type AppView = 'table' | 'lobby' | 'clock' | 'leaderboard' | 'profile';

