import React, { useState, useEffect } from 'react';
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
import { ChampionModal } from './components/ChampionModal';

import { 
  subscribeToPlayers, 
  subscribeToMatches, 
  subscribeToSettings, 
  recordMatch,
  getSeasonChampion,
  archiveSeasonAndReset,
  saveAdminSettings
} from './services/firebase';
import { broadcastMatchPush } from './services/notifications';

export function App() {
  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [settings, setSettings] = useState({ admin_pin: '1234', current_season: 1 });

  // Segmented Tab: 'standings' | 'matches'
  const [activeMainTab, setActiveMainTab] = useState('standings');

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

  // Season champion celebration (first to the target points wins)
  const [showChampion, setShowChampion] = useState(false);
  const [dismissedChampionKey, setDismissedChampionKey] = useState(null);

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

  // Check if first launch / user selection needed
  useEffect(() => {
    if (players.length > 0 && !currentPlayerId) {
      setShowOnboarding(true);
    }
  }, [players, currentPlayerId]);

  const currentPlayer = players.find(p => p.id === currentPlayerId);

  // Admin gate: only the admin player can add match photos (scan).
  // Falls back to the player named "ياسو" when no admin is set yet;
  // if no admin can be determined, everyone can scan (legacy behaviour).
  const adminPlayerId = settings?.admin_player_id
    || players.find(p => (p.name || '').trim() === 'ياسو')?.id
    || null;
  const adminPlayer = players.find(p => p.id === adminPlayerId) || null;
  const isAdmin = !adminPlayerId || currentPlayerId === adminPlayerId;

  // Season champions hall of fame (shared via settings)
  const champions = settings?.champions || [];

  // Season race: first player to reach the target points wins the season
  const targetPoints = settings?.season_target_points || 30;
  const champion = getSeasonChampion(players, targetPoints);
  const championKey = champion ? `${settings?.current_season || 1}:${champion.id}` : null;

  // Celebrate once when a champion emerges (per season + player)
  useEffect(() => {
    if (!champion || !championKey) return;
    if (dismissedChampionKey === championKey) return;
    setShowChampion(true);
    try {
      confetti({
        particleCount: 160,
        spread: 100,
        origin: { y: 0.6 },
        colors: ['#f59e0b', '#10b981', '#38bdf8', '#fbbf24', '#ffffff']
      });
      setTimeout(() => {
        try { confetti({ particleCount: 100, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors: ['#f59e0b', '#fbbf24', '#ffffff'] }); } catch {}
        try { confetti({ particleCount: 100, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors: ['#f59e0b', '#fbbf24', '#ffffff'] }); } catch {}
      }, 350);
    } catch (e) {
      console.warn('Champion confetti failed', e);
    }
  }, [champion, championKey, dismissedChampionKey]);

  // Archive the finished season and start the next one
  const handleArchiveChampion = async () => {
    if (!champion) return;
    const seasonNumber = settings?.current_season || 1;
    await archiveSeasonAndReset(players, seasonNumber, champion);
    // Also record the champion in the shared hall of fame (settings),
    // so it shows in the champion's profile on every device.
    const existingChampions = settings?.champions || [];
    const alreadyRecorded = existingChampions.some(
      (c) => Number(c.season) === Number(seasonNumber) && c.player_id === champion.id
    );
    if (!alreadyRecorded) {
      await saveAdminSettings({
        champions: [...existingChampions, {
          season: Number(seasonNumber),
          player_id: champion.id,
          player_name: champion.name,
          points: champion.points || 0,
          tens: champion.tens || 0
        }]
      });
    }
    setDismissedChampionKey(null);
    setShowChampion(false);
  };

  const handleSelectUser = (player) => {
    setCurrentPlayerId(player.id);
    localStorage.setItem('kog_current_user_id', player.id);
    setShowOnboarding(false);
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

  // Record a match from scan or manual modal
  const handleConfirmMatch = async (matchPayload) => {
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
          isAdmin={isAdmin}
          adminName={adminPlayer?.name || 'الأدمن'}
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
          <StandingsTable
            players={players}
            currentPlayerId={currentPlayerId}
            targetPoints={targetPoints}
            onSelectPlayer={(p) => setSelectedProfilePlayer(p)}
          />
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
          <span className="inline-block animate-bounce-soft">👑</span>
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
          allPlayers={players}
          champions={champions}
          currentSeason={settings?.current_season || 1}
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
        />
      )}

      {/* Season Champion Celebration Modal */}
      {showChampion && champion && (
        <ChampionModal
          champion={champion}
          seasonNumber={settings?.current_season || 1}
          targetPoints={targetPoints}
          onArchive={handleArchiveChampion}
          onClose={() => {
            setShowChampion(false);
            setDismissedChampionKey(championKey);
          }}
        />
      )}

    </div>
  );
}

export default App;
