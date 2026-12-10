import React, { useState } from 'react';
import { BookText, Plus, Trash2, WifiOff } from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { JournalEntry, PokerGameVariant, TableMode } from '../types/poker';
import { VARIANT_LABELS } from '../utils/pokerEngine';

export const OfflineJournal: React.FC = () => {
  const { journalEntries, addJournalEntry, deleteJournalEntry } = usePokerApp();
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [variant, setVariant] = useState<PokerGameVariant>('texas_holdem');
  const [mode, setMode] = useState<TableMode>('mesa_libre');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [pointsDelta, setPointsDelta] = useState(1200);
  const [mood, setMood] = useState<JournalEntry['mood']>('Enfocado');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addJournalEntry({
      date: new Date().toISOString().slice(0, 10),
      title: title.trim() || 'Sesión de Práctica',
      variant,
      mode,
      durationMinutes,
      pointsDelta,
      mood,
      notes: notes.trim() || 'Sin notas adicionales.',
    });
    setTitle('');
    setNotes('');
    setShowForm(false);
  };

  return (
    <div className="rounded-2xl luxury-card border border-white/10 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
            <BookText className="w-4 h-4 text-[#E2BD6C]" />
            <span>Diario de Sesiones (Offline-First)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
            <WifiOff className="w-3 h-3 text-emerald-400" />
            <span>Almacenado localmente para funcionar incluso sin conexión en torneos en vivo.</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showForm ? 'Cerrar' : 'Nueva Nota'}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-[#0A0C10] border border-[#E2BD6C]/30 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título de la sesión..."
              className="sm:col-span-2 rounded-lg bg-[#12151E] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#E2BD6C] focus:outline-none"
            />
            <select
              value={mood}
              onChange={(e) => setMood(e.target.value as JournalEntry['mood'])}
              className="rounded-lg bg-[#12151E] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#E2BD6C] focus:outline-none"
            >
              <option value="Enfocado">Estado: Enfocado</option>
              <option value="Paciente">Estado: Paciente</option>
              <option value="Agresivo">Estado: Agresivo</option>
              <option value="Tilt Controlado">Estado: Tilt Controlado</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value as PokerGameVariant)}
              className="rounded-lg bg-[#12151E] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#E2BD6C] focus:outline-none"
            >
              <option value="texas_holdem">Texas Hold’em</option>
              <option value="omaha">Omaha</option>
              <option value="short_deck">Short Deck 6+</option>
              <option value="pineapple">Pineapple</option>
            </select>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as TableMode)}
              className="rounded-lg bg-[#12151E] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#E2BD6C] focus:outline-none"
            >
              <option value="mesa_libre">Mesa Libre</option>
              <option value="fast_fold">Fast-Fold Zoom</option>
              <option value="torneo">Torneo</option>
              <option value="spin_go">Spin & Go</option>
            </select>
            <input
              type="number"
              min={5}
              max={600}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              placeholder="Minutos"
              className="rounded-lg bg-[#12151E] border border-white/10 px-3 py-2 text-xs text-white font-mono focus:border-[#E2BD6C] focus:outline-none"
            />
            <input
              type="number"
              step={50}
              value={pointsDelta}
              onChange={(e) => setPointsDelta(Number(e.target.value))}
              placeholder="Balance pts"
              className="rounded-lg bg-[#12151E] border border-white/10 px-3 py-2 text-xs text-white font-mono focus:border-[#E2BD6C] focus:outline-none"
            />
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Aprendizajes clave, lecturas sobre rivales o ajustes de rango..."
            className="w-full rounded-lg bg-[#12151E] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#E2BD6C] focus:outline-none"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
            >
              Guardar en Diario
            </button>
          </div>
        </form>
      )}

      <div className="space-y-2.5">
        {journalEntries.map((entry) => (
          <div
            key={entry.id}
            className="rounded-xl bg-[#0B0D12] border border-white/10 p-3.5 flex flex-col gap-1.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-white">{entry.title}</h3>
                <p className="text-[11px] text-slate-400">
                  {entry.date} · {VARIANT_LABELS[entry.variant]} · {entry.durationMinutes} min ·{' '}
                  <span className="text-[#E2BD6C]">{entry.mood}</span>
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    entry.pointsDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {entry.pointsDelta >= 0 ? '+' : ''}
                  {entry.pointsDelta.toLocaleString('es-ES')} pts
                </span>
                <button
                  type="button"
                  onClick={() => deleteJournalEntry(entry.id)}
                  aria-label="Eliminar nota"
                  className="text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{entry.notes}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
