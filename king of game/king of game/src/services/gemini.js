import { GoogleGenerativeAI } from '@google/generative-ai';

const DEFAULT_GEMINI_KEY = '';

/**
 * Get Gemini API Key from localStorage, env, or built-in default
 */
export const getGeminiApiKey = () => {
  return localStorage.getItem('kog_gemini_api_key') || import.meta.env.VITE_GEMINI_API_KEY || DEFAULT_GEMINI_KEY;
};

export const setGeminiApiKey = (key) => {
  if (key) {
    localStorage.setItem('kog_gemini_api_key', key.trim());
  } else {
    localStorage.removeItem('kog_gemini_api_key');
  }
};

export const getGroqApiKey = () => {
  return localStorage.getItem('kog_groq_api_key') || import.meta.env.VITE_GROQ_API_KEY || '';
};

export const setGroqApiKey = (key) => {
  if (key) {
    localStorage.setItem('kog_groq_api_key', key.trim());
  } else {
    localStorage.removeItem('kog_groq_api_key');
  }
};

/**
 * Compresses an image file client-side using object URLs for ultra-low memory on mobile.
 * Downscales to max 800px width/height and quality 0.75 for fast upload over mobile data.
 */
export const compressImage = (file, maxDimension = 800, quality = 0.75) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('لم يتم تحديد أي ملف صورة'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      if (!width || !height) {
        width = 800;
        height = 600;
      }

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
      if (!ctx) {
        reject(new Error('فشل إنشاء مساحة رسم للصورة'));
        return;
      }

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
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

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      // Fallback to FileReader if objectUrl fails on some Android webviews
      const reader = new FileReader();
      reader.onload = (e) => {
        const fallbackImg = new Image();
        fallbackImg.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = Math.min(fallbackImg.width, maxDimension);
          canvas.height = Math.round((canvas.width * fallbackImg.height) / fallbackImg.width);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(fallbackImg, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve({
            dataUrl,
            base64: dataUrl.split(',')[1],
            mimeType: 'image/jpeg',
            width: canvas.width,
            height: canvas.height
          });
        };
        fallbackImg.onerror = () => reject(new Error('تعذر قراءة الصورة من الهاتف. حاول اختيارها من المعرض'));
        fallbackImg.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('فشل قراءة ملف الصورة'));
      reader.readAsDataURL(file);
    };

    img.src = objectUrl;
  });
};

/**
 * Promise wrapper with timeout (12s for mobile networks)
 */
const withTimeout = (promise, ms = 12000) => {
  return Promise.race([
    promise,
    new Promise((_, reject) => 
      setTimeout(() => reject(new Error(`Timeout: السيرفر استغرق وقتاً طويلاً (${ms/1000} ثانية)`)), ms)
    )
  ]);
};

// Waterfall list of models for maximum reliability and zero 503 downtime
// Order matters for the free quota: gemini-3.5-flash-lite first (500 requests/day free),
// then gemini-flash-lite-latest and gemini-3.8-flash (20 requests/day each).
const CANDIDATE_VISION_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.8-flash'
];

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

// Team-name placeholders the code itself fills in when the AI found nothing.
const PLACEHOLDER_TEAMS = ['فريق الذهاب', 'فريق الإياب', 'فريق الأرض', 'فريق الضيف', 'فريق', ''];

// Does this detected team name match a known club or any league player's fixed team?
// (normalizeText / getClubCanonicalGroup are defined below; they are only called
// at scan time, after the whole module has loaded.)
const isRecognizableTeam = (team, players = []) => {
  const norm = normalizeText(team || '');
  if (!norm) return false;
  if (getClubCanonicalGroup(norm) !== null) return true;
  for (const p of players) {
    for (const t of (p.teams || [])) {
      const normTeam = normalizeText(t);
      if (!normTeam) continue;
      if (norm === normTeam) return true;
      if (norm.includes(normTeam) || normTeam.includes(norm)) return true;
    }
  }
  return false;
};

const NO_MATCH_ERROR = 'الصورة لا تُظهر نتيجة ماتش واضحة — جرّب صورة أوضح لشاشة نتيجة الماتش، أو أدخل النتيجة يدوياً من الصورة.';

/**
 * Rejects detections that are not a real match result screen, so the app falls
 * back to manual entry (which requires the player's PIN) instead of showing a
 * made-up "verified" result (e.g. a hallucinated 0-0 from a random photo).
 * A real 0-0 draw with readable team names still passes — only unreadable or
 * unrecognizable 0-0 results are rejected.
 * NOTE: the model's player_id guesses are NOT treated as evidence on their own —
 * they come from the same possibly-hallucinated response as the team names, so
 * empty team names reject the result even when player_ids are present.
 */
