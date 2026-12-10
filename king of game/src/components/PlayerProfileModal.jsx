import React from 'react';
import { X, Trophy, Swords, Flame, Snowflake, Shield, Award, Target, TrendingUp, Zap } from 'lucide-react';

export const PlayerProfileModal = ({ 
  player, 
  currentUser, 
  allMatches = [], 
  allPlayers = [],
  champions = [],
  currentSeason = 1,
  onClose,
  onShareMatch
}) => {
  if (!player) return null;

  const isCurrentUser = currentUser?.id === player.id;

  // Only this season's matches count for the profile stats
  const seasonMatches = allMatches.filter(m => (m.season || 1) === Number(currentSeason));

  const winRate = player.played > 0 
    ? Math.round(((player.won || 0) / player.played) * 100) 
    : 0;

  // Max win streak — computed from the season's matches, oldest to newest
  const seasonMatchesChrono = [...seasonMatches].sort((a, b) => {
    const tA = a.created_at?.toMillis ? a.created_at.toMillis() : (a.created_at || 0);
    const tB = b.created_at?.toMillis ? b.created_at.toMillis() : (b.created_at || 0);
    return tA - tB;
  });
  let computedBestStreak = 0;
  let streakRun = 0;
  seasonMatchesChrono.forEach(m => {
    const homeIds = m.home_player_ids || [m.home_player_id, m.home_player_id_2].filter(Boolean);
    const awayIds = m.away_player_ids || [m.away_player_id, m.away_player_id_2].filter(Boolean);
    const iAmHome = homeIds.includes(player.id);
    const iAmAway = awayIds.includes(player.id);
    if (!iAmHome && !iAmAway) return;
    const won = (iAmHome && m.home_score > m.away_score) || (iAmAway && m.away_score > m.home_score);
    if (won) {
      streakRun += 1;
      computedBestStreak = Math.max(computedBestStreak, streakRun);
    } else {
      streakRun = 0;
    }
  });
  // Highest streak ever recorded for this player (matches or stored value)
  const bestStreak = Math.max(computedBestStreak, player.best_streak || 0);

  // Season championships won by this player (hall of fame)
  const myChampionships = (champions || [])
    .filter(c => c.player_id === player.id || (c.player_name && c.player_name === player.name))
    .sort((a, b) => (a.season || 0) - (b.season || 0));

  // Record against every other player this season (1v1 and 2v2)
  const opponentStats = [];
  allPlayers.forEach(opp => {
    if (opp.id === player.id) return;
    let played = 0, wins = 0, losses = 0, draws = 0, gf = 0, ga = 0;
    seasonMatches.forEach(m => {
      const homeIds = m.home_player_ids || [m.home_player_id, m.home_player_id_2].filter(Boolean);
      const awayIds = m.away_player_ids || [m.away_player_id, m.away_player_id_2].filter(Boolean);
      const iAmHome = homeIds.includes(player.id);
      const iAmAway = awayIds.includes(player.id);
      const oppHome = homeIds.includes(opp.id);
      const oppAway = awayIds.includes(opp.id);
      // Count only matches where they faced each other (opposite teams)
      if (!((iAmHome && oppAway) || (iAmAway && oppHome))) return;
      played++;
      const myScore = iAmHome ? m.home_score : m.away_score;
      const oppScore = iAmHome ? m.away_score : m.home_score;
      gf += myScore;
      ga += oppScore;
      if (myScore > oppScore) wins++;
      else if (oppScore > myScore) losses++;
      else draws++;
    });
    if (played > 0) opponentStats.push({ opp, played, wins, losses, draws, gf, ga });
  });
  opponentStats.sort((a, b) => b.played - a.played || b.wins - a.wins);

  // Find player's biggest victory (this season)
  let biggestWin = null;
  let maxGoalDiff = 0;

  seasonMatches.forEach(m => {
    if (m.home_player_id === player.id && m.home_score > m.away_score) {
      const diff = m.home_score - m.away_score;
      if (diff > maxGoalDiff) {
        maxGoalDiff = diff;
        biggestWin = {
          opponent: m.away_player_name,
          score: `${m.home_score} - ${m.away_score}`,
          myTeam: m.home_team_detected,
          oppTeam: m.away_team_detected,
          isTens: m.is_tens || m.home_score >= 10
        };
      }
    } else if (m.away_player_id === player.id && m.away_score > m.home_score) {
      const diff = m.away_score - m.home_score;
      if (diff > maxGoalDiff) {
        maxGoalDiff = diff;
        biggestWin = {
          opponent: m.home_player_name,
          score: `${m.away_score} - ${m.home_score}`,
          myTeam: m.away_team_detected,
          oppTeam: m.home_team_detected,
          isTens: m.is_tens || m.away_score >= 10
        };
      }
    }
  });

  // Head-to-Head against Current User
  let h2hMatches = [];
  let myWins = 0;
  let opponentWins = 0;
  let draws = 0;
  let myGoals = 0;
  let opponentGoals = 0;

  if (currentUser && !isCurrentUser) {
    h2hMatches = seasonMatches.filter(m => 
      (m.home_player_id === currentUser.id && m.away_player_id === player.id) ||
      (m.home_player_id === player.id && m.away_player_id === currentUser.id)
    );

    h2hMatches.forEach(m => {
      const iAmHome = m.home_player_id === currentUser.id;
      const mScore = iAmHome ? m.home_score : m.away_score;
      const oppScore = iAmHome ? m.away_score : m.home_score;

      myGoals += mScore;
      opponentGoals += oppScore;

      if (mScore > oppScore) myWins++;
      else if (oppScore > mScore) opponentWins++;
      else draws++;
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto font-cairo">
      <div className="relative w-full max-w-lg rounded-3xl bg-slate-900 border-2 border-amber-500/40 shadow-2xl p-5 my-8">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-3">
            <div 
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl font-bold shadow-lg"
              style={{ backgroundColor: `${player.color || '#3b82f6'}25`, color: player.color || '#3b82f6' }}
            >
              {player.avatar || '⚽'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-black text-white">
                  {player.name}
                </h3>
                {player.current_streak >= 5 && (
                  <span className="flex items-center gap-0.5 text-xs font-black text-yellow-300 bg-yellow-500/15 px-2 py-0.5 rounded-full border border-yellow-500/30 animate-pulse">
                    <Zap className="w-3 h-3 fill-yellow-300" />
                    <span>{player.current_streak} فوز متتالي</span>
                  </span>
                )}
                {player.current_streak >= 3 && player.current_streak < 5 && (
                  <span className="flex items-center gap-0.5 text-xs font-bold text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded-full border border-orange-500/30">
                    <Flame className="w-3 h-3" />
                    <span>{player.current_streak} فوز متتالي</span>
                  </span>
                )}
                {player.current_streak <= -3 && (
                  <span className="flex items-center gap-0.5 text-xs font-bold text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded-full border border-sky-500/30">
                    <Snowflake className="w-3 h-3" />
                    <span>{Math.abs(player.current_streak)} خسائر متتالية</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {player.teams?.join(' • ') || 'لا توجد فرق مفضلة'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-4 gap-2 mb-4 text-center">
          <div className="p-2.5 rounded-2xl bg-slate-950/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 block mb-0.5">النقاط</span>
            <span className="text-lg font-black text-amber-400">{player.points || 0}</span>
          </div>
          <div className="p-2.5 rounded-2xl bg-slate-950/70 border border-slate-800">
            <span className="text-[10px] text-amber-300 font-bold block mb-0.5">التعشير 🔟</span>
            <span className="text-lg font-black text-amber-300">{player.tens || 0}</span>
          </div>
          <div className="p-2.5 rounded-2xl bg-slate-950/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 block mb-0.5">نسبة الفوز</span>
            <span className="text-lg font-black text-emerald-400">{winRate}%</span>
          </div>
          <div className="p-2.5 rounded-2xl bg-slate-950/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 block mb-0.5">أعلى استريك 🔥</span>
            <span className="text-sm font-black text-yellow-300 mt-1 block">
              🔥 {bestStreak}
            </span>
          </div>
        </div>

        {/* Season Championships (hall of fame) */}
        {myChampionships.length > 0 && (
          <div className="mb-4 p-3 rounded-2xl bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-transparent border border-amber-500/40">
            <div className="flex items-center gap-2 mb-1.5">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span className="text-xs sm:text-sm font-black text-amber-300">
                بطل المواسم 🏆 ×{myChampionships.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {myChampionships.map((c) => (
                <span
                  key={c.season}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 shadow-sm"
                  title={`بطل الموسم ${c.season}${c.points ? ` — ${c.points} نقطة` : ''}`}
                >
                  🏆 الموسم {c.season}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Biggest Win Card */}
        {biggestWin && (
          <div className="mb-4 p-3 rounded-2xl bg-gradient-to-r from-amber-500/10 via-slate-900 to-amber-500/5 border border-amber-500/25 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <span>أكبر فوز له في الدوري</span>
                  {biggestWin.isTens && (
                    <span className="text-[9px] bg-amber-400 text-slate-950 px-1.5 py-0.2 rounded font-black">
                      تعشير 🔟
                    </span>
                  )}
                </span>
                <span className="text-[11px] text-slate-400">على {biggestWin.opponent} ({biggestWin.myTeam})</span>
              </div>
            </div>
            <span className="text-base font-black font-changa text-amber-400 bg-amber-500/20 px-2.5 py-0.5 rounded-xl border border-amber-500/30">
              {biggestWin.score}
            </span>
          </div>
        )}

        {/* Record against every player this season */}
        <div className="mt-4 pt-3 border-t border-slate-800">
          <div className="flex items-center gap-1.5 mb-2.5">
            <Swords className="w-4 h-4 text-amber-400" />
            <h4 className="text-xs sm:text-sm font-black text-slate-200">
              سجله ضد كل لاعب في الموسم ⚔️
            </h4>
          </div>

          {opponentStats.length > 0 ? (
            <div className="space-y-1.5">
              {opponentStats.map(({ opp, played, wins, losses, draws, gf, ga }) => (
                <div
                  key={opp.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                      style={{ backgroundColor: `${opp.color || '#3b82f6'}20`, color: opp.color || '#3b82f6' }}
                    >
                      {opp.avatar || '⚽'}
                    </div>
                    <span className="font-black text-slate-100 truncate">{opp.name}</span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 font-bold">
                    <span className="text-slate-400 font-medium">{played} ماتش</span>
                    <span className="text-emerald-400">كسب {wins}</span>
                    <span className="text-rose-400">خسر {losses}</span>
                    {draws > 0 && <span className="text-slate-400">تعادل {draws}</span>}
                    <span className="text-slate-500 font-changa">{gf}-{ga}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-950 text-center text-xs text-slate-400">
              لسه ملعبش ماتشات في الموسم ده! 🎮
            </div>
          )}
        </div>

        {/* Head-to-Head (H2H) against current user */}
        {currentUser && !isCurrentUser ? (
          <div className="mt-4 pt-3 border-t border-slate-800">
            <div className="flex items-center gap-1.5 mb-2.5">
              <Swords className="w-4 h-4 text-emerald-400" />
              <h4 className="text-xs sm:text-sm font-black text-slate-200">
                المواجهات المباشرة ضدك (إنت ضد {player.name})
              </h4>
            </div>

            {h2hMatches.length > 0 ? (
              <div>
                {/* H2H Scoreboard Bar */}
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 mb-3">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-2">
                    <span className="text-blue-400">{currentUser.name} (إنت)</span>
                    <span>{h2hMatches.length} ماتشات</span>
                    <span className="text-amber-400">{player.name}</span>
                  </div>
                  
                  {/* Wins comparison */}
                  <div className="flex items-center justify-around py-1.5 bg-slate-900 rounded-xl text-sm font-black">
                    <div className="text-center">
                      <span className="block text-emerald-400 text-base">{myWins}</span>
                      <span className="text-[10px] text-slate-400 font-normal">فوزك</span>
                    </div>
                    <div className="text-center">
                      <span className="block text-slate-400 text-base">{draws}</span>
                      <span className="text-[10px] text-slate-400 font-normal">تعادل</span>
                    </div>
                    <div className="text-center">
                      <span className="block text-rose-400 text-base">{opponentWins}</span>
                      <span className="text-[10px] text-slate-400 font-normal">فوزه</span>
                    </div>
                  </div>

                  <div className="mt-2 text-center text-[11px] text-slate-400 font-semibold">
                    الأهداف: سجلت فيه <span className="text-emerald-400 font-bold">{myGoals}</span> مقابل <span className="text-rose-400 font-bold">{opponentGoals}</span> سجلهم فيك
                  </div>
                </div>

                {/* List of past direct matches */}
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {h2hMatches.map(m => {
                    const iAmHome = m.home_player_id === currentUser.id;
                    const mScore = iAmHome ? m.home_score : m.away_score;
                    const oppScore = iAmHome ? m.away_score : m.home_score;
                    const won = mScore > oppScore;
                    const lost = oppScore > mScore;

                    return (
                      <div 
                        key={m.id}
                        className="flex items-center justify-between p-2 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                            won ? 'bg-emerald-500/20 text-emerald-400' : lost ? 'bg-rose-500/20 text-rose-400' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {won ? 'فوزك' : lost ? 'خسارتك' : 'تعادل'}
                          </span>
                          {(m.is_tens || Math.max(m.home_score, m.away_score) >= 10) && (
                            <span className="text-[9px] bg-amber-400 text-slate-950 font-black px-1 rounded">
                              🔟
                            </span>
                          )}
                        </div>
                        <span className="font-changa font-bold text-slate-200">
                          {mScore} - {oppScore}
                        </span>
                        <span className="text-[11px] text-slate-400 truncate max-w-[130px]">
                          {iAmHome ? `${m.home_team_detected} ضد ${m.away_team_detected}` : `${m.away_team_detected} ضد ${m.home_team_detected}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-950 text-center text-xs text-slate-400">
                ملعبتوش ضد بعض لسه في الموسم ده! العبوا ماتش وصوروا النتيجة! 🎮
              </div>
            )}
          </div>
        ) : null}

        {/* Close Button */}
        <div className="mt-5">
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs sm:text-sm hover:bg-slate-700 transition"
          >
            إغلاق
          </button>
        </div>

      </div>
    </div>
  );
};
