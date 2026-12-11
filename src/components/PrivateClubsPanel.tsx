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
  Sliders,
  Trash2,
  TrendingUp,
  Unlock,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { AnteMode, PokerGameVariant, PotLimitStructure, PrivateClub } from '../types/poker';
import {
  CLUB_PRIVADO_MONTHLY_FEE_POINTS,
  CLUB_PRIVADO_MONTHLY_FEE_USD,
  canCreatePrivateClub,
  hasActiveClubPrivilege,
  isClubFeeExemptUser,
} from '../utils/authCrypto';
import { VARIANT_LABELS } from '../utils/pokerEngine';

const CLUB_BLIND_PRESETS: { label: string; sb: number; bb: number }[] = [
  { label: '25/50', sb: 25, bb: 50 },
  { label: '50/100', sb: 50, bb: 100 },
  { label: '100/200', sb: 100, bb: 200 },
  { label: '250/500', sb: 250, bb: 500 },
  { label: '500/1K', sb: 500, bb: 1000 },
];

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
    adjustClubTableBlinds,
    joinTable,
    joinPrivateClubByCode,
    payClubMonthlyFee,
    copyRoomInvite,
  } = usePokerApp();

  const canCreateClub = canCreatePrivateClub(currentUser);
  const isClubUser = currentUser?.role === 'club_privado';
  const isExemptClubUser = isClubFeeExemptUser(currentUser);
  const hasActiveClubSub = hasActiveClubPrivilege(currentUser);

  const [selectedClubId, setSelectedClubId] = useState<string>(() => privateClubs[0]?.id ?? '');
  const [joinCode, setJoinCode] = useState('');
  const [passwordModalClub, setPasswordModalClub] = useState<PrivateClub | null>(null);
  const [clubJoinPassword, setClubJoinPassword] = useState('');
  const [usdPaymentRef, setUsdPaymentRef] = useState('');
  const [isPayingFee, setIsPayingFee] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingBlindTableId, setEditingBlindTableId] = useState<string | null>(null);
  const [customTableSb, setCustomTableSb] = useState<number>(50);
  const [customTableBb, setCustomTableBb] = useState<number>(100);

  // Create Club Modal
  const [showCreateClubModal, setShowCreateClubModal] = useState(false);
  const [clubName, setClubName] = useState('');
  const [clubDesc, setClubDesc] = useState('');
  const [clubCustomCode, setClubCustomCode] = useState('');
  const [clubDefaultVariant, setClubDefaultVariant] = useState<PokerGameVariant>('texas_holdem');
  const [clubAccent, setClubAccent] = useState('#E11D48');
  const [clubIsPrivate, setClubIsPrivate] = useState(true);
  const [clubRequiresPassword, setClubRequiresPassword] = useState(false);
  const [clubPassword, setClubPassword] = useState('');
  const [clubDefaultSb, setClubDefaultSb] = useState(50);
  const [clubDefaultBb, setClubDefaultBb] = useState(100);
  const [clubDefaultStack, setClubDefaultStack] = useState(10000);
  const [clubDefaultAnteMode, setClubDefaultAnteMode] = useState<AnteMode>('per_player');
  const [clubAllowMemberBlinds, setClubAllowMemberBlinds] = useState(true);

  // Edit Club Modal
  const [editingClub, setEditingClub] = useState<PrivateClub | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editVariant, setEditVariant] = useState<PokerGameVariant>('texas_holdem');
  const [editAccent, setEditAccent] = useState('#E11D48');
  const [editIsPrivate, setEditIsPrivate] = useState(true);
  const [editDefaultSb, setEditDefaultSb] = useState(50);
  const [editDefaultBb, setEditDefaultBb] = useState(100);
  const [editDefaultStack, setEditDefaultStack] = useState(10000);
  const [editDefaultAnteMode, setEditDefaultAnteMode] = useState<AnteMode>('per_player');
  const [editAllowMemberBlinds, setEditAllowMemberBlinds] = useState(true);

  // Create Club Table Modal
  const [showCreateTableModal, setShowCreateTableModal] = useState(false);
  const [newTableName, setNewTableName] = useState('');
  const [newTableVariant, setNewTableVariant] = useState<PokerGameVariant>('texas_holdem');
  const [newTablePotStructure, setNewTablePotStructure] = useState<PotLimitStructure>('Sin Límite');
  const [newTableBlinds, setNewTableBlinds] = useState<'25-50' | '50-100' | '100-200' | '250-500' | '500-1000'>('50-100');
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

  const handleQuickJoinClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    const clean = joinCode.trim().toUpperCase();
    const matchClub = privateClubs.find(
      (c) => c.inviteCode.toUpperCase() === clean || c.id.toUpperCase() === clean
    );
    if (matchClub?.requiresPassword) {
      setClubJoinPassword('');
      setPasswordModalClub(matchClub);
      return;
    }
    const ok = await joinPrivateClubByCode(clean);
    if (ok) {
      if (matchClub) setSelectedClubId(matchClub.id);
      setJoinCode('');
    }
  };

  const handleJoinClubWithPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalClub) return;
    const ok = await joinPrivateClubByCode(passwordModalClub.inviteCode, clubJoinPassword);
    if (ok) {
      setSelectedClubId(passwordModalClub.id);
      setPasswordModalClub(null);
      setClubJoinPassword('');
      setJoinCode('');
    }
  };

  const handleJoinSelectedClub = async (club: PrivateClub) => {
    if (club.requiresPassword) {
      setClubJoinPassword('');
      setPasswordModalClub(club);
      return;
    }
    await joinPrivateClubByCode(club.inviteCode);
  };

  const handleCreateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await createPrivateClub({
      name: clubName,
      description: clubDesc,
      inviteCode: clubCustomCode,
      defaultVariant: clubDefaultVariant,
      accentColor: clubAccent,
      isPrivate: clubIsPrivate,
      requiresPassword: clubRequiresPassword,
      clubPassword: clubRequiresPassword ? clubPassword : '',
      defaultSmallBlind: clubDefaultSb,
      defaultBigBlind: Math.max(clubDefaultSb * 2, clubDefaultBb),
      defaultStartingStack: clubDefaultStack,
      defaultAnteMode: clubDefaultAnteMode,
      allowMemberBlindControl: clubAllowMemberBlinds,
    });
    if (created) {
      setSelectedClubId(created.id);
    }
    setClubName('');
    setClubDesc('');
    setClubCustomCode('');
    setClubRequiresPassword(false);
    setClubPassword('');
    setShowCreateClubModal(false);
  };

  const openEditClub = (club: PrivateClub) => {
    setEditingClub(club);
    setEditName(club.name);
    setEditDesc(club.description);
    setEditVariant(club.defaultVariant);
    setEditAccent(club.accentColor);
    setEditIsPrivate(club.isPrivate);
    setEditDefaultSb(club.defaultSmallBlind ?? 50);
    setEditDefaultBb(club.defaultBigBlind ?? 100);
    setEditDefaultStack(club.defaultStartingStack ?? 10000);
    setEditDefaultAnteMode(club.defaultAnteMode ?? 'per_player');
    setEditAllowMemberBlinds(club.allowMemberBlindControl !== false);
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
      defaultSmallBlind: Math.max(5, editDefaultSb),
      defaultBigBlind: Math.max(editDefaultSb * 2, editDefaultBb),
      defaultStartingStack: Math.max(1000, editDefaultStack),
      defaultAnteMode: editDefaultAnteMode,
      allowMemberBlindControl: editAllowMemberBlinds,
    });
    setEditingClub(null);
  };

  const openCreateTableForClub = () => {
    if (!selectedClub) return;
    setNewTableVariant(selectedClub.defaultVariant);
    const sb = selectedClub.defaultSmallBlind ?? 50;
    const bb = selectedClub.defaultBigBlind ?? 100;
    const matchedPreset = `${sb}-${bb}`;
    if (
      matchedPreset === '25-50' ||
      matchedPreset === '50-100' ||
      matchedPreset === '100-200' ||
      matchedPreset === '250-500' ||
      matchedPreset === '500-1000'
    ) {
      setNewTableBlinds(matchedPreset);
    }
    setNewTableStack(selectedClub.defaultStartingStack ?? 10000);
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
    selectedClub &&
      currentUser &&
      (selectedClub.ownerId === currentUser.id || currentUser.role === 'admin')
  );
  const isSelectedMember = Boolean(
    selectedClub &&
      currentUser &&
      selectedClub.members.some((m) => m.userId === currentUser.id)
  );
  const canAdjustClubBlinds = Boolean(
    selectedClub &&
      (isSelectedOwner || (isSelectedMember && selectedClub.allowMemberBlindControl !== false))
  );

  return (
    <div className="space-y-5">
      {/* Club Privado Monthly Membership / Fee Banner */}
      {isClubUser && (
        <div
          className={`rounded-2xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
            isExemptClubUser
              ? 'bg-gradient-to-r from-[#1A1408] via-[#12151E] to-[#111520] border-[#E2BD6C]/50'
              : hasActiveClubSub
                ? 'bg-emerald-950/25 border-emerald-500/40'
                : 'bg-rose-950/30 border-rose-500/45'
          }`}
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Crown className="w-4 h-4 text-[#E2BD6C]" />
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                {isExemptClubUser
                  ? 'Bunker Club · Cuenta Oficial Exenta'
                  : hasActiveClubSub
                    ? 'Membresía Club Privado Activa'
                    : 'Cuota Mensual de Club Privado Pendiente'}
              </span>
              {isExemptClubUser && (
                <span className="px-2 py-0.5 rounded bg-[#E2BD6C]/20 border border-[#E2BD6C]/45 text-[10px] font-bold text-[#F3D68A]">
                  Exento de Pago
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300">
              {isExemptClubUser
                ? 'Esta cuenta fundadora está exenta permanentemente de la cuota mensual de Club Privado.'
                : hasActiveClubSub
                  ? `Privilegios de club, torneos, ligas y streaming activos hasta ${currentUser?.clubSubscriptionPaidUntil?.slice(0, 10) ?? 'fin de ciclo'}.`
                  : `Activa tu rol Club Privado para crear clubes, torneos, ligas y transmitir en vivo pagando ${CLUB_PRIVADO_MONTHLY_FEE_POINTS.toLocaleString('es-ES')} pts reales/mes o $${CLUB_PRIVADO_MONTHLY_FEE_USD} USD/mes.`}
            </p>
          </div>

          {!isExemptClubUser && !hasActiveClubSub && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isPayingFee}
                onClick={async () => {
                  setIsPayingFee(true);
                  await payClubMonthlyFee('points');
                  setIsPayingFee(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#E2BD6C] hover:bg-[#F3D68A] text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                Pagar {CLUB_PRIVADO_MONTHLY_FEE_POINTS.toLocaleString('es-ES')} pts/mes
              </button>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={usdPaymentRef}
                  onChange={(e) => setUsdPaymentRef(e.target.value)}
                  placeholder="Ref. pago USD..."
                  className="w-28 rounded-xl bg-[#08090C] border border-white/15 px-2.5 py-2 text-xs text-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isPayingFee}
                  onClick={async () => {
                    setIsPayingFee(true);
                    await payClubMonthlyFee('real_money', usdPaymentRef);
                    setIsPayingFee(false);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Pagar ${CLUB_PRIVADO_MONTHLY_FEE_USD}/mes
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top Club Action Bar */}
      <div className="rounded-2xl luxury-card border border-white/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E2BD6C] flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            <span>Clubes Privados &amp; Mesas por Invitación</span>
          </p>
          <p className="text-xs text-slate-400">
            Únete a clubes como Bunker Club usando código y contraseña, o crea tu propio club si cuentas con membresía Club Privado activa o Admin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <form onSubmit={handleQuickJoinClub} className="flex items-center gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Código (ej. BUNKER-CLUB)..."
              className="w-44 rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white font-mono uppercase focus:border-[#E2BD6C] focus:outline-none"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-[#181C26] hover:bg-[#222836] border border-white/15 text-xs font-semibold text-white cursor-pointer"
            >
              Unirse al Club
            </button>
          </form>

          {canCreateClub ? (
            <button
              type="button"
              onClick={() => setShowCreateClubModal(true)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-rose-950/40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Crear Club Privado</span>
            </button>
          ) : (
            <span className="px-3 py-2 rounded-xl bg-[#121622] border border-white/10 text-[11px] text-slate-400">
              Crear club requiere rol Club Privado activo
            </span>
          )}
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
                      onClick={() => void handleJoinSelectedClub(selectedClub)}
                      className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {selectedClub.requiresPassword && <Lock className="w-3 h-3" />}
                      <span>Unirse al Club</span>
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

              {/* Club Member Blind Control Policy Strip */}
              <div className="rounded-xl bg-[#090B10] border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Sliders className="w-4 h-4 text-[#E2BD6C] shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                      Control de Ciegas del Club
                    </span>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs">
                      <span className="font-mono font-bold text-white">
                        Base: {selectedClub.defaultSmallBlind ?? 50}/{selectedClub.defaultBigBlind ?? 100} pts
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="font-mono text-[#E2BD6C]">
                        Stack {(selectedClub.defaultStartingStack ?? 10000).toLocaleString('es-ES')} pts
                      </span>
                      <span className="text-slate-600">·</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          selectedClub.allowMemberBlindControl !== false
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                        }`}
                      >
                        {selectedClub.allowMemberBlindControl !== false
                          ? 'Miembros habilitados para ajustar ciegas'
                          : 'Solo el anfitrión ajusta ciegas'}
                      </span>
                    </div>
                  </div>
                </div>

                {isSelectedOwner && (
                  <button
                    type="button"
                    onClick={() =>
                      updatePrivateClub(selectedClub.id, {
                        allowMemberBlindControl: selectedClub.allowMemberBlindControl === false,
                      })
                    }
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer shrink-0 transition-colors ${
                      selectedClub.allowMemberBlindControl !== false
                        ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-200'
                        : 'bg-[#161B26] hover:bg-[#1E2534] border-white/15 text-slate-300'
                    }`}
                  >
                    {selectedClub.allowMemberBlindControl !== false
                      ? 'Miembros: Pueden Cambiar Ciegas'
                      : 'Permitir a Miembros'}
                  </button>
                )}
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
                      const isEditingBlind = editingBlindTableId === t.id;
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

                          {/* Live Member Blind Control Bar */}
                          {canAdjustClubBlinds && (
                            <div className="rounded-lg bg-[#0E121B] border border-white/8 p-2 space-y-2">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#E2BD6C] flex items-center gap-1">
                                  <Sliders className="w-3 h-3" />
                                  Control de Ciegas en Vivo
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      adjustClubTableBlinds(
                                        selectedClub.id,
                                        t.id,
                                        t.smallBlind * 2,
                                        t.bigBlind * 2
                                      )
                                    }
                                    className="px-1.5 py-0.5 rounded bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/35 text-[10px] font-bold text-rose-200 flex items-center gap-0.5 cursor-pointer"
                                    title="Duplicar ciegas de esta mesa"
                                  >
                                    <TrendingUp className="w-2.5 h-2.5" />
                                    <span>x2</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isEditingBlind) {
                                        setEditingBlindTableId(null);
                                      } else {
                                        setCustomTableSb(t.smallBlind);
                                        setCustomTableBb(t.bigBlind);
                                        setEditingBlindTableId(t.id);
                                      }
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-[#161B26] hover:bg-[#1F2636] border border-white/10 text-[10px] text-slate-300 cursor-pointer"
                                  >
                                    {isEditingBlind ? 'Cerrar' : 'Manual'}
                                  </button>
                                </div>
                              </div>

                              <div className="flex flex-wrap gap-1">
                                {CLUB_BLIND_PRESETS.map((preset) => {
                                  const activePreset =
                                    t.smallBlind === preset.sb && t.bigBlind === preset.bb;
                                  return (
                                    <button
                                      key={preset.label}
                                      type="button"
                                      onClick={() =>
                                        adjustClubTableBlinds(
                                          selectedClub.id,
                                          t.id,
                                          preset.sb,
                                          preset.bb
                                        )
                                      }
                                      className={`px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer border transition-colors ${
                                        activePreset
                                          ? 'bg-[#E2BD6C]/20 border-[#E2BD6C] text-[#F3D68A] font-bold'
                                          : 'bg-[#141822] hover:bg-[#1D2333] border-white/10 text-slate-300'
                                      }`}
                                    >
                                      {preset.label}
                                    </button>
                                  );
                                })}
                              </div>

                              {isEditingBlind && (
                                <div className="flex items-center gap-1.5 pt-1 border-t border-white/10">
                                  <input
                                    type="number"
                                    min={5}
                                    step={5}
                                    value={customTableSb}
                                    onChange={(e) => {
                                      const val = Number(e.target.value) || 5;
                                      setCustomTableSb(val);
                                      setCustomTableBb(val * 2);
                                    }}
                                    className="w-16 rounded-lg bg-[#08090C] border border-white/15 px-2 py-1 text-[11px] font-mono text-white"
                                    aria-label="Ciega pequeña"
                                  />
                                  <span className="text-slate-500 text-xs">/</span>
                                  <input
                                    type="number"
                                    min={10}
                                    step={10}
                                    value={customTableBb}
                                    onChange={(e) => setCustomTableBb(Number(e.target.value) || 10)}
                                    className="w-16 rounded-lg bg-[#08090C] border border-white/15 px-2 py-1 text-[11px] font-mono text-white"
                                    aria-label="Ciega grande"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      adjustClubTableBlinds(
                                        selectedClub.id,
                                        t.id,
                                        customTableSb,
                                        customTableBb
                                      );
                                      setEditingBlindTableId(null);
                                    }}
                                    className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Aplicar
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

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
          <div className="w-full max-w-md rounded-2xl luxury-card border border-white/15 p-6 shadow-2xl max-h-[92%] overflow-y-auto">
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
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    SB Base
                  </label>
                  <input
                    type="number"
                    min={5}
                    step={5}
                    value={clubDefaultSb}
                    onChange={(e) => {
                      const v = Number(e.target.value) || 25;
                      setClubDefaultSb(v);
                      setClubDefaultBb(v * 2);
                    }}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white focus:border-[#E2BD6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    BB Base
                  </label>
                  <input
                    type="number"
                    min={10}
                    step={10}
                    value={clubDefaultBb}
                    onChange={(e) => setClubDefaultBb(Number(e.target.value) || 50)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white focus:border-[#E2BD6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Stack Base
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={clubDefaultStack}
                    onChange={(e) => setClubDefaultStack(Number(e.target.value) || 10000)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white focus:border-[#E2BD6C] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Modo de Ante por Defecto
                </label>
                <select
                  value={clubDefaultAnteMode}
                  onChange={(e) => setClubDefaultAnteMode(e.target.value as AnteMode)}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#E2BD6C] focus:outline-none"
                >
                  <option value="none">Sin Ante</option>
                  <option value="per_player">Ante por Jugador</option>
                  <option value="big_blind_ante">Big Blind Ante</option>
                </select>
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
              <div className="rounded-xl bg-[#0B0E14] border border-amber-500/25 px-3.5 py-2.5 space-y-2">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="block text-xs font-semibold text-amber-300">
                      Proteger Club con Contraseña
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      Exige una clave además del código para ingresar al club.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={clubRequiresPassword}
                    onChange={(e) => setClubRequiresPassword(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 cursor-pointer shrink-0"
                  />
                </label>
                {clubRequiresPassword && (
                  <input
                    type="password"
                    required
                    value={clubPassword}
                    onChange={(e) => setClubPassword(e.target.value)}
                    placeholder="Contraseña de acceso del club..."
                    className="w-full rounded-xl bg-[#08090C] border border-amber-400/40 px-3 py-2 text-xs text-white focus:border-amber-300 focus:outline-none"
                  />
                )}
              </div>
              <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0E14] border border-emerald-500/20 px-3.5 py-2.5 cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-emerald-300">
                    Control de Ciegas para Miembros
                  </span>
                  <span className="block text-[11px] text-slate-400">
                    Permite que los miembros suban o ajusten ciegas en las mesas del club.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={clubAllowMemberBlinds}
                  onChange={(e) => setClubAllowMemberBlinds(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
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
          <div className="w-full max-w-md rounded-2xl luxury-card border border-white/15 p-6 shadow-2xl max-h-[92%] overflow-y-auto">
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
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">SB Base</label>
                  <input
                    type="number"
                    min={5}
                    step={5}
                    value={editDefaultSb}
                    onChange={(e) => {
                      const v = Number(e.target.value) || 25;
                      setEditDefaultSb(v);
                      setEditDefaultBb(v * 2);
                    }}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">BB Base</label>
                  <input
                    type="number"
                    min={10}
                    step={10}
                    value={editDefaultBb}
                    onChange={(e) => setEditDefaultBb(Number(e.target.value) || 50)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">Stack Base</label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={editDefaultStack}
                    onChange={(e) => setEditDefaultStack(Number(e.target.value) || 10000)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Modo de Ante</label>
                <select
                  value={editDefaultAnteMode}
                  onChange={(e) => setEditDefaultAnteMode(e.target.value as AnteMode)}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  <option value="none">Sin Ante</option>
                  <option value="per_player">Ante por Jugador</option>
                  <option value="big_blind_ante">Big Blind Ante</option>
                </select>
              </div>
              <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0E14] border border-emerald-500/20 px-3.5 py-2.5 cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-emerald-300">
                    Permitir Control de Ciegas a Miembros
                  </span>
                  <span className="block text-[11px] text-slate-400">
                    Autoriza a miembros activos a ajustar ciegas en vivo dentro del club.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={editAllowMemberBlinds}
                  onChange={(e) => setEditAllowMemberBlinds(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                />
              </label>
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
          <div className="w-full max-w-md rounded-2xl luxury-card border border-white/15 p-6 shadow-2xl max-h-[92%] overflow-y-auto">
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
                      setNewTableBlinds(
                        e.target.value as '25-50' | '50-100' | '100-200' | '250-500' | '500-1000'
                      )
                    }
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    <option value="25-50">25 / 50 pts</option>
                    <option value="50-100">50 / 100 pts</option>
                    <option value="100-200">100 / 200 pts</option>
                    <option value="250-500">250 / 500 pts</option>
                    <option value="500-1000">500 / 1.000 pts</option>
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

      {/* Password Modal for Protected Clubs (e.g. Bunker Club) */}
      {passwordModalClub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-2xl luxury-card border border-[#E2BD6C]/40 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#E2BD6C]" />
                <h3 className="font-display text-base font-bold text-white">
                  Acceso a {passwordModalClub.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalClub(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300">
              Este club privado requiere contraseña de acceso. Código: <span className="font-mono text-[#E2BD6C]">{passwordModalClub.inviteCode}</span>
            </p>
            <form onSubmit={handleJoinClubWithPassword} className="space-y-3">
              <input
                type="password"
                autoFocus
                required
                value={clubJoinPassword}
                onChange={(e) => setClubJoinPassword(e.target.value)}
                placeholder="Contraseña del club..."
                className="w-full rounded-xl bg-[#08090C] border border-[#E2BD6C]/45 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPasswordModalClub(null)}
                  className="px-3.5 py-2 rounded-xl bg-[#1A1D26] text-xs text-slate-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
                >
                  Entrar al Club
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
