import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  getDoc, 
  getDocs,
  setDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  writeBatch, 
  serverTimestamp 
} from 'firebase/firestore';
import { INITIAL_PLAYERS, INITIAL_MATCHES, INITIAL_SETTINGS, getRandomTrollingMessage } from './demoData';

// Retrieve config from localStorage or env
export const getStoredFirebaseConfig = () => {
  const localConfigStr = localStorage.getItem('kog_firebase_config');
  if (localConfigStr) {
    try {
      const parsed = JSON.parse(localConfigStr);
      if (parsed.apiKey && parsed.projectId) return parsed;
    } catch (e) {
      console.warn('Failed to parse stored firebase config', e);
    }
  }

  // Fallback to Vite env variables
  if (import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID) {
    return {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${import.meta.env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || `${import.meta.env.VITE_FIREBASE_PROJECT_ID}.appspot.com`,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1234567890',
      appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:1234567890:web:abcdef'
    };
  }

  return null;
};

let db = null;
let firebaseApp = null;
const config = getStoredFirebaseConfig();

if (config) {
  try {
    firebaseApp = getApps().length === 0 ? initializeApp(config) : getApp();
    db = getFirestore(firebaseApp);
  } catch (err) {
    console.error('Firebase initialization error, running in demo/offline mode:', err);
    db = null;
  }
}

export const isFirebaseConfigured = () => !!db;

// ---------------- LOCAL STORAGE FALLBACK HELPERS ---------------- //
const LOCAL_STORAGE_PLAYERS_KEY = 'kog_local_players';
const LOCAL_STORAGE_MATCHES_KEY = 'kog_local_matches';
const LOCAL_STORAGE_SETTINGS_KEY = 'kog_local_settings';
const LOCAL_STORAGE_ARCHIVE_KEY = 'kog_local_champions_archive';

const getLocalPlayers = () => {
  const val = localStorage.getItem(LOCAL_STORAGE_PLAYERS_KEY);
  if (!val) {
    localStorage.setItem(LOCAL_STORAGE_PLAYERS_KEY, JSON.stringify(INITIAL_PLAYERS));
    return INITIAL_PLAYERS;
  }
  try {
    return JSON.parse(val);
  } catch {
    return INITIAL_PLAYERS;
  }
};

const getLocalMatches = () => {
  const val = localStorage.getItem(LOCAL_STORAGE_MATCHES_KEY);
  if (!val) {
    localStorage.setItem(LOCAL_STORAGE_MATCHES_KEY, JSON.stringify(INITIAL_MATCHES));
    return INITIAL_MATCHES;
  }
  try {
    return JSON.parse(val);
  } catch {
    return INITIAL_MATCHES;
  }
};

const getLocalSettings = () => {
  const val = localStorage.getItem(LOCAL_STORAGE_SETTINGS_KEY);
  if (!val) {
    localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(INITIAL_SETTINGS));
    return INITIAL_SETTINGS;
  }
  try {
    return JSON.parse(val);
  } catch {
    return INITIAL_SETTINGS;
  }
};

// Listeners registry for local mode
const localListeners = {
  players: new Set(),
  matches: new Set(),
  settings: new Set()
};

const notifyLocal = (channel, data) => {
  localListeners[channel].forEach((cb) => {
    try { cb(data); } catch (e) { console.error(e); }
  });
};

// ---------------- SORTING HELPER ---------------- //
/**
 * Sorts players strictly according to:
 * 1. Points (DESC)
 * 2. Tens / التعشير count (DESC)
 * 3. Goal Difference (GF - GA) (DESC)
 * 4. Goals For (GF) (DESC)
 */
export const sortPlayersStandings = (players = []) => {
  return [...players].sort((a, b) => {
    const ptsA = a.points || 0;
    const ptsB = b.points || 0;
    if (ptsB !== ptsA) return ptsB - ptsA;

    const tensA = a.tens || 0;
    const tensB = b.tens || 0;
    if (tensB !== tensA) return tensB - tensA;

    const gdA = (a.gf || 0) - (a.ga || 0);
    const gdB = (b.gf || 0) - (b.ga || 0);
    if (gdB !== gdA) return gdB - gdA;

    return (b.gf || 0) - (a.gf || 0);
  });
};

// ---------------- SEASON TARGET / CHAMPION ---------------- //

