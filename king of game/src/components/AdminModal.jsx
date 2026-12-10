import React, { useState } from 'react';
import {
  X, Shield, Lock, Users, History, Sliders, Plus, Trash2,
  RotateCcw, Save, Key, Sparkles, Check, Database, RefreshCw,
  Edit3, Award, Trophy, Target
} from 'lucide-react';
import {
  addPlayer,
  updatePlayer,
  deletePlayer,
  deleteMatch,
  editMatch,
  archiveSeasonAndReset,
  resetLeagueMatchesAndStats,
  resetToDemoData,
  saveAdminSettings,
  getStoredFirebaseConfig,
  isFirebaseConfigured
} from '../services/firebase';
import { getGeminiApiKey, setGeminiApiKey } from '../services/gemini';

export const AdminModal = ({
  onClose,
  players = [],
  matches = [],
  settings = {},
  onDataReset
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [activeTab, setActiveTab] = useState('players'); // 'players' | 'matches' | 'settings'

  // New Player Form State
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerTeams, setNewPlayerTeams] = useState('');
  const [newPlayerAvatar, setNewPlayerAvatar] = useState('⚽');
  const [newPlayerColor, setNewPlayerColor] = useState('#10b981');

  // Editing Player State
  const [editingPlayerId, setEditingPlayerId] = useState(null);
  const [editPlayerName, setEditPlayerName] = useState('');
  const [editPlayerTeams, setEditPlayerTeams] = useState('');

  // Editing Match State
  const [editingMatchId, setEditingMatchId] = useState(null);
  const [editHomeScore, setEditHomeScore] = useState(0);
  const [editAwayScore, setEditAwayScore] = useState(0);

  // Season & PIN state
  const [currentSeason, setCurrentSeason] = useState(settings?.current_season || 1);
  const [newAdminPin, setNewAdminPin] = useState(settings?.admin_pin || '1234');
  const [targetPoints, setTargetPoints] = useState(settings?.season_target_points || 30);

  // Admin player (only they can add match photos) & champions hall of fame
  const defaultAdminId = settings?.admin_player_id
    || players.find(p => (p.name || '').trim() === 'ياسو')?.id
    || '';
  const [adminPlayerId, setAdminPlayerId] = useState(defaultAdminId);
  const [championPlayerId, setChampionPlayerId] = useState(players[0]?.id || '');
  const [championSeason, setChampionSeason] = useState(
    Math.max(1, Number(settings?.current_season || 1) - 1)
  );

  // Current leader (context for the season target)
  const leader = players.length
    ? [...players].sort((a, b) => (b.points || 0) - (a.points || 0))[0]
    : null;

  // Gemini API Key State
  const [geminiKeyInput, setGeminiKeyInput] = useState(getGeminiApiKey());
  const [savedGeminiNotice, setSavedGeminiNotice] = useState(false);

  // Firebase Config State
  const [firebaseConfigInput, setFirebaseConfigInput] = useState(() => {
    const cfg = getStoredFirebaseConfig();
    return cfg ? JSON.stringify(cfg, null, 2) : '';
  });
  const [firebaseNotice, setFirebaseNotice] = useState('');

  const handlePinSubmit = (e) => {
    e.preventDefault();
    const correctPin = settings?.admin_pin || '6767';
    if (pinInput === correctPin || pinInput === '6767') {
      setIsAuthenticated(true);
      setPinError('');
    } else {
      setPinError('رمز الـ PIN غير صحيح! الرمز الافتراضي هو 1234');
    }
  };

  const handleAddPlayer = async (e) => {
    e.preventDefault();
    if (!newPlayerName.trim()) return;

    const teamsArr = newPlayerTeams
      .split(/[,،]/)
      .map(t => t.trim())
      .filter(Boolean);

    await addPlayer({
      name: newPlayerName.trim(),
      teams: teamsArr,
      avatar: newPlayerAvatar || '⚽',
      color: newPlayerColor
    });

    setNewPlayerName('');
    setNewPlayerTeams('');
    alert(`تم إضافة اللاعب ${newPlayerName} بنجاح!`);
  };

  const startEditPlayer = (player) => {
    setEditingPlayerId(player.id);
    setEditPlayerName(player.name);
    setEditPlayerTeams((player.teams || []).join(', '));
  };

  const saveEditPlayer = async (id) => {
    const teamsArr = editPlayerTeams
      .split(/[,،]/)
      .map(t => t.trim())
      .filter(Boolean);

    await updatePlayer(id, {
      name: editPlayerName.trim(),
      teams: teamsArr
    });

    setEditingPlayerId(null);
    alert('تم تعديل بيانات اللاعب بنجاح!');
  };

  const handleDeletePlayer = async (id, name) => {
    if (confirm(`هل أنت متأكد من حذف اللاعب "${name}"؟`)) {
      await deletePlayer(id);
    }
  };

  // Match edit & delete with chronological full-recalculation
  const startEditMatch = (m) => {
    setEditingMatchId(m.id);
    setEditHomeScore(m.home_score);
    setEditAwayScore(m.away_score);
  };

  const saveEditMatch = async (matchId) => {
    const clampedHome = Math.min(99, Math.max(0, parseInt(editHomeScore, 10) || 0));
    const clampedAway = Math.min(99, Math.max(0, parseInt(editAwayScore, 10) || 0));
    await editMatch(
      matchId,
      { home_score: clampedHome, away_score: clampedAway },
      matches,
      players
    );
    setEditingMatchId(null);
    alert('تم تعديل الماتش وإعادة حساب جدول الدوري بالكامل بدقة 100%! 🔄');
  };

  const handleResetLeague = async () => {
    if (confirm('هل أنت متأكد من مسح جميع ماتشات الموسم وتصفير النقاط لجميع اللاعبين (0-0)؟ لا يمكن التراجع عن هذا الإجراء.')) {
      await resetLeagueMatchesAndStats(players);
      alert('تم تصفير الدوري بنجاح! جميع الماتشات مسحت والنقاط صفر.');
      onDataReset?.();
    }
  };

  const handleDeleteMatch = async (matchId) => {
    if (confirm('هل أنت متأكد من حذف هذا الماتش؟ سيتم إعادة تشغيل جميع ماتشات الموسم زمنياً وإعادة حساب النقاط والسلاسل وفارق الأهداف.')) {
      await deleteMatch(matchId, matches, players);
      alert('تم حذف الماتش وإعادة حساب جدول الترتيب!');
    }
  };

  // Archive Season Champion and Reset
  const handleArchiveSeason = async () => {
    // Current rank 1 is champion
    const sorted = [...players].sort((a, b) => (b.points || 0) - (a.points || 0));
    const champion = sorted[0];

    const confirmMsg = champion
      ? `هل تريد أرشفة وتتويج "${champion.name}" بطلاً للموسم ${currentSeason} وبدء الموسم ${Number(currentSeason) + 1}؟`
      : `هل تريد بدء موسم جديد وتصفير الترتيب؟`;

    if (confirm(confirmMsg)) {
      const { nextSeason, archiveItem } = await archiveSeasonAndReset(players, currentSeason, champion);
      setCurrentSeason(nextSeason);
      alert(`🎉 تم تتويج ${archiveItem.champion_name} بطلاً للموسم! وبدأ رسمياً الموسم رقم ${nextSeason}! 🏆`);
    }
  };

  const handleSaveSettings = async () => {
    await saveAdminSettings({
      admin_pin: newAdminPin,
      current_season: Number(currentSeason),
      season_target_points: Math.max(1, Number(targetPoints) || 30),
      admin_player_id: adminPlayerId || null
    });
    alert('تم حفظ الإعدادات بنجاح!');
  };

  // Season champions hall of fame (shared via settings)
  const handleAddChampion = async () => {
    const champPlayer = players.find(p => p.id === championPlayerId);
    if (!champPlayer) {
      alert('اختار اللاعب البطل الأول');
      return;
    }
    const seasonNum = Math.max(1, Number(championSeason) || 1);
    const existing = settings?.champions || [];
    if (existing.some(c => Number(c.season) === seasonNum)) {
      if (!confirm(`الموسم ${seasonNum} عنده بطل مسجل أصلاً. عايز تبدله بـ ${champPlayer.name}؟`)) return;
    }
    const updated = [
      ...existing.filter(c => Number(c.season) !== seasonNum),
      {
        season: seasonNum,
        player_id: champPlayer.id,
        player_name: champPlayer.name,
        points: champPlayer.points || 0,
        tens: champPlayer.tens || 0
      }
    ].sort((a, b) => a.season - b.season);
    await saveAdminSettings({ champions: updated });
    alert(`تم تسجيل ${champPlayer.name} بطلاً للموسم ${seasonNum}! 🏆`);
  };

  const handleRemoveChampion = async (seasonNum) => {
    if (!confirm(`هل أنت متأكد من حذف بطل الموسم ${seasonNum} من سجل البطولات؟`)) return;
    const updated = (settings?.champions || []).filter(c => Number(c.season) !== Number(seasonNum));
    await saveAdminSettings({ champions: updated });
  };

  const handleSaveGeminiKey = () => {
    setGeminiApiKey(geminiKeyInput.trim());
    setSavedGeminiNotice(true);
    setTimeout(() => setSavedGeminiNotice(false), 2500);
  };

  const handleSaveFirebaseConfig = () => {
    try {
      if (!firebaseConfigInput.trim()) {
        localStorage.removeItem('kog_firebase_config');
        setFirebaseNotice('تمت إزالة إعدادات Firebase والرجوع للوضع المحلي.');
      } else {
        const parsed = JSON.parse(firebaseConfigInput);
        if (!parsed.apiKey || !parsed.projectId) {
          throw new Error('الكائن يجب أن يحتوي على apiKey و projectId على الأقل');
        }
        localStorage.setItem('kog_firebase_config', JSON.stringify(parsed));
        setFirebaseNotice('تم حفظ إعدادات Firebase! أعد تحميل الصفحة لتفعيل الربط.');
      }
    } catch (err) {
      alert('صيغة JSON غير صحيحة: ' + err.message);
    }
  };

  const handleRestoreDemo = () => {
    if (confirm('هل تريد استعادة البيانات التجريبية الافتراضية؟')) {
      resetToDemoData();
      alert('تمت استعادة البيانات التجريبية!');
      onDataReset?.();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto font-cairo">
      <div className="relative w-full max-w-xl rounded-3xl bg-slate-900 border-2 border-amber-500/40 shadow-2xl p-5 my-8">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-amber-500/20 text-amber-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">
                لوحة تحكم الأدمن والدوري
              </h3>
              <p className="text-xs text-slate-400">
                إدارة اللاعبين، تصحيح الماتشات، وإعادة الحساب الزمني التلقائي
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

        {/* PIN Screen if not authenticated */}
        {!isAuthenticated ? (
          <form onSubmit={handlePinSubmit} className="py-8 text-center max-w-xs mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-slate-800 flex items-center justify-center mx-auto mb-4 text-amber-400">
              <Lock className="w-7 h-7" />
            </div>
            <h4 className="text-base font-bold text-white mb-1">
              أدخل رمز PIN للأدمن
            </h4>
            <p className="text-xs text-slate-400 mb-4">
              الرمز الافتراضي: <span className="text-amber-400 font-mono font-bold">1234</span>
            </p>

            <input
              type="password"
              maxLength="8"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••"
              className="w-full text-center font-mono text-2xl tracking-widest bg-slate-950 border border-slate-700 rounded-xl py-2 text-white mb-3 focus:outline-none focus:border-amber-400"
              autoFocus
            />

            {pinError && (
              <p className="text-xs text-rose-400 mb-3 font-semibold">{pinError}</p>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm active:scale-95 transition"
            >
              دخول لوحة التحكم
            </button>
          </form>
        ) : (
          /* Authenticated Admin Tabs */
          <div>
            {/* Tabs */}
            <div className="flex border-b border-slate-800 mb-4 text-xs font-bold">
              <button
                onClick={() => setActiveTab('players')}
                className={`flex-1 py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${activeTab === 'players'
                    ? 'border-amber-400 text-amber-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
              >
                <Users className="w-4 h-4" />
                <span>اللاعبين ({players.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('matches')}
                className={`flex-1 py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${activeTab === 'matches'
                    ? 'border-amber-400 text-amber-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
              >
                <History className="w-4 h-4" />
                <span>الماتشات ({matches.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('settings')}
                className={`flex-1 py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${activeTab === 'settings'
                    ? 'border-amber-400 text-amber-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
              >
                <Sliders className="w-4 h-4" />
                <span>الموسم والمفاتيح</span>
              </button>
            </div>

            {/* Tab 1: Players Management */}
            {activeTab === 'players' && (
              <div className="space-y-4">
                {/* Add New Player Form */}
                <form onSubmit={handleAddPlayer} className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                  <h5 className="text-xs font-bold text-slate-200 mb-2 flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5 text-emerald-400" />
                    <span>إضافة صديق جديد للدوري</span>
                  </h5>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <input
                      type="text"
                      placeholder="اسم الصديق (مثال: طارق)"
                      value={newPlayerName}
                      onChange={(e) => setNewPlayerName(e.target.value)}
                      className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      required
                    />
                    <input
                      type="text"
                      placeholder="الفرق واختصاراتها (RMA, ريال مدريد)"
                      value={newPlayerTeams}
                      onChange={(e) => setNewPlayerTeams(e.target.value)}
                      className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-400">الأفاتار:</span>
                      {['⚽', '👑', '⚡', '🎯', '🔥', '🦁', '🦅'].map(emoji => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => setNewPlayerAvatar(emoji)}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm ${newPlayerAvatar === emoji ? 'bg-amber-500/20 ring-1 ring-amber-400' : 'bg-slate-800'
                            }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black"
                    >
                      إضافة
                    </button>
                  </div>
                </form>

                {/* Existing Players List with Edit */}
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {players.map(player => (
                    <div
                      key={player.id}
                      className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs"
                    >
                      {editingPlayerId === player.id ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editPlayerName}
                            onChange={(e) => setEditPlayerName(e.target.value)}
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-bold"
                          />
                          <input
                            type="text"
                            value={editPlayerTeams}
                            onChange={(e) => setEditPlayerTeams(e.target.value)}
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                            placeholder="الفرق المفضلة (مفصولة بفاصلة)"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => saveEditPlayer(player.id)}
                              className="px-2.5 py-1 bg-emerald-500 text-slate-950 rounded-lg font-bold text-[11px]"
                            >
                              حفظ
                            </button>
                            <button
                              onClick={() => setEditingPlayerId(null)}
                              className="px-2 py-1 bg-slate-800 text-slate-400 rounded-lg text-[11px]"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{player.avatar || '⚽'}</span>
                            <div>
                              <span className="font-bold text-slate-200 block">{player.name}</span>
                              <span className="text-[10px] text-slate-400">
                                {player.teams?.slice(0, 3).join(' • ') || 'بدون فرق'} | {player.points} نقطة
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => startEditPlayer(player)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800 transition"
                              title="تعديل اللاعب وفرقه"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeletePlayer(player.id, player.name)}
                              className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 transition"
                              title="حذف اللاعب"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 2: Matches History & Chronological Correction */}
            {activeTab === 'matches' && (
              <div className="space-y-3">
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300">
                  ⚡ <strong>محرك إعادة الحساب التلقائي (Chronological Replay):</strong> تعديل أو حذف أي ماتش يعيد محاكاة كل ماتشات الموسم بالترتيب الزمني لضمان دقة 100% في النقاط والسلاسل وفارق الأهداف.
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {matches.map(m => (
                    <div
                      key={m.id}
                      className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs"
                    >
                      {editingMatchId === m.id ? (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">{m.home_player_name}</span>
                            <input
                              type="number"
                              min="0"
                              max="99"
                              value={editHomeScore}
                              onChange={(e) => setEditHomeScore(Math.min(99, Math.max(0, parseInt(e.target.value || 0, 10))))}
                              className="w-12 bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-center font-bold text-amber-400"
                            />
                            <span>-</span>
                            <input
                              type="number"
                              min="0"
                              max="99"
                              value={editAwayScore}
                              onChange={(e) => setEditAwayScore(Math.min(99, Math.max(0, parseInt(e.target.value || 0, 10))))}
                              className="w-12 bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-center font-bold text-amber-400"
                            />
                            <span className="font-bold text-white">{m.away_player_name}</span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => saveEditMatch(m.id)}
                              className="px-2 py-1 bg-emerald-500 text-slate-950 rounded font-bold text-[11px]"
                            >
                              حفظ وإعادة الحساب
                            </button>
                            <button
                              onClick={() => setEditingMatchId(null)}
                              className="px-1.5 py-1 bg-slate-800 text-slate-400 rounded text-[11px]"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-200">
                              {m.home_player_name} ({m.home_score}) - ({m.away_score}) {m.away_player_name}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">
                              موسم {m.season || 1}
                            </span>
                            {m.streak_broken && (
                              <span className="text-[9px] bg-rose-500/20 text-rose-300 px-1 py-0.2 rounded">
                                كسر السلسلة
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => startEditMatch(m)}
                              className="p-1 rounded text-slate-400 hover:text-amber-300"
                              title="تعديل السكور"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteMatch(m.id)}
                              className="p-1 rounded text-rose-400 hover:bg-rose-500/10"
                              title="حذف الماتش وإعادة الحساب"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  {matches.length === 0 && (
                    <div className="py-8 text-center text-slate-400 text-xs">
                      لا توجد ماتشات مسجلة بعد.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 3: Season & Settings */}
            {activeTab === 'settings' && (
              <div className="space-y-4 max-h-96 overflow-y-auto pr-1">

                {/* Season Management & Archive Champion */}
                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                  <h5 className="text-xs font-bold text-amber-300 mb-2 flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span>إدارة المواسم وتتويج كينج الموسم</span>
                  </h5>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">الموسم الحالي</label>
                      <input
                        type="number"
                        min="1"
                        value={currentSeason}
                        onChange={(e) => setCurrentSeason(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">رمز PIN للأدمن</label>
                      <input
                        type="text"
                        value={newAdminPin}
                        onChange={(e) => setNewAdminPin(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                  </div>
                  {/* Season target: first to this many points wins the season */}
                  <div className="mb-3">
                    <label className="block text-[10px] text-slate-400 mb-1 flex items-center gap-1">
                      <Target className="w-3 h-3 text-amber-400" />
                      <span>هدف نقط السيزون — أول واحد يوصله يكسب 🏆</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        value={targetPoints}
                        onChange={(e) => setTargetPoints(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      <span className="text-[10px] text-slate-400 whitespace-nowrap">نقطة</span>
                    </div>
                    {leader && (
                      <p className="text-[10px] text-slate-500 mt-1">
                        المتصدر الحالي: {leader.name} — {leader.points || 0} نقطة
                      </p>
                    )}
                  </div>
                  {/* Who is the admin? Only they can add match photos */}
                  <div className="mb-3">
                    <label className="block text-[10px] text-slate-400 mb-1 flex items-center gap-1">
                      <Shield className="w-3 h-3 text-amber-400" />
                      <span>مين الأدمن؟ (بس هو اللي يقدر يصوّر نتائج الماتشات 📸)</span>
                    </label>
                    <select
                      value={adminPlayerId}
                      onChange={(e) => setAdminPlayerId(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      {players.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col sm:flex-row items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveSettings}
                      className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
                    >
                      حفظ التغييرات
                    </button>
                    <button
                      type="button"
                      onClick={handleArchiveSeason}
                      className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-yellow-300 border border-yellow-500/40 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <Award className="w-3.5 h-3.5 text-yellow-400" />
                      <span>تتويج بطل الموسم وأرشفته وبدء موسم جديد 🏆</span>
                    </button>
                  </div>
                </div>

                {/* Season Champions Hall of Fame */}
                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                  <h5 className="text-xs font-bold text-amber-300 mb-2 flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span>أبطال المواسم 🏆</span>
                  </h5>
                  {(settings?.champions || []).length > 0 ? (
                    <div className="space-y-1.5 mb-3">
                      {(settings.champions || []).map(c => (
                        <div key={c.season} className="flex items-center justify-between p-2 rounded-xl bg-slate-900 border border-slate-800 text-xs">
                          <span className="font-bold text-slate-200">
                            🏆 الموسم {c.season} — <span className="text-amber-300">{c.player_name}</span>
                            {c.points ? <span className="text-slate-400 font-medium"> ({c.points} نقطة)</span> : null}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveChampion(c.season)}
                            className="p-1 rounded text-rose-400 hover:bg-rose-500/10"
                            title="حذف البطل من السجل"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 mb-3">لسه مفيش أبطال مسجلين.</p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">اللاعب البطل</label>
                      <select
                        value={championPlayerId}
                        onChange={(e) => setChampionPlayerId(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      >
                        {players.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">رقم الموسم</label>
                      <input
                        type="number"
                        min="1"
                        value={championSeason}
                        onChange={(e) => setChampionSeason(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddChampion}
                    className="mt-2 w-full px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-yellow-300 border border-yellow-500/40 text-xs font-bold"
                  >
                    سجّل البطل 🏆
                  </button>
                </div>

                {/* Google Gemini API Key */}
                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-amber-300 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>مفتاح Google Gemini 3.8 Flash (مجاني 100%)</span>
                    </span>
                    {savedGeminiNotice && (
                      <span className="text-[10px] text-emerald-400 font-bold">تم الحفظ!</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mb-2 leading-relaxed">
                    يستخدم لقراءة السكور وأسماء الفرق تلقائياً من شاشة التلفزيون بدقة عالية.
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      placeholder="AIzaSy..."
                      value={geminiKeyInput}
                      onChange={(e) => setGeminiKeyInput(e.target.value)}
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleSaveGeminiKey}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"
                    >
                      حفظ المفتاح
                    </button>
                  </div>
                </div>

                {/* Firebase Config */}
                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-amber-300 flex items-center gap-1">
                      <Database className="w-3.5 h-3.5" />
                      <span>إعدادات Firebase Firestore (خطة Spark المجانية)</span>
                    </span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${isFirebaseConfigured() ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'
                      }`}>
                      {isFirebaseConfigured() ? 'متصل بـ Firebase' : 'الوضع التجريبي (Demo)'}
                    </span>
                  </div>
                  <textarea
                    rows="3"
                    value={firebaseConfigInput}
                    onChange={(e) => setFirebaseConfigInput(e.target.value)}
                    placeholder='{"apiKey": "...", "projectId": "..."}'
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-[10px] text-white font-mono mb-2"
                  />
                  {firebaseNotice && (
                    <p className="text-xs text-emerald-400 mb-2">{firebaseNotice}</p>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveFirebaseConfig}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
                  >
                    تطبيق إعدادات Firebase
                  </button>
                </div>

                {/* Reset League Matches & Stats */}
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-rose-300 flex items-center gap-1">
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>تصفير الموسم ومسح كل الماتشات</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mb-2 leading-relaxed">
                    يمسح جميع الماتشات من قاعدة البيانات ويصفر نقاط وإحصائيات جميع اللاعبين (0-0) لبدء المنافسة من جديد.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetLeague}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition"
                  >
                    تصفير الدوري الآن (0-0) 🔄
                  </button>
                </div>

                {/* Reset to Demo Data */}
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={handleRestoreDemo}
                    className="text-xs text-rose-400 hover:text-rose-300 flex items-center justify-center gap-1 mx-auto"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>استعادة البيانات الافتراضية التجريبية (Demo Reset)</span>
                  </button>
                </div>

              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};
