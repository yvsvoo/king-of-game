import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * Get Gemini API Key from localStorage or env
 */
export const getGeminiApiKey = () => {
  // Key is entered in the admin panel and stored only in this device's localStorage.
  // VITE_GEMINI_API_KEY is only a local-dev fallback: anything in VITE_* is shipped
  // inside the public JS bundle, so do NOT set it for production builds.
  return localStorage.getItem('kog_gemini_api_key') || (import.meta.env.DEV ? import.meta.env.VITE_GEMINI_API_KEY : '') || '';
};

export const setGeminiApiKey = (key) => {
  if (key) {
    localStorage.setItem('kog_gemini_api_key', key.trim());
  } else {
    localStorage.removeItem('kog_gemini_api_key');
  }
};

/**
 * Compresses an image file client-side to max 720px width/height and quality 0.72.
 * Drops payload to ~35-50KB for ultra-fast upload over mobile data/Wi-Fi.
 */
export const compressImage = (file, maxDimension = 720, quality = 0.72) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          }
        } else {
          if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64Data = dataUrl.split(',')[1];
        resolve({
          dataUrl,
          base64: base64Data,
          mimeType: 'image/jpeg',
          width,
          height
        });
      };
      img.onerror = () => reject(new Error('فشل تحميل الصورة المضغوطة'));
    };
    reader.onerror = () => reject(new Error('فشل قراءة ملف الصورة'));
  });
};

/**
 * Promise wrapper with strict timeout to prevent hangs
 */
const withTimeout = (promise, ms = 4000) => {
  return Promise.race([
    promise,
    new Promise((_, reject) => 
      setTimeout(() => reject(new Error(`Timeout: Server did not respond within ${ms}ms`)), ms)
    )
  ]);
};

// Waterfall of real, currently available Gemini models (first = preferred).
// Unknown/retired names are skipped automatically (404), so the list is safe to edit.
const CANDIDATE_VISION_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-flash-latest',
  'gemini-flash-lite-latest'
];

const MODEL_TIMEOUT_MS = 25000; // vision calls often need >4s
const MAX_ATTEMPTS_PER_MODEL = 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const errText = (err) => `${err?.status || ''} ${err?.message || ''}`.toLowerCase();
// Overloaded / rate limited / temporary failures: worth retrying
const isRetryable = (err) => /503|429|500|504|overload|unavailable|high demand|resource.?exhausted|rate|quota|timeout|fetch|network/.test(errText(err));
// Model name not available for this key: skip to next model immediately
const isModelMissing = (err) => /404|not found|not supported/.test(errText(err)) && !/503|429/.test(errText(err));
// Bad/blocked key: no point trying other models
const isKeyProblem = (err) => /api key|permission|403|401|api_key_invalid|leaked/.test(errText(err));

/**
 * Validates and clamps extracted scores to realistic football video game scores (0 to 25).
 * Numbers like 1000, 500, 2024 are coins, XP, ratings, or timers, NOT match scores.
 */
const sanitizeRealisticScore = (val) => {
  if (val === null || val === undefined) return 0;
  const num = parseInt(val, 10);
  if (isNaN(num) || num < 0) return 0;
  if (num > 25) {
    console.warn(`Extracted score (${num}) was unrealistic (>25). Resetting to 0.`);
    return 0;
  }
  return num;
};

/**
 * Analyzes TV/Monitor photo using multi-model fallback waterfall with realistic score enforcement.
 */