/**
 * Season race: the first player to reach the target points wins the season.
 * Players come pre-sorted by the standings rules (points, then tens, then
 * goal difference, then goals scored), so the first match is the champion
 * by tie-break order. Returns the champion player object or null.
 */
export const getSeasonChampion = (players = [], targetPoints = 30) => {
  const target = Number(targetPoints) || 0;
  if (target <= 0) return null;
  return sortPlayersStandings(players).find((p) => (p.points || 0) >= target) || null;
};

// ---------------- REALTIME SUBSCRIPTIONS ---------------- //

export const subscribeToPlayers = (callback) => {
  if (db) {
    const q = collection(db, 'players');
    return onSnapshot(q, (snapshot) => {
      if (snapshot.empty) {
        callback([]);
        return;
      }
      const players = [];
      snapshot.forEach((doc) => {
        players.push({ id: doc.id, ...doc.data() });
      });
      callback(sortPlayersStandings(players));
    }, (error) => {
      console.warn('Firestore subscription failed, falling back to local mode:', error);
      callback(sortPlayersStandings(getLocalPlayers()));
    });
  } else {
    callback(sortPlayersStandings(getLocalPlayers()));
    localListeners.players.add(callback);
    return () => localListeners.players.delete(callback);
  }
};

export const subscribeToMatches = (callback) => {
  if (db) {
    const q = query(collection(db, 'matches'), orderBy('created_at', 'desc'));
    return onSnapshot(q, (snapshot) => {
      const matches = [];
      snapshot.forEach((doc) => {
        matches.push({ id: doc.id, ...doc.data() });
      });
      callback(matches);
    }, (error) => {
      console.warn('Firestore matches subscription failed:', error);
      callback(getLocalMatches());
    });
  } else {
    callback(getLocalMatches());
    localListeners.matches.add(callback);
    return () => localListeners.matches.delete(callback);
  }
};

export const subscribeToSettings = (callback) => {
  if (db) {
    const docRef = doc(db, 'settings', 'league');
    return onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        callback(docSnap.data());
      } else {
        setDoc(docRef, INITIAL_SETTINGS).then(() => callback(INITIAL_SETTINGS));
      }
    }, () => {
      callback(getLocalSettings());
    });
  } else {
    callback(getLocalSettings());
    localListeners.settings.add(callback);
    return () => localListeners.settings.delete(callback);
  }
};

// ---------------- MATCH SUBMISSION & CUSTOM TENS RULES ---------------- //

/**
 * Record a match with the custom points & "التعشير" rules:
 * - Normal Win (<10 goals): 1 pt
 * - "التعشير" Win (>=10 goals): 2 pts (1 win pt + 1 bonus pt) and tens += 1
 * - Trolling message selected if >= 10 goals
 */
