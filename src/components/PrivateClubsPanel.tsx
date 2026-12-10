import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Edit3,
  KeyRound,
  Lock,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Share2,
  Shield,
  Trash2,
  Unlock,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { PokerGameVariant, PotLimitStructure, PrivateClub } from '../types/poker';
import { VARIANT_LABELS } from '../utils/pokerEngine';

const CLUB_ACCENT_OPTIONS = [
  { label: 'Carmesí Bunker', value: '#E11D48' },
  { label: 'Oro Imperial', value: '#E2BD6C' },
  { label: 'Esmeralda VIP', value: '#10B981' },
  { label: 'Cian Neón', value: '#06B6D4' },
  { label: 'Violeta High-Roller', value: '#8B5CF6' },
];

export const PrivateClubsPanel: React.FC = () => {
  const {
    currentUser,
    privateClubs,
    tables,
    activeTable,
    createPrivateClub,
    updatePrivateClub,
    regenerateClubCode,
    deletePrivateClub,
    leavePrivateClub,
    removeClubMember,
    createClubTable,
    joinTable,
    joinPrivateClubByCode,
    copyRoomInvite,
  } = usePokerApp();

  const [selectedClubId, setSelectedClubId] = useState<string>(() => privateClubs[0]?.id ?? '');
  const [joinCode, setJoinCode] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create Club Modal
  const [showCreateClubModal, setShowCreateClubModal] = useState(false);
  const [clubName, setClubName] = useState('');
  const [clubDesc, setClubDesc] = useState('');
  const [clubCustomCode, setClubCustomCode] = useState('');
  const [clubDefaultVariant, setClubDefaultVariant] = useState<PokerGameVariant>('texas_holdem');
  const [clubAccent, setClubAccent] = useState('#E11D48');
  const [clubIsPrivate, setClubIsPrivate] = useState(true);

  // Edit Club Modal
  const [editingClub, setEditingClub] = useState<PrivateClub | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editVariant, setEditVariant] = useState<PokerGameVariant>('texas_holdem');
  const [editAccent, setEditAccent] = useState('#E11D48');
  const [editIsPrivate, setEditIsPrivate] = useState(true);

  // Create Club Table Modal
  const [showCreateTableModal, setShowCreateTableModal] = useState(false);
  const [newTableName, setNewTableName] = useState('');
  const [newTableVariant, setNewTableVariant] = useState<PokerGameVariant>('texas_holdem');
  const [newTablePotStructure, setNewTablePotStructure] = useState<PotLimitStructure>('Sin Límite');
  const [newTableBlinds, setNewTableBlinds] = useState<'25-50' | '50-100' | '100-200' | '250-500'>('50-100');
  const [newTableMaxSeats, setNewTableMaxSeats] = useState<2 | 3 | 6 | 8 | 9>(6);
  const [newTableStack, setNewTableStack] = useState(10000);
  const [newTableInviteCode, setNewTableInviteCode] = useState('');
  const [newTableAllowBots, setNewTableAllowBots] = useState(false);

  const selectedClub = useMemo(
    () => privateClubs.find((c) => c.id === selectedClubId) ?? privateClubs[0] ?? null,
    [privateClubs, selectedClubId]
  );

  const clubTables = useMemo(() => {
    if (!selectedClub) return [];
    return tables.filter(
      (t) => t.clubId === selectedClub.id || t.leagueName === selectedClub.name
    );
  }, [tables, selectedClub]);

  const handleCopyCode = (code: string, label: string, key: string) => {
    copyRoomInvite(code, label);
    setCopiedId(key);
    window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1800);
  };

  const handleQuickJoinClub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    const clean = joinCode.trim().toUpperCase();
    const matchClub = privateClubs.find(
      (c) => c.inviteCode.toUpperCase() === clean || c.id.toUpperCase() === clean
    );
    const ok = joinPrivateClubByCode(clean);
    if (ok) {
      if (matchClub) setSelectedClubId(matchClub.id);
      setJoinCode('');
    }
  };

  const handleCreateClub = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createPrivateClub({
      name: clubName,
      description: clubDesc,
      inviteCode: clubCustomCode,
      defaultVariant: clubDefaultVariant,
      accentColor: clubAccent,
      isPrivate: clubIsPrivate,
    });
    if (created) {
      setSelectedClubId(created.id);
    }
    setClubName('');
    setClubDesc('');
    setClubCustomCode('');
    setShowCreateClubModal(false);
  };

  const openEditClub = (club: PrivateClub) => {
    setEditingClub(club);
    setEditName(club.name);
    setEditDesc(club.description);
    setEditVariant(club.defaultVariant);
    setEditAccent(club.accentColor);
    setEditIsPrivate(club.isPrivate);
  };

  const handleSaveClubEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClub) return;
    updatePrivateClub(editingClub.id, {
      name: editName.trim() || editingClub.name,
      description: editDesc.trim() || editingClub.description,
      defaultVariant: editVariant,
      accentColor: editAccent,
      isPrivate: editIsPrivate,
    });
    setEditingClub(null);
  };

  const openCreateTableForClub = () => {
    if (!selectedClub) return;
    setNewTableVariant(selectedClub.defaultVariant);
    setNewTableName(`${selectedClub.name} · Mesa ${clubTables.length + 1}`);
    setNewTableInviteCode(`${selectedClub.inviteCode.split('-')[0]}-${Math.floor(100 + Math.random() * 899)}`);
    setShowCreateTableModal(true);
  };

  const handleCreateClubTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClub) return;
    const [sb, bb] = newTableBlinds.split('-').map(Number);
    createClubTable(selectedClub.id, {
      name: newTableName.trim() || `${selectedClub.name} · Mesa Privada`,
      mode: 'club_privado',
      variant: newTableVariant,
      potStructure: newTablePotStructure,
      smallBlind: sb,
      bigBlind: bb,
      startingStack: newTableStack,
      entryPoints: Math.round(newTableStack * 0.5),
      maxPlayers: newTableMaxSeats,
      leagueName: selectedClub.name,
      allowBotFill: newTableAllowBots,
      isRealPlayersRoom: true,
      inviteCode: newTableInviteCode.trim().toUpperCase() || undefined,
    });
    setShowCreateTableModal(false);
  };

  const isSelectedOwner = Boolean(
    selectedClub && currentUser && selectedClub.ownerId === currentUser.id
  );
  const isSelectedMember = Boolean(
    selectedClub &&
      currentUser &&
      selectedClub.members.some((m) => m.userId === currentUser.id)
  );

  return (
    <div className="space-y-5">
      {/* Top Club Action Bar */}
      <div className="rounded-2xl luxury-card border border-white/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E2BD6C] flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            <span>Clubes Privados &amp; Mesas por Invitación</span>
          </p>
          <p className="text-xs text-slate-400">
            Crea tu propio club con código privado, gestiona miembros y abre mesas personalizadas para jugar entre amigos reales.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <form onSubmit={handleQuickJoinClub} className="flex items-center gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Código de club..."
              className="w-40 rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white font-mono uppercase focus:border-[#E2BD6C] focus:outline-none"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-[#181C26] hover:bg-[#222836] border border-white/15 text-xs font-semibold text-white cursor-pointer"
            >
              Unirse al Club
            </button>
          </form>

          <button
            type="button"
            onClick={() => setShowCreateClubModal(true)}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-rose-950/40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Crear Club Privado</span>
          </button>
        </div>
      </div>

      {/* Main Split: Club Directory + Active Club Management */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Club List */}
        <div className="lg:col-span-4 space-y-3">
          {privateClubs.length === 0 ? (
            <div className="rounded-2xl luxury-card border border-white/10 p-6 text-center space-y-3">
              <p className="text-sm text-slate-300">Aún no hay clubes privados registrados.</p>
              <button
                type="button"
                onClick={() => setShowCreateClubModal(true)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                Crear Primer Club
              </button>
            </div>
          ) : (
            privateClubs.map((club) => {
              const active = selectedClub?.id === club.id;
              const clubTblCount = tables.filter(
                (t) => t.clubId === club.id || t.leagueName === club.name
              ).length;
              const amOwner = Boolean(currentUser && club.ownerId === currentUser.id);
              const amMember = Boolean(
                currentUser && club.members.some((m) => m.userId === currentUser.id)
              );
              return (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => setSelectedClubId(club.id)}
                  className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#141822] border-[#E2BD6C]/55 shadow-lg shadow-black/40'
                      : 'luxury-card border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-display font-bold text-sm shrink-0 ring-1 ring-white/20"
                        style={{ backgroundColor: club.accentColor }}
                      >
                        {club.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-display text-sm font-bold text-white truncate">
                            {club.name}
                          </h3>
                          {club.isPrivate ? (
                            <Lock className="w-3 h-3 text-[#E2BD6C] shrink-0" />
                          ) : (
                            <Unlock className="w-3 h-3 text-emerald-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate">
                          Anfitrión: {club.ownerName}
                        </p>
                      </div>
                    </div>

                    {amOwner ? (
                      <span className="px-2 py-0.5 rounded-md bg-[#E2BD6C]/15 border border-[#E2BD6C]/35 text-[10px] font-semibold text-[#F3D68A] shrink-0">
                        Propietario
                      </span>
                    ) : amMember ? (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300 shrink-0">
                        Miembro
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-mono text-slate-200">{club.inviteCode}</span>
                    <span className="font-mono tabular-nums">
                      {club.members.length} miembros · {clubTblCount} mesas
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Selected Club Management Workspace */}
        {selectedClub && (
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl luxury-card border border-white/10 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-white/10">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-display font-bold text-lg shrink-0 ring-1 ring-white/25"
                    style={{ backgroundColor: selectedClub.accentColor }}
                  >
                    {selectedClub.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-xl font-bold text-white">
                        {selectedClub.name}
                      </h2>
                      <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-semibold text-[#E2BD6C] uppercase tracking-wider">
                        {VARIANT_LABELS[selectedClub.defaultVariant]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {selectedClub.description}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isSelectedOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditClub(selectedClub)}
                        className="px-3 py-1.5 rounded-xl bg-[#161A24] hover:bg-[#202636] border border-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#E2BD6C]" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePrivateClub(selectedClub.id)}
                        className="px-3 py-1.5 rounded-xl bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/35 text-xs font-semibold text-rose-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar</span>
                      </button>
                    </>
                  )}
                  {!isSelectedOwner && isSelectedMember && (
                    <button
                      type="button"
                      onClick={() => leavePrivateClub(selectedClub.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#161A24] hover:bg-rose-950/60 border border-white/15 text-xs font-semibold text-slate-300 hover:text-rose-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Salir</span>
                    </button>
                  )}
                  {!isSelectedMember && (
                    <button
                      type="button"
                      onClick={() => joinPrivateClubByCode(selectedClub.inviteCode)}
                      className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Unirse al Club
                    </button>
                  )}
                </div>
              </div>

              {/* Invite Code Management Strip */}
              <div className="rounded-xl bg-[#090B10] border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-4 h-4 text-[#E2BD6C] shrink-0" />
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                      Código de Invitación del Club
                    </span>
                    <span className="font-mono text-sm font-bold text-white tracking-wider">
                      {selectedClub.inviteCode}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyCode(selectedClub.inviteCode, selectedClub.name, `club-${selectedClub.id}`)
                    }
                    className="px-3 py-1.5 rounded-xl bg-[#161B26] hover:bg-[#1E2534] border border-white/15 text-xs font-semibold text-[#E2BD6C] flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === `club-${selectedClub.id}` ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar Invitación</span>
                      </>
                    )}
                  </button>

                  {isSelectedOwner && (
                    <button
                      type="button"
                      onClick={() => regenerateClubCode(selectedClub.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#161B26] hover:bg-[#1E2534] border border-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Nuevo Código</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Club Custom Tables */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-sm font-bold text-white">
                    Mesas Personalizadas del Club ({clubTables.length})
                  </h3>
                  <button
                    type="button"
                    onClick={openCreateTableForClub}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nueva Mesa del Club</span>
                  </button>
                </div>

                {clubTables.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/15 bg-[#090B10]/70 p-6 text-center space-y-2.5">
                    <p className="text-xs text-slate-400">
                      Este club aún no tiene mesas activas. Crea la primera mesa personalizada con tus reglas.
                    </p>
                    <button
                      type="button"
                      onClick={openCreateTableForClub}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Abrir Mesa Personalizada
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {clubTables.map((t) => {
                      const isCurrent = t.id === activeTable.id;
                      const code = t.inviteCode ?? t.id;
                      return (
                        <div
                          key={t.id}
                          className={`rounded-xl border p-3.5 bg-[#0A0C12] flex flex-col justify-between gap-3 ${
                            isCurrent ? 'border-[#E2BD6C]/50' : 'border-white/10'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                                {t.allowBotFill === false ? 'Solo Miembros Reales' : 'Miembros + Práctica'}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {code}
                              </span>
                            </div>
                            <h4 className="font-display text-sm font-bold text-white mt-1">
                              {t.name}
                            </h4>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {VARIANT_LABELS[t.variant]} · {t.potStructure}
                            </p>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-[11px] pt-2 border-t border-white/10 font-mono tabular-nums">
                            <div>
                              <span className="text-slate-500 block font-sans">Ciegas</span>
                              <span className="text-white font-semibold">
                                {t.smallBlind}/{t.bigBlind}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block font-sans">Stack</span>
                              <span className="text-[#E2BD6C] font-semibold">
                                {t.startingStack.toLocaleString('es-ES')}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block font-sans">Asientos</span>
                              <span className="text-emerald-400 font-semibold">
                                {(t.joinedUsers?.length ?? 1)}/{t.maxPlayers}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyCode(code, t.name, `tbl-${t.id}`)}
                              title="Copiar código de mesa"
                              className="p-2 rounded-xl bg-[#151923] hover:bg-[#1E2433] border border-white/10 text-[#E2BD6C] cursor-pointer"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => joinTable(t.id)}
                              className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                                isCurrent
                                  ? 'bg-[#1D222E] text-[#E2BD6C] border border-[#E2BD6C]/30'
                                  : 'bg-rose-600 hover:bg-rose-500 text-white'
                              }`}
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>{isCurrent ? 'En Mesa' : 'Sentarse en Mesa 3D'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Members Roster */}
              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-white flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#E2BD6C]" />
                    <span>Miembros del Club ({selectedClub.members.length})</span>
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Creado el {selectedClub.createdAt}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedClub.members.map((m) => (
                    <div
                      key={m.userId}
                      className="rounded-xl bg-[#0A0C12] border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-7 h-7 rounded-full text-[11px] font-bold text-white flex items-center justify-center shrink-0 ring-1 ring-white/20"
                          style={{ backgroundColor: m.avatarColor }}
                        >
                          {m.initials}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-white truncate">
                              {m.username}
                            </span>
                            {m.role === 'owner' && (
                              <Crown className="w-3 h-3 text-[#E2BD6C] shrink-0" />
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500">
                            {m.role === 'owner' ? 'Fundador' : 'Miembro'} · Desde {m.joinedAt}
                          </span>
                        </div>
                      </div>

                      {isSelectedOwner && m.role !== 'owner' && (
                        <button
                          type="button"
                          onClick={() => removeClubMember(selectedClub.id, m.userId)}
                          title="Expulsar del club"
                          className="p-1.5 rounded-lg bg-[#161A24] hover:bg-rose-950/60 border border-white/10 text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create Private Club Modal */}
      {showCreateClubModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl luxury-card border border-white/15 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h2 className="font-display text-lg font-bold text-white">Nuevo Club Privado</h2>
              <button
                type="button"
                onClick={() => setShowCreateClubModal(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateClub} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Nombre del Club
                </label>
                <input
                  type="text"
                  required
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  placeholder="Ej. Club Privado Nocturno"
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Descripción y Reglas
                </label>
                <textarea
                  rows={2}
                  value={clubDesc}
                  onChange={(e) => setClubDesc(e.target.value)}
                  placeholder="Ej. Mesas 6-Max entre amigos todos los viernes."
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Código Personalizado
                  </label>
                  <input
                    type="text"
                    value={clubCustomCode}
                    onChange={(e) => setClubCustomCode(e.target.value)}
                    placeholder="Auto (CLUB-XXXX)"
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono uppercase focus:border-[#E2BD6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Variante Base
                  </label>
                  <select
                    value={clubDefaultVariant}
                    onChange={(e) => setClubDefaultVariant(e.target.value as PokerGameVariant)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    <option value="texas_holdem">Texas Hold’em</option>
                    <option value="omaha">Omaha (4 Cartas)</option>
                    <option value="short_deck">Short Deck 6+</option>
                    <option value="pineapple">Pineapple</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Emblema del Club
                </label>
                <div className="flex flex-wrap gap-2">
                  {CLUB_ACCENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setClubAccent(opt.value)}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 cursor-pointer ${
                        clubAccent === opt.value
                          ? 'border-[#E2BD6C] bg-white/[0.08] text-white'
                          : 'border-white/10 bg-[#08090C] text-slate-400'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: opt.value }}
                      />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0E14] border border-white/10 px-3.5 py-2.5 cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-white">Club Privado por Código</span>
                  <span className="block text-[11px] text-slate-400">
                    Requiere código de invitación para acceder a sus mesas.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={clubIsPrivate}
                  onChange={(e) => setClubIsPrivate(e.target.checked)}
                  className="w-4 h-4 accent-rose-600 cursor-pointer shrink-0"
                />
              </label>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateClubModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#1A1D26] text-slate-300 text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Crear Club
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Club Modal */}
      {editingClub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl luxury-card border border-white/15 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h2 className="font-display text-lg font-bold text-white">Editar Club Privado</h2>
              <button
                type="button"
                onClick={() => setEditingClub(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveClubEdit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Nombre</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Descripción</label>
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Variante Base</label>
                  <select
                    value={editVariant}
                    onChange={(e) => setEditVariant(e.target.value as PokerGameVariant)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    <option value="texas_holdem">Texas Hold’em</option>
                    <option value="omaha">Omaha (4 Cartas)</option>
                    <option value="short_deck">Short Deck 6+</option>
                    <option value="pineapple">Pineapple</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Privacidad</label>
                  <select
                    value={editIsPrivate ? 'private' : 'open'}
                    onChange={(e) => setEditIsPrivate(e.target.value === 'private')}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    <option value="private">Privado (Código)</option>
                    <option value="open">Abierto</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingClub(null)}
                  className="px-4 py-2 rounded-xl bg-[#1A1D26] text-slate-300 text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Custom Table Inside Club Modal */}
      {showCreateTableModal && selectedClub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl luxury-card border border-white/15 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#E2BD6C] font-semibold">
                  {selectedClub.name}
                </p>
                <h2 className="font-display text-lg font-bold text-white">
                  Nueva Mesa Personalizada
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateTableModal(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateClubTable} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Nombre de la Mesa
                </label>
                <input
                  type="text"
                  required
                  value={newTableName}
                  onChange={(e) => setNewTableName(e.target.value)}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Variante</label>
                  <select
                    value={newTableVariant}
                    onChange={(e) => setNewTableVariant(e.target.value as PokerGameVariant)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    <option value="texas_holdem">Texas Hold’em</option>
                    <option value="omaha">Omaha (4 Cartas)</option>
                    <option value="short_deck">Short Deck 6+</option>
                    <option value="pineapple">Pineapple (3 Cartas)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Estructura</label>
                  <select
                    value={newTablePotStructure}
                    onChange={(e) => setNewTablePotStructure(e.target.value as PotLimitStructure)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    <option value="Sin Límite">Sin Límite</option>
                    <option value="Pot-Limit">Pot-Limit</option>
                    <option value="Ciegas Progresivas">Ciegas Progresivas</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Ciegas (pts)</label>
                  <select
                    value={newTableBlinds}
                    onChange={(e) =>
                      setNewTableBlinds(e.target.value as '25-50' | '50-100' | '100-200' | '250-500')
                    }
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    <option value="25-50">25 / 50 pts</option>
                    <option value="50-100">50 / 100 pts</option>
                    <option value="100-200">100 / 200 pts</option>
                    <option value="250-500">250 / 500 pts</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Asientos</label>
                  <select
                    value={newTableMaxSeats}
                    onChange={(e) => setNewTableMaxSeats(Number(e.target.value) as 2 | 3 | 6 | 8 | 9)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    <option value={9}>Full Ring (9)</option>
                    <option value={8}>8 Asientos</option>
                    <option value={6}>6-Max (6)</option>
                    <option value={3}>3-Max</option>
                    <option value={2}>Heads-Up (2)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Stack Inicial (pts)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    max={100000}
                    step={500}
                    value={newTableStack}
                    onChange={(e) => setNewTableStack(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono focus:border-[#E2BD6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Código de Mesa
                  </label>
                  <input
                    type="text"
                    value={newTableInviteCode}
                    onChange={(e) => setNewTableInviteCode(e.target.value)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono uppercase focus:border-[#E2BD6C] focus:outline-none"
                  />
                </div>
              </div>
              <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0E14] border border-white/10 px-3.5 py-2.5 cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-white">
                    Completar asientos con bots de práctica
                  </span>
                  <span className="block text-[11px] text-slate-400">
                    Desactívalo para partidas privadas exclusivas entre miembros reales.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={newTableAllowBots}
                  onChange={(e) => setNewTableAllowBots(e.target.checked)}
                  className="w-4 h-4 accent-rose-600 cursor-pointer shrink-0"
                />
              </label>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateTableModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#1A1D26] text-slate-300 text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Abrir Mesa en Club
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
