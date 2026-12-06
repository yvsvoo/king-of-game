import React, { useState, useEffect, useRef } from 'react';
import { X, Check, AlertTriangle, Flame, Sparkles, RefreshCw, Trophy, Camera, Users, User } from 'lucide-react';
import { findBestPlayerForTeam } from '../services/gemini';
import { getRandomTrollingMessage } from '../services/demoData';

export const MatchScanModal = ({ 
  scanData, 
  players = [], 
  onClose, 
  onConfirmMatch,
  onRetakePhoto,
  currentSeason = 1
}) => {
  if (!scanData) return null;

  const { previewUrl, detection } = scanData;

  // Match Mode: '1vs1' | '2vs2'
  const [matchMode, setMatchMode] = useState('1vs1');

  // Initialize teams and scores from detection (clamped to realistic max 25)
  const [homeTeam, setHomeTeam] = useState(detection?.home_team || 'فريق الأرض');
  const [awayTeam, setAwayTeam] = useState(detection?.away_team || 'فريق الضيف');
  const [homeScore, setHomeScore] = useState(Math.min(25, Math.max(0, detection?.home_score ?? 0)));
  const [awayScore, setAwayScore] = useState(Math.min(25, Math.max(0, detection?.away_score ?? 0)));

  // Fuzzy match players
  const detectedHomePlayer = findBestPlayerForTeam(detection?.home_team, players);
  const detectedAwayPlayer = findBestPlayerForTeam(detection?.away_team, players, detectedHomePlayer?.id);

  const isSameTeam = homeTeam && awayTeam && homeTeam.trim().toLowerCase() === awayTeam.trim().toLowerCase();
  const isUnrecognized = !detectedHomePlayer || !detectedAwayPlayer;
  const requiresManualClarification = isSameTeam || isUnrecognized;

  const [homePlayerId, setHomePlayerId] = useState(() => {
    return detectedHomePlayer ? detectedHomePlayer.id : (players[0]?.id || '');
  });

  const [homePlayerId2, setHomePlayerId2] = useState(() => {
    const remain = players.filter(p => p.id !== (detectedHomePlayer?.id || players[0]?.id));
    return remain[1]?.id || (players[2]?.id || '');
  });

  const [awayPlayerId, setAwayPlayerId] = useState(() => {
    if (detectedAwayPlayer && detectedAwayPlayer.id !== detectedHomePlayer?.id) {
      return detectedAwayPlayer.id;
    }
    const alt = players.find(p => p.id !== (detectedHomePlayer?.id || players[0]?.id));
    return alt ? alt.id : (players[1]?.id || '');
  });

  const [awayPlayerId2, setAwayPlayerId2] = useState(() => {
    return players[3]?.id || '';
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  const homePlayer = players.find(p => p.id === homePlayerId);
  const homePlayer2 = players.find(p => p.id === homePlayerId2);
  const awayPlayer = players.find(p => p.id === awayPlayerId);
  const awayPlayer2 = players.find(p => p.id === awayPlayerId2);

  const isHomeWinner = homeScore > awayScore;
  const isAwayWinner = awayScore > homeScore;
  const isDraw = homeScore === awayScore;

  // 10+ Goals "التعشير" Logic
  const winnerScore = Math.max(homeScore, awayScore);
  const isTens = !isDraw && winnerScore >= 10;
  const pointsAwarded = isTens ? 2 : 1;

  // Random trolling message preview for 10+ goals
  const [previewTrolling, setPreviewTrolling] = useState('');
  useEffect(() => {
    if (isTens) {
      const loserName = isHomeWinner 
        ? (matchMode === '2vs2' && awayPlayer2 ? `${awayPlayer?.name} و ${awayPlayer2.name}` : (awayPlayer?.name || 'الخاسر'))
        : (matchMode === '2vs2' && homePlayer2 ? `${homePlayer?.name} و ${homePlayer2.name}` : (homePlayer?.name || 'الخاسر'));
      setPreviewTrolling(getRandomTrollingMessage(loserName));
    } else {
      setPreviewTrolling('');
    }
  }, [isTens, isHomeWinner, awayPlayer, awayPlayer2, homePlayer, homePlayer2, matchMode]);

  // Streak broken detection preview
  let potentialStreakBroken = false;
  let brokenPlayerName = '';
  let brokenStreakCount = 0;

  if (isHomeWinner && awayPlayer && (awayPlayer.current_streak || 0) >= 3) {
    potentialStreakBroken = true;
    brokenPlayerName = awayPlayer.name;
    brokenStreakCount = awayPlayer.current_streak;
  } else if (isAwayWinner && homePlayer && (homePlayer.current_streak || 0) >= 3) {
    potentialStreakBroken = true;
    brokenPlayerName = homePlayer.name;
    brokenStreakCount = homePlayer.current_streak;
  }

  const handleConfirm = async () => {
    if (matchMode === '1vs1') {
      if (!homePlayerId || !awayPlayerId) {
        alert('برجاء تحديد لاعبي الماتش');
        return;
      }
      if (homePlayerId === awayPlayerId) {
        alert('لا يمكن اختيار نفس اللاعب للطرفين!');
        return;
      }
    } else {
      // 2vs2 Validation
      if (!homePlayerId || !homePlayerId2 || !awayPlayerId || !awayPlayerId2) {
        alert('برجاء تحديد جميع اللاعبين الأربعة لماتش الـ 2vs2');
        return;
      }
      const uniqueIds = new Set([homePlayerId, homePlayerId2, awayPlayerId, awayPlayerId2]);
      if (uniqueIds.size < 4) {
        alert('في ماتش الـ 2vs2، يجب اختيار 4 لاعبين مختلفين!');
        return;
      }
    }

    try {
      setIsSubmitting(true);
      await onConfirmMatch({
        matchType: matchMode,
        homePlayerId,
        homePlayerId2: matchMode === '2vs2' ? homePlayerId2 : null,
        awayPlayerId,
        awayPlayerId2: matchMode === '2vs2' ? awayPlayerId2 : null,
        homeTeamDetected: homeTeam,
        awayTeamDetected: awayTeam,
        homeScore: Math.min(25, Math.max(0, Number(homeScore))),
        awayScore: Math.min(25, Math.max(0, Number(awayScore))),
        season: currentSeason
      });
      onClose();
    } catch (e) {
      console.error(e);
      alert('فشل حفظ الماتش: ' + e.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-lg rounded-3xl bg-slate-900 border-2 border-amber-500/40 shadow-2xl p-5 my-8 font-cairo">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-amber-500/20 text-amber-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white">
                تأكيد نتيجة الماتش (1-Tap Confirmation)
              </h3>
              <p className="text-xs text-slate-400">
                راجع النتيجة والتعشير واعتمدها بلمسة واحدة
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

        {/* Thumbnail Preview */}
        {previewUrl && (
          <div className="relative rounded-2xl overflow-hidden mb-4 border border-slate-800 max-h-32 flex items-center justify-center bg-black">
            <img 
              src={previewUrl} 
              alt="لقطة شاشة الماتش" 
              className="w-full h-full object-cover opacity-85" 
            />
            <div className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full bg-slate-950/90 text-[10px] font-bold text-amber-400 border border-amber-500/40">
              ✨ تم استخراج النتيجة بـ Gemini Flash
            </div>
          </div>
        )}

        {/* 10+ Goals "التعشير" Badge & Trolling Message Preview */}
        {isTens && (
          <div className="mb-4 p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-amber-500/20 border border-amber-500/50 shadow-lg text-center animate-pulse">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black mb-2 shadow">
              <span>🔟 تعشير رسمي (+2 نقط للفائز)!</span>
            </div>
            <p className="text-xs sm:text-sm font-black text-amber-300 italic leading-relaxed">
              "{previewTrolling}"
            </p>
          </div>
        )}

        {/* Streak Broken Alert Banner */}
        {potentialStreakBroken && (
          <div className="mb-4 flex items-center gap-2 p-3 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-200 text-xs font-black">
            <Flame className="w-4 h-4 text-rose-400 shrink-0 fill-rose-400 animate-pulse" />
            <span>
              😱 كاسر الاستريك! هيتم كسر سلسلة انتصارات ({brokenStreakCount} ماتشات) لـ {brokenPlayerName}! 🔥❄️
            </span>
          </div>
        )}

        {/* Edge Case Alert: Same Team or Unrecognized */}
        {requiresManualClarification && (
          <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
            <span className="font-bold block mb-1">
              {isSameTeam ? '⚠️ نفس الفريق للطرفين (مثال: ريال مدريد ضد ريال مدريد)' : 'ℹ️ تأكيد أطراف الماتش:'}
            </span>
            حدد من القوائم بالأسفل: مين صاحب الأرض (شمال)؟ ومين الضيف (يمين)؟
          </div>
        )}

        {/* 1-Tap Result Banner Display */}
        <div className="my-3 p-4 rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-amber-500/30 text-center shadow-inner">
          <span className="text-[11px] font-bold text-amber-400 block mb-2">
            النتيجة المعتمدة
          </span>
          <div className="flex items-center justify-center gap-2 sm:gap-3 text-base sm:text-xl font-black">
            <span className={isHomeWinner ? 'text-amber-300 font-black' : 'text-slate-200'}>
              {homePlayer?.name || 'صاحب الأرض'}
            </span>
            <span className="font-changa text-2xl sm:text-3xl font-black px-3 py-1 rounded-xl bg-slate-800 text-amber-400 border border-amber-500/30">
              {homeScore}  🆚  {awayScore}
            </span>
            <span className={isAwayWinner ? 'text-amber-300 font-black' : 'text-slate-200'}>
              {awayPlayer?.name || 'الضيف'}
            </span>
          </div>
          <span className="text-[10px] text-slate-400 block mt-2 font-medium">
            {isTens 
              ? '🔥 الفائز يحصل على نقطتين (1 نقطة فوز + 1 نقطة بونص تعشير) 🔟' 
              : isDraw 
              ? 'تعادل بدون نقاط إضافية' 
              : 'الفائز يحصل على نقطة واحدة'}
          </span>
        </div>

        {/* Match Mode: 1v1 فردي | 2v2 مالتي */}
        <div className="flex items-center p-1 rounded-2xl bg-slate-900/90 border border-slate-800 mb-4 max-w-xs mx-auto shadow-xl">
          <button
            type="button"
            onClick={() => setMatchMode('1vs1')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
              matchMode === '1vs1'
                ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <User className="w-4 h-4" />
            <span>فردي 1v1</span>
          </button>
          <button
            type="button"
            onClick={() => setMatchMode('2vs2')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
              matchMode === '2vs2'
                ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>مالتي 2v2 👥</span>
          </button>
        </div>

        {/* Team & Player Selectors */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          
          {/* Home (شمال / صاحب الأرض) */}
          <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
            <label className="block text-[11px] font-bold text-amber-300 mb-1">
              مين صاحب الأرض (شمال)؟
            </label>
            <select
              value={homePlayerId}
              onChange={(e) => setHomePlayerId(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs sm:text-sm font-bold text-white mb-2 focus:border-amber-400 focus:outline-none"
            >
              {players.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.id === awayPlayerId ? '(محدد بالطرف الآخر)' : ''}
                </option>
              ))}
            </select>

            {/* Second home player (2v2 مالتي only) */}
            {matchMode === '2vs2' && (
              <>
                <label className="block text-[11px] font-bold text-amber-300 mb-1">
                  اللاعب التاني (مع صاحب الأرض)؟
                </label>
                <select
                  value={homePlayerId2}
                  onChange={(e) => setHomePlayerId2(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs sm:text-sm font-bold text-white mb-2 focus:border-amber-400 focus:outline-none"
                >
                  {players.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} {(p.id === homePlayerId || p.id === awayPlayerId || p.id === awayPlayerId2) ? '(محدد)' : ''}
                    </option>
                  ))}
                </select>
              </>
            )}

            <label className="block text-[10px] text-slate-400 mb-1">الفريق المكتشف</label>
            <input
              type="text"
              value={homeTeam}
              onChange={(e) => setHomeTeam(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200 mb-2 font-medium"
            />

            <label className="block text-[10px] text-slate-400 mb-1">السكور</label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHomeScore(s => Math.max(0, s - 1))}
                className="w-8 h-8 rounded-lg bg-slate-800 text-white font-bold flex items-center justify-center text-lg active:scale-95"
              >
                -
              </button>
              <input
                type="number"
                min="0"
                max="99"
                value={homeScore}
                onChange={(e) => setHomeScore(Math.min(99, Math.max(0, parseInt(e.target.value || 0, 10))))}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-1 text-center font-changa text-lg font-bold text-amber-400"
              />
              <button
                type="button"
                onClick={() => setHomeScore(s => Math.min(99, s + 1))}
                className="w-8 h-8 rounded-lg bg-slate-800 text-white font-bold flex items-center justify-center text-lg active:scale-95"
              >
                +
              </button>
            </div>
          </div>

          {/* Away (يمين / الضيف) */}
          <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
            <label className="block text-[11px] font-bold text-amber-300 mb-1">
              مين الضيف (يمين)؟
            </label>
            <select
              value={awayPlayerId}
              onChange={(e) => setAwayPlayerId(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs sm:text-sm font-bold text-white mb-2 focus:border-amber-400 focus:outline-none"
            >
              {players.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.id === homePlayerId ? '(محدد بالطرف الآخر)' : ''}
                </option>
              ))}
            </select>

            {/* Second away player (2v2 مالتي only) */}
            {matchMode === '2vs2' && (
              <>
                <label className="block text-[11px] font-bold text-amber-300 mb-1">
                  اللاعب التاني (مع الضيف)؟
                </label>
                <select
                  value={awayPlayerId2}
                  onChange={(e) => setAwayPlayerId2(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs sm:text-sm font-bold text-white mb-2 focus:border-amber-400 focus:outline-none"
                >
                  {players.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} {(p.id === awayPlayerId || p.id === homePlayerId || p.id === homePlayerId2) ? '(محدد)' : ''}
                    </option>
                  ))}
                </select>
              </>
            )}

            <label className="block text-[10px] text-slate-400 mb-1">الفريق المكتشف</label>
            <input
              type="text"
              value={awayTeam}
              onChange={(e) => setAwayTeam(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200 mb-2 font-medium"
            />

            <label className="block text-[10px] text-slate-400 mb-1">السكور</label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAwayScore(s => Math.max(0, s - 1))}
                className="w-8 h-8 rounded-lg bg-slate-800 text-white font-bold flex items-center justify-center text-lg active:scale-95"
              >
                -
              </button>
              <input
                type="number"
                min="0"
                max="99"
                value={awayScore}
                onChange={(e) => setAwayScore(Math.min(99, Math.max(0, parseInt(e.target.value || 0, 10))))}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-1 text-center font-changa text-lg font-bold text-amber-400"
              />
              <button
                type="button"
                onClick={() => setAwayScore(s => Math.min(99, s + 1))}
                className="w-8 h-8 rounded-lg bg-slate-800 text-white font-bold flex items-center justify-center text-lg active:scale-95"
              >
                +
              </button>
            </div>
          </div>

        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2.5">
          <button
            onClick={handleConfirm}
            disabled={isSubmitting || homePlayerId === awayPlayerId}
            className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-green-500 hover:from-emerald-400 hover:to-green-400 text-slate-950 font-black text-base flex items-center justify-center gap-2.5 shadow-xl shadow-emerald-500/25 active:scale-98 transition disabled:opacity-50 cursor-pointer"
          >
            <Check className="w-5 h-5 stroke-[3]" />
            <span>{isSubmitting ? 'جاري الاعتماد وتحديث الترتيب...' : '✅ اعتمد النتيجة'}</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onRetakePhoto?.();
            }}
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 transition"
          >
            <RefreshCw className="w-4 h-4 text-slate-400" />
            <span>🔄 إعادة التصوير</span>
          </button>
        </div>

      </div>
    </div>
  );
};