export const recordMatch = async ({
  homePlayerId,
  homePlayerId2 = null,
  awayPlayerId,
  awayPlayerId2 = null,
  homeTeamDetected,
  awayTeamDetected,
  homeScore,
  awayScore,
  matchType = '1vs1',
  submittedBy = 'كينج اوف جيم',
  season = 1,
  allPlayers = []
}) => {
  const homePlayer1 = allPlayers.find(p => p.id === homePlayerId);
  const homePlayer2 = homePlayerId2 ? allPlayers.find(p => p.id === homePlayerId2) : null;
  const awayPlayer1 = allPlayers.find(p => p.id === awayPlayerId);
  const awayPlayer2 = awayPlayerId2 ? allPlayers.find(p => p.id === awayPlayerId2) : null;

  if (!homePlayer1 || !awayPlayer1) {
    throw new Error('اللاعب غير موجود في قاعدة البيانات');
  }

  const is2vs2 = matchType === '2vs2' || !!(homePlayer2 && awayPlayer2);

  // Strictly clamp to realistic video game scores (0 to 25 max)
  const hScore = Math.min(25, Math.max(0, parseInt(homeScore, 10) || 0));
  const aScore = Math.min(25, Math.max(0, parseInt(awayScore, 10) || 0));

  let winnerId = 'draw';
  if (hScore > aScore) winnerId = homePlayerId;
  else if (aScore > hScore) winnerId = awayPlayerId;

  const isHomeWinner = winnerId === homePlayerId;
  const isAwayWinner = winnerId === awayPlayerId;
  const isDraw = winnerId === 'draw';

  const winnerScore = Math.max(hScore, aScore);
  const isTens = !isDraw && winnerScore >= 10;
  const pointsAwarded = isTens ? 2 : 1;

  let trollingMessage = null;
  if (isTens) {
    const loserName = isHomeWinner 
      ? (is2vs2 ? `${awayPlayer1.name} و ${awayPlayer2?.name || ''}` : awayPlayer1.name)
      : (is2vs2 ? `${homePlayer1.name} و ${homePlayer2?.name || ''}` : homePlayer1.name);
    trollingMessage = getRandomTrollingMessage(loserName);
  }

  // Streak broken detection
  let streakBroken = false;
  if (isHomeWinner && ((awayPlayer1.current_streak || 0) >= 3 || (awayPlayer2?.current_streak || 0) >= 3)) {
    streakBroken = true;
  } else if (isAwayWinner && ((homePlayer1.current_streak || 0) >= 3 || (homePlayer2?.current_streak || 0) >= 3)) {
    streakBroken = true;
  }

  const calcStats = (p, isWin, isLoss) => {
    const updated = { ...p };
    updated.played = (updated.played || 0) + 1;
    updated.gf = (updated.gf || 0) + (isWin || (!isLoss && !isWin) ? (isWin ? Math.max(hScore, aScore) : hScore) : Math.min(hScore, aScore));
    updated.ga = (updated.ga || 0) + (isWin || (!isLoss && !isWin) ? (isWin ? Math.min(hScore, aScore) : aScore) : Math.max(hScore, aScore));

    if (isWin) {
      updated.won = (updated.won || 0) + 1;
      updated.points = (updated.points || 0) + pointsAwarded;
      if (isTens) updated.tens = (updated.tens || 0) + 1;
      const prev = updated.current_streak || 0;
      updated.current_streak = prev >= 0 ? prev + 1 : 1;
      updated.best_streak = Math.max(updated.best_streak || 0, updated.current_streak);
    } else if (isLoss) {
      updated.lost = (updated.lost || 0) + 1;
      const prev = updated.current_streak || 0;
      updated.current_streak = prev <= 0 ? prev - 1 : -1;
    } else {
      updated.drawn = (updated.drawn || 0) + 1;
      updated.current_streak = 0;
    }
    return updated;
  };

  const newHome1 = calcStats(homePlayer1, isHomeWinner, isAwayWinner);
  const newHome2 = homePlayer2 ? calcStats(homePlayer2, isHomeWinner, isAwayWinner) : null;
  const newAway1 = calcStats(awayPlayer1, isAwayWinner, isHomeWinner);
  const newAway2 = awayPlayer2 ? calcStats(awayPlayer2, isAwayWinner, isHomeWinner) : null;

  const homeNames = is2vs2 && homePlayer2 ? `${homePlayer1.name} & ${homePlayer2.name}` : homePlayer1.name;
  const awayNames = is2vs2 && awayPlayer2 ? `${awayPlayer1.name} & ${awayPlayer2.name}` : awayPlayer1.name;

  const matchData = {
    match_type: is2vs2 ? '2vs2' : '1vs1',
    home_player_id: homePlayerId,
    home_player_id_2: homePlayerId2 || null,
    away_player_id: awayPlayerId,
    away_player_id_2: awayPlayerId2 || null,
    home_player_ids: is2vs2 && homePlayerId2 ? [homePlayerId, homePlayerId2] : [homePlayerId],
    away_player_ids: is2vs2 && awayPlayerId2 ? [awayPlayerId, awayPlayerId2] : [awayPlayerId],
    home_player_name: homeNames,
    away_player_name: awayNames,
    home_team_detected: homeTeamDetected || 'فريق الأرض',
    away_team_detected: awayTeamDetected || 'فريق الضيف',
    home_score: hScore,
    away_score: aScore,
    winner_id: winnerId,
    is_tens: isTens,
    trolling_message: trollingMessage,
    streak_broken: streakBroken,
    submitted_by: submittedBy,
    season: Number(season) || 1,
    created_at: Date.now()
  };

  const playersToUpdate = [newHome1, newHome2, newAway1, newAway2].filter(Boolean);

  if (db) {
    const batch = writeBatch(db);
    const matchRef = doc(collection(db, 'matches'));

    batch.set(matchRef, {
      ...matchData,
      id: matchRef.id,
      created_at: serverTimestamp()
    });

    playersToUpdate.forEach(p => {
      const pRef = doc(db, 'players', p.id);
      batch.update(pRef, {
        played: p.played,
        won: p.won || 0,
        lost: p.lost || 0,
        drawn: p.drawn || 0,
        tens: p.tens || 0,
        gf: p.gf,
        ga: p.ga,
        points: p.points,
        current_streak: p.current_streak,
        best_streak: p.best_streak
      });
    });

    await batch.commit();
    return { ...matchData, id: matchRef.id };
  } else {
    // Local storage fallback
    const localMatches = getLocalMatches();
    const newMatch = { ...matchData, id: `m_${Date.now()}` };
    localMatches.unshift(newMatch);
    localStorage.setItem(LOCAL_STORAGE_MATCHES_KEY, JSON.stringify(localMatches));

    const localPlayers = getLocalPlayers();
    const updatedPlayers = localPlayers.map(p => {
      const found = playersToUpdate.find(u => u.id === p.id);
      return found || p;
    });
    localStorage.setItem(LOCAL_STORAGE_PLAYERS_KEY, JSON.stringify(updatedPlayers));

    notifyLocal('matches', localMatches);
    notifyLocal('players', sortPlayersStandings(updatedPlayers));
    return newMatch;
  }
};