const validateDetection = (parsed, players = []) => {
  const homeTeam = String(parsed?.home_team || '').trim();
  const awayTeam = String(parsed?.away_team || '').trim();
  const homeScore = sanitizeRealisticScore(parsed?.home_score);
  const awayScore = sanitizeRealisticScore(parsed?.away_score);

  // 1. The model itself says this is not a match screen.
  if (parsed?.no_match === true) {
    throw new Error(NO_MATCH_ERROR);
  }
  // 2. No team names at all — nothing readable was found, whatever player_ids
  // the model guessed. (Live test 2026-11-28: a non-match photo returned empty
  // team names with guessed player_ids and slipped through the old check.)
  const homeEmpty = !homeTeam || PLACEHOLDER_TEAMS.includes(homeTeam);
  const awayEmpty = !awayTeam || PLACEHOLDER_TEAMS.includes(awayTeam);
  if (homeEmpty && awayEmpty) {
    throw new Error(NO_MATCH_ERROR);
  }
  // 3. Same team on both sides — a hallucinated or broken read.
  if (homeTeam && awayTeam && homeTeam.toLowerCase() === awayTeam.toLowerCase()) {
    throw new Error(NO_MATCH_ERROR);
  }
  // 4. Same player identified on both sides — a hallucinated or broken read.
  if (parsed?.home_player_id && parsed.home_player_id === parsed?.away_player_id) {
    throw new Error(NO_MATCH_ERROR);
  }
  // 5. A 0-0 where neither team is recognizable as a real club or a league
  // player's team — the classic hallucinated "safe" result for a non-match photo.
  if (homeScore === 0 && awayScore === 0 &&
      !isRecognizableTeam(homeTeam, players) && !isRecognizableTeam(awayTeam, players)) {
    throw new Error(NO_MATCH_ERROR);
  }
};

/**
 * Analyzes TV/Monitor photo using multi-model fallback waterfall with realistic score enforcement.
 * Accepts optional allPlayers to teach the AI which friends play which clubs.
 */
