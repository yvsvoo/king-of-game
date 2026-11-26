import { getApp } from 'firebase/app';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';
import { getStoredFirebaseConfig, updatePlayer } from './firebase';

let messagingInstance = null;

export const initMessaging = async () => {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return null;
  }

  try {
    const config = getStoredFirebaseConfig();
    if (!config) return null;

    const app = getApp();
    messagingInstance = getMessaging(app);
    return messagingInstance;
  } catch (e) {
    console.warn('Messaging init warning:', e);
    return null;
  }
};

export const requestNotificationPermission = async (currentPlayer) => {
  if (!('Notification' in window)) {
    alert('متصفحك لا يدعم الإشعارات اللحظية');
    return false;
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return false;
    }

    const messaging = await initMessaging();
    if (!messaging) {
      console.log('Firebase messaging not initialized (needs vapidKey or live credentials)');
      return true;
    }

    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    const token = await getToken(messaging, { vapidKey });

    if (token && currentPlayer) {
      const existingTokens = currentPlayer.fcm_tokens || [];
      if (!existingTokens.includes(token)) {
        await updatePlayer(currentPlayer.id, {
          fcm_tokens: [...existingTokens, token]
        });
      }
    }

    return true;
  } catch (error) {
    console.warn('Error enabling notifications:', error);
    return false;
  }
};

/**
 * Broadcasts push notification via Vercel serverless function
 * Formats:
 * - On 10+ Goals (التعشير): Includes the trolling message & badge
 * - On Streak Broken: Mentions the broken streak milestone
 * - On Normal Win: Mentions score and active streak
 */
export const broadcastMatchPush = async ({ matchData, allPlayers }) => {
  try {
    const allTokens = [];
    allPlayers.forEach(p => {
      if (Array.isArray(p.fcm_tokens)) {
        p.fcm_tokens.forEach(t => {
          if (t && !allTokens.includes(t)) allTokens.push(t);
        });
      }
    });

    const homeName = matchData.home_player_name;
    const awayName = matchData.away_player_name;
    const homeScore = matchData.home_score;
    const awayScore = matchData.away_score;
    const isTens = matchData.is_tens || Math.max(homeScore, awayScore) >= 10;
    const trollingMessage = matchData.trolling_message;
    const streakBroken = matchData.streak_broken;

    const winnerName = homeScore > awayScore ? homeName : awayName;
    const loserName = homeScore > awayScore ? awayName : homeName;
    const winnerPlayer = allPlayers.find(p => p.name === winnerName);
    const winnerStreak = winnerPlayer?.current_streak || 1;

    let bodyText = '';

    if (isTens && trollingMessage) {
      bodyText = `🔟 تعشير! ${homeName} (${homeScore}) - (${awayScore}) ${awayName}! "${trollingMessage}"`;
    } else if (streakBroken) {
      bodyText = `😱 كاسر الاستريك! ${winnerName} وقف سلسلة انتصارات ${loserName} بنتيجة ${homeScore}-${awayScore}!`;
    } else if (homeScore === awayScore) {
      bodyText = `⚖️ تعادل جديد: ${homeName} (${homeScore}) - (${awayScore}) ${awayName}!`;
    } else {
      let streakText = '';
      if (winnerStreak >= 5) streakText = ` (⚡ ${winnerStreak} انتصارات متتالية!)`;
      else if (winnerStreak >= 3) streakText = ` (🔥 ${winnerStreak} انتصارات متتالية!)`;
      bodyText = `نتيجة جديدة: ${homeName} (${homeScore}) - (${awayScore}) ${awayName}${streakText}`;
    }

    const payload = {
      title: '👑 كينج اوف جيم',
      body: bodyText,
      tokens: allTokens,
      matchData
    };

    const res = await fetch('/api/send-notification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    return data;
  } catch (err) {
    console.warn('Failed to broadcast push notification:', err);
    return null;
  }
};
