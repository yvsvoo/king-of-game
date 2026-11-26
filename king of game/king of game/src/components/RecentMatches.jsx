import React from 'react';
import { Share2, Flame, Trophy, Clock, Swords, Sparkles } from 'lucide-react';

export const RecentMatches = ({ matches = [], onShareMatch, onSelectPlayer, players = [] }) => {
  const getPlayer = (id) => players.find(p => p.id === id);

  return (
    <div className="rounded-2xl bg-slate-900/80 backdrop-blur-md border border-slate-800/90 shadow-2xl overflow-hidden mb-8">
      
      {/* Feed Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800/80 bg-slate-950/40">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
            <Clock className="w-4 h-4" />
          </div>
          <h3 className="font-black text-sm sm:text-base text-white tracking-tight">
            سجل آخر الماتشات
          </h3>
        </div>
        <span className="text-xs text-slate-400">
          إجمالي {matches.length} ماتش
        </span>
      </div>

      {/* Match Cards List */}
      <div className="divide-y divide-slate-800/50">
        {matches.map((match) => {
          const isHomeWinner = match.home_score > match.away_score;
          const isAwayWinner = match.away_score > match.home_score;
          const isDraw = match.home_score === match.away_score;
          const winnerScore = Math.max(match.home_score, match.away_score);
          const isTens = match.is_tens || (!isDraw && winnerScore >= 10);

          const dateObj = match.created_at?.toMillis 
            ? new Date(match.created_at.toMillis()) 
            : new Date(match.created_at || Date.now());

          const timeFormatted = dateObj.toLocaleDateString('ar-EG', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          });

          return (
            <div 
              key={match.id} 
              className="p-3.5 sm:p-4 hover:bg-slate-800/40 transition-colors flex flex-col gap-2.5"
            >
              
              {/* Top Meta: Date + Badges + Share Button */}
              <div className="flex items-center justify-between text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-400">{timeFormatted}</span>
                  <span className="px-1.5 py-0.2 rounded bg-slate-800 text-[10px] text-slate-300 font-bold">
                    موسم {match.season || 1}
                  </span>
                  {match.match_type === '2vs2' && (
                    <span className="px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 text-[10px] font-black border border-purple-500/40 flex items-center gap-1">
                      <span>👥 2vs2 مالتي</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* Tens Badge */}
                  {isTens && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm animate-pulse">
                      <span>🔟 تعشير (+2 نقط)</span>
                    </span>
                  )}

                  {/* Streak Broken Badge */}
                  {match.streak_broken && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/40">
                      <Flame className="w-3 h-3 text-rose-400" />
                      <span>كسر السلسلة!</span>
                    </span>
                  )}

                  <button
                    onClick={() => onShareMatch(match)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-xs font-bold active:scale-95 transition"
                    title="مشاركة في جروب الواتساب"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>مشاركة</span>
                  </button>
                </div>
              </div>

              {/* Match Players & Score */}
              <div className="grid grid-cols-7 items-center gap-2">
                
                {/* Home Player */}
                <div 
                  onClick={() => {
                    const p = getPlayer(match.home_player_id);
                    if (p) onSelectPlayer(p);
                  }}
                  className="col-span-3 flex items-center gap-2 cursor-pointer group"
                >
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                    isHomeWinner 
                      ? 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-400/50' 
                      : 'bg-slate-800 text-slate-400'
                  }`}>
                    {isHomeWinner ? '👑' : '⚽'}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className={`text-xs sm:text-sm font-bold truncate group-hover:text-amber-300 transition ${
                      isHomeWinner ? 'text-amber-300 font-black' : 'text-slate-200'
                    }`}>
                      {match.home_player_name}
                    </span>
                    <span className="text-[10px] text-slate-400 truncate">
                      {match.home_team_detected}
                    </span>
                  </div>
                </div>

                {/* Score Digits */}
                <div className="col-span-1 flex flex-col items-center justify-center">
                  <div className="flex items-center justify-center gap-1 font-changa text-lg sm:text-2xl font-black">
                    <span className={isHomeWinner ? 'text-amber-400' : 'text-slate-200'}>
                      {match.home_score}
                    </span>
                    <span className="text-slate-600 text-xs sm:text-sm">:</span>
                    <span className={isAwayWinner ? 'text-amber-400' : 'text-slate-200'}>
                      {match.away_score}
                    </span>
                  </div>
                </div>

                {/* Away Player */}
                <div 
                  onClick={() => {
                    const p = getPlayer(match.away_player_id);
                    if (p) onSelectPlayer(p);
                  }}
                  className="col-span-3 flex items-center justify-end gap-2 cursor-pointer group text-left"
                >
                  <div className="flex flex-col min-w-0 text-left">
                    <span className={`text-xs sm:text-sm font-bold truncate group-hover:text-amber-300 transition ${
                      isAwayWinner ? 'text-amber-300 font-black' : 'text-slate-200'
                    }`}>
                      {match.away_player_name}
                    </span>
                    <span className="text-[10px] text-slate-400 truncate">
                      {match.away_team_detected}
                    </span>
                  </div>
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                    isAwayWinner 
                      ? 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-400/50' 
                      : 'bg-slate-800 text-slate-400'
                  }`}>
                    {isAwayWinner ? '👑' : '🎮'}
                  </div>
                </div>

              </div>

              {/* Trolling Message Banner for 10+ Goals */}
              {isTens && match.trolling_message && (
                <div className="mt-1 p-2.5 rounded-xl bg-gradient-to-r from-amber-500/10 via-slate-900 to-amber-500/5 border border-amber-500/20 text-xs font-bold text-amber-300 flex items-center gap-2">
                  <span className="text-base">💀</span>
                  <span className="italic leading-relaxed">{match.trolling_message}</span>
                </div>
              )}

            </div>
          );
        })}

        {matches.length === 0 && (
          <div className="py-10 text-center text-slate-400 text-xs">
            لا توجد ماتشات مسجلة بعد. صوّر أول ماتش وابدأ المنافسة!
          </div>
        )}
      </div>

    </div>
  );
};
