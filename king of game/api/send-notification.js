// Vercel Serverless Function: /api/send-notification
// 100% Free Tier compatible - No Firebase Blaze Plan / Cloud Functions required!
// Broadcasts push notifications via FCM to all saved player tokens.

export default async function handler(req, res) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    const { title, body, tokens, matchData } = req.body;

    if (!tokens || !Array.isArray(tokens) || tokens.length === 0) {
      return res.status(200).json({ 
        success: true, 
        message: 'No tokens provided to notify.',
        sentCount: 0 
      });
    }

    // Lazy load firebase-admin only when credentials exist
    const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    
    if (!serviceAccountJson) {
      console.warn('FIREBASE_SERVICE_ACCOUNT_KEY not set in environment. Simulating notification broadcast.');
      return res.status(200).json({
        success: true,
        mock: true,
        message: 'Notification received by API (Configure FIREBASE_SERVICE_ACCOUNT_KEY on Vercel for live push).',
        targetedTokens: tokens.length,
        notification: { title, body, matchData }
      });
    }

    const admin = await import('firebase-admin');
    const serviceAccount = JSON.parse(serviceAccountJson);

    if (!admin.default.apps.length) {
      admin.default.initializeApp({
        credential: admin.default.credential.cert(serviceAccount)
      });
    }

    const message = {
      notification: {
        title: title || '👑 كينج اوف جيم',
        body: body || 'تم تسجيل نتيجة ماتش جديدة في دوري كينج اوف جيم!'
      },
      data: {
        url: '/',
        matchData: JSON.stringify(matchData || {})
      },
      tokens: tokens.filter(t => typeof t === 'string' && t.trim().length > 10)
    };

    if (message.tokens.length === 0) {
      return res.status(200).json({ success: true, sentCount: 0 });
    }

    const response = await admin.default.messaging().sendEachForMulticast(message);
    
    return res.status(200).json({
      success: true,
      sentCount: response.successCount,
      failureCount: response.failureCount,
      responses: response.responses
    });
  } catch (error) {
    console.error('Error sending push notification:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Internal server error while broadcasting push'
    });
  }
}
