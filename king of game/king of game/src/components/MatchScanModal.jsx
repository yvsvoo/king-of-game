import React, { useState, useEffect } from 'react';
import { X, Check, Flame, Sparkles, RefreshCw, Trophy, Users, User, Lock, Unlock, ShieldCheck } from 'lucide-react';
import { findBestPlayerForTeam } from '../services/gemini';
import { getRandomTrollingMessage } from '../services/demoData';

export const MatchScanModal = ({ 
  scanData, 
  players = [], 
  onClose, 
  onConfirmMatch,
  onRetakePhoto,
  currentSeason = 1,
  adminPin = '1234'
}) => {
  if (!scanData) return null;

  const { previewUrl, detection } = scanData;

  // Match Mode: '1vs1' | '2vs2'
  const [matchMode, setMatchMode] = useState('1vs1');

  // Admin override lock (prevents friends tampering with scores & players, automatically unlocked if API was offline)
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(Boolean(detection?.apiError));
  const [adminPinInput, setAdminPinInput] = useState('');
  const [showPinPrompt, setShowPinPrompt] = useState(false);

  // Initialize teams and scores from AI detection (clamped to 0-25)
  const [homeTeam, setHomeTeam] = useState(detection?.home_team || 'فريق الأرض');
  const [awayTeam, setAwayTeam] = useState(detection?.away_team || 'فريق الضيف');
  const [homeScore, setHomeScore] = useState(Math.min(25, Math.max(0, detection?.home_score ?? 0)));
  const [awayScore, setAwayScore] = useState(Math.min(25, Math.max(0, detection?.away_score ?? 0)));

  // Automatic AI Player Recognition using both fixed team matching & AI vision player ID
  let detectedHomePlayer = findBestPlayerForTeam(detection?.home_team, players, null, detection?.home_player_id);
  let detectedAwayPlayer = findBestPlayerForTeam(detection?.away_team, players, detectedHomePlayer?.id || null, detection?.away_player_id);

  // If home failed to match, ensure fallback doesn't steal the matched away player
  const initialAwayId = detectedAwayPlayer
    ? detectedAwayPlayer.id
    : (players.find(p => p.id !== detectedHomePlayer?.id)?.id || players[1]?.id || '');

  const initialHomeId = detectedHomePlayer
    ? detectedHomePlayer.id
    : (players.find(p => p.id !== initialAwayId)?.id || players[0]?.id || '');

  const remainingFor2vs2 = players.filter(p => p.id !== initialHomeId && p.id !== initialAwayId);
  const initialHomeId2 = remainingFor2vs2[0]?.id || players[2]?.id || '';
  const initialAwayId2 = remainingFor2vs2[1]?.id || players[3]?.id || '';

  const [homePlayerId, setHomePlayerId] = useState(initialHomeId);
  const [awayPlayerId, setAwayPlayerId] = useState(initialAwayId);
  const [homePlayerId2, setHomePlayerId2] = useState(initialHomeId2);
  const [awayPlayerId2, setAwayPlayerId2] = useState(initialAwayId2);

  const isAutoMatchComplete = Boolean(detectedHomePlayer && detectedAwayPlayer);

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

  const handleUnlockAdmin = () => {
    if (adminPinInput.trim() === String(adminPin || '1234')) {
      setIsAdminUnlocked(true);
      setShowPinPrompt(false);
      setAdminPinInput('');
    } else {
      alert('الرمز السري للأدمن غير صحيح');
    }
  };

  const handleConfirm = async () => {
    if (matchMode === '1vs1') {
      if (!homePlayerId || !awayPlayerId) {
        alert('برجاء تحديد لاعبي الماتش');
        return;
      }
      if (homePlayerId === awayPlayerId) {
        alert('لا يمكن أن يلعب نفس اللاعب ضد نفسه!');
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
        alert('في ماتش الـ 2vs2، يجب اختيار 4 لاعبين مختلفين بدون تكرار!');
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
      <div className="relative w-full max-w-lg rounded-3xl bg-slate-900 border-2 border-amber-500/40 shadow-2xl p-4 sm:p-5 my-6 font-cairo">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-amber-500/20 text-amber-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white">
                نتيجة الماتش بالذكاء الاصطناعي 🎯
              </h3>
              <p className="text-[11px] text-slate-400">
                تم التحقق من النتيجة واللاعبين تلقائياً لمنع التلاعب
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1vs1 vs 2vs2 Mode Switcher */}
        <div className="flex items-center p-1 rounded-2xl bg-slate-950 border border-slate-800 mb-3 shadow-inner">
          <button
            type="button"
            onClick={() => setMatchMode('1vs1')}
            className={`flex-1 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
              matchMode === '1vs1' 
                ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <User className="w-4 h-4" />
            <span>⚽ 1 ضد 1 (فردي)</span>
          </button>
          
          <button
            type="button"
            onClick={() => setMatchMode('2vs2')}
            className={`flex-1 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
              matchMode === '2vs2' 
                ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>👥 2 ضد 2 (مالتي)</span>
          </button>
        </div>

        {/* Thumbnail Preview */}
        {previewUrl && (
          <div className="relative rounded-2xl overflow-hidden mb-3 border border-slate-800 max-h-28 flex items-center justify-center bg-black">
            <img 
              src={previewUrl} 
              alt="لقطة شاشة الماتش" 
              className="w-full h-full object-cover opacity-85" 
            />
            <div className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full bg-slate-950/90 text-[10px] font-bold text-amber-400 border border-amber-500/40 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>مفحوص وموثق ذكياً</span>
            </div>
          </div>
        )}

        {/* Edge Case: API Error Fallback Notice */}
        {detection?.apiError && (
          <div className="mb-3 p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs text-center font-bold">
            ⚡ السيرفر كان مشغولاً أو مفتاح الذكاء الاصطناعي يحتاج تجديد — تم فتح الحقول لتحديد الأطراف والسكور من الصورة مباشرة واعتمادها فوراً!
          </div>
        )}

        {/* 10+ Goals "التعشير" Badge */}
        {isTens && (
          <div className="mb-3 p-3 rounded-2xl bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-amber-500/20 border border-amber-500/50 shadow-lg text-center animate-pulse">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black mb-1.5 shadow">
              <span>🔟 تعشير رسمي (+2 نقط للفائز)!</span>
            </div>
            <p className="text-xs sm:text-sm font-black text-amber-300 italic leading-relaxed">
              "{previewTrolling}"
            </p>
          </div>
        )}

        {/* Streak Broken Alert Banner */}
        {potentialStreakBroken && (
          <div className="mb-3 flex items-center gap-2 p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-200 text-xs font-black">
            <Flame className="w-4 h-4 text-rose-400 shrink-0 fill-rose-400 animate-pulse" />
            <span>
              😱 كاسر الاستريك! هيتم كسر سلسلة انتصارات ({brokenStreakCount} ماتشات) لـ {brokenPlayerName}! 🔥❄️
            </span>
          </div>
        )}

        {/* Official 1-Tap Result Display Banner */}
        <div className="my-2 p-3.5 rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-amber-500/30 text-center shadow-inner">
          <div className="flex items-center justify-center gap-2 sm:gap-3 text-sm sm:text-lg font-black">
            
            {/* Left Team (Home) */}
            <div className="flex-1 flex flex-col items-center">
              <span className={`text-center font-black truncate max-w-full ${isHomeWinner ? 'text-amber-300 text-base sm:text-lg' : 'text-slate-200'}`}>
                {homePlayer?.name || 'صاحب الأرض'}
                {matchMode === '2vs2' && homePlayer2 && (
                  <span className="block text-xs font-bold text-amber-200/80">& {homePlayer2.name}</span>
                )}
              </span>
              <span className="text-[10px] text-slate-400 truncate mt-0.5">({homeTeam})</span>
            </div>

            {/* Score */}
            <div className="shrink-0 flex flex-col items-center gap-1.5">
              <div className="px-3 py-1 rounded-xl bg-slate-800 text-amber-400 border border-amber-500/30 font-changa text-2xl sm:text-3xl font-black">
                {homeScore}  🆚  {awayScore}
              </div>
              {isAdminUnlocked && (
                <div className="flex items-center gap-2 text-xs">
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setHomeScore(s => Math.max(0, s - 1))} className="w-6 h-6 rounded bg-slate-800 text-white font-bold cursor-pointer">-</button>
                    <button type="button" onClick={() => setHomeScore(s => Math.min(25, s + 1))} className="w-6 h-6 rounded bg-slate-800 text-white font-bold cursor-pointer">+</button>
                  </div>
                  <span className="text-slate-600">|</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setAwayScore(s => Math.max(0, s - 1))} className="w-6 h-6 rounded bg-slate-800 text-white font-bold cursor-pointer">-</button>
                    <button type="button" onClick={() => setAwayScore(s => Math.min(25, s + 1))} className="w-6 h-6 rounded bg-slate-800 text-white font-bold cursor-pointer">+</button>
                  </div>
                </div>
              )}
            </div>

            {/* Right Team (Away) */}
            <div className="flex-1 flex flex-col items-center">
              <span className={`text-center font-black truncate max-w-full ${isAwayWinner ? 'text-amber-300 text-base sm:text-lg' : 'text-slate-200'}`}>
                {awayPlayer?.name || 'الضيف'}
                {matchMode === '2vs2' && awayPlayer2 && (
                  <span className="block text-xs font-bold text-amber-200/80">& {awayPlayer2.name}</span>
                )}
              </span>
              <span className="text-[10px] text-slate-400 truncate mt-0.5">({awayTeam})</span>
            </div>

          </div>

          <div className="mt-2 text-[10px] text-slate-400 flex flex-col items-center justify-center gap-1">
            <span>
              {isTens 
                ? '🔥 الفائز يحصل على نقطتين (1 نقطة فوز + 1 نقطة بونص تعشير) 🔟' 
                : isDraw 
                ? 'تعادل بدون نقاط إضافية' 
                : 'الفائز يحصل على نقطة واحدة'}
            </span>
            {!isAutoMatchComplete && (
              <span className="text-amber-400 font-bold">
                ⚠️ فريق مش مسجل في الفرق الثابتة لبعض اللاعبين — تم اختيار الأقرب تلقائياً
              </span>
            )}
          </div>
        </div>

        {/* Players & Teams Cards (Locked / Anti-Tampering Protection) */}
        <div className="grid grid-cols-2 gap-2.5 mb-4">
          
          {/* Home Side Card */}
          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 relative">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-black text-amber-400 flex items-center gap-1">
                <span>طرف الأرض</span>
              </span>
              {!isAdminUnlocked && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-0.5">
                  <Lock className="w-2.5 h-2.5" />
                  <span>محمي ذكياً</span>
                </span>
              )}
            </div>

            {/* Primary Detected Player (Locked unless Admin) */}
            {isAdminUnlocked ? (
              <select
                value={homePlayerId}
                onChange={(e) => setHomePlayerId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2 py-1.5 text-xs font-bold text-white mb-2 focus:border-amber-400 focus:outline-none"
              >
                {players.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            ) : (
              <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800/80 mb-2">
                <span className="text-xl">{homePlayer?.avatar || '⚽'}</span>
                <div className="min-w-0">
                  <div className="font-black text-xs text-white truncate">{homePlayer?.name || 'غير معروف'}</div>
                  <div className="text-[10px] text-slate-400 truncate">{homeTeam}</div>
                </div>
              </div>
            )}

            {/* Second Player Dropdown if 2vs2 */}
            {matchMode === '2vs2' && (
              <div className="mt-2 pt-2 border-t border-slate-800/60">
                <label className="block text-[10px] font-bold text-amber-300 mb-1">
                  شريك صاحب الأرض (+1):
                </label>
                <select
                  value={homePlayerId2}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    if (nextVal === awayPlayerId2) setAwayPlayerId2(homePlayerId2);
                    setHomePlayerId2(nextVal);
                  }}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2 py-1.5 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
                >
                  {players.filter(p => p.id !== homePlayerId && p.id !== awayPlayerId).map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Away Side Card */}
          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 relative">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-black text-amber-400 flex items-center gap-1">
                <span>طرف الضيف</span>
              </span>
              {!isAdminUnlocked && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-0.5">
                  <Lock className="w-2.5 h-2.5" />
                  <span>محمي ذكياً</span>
                </span>
              )}
            </div>

            {/* Primary Detected Player (Locked unless Admin) */}
            {isAdminUnlocked ? (
              <select
                value={awayPlayerId}
                onChange={(e) => setAwayPlayerId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2 py-1.5 text-xs font-bold text-white mb-2 focus:border-amber-400 focus:outline-none"
              >
                {players.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            ) : (
              <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800/80 mb-2">
                <span className="text-xl">{awayPlayer?.avatar || '🎮'}</span>
                <div className="min-w-0">
                  <div className="font-black text-xs text-white truncate">{awayPlayer?.name || 'غير معروف'}</div>
                  <div className="text-[10px] text-slate-400 truncate">{awayTeam}</div>
                </div>
              </div>
            )}

            {/* Second Player Dropdown if 2vs2 */}
            {matchMode === '2vs2' && (
              <div className="mt-2 pt-2 border-t border-slate-800/60">
                <label className="block text-[10px] font-bold text-amber-300 mb-1">
                  شريك الضيف (+1):
                </label>
                <select
                  value={awayPlayerId2}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    if (nextVal === homePlayerId2) setHomePlayerId2(awayPlayerId2);
                    setAwayPlayerId2(nextVal);
                  }}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2 py-1.5 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
                >
                  {players.filter(p => p.id !== homePlayerId && p.id !== awayPlayerId).map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

        </div>

        {/* Admin Unlock Section (for edge cases) */}
        <div className="mb-4">
          {!isAdminUnlocked ? (
            !showPinPrompt ? (
              <button
                type="button"
                onClick={() => setShowPinPrompt(true)}
                className="text-[10px] text-slate-400 hover:text-amber-400 flex items-center gap-1 mx-auto transition cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                <span>الأسماء مقفولة ضد التلاعب • هل أنت الأدمن وعاوز تعدل يدوي؟</span>
              </button>
            ) : (
              <div className="flex items-center justify-center gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800 max-w-xs mx-auto">
                <input
                  type="password"
                  placeholder="PIN الأدمن"
                  maxLength={4}
                  value={adminPinInput}
                  onChange={(e) => setAdminPinInput(e.target.value)}
                  className="w-24 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-center text-xs text-white"
                />
                <button
                  type="button"
                  onClick={handleUnlockAdmin}
                  className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  فتح
                </button>
                <button
                  type="button"
                  onClick={() => setShowPinPrompt(false)}
                  className="text-[10px] text-slate-400 hover:text-white"
                >
                  إلغاء
                </button>
              </div>
            )
          ) : (
            <div className="text-center text-[10px] text-emerald-400 font-bold flex items-center justify-center gap-1">
              <Unlock className="w-3 h-3" />
              <span>تم فتح التعديل الإداري للأسماء والفرق</span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2">
          <button
            onClick={handleConfirm}
            disabled={isSubmitting || homePlayerId === awayPlayerId}
            className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-green-500 hover:from-emerald-400 hover:to-green-400 text-slate-950 font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/25 active:scale-98 transition disabled:opacity-50 cursor-pointer"
          >
            <Check className="w-5 h-5 stroke-[3]" />
            <span>{isSubmitting ? 'جاري الاعتماد وتحديث الترتيب...' : '✅ اعتمد النتيجة الموثقة'}</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onRetakePhoto?.();
            }}
            disabled={isSubmitting}
            className="w-full py-2 px-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
            <span>🔄 إعادة التصوير</span>
          </button>
        </div>

      </div>
    </div>
  );
};