// ---------------- CHRONOLOGICAL FULL REPLAY ENGINE ---------------- //

/**
 * Replays all matches in the current season chronologically to guarantee
 * 100% accurate points (1 pt normal, 2 pts for >=10 goals), tens count,
 * goal differences, and streaks.
 */
export const recalculateAllStats = async (matches, players, seasonNumber = null) => {
  const targetMatches = seasonNumber 
    ? matches.filter(m => (m.season || 1) === Number(seasonNumber))
    : matches;

  // Sort chronologically (oldest to newest)
  const sortedMatches = [...targetMatches].sort((a, b) => {
    const tA = a.created_at?.toMillis ? a.created_at.toMillis() : (a.created_at || 0);
    const tB = b.created_at?.toMillis ? b.created_at.toMillis() : (b.created_at || 0);
    return tA - tB;
  });

  const statsMap = {};
  players.forEach(p => {
    statsMap[p.id] = {
      played: 0,
      won: 0,
      lost: 0,
      drawn: 0,
      tens: 0,
      gf: 0,
      ga: 0,
      points: 0,
      current_streak: 0,
      best_streak: 0
    };
  });

  sortedMatches.forEach(m => {
    const homeIds = m.home_player_ids || [m.home_player_id, m.home_player_id_2].filter(Boolean);
    const awayIds = m.away_player_ids || [m.away_player_id, m.away_player_id_2].filter(Boolean);
    if (!homeIds.length || !awayIds.length) return;

    const hScore = Math.min(25, Math.max(0, Number(m.home_score) || 0));
    const aScore = Math.min(25, Math.max(0, Number(m.away_score) || 0));
    const isTens = (hScore > aScore && hScore >= 10) || (aScore > hScore && aScore >= 10);
    const isDraw = hScore === aScore;
    const isHomeWinner = hScore > aScore;
    const isAwayWinner = aScore > hScore;
    const pointsAwarded = isTens ? 2 : 1;

    homeIds.forEach(id => {
      const h = statsMap[id];
      if (!h) return;
      h.played++;
      h.gf += hScore;
      h.ga += aScore;
      if (isHomeWinner) {
        h.won++;
        if (hScore >= 10) h.tens++;
        h.points += pointsAwarded;
        h.current_streak = h.current_streak >= 0 ? h.current_streak + 1 : 1;
        h.best_streak = Math.max(h.best_streak, h.current_streak);
      } else if (isAwayWinner) {
        h.lost++;
        h.current_streak = h.current_streak <= 0 ? h.current_streak - 1 : -1;
      } else {
        h.drawn++;
        h.current_streak = 0;
      }
    });

    awayIds.forEach(id => {
      const a = statsMap[id];
      if (!a) return;
      a.played++;
      a.gf += aScore;
      a.ga += hScore;
      if (isAwayWinner) {
        a.won++;
        if (aScore >= 10) a.tens++;
        a.points += pointsAwarded;
        a.current_streak = a.current_streak >= 0 ? a.current_streak + 1 : 1;
        a.best_streak = Math.max(a.best_streak, a.current_streak);
      } else if (isHomeWinner) {
        a.lost++;
        a.current_streak = a.current_streak <= 0 ? a.current_streak - 1 : -1;
      } else {
        a.drawn++;
        a.current_streak = 0;
      }
    });
  });

  if (db) {
    const batch = writeBatch(db);
    players.forEach(p => {
      const ref = doc(db, 'players', p.id);
      batch.update(ref, statsMap[p.id] || {});
    });
    await batch.commit();
  } else {
    const updatedPlayers = players.map(p => ({
      ...p,
      ...(statsMap[p.id] || {})
    }));
    localStorage.setItem(LOCAL_STORAGE_PLAYERS_KEY, JSON.stringify(updatedPlayers));
    notifyLocal('players', sortPlayersStandings(updatedPlayers));
  }
};

