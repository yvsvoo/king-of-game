import React from 'react';
import { Crown, Flame, Zap, Snowflake, ChevronLeft, Award } from 'lucide-react';
import { sortPlayersStandings, getPlayerModeStats } from '../services/firebase';

export const StandingsTable = ({ players = [], onSelectPlayer, currentPlayerId, mode = '1vs1' }) => {
  // Sort strictly: Points DESC -> Tens DESC -> GD DESC -> GF DESC (for this mode)
  const sortedPlayers = sortPlayersStandings(players, mode);

  const renderStreakBadge = (streak) => {
    if (!streak || streak === 0) return null;

    if (streak >= 5) {
      return (
        <span 
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-yellow-300 border border-yellow-500/40 shadow-sm animate-pulse"
          title={`سلسلة انتصارات أسطورية: ${streak} ماتشات متتالية!`}
        >
          <Zap className="w-3 h-3 text-yellow-300 fill-yellow-300" />
          <span>{streak}</span>
        </span>
      );
    }

    if (streak >= 3) {
      return (
        <span 
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-orange-500/15 text-orange-400 border border-orange-500/30"
          title={`سلسلة انتصارات مشتعلة: ${streak} ماتشات متتالية`}
        >
          <Flame className="w-3 h-3 text-orange-500 fill-orange-500" />
          <span>{streak}</span>
        </span>
      );
    }

    if (streak <= -3) {
      return (
        <span 
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-sky-500/15 text-sky-400 border border-sky-500/30"
          title={`سلسلة هزائم مجمدة: ${Math.abs(streak)} ماتشات متتالية`}
        >
          <Snowflake className="w-3 h-3 text-sky-400" />
          <span>{Math.abs(streak)}</span>
        </span>
      );
    }

    return null;
  };

  return (
    <div className="rounded-2xl bg-slate-900/80 backdrop-blur-md border border-slate-800/90 shadow-2xl overflow-hidden mb-6">
      
      {/* Table Header / Title */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800/80 bg-slate-950/40">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/20">
            <Crown className="w-4 h-4 animate-crown-glow" />
          </div>
          <div>
            <h3 className="font-black text-sm sm:text-base text-white tracking-tight">
              جدول ترتيب الدوري {mode === '2vs2' ? '— مالتي 👥' : '— فردي ⚽'}
            </h3>
            <span className="text-[10px] text-slate-400 block -mt-0.5">
              الفوز: نقطة • التعشير (10+ أهداف): نقطتان 🔟
            </span>
          </div>
        </div>
        <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
          الترتيب بالنقاط ثم التعشير ثم فارق الأهداف
        </span>
      </div>

      {/* Table Responsive Wrapper */}
      <div className="overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="border-b border-slate-800/80 bg-slate-950/70 text-[11px] font-bold text-slate-400 select-none">
              <th className="py-2.5 px-2.5 text-center w-9">#</th>
              <th className="py-2.5 px-3 text-right">اللاعب</th>
              <th className="py-2.5 px-2 text-center" title="لعب">لعب</th>
              <th className="py-2.5 px-2 text-center text-emerald-400" title="فوز">ف</th>
              <th className="py-2.5 px-2 text-center text-rose-400" title="خسارة">خ</th>
              <th className="py-2.5 px-2 text-center text-amber-400 font-black" title="التعشير (أهداف 10+)">🔟</th>
              <th className="py-2.5 px-2 text-center" title="فارق الأهداف">فرق</th>
              <th className="py-2.5 px-3 text-center text-amber-300 font-black text-xs sm:text-sm" title="النقاط">نقط</th>
              <th className="py-2.5 px-2 text-center w-5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/40 text-xs sm:text-sm">
            {sortedPlayers.map((player, index) => {
              const rank = index + 1;
              const isKing = rank === 1;
              const isCurrentMe = player.id === currentPlayerId;
              // Per-mode stats (فردي / مالتي) — falls back to combined stats
              // when the per-mode fields don't exist yet.
              const s = getPlayerModeStats(player, mode);
              const gd = (s.gf || 0) - (s.ga || 0);
              const streak = s.current_streak || 0;
              const isHighStreak = streak >= 5;

              return (
                <tr
                  key={player.id}
                  onClick={() => onSelectPlayer(player)}
                  className={`group cursor-pointer transition-all ${
                    isKing
                      ? 'bg-gradient-to-r from-amber-500/[0.12] via-slate-900/60 to-transparent hover:from-amber-500/[0.18]'
                      : isCurrentMe
                      ? 'bg-blue-500/[0.08] hover:bg-blue-500/[0.14]'
                      : 'hover:bg-slate-800/50'
                  } ${isHighStreak ? 'ring-1 ring-inset ring-amber-400/40 shadow-[0_0_15px_rgba(245,158,11,0.1)]' : ''}`}
                >
                  
                  {/* Rank Column */}
                  <td className="py-3 px-2.5 text-center font-black">
                    {isKing ? (
                      <div className="flex items-center justify-center">
                        <span className="relative flex items-center justify-center w-6 h-6 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 text-slate-950 text-xs shadow-md shadow-amber-500/30">
                          👑
                        </span>
                      </div>
                    ) : (
                      <span className={`text-xs ${
                        rank <= 3 ? 'text-amber-400 font-extrabold' : 'text-slate-500'
                      }`}>
                        {rank}
                      </span>
                    )}
                  </td>

                  {/* Player Info + Streak Badge */}
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-sm font-bold shadow-inner shrink-0"
                        style={{ backgroundColor: `${player.color || '#3b82f6'}20`, color: player.color || '#3b82f6' }}
                      >
                        {player.avatar || '⚽'}
                      </div>
                      
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`font-black truncate text-xs sm:text-sm ${
                            isKing 
                              ? 'text-amber-300' 
                              : isCurrentMe 
                              ? 'text-blue-300 font-extrabold' 
                              : 'text-slate-100'
                          }`}>
                            {player.name}
                          </span>
                          
                          {/* Current King Tag */}
                          {isKing && (
                            <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 shrink-0 shadow-sm">
                              كينج اوف جيم 👑
                            </span>
                          )}

                          {/* Streak Badge */}
                          {renderStreakBadge(streak)}
                        </div>

                        {/* Preferred Teams */}
                        {player.teams && player.teams.length > 0 && (
                          <span className="text-[10px] text-slate-400 truncate max-w-[130px] sm:max-w-[180px]">
                            {player.teams[0]}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Played (لعب) */}
                  <td className="py-3 px-2 text-center text-xs font-semibold text-slate-300">
                    {s.played || 0}
                  </td>

                  {/* Won (ف) */}
                  <td className="py-3 px-2 text-center text-xs font-bold text-emerald-400">
                    {s.won || 0}
                  </td>

                  {/* Lost (خ) */}
                  <td className="py-3 px-2 text-center text-xs font-medium text-rose-400">
                    {s.lost || 0}
                  </td>

                  {/* Tens / التعشير count (🔟) */}
                  <td className="py-3 px-2 text-center">
                    {(s.tens || 0) > 0 ? (
                      <span className="inline-block px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-black text-xs border border-amber-500/30">
                        {s.tens}
                      </span>
                    ) : (
                      <span className="text-slate-600 text-xs">-</span>
                    )}
                  </td>

                  {/* Goal Difference (فرق) */}
                  <td className={`py-3 px-2 text-center text-xs font-bold ${
                    gd > 0 ? 'text-emerald-400' : gd < 0 ? 'text-rose-400' : 'text-slate-400'
                  }`}>
                    {gd > 0 ? `+${gd}` : gd}
                  </td>

                  {/* Points (نقط) */}
                  <td className="py-3 px-3 text-center">
                    <span className="inline-block px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-300 font-black text-xs sm:text-sm border border-amber-500/30 shadow-inner">
                      {s.points || 0}
                    </span>
                  </td>

                  {/* Arrow Indicator */}
                  <td className="py-3 px-2 text-center">
                    <ChevronLeft className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-300 transition" />
                  </td>

                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {players.length === 0 && (
        <div className="py-12 text-center text-slate-400 text-xs">
          لا يوجد لاعبين مسجلين بعد. افتح لوحة الأدمن لإضافة أصدقائك!
        </div>
      )}

    </div>
  );
};
