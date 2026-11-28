import React from 'react';
import { Share2, Flame, Trophy, Clock, Swords, Sparkles, Crown, Users } from 'lucide-react';

export const RecentMatches = ({ matches = [], onShareMatch, onSelectPlayer, players = [] }) => {
  const getPlayer = (id) => players.find(p => p.id === id);

  return (
    <div className="space-y-3">
      
      {/* Feed Header */}
      <div className="flex items-center justify-between px-1 pb-1">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-emerald-400/10 text-emerald-400 border border-emerald-400/20">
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

      {/* Match Cards List — each match is its own card */}
      {matches.map((match) => {
        const isHomeWinner = match.home_score > match.away_score;
        const isAwayWinner = match.away_score > match.home_score;
        const isDraw = match.home_score === match.away_score;
        const winnerScore = Math.max(match.home_score, match.away_score);
        const isTens = match.is_tens || (!isDraw && winnerScore >= 10);

        const dateObj = match.created_at?.toMillis 
          ? new Date(match.created_at.toMillis()) 
          : new Date(match.created_at || Date.now());

        const timeFormatted = dateObj.toLocaleDateString('ar-EG-u-nu-latn', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });

        // Winner always on the right (RTL start), regardless of home/away.
        // In RTL the first DOM child renders at the right.
        const homeSide = {
          playerId: match.home_player_id,
          name: match.home_player_name,
          team: match.home_team_detected,
          score: match.home_score,
          isWinner: isHomeWinner
        };
        const awaySide = {
          playerId: match.away_player_id,
          name: match.away_player_name,
          team: match.away_team_detected,
          score: match.away_score,
          isWinner: isAwayWinner
        };
        const firstSide = isAwayWinner ? awaySide : homeSide;
        const secondSide = isAwayWinner ? homeSide : awaySide;

        const renderSide = (side, alignEnd) => {
          const sidePlayer = getPlayer(side.playerId);
          return (
            <div 
              onClick={() => {
                if (sidePlayer) onSelectPlayer(sidePlayer);
              }}
              className={`col-span-3 flex items-center gap-2 cursor-pointer group ${alignEnd ? 'justify-end text-left' : ''}`}
            >
              {!alignEnd && (
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                  side.isWinner 
                    ? 'bg-amber-400/10 text-amber-300 border border-amber-400/20' 
                    : 'bg-white/[0.04] text-slate-400'
                }`}>
                  {side.isWinner ? <Crown className="w-4 h-4" /> : (sidePlayer?.avatar || '⚽')}
                </div>
              )}
              <div className={`flex flex-col min-w-0 ${alignEnd ? 'text-left' : ''}`}>
                <span className={`text-xs sm:text-sm font-bold truncate group-hover:text-amber-300 transition ${
                  side.isWinner ? 'text-amber-300 font-black' : 'text-slate-200'
                }`}>
                  {side.name}
                </span>
                <span className="text-[10px] text-slate-400 truncate">
                  {side.team}
                </span>
              </div>
              {alignEnd && (
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                  side.isWinner 
                    ? 'bg-amber-400/10 text-amber-300 border border-amber-400/20' 
                    : 'bg-white/[0.04] text-slate-400'
                }`}>
                  {side.isWinner ? <Crown className="w-4 h-4" /> : (sidePlayer?.avatar || '⚽')}
                </div>
              )}
            </div>
          );
        };

        return (
          <div 
            key={match.id} 
            className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 sm:p-4 flex flex-col gap-2.5"
          >
            
            {/* Top Meta: Date + Badges + Share Button */}
            <div className="flex items-center justify-between text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-slate-400">{timeFormatted}</span>
                <span className="px-1.5 py-0.5 rounded bg-white/[0.04] text-[10px] text-slate-300 font-bold">
                  موسم {match.season || 1}
                </span>
                {match.match_type === '2vs2' && (
                  <span className="px-1.5 py-0.5 rounded bg-purple-400/10 text-purple-300 text-[10px] font-black border border-purple-400/20 flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    <span>2vs2 مالتي</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {/* Tens Badge */}
                {isTens && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400/10 text-amber-300 border border-amber-400/20">
                    <span>تعشير (+2 نقط)</span>
                  </span>
                )}

                {/* Streak Broken Badge */}
                {match.streak_broken && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-400/10 text-rose-300 border border-rose-400/20">
                    <Flame className="w-3 h-3 text-rose-300" />
                    <span>كسر السلسلة!</span>
                  </span>
                )}

                <button
                  onClick={() => onShareMatch(match)}
                  className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-400 hover:text-emerald-400 border border-white/10 active:scale-95 transition"
                  title="مشاركة في جروب الواتساب"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Match Players & Score — winner first (right in RTL) */}
            <div className="grid grid-cols-7 items-center gap-2">
              
              {/* First Side (winner, or home on a draw) */}
              {renderSide(firstSide, false)}

              {/* Score Digits */}
              <div className="col-span-1 flex flex-col items-center justify-center">
                <div className="flex items-center justify-center gap-1 font-changa text-lg sm:text-2xl font-black">
                  <span className={firstSide.isWinner ? 'text-amber-300' : 'text-slate-200'}>
                    {firstSide.score}
                  </span>
                  <span className="text-slate-600 text-xs sm:text-sm">:</span>
                  <span className={secondSide.isWinner ? 'text-amber-300' : 'text-slate-200'}>
                    {secondSide.score}
                  </span>
                </div>
              </div>

              {/* Second Side */}
              {renderSide(secondSide, true)}

            </div>

            {/* Trolling Message Banner for 10+ Goals */}
            {isTens && match.trolling_message && (
              <div className="mt-1 p-2.5 rounded-xl bg-amber-400/[0.06] border border-amber-400/20 text-xs font-bold text-amber-300">
                <span className="italic leading-relaxed">{match.trolling_message}</span>
              </div>
            )}

          </div>
        );
      })}

      {matches.length === 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/10 py-10 text-center text-slate-400 text-xs">
          لا توجد ماتشات مسجلة بعد. صوّر أول ماتش وابدأ المنافسة!
        </div>
      )}

    </div>
  );
};
