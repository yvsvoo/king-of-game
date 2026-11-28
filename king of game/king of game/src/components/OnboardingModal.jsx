import React from 'react';
import { Crown, Sparkles, UserCheck } from 'lucide-react';

export const OnboardingModal = ({ players = [], onSelectUser, onClose, canDismiss = false }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/90 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-md rounded-[28px] bg-slate-900/95 border border-white/10 shadow-2xl p-6 text-center my-8">
        
        {/* Crown Header */}
        <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/10 border border-amber-400/20 mb-4">
          <Crown className="w-8 h-8 text-amber-300" />
        </div>

        <h2 className="text-2xl font-black text-white mb-1">
          أهلاً بيك في كينج اوف جيم!
        </h2>
        <p className="text-sm text-slate-300 font-semibold mb-6">
          إنت مين في أبطال الدوري؟
        </p>

        {/* Players Large Grid Cards */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {players.map((player) => (
            <button
              key={player.id}
              onClick={() => onSelectUser(player)}
              className="group relative flex flex-col items-center p-4 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-amber-400/40 hover:bg-white/[0.05] active:scale-95 transition-all cursor-pointer"
            >
              <div 
                className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl mb-2 shadow-inner group-hover:scale-110 transition duration-300"
                style={{ backgroundColor: `${player.color || '#3b82f6'}20`, color: player.color || '#3b82f6' }}
              >
                {player.avatar || '⚽'}
              </div>
              <span className="font-extrabold text-base text-white group-hover:text-amber-300 transition">
                {player.name}
              </span>
              <span className="text-[11px] text-slate-400 truncate max-w-full mt-0.5">
                {player.teams?.[0] || 'لاعب أساسي'}
              </span>

              {player.points > 0 && (
                <span className="absolute top-2 right-2 text-[10px] font-black px-1.5 py-0.5 rounded-full bg-amber-400/10 text-amber-300 border border-amber-400/20">
                  {player.points} نقطة
                </span>
              )}
            </button>
          ))}
        </div>

        {canDismiss && (
          <button
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-slate-200 underline"
          >
            إغلاق دون تغيير
          </button>
        )}

      </div>
    </div>
  );
};
