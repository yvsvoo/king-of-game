import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Trophy, Clock, Camera } from 'lucide-react';
import { Header } from './components/Header';
import { HeroCameraAction } from './components/HeroCameraAction';
import { StandingsTable } from './components/StandingsTable';
import { RecentMatches } from './components/RecentMatches';
import { MatchScanModal } from './components/MatchScanModal';
import { MatchShareModal } from './components/MatchShareModal';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { OnboardingModal } from './components/OnboardingModal';
import { AdminModal } from './components/AdminModal';
import { PlayerPinModal } from './components/PlayerPinModal';

import { 
  subscribeToPlayers, 
  subscribeToMatches, 
  subscribeToSettings, 
  recordMatch,
  recalculateModeStats,
  setPlayerPin,
  clearPlayerPin
} from './services/firebase';
import { broadcastMatchPush } from './services/notifications';

export function App() {
  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [settings, setSettings] = useState({ admin_pin: '1234', current_season: 1 });

  // Segmented Tab: 'standings' | 'matches'
  const [activeMainTab, setActiveMainTab] = useState('standings');

  // Standings mode tab: '1vs1' (فردي) | '2vs2' (مالتي)
  const [standingsMode, setStandingsMode] = useState('1vs1');

  // Current logged in user (stored in localStorage)
  const [currentPlayerId, setCurrentPlayerId] = useState(() => {
    return localStorage.getItem('kog_current_user_id') || '';
  });

  // Modal States
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [selectedProfilePlayer, setSelectedProfilePlayer] = useState(null);
  
  // Scanned match flow
  const [scannedData, setScannedData] = useState(null);
  const [activeShareMatch, setActiveShareMatch] = useState(null);

  // Player PIN prompt: { mode: 'create' | 'verify', player }
  // Manual match entries need the submitting player's own 4-digit PIN.
  const [pinPrompt, setPinPrompt] = useState(null);
  const pendingMatchRef = useRef(null);

  // PWA Install Prompt
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  // Realtime subscriptions
  useEffect(() => {
    const unsubPlayers = subscribeToPlayers((data) => {
      setPlayers(data);
    });

    const unsubMatches = subscribeToMatches((data) => {
      setMatches(data);
    });

    const unsubSettings = subscribeToSettings((data) => {
      setSettings(data);
    });

    return () => {
      if (typeof unsubPlayers === 'function') unsubPlayers();
      if (typeof unsubMatches === 'function') unsubMatches();
      if (typeof unsubSettings === 'function') unsubSettings();
    };
  }, []);

  // One-time backfill: split the old combined stats into _1v1 / _2v2 fields
  // from the match history (matches already store match_type).
  // recalculateModeStats only writes the per-mode fields — the combined
  // points/tens are never touched, so the current table cannot change.
  // Runs once per session, only when a player is still missing the fields.
  const modeMigrationDone = useRef(false);
  useEffect(() => {
    if (modeMigrationDone.current) return;
    if (players.length === 0 || matches.length === 0) return;
    if (!players.some(p => p.points_1v1 === undefined)) return;
    modeMigrationDone.current = true;
    recalculateModeStats(matches, players).catch(err =>
      console.warn('Mode stats backfill failed:', err)
    );
  }, [players, matches]);

  // Check if first launch / user selection needed
  useEffect(() => {
    if (players.length > 0 && !currentPlayerId) {
      setShowOnboarding(true);
    }
  }, [players, currentPlayerId]);

  const currentPlayer = players.find(p => p.id === currentPlayerId);

  const handleSelectUser = (player) => {
    setCurrentPlayerId(player.id);
    localStorage.setItem('kog_current_user_id', player.id);
    setShowOnboarding(false);
    // First time: let the player pick their own 4-digit PIN
    if (!player.pin) {
      setPinPrompt({ mode: 'create', player });
    }
  };

  // Trigger celebration confetti
  const triggerCelebration = () => {
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#f59e0b', '#10b981', '#38bdf8', '#fbbf24', '#ffffff']
      });
    } catch (e) {
      console.warn('Confetti failed', e);
    }
  };

  // Record a match from scan or manual modal.
  // Manual entries (scan failed / API offline, so the modal was editable)
  // need the submitting player's own PIN — auto-scanned results carry the
  // photo as proof, so they skip the PIN.
  const handleConfirmMatch = async (matchPayload) => {
    const isManualEntry = Boolean(scannedData?.detection?.apiError);
    if (isManualEntry) {
      if (!currentPlayer) {
        setShowOnboarding(true);
        return;
      }
      pendingMatchRef.current = matchPayload;
      setPinPrompt({
        mode: currentPlayer.pin ? 'verify' : 'create',
        player: currentPlayer
      });
      return;
    }
    await saveConfirmedMatch(matchPayload);
  };

  const saveConfirmedMatch = async (matchPayload) => {
    const newMatch = await recordMatch({
      ...matchPayload,
      submittedBy: currentPlayer?.name || 'كينج اوف جيم',
      allPlayers: players
    });

    // Fire celebration
    triggerCelebration();

    // Broadcast push notification in background
    broadcastMatchPush({
      matchData: newMatch,
      allPlayers: players
    });

    // Open WhatsApp Share Modal
    setActiveShareMatch(newMatch);
  };

  // Player PIN modal submit. Returns true on success, false on a wrong PIN.
  const handlePinSubmit = async (pin) => {
    if (!pinPrompt) return false;
    const { mode, player } = pinPrompt;
    try {
      if (mode === 'create') {
        await setPlayerPin(player.id, pin);
      } else if (String(pin) !== String(player.pin)) {
        return false;
      }
      setPinPrompt(null);
      const pending = pendingMatchRef.current;
      pendingMatchRef.current = null;
      if (pending) await saveConfirmedMatch(pending);
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  };

  const handlePinClose = () => {
    setPinPrompt(null);
    pendingMatchRef.current = null;
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 font-cairo flex flex-col selection:bg-amber-500 selection:text-slate-950">
      
      {/* Header */}
      <Header
        currentPlayer={currentPlayer}
        onSwitchPlayer={() => setShowOnboarding(true)}
        onOpenAdmin={() => setShowAdmin(true)}
        settings={settings}
        installPrompt={installPrompt}
        onInstallApp={handleInstallClick}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-4 py-4 sm:py-5">
        
        {/* Top Hero Camera Scan Button (Prominent & Easy to Reach) */}
        <HeroCameraAction
          players={players}
          onScanComplete={(data) => setScannedData(data)}
        />

        {/* Segmented Navigation Tabs: 🏆 الجدول vs ⚽ آخر الماتشات */}
        <div className="flex items-center p-1 rounded-2xl bg-slate-900/90 border border-slate-800 mb-5 max-w-xs sm:max-w-sm mx-auto shadow-xl">
          <button
            onClick={() => setActiveMainTab('standings')}
            className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
              activeMainTab === 'standings'
                ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>🏆 الجدول</span>
          </button>
          
          <button
            onClick={() => setActiveMainTab('matches')}
            className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
              activeMainTab === 'matches'
                ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>⚽ آخر الماتشات</span>
          </button>
        </div>

        {/* Tab 1: Live League Standings Table */}
        {activeMainTab === 'standings' && (
          <>
            {/* Standings Mode Tabs: ⚽ فردي vs 👥 مالتي */}
            <div className="flex items-center p-1 rounded-2xl bg-slate-900/90 border border-slate-800 mb-4 max-w-xs sm:max-w-sm mx-auto shadow-xl">
              <button
                onClick={() => setStandingsMode('1vs1')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
                  standingsMode === '1vs1'
                    ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>⚽ فردي</span>
              </button>
              <button
                onClick={() => setStandingsMode('2vs2')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
                  standingsMode === '2vs2'
                    ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>👥 مالتي</span>
              </button>
            </div>
            <StandingsTable
              players={players}
              currentPlayerId={currentPlayerId}
              mode={standingsMode}
              onSelectPlayer={(p) => setSelectedProfilePlayer(p)}
            />
          </>
        )}

        {/* Tab 2: Recent Matches Feed */}
        {activeMainTab === 'matches' && (
          <RecentMatches
            matches={matches}
            players={players}
            onShareMatch={(m) => setActiveShareMatch(m)}
            onSelectPlayer={(p) => setSelectedProfilePlayer(p)}
          />
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900/80 bg-[#0B0F19] py-6 text-center text-xs text-slate-500">
        <p className="flex items-center justify-center gap-1.5 font-bold mb-1">
          <span>👑</span>
          <span className="text-slate-300">كينج اوف جيم (King of Game)</span>
          <span>• دوري أصدقاء البلايستيشن</span>
        </p>
        <p className="text-[11px] text-slate-600">
          معالجة الصور بـ Gemini Flash مجاناً 100% • خوادم مجانية 0$
        </p>
      </footer>

      {/* MODALS */}

      {/* AI Match Scan Confirmation Modal */}
      {scannedData && (
        <MatchScanModal
          scanData={scannedData}
          players={players}
          currentSeason={settings?.current_season || 1}
          adminPin={settings?.admin_pin || '1234'}
          onClose={() => setScannedData(null)}
          onRetakePhoto={() => {
            const input = document.querySelector('input[type="file"][capture="environment"]');
            if (input) input.click();
          }}
          onConfirmMatch={handleConfirmMatch}
        />
      )}

      {/* WhatsApp Share Match Modal */}
      {activeShareMatch && (
        <MatchShareModal
          match={activeShareMatch}
          topPlayers={players}
          onClose={() => setActiveShareMatch(null)}
        />
      )}

      {/* Player Profile & Head-to-Head Modal */}
      {selectedProfilePlayer && (
        <PlayerProfileModal
          player={selectedProfilePlayer}
          currentUser={currentPlayer}
          allMatches={matches}
          onClose={() => setSelectedProfilePlayer(null)}
          onShareMatch={(m) => setActiveShareMatch(m)}
        />
      )}

      {/* First Launch Onboarding / Switch User Modal */}
      {showOnboarding && (
        <OnboardingModal
          players={players}
          onSelectUser={handleSelectUser}
          onClose={() => setShowOnboarding(false)}
          canDismiss={!!currentPlayerId}
        />
      )}

      {/* Admin Dashboard & PIN Modal */}
      {showAdmin && (
        <AdminModal
          players={players}
          matches={matches}
          settings={settings}
          onClose={() => setShowAdmin(false)}
          onDataReset={() => {}}
          onResetPlayerPin={async (id) => { await clearPlayerPin(id); }}
        />
      )}

      {/* Player PIN: create on first use, verify before manual entries */}
      {pinPrompt && (
        <PlayerPinModal
          playerName={pinPrompt.player.name}
          mode={pinPrompt.mode}
          onSubmit={handlePinSubmit}
          onClose={handlePinClose}
        />
      )}

    </div>
  );
}

export default App;
