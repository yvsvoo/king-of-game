// Firebase Cloud Messaging Service Worker for background push notifications
// Free Tier - Spark Plan compatible
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

// Default config will be initialized if passed via query/indexedDB or fallback
const defaultConfig = {
  apiKey: "AIzaSyDummyKeyForFCMWorker",
  projectId: "king-of-game",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};

try {
  firebase.initializeApp(defaultConfig);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Received background message ', payload);
    const notificationTitle = payload.notification?.title || '👑 كينج اوف جيم - ماتش جديد!';
    const notificationOptions = {
      body: payload.notification?.body || 'تم تسجيل نتيجة ماتش جديدة في الدوري!',
      icon: '/pwa-192x192.png',
      badge: '/crown-icon.svg',
      data: payload.data || { url: '/' },
      vibrate: [200, 100, 200]
    };

    self.registration.showNotification(notificationTitle, notificationOptions);
  });
} catch (e) {
  console.warn('FCM Service worker initialized with fallback:', e);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = (event.notification.data && event.notification.data.url) || '/';
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});
