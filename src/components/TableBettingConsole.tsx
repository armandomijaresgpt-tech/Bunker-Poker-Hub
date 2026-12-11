import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  CheckCircle2,
  Minus,
  Plus,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { triggerHaptic } from '../utils/haptics';
import { GameTooltip } from './GameTooltip';
import { PokerChipButton } from './PokerChipButton';

const CHIP_INCREMENTS = [25, 50, 100, 250, 500];

interface TableBettingConsoleProps {
  raiseTargetRef?: React.MutableRefObject<number>;
  compactLandscape?: boolean;
}

export const TableBettingConsole: React.FC<TableBettingConsoleProps> = ({
  raiseTargetRef,
  compactLandscape = false,
}) => {
  const { activeTable, gameState, preferences, performHumanAction, rebuyTableStack } = usePokerApp();

  const humanSeat = useMemo(
    () => gameState.seats.find((s) => s.isHuman),
    [gameState.seats]
  );

  const isHumanTurn =
    humanSeat !== undefined &&
    gameState.activeSeatIndex === humanSeat.seatIndex &&
    gameState.phase !== 'waiting' &&
    gameState.phase !== 'showdown' &&
    !gameState.pendingInsuranceRunout &&
    !gameState.pendingSqueezeCard;

  const toCall = humanSeat ? Math.max(0, gameState.highestBet - humanSeat.currentBet) : 0;
  const isPotLimit = activeTable.potStructure === 'Pot-Limit';
  const rawStackCap = humanSeat ? humanSeat.currentBet + humanSeat.points : 0;
  const potLimitCap = isPotLimit ? gameState.highestBet + gameState.pot + toCall : rawStackCap;
  const maxBetTotal = Math.min(rawStackCap, potLimitCap);

  const minRaiseTotal = Math.min(
    maxBetTotal,
    gameState.highestBet + Math.max(gameState.minRaiseDelta, gameState.effectiveBigBlind)
  );

  const [raiseTarget, setRaiseTarget] = useState<number>(minRaiseTotal);

  useEffect(() => {
    setRaiseTarget(minRaiseTotal);
  }, [minRaiseTotal, gameState.phase, gameState.handNumber]);

  useEffect(() => {
    if (raiseTargetRef) {
      raiseTargetRef.current = raiseTarget;
    }
  }, [raiseTarget, raiseTargetRef]);

  const canRaise = humanSeat ? humanSeat.points > toCall && maxBetTotal >= minRaiseTotal : false;
  const isIdlePhase = gameState.phase === 'waiting' || gameState.phase === 'showdown';
  const needsRebuy =
    Boolean(humanSeat) &&
    (humanSeat?.points ?? 0) < gameState.effectiveBigBlind * 5 &&
    isIdlePhase;

  const setPresetBet = (multiplier: 'min' | '3bb' | 'pot' | 'allin') => {
    if (!humanSeat) return;
    triggerHaptic('chip', preferences.hapticsEnabled);
    if (multiplier === 'min') {
      setRaiseTarget(minRaiseTotal);
    } else if (multiplier === '3bb') {
      const target = Math.max(minRaiseTotal, gameState.effectiveBigBlind * 3);
      setRaiseTarget(Math.min(maxBetTotal, target));
    } else if (multiplier === 'pot') {
      const target =
        Math.round((gameState.highestBet + Math.max(gameState.effectiveBigBlind, gameState.pot)) / 5) * 5;
      setRaiseTarget(Math.min(maxBetTotal, Math.max(minRaiseTotal, target)));
    } else {
      setRaiseTarget(maxBetTotal);
    }
  };

  const addChipToRaise = (chipValue: number) => {
    triggerHaptic('chip', preferences.hapticsEnabled);
    setRaiseTarget((prev) => Math.min(maxBetTotal, Math.max(minRaiseTotal, prev + chipValue)));
  };

  const stepRaise = (delta: number) => {
    triggerHaptic('chip', preferences.hapticsEnabled);
    setRaiseTarget((prev) => Math.min(maxBetTotal, Math.max(minRaiseTotal, prev + delta)));
  };

  const hotkeysOn = preferences.hotkeysEnabled;
  const foldKey = preferences.hotkeys?.fold || 'F';
  const callKey = preferences.hotkeys?.call || 'C';
  const raiseKey = preferences.hotkeys?.raise || 'R';

  return (
    <div
      className={`${
        compactLandscape
          ? 'w-[288px] sm:w-[318px] rounded-xl px-2 py-1 gap-0.5'
          : 'w-full sm:w-[342px] md:w-[356px] rounded-2xl px-2.5 py-1.5 gap-1'
      } bg-[#0A0C12]/94 backdrop-blur-md border shadow-[0_14px_34px_rgba(0,0,0,0.76)] transition-colors flex flex-col ${
        isHumanTurn ? 'border-[#E2BD6C]/65 shadow-[0_0_26px_rgba(226,189,108,0.18)]' : 'border-white/14'
      }`}
    >
      {/* Console Header */}
      <div className={`flex items-center justify-between gap-2 ${compactLandscape ? 'text-[9px]' : 'text-[10px]'}`}>
        <GameTooltip
          title="Selector de Fichas y Apuesta"
          content="Toca las fichas para apilar puntos o usa el deslizador y los botones rápidos para ajustar tu subida."
          side="top"
          align="left"
        >
          <span className="font-semibold text-slate-200 cursor-help border-b border-dotted border-white/25 truncate">
            {compactLandscape ? 'Fichas y Apuesta' : 'Selector de Fichas y Apuesta'}
          </span>
        </GameTooltip>

        {isHumanTurn ? (
          <span
            className={`font-mono font-bold tabular-nums shrink-0 ${
              gameState.turnSecondsLeft <= 7 ? 'text-rose-400 animate-pulse' : 'text-[#E2BD6C]'
            }`}
          >
            Tu turno · {gameState.turnSecondsLeft}s
          </span>
        ) : (
          <span className="text-slate-400 shrink-0">
            {isIdlePhase ? 'Listo para repartir' : 'Esperando rival...'}
          </span>
        )}
      </div>

      {/* Tactile Chips + Quick Presets Row */}
      <div className={`flex items-center justify-between ${compactLandscape ? 'gap-1' : 'gap-2'} w-full min-w-0`}>
        <div
          className={`rounded-xl bg-[#07090D] border border-white/10 ${
            compactLandscape ? 'px-1 py-0.5 gap-0.5' : 'px-1.5 py-1 gap-1'
          } flex items-center shadow-inner shrink-0`}
        >
          {CHIP_INCREMENTS.map((val) => (
            <PokerChipButton
              key={val}
              value={val}
              compact
              disabled={!isHumanTurn || !canRaise}
              onClick={() => addChipToRaise(val)}
            />
          ))}
        </div>

        <div
          className={`grid grid-cols-2 ${compactLandscape ? 'gap-0.5' : 'gap-1'} flex-1 min-w-0 transition-opacity ${
            !isHumanTurn || !canRaise ? 'opacity-65' : ''
          }`}
        >
          <GameTooltip
            title="Subida Mínima"
            content={`Apuesta mínima legal permitida (${minRaiseTotal} pts).`}
            side="top"
            className="block min-w-0"
          >
            <button
              type="button"
              disabled={!isHumanTurn || !canRaise}
              onClick={() => setPresetBet('min')}
              className={`w-full ${
                compactLandscape ? 'py-0.5 text-[9px]' : 'py-1 text-[10px]'
              } px-1 rounded-md bg-[#171A24] hover:bg-[#232836] disabled:cursor-not-allowed border border-white/12 font-semibold text-slate-100 transition-colors cursor-pointer truncate`}
            >
              Mín
            </button>
          </GameTooltip>

          <GameTooltip
            title="3 Ciegas Grandes (3 BB)"
            content="Apertura estándar equivalente a 3 ciegas grandes."
            side="top"
            align="right"
            className="block min-w-0"
          >
            <button
              type="button"
              disabled={!isHumanTurn || !canRaise}
              onClick={() => setPresetBet('3bb')}
              className={`w-full ${
                compactLandscape ? 'py-0.5 text-[9px]' : 'py-1 text-[10px]'
              } px-1 rounded-md bg-[#171A24] hover:bg-[#232836] disabled:cursor-not-allowed border border-white/12 font-semibold text-slate-100 transition-colors cursor-pointer truncate`}
            >
              3 BB
            </button>
          </GameTooltip>

          <GameTooltip
            title="Bote Completo"
            content="Iguala el tamaño total del bote actual en tu apuesta."
            side="top"
            className="block min-w-0"
          >
            <button
              type="button"
              disabled={!isHumanTurn || !canRaise}
              onClick={() => setPresetBet('pot')}
              className={`w-full ${
                compactLandscape ? 'py-0.5 text-[9px]' : 'py-1 text-[10px]'
              } px-1 rounded-md bg-[#171A24] hover:bg-[#232836] disabled:cursor-not-allowed border border-white/12 font-semibold text-slate-100 transition-colors cursor-pointer truncate`}
            >
              Bote
            </button>
          </GameTooltip>

          <GameTooltip
            title={isPotLimit ? 'Máximo Pot-Limit' : 'All-In (Máximo)'}
            content={
              isPotLimit
                ? 'Apuesta el tope máximo legal bajo reglas Pot-Limit.'
                : 'Compromete todas tus fichas disponibles en esta mano.'
            }
            side="top"
            align="right"
            className="block min-w-0"
          >
            <button
              type="button"
              disabled={!isHumanTurn || !canRaise}
              onClick={() => setPresetBet('allin')}
              className={`w-full ${
                compactLandscape ? 'py-0.5 text-[9px]' : 'py-1 text-[10px]'
              } px-1 rounded-md bg-rose-950/80 hover:bg-rose-900/85 disabled:cursor-not-allowed border border-rose-500/45 font-bold text-rose-200 transition-colors cursor-pointer truncate`}
            >
              {isPotLimit ? 'Máx PL' : 'Máx'}
            </button>
          </GameTooltip>
        </div>
      </div>

      {/* Stepper + Slider + Exact Numeric Input */}
      <div
        className={`flex items-center gap-1 transition-opacity ${
          !isHumanTurn || !canRaise ? 'opacity-65' : ''
        }`}
      >
        <button
          type="button"
          disabled={!isHumanTurn || !canRaise}
          onClick={() => stepRaise(-gameState.effectiveBigBlind)}
          aria-label="Disminuir apuesta"
          className={`${
            compactLandscape ? 'w-5 h-5' : 'w-6 h-6'
          } rounded-md bg-[#171A24] hover:bg-[#232836] disabled:opacity-40 border border-white/12 text-slate-200 flex items-center justify-center cursor-pointer shrink-0`}
        >
          <Minus className="w-2.5 h-2.5" />
        </button>

        <input
          type="range"
          disabled={!isHumanTurn || !canRaise}
          min={minRaiseTotal}
          max={Math.max(minRaiseTotal, maxBetTotal)}
          step={5}
          value={raiseTarget}
          onChange={(e) => setRaiseTarget(Number(e.target.value))}
          aria-label="Cantidad de apuesta en puntos"
          title="Desliza para ajustar los puntos de tu apuesta"
          className="poker-slider flex-1 disabled:cursor-not-allowed"
        />

        <button
          type="button"
          disabled={!isHumanTurn || !canRaise}
          onClick={() => stepRaise(gameState.effectiveBigBlind)}
          aria-label="Aumentar apuesta"
          className={`${
            compactLandscape ? 'w-5 h-5' : 'w-6 h-6'
          } rounded-md bg-[#171A24] hover:bg-[#232836] disabled:opacity-40 border border-white/12 text-slate-200 flex items-center justify-center cursor-pointer shrink-0`}
        >
          <Plus className="w-2.5 h-2.5" />
        </button>

        <GameTooltip
          title="Monto Exacto (pts)"
          content="Introduce directamente los puntos totales a los que quieres subir."
          side="top"
          align="right"
        >
          <input
            type="number"
            disabled={!isHumanTurn || !canRaise}
            min={minRaiseTotal}
            max={Math.max(minRaiseTotal, maxBetTotal)}
            step={5}
            value={raiseTarget}
            onChange={(e) =>
              setRaiseTarget(
                Math.min(
                  maxBetTotal,
                  Math.max(minRaiseTotal, Number(e.target.value) || minRaiseTotal)
                )
              )
            }
            aria-label="Valor numérico de apuesta en puntos"
            className={`${
              compactLandscape ? 'w-12 px-1 py-0.5 text-[10px]' : 'w-16 px-1.5 py-1 text-[11px]'
            } rounded-md bg-[#07090D] border border-[#E2BD6C]/35 text-right font-mono font-bold text-[#F3D68A] tabular-nums focus:border-[#E2BD6C] focus:outline-none disabled:cursor-not-allowed`}
          />
        </GameTooltip>
      </div>

      {/* Primary Action Buttons OR Standby Rebuy / Deal Hint */}
      {isIdlePhase ? (
        needsRebuy ? (
          <motion.button
            type="button"
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            onClick={rebuyTableStack}
            className={`w-full ${
              compactLandscape ? 'py-1 text-[10px]' : 'py-1.5 text-[11px]'
            } px-2.5 rounded-lg bg-[#E2BD6C]/15 hover:bg-[#E2BD6C]/25 border border-[#E2BD6C]/45 text-[#F3D68A] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer`}
          >
            <RefreshCw className="w-3 h-3" />
            <span>Recargar Fichas en Mesa</span>
          </motion.button>
        ) : (
          <div
            className={`rounded-lg bg-[#07090D]/90 border border-white/10 px-2 ${
              compactLandscape ? 'py-0.5 text-[9px]' : 'py-1 text-[10px]'
            } text-center text-slate-400 truncate`}
          >
            {gameState.tournamentFinished
              ? 'Torneo finalizado · Inicia otro desde el centro.'
              : 'Pulsa el botón central en la mesa para repartir.'}
          </div>
        )
      ) : (
        <div className="grid grid-cols-3 gap-1">
          <GameTooltip
            title="Retirarse (Fold)"
            content="Abandonas la mano actual y cedes las fichas ya colocadas en el bote."
            side="top"
            className="block"
          >
            <motion.button
              type="button"
              disabled={!isHumanTurn}
              whileHover={isHumanTurn ? { y: -1 } : undefined}
              whileTap={isHumanTurn ? { scale: 0.96 } : undefined}
              onClick={() => performHumanAction('fold')}
              className={`w-full ${
                compactLandscape ? 'h-6 text-[10px] px-1.5' : 'h-8 text-[11px] px-2'
              } rounded-lg bg-[#171A24] hover:bg-[#232836] disabled:opacity-45 disabled:cursor-not-allowed border border-white/12 text-slate-200 font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer`}
            >
              <ShieldAlert className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">Retirarse</span>
              {hotkeysOn && !compactLandscape && (
                <kbd className="hidden sm:inline-block px-1 py-0.5 rounded bg-black/45 border border-white/10 font-mono text-[9px] text-slate-400 leading-none">
                  {foldKey}
                </kbd>
              )}
            </motion.button>
          </GameTooltip>

          <GameTooltip
            title={toCall === 0 ? `Pasar (${callKey})` : `Igualar (${callKey})`}
            content={
              toCall === 0
                ? 'Cedes la acción sin añadir más puntos.'
                : `Igualas agregando ${Math.min(toCall, humanSeat?.points ?? 0)} pts al bote.`
            }
            side="top"
            className="block"
          >
            <motion.button
              type="button"
              disabled={!isHumanTurn}
              whileHover={isHumanTurn ? { y: -1 } : undefined}
              whileTap={isHumanTurn ? { scale: 0.96 } : undefined}
              onClick={() => performHumanAction(toCall === 0 ? 'check' : 'call')}
              className={`w-full ${
                compactLandscape ? 'h-6 text-[10px] px-1.5' : 'h-8 text-[11px] px-2'
              } rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 disabled:opacity-45 disabled:cursor-not-allowed border border-emerald-500/40 text-emerald-300 font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer`}
            >
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {toCall === 0 ? 'Pasar' : `Igualar ${Math.min(toCall, humanSeat?.points ?? 0)}`}
              </span>
              {hotkeysOn && !compactLandscape && (
                <kbd className="hidden sm:inline-block px-1 py-0.5 rounded bg-black/45 border border-emerald-400/25 font-mono text-[9px] text-emerald-200 leading-none">
                  {callKey}
                </kbd>
              )}
            </motion.button>
          </GameTooltip>

          <GameTooltip
            title={raiseTarget >= rawStackCap ? `Todo al Bote (${raiseKey})` : `Confirmar Apuesta (${raiseKey})`}
            content="Envía al bote la cantidad de puntos seleccionada."
            side="top"
            align="right"
            className="block"
          >
            <motion.button
              type="button"
              disabled={!isHumanTurn || !canRaise}
              whileHover={isHumanTurn && canRaise ? { y: -1 } : undefined}
              whileTap={isHumanTurn && canRaise ? { scale: 0.96 } : undefined}
              onClick={() =>
                performHumanAction(raiseTarget >= rawStackCap ? 'allin' : 'raise', raiseTarget)
              }
              className={`w-full ${
                compactLandscape ? 'h-6 text-[10px] px-1.5' : 'h-8 text-[11px] px-2'
              } rounded-lg bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold shadow-[0_8px_20px_rgba(225,29,72,0.4)] transition-all flex items-center justify-center gap-1 cursor-pointer`}
            >
              <ArrowUpRight className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {raiseTarget >= rawStackCap
                  ? `All-In ${rawStackCap}`
                  : gameState.highestBet === 0
                    ? `Apostar ${raiseTarget}`
                    : `Subir ${raiseTarget}`}
              </span>
              {hotkeysOn && !compactLandscape && (
                <kbd className="hidden sm:inline-block px-1 py-0.5 rounded bg-black/30 border border-white/25 font-mono text-[9px] text-white leading-none">
                  {raiseKey}
                </kbd>
              )}
            </motion.button>
          </GameTooltip>
        </div>
      )}
    </div>
  );
};
