import { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { PokerGameState } from '../context/PokerAppContext';
import {
  DirectMessage,
  FriendConnection,
  GameInvite,
  LeagueItem,
  LiveStreamSession,
  PlayerActionType,
  PokerTableConfig,
  PrivateClub,
  StreamChatMessage,
  TableChatMessage,
  TournamentItem,
} from '../types/poker';

const CHANNEL_NAME = 'bunker_poker_multiplayer_v1';
const SHARED_ROOMS_KEY = 'bunker_shared_rooms_state_v1';

export type MultiplayerSyncEvent =
  | {
      type: 'TABLE_UPSERT';
      senderTabId: string;
      table: PokerTableConfig;
    }
  | {
      type: 'TABLE_DELETE';
      senderTabId: string;
      tableId: string;
    }
  | {
      type: 'TOURNAMENT_UPSERT';
      senderTabId: string;
      tournament: TournamentItem;
    }
  | {
      type: 'TOURNAMENT_DELETE';
      senderTabId: string;
      tournamentId: string;
    }
  | {
      type: 'LEAGUE_UPSERT';
      senderTabId: string;
      league: LeagueItem;
    }
  | {
      type: 'LEAGUE_DELETE';
      senderTabId: string;
      leagueId: string;
    }
  | {
      type: 'CLUB_UPSERT';
      senderTabId: string;
      club: PrivateClub;
      deleted?: boolean;
    }
  | {
      type: 'ROOM_STATE_SYNC';
      senderTabId: string;
      tableId: string;
      state: PokerGameState;
      sentAt: number;
    }
  | {
      type: 'ROOM_SEAT_CLAIM';
      senderTabId: string;
      tableId: string;
      user: {
        id: string;
        username: string;
        initials: string;
        avatarColor: string;
        pointsBalance: number;
      };
    }
  | {
      type: 'ROOM_ACTION_REQUEST';
      senderTabId: string;
      tableId: string;
      actorUserId: string;
      action: PlayerActionType;
      raiseToAmount?: number;
    }
  | {
      type: 'ROOM_DEAL_REQUEST';
      senderTabId: string;
      tableId: string;
      requesterUserId: string;
    }
  | {
      type: 'ROOM_CHAT';
      senderTabId: string;
      tableId: string;
      message: TableChatMessage;
    }
  | {
      type: 'FRIEND_UPSERT';
      senderTabId: string;
      friendship: FriendConnection;
    }
  | {
      type: 'FRIEND_DELETE';
      senderTabId: string;
      friendshipId: string;
    }
  | {
      type: 'DM_SEND';
      senderTabId: string;
      message: DirectMessage;
    }
  | {
      type: 'DM_READ';
      senderTabId: string;
      readerId: string;
      peerId: string;
    }
  | {
      type: 'GAME_INVITE_UPSERT';
      senderTabId: string;
      invite: GameInvite;
    }
  | {
      type: 'STREAM_UPSERT';
      senderTabId: string;
      stream: LiveStreamSession;
    }
  | {
      type: 'STREAM_CHAT';
      senderTabId: string;
      streamId: string;
      message: StreamChatMessage;
    };

export const TAB_CLIENT_ID = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function loadSharedRoomStates(): Record<string, PokerGameState> {
  try {
    const raw = localStorage.getItem(SHARED_ROOMS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, PokerGameState>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function persistSharedRoomState(tableId: string, state: PokerGameState): void {
  try {
    const existing = loadSharedRoomStates();
    existing[tableId] = state;
    localStorage.setItem(SHARED_ROOMS_KEY, JSON.stringify(existing));
  } catch {
    // ignore storage quota
  }
}

export function buildRoomInviteUrl(inviteCodeOrTableId: string): string {
  if (typeof window === 'undefined') return inviteCodeOrTableId;
  const url = new URL(window.location.href);
  url.searchParams.set('room', inviteCodeOrTableId);
  return url.toString();
}

export function extractRoomParamFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('room') || params.get('mesa');
    return val ? val.trim() : null;
  } catch {
    return null;
  }
}

export function clearRoomParamFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('room') || url.searchParams.has('mesa')) {
      url.searchParams.delete('room');
      url.searchParams.delete('mesa');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore history errors
  }
}

export function buildStreamSpectatorUrl(streamId: string): string {
  if (typeof window === 'undefined') return streamId;
  const url = new URL(window.location.href);
  url.searchParams.set('stream', streamId);
  return url.toString();
}

export function extractStreamParamFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('stream');
    return val ? val.trim() : null;
  } catch {
    return null;
  }
}

export function clearStreamParamFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('stream')) {
      url.searchParams.delete('stream');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore history errors
  }
}

export class MultiplayerSyncBus {
  private bc: BroadcastChannel | null = null;
  private sbChannel: RealtimeChannel | null = null;
  private listeners = new Set<(event: MultiplayerSyncEvent) => void>();

  constructor(supabaseClient: SupabaseClient | null) {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel(CHANNEL_NAME);
        this.bc.onmessage = (e: MessageEvent<MultiplayerSyncEvent>) => {
          const payload = e.data;
          if (!payload || payload.senderTabId === TAB_CLIENT_ID) return;
          this.dispatch(payload);
        };
      } catch {
        this.bc = null;
      }
    }

    if (supabaseClient) {
      try {
        this.sbChannel = supabaseClient
          .channel('bunker-hub-live-sync')
          .on('broadcast', { event: 'poker_sync' }, ({ payload }) => {
            const evt = payload as MultiplayerSyncEvent | undefined;
            if (!evt || evt.senderTabId === TAB_CLIENT_ID) return;
            this.dispatch(evt);
          })
          .subscribe();
      } catch {
        this.sbChannel = null;
      }
    }
  }

  private dispatch(evt: MultiplayerSyncEvent): void {
    for (const cb of this.listeners) {
      try {
        cb(evt);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  public subscribe(cb: (event: MultiplayerSyncEvent) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  public emit(event: MultiplayerSyncEvent): void {
    if (event.type === 'ROOM_STATE_SYNC') {
      persistSharedRoomState(event.tableId, event.state);
    }

    if (this.bc) {
      try {
        this.bc.postMessage(event);
      } catch {
        // ignore closed channel
      }
    }

    if (this.sbChannel) {
      try {
        void this.sbChannel.send({
          type: 'broadcast',
          event: 'poker_sync',
          payload: event,
        });
      } catch {
        // ignore network broadcast failures
      }
    }
  }

  public destroy(supabaseClient: SupabaseClient | null): void {
    if (this.bc) {
      try {
        this.bc.close();
      } catch {
        // ignore
      }
      this.bc = null;
    }
    if (this.sbChannel && supabaseClient) {
      try {
        void supabaseClient.removeChannel(this.sbChannel);
      } catch {
        // ignore
      }
      this.sbChannel = null;
    }
    this.listeners.clear();
  }
}
