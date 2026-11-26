import React, { forwardRef } from 'react';
import { Crown, Flame, Trophy, Shield, Zap } from 'lucide-react';

export const MatchCardPreview = forwardRef(({ match, topPlayers = [] }, ref) => {
  if (!match) return null;

  const {
    home_player_name,
    away_player_name,
    home_score = 0,
    away_score = 0,
    home_team_detected = 'الذهاب',
    away_team_detected = 'الإياب',
    winner_id,
    streak_broken,
    is_tens,
    trolling_message,
    season = 1,
    created_at
  } = match;

  const isHomeWinner = home_score > away_score;
  const isAwayWinner = away_score > home_score;
  const isDraw = home_score === away_score;
  const winnerScore = Math.max(home_score, away_score);
  const isTensMatch = is_tens || (!isDraw && winnerScore >= 10);

  const formattedDate = created_at
    ? new Date(created_at?.toMillis ? created_at.toMillis() : created_at).toLocaleDateString('ar-EG', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : 'الآن';

  // Take top 3 players
  const top3 = topPlayers.slice(0, 3);

  return (
    <div
      ref={ref}
      dir="rtl"
      className="relative w-full max-w-[500px] overflow-hidden rounded-3xl bg-gradient-to-b from-slate-900 via-slate-950 to-black border-2 border-amber-500/40 p-5 sm:p-6 text-white shadow-2xl font-cairo"
      style={{
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8), 0 0 30px rgba(245, 158, 11, 0.15)'
      }}
    >
      {/* Background Graphic Accents */}
      <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-amber-500/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />

      {/* Top Header Branding */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3 mb-3.5">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-300 p-0.5 flex items-center justify-center shadow-md shadow-amber-500/30">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
              <Crown className="w-5 h-5 text-amber-400" />
            </div>
          </div>
          <div>
            <span className="text-lg font-black tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400">
              👑 كينج اوف جيم
            </span>
            <span className="text-[10px] block text-slate-400 font-semibold">
              دوري أصدقاء البلايستيشن والإي فوتبول
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">
            الموسم {season}
          </span>
          <span className="text-[10px] text-slate-400 mt-0.5 font-mono">
            {formattedDate}
          </span>
        </div>
      </div>

      {/* 10+ Goals Trolling Banner */}
      {isTensMatch && (
        <div className="mb-3 p-3 rounded-2xl bg-gradient-to-r from-amber-500/25 via-yellow-500/15 to-amber-500/25 border border-amber-500/50 shadow-md text-center">
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black mb-1">
            <span>🔟 تعشير رسمي (+2 نقط)</span>
          </div>
          <p className="text-xs sm:text-sm font-black text-amber-300 italic leading-snug">
            "{trolling_message || 'تم التعشير بنجاح! اركن الدراع على جنب 🎮💀'}"
          </p>
        </div>
      )}

      {/* Streak Status Badge */}
      {streak_broken ? (
        <div className="mb-3 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-gradient-to-r from-rose-600/30 via-red-500/30 to-rose-600/30 border border-rose-500/60 text-rose-200 text-xs font-black">
          <Flame className="w-4 h-4 text-rose-400 fill-rose-400 animate-pulse" />
          <span>😱 كاسر الاستريك! وقف سلسلة الانتصارات وجاب أجله! 🔥❄️</span>
        </div>
      ) : isHomeWinner || isAwayWinner ? (
        <div className="mb-3 flex items-center justify-center gap-1.5 py-1 px-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-bold">
          <Zap className="w-3.5 h-3.5 text-amber-400" />
          <span>
            {isHomeWinner ? home_player_name : away_player_name} يحصد {isTensMatch ? 'نقطتين (تعشير 🔟)' : 'نقطة الفوز'}! 👑
          </span>
        </div>
      ) : (
        <div className="mb-3 flex items-center justify-center gap-1.5 py-1 px-3 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-300 text-xs font-bold">
          <span>⚖️ تعادل متكافئ على البلايستيشن</span>
        </div>
      )}

      {/* Main Score Display */}
      <div className="grid grid-cols-7 items-center gap-2 my-2 py-3 px-2 rounded-2xl bg-slate-900/80 border border-slate-800/80">
        
        {/* Home Player & Team */}
        <div className="col-span-3 flex flex-col items-center text-center">
          <div className={`relative w-12 h-12 rounded-2xl flex items-center justify-center text-2xl font-black mb-1.5 shadow-lg ${
            isHomeWinner 
              ? 'bg-gradient-to-tr from-amber-500 to-yellow-400 text-slate-950 ring-2 ring-amber-300' 
              : 'bg-slate-800 text-slate-300 border border-slate-700'
          }`}>
            {isHomeWinner && (
              <span className="absolute -top-3 text-sm">👑</span>
            )}
            ⚽
          </div>
          <span className={`text-sm font-black truncate max-w-[120px] ${
            isHomeWinner ? 'text-amber-300' : 'text-slate-200'
          }`}>
            {home_player_name}
          </span>
          <span className="text-[10px] text-slate-400 font-semibold truncate max-w-[120px]">
            {home_team_detected}
          </span>
        </div>

        {/* Score Digits */}
        <div className="col-span-1 flex flex-col items-center justify-center">
          <div className="flex items-center justify-center gap-1 font-changa text-2xl sm:text-3xl font-black tracking-wider">
            <span className={isHomeWinner ? 'text-amber-400' : 'text-slate-200'}>
              {home_score}
            </span>
            <span className="text-slate-600 text-xl">:</span>
            <span className={isAwayWinner ? 'text-amber-400' : 'text-slate-200'}>
              {away_score}
            </span>
          </div>
          <span className="text-[9px] font-black uppercase text-slate-500 mt-0.5">
            {isDraw ? 'تعادل' : 'نتيجة نهائية'}
          </span>
        </div>

        {/* Away Player & Team */}
        <div className="col-span-3 flex flex-col items-center text-center">
          <div className={`relative w-12 h-12 rounded-2xl flex items-center justify-center text-2xl font-black mb-1.5 shadow-lg ${
            isAwayWinner 
              ? 'bg-gradient-to-tr from-amber-500 to-yellow-400 text-slate-950 ring-2 ring-amber-300' 
              : 'bg-slate-800 text-slate-300 border border-slate-700'
          }`}>
            {isAwayWinner && (
              <span className="absolute -top-3 text-sm">👑</span>
            )}
            🎮
          </div>
          <span className={`text-sm font-black truncate max-w-[120px] ${
            isAwayWinner ? 'text-amber-300' : 'text-slate-200'
          }`}>
            {away_player_name}
          </span>
          <span className="text-[10px] text-slate-400 font-semibold truncate max-w-[120px]">
            {away_team_detected}
          </span>
        </div>

      </div>

      {/* Top 3 in League Mini-Standings */}
      {top3.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-slate-800/80">
          <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 mb-1.5">
            <span className="flex items-center gap-1 text-amber-400 font-extrabold">
              <Trophy className="w-3.5 h-3.5" />
              <span>توب 3 الدوري (Top 3):</span>
            </span>
            <span className="text-[9px] text-slate-500 font-mono">لايف</span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center">
            {top3.map((p, idx) => (
              <div 
                key={p.id || idx}
                className={`py-1 px-1.5 rounded-xl border text-[11px] ${
                  idx === 0 
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-black' 
                    : 'bg-slate-950/80 border-slate-800 text-slate-300 font-bold'
                }`}
              >
                <div className="flex items-center justify-center gap-0.5">
                  <span>{idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}</span>
                  <span className="truncate max-w-[65px] font-bold">{p.name}</span>
                </div>
                <div className="flex items-center justify-center gap-1 text-[10px] text-amber-400 font-black mt-0.5">
                  <span>{p.points || 0} نقط</span>
                  {(p.tens || 0) > 0 && (
                    <span className="text-[9px] text-amber-300/80">({p.tens}🔟)</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer Branded Tag */}
      <div className="mt-2.5 text-center text-[10px] text-slate-500 font-mono">
        King of Game • 👑 كينج اوف جيم
      </div>

    </div>
  );
});

MatchCardPreview.displayName = 'MatchCardPreview';
