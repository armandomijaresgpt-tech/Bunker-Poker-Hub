import React, { useEffect, useState } from 'react';
import {
  Check,
  Gauge,
  Keyboard,
  Lightbulb,
  Palette,
  Sliders,
  Smartphone,
  Sparkles,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  AvatarAccessoryStyle,
  AvatarCustomizationConfig,
  AvatarEyewearStyle,
  AvatarHatStyle,
  AvatarSuitTheme,
  CardBackThemeId,
  NeonColorPreset,
  TableHotkeyConfig,
  TablePreferences,
  TableThemeId,
} from '../types/poker';

interface TableCustomizationModalProps {
  open: boolean;
  onClose: () => void;
  preferences: TablePreferences;
  onUpdatePreferences: (patch: Partial<TablePreferences>) => void;
}

const FELT_THEMES: { id: TableThemeId; label: string; swatch: string; accent: string }[] = [
  { id: 'emerald', label: 'Esmeralda Clásico', swatch: '#0B3A2C', accent: '#E2BD6C' },
  { id: 'crimson', label: 'Carmesí Imperial', swatch: '#7A0E1B', accent: '#F3D68A' },
  { id: 'obsidian', label: 'Obsidiana & Oro', swatch: '#12151E', accent: '#E2BD6C' },
  { id: 'sapphire', label: 'Zafiro Nocturno', swatch: '#0D264A', accent: '#93C5FD' },
  { id: 'royal', label: 'Púrpura Royal', swatch: '#2D1442', accent: '#FCD34D' },
];

export const NEON_PRESETS: { id: NeonColorPreset; label: string; hex: string; swatchCss: string }[] = [
  { id: 'crimson', label: 'Rojo Bunker', hex: '#E11D48', swatchCss: '#E11D48' },
  { id: 'cyber_cyan', label: 'Cian Eléctrico', hex: '#06B6D4', swatchCss: '#06B6D4' },
  { id: 'emerald', label: 'Esmeralda Neón', hex: '#10B981', swatchCss: '#10B981' },
  { id: 'gold', label: 'Ámbar Dorado', hex: '#F59E0B', swatchCss: '#F59E0B' },
  { id: 'violet', label: 'Violeta Club', hex: '#A855F7', swatchCss: '#A855F7' },
  {
    id: 'rainbow',
    label: 'RGB Dinámico',
    hex: '#E11D48',
    swatchCss: 'conic-gradient(#E11D48, #F59E0B, #10B981, #06B6D4, #A855F7, #E11D48)',
  },
  { id: 'off', label: 'Apagado', hex: '#334155', swatchCss: '#1E293B' },
];

const CARD_BACKS: { id: CardBackThemeId; label: string; primary: string; border: string }[] = [
  { id: 'sasori_crimson', label: 'Bunker Carmesí', primary: '#11141D', border: '#E11D48' },
  { id: 'imperial_gold', label: 'Oro Imperial', primary: '#18140C', border: '#E2BD6C' },
  { id: 'cyber_jade', label: 'Jade Esmeralda', primary: '#091A15', border: '#10B981' },
  { id: 'minimal_noir', label: 'Minimal Noir', primary: '#0A0B0E', border: '#94A3B8' },
];

