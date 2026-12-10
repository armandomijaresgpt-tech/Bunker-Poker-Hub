import React, { useMemo, useState } from 'react';
import { BarChart3, Flame, Percent, TrendingUp, Trophy } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SessionStatRecord } from '../types/poker';

interface PlayerStatsProps {
  handsPlayed: number;
  winRate: number;
  showdownWinRate: number;
  vpip: number;
  pfr: number;
  af: number;
  currentWinStreak: number;
  bestWinStreak: number;
  pointsHistory: { hand: number; balance: number }[];
  sessionHistory?: SessionStatRecord[];
}

type SessionModeFilter = 'all' | 'cash' | 'tournament';

export const PlayerStats: React.FC<PlayerStatsProps> = ({
  handsPlayed,
  winRate,
  showdownWinRate,
  vpip,
  pfr,
  af,
  currentWinStreak,
  bestWinStreak,
  pointsHistory,
  sessionHistory = [],
}) => {
  const [sessionFilter, setSessionFilter] = useState<SessionModeFilter>('all');

  const chartHistory = useMemo(() => {
    if (pointsHistory.length === 0) {
      return [{ label: 'Inicio', balance: 15000 }];
    }
    return pointsHistory.map((item, idx) => ({
      label: idx === 0 ? 'Inicio' : `M${item.hand}`,
      balance: item.balance,
    }));
  }, [pointsHistory]);

  const percentageData = useMemo(
    () => [
      { metric: 'Manos Ganadas', value: winRate, color: '#10B981' },
      { metric: 'VPIP (Entrada)', value: vpip, color: '#E11D48' },
      { metric: 'PFR (Subida)', value: pfr, color: '#F59E0B' },
      { metric: 'Showdown', value: showdownWinRate, color: '#3B82F6' },
    ],
    [winRate, vpip, pfr, showdownWinRate]
  );

  const filteredSessions = useMemo(() => {
    const base = sessionHistory.filter((s) => {
      if (sessionFilter === 'all') return true;
      const isTour = s.mode === 'torneo' || s.mode === 'spin_go';
      return sessionFilter === 'tournament' ? isTour : !isTour;
    });

    let runningWins = 0;
    return base.map((s) => {
      runningWins += s.handsWon;
      const lost = Math.max(0, s.handsPlayed - s.handsWon);
      const winPct =
        s.handsPlayed > 0 ? Number(((s.handsWon / s.handsPlayed) * 100).toFixed(1)) : 0;
      return {
        ...s,
        handsLost: lost,
        winPct,
        cumulativeWins: runningWins,
        shortLabel: `${s.sessionLabel} (${s.dateLabel})`,
      };
    });
  }, [sessionHistory, sessionFilter]);

  const sessionAggregates = useMemo(() => {
    if (filteredSessions.length === 0) {
      return { totalWins: 0, totalHands: 0, avgWinPct: 0, bestSessionLabel: '—', bestWins: 0 };
    }
    const totalWins = filteredSessions.reduce((acc, s) => acc + s.handsWon, 0);
    const totalHands = filteredSessions.reduce((acc, s) => acc + s.handsPlayed, 0);
    const avgWinPct =
      totalHands > 0 ? Number(((totalWins / totalHands) * 100).toFixed(1)) : 0;
    const best = filteredSessions.reduce(
      (top, cur) => (cur.handsWon > top.handsWon ? cur : top),
      filteredSessions[0]
    );
    return {
      totalWins,
      totalHands,
      avgWinPct,
      bestSessionLabel: best.sessionLabel,
      bestWins: best.handsWon,
    };
  }, [filteredSessions]);

  return (
    <div className="space-y-4">
      {/* KPI Row: Streaks & Hand Percentages */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl luxury-card border border-white/10 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Racha de Victorias</span>
            <Flame className="w-4 h-4 text-[#E2BD6C]" />
          </div>
          <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1.5">
            {currentWinStreak}{' '}
            <span className="text-xs font-sans font-normal text-slate-400">actual</span>
          </p>
          <p className="text-[11px] text-[#E2BD6C] font-mono tabular-nums mt-1">
            Mejor racha: {bestWinStreak} seguidas
          </p>
        </div>

        <div className="rounded-2xl luxury-card border border-white/10 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>% Manos Jugadas (VPIP)</span>
            <Percent className="w-4 h-4 text-rose-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1.5">{vpip}%</p>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-1">
            PFR: {pfr}% · Total: {handsPlayed} manos
          </p>
        </div>

        <div className="rounded-2xl luxury-card border border-white/10 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tasa de Victoria</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-emerald-400 tabular-nums mt-1.5">
            {winRate}%
          </p>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-1">
            Showdown ganado: {showdownWinRate}%
          </p>
        </div>

        <div className="rounded-2xl luxury-card border border-white/10 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Factor de Agresión</span>
            <span className="font-mono text-[11px] text-rose-400 font-semibold">AF</span>
          </div>
          <p className="font-mono text-2xl font-bold text-rose-400 tabular-nums mt-1.5">{af}</p>
          <p className="text-[11px] text-slate-400 mt-1">Ratio apuestas / igualadas</p>
        </div>
      </div>

      {/* Advanced Session Analytics: Manos Ganadas por Sesión (Recharts) */}
      <div className="rounded-2xl luxury-card border border-white/10 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#E2BD6C]" />
              <span>Historial de Manos Ganadas por Sesión</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
              {filteredSessions.length} sesiones · {sessionAggregates.totalWins} manos ganadas de{' '}
              {sessionAggregates.totalHands} ({sessionAggregates.avgWinPct}% promedio)
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090B10] border border-white/10 self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'cash', label: 'Mesas Libres' },
                { id: 'tournament', label: 'Torneos' },
              ] as { id: SessionModeFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSessionFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  sessionFilter === tab.id
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="py-10 text-center rounded-xl bg-[#0B0D13] border border-white/8">
            <Trophy className="w-7 h-7 text-[#E2BD6C]/60 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-200">
              Sin sesiones registradas en esta categoría
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Juega manos en la mesa 3D para construir tu curva analítica por sesión.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Composed Chart: Hands Won vs Lost + Win Rate % Trend */}
            <div className="lg:col-span-7 rounded-xl bg-[#0C0E14] border border-white/8 p-4">
              <div className="flex items-center justify-between mb-3 text-xs">
                <span className="font-semibold text-slate-200">
                  Manos Ganadas vs. Jugadas y Win Rate (%)
                </span>
                <span className="text-[11px] font-mono text-[#E2BD6C] tabular-nums">
                  Mejor: {sessionAggregates.bestSessionLabel} ({sessionAggregates.bestWins} ganadas)
                </span>
              </div>

              <div className="w-full h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={filteredSessions}
                    margin={{ top: 10, right: 6, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="rgba(255,255,255,0.06)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="sessionLabel"
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="hands"
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <YAxis
                      yAxisId="rate"
                      orientation="right"
                      domain={[0, 100]}
                      tick={{ fill: '#E2BD6C', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => `${v}%`}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      contentStyle={{
                        backgroundColor: '#0A0C10',
                        border: '1px solid rgba(226,189,108,0.32)',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                      formatter={(value, name) => {
                        if (name === 'winPct') return [`${Number(value ?? 0)}%`, 'Win Rate'];
                        if (name === 'handsWon') return [Number(value ?? 0), 'Manos Ganadas'];
                        return [Number(value ?? 0), 'Otras Manos'];
                      }}
                      labelFormatter={(label) => {
                        const found = filteredSessions.find((s) => s.sessionLabel === label);
                        return found ? `${found.sessionLabel} · ${found.dateLabel}` : String(label);
                      }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                      formatter={(val) =>
                        val === 'handsWon'
                          ? 'Ganadas'
                          : val === 'handsLost'
                            ? 'No Ganadas'
                            : '% Victoria'
                      }
                    />
                    <Bar
                      yAxisId="hands"
                      dataKey="handsWon"
                      stackId="vol"
                      fill="#10B981"
                      radius={[0, 0, 0, 0]}
                      maxBarSize={36}
                    />
                    <Bar
                      yAxisId="hands"
                      dataKey="handsLost"
                      stackId="vol"
                      fill="#334155"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                    />
                    <Line
                      yAxisId="rate"
                      type="monotone"
                      dataKey="winPct"
                      stroke="#E2BD6C"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#E2BD6C', strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: '#F3D68A' }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Net Session Points Bar Chart */}
            <div className="lg:col-span-5 rounded-xl bg-[#0C0E14] border border-white/8 p-4">
              <div className="flex items-center justify-between mb-3 text-xs">
                <span className="font-semibold text-slate-200">
                  Rendimiento Neto por Sesión (pts)
                </span>
                <span className="text-[11px] font-mono text-slate-400">Balance pts</span>
              </div>

              <div className="w-full h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={filteredSessions}
                    margin={{ top: 10, right: 6, left: -4, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="rgba(255,255,255,0.06)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="dateLabel"
                      tick={{ fill: '#94A3B8', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#94A3B8', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) =>
                        Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v)
                      }
                    />
                    <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      contentStyle={{
                        backgroundColor: '#0A0C10',
                        border: '1px solid rgba(255,255,255,0.14)',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                      formatter={(value) => {
                        const num = Number(value ?? 0);
                        return [
                          `${num >= 0 ? '+' : ''}${num.toLocaleString('es-ES')} pts`,
                          'Neto Sesión',
                        ];
                      }}
                    />
                    <Bar dataKey="netPoints" radius={[6, 6, 6, 6]} maxBarSize={34}>
                      {filteredSessions.map((entry) => (
                        <Cell
                          key={entry.id}
                          fill={entry.netPoints >= 0 ? '#10B981' : '#E11D48'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Existing Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Points History Area Chart */}
        <div className="lg:col-span-7 rounded-2xl luxury-card border border-white/10 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-white">
              Historial de Puntos
            </h3>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {chartHistory.length} puntos de control
            </span>
          </div>

          <div className="w-full h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartHistory} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="pointsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.42} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0A0C10',
                    border: '1px solid rgba(226,189,108,0.28)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                  formatter={(value) => [
                    `${Number(value ?? 0).toLocaleString('es-ES')} pts`,
                    'Reserva',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="balance"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#pointsGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Percentages Bar Chart */}
        <div className="lg:col-span-5 rounded-2xl bg-[#111318] border border-white/10 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-white">
              Porcentaje de Manos y Eficiencia
            </h3>
            <span className="text-xs text-slate-400 font-mono">0% – 100%</span>
          </div>

          <div className="w-full h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={percentageData} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="metric"
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#0D0F14',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                  formatter={(value) => [`${Number(value ?? 0)}%`, 'Porcentaje']}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {percentageData.map((entry) => (
                    <Cell key={entry.metric} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