export const analyzeMatchPhotoWithGemini = async (base64Image, mimeType = 'image/jpeg', allPlayers = []) => {
  const apiKey = getGeminiApiKey();
  const groqKey = getGroqApiKey();

  // If no API key is available
  if (!apiKey && !groqKey) {
    throw new Error('لم يتم تعيين مفتاح الذكاء الاصطناعي (Gemini / Groq)');
  }

  // Construct players knowledge for AI context
  const playersContext = allPlayers.length > 0 
    ? `\nKNOWN LEAGUE PLAYERS & THEIR FIXED TEAMS (CRITICAL - MAP EACH SIDE TO ITS PLAYER):\n` + 
      allPlayers.map(p => `- player_id: "${p.id}" | name: "${p.name}" | fixed_teams: [${(p.teams || []).join(', ')}]`).join('\n')
    : '';

  const prompt = `You are an expert sports video game scoreboard scanner (EA Sports FC, eFootball, FIFA, PES).
Inspect this TV/monitor photo carefully — whether it is a live match HUD or the post-match statistics screen (Match Facts / ملخص المباراة / إحصائيات المباراة).

FIRST — CHECK THAT THIS IS A MATCH SCREEN AT ALL:
- If the image does NOT clearly show a football match scoreboard or result screen (two teams and a goals score), do NOT invent teams, players, or a score. This includes random photos, landscapes, people, text, menus, or anything that is not a match result screen.
- In that case return "no_match": true with empty team names ("") and 0 scores.
- NEVER invent a team name, a score, or a player_id. If a team name or a score is not clearly readable in the image, leave it empty ("") / null — do not guess.

CRITICAL SCORE EXTRACTION INSTRUCTIONS:
- The match score is the FINAL GOALS SCORE (e.g. 2-1, 3-0, 4-2, 1-0, 0-0).
- The score is usually shown at the VERY TOP banner between the two team names or club crests.
- DO NOT confuse the score with match statistics numbers below it (such as Shots, Tackles, Passes like 131/148, Corners, Possession)! Only extract actual goals scored (0 to 25).
- If the image shows stats (like Corners 3-4, Fouls 3-4, Passes), look at the header above them for the real goals.
${playersContext}

Extract:
1. "home_team": Team on the LEFT / Home (e.g., "Atlético San Luis", "San Luis", "Atlético Madrid", "FC Barcelona", "Real Madrid").
2. "home_player_id": The matching "player_id" from KNOWN LEAGUE PLAYERS for the LEFT / Home team (or null if none match).
3. "home_score": Final goals of the Home team (small integer between 0 and 25).
4. "away_team": Team on the RIGHT / Away.
5. "away_player_id": The matching "player_id" from KNOWN LEAGUE PLAYERS for the RIGHT / Away team (or null if none match).
6. "away_score": Final goals of the Away team (small integer between 0 and 25).
7. "no_match": true ONLY when the image does not show a match result screen at all (no two teams and no goals score visible) — never invent teams or a score in that case.

CRITICAL REALISTIC SCORE RULES:
- Football match scores are strictly small integers between 0 and 25 (e.g. 2-1, 4-3, 10-2).
- NEVER output stats numbers like passes (131, 148), fouls, or minutes as scores!
- If an extracted score seems higher than 25, it is invalid and MUST be reported as 0.

Output MUST be strictly valid JSON matching this exact schema:
{
  "home_team": "string",
  "home_player_id": "string or null",
  "home_score": 0,
  "away_team": "string",
  "away_player_id": "string or null",
  "away_score": 0,
  "no_match": false
}`;

  const imagePart = {
    inlineData: {
      data: base64Image,
      mimeType
    }
  };

  let lastError = null;

  if (apiKey) {
    const genAI = new GoogleGenerativeAI(apiKey);

    // Try each model in the waterfall until one succeeds
    for (const modelName of CANDIDATE_VISION_MODELS) {
      try {
        console.log(`[Gemini Vision] Attempting model: ${modelName}...`);
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: { responseMimeType: 'application/json' }
        });

        const result = await withTimeout(model.generateContent([prompt, imagePart]), 30000);
        const response = await result.response;
        const text = response.text();
        const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleaned);

        const home_score = sanitizeRealisticScore(parsed.home_score);
        const away_score = sanitizeRealisticScore(parsed.away_score);

        // Reject hallucinated / non-match results before they can look "verified".
        validateDetection(parsed, allPlayers);

        console.log(`[Gemini Vision] Succeeded with ${modelName}:`, {
          home_team: parsed.home_team,
          home_score,
          away_team: parsed.away_team,
          away_score
        });

        return {
          home_team: String(parsed.home_team || 'فريق الذهاب'),
          home_player_id: parsed.home_player_id || null,
          home_score,
          away_team: String(parsed.away_team || 'فريق الإياب'),
          away_player_id: parsed.away_player_id || null,
          away_score,
          modelUsed: modelName,
          isSimulated: false
        };
      } catch (err) {
        console.warn(`[Gemini Vision] Model ${modelName} failed (${err.message}). Trying next...`);
        lastError = err;
      }
    }
  }

  // Final fallback: Groq API if available
  if (groqKey) {
    try {
      console.log('[Vision Fallback] Attempting Groq vision...');
      const groqResponse = await withTimeout(fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${groqKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'meta-llama/llama-4-scout-17b-16e-instruct',
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: prompt },
                { 
                  type: 'image_url', 
                  image_url: { url: `data:${mimeType};base64,${base64Image}` } 
                }
              ]
            }
          ],
          response_format: { type: 'json_object' }
        })
      }), 12000);

      if (groqResponse.ok) {
        const groqData = await groqResponse.json();
        const contentStr = groqData.choices?.[0]?.message?.content || '{}';
        const parsed = JSON.parse(contentStr);
        const home_score = sanitizeRealisticScore(parsed.home_score);
        const away_score = sanitizeRealisticScore(parsed.away_score);

        // Reject hallucinated / non-match results before they can look "verified".
        validateDetection(parsed, allPlayers);

        return {
          home_team: String(parsed.home_team || 'فريق الذهاب'),
          home_player_id: parsed.home_player_id || null,
          home_score,
          away_team: String(parsed.away_team || 'فريق الإياب'),
          away_player_id: parsed.away_player_id || null,
          away_score,
          modelUsed: 'Groq (Llama Vision)',
          isSimulated: false
        };
      }
    } catch (groqErr) {
      if (groqErr.message === NO_MATCH_ERROR) throw groqErr;
      console.warn('[Vision Fallback] Groq vision failed:', groqErr);
    }
  }

  console.error('All vision models failed:', lastError);
  // A "not a match screen" verdict must reach the user as-is (so the app opens
  // manual entry), not as a generic "server busy" message.
  if (lastError && lastError.message === NO_MATCH_ERROR) throw lastError;
  throw new Error('السيرفر مشغول حالياً في معالجة الصور. برجاء إعادة المحاولة بصورة أوضح.');
};

/**
 * Normalizes Arabic & English text (including accents like é -> e) for exact team matching
 */
const normalizeText = (text = '') => {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/[^a-z0-9\u0621-\u064A]/gi, '')
    .trim();
};