export const TableCustomizationModal: React.FC<TableCustomizationModalProps> = ({
  open,
  onClose,
  preferences,
  onUpdatePreferences,
}) => {
  const [section, setSection] = useState<'visual' | 'avatars' | 'gameplay'>('visual');
  const [capturingKey, setCapturingKey] = useState<keyof TableHotkeyConfig | null>(null);
  const [quickPanel, setQuickPanel] = useState<'neon' | 'speed' | null>(null);

  const currentAvatarCfg: AvatarCustomizationConfig = preferences.avatarCustomization ?? {
    hatStyle: 'mixed',
    eyewearStyle: 'mixed',
    suitTheme: 'mixed',
    accessory: 'gold_watch',
    scale: 1.08,
  };

  const updateAvatarCfg = (patch: Partial<AvatarCustomizationConfig>) => {
    onUpdatePreferences({
      avatarCustomization: {
        ...currentAvatarCfg,
        ...patch,
      },
    });
  };

  const currentHotkeys: TableHotkeyConfig = preferences.hotkeys ?? {
    fold: 'F',
    call: 'C',
    raise: 'R',
    spin: 'S',
  };

  useEffect(() => {
    if (!capturingKey || !open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setCapturingKey(null);
        return;
      }
      if (e.key.length !== 1 || !/[a-zA-Z0-9]/.test(e.key)) return;
      const nextChar = e.key.toUpperCase();
      const updated: TableHotkeyConfig = { ...currentHotkeys };
      const prevChar = updated[capturingKey];
      (Object.keys(updated) as (keyof TableHotkeyConfig)[]).forEach((k) => {
        if (k !== capturingKey && updated[k] === nextChar) {
          updated[k] = prevChar;
        }
      });
      updated[capturingKey] = nextChar;
      onUpdatePreferences({ hotkeys: updated });
      setCapturingKey(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturingKey, open, currentHotkeys, onUpdatePreferences]);

  if (!open) return null;

  const activeNeonColor = preferences.neonColor ?? 'crimson';
  const activeNeonIntensity = preferences.neonIntensity ?? 1.0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 sm:p-4">
      <div className="w-full max-w-xl rounded-2xl luxury-card border border-[#E2BD6C]/30 shadow-2xl overflow-hidden max-h-[92%] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-[#E2BD6C]" />
            <h2 className="font-display text-lg font-bold text-white">
              Personalización de Mesa y Motor
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-3 border-b border-white/10 bg-[#0B0D12]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setSection('visual');
                setQuickPanel(null);
              }}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                section === 'visual'
                  ? 'text-white border-[#E2BD6C]'
                  : 'text-slate-400 hover:text-white border-transparent'
              }`}
            >
              <Palette className="w-3.5 h-3.5 text-[#E2BD6C]" />
              <span>Tapete y Neón</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('avatars');
                setQuickPanel(null);
              }}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                section === 'avatars'
                  ? 'text-white border-[#E2BD6C]'
                  : 'text-slate-400 hover:text-white border-transparent'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>Avatares 3D</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('gameplay');
                setQuickPanel(null);
              }}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                section === 'gameplay'
                  ? 'text-white border-[#E2BD6C]'
                  : 'text-slate-400 hover:text-white border-transparent'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-rose-400" />
              <span>Ritmo y Audio</span>
            </button>
          </div>

          {/* Quick Neón & Velocidad Controls moved from top table bar */}
          <div className="flex items-center gap-1.5 pb-1.5 relative">
            <button
              type="button"
              onClick={() => setQuickPanel((cur) => (cur === 'neon' ? null : 'neon'))}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                quickPanel === 'neon'
                  ? 'bg-[#1D2230] border-[#E2BD6C] text-white'
                  : 'bg-[#141720] hover:bg-[#1C212E] border-white/12 text-slate-200'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5 text-rose-400" />
              <span>Neón</span>
            </button>

            <button
              type="button"
              onClick={() => setQuickPanel((cur) => (cur === 'speed' ? null : 'speed'))}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                quickPanel === 'speed'
                  ? 'bg-[#1D2230] border-[#E2BD6C] text-white'
                  : 'bg-[#141720] hover:bg-[#1C212E] border-white/12 text-slate-200'
              }`}
            >
              <Gauge className="w-3.5 h-3.5 text-[#E2BD6C]" />
              <span>
                {preferences.speed === 'slow'
                  ? 'Muy Pausada'
                  : preferences.speed === 'turbo'
                    ? 'Clásica'
                    : preferences.speed === 'instant'
                      ? 'Ágil'
                      : 'Pausada'}
              </span>
            </button>

            {quickPanel === 'neon' && (
              <div className="absolute right-0 top-full mt-1.5 z-40 w-52 rounded-xl bg-[#0B0E15]/98 border border-[#E2BD6C]/40 p-2 shadow-2xl space-y-2">
                <p className="px-1 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Iluminación Neón RGB
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {NEON_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onUpdatePreferences({ neonColor: preset.id })}
                      className={`px-2 py-1 rounded-lg text-[10px] flex items-center gap-1.5 cursor-pointer border transition-colors ${
                        activeNeonColor === preset.id
                          ? 'bg-[#1D2230] border-[#E2BD6C] text-white font-semibold'
                          : 'bg-[#080A0F] border-white/8 text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                        style={{ background: preset.swatchCss }}
                      />
                      <span className="truncate">{preset.label}</span>
                    </button>
                  ))}
                </div>
                {activeNeonColor !== 'off' && (
                  <div className="pt-1 border-t border-white/10 flex items-center gap-2">
                    <span className="text-[10px] text-slate-400">Brillo</span>
                    <input
                      type="range"
                      min={0.25}
                      max={1.5}
                      step={0.05}
                      value={activeNeonIntensity}
                      onChange={(e) =>
                        onUpdatePreferences({ neonIntensity: Number(e.target.value) })
                      }
                      aria-label="Brillo Neón RGB"
                      className="poker-slider flex-1"
                    />
                  </div>
                )}
              </div>
            )}

            {quickPanel === 'speed' && (
              <div className="absolute right-0 top-full mt-1.5 z-40 w-48 rounded-xl bg-[#0B0E15]/98 border border-[#E2BD6C]/40 p-1.5 shadow-2xl space-y-1">
                <p className="px-2 py-0.5 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Ritmo de Partida
                </p>
                {[
                  { id: 'slow', label: 'Muy Pausada', sub: '4.2s · 45s' },
                  { id: 'normal', label: 'Pausada', sub: '3.0s · 35s' },
                  { id: 'turbo', label: 'Clásica', sub: '1.8s · 25s' },
                  { id: 'instant', label: 'Ágil', sub: '0.95s · 18s' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onUpdatePreferences({ speed: opt.id as TablePreferences['speed'] });
                      setQuickPanel(null);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer transition-colors ${
                      preferences.speed === opt.id
                        ? 'bg-rose-600 text-white font-semibold'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="font-mono text-[10px] opacity-80">{opt.sub}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {section === 'visual' && (
            <>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                  Iluminación Neón RGB Perimetral 3D
                </h3>
                <div className="p-3.5 rounded-xl bg-[#0C0E14] border border-white/10 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {NEON_PRESETS.map((preset) => {
                      const active = activeNeonColor === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onUpdatePreferences({ neonColor: preset.id })}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-[#1A1D26] border-[#E2BD6C] shadow-[0_0_14px_rgba(226,189,108,0.22)]'
                              : 'bg-[#080A0F] border-white/10 hover:border-white/25'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                            style={{ background: preset.swatchCss }}
                          />
                          <span className="text-[11px] font-medium text-white truncate">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {activeNeonColor !== 'off' && (
                    <div className="flex items-center gap-3 pt-1">
                      <span className="text-[11px] text-slate-400 shrink-0">Intensidad Neón</span>
                      <input
                        type="range"
                        min={0.25}
                        max={1.5}
                        step={0.05}
                        value={activeNeonIntensity}
                        onChange={(e) =>
                          onUpdatePreferences({ neonIntensity: Number(e.target.value) })
                        }
                        aria-label="Intensidad de iluminación neón RGB"
                        className="poker-slider flex-1"
                      />
                      <span className="font-mono text-[11px] font-bold text-[#E2BD6C] tabular-nums w-10 text-right">
                        {Math.round(activeNeonIntensity * 100)}%
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                  Tema del Tapete 3D en Vivo
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {FELT_THEMES.map((theme) => {
                    const active = preferences.tableTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => onUpdatePreferences({ tableTheme: theme.id })}
                        className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[#1A1D26] border-[#E2BD6C] shadow-[0_0_16px_rgba(226,189,108,0.2)]'
                            : 'bg-[#0C0E14] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="w-7 h-7 rounded-lg border-2 shrink-0"
                            style={{ backgroundColor: theme.swatch, borderColor: theme.accent }}
                          />
                          <span className="text-xs font-semibold text-white">{theme.label}</span>
                        </div>
                        {active && <Check className="w-4 h-4 text-[#E2BD6C]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                  Reverso de Baraja 3D
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {CARD_BACKS.map((back) => {
                    const active = preferences.cardBack === back.id;
                    return (
                      <button
                        key={back.id}
                        type="button"
                        onClick={() => onUpdatePreferences({ cardBack: back.id })}
                        className={`p-3 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#1A1D26] border-[#E2BD6C]'
                            : 'bg-[#0C0E14] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div
                          className="w-9 h-12 rounded-md border-2 flex items-center justify-center"
                          style={{ backgroundColor: back.primary, borderColor: back.border }}
                        >
                          <div
                            className="w-2.5 h-2.5 rotate-45"
                            style={{ backgroundColor: back.border }}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-200 text-center">
                          {back.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {section === 'avatars' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Vestuario de Jugadores 3D
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'mixed', label: 'Variado VIP', swatch: 'linear-gradient(135deg,#181b26,#581022,#143a2e)' },
                      { id: 'midnight', label: 'Smoking Obsidiana', swatch: '#141722' },
                      { id: 'crimson_velvet', label: 'Terciopelo Carmesí', swatch: '#6B0F23' },
                      { id: 'emerald_vip', label: 'Esmeralda Club', swatch: '#0D3B2E' },
                      { id: 'gold_tux', label: 'Gala Marfil & Oro', swatch: '#D6C7A9' },
                    ] as { id: AvatarSuitTheme; label: string; swatch: string }[]
                  ).map((suit) => {
                    const active = currentAvatarCfg.suitTheme === suit.id;
                    return (
                      <button
                        key={suit.id}
                        type="button"
                        onClick={() => updateAvatarCfg({ suitTheme: suit.id })}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[#1A1D26] border-[#E2BD6C] shadow-[0_0_14px_rgba(226,189,108,0.2)]'
                            : 'bg-[#0C0E14] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-md border border-white/30 shrink-0"
                          style={{ background: suit.swatch }}
                        />
                        <span className="text-[11px] font-semibold text-white leading-tight">
                          {suit.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#0C0E14] border border-white/10 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Sombrero o Gorra
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'mixed', label: 'Variado' },
                        { id: 'fedora', label: 'Fedora VIP' },
                        { id: 'cap', label: 'Gorra Club' },
                        { id: 'none', label: 'Sin Sombrero' },
                      ] as { id: AvatarHatStyle; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateAvatarCfg({ hatStyle: opt.id })}
                        className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          currentAvatarCfg.hatStyle === opt.id
                            ? 'bg-rose-600 border-rose-400 text-white'
                            : 'bg-[#080A0F] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#0C0E14] border border-white/10 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Gafas y Lentes
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'mixed', label: 'Variado' },
                        { id: 'sunglasses', label: 'Gafas Negras' },
                        { id: 'gold_frames', label: 'Montura Dorada' },
                        { id: 'none', label: 'Sin Gafas' },
                      ] as { id: AvatarEyewearStyle; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateAvatarCfg({ eyewearStyle: opt.id })}
                        className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          currentAvatarCfg.eyewearStyle === opt.id
                            ? 'bg-rose-600 border-rose-400 text-white'
                            : 'bg-[#080A0F] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0C0E14] border border-white/10 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Accesorios de Lujo en Mesa
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'gold_watch', label: 'Reloj de Oro' },
                      { id: 'bowtie_gold', label: 'Corbatín Dorado' },
                      { id: 'all', label: 'Todo VIP' },
                      { id: 'none', label: 'Clásico Limpio' },
                    ] as { id: AvatarAccessoryStyle; label: string }[]
                  ).map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => updateAvatarCfg({ accessory: acc.id })}
                      className={`py-2 px-2 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors ${
                        currentAvatarCfg.accessory === acc.id
                          ? 'bg-[#1D2230] border-[#E2BD6C] text-[#F3D68A]'
                          : 'bg-[#080A0F] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0C0E14] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-white">Escala de Personas 3D</p>
                    <p className="text-[11px] text-slate-400">
                      Ajusta la estatura y presencia de los jugadores sentados alrededor de la mesa.
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#E2BD6C] tabular-nums">
                    {(currentAvatarCfg.scale ?? 1.08).toFixed(2)}x
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] text-slate-400">Compacto</span>
                  <input
                    type="range"
                    min={0.9}
                    max={1.35}
                    step={0.03}
                    value={currentAvatarCfg.scale ?? 1.08}
                    onChange={(e) => updateAvatarCfg({ scale: Number(e.target.value) })}
                    aria-label="Escala de personas 3D"
                    className="poker-slider flex-1"
                  />
                  <span className="text-[10px] text-slate-400">Épico</span>
                </div>
              </div>
            </div>
          )}

          {section === 'gameplay' && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Velocidad de la Partida y Rivales
                  </h3>
                  <span className="text-[11px] font-mono text-[#E2BD6C]">
                    {preferences.speed === 'slow'
                      ? '4.2s/turno · 45s'
                      : preferences.speed === 'normal'
                        ? '3.0s/turno · 35s'
                        : preferences.speed === 'turbo'
                          ? '1.8s/turno · 25s'
                          : '0.95s/turno · 18s'}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'slow', label: 'Muy Pausada' },
                    { id: 'normal', label: 'Pausada' },
                    { id: 'turbo', label: 'Clásica' },
                    { id: 'instant', label: 'Ágil' },
                  ].map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() =>
                        onUpdatePreferences({ speed: sp.id as TablePreferences['speed'] })
                      }
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                        preferences.speed === sp.id
                          ? 'bg-rose-600 border-rose-400 text-white'
                          : 'bg-[#0C0E14] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0C0E14] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Velocidad de Narración en Sala
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Ajusta el ritmo al que se leen en voz alta los mensajes del chat en mesa.
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#E2BD6C] tabular-nums">
                    {(preferences.aiSpeechRate ?? 0.8).toFixed(2)}x
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] text-slate-400">Lenta</span>
                  <input
                    type="range"
                    min={0.6}
                    max={1.35}
                    step={0.05}
                    value={preferences.aiSpeechRate ?? 0.8}
                    onChange={(e) =>
                      onUpdatePreferences({ aiSpeechRate: Number(e.target.value) })
                    }
                    aria-label="Velocidad de narración en sala"
                    className="poker-slider flex-1"
                  />
                  <span className="text-[10px] text-slate-400">Rápida</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { val: 0.7, label: '0.70x Calmada' },
                    { val: 0.85, label: '0.85x Natural' },
                    { val: 1.0, label: '1.00x Normal' },
                    { val: 1.2, label: '1.20x Ágil' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => onUpdatePreferences({ aiSpeechRate: opt.val })}
                      className={`py-1 px-2 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer ${
                        Math.abs((preferences.aiSpeechRate ?? 0.8) - opt.val) < 0.04
                          ? 'bg-emerald-600/25 border-emerald-400/50 text-emerald-300'
                          : 'bg-[#121620] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0C0E14] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-[#E2BD6C]" />
                      Sonido Ambiente de Casino Real
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Murmullos suaves de salón VIP y tintineo lejano de fichas en Web Audio 3D.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({
                        casinoAmbienceEnabled: !(preferences.casinoAmbienceEnabled ?? true),
                      })
                    }
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                      preferences.casinoAmbienceEnabled ?? true ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        preferences.casinoAmbienceEnabled ?? true
                          ? 'translate-x-5'
                          : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {(preferences.casinoAmbienceEnabled ?? true) && (
                  <div className="flex items-center gap-3 pt-1 border-t border-white/10">
                    <span className="text-[10px] text-slate-400 shrink-0">Volumen Salón</span>
                    <input
                      type="range"
                      min={0.15}
                      max={1.0}
                      step={0.05}
                      value={preferences.casinoAmbienceVolume ?? 0.65}
                      onChange={(e) =>
                        onUpdatePreferences({ casinoAmbienceVolume: Number(e.target.value) })
                      }
                      aria-label="Volumen sonido ambiente de casino"
                      className="poker-slider flex-1"
                    />
                    <span className="font-mono text-[11px] font-bold text-[#E2BD6C] tabular-nums w-9 text-right">
                      {Math.round((preferences.casinoAmbienceVolume ?? 0.65) * 100)}%
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    key: 'cardSqueeze' as const,
                    title: 'Card Squeeze en River',
                    desc: 'Permite pellizcar y levantar manualmente la última carta del River para mayor suspense.',
                  },
                  {
                    key: 'voiceModeEnabled' as const,
                    title: 'Narración de Voz en Mesa',
                    desc: 'Lee en voz alta los mensajes enviados al chat de la sala.',
                  },
                  {
                    key: 'toxicityFilter' as const,
                    title: 'Filtro Antitoxicidad en Chat',
                    desc: 'Enmascara automáticamente lenguaje ofensivo en la sala de chat.',
                  },
                  {
                    key: 'hapticsEnabled' as const,
                    title: 'Vibración Háptica Móvil',
                    desc: 'Pulso táctil en dispositivos compatibles al pulsar fichas, retirarte o subir apuesta.',
                  },
                ].map((item) => {
                  const enabled = preferences[item.key];
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#0C0E14] border border-white/10"
                    >
                      <div>
                        <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                          {item.key === 'voiceModeEnabled' && (
                            <Volume2 className="w-3.5 h-3.5 text-[#E2BD6C]" />
                          )}
                          {item.key === 'hapticsEnabled' && (
                            <Smartphone className="w-3.5 h-3.5 text-rose-400" />
                          )}
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{item.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUpdatePreferences({ [item.key]: !enabled })}
                        className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                          enabled ? 'bg-emerald-500' : 'bg-slate-700'
                        }`}
                      >
                        <span
                          className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                            enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Configurable Keyboard Shortcuts */}
              <div className="p-3.5 rounded-xl bg-[#0C0E14] border border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Keyboard className="w-3.5 h-3.5 text-[#E2BD6C]" />
                      <span>Atajos de Teclado en Mesa</span>
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Pulsa cualquier tecla asignada para personalizar el atajo rápido.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({ hotkeysEnabled: !(preferences.hotkeysEnabled ?? true) })
                    }
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                      preferences.hotkeysEnabled ?? true ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        preferences.hotkeysEnabled ?? true ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'fold', label: 'Retirarse (Fold)' },
                      { key: 'call', label: 'Pasar / Igualar' },
                      { key: 'raise', label: 'Apostar / Subir' },
                      { key: 'spin', label: 'Ruleta Spin Wheel' },
                    ] as { key: keyof TableHotkeyConfig; label: string }[]
                  ).map((hk) => {
                    const listening = capturingKey === hk.key;
                    return (
                      <button
                        key={hk.key}
                        type="button"
                        onClick={() => setCapturingKey(listening ? null : hk.key)}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                          listening
                            ? 'bg-rose-950/50 border-rose-400 text-white'
                            : 'bg-[#080A0F] border-white/10 hover:border-[#E2BD6C]/50 text-slate-200'
                        }`}
                      >
                        <span className="text-[11px] font-medium truncate">{hk.label}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold shrink-0 ${
                            listening
                              ? 'bg-rose-600 text-white animate-pulse'
                              : 'bg-[#171A24] border border-[#E2BD6C]/35 text-[#F3D68A]'
                          }`}
                        >
                          {listening ? 'Tecla…' : currentHotkeys[hk.key]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setCapturingKey(null);
                      onUpdatePreferences({
                        hotkeys: { fold: 'F', call: 'C', raise: 'R', spin: 'S' },
                      });
                    }}
                    className="text-[10px] text-slate-400 hover:text-[#E2BD6C] underline underline-offset-2 cursor-pointer"
                  >
                    Restaurar F / C / R / S por defecto
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-white/10 bg-[#0B0D12] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
