// Seed / Demo Data for "كينج اوف جيم" with "التعشير" (10+ Goals) rules
// Points: Normal win (<10 goals) = 1 pt, "تعشير" win (>=10 goals) = 2 pts (1 win + 1 bonus)

export const TROLLING_MESSAGES = [
  "روح العب صب واي أحسن يا [Loser] 🚇😂",
  "تم التعشير بنجاح! اركن الدراع على جنب يا [Loser] 🎮💀",
  "النتيجة دي محتاجة محضر في القسم يا [Loser] 🚓🚨",
  "شبكتك اتخرمت يا [Loser].. محتاجين نجار 🥅🔨",
  "فوق يا [Loser] الماتش خلص من الشوط الأول ⏰🤣",
  "عيب في حقك والله يا [Loser].. اعتزل أحسن 🏳️😂"
];

export const getRandomTrollingMessage = (loserName) => {
  const template = TROLLING_MESSAGES[Math.floor(Math.random() * TROLLING_MESSAGES.length)];
  return template.replace(/\[Loser\]/g, loserName);
};

export const INITIAL_PLAYERS = [
  {
    id: "yasoo",
    name: "ياسو",
    avatar: "👑",
    color: "#f59e0b",
    teams: ["برشلونة", "FC Barcelona", "Barcelona"],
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
  },
  {
    id: "sona",
    name: "سونا",
    avatar: "⚡",
    color: "#10b981",
    teams: ["ريال مدريد", "Real Madrid", "RMA"],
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
  },
  {
    id: "ahmed",
    name: "أحمد",
    avatar: "🎯",
    color: "#38bdf8",
    teams: ["أتلتيكو مدريد", "Atlético Madrid", "ريال مدريد"],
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
  },
  {
    id: "brsh",
    name: "برش",
    avatar: "🛡️",
    color: "#a855f7",
    teams: ["ألمانيا", "Germany", "بايرن ميونخ"],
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
  }
];

export const INITIAL_MATCHES = [];

export const INITIAL_SETTINGS = {
  admin_pin: "1234",
  current_season: 1,
  league_name: "دوري كينج اوف جيم 2026",
  // Season race: first player to reach this many points wins the season
  season_target_points: 30,
  // Only this player (by id) can add match photos; null = fall back to the
  // player named "ياسو", and if none exists everyone can scan (legacy)
  admin_player_id: null,
  // Season champions hall of fame: [{ season, player_id, player_name, points, tens }]
  champions: []
};