// Known FIFA / EA FC / eFootball scoreboard abbreviations, English & Arabic aliases
const CLUB_ALIAS_GROUPS = [
  ['bar', 'fcb', 'barca', 'barcelona', 'fcbarcelona', 'برشلونه', 'برسا'],
  ['rma', 'rm', 'real', 'realmadrid', 'realmadridcf', 'ريالمدريد', 'الريال'],
  ['atm', 'atleti', 'atletico', 'atleticomadrid', 'atleticodemadrid', 'clubatleticodemadrid', 'اتلتيكومدريد', 'اتلتيكو', 'اتليتكومدريد'],
  ['ger', 'deu', 'germany', 'deutschland', 'المانيا', 'مانشافت'],
  ['mil', 'acm', 'milan', 'acmilan', 'ميلان', 'ايسيميلان', 'اسيميلان'],
  ['bay', 'fcbayern', 'bayern', 'bayernmunich', 'bayernmunchen', 'بايرن', 'بايرنميونخ'],
  ['liv', 'lfc', 'liverpool', 'ليفربول'],
  ['mci', 'city', 'mancity', 'manchestercity', 'مانشسترسيتي', 'السيتي'],
  ['mun', 'utd', 'manutd', 'manchesterunited', 'مانشستريونايتد', 'اليونايتد'],
  ['ars', 'arsenal', 'ارسنال'],
  ['che', 'cfc', 'chelsea', 'تشيلسي'],
  ['psg', 'paris', 'parissaintgermain', 'باريس', 'باريسسانجيرمان'],
  ['int', 'inter', 'intermilan', 'fcinter', 'انتر', 'انترميلان'],
  ['juv', 'juve', 'juventus', 'يوفنتوس', 'اليوفي'],
  ['fra', 'france', 'فرنسا'],
  ['bra', 'brazil', 'البرازيل'],
  ['arg', 'argentina', 'الارجنتين'],
  ['eng', 'england', 'انجلترا'],
  ['esp', 'spain', 'اسبانيا'],
  ['por', 'portugal', 'البرتغال'],
  ['egy', 'egypt', 'مصر'],
  ['ahl', 'alahly', 'ahly', 'الاهلي'],
  ['zam', 'zamalek', 'الزمالك'],
  ['hil', 'alhilal', 'hilal', 'الهلال'],
  ['nas', 'alnassr', 'nassr', 'النصر'],
  ['asl', 'sanluis', 'atleticosanluis', 'atleticosanluisfc', 'سانلويس', 'اتلتيكوسانلويس', 'سانتلويس']
];

const getClubCanonicalGroup = (normStr) => {
  if (!normStr) return null;
  for (let i = 0; i < CLUB_ALIAS_GROUPS.length; i++) {
    const group = CLUB_ALIAS_GROUPS[i];
    if (group.some(alias => normStr === alias || (normStr.length >= 4 && alias.length >= 4 && (normStr.includes(alias) || alias.includes(normStr))))) {
      return i;
    }
  }
  return null;
};

/**
 * Matches detected team name (and optional AI-selected player ID) against players' registered fixed teams.
 */
export const findBestPlayerForTeam = (detectedTeam, players = [], excludePlayerId = null, aiMatchedPlayerId = null) => {
  if (!players.length) return null;

  const normDetected = normalizeText(detectedTeam || '');
  const detectedGroup = getClubCanonicalGroup(normDetected);

  // 1. Exact text or canonical alias-group match against each player's fixed teams
  if (normDetected) {
    let bestMatch = null;
    let highestScore = 0;

    for (const player of players) {
      if (excludePlayerId && player.id === excludePlayerId) continue;

      const teams = player.teams || [];
      for (const team of teams) {
        const normTeam = normalizeText(team);
        if (!normTeam) continue;

        // Exact string match
        if (normDetected === normTeam) {
          return player;
        }

        // Canonical scoreboard alias match (e.g. "BAR" <-> "FC Barcelona", "MIL" <-> "AC Milan")
        const teamGroup = getClubCanonicalGroup(normTeam);
        if (detectedGroup !== null && teamGroup !== null && detectedGroup === teamGroup) {
          return player;
        }

        // Partial substring match
        if (normDetected.includes(normTeam) || normTeam.includes(normDetected)) {
          const score = normTeam.length;
          if (score > highestScore) {
            highestScore = score;
            bestMatch = player;
          }
        }
      }
    }

    if (bestMatch) return bestMatch;
  }

  // 2. Fallback to AI's visual crest/scoreboard player identification if valid and not excluded
  if (aiMatchedPlayerId) {
    const aiPlayer = players.find(p => p.id === aiMatchedPlayerId && p.id !== excludePlayerId);
    if (aiPlayer) return aiPlayer;
  }

  return null;
};