export const editMatch = async (matchId, updatedFields, allMatches, allPlayers) => {
  const updatedMatches = allMatches.map(m => {
    if (m.id === matchId) {
      const home_score = Number(updatedFields.home_score ?? m.home_score);
      const away_score = Number(updatedFields.away_score ?? m.away_score);
      let winner_id = 'draw';
      if (home_score > away_score) winner_id = m.home_player_id;
      else if (away_score > home_score) winner_id = m.away_player_id;

      const winnerScore = Math.max(home_score, away_score);
      const is_tens = winner_id !== 'draw' && winnerScore >= 10;
      let trolling_message = m.trolling_message;

      if (is_tens && !trolling_message) {
        const loserPlayer = allPlayers.find(p => p.id === (winner_id === m.home_player_id ? m.away_player_id : m.home_player_id));
        trolling_message = getRandomTrollingMessage(loserPlayer?.name || 'الخاسر');
      }

      return {
        ...m,
        ...updatedFields,
        home_score,
        away_score,
        winner_id,
        is_tens,
        trolling_message
      };
    }
    return m;
  });

  if (db) {
    const matchRef = doc(db, 'matches', matchId);
    await updateDoc(matchRef, updatedFields);
  } else {
    localStorage.setItem(LOCAL_STORAGE_MATCHES_KEY, JSON.stringify(updatedMatches));
    notifyLocal('matches', updatedMatches);
  }

  await recalculateAllStats(updatedMatches, allPlayers);
};

export const deleteMatch = async (matchId, allMatches, allPlayers) => {
  const remainingMatches = allMatches.filter(m => m.id !== matchId);

  if (db) {
    await deleteDoc(doc(db, 'matches', matchId));
  } else {
    localStorage.setItem(LOCAL_STORAGE_MATCHES_KEY, JSON.stringify(remainingMatches));
    notifyLocal('matches', remainingMatches);
  }

  await recalculateAllStats(remainingMatches, allPlayers);
};

export const saveAdminSettings = async (newSettings) => {
  if (db) {
    const docRef = doc(db, 'settings', 'league');
    await setDoc(docRef, newSettings, { merge: true });
  } else {
    const current = getLocalSettings();
    const updated = { ...current, ...newSettings };
    localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(updated));
    notifyLocal('settings', updated);
  }
};

export const archiveSeasonAndReset = async (players, currentSeasonNumber, championPlayer) => {
  const nextSeason = Number(currentSeasonNumber) + 1;
  const archiveItem = {
    season: currentSeasonNumber,
    champion_name: championPlayer?.name || 'البطل',
    champion_points: championPlayer?.points || 0,
    champion_tens: championPlayer?.tens || 0,
    archived_at: Date.now()
  };

  const existingArchive = JSON.parse(localStorage.getItem(LOCAL_STORAGE_ARCHIVE_KEY) || '[]');
  existingArchive.push(archiveItem);
  localStorage.setItem(LOCAL_STORAGE_ARCHIVE_KEY, JSON.stringify(existingArchive));

  const zeroStats = {
    played: 0,
    won: 0,
    lost: 0,
    drawn: 0,
    tens: 0,
    gf: 0,
    ga: 0,
    points: 0,
    current_streak: 0,
    best_streak: 0
  };

  if (db) {
    const batch = writeBatch(db);
    players.forEach(p => {
      batch.update(doc(db, 'players', p.id), zeroStats);
    });
    const settingsRef = doc(db, 'settings', 'league');
    batch.update(settingsRef, { current_season: nextSeason });
    await batch.commit();
  } else {
    const updatedPlayers = players.map(p => ({ ...p, ...zeroStats }));
    localStorage.setItem(LOCAL_STORAGE_PLAYERS_KEY, JSON.stringify(updatedPlayers));
    const settings = getLocalSettings();
    settings.current_season = nextSeason;
    localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    notifyLocal('players', updatedPlayers);
    notifyLocal('settings', settings);
  }

  return { nextSeason, archiveItem };
};

