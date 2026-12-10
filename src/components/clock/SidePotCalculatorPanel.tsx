import React, { useMemo, useState } from 'react';
import { Award, Calculator, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  HAND_RANKINGS_LIST,
  SidePotInputPlayer,
  computeSidePots,
} from './clockDefaults';

const INITIAL_SIDE_POT_PLAYERS: SidePotInputPlayer[] = [
  { id: 'sp-1', name: 'Jugador 1', bet: 500, active: true },
  { id: 'sp-2', name: 'Jugador 2', bet: 250, active: true },
  { id: 'sp-3', name: 'Jugador 3', bet: 800, active: true },
  { id: 'sp-4', name: 'Jugador 4', bet: 300, active: true },
];

export interface SidePotCalculatorPanelProps {
  players?: SidePotInputPlayer[];
  onChangePlayers?: (players: SidePotInputPlayer[]) => void;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export const SidePotCalculatorPanel: React.FC<SidePotCalculatorPanelProps> = ({
  players: controlledPlayers,
  onChangePlayers,
  title = 'Calculadora de botes paralelos',
  subtitle = 'Introduce las fichas apostadas por cada jugador en un All-In múltiple',
  compact = false,
}) => {
  const [internalPlayers, setInternalPlayers] = useState<SidePotInputPlayer[]>(
    INITIAL_SIDE_POT_PLAYERS
  );
  const [showExplanation, setShowExplanation] = useState(true);

  const players = controlledPlayers ?? internalPlayers;
  const setPlayers = (
    updater: SidePotInputPlayer[] | ((prev: SidePotInputPlayer[]) => SidePotInputPlayer[])
  ) => {
    const next = typeof updater === 'function' ? updater(players) : updater;
    if (onChangePlayers) {
      onChangePlayers(next);
    } else {
      setInternalPlayers(next);
    }
  };

  const computed = useMemo(() => computeSidePots(players), [players]);

  const addPlayer = () => {
    setPlayers((prev) => [
      ...prev,
      {
        id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
        name: `Jugador ${prev.length + 1}`,
        bet: 0,
        active: true,
      },
    ]);
  };

  const resetPlayers = () => {
    setPlayers([
      { id: 'sp-r1', name: 'Jugador 1', bet: 0, active: true },
      { id: 'sp-r2', name: 'Jugador 2', bet: 0, active: true },
    ]);
  };

  return (
    <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-12 gap-4' : 'lg:grid-cols-12 gap-5'} items-start`}>
      {/* Left: Side-Pot Calculator */}
      <div className="lg:col-span-7 rounded-2xl luxury-card border border-white/10 p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#E2BD6C]" />
              <span>{title}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={resetPlayers}
            className="px-3 py-1.5 rounded-xl bg-[#131720] hover:bg-[#1B212E] border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpiar</span>
          </button>
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-12 gap-2 px-1 text-[11px] font-semibold text-slate-400">
            <div className="col-span-5">Jugador</div>
            <div className="col-span-4">Apuesta (fichas)</div>
            <div className="col-span-3 text-right">Estado</div>
          </div>

          {players.map((p) => (
            <div key={p.id} className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-5">
                <input
                  type="text"
                  value={p.name}
                  onChange={(e) =>
                    setPlayers((prev) =>
                      prev.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x))
                    )
                  }
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#E2BD6C] focus:outline-none"
                />
              </div>

              <div className="col-span-4">
                <input
                  type="number"
                  min={0}
                  value={p.bet}
                  onChange={(e) =>
                    setPlayers((prev) =>
                      prev.map((x) =>
                        x.id === p.id
                          ? { ...x, bet: Math.max(0, Number(e.target.value) || 0) }
                          : x
                      )
                    )
                  }
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white focus:border-[#E2BD6C] focus:outline-none"
                />
              </div>

              <div className="col-span-3 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setPlayers((prev) =>
                      prev.map((x) => (x.id === p.id ? { ...x, active: !x.active } : x))
                    )
                  }
                  className={`px-2.5 py-2 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                    p.active
                      ? 'bg-[#141822] border-white/15 text-slate-100'
                      : 'bg-rose-950/50 border-rose-500/35 text-rose-300'
                  }`}
                >
                  {p.active ? 'Activo' : 'Retirado'}
                </button>
                <button
                  type="button"
                  disabled={players.length <= 2}
                  onClick={() =>
                    setPlayers((prev) => prev.filter((x) => x.id !== p.id))
                  }
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-300 cursor-pointer disabled:opacity-30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={addPlayer}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer self-start"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Añadir jugador</span>
          </button>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showExplanation}
              onChange={(e) => setShowExplanation(e.target.checked)}
              className="w-4 h-4 accent-rose-600 cursor-pointer"
            />
            <span>Explicar cálculo paso a paso</span>
          </label>
        </div>

        {/* Computed Side-Pots Result */}
        <div className="pt-3 border-t border-white/10 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white">Resultado de los botes</span>
            <span className="font-mono text-slate-300 tabular-nums">
              Total en mesa:{' '}
              <strong className="text-white">
                {computed.totalTableChips.toLocaleString('es-ES')} fichas
              </strong>
            </span>
          </div>

          {computed.pots.length === 0 ? (
            <div className="rounded-xl bg-[#090B10] border border-white/10 p-4 text-xs text-slate-400">
              Introduce apuestas mayores a 0 para calcular los botes principales y paralelos.
            </div>
          ) : (
            <div className="space-y-2.5">
              {computed.pots.map((pot) => (
                <div
                  key={pot.id}
                  className="rounded-xl bg-[#090B10] border border-white/10 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">
                      {pot.title}
                    </span>
                    <span className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                      {pot.amount.toLocaleString('es-ES')} fichas
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    <span className="text-slate-400">Optan al bote: </span>
                    <strong className="text-white">
                      {pot.eligibleNames.length > 0
                        ? pot.eligibleNames.join(', ')
                        : 'Ningún jugador activo'}
                    </strong>
                  </p>
                  {showExplanation && (
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {pot.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Poker Hand Rankings Reference */}
      <div className="lg:col-span-5 rounded-2xl luxury-card border border-white/10 p-5 space-y-3">
        <div>
          <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-[#E2BD6C]" />
            <span>Orden de manos de póker</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            De mayor a menor valor en Texas Hold’em
          </p>
        </div>

        <div className="divide-y divide-white/10">
          {HAND_RANKINGS_LIST.map((h) => (
            <div
              key={h.rank}
              className="py-2.5 flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold text-white">
                  <span className="font-mono text-slate-400 mr-1.5">{h.rank}</span>
                  {h.name}
                </div>
                <p className="text-[11px] text-slate-400">{h.desc}</p>
              </div>
              <div className="flex items-center gap-1 font-mono font-bold shrink-0">
                {h.example.map((c, idx) => (
                  <span
                    key={idx}
                    className={`px-1.5 py-0.5 rounded bg-[#08090C] border border-white/10 text-[11px] ${
                      c.isRed ? 'text-rose-400' : 'text-slate-100'
                    }`}
                  >
                    {c.label}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
