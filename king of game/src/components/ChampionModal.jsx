import React, { useState } from 'react';
import { Trophy, X, Award } from 'lucide-react';

/**
 * Champion celebration modal: shown when a player reaches the season
 * target points first. Offers one-tap season archive (crowns the champion
 * and starts the next season) or dismissing the celebration for later.
 */
export const ChampionModal = ({
  champion,
  seasonNumber = 1,
  targetPoints = 30,
  onArchive,
  onClose
}) => {
  const [busy, setBusy] = useState(false);

  if (!champion) return null;

  const gd = (champion.gf || 0) - (champion.ga || 0);

  const handleArchive = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onArchive?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto font-cairo">
      <div className="relative w-full max-w-md rounded-3xl bg-slate-900 border-2 border-amber-500/40 shadow-2xl p-5 my-8 text-center">

        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 left-3 p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-amber-500 to-yellow-300 flex items-center justify-center mx-auto mb-3 shadow-lg shadow-amber-500/30">
          <Trophy className="w-8 h-8 text-slate-950" />
        </div>

        <h3 className="text-xl font-black text-white mb-1">
          بطل السيزون! 👑
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          الموسم رقم {seasonNumber} اتحسم — أول واحد وصل لـ {targetPoints} نقطة
        </p>

        <div className="flex items-center justify-center gap-2 mb-4">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl font-bold shadow-inner shrink-0"
            style={{ backgroundColor: `${champion.color || '#f59e0b'}20`, color: champion.color || '#f59e0b' }}
          >
            {champion.avatar || '👑'}
          </div>
          <div className="text-right">
            <p className="font-black text-lg text-amber-300 leading-tight">
              {champion.name}
            </p>
            <p className="text-[11px] text-slate-400">
              {champion.teams?.[0] || ''}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-5">
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 py-2">
            <p className="text-lg font-black text-amber-300">{champion.points || 0}</p>
            <p className="text-[10px] text-slate-400">نقطة</p>
          </div>
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 py-2">
            <p className="text-lg font-black text-slate-100">{champion.tens || 0} 🔟</p>
            <p className="text-[10px] text-slate-400">تعشير</p>
          </div>
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 py-2">
            <p className="text-lg font-black text-slate-100">{gd > 0 ? `+${gd}` : gd}</p>
            <p className="text-[10px] text-slate-400">فرق أهداف</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleArchive}
          disabled={busy}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 font-black text-sm active:scale-95 transition disabled:opacity-60 mb-2 flex items-center justify-center gap-2"
        >
          <Award className="w-4 h-4" />
          {busy ? 'جاري الأرشفة...' : 'تتويج وأرشفة السيزون وبدء موسم جديد 🏆'}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-sm hover:bg-slate-700 transition"
        >
          إغلاق (الاحتفال لاحقاً)
        </button>

      </div>
    </div>
  );
};