export const analyzeMatchPhotoWithGemini = async (base64Image, mimeType = 'image/jpeg') => {
  const apiKey = getGeminiApiKey();

  // If no API key is provided, return simulated detection
  if (!apiKey) {
    console.warn('No Gemini API Key provided. Returning fallback demo detection.');
    await new Promise(r => setTimeout(r, 1000));
    return {
      home_team: 'Real Madrid',
      home_score: 3,
      away_team: 'Barcelona',
      away_score: 1,
      isSimulated: true
    };
  }

  const prompt = `You are an expert sports video game scoreboard scanner (EA Sports FC, eFootball, FIFA, PES).
Inspect this TV/monitor photo and accurately extract:
1. "home_team": Team on the LEFT / Home.
2. "home_score": Score of the Home team (small integer between 0 and 25).
3. "away_team": Team on the RIGHT / Away.
4. "away_score": Score of the Away team (small integer between 0 and 25).

CRITICAL REALISTIC SCORE RULES:
- Football match scores are strictly small integers between 0 and 25 (e.g. 2-1, 4-3, 10-2).
- NEVER output large numbers like 100, 500, 1000, 2024, or clock minutes (e.g. 45, 90). These are coins, XP, year, or game clock, NOT the score!
- If an extracted score seems higher than 25, it is invalid and MUST be reported as 0.

Output MUST be strictly valid JSON matching this exact schema:
{
  "home_team": "string",
  "home_score": 0,
  "away_team": "string",
  "away_score": 0
}`;

  const imagePart = {
    inlineData: {
      data: base64Image,
      mimeType
    }
  };

  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError = null;

  // Try each model; retry each one with exponential backoff when overloaded
  for (const modelName of CANDIDATE_VISION_MODELS) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_MODEL; attempt++) {
      try {
        console.log(`[Gemini Vision] ${modelName} (attempt ${attempt})...`);
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: { responseMimeType: 'application/json' }
        });

        const result = await withTimeout(model.generateContent([prompt, imagePart]), MODEL_TIMEOUT_MS);
        const response = await result.response;
        const text = response.text();
        const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleaned);

        const home_score = sanitizeRealisticScore(parsed.home_score);
        const away_score = sanitizeRealisticScore(parsed.away_score);

        return {
          home_team: String(parsed.home_team || 'فريق الذهاب'),
          home_score,
          away_team: String(parsed.away_team || 'فريق الإياب'),
          away_score,
          modelUsed: modelName,
          isSimulated: false
        };
      } catch (err) {
        lastError = err;
        console.warn(`[Gemini Vision] ${modelName} attempt ${attempt} failed (${err.message})`);
        if (isKeyProblem(err)) {
          throw new Error('مفتاح Gemini غير صالح أو تم إيقافه. أدخل مفتاحاً جديداً من لوحة الإدارة.');
        }
        if (isModelMissing(err)) break; // next model
        if (!isRetryable(err) && !(err instanceof SyntaxError)) break;
        if (attempt < MAX_ATTEMPTS_PER_MODEL) {
          const delay = 1000 * 2 ** (attempt - 1) + Math.random() * 500; // ~1s, ~2s
          await sleep(delay);
        }
      }
    }
  }

  console.error('All Gemini vision models in waterfall failed:', lastError);
  const reason = String(lastError?.message || 'unknown').replace(/AIza[0-9A-Za-z_-]+/g, '[key]').slice(0, 120);
  throw new Error(`تعذر قراءة الصورة حالياً. يمكنك إعادة التصوير بزاوية أوضح أو إدخال النتيجة بالتعديل السريع.\n(السبب التقني: ${reason})`);
};

/**
 * Normalizes Arabic & English text for fuzzy team matching
 */
const normalizeText = (text = '') => {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/[^a-z0-9\u0621-\u064A]/gi, '')
    .trim();
};

/**
 * Matches detected team name against players' registered favorite teams
 */
export const findBestPlayerForTeam = (detectedTeam, players = [], excludePlayerId = null) => {
  if (!detectedTeam || !players.length) return null;
  const normDetected = normalizeText(detectedTeam);

  let bestMatch = null;
  let highestScore = 0;

  for (const player of players) {
    if (excludePlayerId && player.id === excludePlayerId) continue;

    const teams = player.teams || [];
    for (const team of teams) {
      const normTeam = normalizeText(team);
      if (!normTeam) continue;

      if (normDetected === normTeam) {
        return player;
      }

      if (normDetected.includes(normTeam) || normTeam.includes(normDetected)) {
        const score = normTeam.length;
        if (score > highestScore) {
          highestScore = score;
          bestMatch = player;
        }
      }
    }
  }

  return bestMatch;
};