export const addPlayer = async ({ name, teams = [], avatar = '⚽', color = '#10b981' }) => {
  const newPlayerData = {
    name: name.trim(),
    teams: teams.filter(t => t && t.trim()),
    avatar: avatar || '⚽',
    color: color || '#10b981',
    played: 0,
    won: 0,
    lost: 0,
    drawn: 0,
    tens: 0,
    gf: 0,
    ga: 0,
    points: 0,
    current_streak: 0,
    best_streak: 0,
    fcm_tokens: []
  };

  if (db) {
    const docRef = await addDoc(collection(db, 'players'), newPlayerData);
    return { id: docRef.id, ...newPlayerData };
  } else {
    const players = getLocalPlayers();
    const id = `p_${Date.now()}`;
    const full = { id, ...newPlayerData };
    players.push(full);
    localStorage.setItem(LOCAL_STORAGE_PLAYERS_KEY, JSON.stringify(players));
    notifyLocal('players', sortPlayersStandings(players));
    return full;
  }
};

export const updatePlayer = async (id, data) => {
  if (db) {
    const docRef = doc(db, 'players', id);
    await updateDoc(docRef, data);
  } else {
    const players = getLocalPlayers();
    const updated = players.map(p => (p.id === id ? { ...p, ...data } : p));
    localStorage.setItem(LOCAL_STORAGE_PLAYERS_KEY, JSON.stringify(updated));
    notifyLocal('players', sortPlayersStandings(updated));
  }
};

export const deletePlayer = async (id) => {
  if (db) {
    await deleteDoc(doc(db, 'players', id));
  } else {
    const players = getLocalPlayers().filter(p => p.id !== id);
    localStorage.setItem(LOCAL_STORAGE_PLAYERS_KEY, JSON.stringify(players));
    notifyLocal('players', sortPlayersStandings(players));
  }
};

export const resetLeagueMatchesAndStats = async (players = []) => {
  const zeroStats = {
    played: 0,
    won: 0,
    lost: 0,
    drawn: 0,
    tens: 0,
    gf: 0,
    ga: 0,
    points: 0,
    current_streak: 0,
    best_streak: 0
  };

  if (db) {
    const matchesSnap = await getDocs(collection(db, 'matches'));
    const batch = writeBatch(db);
    matchesSnap.forEach(d => {
      batch.delete(doc(db, 'matches', d.id));
    });

    players.forEach(p => {
      batch.update(doc(db, 'players', p.id), zeroStats);
    });

    await batch.commit();
  } else {
    localStorage.setItem(LOCAL_STORAGE_MATCHES_KEY, JSON.stringify([]));
    const localPlayers = getLocalPlayers().map(p => ({ ...p, ...zeroStats }));
    localStorage.setItem(LOCAL_STORAGE_PLAYERS_KEY, JSON.stringify(localPlayers));
    notifyLocal('matches', []);
    notifyLocal('players', sortPlayersStandings(localPlayers));
  }
};

export const resetToDemoData = () => {
  localStorage.setItem(LOCAL_STORAGE_PLAYERS_KEY, JSON.stringify(INITIAL_PLAYERS));
  localStorage.setItem(LOCAL_STORAGE_MATCHES_KEY, JSON.stringify(INITIAL_MATCHES));
  localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(INITIAL_SETTINGS));
  notifyLocal('players', sortPlayersStandings(INITIAL_PLAYERS));
  notifyLocal('matches', INITIAL_MATCHES);
  notifyLocal('settings', INITIAL_SETTINGS);
};

export const seedFirestoreDemoData = async () => {
  if (!db) return;
  try {
    const batch = writeBatch(db);
    INITIAL_PLAYERS.forEach(player => {
      const pRef = doc(db, 'players', player.id);
      batch.set(pRef, player);
    });
    const sRef = doc(db, 'settings', 'league');
    batch.set(sRef, INITIAL_SETTINGS);
    await batch.commit();
    console.log('Seeded Firestore with demo league data.');
  } catch (err) {
    console.error('Error seeding Firestore:', err);
  }
};
