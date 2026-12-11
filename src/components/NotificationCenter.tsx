import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';

export const NotificationCenter: React.FC = () => {
  const { notifications, dismissNotification } = usePokerApp();

  if (notifications.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-11 sm:top-16 right-3 sm:right-4 z-50 flex flex-col gap-2 w-[min(22rem,calc(100%-1.5rem))]"
    >
      {notifications.map((n) => {
        const icon =
          n.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : n.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          );

        return (
          <div
            key={n.id}
            className="pointer-events-auto flex items-start justify-between gap-3 rounded-xl bg-[#12151E]/95 border border-white/15 px-3.5 py-3 shadow-2xl transition-all duration-200"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {icon}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{n.title}</p>
                <p className="text-xs text-slate-300 mt-0.5 leading-snug">{n.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissNotification(n.id)}
              aria-label="Cerrar notificación"
              className="p-1 text-slate-400 hover:text-white rounded-md transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
