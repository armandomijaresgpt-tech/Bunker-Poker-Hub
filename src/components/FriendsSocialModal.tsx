import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crown,
  Gamepad2,
  Mail,
  MessageSquare,
  Search,
  Send,
  Shield,
  Trophy,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { FriendConnection, GameInviteTargetType, PlayerSearchItem } from '../types/poker';
import { VARIANT_LABELS } from '../utils/pokerEngine';

export const FriendsSocialModal: React.FC = () => {
  const {
    currentUser,
    friends,
    directMessages,
    gameInvites,
    searchablePlayers,
    tables,
    tournaments,
    privateClubs,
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
  } = usePokerApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [dmInput, setDmInput] = useState('');
  const [inviteTargetPeer, setInviteTargetPeer] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [inviteType, setInviteType] = useState<GameInviteTargetType>('table');
  const [inviteItemId, setInviteItemId] = useState<string>('');
  const [inviteNote, setInviteNote] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const acceptedFriends = useMemo(() => {
    if (!currentUser) return [];
    return friends
      .filter(
        (f) =>
          f.status === 'accepted' &&
          (f.requesterId === currentUser.id || f.recipientId === currentUser.id)
      )
      .map((conn) => {
        const iAmRequester = conn.requesterId === currentUser.id;
        const peerId = iAmRequester ? conn.recipientId : conn.requesterId;
        const matched = searchablePlayers.find((p) => p.id === peerId);
        return {
          conn,
          peerId,
          peerName: iAmRequester ? conn.recipientName : conn.requesterName,
          peerInitials: iAmRequester ? conn.recipientInitials : conn.requesterInitials,
          peerColor: iAmRequester ? conn.recipientColor : conn.requesterColor,
          peerTier: matched?.tierName ?? 'Plata',
        };
      });
  }, [friends, currentUser, searchablePlayers]);

  const incomingFriendRequests = useMemo(() => {
    if (!currentUser) return [];
    return friends.filter((f) => f.status === 'pending' && f.recipientId === currentUser.id);
  }, [friends, currentUser]);

  const outgoingFriendRequests = useMemo(() => {
    if (!currentUser) return [];
    return friends.filter((f) => f.status === 'pending' && f.requesterId === currentUser.id);
  }, [friends, currentUser]);

  const incomingGameInvites = useMemo(() => {
    if (!currentUser) return [];
    return gameInvites.filter((i) => i.recipientId === currentUser.id && i.status === 'pending');
  }, [gameInvites, currentUser]);

  const unreadByPeer = useMemo(() => {
    const map = new Map<string, number>();
    if (!currentUser) return map;
    for (const m of directMessages) {
      if (m.recipientId === currentUser.id && !m.readByRecipient) {
        map.set(m.senderId, (map.get(m.senderId) ?? 0) + 1);
      }
    }
    return map;
  }, [directMessages, currentUser]);

  const totalUnreadDms = useMemo(() => {
    let sum = 0;
    unreadByPeer.forEach((v) => {
      sum += v;
    });
    return sum;
  }, [unreadByPeer]);

  const dmPeers = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; initials: string; color: string; lastTime: number }
    >();
    for (const f of acceptedFriends) {
      map.set(f.peerId, {
        id: f.peerId,
        name: f.peerName,
        initials: f.peerInitials,
        color: f.peerColor,
        lastTime: 0,
      });
    }
    if (currentUser) {
      for (const m of directMessages) {
        const isSender = m.senderId === currentUser.id;
        const peerId = isSender ? m.recipientId : m.senderId;
        if (peerId === currentUser.id) continue;
        const existing = map.get(peerId);
        const searchMatch = searchablePlayers.find((p) => p.id === peerId);
        const name = isSender
          ? existing?.name ?? searchMatch?.username ?? 'Jugador'
          : m.senderName;
        const initials = isSender
          ? existing?.initials ?? searchMatch?.avatarInitials ?? 'JP'
          : m.senderInitials;
        const color = isSender
          ? existing?.color ?? searchMatch?.avatarColor ?? '#E11D48'
          : m.senderColor;
        const msgMs = new Date(m.createdAt).getTime() || 0;
        map.set(peerId, {
          id: peerId,
          name,
          initials,
          color,
          lastTime: Math.max(existing?.lastTime ?? 0, msgMs),
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.lastTime - a.lastTime);
  }, [acceptedFriends, directMessages, currentUser, searchablePlayers]);

  const selectedPeerId = activeDmPeerId ?? dmPeers[0]?.id ?? null;
  const selectedPeer = dmPeers.find((p) => p.id === selectedPeerId) ?? null;

  const activeThread = useMemo(() => {
    if (!currentUser || !selectedPeerId) return [];
    return directMessages.filter(
      (m) =>
        (m.senderId === currentUser.id && m.recipientId === selectedPeerId) ||
        (m.senderId === selectedPeerId && m.recipientId === currentUser.id)
    );
  }, [directMessages, currentUser, selectedPeerId]);

  useEffect(() => {
    if (showFriendsModal && friendsModalTab === 'messages' && selectedPeerId) {
      markConversationRead(selectedPeerId);
    }
  }, [showFriendsModal, friendsModalTab, selectedPeerId, activeThread.length, markConversationRead]);

  useEffect(() => {
    if (showFriendsModal && friendsModalTab === 'messages') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [showFriendsModal, friendsModalTab, activeThread.length]);

  useEffect(() => {
    if (inviteType === 'table') {
      setInviteItemId(tables[0]?.id ?? '');
    } else if (inviteType === 'tournament') {
      setInviteItemId(tournaments[0]?.id ?? '');
    } else {
      setInviteItemId(privateClubs[0]?.id ?? '');
    }
  }, [inviteType, tables, tournaments, privateClubs]);

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return searchablePlayers.filter((p) => {
      if (!q) return true;
      return (
        p.username.toLowerCase().includes(q) ||
        (p.email && p.email.toLowerCase().includes(q)) ||
        p.tierName.toLowerCase().includes(q)
      );
    });
  }, [searchablePlayers, searchQuery]);

  if (!showFriendsModal || !currentUser) return null;

  const getConnectionWith = (userId: string): FriendConnection | undefined =>
    friends.find(
      (f) =>
        (f.requesterId === currentUser.id && f.recipientId === userId) ||
        (f.requesterId === userId && f.recipientId === currentUser.id)
    );

  const handleSendDm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeerId || !dmInput.trim()) return;
    sendDirectMessage(selectedPeerId, dmInput);
    setDmInput('');
  };

  const handleConfirmGameInvite = () => {
    if (!inviteTargetPeer || !inviteItemId) return;
    sendGameInvite(inviteTargetPeer.id, inviteType, inviteItemId, inviteNote);
    setInviteTargetPeer(null);
    setInviteNote('');
  };

  const renderFriendButton = (player: PlayerSearchItem) => {
    const conn = getConnectionWith(player.id);
    if (conn?.status === 'accepted') {
      return (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openFriendsModal('messages', player.id)}
            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold text-emerald-300 flex items-center gap-1 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Mensaje</span>
          </button>
          <button
            type="button"
            onClick={() => setInviteTargetPeer({ id: player.id, name: player.username })}
            className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Invitar</span>
          </button>
        </div>
      );
    }
    if (conn?.status === 'pending') {
      if (conn.recipientId === currentUser.id) {
        return (
          <button
            type="button"
            onClick={() => respondFriendRequest(conn.id, true)}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Aceptar</span>
          </button>
        );
      }
      return (
        <span className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-400">
          Solicitud enviada
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={() => sendFriendRequest(player)}
        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
      >
        <UserPlus className="w-3.5 h-3.5" />
        <span>Agregar Amigo</span>
      </button>
    );
  };

  const pendingReqCount = incomingFriendRequests.length + incomingGameInvites.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 sm:p-4">
      <div className="w-full max-w-4xl rounded-2xl luxury-card border border-[#E2BD6C]/35 p-4 sm:p-5 shadow-2xl max-h-[92%] flex flex-col gap-3 sm:gap-4 overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-600/20 border border-rose-500/40 flex items-center justify-center">
              <Users className="w-4 h-4 text-rose-400" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                Red Social · Amigos y Mensajes Privados
              </h2>
              <p className="text-[11px] text-slate-400">
                Conecta con otros jugadores, chatea en privado e invita a partidas amistosas o torneos.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeFriendsModal}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0A0C12] border border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => openFriendsModal('friends')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              friendsModalTab === 'friends'
                ? 'bg-rose-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Mis Amigos ({acceptedFriends.length})</span>
          </button>

          <button
            type="button"
            onClick={() => openFriendsModal('messages', selectedPeerId)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              friendsModalTab === 'messages'
                ? 'bg-rose-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Mensajes Privados</span>
            {totalUnreadDms > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-[#08090C] text-[10px] font-bold">
                {totalUnreadDms}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => openFriendsModal('requests')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              friendsModalTab === 'requests'
                ? 'bg-rose-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Solicitudes e Invitaciones</span>
            {pendingReqCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-400 text-[#08090C] text-[10px] font-bold">
                {pendingReqCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => openFriendsModal('search')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              friendsModalTab === 'search'
                ? 'bg-rose-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Buscar Jugadores ({searchablePlayers.length})</span>
          </button>
        </div>

        {/* Invite Target Inline Composer */}
        {inviteTargetPeer && (
          <div className="rounded-xl bg-[#0D111A] border border-[#E2BD6C]/45 p-3.5 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#F3D68A] flex items-center gap-1.5">
                <Gamepad2 className="w-4 h-4" />
                <span>Invitar a {inviteTargetPeer.name} a jugar</span>
              </p>
              <button
                type="button"
                onClick={() => setInviteTargetPeer(null)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={inviteType}
                onChange={(e) => setInviteType(e.target.value as GameInviteTargetType)}
                className="rounded-lg bg-[#08090C] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none"
              >
                <option value="table">Partida Amistosa / Mesa</option>
                <option value="tournament">Torneo</option>
                <option value="club">Club Privado</option>
              </select>

              <select
                value={inviteItemId}
                onChange={(e) => setInviteItemId(e.target.value)}
                className="rounded-lg bg-[#08090C] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none sm:col-span-2"
              >
                {inviteType === 'table' &&
                  tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {VARIANT_LABELS[t.variant]} ({t.smallBlind}/{t.bigBlind})
                    </option>
                  ))}
                {inviteType === 'tournament' &&
                  tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {t.format} ({t.entryPoints} pts)
                    </option>
                  ))}
                {inviteType === 'club' &&
                  privateClubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · Código {c.inviteCode}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={inviteNote}
                onChange={(e) => setInviteNote(e.target.value)}
                placeholder="Mensaje opcional (ej: Entra a la mesa 2, arrancamos en 2 mins)"
                className="flex-1 rounded-lg bg-[#08090C] border border-white/10 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={!inviteItemId}
                onClick={handleConfirmGameInvite}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Enviar Invitación</span>
              </button>
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto pr-1 min-h-[260px]">
          {/* TAB: FRIENDS */}
          {friendsModalTab === 'friends' && (
            <div className="space-y-4">
              {incomingGameInvites.length > 0 && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 p-3 space-y-2">
                  <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Invitaciones de Partida Activas ({incomingGameInvites.length})</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {incomingGameInvites.map((inv) => (
                      <div
                        key={inv.id}
                        className="rounded-xl bg-[#0A0D13] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">{inv.targetName}</p>
                          <p className="text-[11px] text-slate-400 truncate">
                            De {inv.senderName}
                            {inv.variant ? ` · ${VARIANT_LABELS[inv.variant]}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => respondGameInvite(inv.id, true)}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            Entrar
                          </button>
                          <button
                            type="button"
                            onClick={() => respondGameInvite(inv.id, false)}
                            className="p-1 rounded-lg bg-white/5 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {acceptedFriends.length === 0 ? (
                <div className="rounded-xl bg-[#0B0E14] border border-dashed border-white/15 p-8 text-center space-y-2">
                  <Users className="w-8 h-8 text-slate-500 mx-auto" />
                  <p className="text-sm font-semibold text-white">Aún no tienes amigos agregados</p>
                  <p className="text-xs text-slate-400">
                    Busca jugadores en la comunidad o desde Clasificación para enviar solicitudes.
                  </p>
                  <button
                    type="button"
                    onClick={() => openFriendsModal('search')}
                    className="mt-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    Buscar Jugadores
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {acceptedFriends.map(({ conn, peerId, peerName, peerInitials, peerColor, peerTier }) => {
                    const unread = unreadByPeer.get(peerId) ?? 0;
                    return (
                      <div
                        key={conn.id}
                        className="rounded-xl bg-[#0B0E14] border border-white/10 p-3 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 relative"
                            style={{ backgroundColor: peerColor }}
                          >
                            {peerInitials}
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#0B0E14] absolute -bottom-0.5 -right-0.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">{peerName}</p>
                            <p className="text-[11px] text-[#E2BD6C] flex items-center gap-1">
                              <Crown className="w-3 h-3" />
                              <span>{peerTier}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openFriendsModal('messages', peerId)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#141925] hover:bg-[#1D2536] border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1 cursor-pointer relative"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                            <span>DM</span>
                            {unread > 0 && (
                              <span className="px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold">
                                {unread}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setInviteTargetPeer({ id: peerId, name: peerName })}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
                          >
                            <Gamepad2 className="w-3.5 h-3.5" />
                            <span>Invitar</span>
                          </button>

                          <button
                            type="button"
                            title="Eliminar amigo"
                            onClick={() => removeFriend(conn.id)}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: PRIVATE MESSAGES */}
          {friendsModalTab === 'messages' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 h-full min-h-[280px]">
              {/* Conversations List */}
              <div className="md:col-span-4 rounded-xl bg-[#0A0C12] border border-white/10 p-2 space-y-1 max-h-[300px] overflow-y-auto">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1">
                  Conversaciones ({dmPeers.length})
                </p>
                {dmPeers.length === 0 ? (
                  <p className="text-xs text-slate-500 px-2 py-4">
                    Agrega un amigo primero para iniciar un chat privado.
                  </p>
                ) : (
                  dmPeers.map((peer) => {
                    const isActive = peer.id === selectedPeerId;
                    const unread = unreadByPeer.get(peer.id) ?? 0;
                    return (
                      <button
                        key={peer.id}
                        type="button"
                        onClick={() => {
                          openFriendsModal('messages', peer.id);
                          markConversationRead(peer.id);
                        }}
                        className={`w-full rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-rose-600/20 border border-rose-500/45 text-white'
                            : 'hover:bg-white/[0.04] text-slate-300 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                            style={{ backgroundColor: peer.color }}
                          >
                            {peer.initials}
                          </div>
                          <span className="text-xs font-semibold truncate">{peer.name}</span>
                        </div>
                        {unread > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold shrink-0">
                            {unread}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Active Thread */}
              <div className="md:col-span-8 rounded-xl bg-[#0A0C12] border border-white/10 flex flex-col min-h-[280px] max-h-[320px]">
                {selectedPeer ? (
                  <>
                    <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
                          style={{ backgroundColor: selectedPeer.color }}
                        >
                          {selectedPeer.initials}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white">{selectedPeer.name}</p>
                          <p className="text-[10px] text-emerald-400">Chat privado cifrado</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setInviteTargetPeer({ id: selectedPeer.id, name: selectedPeer.name })
                        }
                        className="px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-[11px] font-semibold text-rose-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Gamepad2 className="w-3.5 h-3.5" />
                        <span>Invitar a Partida</span>
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-3 space-y-2">
                      {activeThread.length === 0 ? (
                        <p className="text-xs text-slate-500 text-center py-8">
                          Envía un mensaje privado a {selectedPeer.name} para coordinar una partida.
                        </p>
                      ) : (
                        activeThread.map((m) => {
                          const isMine = m.senderId === currentUser.id;
                          const matchedInvite = m.inviteId
                            ? gameInvites.find((inv) => inv.id === m.inviteId)
                            : undefined;
                          return (
                            <div
                              key={m.id}
                              className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                            >
                              <div
                                className={`max-w-[82%] rounded-xl px-3 py-2 text-xs space-y-1.5 ${
                                  isMine
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-[#151A25] border border-white/10 text-slate-200'
                                }`}
                              >
                                <p>{m.text}</p>
                                {m.inviteTargetName && (
                                  <div className="rounded-lg bg-black/30 border border-white/15 p-2 space-y-1.5">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#F3D68A]">
                                      <Gamepad2 className="w-3.5 h-3.5" />
                                      <span>{m.inviteTargetName}</span>
                                    </div>
                                    {!isMine && matchedInvite && matchedInvite.status === 'pending' && (
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => respondGameInvite(matchedInvite.id, true)}
                                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white cursor-pointer"
                                        >
                                          Aceptar y Entrar
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => respondGameInvite(matchedInvite.id, false)}
                                          className="px-2 py-1 rounded bg-white/10 text-[10px] text-slate-300 cursor-pointer"
                                        >
                                          Rechazar
                                        </button>
                                      </div>
                                    )}
                                    {matchedInvite && matchedInvite.status !== 'pending' && (
                                      <span className="text-[10px] text-slate-300 block">
                                        Estado:{' '}
                                        {matchedInvite.status === 'accepted' ? 'Aceptada' : 'Rechazada'}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                              <span className="text-[10px] text-slate-500 mt-0.5 font-mono">
                                {new Date(m.createdAt).toLocaleTimeString('es-ES', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          );
                        })
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    <form
                      onSubmit={handleSendDm}
                      className="p-2.5 border-t border-white/10 flex items-center gap-2 shrink-0"
                    >
                      <input
                        type="text"
                        value={dmInput}
                        onChange={(e) => setDmInput(e.target.value)}
                        placeholder={`Escribe un mensaje privado a ${selectedPeer.name}...`}
                        className="flex-1 rounded-xl bg-[#111520] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!dmInput.trim()}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Enviar</span>
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-xs text-slate-500 p-6">
                    Selecciona una conversación para leer y enviar mensajes privados.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: REQUESTS & INVITES */}
          {friendsModalTab === 'requests' && (
            <div className="space-y-4">
              {/* Friend Requests Received */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#E2BD6C]">
                  Solicitudes de Amistad Recibidas ({incomingFriendRequests.length})
                </h3>
                {incomingFriendRequests.length === 0 ? (
                  <p className="text-xs text-slate-500">No tienes solicitudes de amistad pendientes.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {incomingFriendRequests.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-xl bg-[#0B0E14] border border-white/10 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                            style={{ backgroundColor: req.requesterColor }}
                          >
                            {req.requesterInitials}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{req.requesterName}</p>
                            <p className="text-[10px] text-slate-400">
                              División {searchablePlayers.find((p) => p.id === req.requesterId)?.tierName ?? 'Plata'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => respondFriendRequest(req.id, true)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                          >
                            Aceptar
                          </button>
                          <button
                            type="button"
                            onClick={() => respondFriendRequest(req.id, false)}
                            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 cursor-pointer"
                          >
                            Rechazar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Game / Tournament / Club Invites */}
              <div className="space-y-2 pt-3 border-t border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wider text-rose-400">
                  Invitaciones a Mesas, Torneos y Clubes ({incomingGameInvites.length})
                </h3>
                {incomingGameInvites.length === 0 ? (
                  <p className="text-xs text-slate-500">No tienes invitaciones pendientes a partidas.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {incomingGameInvites.map((inv) => (
                      <div
                        key={inv.id}
                        className="rounded-xl bg-[#0B0E14] border border-rose-500/30 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">{inv.targetName}</span>
                          <span className="px-2 py-0.5 rounded bg-[#E2BD6C]/15 text-[#F3D68A] text-[10px] font-semibold uppercase">
                            {inv.targetType === 'tournament'
                              ? 'Torneo'
                              : inv.targetType === 'club'
                                ? 'Club'
                                : 'Mesa'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          De <strong className="text-slate-200">{inv.senderName}</strong>
                          {inv.variant ? ` · ${VARIANT_LABELS[inv.variant]}` : ''}
                        </p>
                        {inv.message && (
                          <p className="text-[11px] italic text-slate-300">“{inv.message}”</p>
                        )}
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => respondGameInvite(inv.id, true)}
                            className="flex-1 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                          >
                            Aceptar y Entrar
                          </button>
                          <button
                            type="button"
                            onClick={() => respondGameInvite(inv.id, false)}
                            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 cursor-pointer"
                          >
                            Rechazar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {outgoingFriendRequests.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-white/10">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Solicitudes Enviadas ({outgoingFriendRequests.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {outgoingFriendRequests.map((req) => (
                      <div
                        key={req.id}
                        className="px-3 py-1.5 rounded-xl bg-[#0B0E14] border border-white/10 text-xs text-slate-300 flex items-center gap-2"
                      >
                        <span>{req.recipientName}</span>
                        <button
                          type="button"
                          onClick={() => removeFriend(req.id)}
                          className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: SEARCH PLAYERS */}
          {friendsModalTab === 'search' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por nombre de usuario, correo o división..."
                  className="w-full rounded-xl bg-[#0A0C12] border border-white/10 pl-9 pr-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredDirectory.map((player) => (
                  <div
                    key={player.id}
                    className="rounded-xl bg-[#0B0E14] border border-white/10 p-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                        style={{ backgroundColor: player.avatarColor }}
                      >
                        {player.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{player.username}</p>
                        <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                          <Shield className="w-3 h-3 text-[#E2BD6C]" />
                          <span>{player.tierName}</span>
                          <span className="font-mono text-slate-500">
                            · {player.leaguePoints.toLocaleString('es-ES')} pts
                          </span>
                        </p>
                      </div>
                    </div>
                    {renderFriendButton(player)}
                  </div>
                ))}
                {filteredDirectory.length === 0 && (
                  <p className="text-xs text-slate-500 col-span-full text-center py-6">
                    No se encontraron usuarios reales con esa búsqueda.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
