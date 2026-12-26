
import {
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import "./App.css";
import RecordsPage from "./RecordsPage";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const WS_BASE = API_BASE.replace(/^http/, "ws");

const normalizeTeam = (name) =>
  String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");

const cricketOversToDecimal = (overs) => {
  const value = Number(overs || 0);
  const wholeOvers = Math.floor(value);
  const balls = Math.round((value - wholeOvers) * 10);

  return wholeOvers + balls / 6;
};

const calculateRunRate = (runs, overs) => {
  const decimalOvers = cricketOversToDecimal(overs);

  return decimalOvers > 0
    ? (Number(runs || 0) / decimalOvers).toFixed(2)
    : "0.00";
};

// Convert CricketData innings into team score summaries.


// Convert a Sportmonks ball into a factual delivery description.
const mapSportmonksBall = (ball, index) => {
  const score = ball.score || {};

  const batter = ball.batsman?.fullname || "Batter";
  const bowler = ball.bowler?.fullname || "Bowler";

  const runs = Number(score.runs ?? 0);
  const scoreName = String(score.name || "").trim();
  const normalizedName = scoreName.toLowerCase();

  const isWide =
    normalizedName.includes("wide") ||
    Number(score.wide || 0) > 0;

  const isNoBall =
    normalizedName.includes("no ball") ||
    normalizedName.includes("noball") ||
    Number(score.noball || 0) > 0 ||
    Number(score.noball_runs || 0) > 0;

  const isWicket = Boolean(score.is_wicket || score.out);

  let description;

  if (isWicket) {
    description = scoreName || "WICKET!";
  } else if (isWide) {
    description = scoreName || `${runs} Wide${runs === 1 ? "" : "s"}`;
  } else if (isNoBall) {
    description = scoreName || `No-ball, ${runs} runs`;
  } else if (score.six) {
    description = "SIX!";
  } else if (score.four) {
    description = "FOUR!";
  } else if (Number(score.bye || 0) > 0) {
    const value = Number(score.bye);
    description = `${value} Bye${value === 1 ? "" : "s"}`;
  } else if (Number(score.leg_bye || 0) > 0) {
    const value = Number(score.leg_bye);
    description = `${value} Leg Bye${value === 1 ? "" : "s"}`;
  } else if (runs === 0) {
    description = "No run";
  } else {
    description = `${runs} run${runs === 1 ? "" : "s"}`;
  }

  const ballNumber =
    ball.ball !== undefined && ball.ball !== null
      ? String(ball.ball)
      : `Ball ${index + 1}`;

  return {
    id: ball.id || `${ball.fixture_id}-${index}`,
    seq: index + 1,
    inningKey: String(ball.scoreboard || ""),
    overLabel: ballNumber,
    over: ballNumber,
    batter,
    bowler,
    runs,
    isLegalBall: score.ball === true,
    byeRuns: Number(score.bye || 0),
    legByeRuns: Number(score.leg_bye || 0),
    noBallRuns: Number(score.noball_runs || 0),
    isNoBall,
    isWide,
    isWicket,
    description: `${bowler} to ${batter} — ${description}`,
    commentary: "",
    rawBall: ball,
  };
};
const formatCricketOvers = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const [overs, balls] = String(value).split(".").map(Number);

  if (!Number.isFinite(overs)) return "—";

  const extraBalls = Number.isFinite(balls) ? balls : 0;

  return `${overs + Math.floor(extraBalls / 6)}.${extraBalls % 6}`;
};

const getSportmonksChaseTracker = (fixture) => {
  if (!fixture || !Array.isArray(fixture.runs)) return null;

  const formatText = [
    fixture.type,
    fixture.league?.name,
    fixture.round,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  let maxOvers = null;

  if (/t20|twenty20|big bash/.test(formatText)) {
    maxOvers = 20;
  } else if (/odi|one day|50 over/.test(formatText)) {
    maxOvers = 50;
  }

  // Don't guess the innings limit for other formats.
  if (!maxOvers) return null;

  const firstInnings = fixture.runs.find(
    (item) => Number(item.inning) === 1
  );

  const secondInnings = fixture.runs.find(
    (item) => Number(item.inning) === 2
  );

  if (!firstInnings || !secondInnings) return null;

  const target = Number(firstInnings.score || 0) + 1;
  const currentRuns = Number(secondInnings.score || 0);
  const wickets = Number(secondInnings.wickets || 0);

  const oversValue = String(secondInnings.overs ?? "0.0");
  const [completedOvers, completedBalls] = oversValue
    .split(".")
    .map(Number);

  const ballsBowled =
    (Number.isFinite(completedOvers) ? completedOvers : 0) * 6 +
    (Number.isFinite(completedBalls) ? completedBalls : 0);

  const totalBalls = maxOvers * 6;

  const ballsRemaining =
    wickets >= 10
      ? 0
      : Math.max(0, totalBalls - ballsBowled);

  const runsNeeded = Math.max(0, target - currentRuns);

  const requiredRunRate =
    ballsRemaining > 0 && runsNeeded > 0
      ? (runsNeeded / (ballsRemaining / 6)).toFixed(2)
      : "0.00";

  const currentRunRate = calculateRunRate(
    currentRuns,
    secondInnings.overs
  );

  let status = `Need ${runsNeeded} runs from ${ballsRemaining} balls`;

  if (runsNeeded === 0) {
    status = "Target reached!";
  } else if (wickets >= 10) {
    status = "Chase ended — all out";
  } else if (ballsRemaining === 0) {
    status = "Overs completed";
  }

  return {
    target,
    currentRuns,
    runsNeeded,
    wickets,
    ballsRemaining,
    requiredRunRate,
    currentRunRate,
    battingTeam:
      String(secondInnings.team_id) ===
      String(fixture.localteam?.id)
        ? fixture.localteam?.name
        : fixture.visitorteam?.name,
    status,
  };
};

const getSportmonksScorecard = (fixture, inningKey) => {
  if (!fixture) {
    return {
      batting: [],
      bowling: [],
      fallOfWickets: [],
      extras: null,
    };
  }

  const key = String(inningKey || "S1");

  const lineup = Array.isArray(fixture.lineup)
    ? fixture.lineup
    : [];

  const playerNames = new Map();

  lineup.forEach((player) => {
    if (player?.id !== undefined && player?.id !== null) {
      const name =
        player.fullname ||
        [player.firstname, player.lastname]
          .filter(Boolean)
          .join(" ") ||
        `Player #${player.id}`;

      playerNames.set(String(player.id), name);
    }
  });

  const getPlayerName = (playerId) =>
    playerNames.get(String(playerId)) ||
    `Player #${playerId ?? "Unknown"}`;

  const inningsBatting = (
    Array.isArray(fixture.batting) ? fixture.batting : []
  )
    .filter((item) => String(item.scoreboard) === key)
    .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0));

  const wicketDeliveries = (
    Array.isArray(fixture.balls) ? fixture.balls : []
  )
    .filter(
      (ball) =>
        String(ball.scoreboard) === key &&
        (ball.score?.is_wicket === true ||
          ball.score?.out === true)
    )
    .sort((a, b) => {
      const getBallOrder = (value) => {
        const [over, ball] = String(value || "0.0")
          .split(".")
          .map(Number);

        return over * 6 + ball;
      };

      return getBallOrder(a.ball) - getBallOrder(b.ball);
    });

  const dismissalByPlayer = new Map();

  wicketDeliveries.forEach((ball) => {
    const dismissedPlayerId = ball.batsmanout_id;

    if (
      dismissedPlayerId === undefined ||
      dismissedPlayerId === null
    ) {
      return;
    }

    let dismissal = ball.score?.name || "Out";

    if (ball.runout_by_id) {
      dismissal += ` (run out by ${getPlayerName(
        ball.runout_by_id
      )})`;
    } else if (ball.catchstump_id) {
      dismissal += ` (c ${getPlayerName(
        ball.catchstump_id
      )})`;
      dismissal += ` b ${getPlayerName(ball.bowler_id)}`;
    } else if (
      !dismissal.toLowerCase().includes("run out")
    ) {
      dismissal += ` b ${getPlayerName(ball.bowler_id)}`;
    }

    dismissalByPlayer.set(
      String(dismissedPlayerId),
      dismissal
    );
  });

  const batting = inningsBatting.map((item) => ({
    id: item.id,
    playerId: item.player_id,
    name: getPlayerName(item.player_id),
    dismissal:
      dismissalByPlayer.get(String(item.player_id)) ||
      "Not out",
    runs: Number(item.score || 0),
    balls: Number(item.ball || 0),
    fours: Number(item.four_x || 0),
    sixes: Number(item.six_x || 0),
    strikeRate: Number(item.rate || 0),
  }));

  const fallOfWickets = wicketDeliveries
    .map((ball, index) => {
      const dismissedPlayerId = ball.batsmanout_id;

      if (
        dismissedPlayerId === undefined ||
        dismissedPlayerId === null
      ) {
        return null;
      }

      const battingRecord = inningsBatting.find(
        (item) =>
          String(item.player_id) === String(dismissedPlayerId)
      );

      return {
        id: ball.id,
        wicket: index + 1,
        batter: getPlayerName(dismissedPlayerId),
        score: battingRecord?.fow_score ?? "—",
        over: formatCricketOvers(
  battingRecord?.fow_balls ?? ball.ball
),
        dismissal: ball.score?.name || "Wicket",
      };
    })
    .filter(Boolean);

  const bowling = (
    Array.isArray(fixture.bowling) ? fixture.bowling : []
  )
    .filter((item) => String(item.scoreboard) === key)
    .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
    .map((item) => ({
      id: item.id,
      name: getPlayerName(item.player_id),
      overs: item.overs ?? 0,
      maidens: Number(item.medians || 0),
      runs: Number(item.runs || 0),
      wickets: Number(item.wickets || 0),
      economy: Number(item.rate || 0),
    }));


const inningsBalls = (
  Array.isArray(fixture.balls) ? fixture.balls : []
).filter((ball) => String(ball.scoreboard) === key);

const extras = inningsBalls.reduce(
  (total, ball) => {
    const score = ball.score || {};
    const name = String(score.name || "").toLowerCase();

    const isWide = name.includes("wide");

    const wides = isWide
      ? Number(score.runs || 0)
      : 0;

    const noBalls = Number(score.noball_runs || 0);
    const byes = Number(score.bye || 0);
    const legByes = Number(score.leg_bye || 0);

    return {
      total: total.total + wides + noBalls + byes + legByes,
      wides: total.wides + wides,
      noBalls: total.noBalls + noBalls,
      byes: total.byes + byes,
      legByes: total.legByes + legByes,
    };
  },
  {
    total: 0,
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
  }
);

return {
  batting,
  bowling,
  fallOfWickets,
  extras,
};
};


function getSportmonksMatchResult(fixture) {
  if (!fixture) return null;

  const winnerId = Number(fixture.winner_team_id);
  const playerOfMatchId = Number(fixture.man_of_match_id);

  const winner =
    [fixture.localteam, fixture.visitorteam].find(
      (team) => Number(team?.id) === winnerId
    ) || null;

  const playerOfMatch =
    (fixture.lineup || []).find(
      (player) => Number(player.id) === playerOfMatchId
    ) ||
    (fixture.balls || [])
      .map((ball) => ball.batsman)
      .find((player) => Number(player?.id) === playerOfMatchId) ||
    (fixture.balls || [])
      .map((ball) => ball.bowler)
      .find((player) => Number(player?.id) === playerOfMatchId) ||
    null;

  return {
    result: fixture.note || "",
    winner: winner?.name || "",
    playerOfMatch:
      playerOfMatch?.fullname ||
      [playerOfMatch?.firstname, playerOfMatch?.lastname]
        .filter(Boolean)
        .join(" "),
    status: fixture.status || "",
  };
}
const mapSportmonksFixture = (fixture) => {
  const localTeam = fixture.localteam || {};
  const visitorTeam = fixture.visitorteam || {};

  const teamA = localTeam.name || "Team A";
  const teamB = visitorTeam.name || "Team B";

  const runs = Array.isArray(fixture.runs) ? fixture.runs : [];

  const innings = runs.map((run) => {
    const team =
      String(run.team_id) === String(localTeam.id)
        ? teamA
        : String(run.team_id) === String(visitorTeam.id)
          ? teamB
          : "Unknown";

    return {
      battingTeam: team,
      teamId: run.team_id,
      runs: run.score ?? 0,
      wickets: run.wickets ?? 0,
      overs: run.overs ?? 0,
      runRate: calculateRunRate(run.score, run.overs),
      inning: run.inning,
    };
  });

  const balls = Array.isArray(fixture.balls) ? fixture.balls : [];
  const deliveries = balls.map(mapSportmonksBall);

  // Determine match status using the provider's actual status.
  const statusText = String(fixture.status || "")
    .trim()
    .toLowerCase();

  const completedStatuses = [
    "finished",
    "completed",
    "ft",
    "abandoned",
    "cancelled",
    "canceled",
  ];

  const upcomingStatuses = [
    "ns",
    "not started",
    "scheduled",
    "upcoming",
    "tbd",
    "postponed",
  ];

  const liveStatuses = [
    "1st innings",
    "2nd innings",
    "3rd innings",
    "4th innings",
    "innings break",
    "lunch",
    "tea",
    "stumps",
    "live",
  ];

  let status = "UPCOMING";

  // Check completed and upcoming statuses BEFORE fixture.live.
  if (
    completedStatuses.includes(statusText) ||
    fixture.winner_team_id
  ) {
    status = "COMPLETED";
  } else if (upcomingStatuses.includes(statusText)) {
    status = "UPCOMING";
  } else if (
    fixture.live === true ||
    liveStatuses.includes(statusText) ||
    statusText.includes("innings")
  ) {
    status = "LIVE";
  }

  const id = `sportmonks-${fixture.id}`;

  const leagueName =
    fixture.league?.name ||
    fixture.round ||
    "Cricket Match";

  return {
    id,
    externalId: fixture.id,
    source: "sportmonks",
    title: leagueName,
    teamA,
    teamB,
    status,
    venue: fixture.venue?.name || "",
    date: fixture.starting_at || "",
    result: fixture.note || fixture.status || "",
    teamInfo: [
      {
        name: teamA,
        img: localTeam.image_path || "",
      },
      {
        name: teamB,
        img: visitorTeam.image_path || "",
      },
    ],
    rawMatch: fixture,
    _count: {
      deliveries: deliveries.length,
    },
    innings,
    deliveries,
  };
};
function formatMatchDateTime(dateString) {
  if (!dateString) return "Time not announced";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Time not announced";
  }

  return (
    date.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "long",
      year: "numeric",
    }) +
    " • " +
    date.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }) +
    " IST"
  );
}

function App() {
  const [activeTab, setActiveTab] = useState("ALL");
  const [activeNav, setActiveNav] = useState("Home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminStats, setAdminStats] = useState(null);
const [adminMatches, setAdminMatches] = useState([]);
const [adminUsers, setAdminUsers] = useState([]);
const [adminMessages, setAdminMessages] = useState([]);
const [adminLoading, setAdminLoading] = useState(false);
const [adminError, setAdminError] = useState("");
const [scoreMatchId, setScoreMatchId] = useState("");
const [scoreSubmitting, setScoreSubmitting] = useState(false);
const [scoreMessage, setScoreMessage] = useState("");
const [scoreError, setScoreError] = useState("");
const [authUser, setAuthUser] = useState(() => {
  try {
    return JSON.parse(localStorage.getItem("krikbuzz_user")) || null;
  } catch {
    return null;
  }
});



const [isAuthenticated, setIsAuthenticated] = useState(
  () => Boolean(
    localStorage.getItem("krikbuzz_token") &&
    authUser
  )
);

const [showAuthModal, setShowAuthModal] = useState(false);

const [authMode, setAuthMode] = useState("login");
const [authName, setAuthName] = useState("");
const [authEmail, setAuthEmail] = useState("");
const [authPassword, setAuthPassword] = useState("");
const [authError, setAuthError] = useState("");
const [authLoading, setAuthLoading] = useState(false);
const [accountType, setAccountType] = useState("FAN");
const [showPassword, setShowPassword] = useState(false);

const handleAuthSubmit = async (event) => {
  event.preventDefault();
  setAuthError("");

  if (authMode === "signup" && !authName.trim()) {
    setAuthError("Please enter your name.");
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authEmail.trim())) {
    setAuthError("Please enter a valid email address.");
    return;
  }

  if (authPassword.length < 8) {
    setAuthError("Password must contain at least 8 characters.");
    return;
  }

  setAuthLoading(true);

  try {
    const endpoint =
      authMode === "signup" ? "/api/auth/signup" : "/api/auth/login";

    const payload =
      authMode === "signup"
        ? {
            name: authName.trim(),
            email: authEmail.trim(),
            password: authPassword,
          }
        : {
            email: authEmail.trim(),
            password: authPassword,
          };

    const response = await fetch(`${API_BASE}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
if (
  response.ok &&
  data.user?.role &&
  data.user.role !== accountType
) {
  throw new Error(
    `This account is registered as ${
      data.user.role === "ADMIN" ? "Admin" : "Fan"
    }. Please select the correct account type.`
  );
}
    if (!response.ok) {
      throw new Error(data.error || "Authentication failed.");
    }

    localStorage.setItem("krikbuzz_token", data.token);
    localStorage.setItem("krikbuzz_user", JSON.stringify(data.user));


    setAuthUser(data.user);
    setIsAuthenticated(true);
    setShowAuthModal(false);
    setAuthName("");
    setAuthEmail("");
    setAuthPassword("");
    setAuthError("");
  } catch (error) {
    setAuthError(error.message || "Something went wrong.");
  } finally {
    setAuthLoading(false);
  }
};
const handleLogout = () => {
  localStorage.removeItem("krikbuzz_token");
  localStorage.removeItem("krikbuzz_user");

  setAuthUser(null);
  setIsAuthenticated(false);
  setShowAuthModal(false);
  setAuthMode("login");
  setAuthName("");
  setAuthEmail("");
  setAuthPassword("");
  setAuthError("");
  setSelectedMatch(null);
};
// Block or unblock a fan chat message.
const handleChatModeration = async (message) => {
  try {
    const token = localStorage.getItem("krikbuzz_token");
    const nextBlockedStatus = !message.isBlocked;

    const response = await fetch(
      `${API_BASE}/api/admin/chat/${message.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          isBlocked: nextBlockedStatus,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to update chat message.");
    }

    setAdminMessages((previousMessages) =>
      previousMessages.map((item) =>
        item.id === message.id
          ? { ...item, isBlocked: nextBlockedStatus }
          : item
      )
    );

    setAdminStats((previousStats) => {
      if (!previousStats) return previousStats;

      return {
        ...previousStats,
        chat: {
          ...previousStats.chat,
          blocked:
            previousStats.chat.blocked + (nextBlockedStatus ? 1 : -1),
        },
      };
    });
  } catch (error) {
    alert(error.message || "Chat moderation failed.");
  }
};
// Add a delivery from the admin dashboard.
const handleAddDelivery = async (scenario) => {
  if (!scoreMatchId) {
    setScoreError("Please select a live match first.");
    setScoreMessage("");
    return;
  }

  setScoreSubmitting(true);
  setScoreError("");
  setScoreMessage("");

  try {
    const token = localStorage.getItem("krikbuzz_token");

    const response = await fetch(
      `${API_BASE}/api/matches/${scoreMatchId}/simulate`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ scenario }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to add delivery.");
    }

    setScoreMessage(
      `${scenario.toUpperCase()} delivery added successfully.`
    );

    // Refresh the admin match list and delivery count.
    const matchesResponse = await fetch(
      `${API_BASE}/api/admin/matches`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (matchesResponse.ok) {
      const matchesData = await matchesResponse.json();
      setAdminMatches(matchesData.matches || []);
    }

    // Refresh the dashboard statistics.
    const statsResponse = await fetch(
      `${API_BASE}/api/admin/stats`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (statsResponse.ok) {
      setAdminStats(await statsResponse.json());
    }
  } catch (error) {
    setScoreError(error.message || "Failed to add delivery.");
  } finally {
    setScoreSubmitting(false);
  }
};
// Load admin dashboard data when the Admin page is opened.
useEffect(() => {
  if (activeNav !== "Admin" || authUser?.role !== "ADMIN") {
    return;
  }

  let cancelled = false;

  const loadAdminDashboard = async () => {
    setAdminLoading(true);
    setAdminError("");

    try {
      const token = localStorage.getItem("krikbuzz_token");

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const endpoints = [
        `${API_BASE}/api/admin/stats`,
        `${API_BASE}/api/admin/matches`,
        `${API_BASE}/api/admin/users`,
        `${API_BASE}/api/admin/chat`,
      ];

      const responses = await Promise.all(
        endpoints.map((url) => fetch(url, { headers }))
      );

      if (responses.some((response) => !response.ok)) {
        throw new Error("Unable to load admin dashboard data.");
      }

      const [statsData, matchesData, usersData, chatData] =
        await Promise.all(responses.map((response) => response.json()));

      if (!cancelled) {
        setAdminStats(statsData);
        setAdminMatches(matchesData.matches || []);
        setAdminUsers(usersData.users || []);
        setAdminMessages(chatData.messages || []);
      }
    } catch (error) {
      if (!cancelled) {
        setAdminError(error.message || "Failed to load admin dashboard.");
      }
    } finally {
      if (!cancelled) {
        setAdminLoading(false);
      }
    }
  };

  loadAdminDashboard();

  return () => {
    cancelled = true;
  };
}, [activeNav, authUser]);
  /** @type {[Array<Object>, Function]} */
const [matches, setMatches] = useState([]);
const [selectedPlayer, setSelectedPlayer] = useState(null);
const [playerProfileLoading, setPlayerProfileLoading] = useState(false);
const [playerProfileError, setPlayerProfileError] = useState("");
const loadPlayerProfile = async (playerId) => {
  setSelectedPlayer(null);
  setPlayerProfileLoading(true);
  setPlayerProfileError("");

  try {
    // Load the player's basic profile first.
    const response = await fetch(
      `${API_BASE}/api/players/${playerId}`
    );

    if (!response.ok) {
      throw new Error("Unable to load player profile.");
    }

    const payload = await response.json();
    const playerData = payload.data;

    // Load career records separately.
    // If career research fails, the basic profile still works.
    let careerResearch = null;
    let careerResearchAt = null;
    let careerResearchCached = false;

    try {
      const careerResponse = await fetch(
        `${API_BASE}/api/players/${playerId}/career-research`
      );

      if (careerResponse.ok) {
        const careerPayload = await careerResponse.json();

        if (careerPayload.success) {
          careerResearch = careerPayload.data;
          careerResearchAt = careerPayload.researchedAt;
          careerResearchCached = careerPayload.cached;
        }
      }
    } catch (careerError) {
      console.error(
        "Career research loading error:",
        careerError
      );
    }

    setSelectedPlayer({
      ...playerData,
      careerResearch,
      careerResearchAt,
      careerResearchCached,
    });
  } catch (error) {
    console.error("Player profile loading error:", error);
    setPlayerProfileError(
      "Player profile is currently unavailable."
    );
  } finally {
    setPlayerProfileLoading(false);
  }
};
  const [scoreboards, setScoreboards] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connectionStatuses, setConnectionStatuses] = useState({});

  const [selectedMatch, setSelectedMatch] = useState(null);
  const [matchSquad, setMatchSquad] = useState([]);
const [squadLoading, setSquadLoading] = useState(false);
const [squadError, setSquadError] = useState("");
  const sportmonksResult =
  selectedMatch?.source === "sportmonks" && selectedMatch.rawMatch
    ? getSportmonksMatchResult(selectedMatch.rawMatch)
    : null;
  const [selectedDeliveries, setSelectedDeliveries] = useState([]);
  const [selectedDeliveryInnings, setSelectedDeliveryInnings] = useState("S2");
  const [detailsLoading, setDetailsLoading] = useState(false);
// M5: Fan chat
const [chatMessages, setChatMessages] = useState([]);
const [chatText, setChatText] = useState("");
const [chatLoading, setChatLoading] = useState(false);
const [chatSending, setChatSending] = useState(false);
const [chatError, setChatError] = useState("");

// Ask the Match AI
const [askQuestion, setAskQuestion] = useState("");
const [askAnswer, setAskAnswer] = useState("");
const [askLoading, setAskLoading] = useState(false);
const [askError, setAskError] = useState("");
// M5: Load fan chat history for the selected local match.
useEffect(() => {
  if (
  !selectedMatch?.id ||
  selectedMatch.source === "cricketdata"
) {
  return;
}

  let cancelled = false;

  const loadChatHistory = async () => {
    setChatLoading(true);
    setChatError("");

    try {
      const response = await fetch(
        `${API_BASE}/api/matches/${selectedMatch.id}/chat`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load chat.");
      }

      if (!cancelled) {
        setChatMessages(data.messages || []);
      }
    } catch (error) {
      if (!cancelled) {
        setChatError(error.message);
      }
    } finally {
      if (!cancelled) {
        setChatLoading(false);
      }
    }
  };

  loadChatHistory();

  return () => {
    cancelled = true;
  };
}, [selectedMatch?.id, selectedMatch?.source]);
  // M4: Predictions and leaderboard
const [myPredictions, setMyPredictions] = useState([]);
const [leaderboard, setLeaderboard] = useState([]);
const [overallLeaderboard, setOverallLeaderboard] = useState([]);
const [overallLeaderboardLoading, setOverallLeaderboardLoading] = useState(false);
const [overallLeaderboardError, setOverallLeaderboardError] = useState("");
const [predictionRuns, setPredictionRuns] = useState("10");
const [predictionFours, setPredictionFours] = useState("1");
const [predictionSixes, setPredictionSixes] = useState("1");
const [predictionWicket, setPredictionWicket] = useState(false);

const [predictionOver, setPredictionOver] = useState("");
const [predictionInnings, setPredictionInnings] = useState(1);
const [predictionCanPredict, setPredictionCanPredict] = useState(false);
const [predictionLoading, setPredictionLoading] = useState(false);
const [predictionError, setPredictionError] = useState("");
const [predictionMessage, setPredictionMessage] = useState("");
// Load predictions and leaderboard
// Load overall leaderboard when the Leaderboard page is opened.
useEffect(() => {
  if (activeNav !== "Leaderboard" || !authUser) {
    return;
  }

  let cancelled = false;

  const loadOverallLeaderboard = async () => {
    setOverallLeaderboardLoading(true);
    setOverallLeaderboardError("");

    try {
      const token = localStorage.getItem("krikbuzz_token");

      const response = await fetch(
        `${API_BASE}/api/predictions/leaderboard`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to load overall leaderboard."
        );
      }

      if (!cancelled) {
        setOverallLeaderboard(data.leaderboard || []);
      }
    } catch (error) {
      if (!cancelled) {
        setOverallLeaderboardError(
          error.message || "Unable to load overall leaderboard."
        );
      }
    } finally {
      if (!cancelled) {
        setOverallLeaderboardLoading(false);
      }
    }
  };

  loadOverallLeaderboard();

  return () => {
    cancelled = true;
  };
}, [activeNav, authUser]);
useEffect(() => {
  if (!selectedMatch?.id || !authUser) {
    return;
  }

  let cancelled = false;

  const loadPredictionData = async () => {
    setPredictionError("");

    try {
      const token = localStorage.getItem("krikbuzz_token");

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [predictionsResponse, leaderboardResponse] =
        await Promise.all([
          fetch(
            `${API_BASE}/api/predictions/${selectedMatch.id}`,
            { headers }
          ),
          fetch(
            `${API_BASE}/api/predictions/${selectedMatch.id}/leaderboard`,
            { headers }
          ),
        ]);

      const predictionsData = await predictionsResponse.json();
      const leaderboardData = await leaderboardResponse.json();

      if (!predictionsResponse.ok) {
        throw new Error(
          predictionsData.error || "Could not load predictions."
        );
      }

      if (!leaderboardResponse.ok) {
        throw new Error(
          leaderboardData.error || "Could not load leaderboard."
        );
      }

      if (!cancelled) {
        setPredictionInnings(predictionsData.currentInnings ?? 1);
        setPredictionOver(String(predictionsData.upcomingOver ?? 1));
        setPredictionCanPredict(Boolean(predictionsData.canPredict));

        setMyPredictions(
          Array.isArray(predictionsData.predictions)
            ? predictionsData.predictions
            : []
        );

        setLeaderboard(
          Array.isArray(leaderboardData.leaderboard)
            ? leaderboardData.leaderboard
            : []
        );
      }
    } catch (error) {
      if (!cancelled) {
        setPredictionError(error.message);
      }
    } finally {
      if (!cancelled) {
        setPredictionLoading(false);
      }
    }
  };

  loadPredictionData();

  const predictionInterval = setInterval(() => {
    loadPredictionData();
  }, 10000);

  return () => {
    cancelled = true;
    clearInterval(predictionInterval);
  };
}, [selectedMatch?.id, authUser]);
  const lastSeqRef = useRef({});
  const selectedMatchRef = useRef(null);

  useEffect(() => {
    selectedMatchRef.current = selectedMatch;
  }, [selectedMatch]);

  // Fetch local match delivery history.
  const loadLocalDeliveries = useCallback(async (matchId) => {
    try {
      const response = await fetch(
        `${API_BASE}/api/matches/${matchId}/balls?since=0`
      );

      if (!response.ok) {
        throw new Error("Unable to load delivery history.");
      }

      const data = await response.json();
      setSelectedDeliveries(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Delivery history error:", err);
      setSelectedDeliveries([]);
    }
  }, []);

  // Fetch detailed Sportmonks fixture information.
const loadSportmonksDetails = useCallback(async (match) => {
  try {
    const response = await fetch(
      `${API_BASE}/api/sportmonks/fixtures/${match.externalId}`
    );

    if (!response.ok) {
      throw new Error("Unable to load Sportmonks match details.");
    }

    const payload = await response.json();
    const fixture = payload.data?.data || payload.data;

    if (!fixture) {
      throw new Error("Sportmonks returned no fixture details.");
    }

    const mappedMatch = mapSportmonksFixture(fixture);
    // Fetch the squad after the backend syncs the Sportmonks fixture.
setSquadLoading(true);
setSquadError("");

try {
  const squadResponse = await fetch(
    `${API_BASE}/api/players/match/${mappedMatch.id}/squad`
  );

  if (!squadResponse.ok) {
    throw new Error("Unable to load match squad.");
  }

  const squadPayload = await squadResponse.json();

  setMatchSquad(
    Array.isArray(squadPayload.data) ? squadPayload.data : []
  );
} catch (squadFetchError) {
  console.error("Match squad loading error:", squadFetchError);
  setMatchSquad([]);
  setSquadError("Squad information is currently unavailable.");
} finally {
  setSquadLoading(false);
}
    console.log(
  "SPORTMONKS LINEUP SAMPLE:",
  JSON.stringify(fixture.lineup || [], null, 2)
);
// Load chat only after the Sportmonks fixture is registered in Neon.
const chatResponse = await fetch(
  `${API_BASE}/api/matches/${mappedMatch.id}/chat`
);

if (chatResponse.ok) {
  const chatData = await chatResponse.json();
  setChatMessages(chatData.messages || []);
} else {
  console.error("Unable to load Sportmonks chat history.");
}
    // Useful diagnostic: check whether player names are being returned.
console.log(
  "SAMPLE SPORTMONKS BALLS:",
  JSON.stringify((fixture.balls || []).slice(0, 3), null, 2)
);
console.log(
  "WICKET DELIVERIES:",
  JSON.stringify(
    (fixture.balls || []).filter(
      (ball) =>
        ball.score?.is_wicket === true ||
        ball.score?.out === true
    ),
    null,
    2
  )
);

    const availableInnings = [
      ...new Set(
        mappedMatch.deliveries
          .map((delivery) => delivery.inningKey)
          .filter(Boolean)
      ),
    ].sort(
      (a, b) =>
        Number(a.replace("S", "")) -
        Number(b.replace("S", ""))
    );

    // Keep the user's selected innings during refreshes.
    // Only switch to the latest innings if the current one is unavailable.
    if (availableInnings.length > 0) {
      const latestInnings =
        availableInnings[availableInnings.length - 1];

      setSelectedDeliveryInnings((current) =>
        availableInnings.includes(current)
          ? current
          : latestInnings
      );
    }

    setScoreboards((previous) => ({
      ...previous,
      [match.id]: {
        innings: mappedMatch.innings,
        currentInnings:
          mappedMatch.innings[mappedMatch.innings.length - 1] || null,
      },
    }));

    // Load database deliveries containing saved AI commentary.
let deliveriesWithCommentary = mappedMatch.deliveries;

try {
  const savedDeliveriesResponse = await fetch(
    `${API_BASE}/api/matches/${mappedMatch.id}/balls?since=0`
  );

  if (savedDeliveriesResponse.ok) {
    const savedDeliveries = await savedDeliveriesResponse.json();

    if (Array.isArray(savedDeliveries)) {
      const savedBySeq = new Map(
        savedDeliveries.map((delivery) => [
          Number(delivery.seq),
          delivery,
        ])
      );

      deliveriesWithCommentary = mappedMatch.deliveries.map(
        (delivery) => {
          const savedDelivery = savedBySeq.get(
            Number(delivery.seq)
          );

          const sameInnings =
            savedDelivery &&
            Number(savedDelivery.innings) ===
              Number(String(delivery.inningKey).replace("S", ""));

          return sameInnings && savedDelivery.commentary
            ? {
                ...delivery,
                commentary: savedDelivery.commentary,
              }
            : delivery;
        }
      );

      console.log(
        "AI COMMENTARY MERGE:",
        deliveriesWithCommentary.filter(
          (delivery) => delivery.commentary
        ).length,
        "of",
        deliveriesWithCommentary.length,
        "deliveries have commentary."
      );
    }
  }
} catch (commentaryError) {
  console.error(
    "Unable to load saved AI commentary:",
    commentaryError
  );
}

// Keep all original Sportmonks delivery details.
setSelectedDeliveries(deliveriesWithCommentary);

    // Update the selected match as well as the match list.
    // This ensures the scorecard reads the detailed fixture,
    // including its lineup, batting and bowling records.
    setSelectedMatch((previous) =>
      previous?.id === match.id
        ? {
            ...previous,
            ...mappedMatch,
          }
        : previous
    );

    setMatches((previous) =>
      previous.map((item) =>
        item.id === match.id
          ? {
              ...item,
              ...mappedMatch,
            }
          : item
      )
    );
  } catch (err) {
    console.error("Sportmonks details error:", err);
    setSelectedDeliveries([]);
  }
}, [
  setScoreboards,
  setSelectedDeliveryInnings,
  setSelectedDeliveries,
  setSelectedMatch,
  setMatches,
]);

  // Load local matches and CricketData matches.

  // Load local Krikbuzz demo matches only.
  useEffect(() => {
    let active = true;

    const fetchMatches = async () => {
      try {
        const response = await fetch(`${API_BASE}/api/matches`);

        if (!response.ok) {
          throw new Error("Unable to load local matches from server.");
        }

        const localMatches = await response.json();
        const demoMatches = localMatches.filter(
  (match) =>
    !match.externalId &&
    !String(match.id).startsWith("sportmonks-") &&
    match.id !== "rcb-ipl-2026-final"
);

        if (!active) return;

        const scoreboardResults = await Promise.all(
          demoMatches.map(async (match) => {
            try {
              const scoreboardResponse = await fetch(
                `${API_BASE}/api/matches/${match.id}/scoreboard`
              );

              if (!scoreboardResponse.ok) {
                return [match.id, null];
              }

              return [
                match.id,
                await scoreboardResponse.json(),
              ];
            } catch {
              return [match.id, null];
            }
          })
        );

        if (!active) return;

        setMatches((previous) => {
          const sportmonksMatches = previous.filter(
            (match) => match.source === "sportmonks"
          );

          return [
            ...demoMatches,
            ...sportmonksMatches,
          ];
        });

        setScoreboards((previous) => ({
          ...previous,
          ...Object.fromEntries(scoreboardResults),
        }));

        setError("");
      } catch (err) {
        if (active) {
          setError(err.message || "Something went wrong.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchMatches();

    return () => {
      active = false;
    };
  }, []);


  // Load Sportmonks livescores and refresh them periodically.
  useEffect(() => {
    let active = true;

    const fetchSportmonksMatches = async () => {
      try {
        const response = await fetch(
          `${API_BASE}/api/sportmonks/matches`
        );

        if (!response.ok) {
          throw new Error("Sportmonks request failed.");
        }

        const payload = await response.json();
        const fixtures = Array.isArray(payload.data)
          ? payload.data
          : [];

        const mappedMatches = fixtures.map(mapSportmonksFixture);

        if (!active) return;

        setMatches((previous) => {
          const otherMatches = previous.filter(
            (match) => match.source !== "sportmonks"
          );

          return [...otherMatches, ...mappedMatches];
        });

        setScoreboards((previous) => {
          const updated = { ...previous };

          mappedMatches.forEach((match) => {
            updated[match.id] = {
              innings: match.innings,
              currentInnings:
                match.innings[match.innings.length - 1] || null,
            };
          });

          return updated;
        });

        setError("");
      } catch (err) {
        console.error("Sportmonks livescores error:", err);
      }
    };

    fetchSportmonksMatches();

    const refreshInterval = setInterval(
      fetchSportmonksMatches,
      60000
    );

    return () => {
      active = false;
      clearInterval(refreshInterval);
    };
  }, []);

  // Local demo WebSocket connection and reconnection.
  useEffect(() => {
    if (matches.length === 0) return;

    let active = true;

    const sockets = new Map();
    const reconnectTimers = new Map();
    const reconnectAttempts = new Map();

    const localLiveMatches = matches.filter(
      (match) =>
        match.status === "LIVE" &&
         match.source !== "cricketdata"
    );

    const updateConnectionStatus = (matchId, status) => {
      if (!active) return;

      setConnectionStatuses((previous) => ({
        ...previous,
        [matchId]: status,
      }));
    };

  const refreshScoreboard = async (matchId) => {
  try {
    const response = await fetch(
      `${API_BASE}/api/matches/${matchId}/scoreboard`
    );

        if (!response.ok) return;

        const data = await response.json();

        if (!active) return;

        setScoreboards((previous) => ({
          ...previous,
          [matchId]: data,
        }));
      } catch (err) {
        console.error("Scoreboard refresh failed:", err);
      }
    };

    const connect = async (match, firstConnection = false) => {
      if (!active) return;

      const matchId = match.id;

      if (firstConnection) {
        try {
          const response = await fetch(
            `${API_BASE}/api/matches/${matchId}/balls?since=0`
          );

          if (!response.ok) {
            throw new Error("Unable to fetch recent deliveries.");
          }

          const deliveries = await response.json();

          const latestSeq = deliveries.reduce(
            (latest, delivery) =>
              Math.max(latest, delivery.seq),
            0
          );

          lastSeqRef.current[matchId] = latestSeq;
        } catch (err) {
          console.error("Initial delivery fetch failed:", err);
          updateConnectionStatus(matchId, "reconnecting");
          scheduleReconnect(match, false);
          return;
        }
      }

      if (!active) return;

      const since = lastSeqRef.current[matchId] ?? 0;

      updateConnectionStatus(matchId, "connecting");

      const socket = new WebSocket(
        `${WS_BASE}/ws?matchId=${encodeURIComponent(
          matchId
        )}&since=${since}`
      );

      sockets.set(matchId, socket);

      socket.onopen = () => {
        reconnectAttempts.set(matchId, 0);
        updateConnectionStatus(matchId, "connected");
      };

      socket.onmessage = async (message) => {
        try {
          const event = JSON.parse(message.data);
// M6.1: Handle AI-generated commentary.
if (
  event.type === "commentary" &&
  typeof event.seq === "number" &&
  typeof event.commentary === "string"
) {
  setSelectedDeliveries((previous) =>
    previous.map((delivery) =>
      delivery.seq === event.seq
        ? {
            ...delivery,
            commentary: event.commentary,
          }
        : delivery
    )
  );

  return;
}
          // M5: Handle real-time fan chat.
          if (event.type === "chat" && event.message?.id) {
            setChatMessages((previous) => {
              const alreadyExists = previous.some(
                (item) => item.id === event.message.id
              );

              if (alreadyExists) return previous;

              return [...previous, event.message].slice(-100);
            });

            return;
          }

          // Handle existing live ball events.
          if (
            event.type !== "ball" ||
            typeof event.seq !== "number"
          ) {
            return;
          }

          const previousSeq = lastSeqRef.current[matchId] ?? 0;

          if (event.seq <= previousSeq) return;

          lastSeqRef.current[matchId] = event.seq;

          await refreshScoreboard(matchId);

          if (selectedMatchRef.current?.id === matchId) {
            await loadLocalDeliveries(matchId);
          }
        } catch (err) {
          console.error("Unable to process WebSocket message:", err);
        }
      };

      socket.onerror = () => {
        socket.close();
      };

      socket.onclose = () => {
        if (!active) return;

        if (sockets.get(matchId) === socket) {
          sockets.delete(matchId);
        }

        updateConnectionStatus(matchId, "reconnecting");
        scheduleReconnect(match, false);
      };
    };

    function scheduleReconnect(match, firstConnection) {
      if (!active) return;

      const matchId = match.id;

      if (reconnectTimers.has(matchId)) return;

      const attempts = reconnectAttempts.get(matchId) ?? 0;
      const delay = Math.min(1000 * 2 ** attempts, 10000);

      reconnectAttempts.set(matchId, attempts + 1);

      const timer = setTimeout(() => {
        reconnectTimers.delete(matchId);
        connect(match, firstConnection);
      }, delay);

      reconnectTimers.set(matchId, timer);
    }

    localLiveMatches.forEach((match) => {
      connect(match, true);
    });

    return () => {
      active = false;

      reconnectTimers.forEach((timer) => clearTimeout(timer));
      reconnectTimers.clear();

      sockets.forEach((socket) => socket.close());
      sockets.clear();
    };
  }, [matches, loadLocalDeliveries]);

  // Refresh the selected Sportmonks match while it is live.
  useEffect(() => {
    if (
      !selectedMatch ||
      selectedMatch.source !== "sportmonks" ||
      selectedMatch.status !== "LIVE"
    ) {
      return undefined;
    }

    const interval = setInterval(() => {
      loadSportmonksDetails(selectedMatch);
    }, 60000);

    return () => clearInterval(interval);
  }, [selectedMatch, loadSportmonksDetails]);

  // Filter matches by status.
  const filteredMatches =
    activeTab === "ALL"
      ? matches
      : matches.filter((match) => match.status === activeTab);

  // Get innings for a specific team.
  const getTeamInnings = (matchId, teamName) => {
    const innings = scoreboards[matchId]?.innings || [];
    const targetTeam = normalizeTeam(teamName);

    return innings.find(
      (item) => normalizeTeam(item.battingTeam) === targetTeam
    );
  };

  // Get team logo.
  const getTeamImage = (match, teamName) => {
    const team = match.teamInfo?.find(
      (item) =>
        item.name?.toLowerCase() === teamName?.toLowerCase()
    );

    return team?.img;
  };

  // Open selected match details.
  const openMatchDetails = async (match) => {
    console.log("OPENED MATCH SOURCE:", match.source, match.id, match.title);

    setSelectedMatch(match);
setSelectedDeliveries([]);
setChatMessages([]);
setChatError("");

    if (match.source === "sportmonks") {
      setDetailsLoading(true);
      await loadSportmonksDetails(match);
      setDetailsLoading(false);
    } else if (match.source !== "cricketdata") {
      setDetailsLoading(true);
      await loadLocalDeliveries(match.id);
      setDetailsLoading(false);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Close selected match details.
  const closeMatchDetails = () => {
    setSelectedMatch(null);
    setSelectedDeliveries([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  // M5: Submit a fan chat message
const submitChatMessage = async (event) => {
  event.preventDefault();

  if (!selectedMatch?.id || authUser?.role !== "FAN") {
    return;
  }

  const messageText = chatText.trim();

  if (!messageText || chatSending) return;

  setChatSending(true);
  setChatError("");

  try {
    const token = localStorage.getItem("krikbuzz_token");

    const response = await fetch(
      `${API_BASE}/api/matches/${selectedMatch.id}/chat`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: messageText,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to send message.");
    }

    setChatText("");

    setChatMessages((previous) => {
      const alreadyExists = previous.some(
        (item) => item.id === data.message.id
      );

      if (alreadyExists) return previous;

      return [...previous, data.message].slice(-100);
    });
  } catch (error) {
    setChatError(error.message || "Unable to send message.");
  } finally {
    setChatSending(false);
  }
};

// Ask the Match � use the selected match's database context.
const submitAskQuestion = async (event) => {
  event.preventDefault();

  const question = askQuestion.trim();

  if (!selectedMatch?.id || !question || askLoading) return;

  const token = localStorage.getItem("krikbuzz_token");

  if (!token) {
    setAskError("Please sign in to use Ask the Match.");
    return;
  }

  setAskLoading(true);
  setAskError("");
  setAskAnswer("");

  try {
    const response = await fetch(
      `${API_BASE}/api/matches/${selectedMatch.id}/ask`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to get an answer.");
    }

    setAskAnswer(data.answer || "No answer was returned.");
    setAskQuestion("");
  } catch (error) {
    setAskError(error.message || "Something went wrong. Please try again.");
  } finally {
    setAskLoading(false);
  }
};

// Submit a prediction for the selected match
const submitPrediction = async () => {
  if (!selectedMatch?.id) return;

  if (authUser?.role !== "FAN") {
    setPredictionError("Only fan accounts can submit predictions.");
    return;
  }

  setPredictionLoading(true);
  setPredictionError("");
  setPredictionMessage("");

  try {
    const token = localStorage.getItem("krikbuzz_token");

    const response = await fetch(
      `${API_BASE}/api/predictions/${selectedMatch.id}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          innings: Number(predictionInnings),
          over: Number(predictionOver),
          predictedRuns: Number(predictionRuns),
          predictedFours: Number(predictionFours),
          predictedSixes: Number(predictionSixes),
          predictedWicket: predictionWicket,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (data.upcomingOver !== undefined) {
        setPredictionOver(String(data.upcomingOver));
      }

      if (data.upcomingInnings !== undefined) {
        setPredictionInnings(data.upcomingInnings);
      }

      throw new Error(data.error || "Could not submit prediction.");
    }

    setPredictionMessage("Your prediction was submitted successfully!");

    const headers = {
      Authorization: `Bearer ${token}`,
    };

    const [predictionsResponse, leaderboardResponse] =
      await Promise.all([
        fetch(`${API_BASE}/api/predictions/${selectedMatch.id}`, {
          headers,
        }),
        fetch(
          `${API_BASE}/api/predictions/${selectedMatch.id}/leaderboard`,
          { headers }
        ),
      ]);

    if (predictionsResponse.ok) {
      const predictionsData = await predictionsResponse.json();
      setMyPredictions(predictionsData.predictions || []);
    }

    if (leaderboardResponse.ok) {
      const leaderboardData = await leaderboardResponse.json();
      setLeaderboard(leaderboardData.leaderboard || []);
    }
  } catch (error) {
    setPredictionError(error.message);
  } finally {
    setPredictionLoading(false);
  }
};
  // Format a local delivery.
  const formatDelivery = (delivery) => {
    return (
      delivery.commentary ||
      delivery.description ||
      delivery.text ||
      delivery.event ||
      delivery.wicketType ||
      `${delivery.runs ?? delivery.totalRuns ?? 0} runs`
    );
  };
// SEPARATE ONBOARDING PAGE
// Unauthenticated visitors see this before the Match Centre.
if (!isAuthenticated) {
  return (
    <div className="onboarding-page">
      <header className="onboarding-navbar">
        <div className="brand">
          <span className="brand-icon">K</span>
          <span>
            KRIK<span className="brand-highlight">BUZZ</span>
            <small>LIVE CRICKET. LIVE PASSION.</small>
          </span>
        </div>

        <button
          className="onboarding-nav-button"
          onClick={() => {
            setAuthMode("login");
            setAuthError("");
            setShowAuthModal(true);
          }}
        >
          Sign In
        </button>
      </header>

      <main className="onboarding-content">
        <section className="onboarding-hero">
          <div className="onboarding-left">
            <div className="onboarding-eyebrow">
              <span className="live-dot"></span>
              THE GAME NEVER STOPS
            </div>

            <h1>
              LIVE CRICKET.
              <br />
              <span>LIVE PASSION.</span>
            </h1>

            <p>
              Every ball. Every moment. Every emotion.
              Your front-row seat to the world of cricket.
              Follow live scores, match insights and
              ball-by-ball action with Krikbuzz Live.
            </p>

            <button
              className="onboarding-primary-button"
              onClick={() => {
                setAuthMode("login");
                setAuthError("");
                setShowAuthModal(true);
              }}
            >
              Sign In to Continue <span>→</span>
            </button>

            <div className="onboarding-features">
              <div>
                <strong>LIVE</strong>
                <span>Match updates</span>
              </div>
              <div>
                <strong>REAL-TIME</strong>
                <span>Ball-by-ball action</span>
              </div>
              <div>
                <strong>ALL CRICKET</strong>
                <span>One destination</span>
              </div>
            </div>
          </div>

          <div className="onboarding-right">
            <div className="onboarding-orbit orbit-one"></div>
            <div className="onboarding-orbit orbit-two"></div>

            <div className="onboarding-cricket-ball">
              <span>K</span>
            </div>

            <div className="onboarding-floating-card">
              <span className="live-dot"></span>
              LIVE MATCH CENTRE
              <strong>CRICKET, UNFILTERED.</strong>
            </div>

            <div className="onboarding-side-text">
              BUILT FOR THE FANS.
            </div>
          </div>
        </section>

        <footer className="onboarding-footer">
          <span>© 2026 KRIKBUZZ LIVE</span>
          <span>MADE FOR THE LOVE OF CRICKET.</span>
        </footer>
      </main>

      {showAuthModal && (
        <div className="auth-overlay">
          <section
            className="auth-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
          >
            <button
              className="auth-close"
              onClick={() => {
                setShowAuthModal(false);
                setAuthError("");
              }}
              aria-label="Back to welcome page"
            >
              ×
            </button>

            <div className="auth-brand-icon">K</div>

            <p className="auth-eyebrow">WELCOME TO KRIKBUZZ</p>

            <h2 id="auth-title">
              {authMode === "login"
                ? "Welcome Back!"
                : "Join the Fans!"}
            </h2>

            <p className="auth-description">
              {authMode === "login"
                ? "Sign in to continue your cricket experience."
                : "Create your account and be part of the action."}
            </p>

            <div className="account-type-selector">
              <button
                type="button"
                className={
                  accountType === "FAN"
                    ? "account-type active"
                    : "account-type"
                }
                onClick={() => {
                  setAccountType("FAN");
                  setAuthError("");
                }}
              >
                <strong>Fan Account</strong>
                <span>Follow matches and join the action</span>
              </button>

              <button
                type="button"
                className={
                  accountType === "ADMIN"
                    ? "account-type active"
                    : "account-type"
                }
                onClick={() => {
                  setAccountType("ADMIN");
                  setAuthMode("login");
                  setAuthError("");
                }}
              >
                <strong>Admin Account</strong>
                <span>Sign in to manage Krikbuzz</span>
              </button>
            </div>

            <form onSubmit={handleAuthSubmit}>
              {authMode === "signup" && (
                <label className="auth-field">
                  Full Name
                  <input
                    type="text"
                    value={authName}
                    onChange={(event) =>
                      setAuthName(event.target.value)
                    }
                    placeholder="Enter your name"
                    autoComplete="name"
                    required
                  />
                </label>
              )}

              <label className="auth-field">
                Email Address
                <input
                  type="email"
                  value={authEmail}
                  onChange={(event) =>
                    setAuthEmail(event.target.value)
                  }
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </label>

              <label className="auth-field">
                Password

                <div className="password-input-wrap">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={authPassword}
                    onChange={(event) =>
                      setAuthPassword(event.target.value)
                    }
                    placeholder="Enter your password"
                    autoComplete={
                      authMode === "login"
                        ? "current-password"
                        : "new-password"
                    }
                    minLength={8}
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() =>
                      setShowPassword((previous) => !previous)
                    }
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </label>

              {authError && (
                <p className="auth-error" role="alert">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="auth-submit"
                disabled={authLoading}
              >
                {authLoading
                  ? "Please wait..."
                  : authMode === "login"
                    ? "Sign In"
                    : "Create Account"}
              </button>
            </form>

            <p className="auth-switch">
              {authMode === "login"
                ? "Don't have an account?"
                : "Already have an account?"}

              <button
                type="button"
                onClick={() => {
                  if (accountType === "ADMIN") {
                    setAuthError(
                      "Admin accounts are created by the system administrator."
                    );
                    return;
                  }

                  setAuthMode(
                    authMode === "login" ? "signup" : "login"
                  );
                  setAuthError("");
                }}
              >
                {authMode === "login"
                  ? "Create an account"
                  : "Sign in"}
              </button>
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
  return (
    <div className="app">
      <header className="navbar">
        <div className="nav-container">
          <a
            className="brand"
            href="#home"
            onClick={closeMatchDetails}
          >
            <span className="brand-icon">K</span>
            <span>
              KRIK<span className="brand-highlight">BUZZ</span>
              <small>LIVE CRICKET. LIVE PASSION.</small>
            </span>
          </a>
<button
  className="mobile-menu-button"
  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
  aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
  aria-expanded={mobileMenuOpen}
>
  {mobileMenuOpen ? "✕" : "☰"}
</button>
          <nav className="nav-links">
            {[
  "Home",
  "Matches",
  "Leaderboard",
  "Records",
  ...(authUser?.role === "ADMIN" ? ["Admin"] : []),
].map((item) => (
              <button
                key={item}
                className={
                  activeNav === item ? "nav-link active" : "nav-link"
                }
                onClick={() => {
                  setActiveNav(item);
                  closeMatchDetails();
                }}
              >
                {item}
              </button>
            ))}
          </nav>
{mobileMenuOpen && (
  <nav className="mobile-nav">
    {[
      "Home",
      "Matches",
      "Leaderboard",
      "Records",
      ...(authUser?.role === "ADMIN" ? ["Admin"] : []),
    ].map((item) => (
      <button
        key={item}
        className={activeNav === item ? "mobile-nav-link active" : "mobile-nav-link"}
        onClick={() => {
          setActiveNav(item);
          setMobileMenuOpen(false);
          closeMatchDetails();
        }}
      >
        {item}
      </button>
    ))}
  </nav>
)}
          {authUser ? (
  <div className="auth-user-menu">
    <span className="auth-user-name">
      Hi, {(authUser.name || authUser.email || "Fan").split(" ")[0]}
    </span>
    <button className="login-button" onClick={handleLogout}>
      Logout
    </button>
  </div>
) : (
  <button
    className="login-button"
    onClick={() => {
      setAuthMode("login");
      setAuthError("");
      setShowAuthModal(true);
    }}
  >
    Sign In
  </button>
)}
        </div>
      </header>

      <main className="main-container" id="home">

{selectedPlayer || playerProfileLoading || playerProfileError ? (
  <section className="player-profile-page">
    <button
      className="primary-button"
      onClick={() => {
        setSelectedPlayer(null);
        setPlayerProfileError("");
      }}
    >
      &larr; Back
    </button>

    {playerProfileLoading ? (
      <div className="empty-state">
        Loading player profile...
      </div>
    ) : playerProfileError ? (
      <div className="empty-state">
        {playerProfileError}
      </div>
    ) : selectedPlayer ? (
      <>
        <div className="player-profile-hero">
          {selectedPlayer.imageUrl ? (
            <img
              src={selectedPlayer.imageUrl}
              alt={selectedPlayer.name}
              className="player-profile-image"
            />
          ) : (
            <div className="player-profile-placeholder">
              {selectedPlayer.name?.charAt(0) || "P"}
            </div>
          )}

          <div className="player-profile-heading">
            <div className="section-label">PLAYER PROFILE</div>
            <h1>{selectedPlayer.name}</h1>
            <p>
              {selectedPlayer.country || "Country unavailable"}
              {" · "}
              {selectedPlayer.teamName || "Team unavailable"}
            </p>
            <span className="player-profile-role">
              {selectedPlayer.role || "Player"}
            </span>
          </div>
        </div>

        <section className="player-profile-panel">
          <div className="section-label">PLAYER INFORMATION</div>
          <h2>Playing Style<span>.</span></h2>

          <div className="player-profile-details">
            <div>
              <span>Batting Style</span>
              <strong>{selectedPlayer.battingStyle || "Not available"}</strong>
            </div>
            <div>
              <span>Bowling Style</span>
              <strong>{selectedPlayer.bowlingStyle || "Not available"}</strong>
            </div>
            <div>
              <span>Country</span>
              <strong>{selectedPlayer.country || "Not available"}</strong>
            </div>
            <div>
              <span>Team</span>
              <strong>{selectedPlayer.teamName || "Not available"}</strong>
            </div>
          </div>
        </section>

        <section className="player-profile-panel">
  <div className="section-label">CAREER RECORD</div>
  <h2>Statistics<span>.</span></h2>

  {selectedPlayer.careerResearch?.career?.length > 0 ? (
    <p className="career-record-summary">
      Career statistics are available below, grouped by cricket
      format and sourced from Sportmonks.
    </p>
  ) : (
    <p className="empty-state">
      Career statistics are not available yet.
    </p>
  )}
</section>

<section className="player-profile-panel">
  <div className="section-label">CAREER BREAKDOWN</div>
  <h2>Career Statistics<span>.</span></h2>

  <p className="career-research-source">
    Source: Sportmonks
    {selectedPlayer.careerResearchAt
      ? ` · Retrieved ${new Date(
          selectedPlayer.careerResearchAt
        ).toLocaleDateString()}`
      : ""}
    {selectedPlayer.careerResearchCached ? " · Cached" : ""}
  </p>

  {selectedPlayer.careerResearch?.career?.length > 0 ? (
    (() => {
      const records = selectedPlayer.careerResearch.career;

      const grouped = records.reduce((groups, record) => {
        const format = record.type || "Other";

        if (!groups[format]) {
          groups[format] = [];
        }

        groups[format].push(record);
        return groups;
      }, {});

      const sum = (items, getter) =>
        items.reduce((total, item) => {
          const value = Number(getter(item));
          return total + (Number.isFinite(value) ? value : 0);
        }, 0);

      const formatNames = {
        T20: "T20*",
        T20I: "T20I",
        ODI: "ODI",
        Test: "Test",
        "Test/5day": "Test",
        "First Class": "1st Class",
        "List A": "List A",
      };

      const rows = Object.entries(grouped).map(
        ([format, seasons]) => {
          const runs = sum(seasons, r => r.batting?.runs_scored);
          const innings = sum(seasons, r => r.batting?.innings);
          const notOuts = sum(seasons, r => r.batting?.not_outs);
          const balls = sum(seasons, r => r.batting?.balls_faced);

          const dismissals = innings - notOuts;

          const highest = Math.max(
            ...seasons.map(r =>
              Number(r.batting?.highest_inning_score) || 0
            )
          );

          const average =
            dismissals > 0 ? runs / dismissals : null;

          const strikeRate =
            balls > 0 ? (runs / balls) * 100 : null;

          return {
            format,
            matches: sum(seasons, r => r.batting?.matches),
            innings,
            notOuts,
            runs,
            highest:
              seasons.some(
                r => r.batting?.highest_inning_score != null
              )
                ? highest
                : null,
            average,
            balls,
            strikeRate,
            hundreds: sum(seasons, r => r.batting?.hundreds),
            fifties: sum(seasons, r => r.batting?.fifties),
            fours: sum(seasons, r => r.batting?.four_x),
            sixes: sum(seasons, r => r.batting?.six_x),
          };
        }
      );

      return (
        <div className="career-table-wrapper">
          <div className="career-table-scroll">
            <table className="career-stats-table">
              <thead>
                <tr>
                  <th>Format</th>
                  <th>Matches</th>
                  <th>Innings</th>
                  <th>Not Outs</th>
                  <th>Runs</th>
                  <th>High Score</th>
                  <th>Average</th>
                  <th>Balls Faced</th>
                  <th>Strike Rate</th>
                  <th>100s</th>
                  <th>50s</th>
                  <th>4s</th>
                  <th>6s</th>
                </tr>
              </thead>

              <tbody>
                {rows.map(row => (
                  <tr key={row.format}>
                    <td className="career-format-name">
                      {formatNames[row.format] || row.format}
                    </td>
                    <td>{row.matches}</td>
                    <td>{row.innings}</td>
                    <td>{row.notOuts}</td>
                    <td>{row.runs}</td>
                    <td>
                      {row.highest ?? "—"}
                    </td>
                    <td>
                      {row.average != null
                        ? row.average.toFixed(2)
                        : "—"}
                    </td>
                    <td>{row.balls}</td>
                    <td>
                      {row.strikeRate != null
                        ? row.strikeRate.toFixed(2)
                        : "—"}
                    </td>
                    <td>{row.hundreds}</td>
                    <td>{row.fifties}</td>
                    <td>{row.fours}</td>
                    <td>{row.sixes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="career-table-note">
            * T20 includes records whose specific competition
            could not be identified. Season records are grouped
            by cricket format.
          </p>
        </div>
      );
    })()
  ) : (
    <p className="empty-state">
      Career statistics are not available yet.
    </p>
  )}
</section>

        <section className="player-profile-panel">
          <div className="section-label">MATCH RECORD</div>

          <h2>Squad Appearances<span>.</span></h2>

          {selectedPlayer.squads?.length > 0 ? (
            <div className="player-profile-history">
              {selectedPlayer.squads.map((squad) => (
                <article
                  className="player-profile-match"
                  key={squad.id}
                >
                  <div>
                    <strong>{squad.match?.title || "Cricket Match"}</strong>
                    <span>
                      {squad.match?.teamA} vs {squad.match?.teamB}
                    </span>
                    <small>
                      {squad.match?.startTime
                        ? new Date(squad.match.startTime).toLocaleDateString()
                        : "Date unavailable"}
                      {squad.match?.venue
                        ? ` · ${squad.match.venue}`
                        : ""}
                    </small>
                  </div>
                  <div className="player-profile-match-tags">
                    <span>{squad.match?.status || "Unknown"}</span>
                    {squad.isCaptain && <span>Captain</span>}
                    {squad.isWicketkeeper && <span>Wicketkeeper</span>}
                    {squad.isSubstitute && <span>Substitute</span>}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="empty-state">
              No match history is available yet.
            </p>
          )}
        </section>
      </>
    ) : null}
  </section>
) : activeNav === "Records" ? (
  <RecordsPage />
) : activeNav === "Leaderboard" ? (
  <section className="overall-leaderboard-page">
    <div className="section-heading">
      <div>
        <div className="section-label">TOP FANS</div>
        <h2>
          Overall Leaderboard<span>.</span>
        </h2>
        <p>
          Top fans ranked by prediction points across all matches.
        </p>
      </div>
    </div>

    <div className="overall-leaderboard-card">
      {overallLeaderboardLoading ? (
        <div className="empty-state">Loading leaderboard...</div>
      ) : overallLeaderboardError ? (
        <div className="empty-state">{overallLeaderboardError}</div>
      ) : overallLeaderboard.length === 0 ? (
        <div className="empty-state">
          No leaderboard points yet. Be the first to make predictions!
        </div>
      ) : (
        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Fan</th>
                <th>Total Points</th>
              </tr>
            </thead>
            <tbody>
              {overallLeaderboard.map((entry) => (
                <tr key={entry.userId}>
                  <td>
                    {entry.rank <= 3
                      ? ["🥇", "🥈", "🥉"][entry.rank - 1]
                      : `#${entry.rank}`}
                  </td>
                  <td>
                    <strong>{entry.name}</strong>
                  </td>
                  <td>
                    <strong>{entry.points}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  </section>
) : activeNav === "Admin" && authUser?.role === "ADMIN" ? (
  <section className="admin-dashboard">
    <div className="section-heading">
      <div>
        <div className="section-label">CONTROL CENTER</div>
        <h2>Admin Dashboard<span>.</span></h2>
        <p>Monitor users, matches, predictions and fan activity.</p>
      </div>
    </div>

    {adminLoading ? (
      <p>Loading admin dashboard...</p>
    ) : adminError ? (
      <p className="error-message">{adminError}</p>
    ) : (
      <>
        <div className="admin-stats-grid">
          <article className="admin-stat-card">
            <span>Total Users</span>
            <strong>{adminStats?.users?.total ?? 0}</strong>
            <small>
              {adminStats?.users?.fans ?? 0} fans · {adminStats?.users?.admins ?? 0} admins
            </small>
          </article>

          <article className="admin-stat-card">
            <span>Total Matches</span>
            <strong>{adminStats?.matches?.total ?? 0}</strong>
            <small>
              {adminStats?.matches?.live ?? 0} live
            </small>
          </article>

          <article className="admin-stat-card">
            <span>Deliveries</span>
            <strong>{adminStats?.deliveries ?? 0}</strong>
            <small>Recorded ball-by-ball</small>
          </article>

          <article className="admin-stat-card">
            <span>Predictions</span>
            <strong>{adminStats?.predictions ?? 0}</strong>
            <small>Fan predictions submitted</small>
          </article>

          <article className="admin-stat-card">
            <span>Chat Messages</span>
            <strong>{adminStats?.chat?.total ?? 0}</strong>
            <small>
              {adminStats?.chat?.blocked ?? 0} blocked
            </small>
          </article>
        </div>

        <section className="admin-panel">
          <h3>Match Management</h3>
          {adminMatches.length === 0 ? (
            <p>No matches available.</p>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Match</th>
                    <th>Status</th>
                    <th>Deliveries</th>
                    <th>Predictions</th>
                  </tr>
                </thead>
                <tbody>
                  {adminMatches.map((match) => (
                    <tr key={match.id}>
                      <td>
                        <strong>{match.title}</strong>
                        <small>{match.teamA} vs {match.teamB}</small>
                      </td>
                      <td>{match.status}</td>
                      <td>{match._count?.deliveries ?? 0}</td>
                      <td>{match._count?.predictions ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
<section className="admin-panel">
  <h3>Live Score Control</h3>
  <p>Select a live match and record the next delivery.</p>

  <select
    value={scoreMatchId}
    onChange={(event) => {
      setScoreMatchId(event.target.value);
      setScoreMessage("");
      setScoreError("");
    }}
    disabled={scoreSubmitting}
  >
    <option value="">Select a live match</option>
    {adminMatches
  .filter((match) => match.id === "krikbuzz-demo-live")
  .map((match) => (
        <option key={match.id} value={match.id}>
          {match.teamA} vs {match.teamB}
        </option>
      ))}
  </select>

  {scoreError && (
    <p className="error-message">{scoreError}</p>
  )}

  {scoreMessage && (
    <p className="success-message">{scoreMessage}</p>
  )}

  <div className="score-control-buttons">
    {[
      ["Dot", "dot"],
      ["1 Run", "single"],
      ["Four", "four"],
      ["Six", "six"],
      ["Wide", "wide"],
      ["No Ball", "no-ball"],
      ["Wicket", "wicket"],
      ["Random", "random"],
    ].map(([label, scenario]) => (
      <button
        key={scenario}
        type="button"
        disabled={!scoreMatchId || scoreSubmitting}
        onClick={() => handleAddDelivery(scenario)}
      >
        {scoreSubmitting ? "Please wait..." : label}
      </button>
    ))}
  </div>
</section>
        <section className="admin-panel">
          <h3>Registered Users</h3>
          {adminUsers.length === 0 ? (
            <p>No users registered yet.</p>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Predictions</th>
                  </tr>
                </thead>
                <tbody>
                  {adminUsers.map((user) => (
                    <tr key={user.id}>
                      <td>{user.name || "Unnamed"}</td>
                      <td>{user.email}</td>
                      <td>{user.role}</td>
                      <td>{user._count?.predictions ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-panel">
          <h3>Recent Fan Chat Messages</h3>
          {adminMessages.length === 0 ? (
            <p>No chat messages available.</p>
          ) : (
            <div className="admin-chat-list">
              {adminMessages.slice(0, 20).map((message) => (
  <article className="admin-chat-item" key={message.id}>
    <div>
      <strong>{message.user?.name || "Fan"}</strong>
      <small>{message.match?.title || "Unknown match"}</small>
    </div>

    <p>{message.text}</p>

    <div className="admin-chat-actions">
      <span className={message.isBlocked ? "blocked-status" : "visible-status"}>
        {message.isBlocked ? "Blocked" : "Visible"}
      </span>

      <button
        type="button"
        className={message.isBlocked ? "admin-unblock-btn" : "admin-block-btn"}
        onClick={() => handleChatModeration(message)}
      >
        {message.isBlocked ? "Unblock" : "Block"}
      </button>
    </div>
  </article>
))}
            </div>
          )}
        </section>
      </>
    )}
  </section>
) : !selectedMatch ? (
  <>

            <section className="hero">
              <div className="hero-content">
                <div className="eyebrow">
                  <span className="live-dot"></span>
                  THE GAME NEVER STOPS
                </div>

                <h1>
                  Every ball.
                  <br />
                  Every moment.
                  <br />
                  <span>Every emotion.</span>
                </h1>

                <p>
                  Your front-row seat to the world of cricket.
                  Live scores, match insights and everything
                  in between.
                </p>

                <a href="#matches" className="primary-button">
                  Explore matches <span>&rarr;</span>
                </a>
              </div>

              <div className="hero-visual">
                <div className="hero-circle"></div>
                <div className="hero-ball">BALL</div>

                <div className="hero-card">
                  <span className="live-dot"></span>
                  LIVE MATCH CENTRE
                  <strong>CRICKET, UNFILTERED.</strong>
                </div>

                <span className="hero-decoration">K</span>
              </div>

              <div className="hero-bottom">
                <span>01 / THE HOME OF CRICKET</span>
                <span>BUILT FOR THE FANS.</span>
              </div>
            </section>

            <section className="matches-section" id="matches">
              <div className="section-heading">
                <div>
                  <div className="section-label">THE ACTION</div>
                  <h2>
                    Match Centre<span>.</span>
                  </h2>
                  <p>Follow every game as it unfolds.</p>
                </div>

                <div className="match-tabs">
                  {["ALL", "LIVE", "UPCOMING", "COMPLETED"].map((tab) => (
                    <button
                      key={tab}
                      className={
                        activeTab === tab ? "tab active-tab" : "tab"
                      }
                      onClick={() => setActiveTab(tab)}
                    >
                      {tab}
                      {tab === "LIVE" && (
                        <span className="tab-dot"></span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="match-grid">
                {loading && (
                  <div className="empty-state">Loading matches...</div>
                )}

                {!loading && error && (
                  <div className="empty-state">{error}</div>
                )}

                {!loading &&
                  !error &&
                  filteredMatches.map((match) => {
                    const teamAInnings = getTeamInnings(
                      match.id,
                      match.teamA
                    );

                    const teamBInnings = getTeamInnings(
                      match.id,
                      match.teamB
                    );

                    const currentInnings =
                      scoreboards[match.id]?.currentInnings;

                    const connectionStatus =
                      connectionStatuses[match.id] || "connecting";

                    return (
                      <article className="match-card" key={match.id}>
                        <div className="card-top">
                          <span>{match.title}</span>

                          <span
                            className={`status ${
                              match.status === "LIVE"
                                ? "status-live"
                                : match.status === "UPCOMING"
                                  ? "status-upcoming"
                                  : "status-completed"
                            }`}
                          >
                            {match.status === "LIVE" && (
                              <span className="live-dot"></span>
                            )}
                            {match.status}
                          </span>
                        </div>

                        {match.status === "LIVE" &&
                          !["cricketdata", "sportmonks"].includes(
                            match.source
                          ) && (
                            <div
                              className={`connection-status connection-${connectionStatus}`}
                            >
                              <span className="connection-dot"></span>
                              {connectionStatus === "connected"
                                ? "LIVE CONNECTION"
                                : connectionStatus === "connecting"
                                  ? "CONNECTING..."
                                  : "RECONNECTING..."}
                            </div>
                          )}

                        <div className="team-row">
                          <div className="team-name">
                            {getTeamImage(match, match.teamA) ? (
                              <img
                                className="team-logo"
                                src={getTeamImage(match, match.teamA)}
                                alt=""
                                onError={(event) => {
                                  event.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <span className="flag">CR</span>
                            )}

                            <strong>{match.teamA}</strong>
                          </div>

                          <div className="team-score">
                            <strong>
                              {teamAInnings
                                ? `${teamAInnings.runs}/${teamAInnings.wickets}`
                                : "--"}
                            </strong>
                            <small>
                              {teamAInnings
                                ? `${teamAInnings.overs} OV`
                                : ""}
                            </small>
                          </div>
                        </div>

                        <div className="team-row">
                          <div className="team-name">
                            {getTeamImage(match, match.teamB) ? (
                              <img
                                className="team-logo"
                                src={getTeamImage(match, match.teamB)}
                                alt=""
                                onError={(event) => {
                                  event.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <span className="flag">CR</span>
                            )}

                            <strong>{match.teamB}</strong>
                          </div>

                          <div className="team-score">
                            <strong>
                              {teamBInnings
                                ? `${teamBInnings.runs}/${teamBInnings.wickets}`
                                : "--"}
                            </strong>
                            <small>
                              {teamBInnings
                                ? `${teamBInnings.overs} OV`
                                : ""}
                            </small>
                          </div>
                        </div>

                        <div className="match-result">
                          {match.status === "COMPLETED"
                            ? match.result || "Match completed"
                            : currentInnings
                              ? `Run rate: ${currentInnings.runRate}`
                              : match.result ||
                                (match._count?.deliveries > 0
                                  ? `${match._count.deliveries} deliveries recorded`
                                  : "Scorecard details loading soon")}
                        </div>

                        <div className="venue">
                          {match.venue || "Venue not announced"}
                        </div>
{match.date && (
  <div className="venue">
    {formatMatchDateTime(match.date)}
  </div>
)}
                        <div className="venue">
                          <small>
                            Source:{" "}
                            {match.source === "sportmonks"
                              ? "Sportmonks"
                              : match.source === "cricketdata"
                                ? "CricketData.org"
                                : "Krikbuzz"}
                          </small>
                        </div>

                        <button
                          className="match-link"
                          onClick={() => openMatchDetails(match)}
                        >
                          View match details <span>&rarr;</span>
                        </button>
                      </article>
                    );
                  })}

                {!loading &&
                  !error &&
                  filteredMatches.length === 0 && (
                    <div className="empty-state">
                      No matches in this category right now.
                    </div>
                  )}
              </div>
            </section>
          </>
        ) : (
          <section className="matches-section match-details">
            <button
              className="match-link"
              onClick={closeMatchDetails}
            >
              &larr; Back to Match Centre
            </button>

            <div className="section-heading">
              <div>
                <div className="section-label">MATCH CENTRE</div>
                <h2>
                  Match Details<span>.</span>
                </h2>
                <p>{selectedMatch.title}</p>
              </div>

              <span
                className={`status ${
                  selectedMatch.status === "LIVE"
                    ? "status-live"
                    : selectedMatch.status === "UPCOMING"
                      ? "status-upcoming"
                      : "status-completed"
                }`}
              >
                {selectedMatch.status}
              </span>
            </div>

            <article className="match-card detail-score-card">
              <div className="card-top">
  <span>{selectedMatch.title}</span>
  <span>
    {formatMatchDateTime(selectedMatch.date)}
  </span>
</div>

              {[selectedMatch.teamA, selectedMatch.teamB].map((team) => {
                const innings = getTeamInnings(selectedMatch.id, team);

                return (
                  <div className="team-row" key={team}>
                    <div className="team-name">
                      {getTeamImage(selectedMatch, team) ? (
                        <img
                          className="team-logo"
                          src={getTeamImage(selectedMatch, team)}
                          alt=""
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <span className="flag">CR</span>
                      )}
                      <strong>{team}</strong>
                    </div>

                    <div className="team-score">
                      <strong>
                        {innings
                          ? `${innings.runs}/${innings.wickets}`
                          : selectedMatch.status === "UPCOMING"
                            ? "Yet to bat"
                            : "Score unavailable"}
                      </strong>
                      <small>
                        {innings ? `${innings.overs} OV` : ""}
                      </small>
                    </div>
                  </div>
                );
              })}

              <div className="match-result">
                {selectedMatch.result || "Match information"}
              </div>

              <div className="venue">
                {selectedMatch.venue || "Venue not announced"}
              </div>
            </article>
{sportmonksResult &&
  selectedMatch.status === "COMPLETED" && (
    <section className="match-result-panel">
      <div className="section-label">MATCH RESULT</div>

      <h2>
        {sportmonksResult.winner
          ? `${sportmonksResult.winner} won`
          : "Match completed"}
      </h2>

      <p>
        {sportmonksResult.result || "Result information unavailable"}
      </p>

      {sportmonksResult.playerOfMatch && (
        <div className="player-of-match">
          <div>
            <span>PLAYER OF THE MATCH</span>
            <h3>{sportmonksResult.playerOfMatch}</h3>
          </div>
          <span className="award-icon">★</span>
        </div>
      )}
    </section>
  )}
            <div className="section-heading">
              <div>
                <div className="section-label">INNINGS</div>
                <h2>
                  Score Summary<span>.</span>
                </h2>
                <p>Available innings information from the match feed.</p>
              </div>
            </div>

            <div className="match-grid">
              {(scoreboards[selectedMatch.id]?.innings || []).map(
                (innings, index) => (
                  <article
                    className="match-card"
                    key={`${innings.battingTeam}-${index}`}
                  >
                    <div className="card-top">
                      <span>Innings {innings.inning || index + 1}</span>
                    </div>

                    <h3>{innings.battingTeam}</h3>

                    <div className="team-score">
                      <strong>
                        {innings.runs}/{innings.wickets}
                      </strong>
                      <small>{innings.overs} overs</small>
                    </div>

                    <div className="match-result">
                      Run rate: {innings.runRate}
                    </div>
                  </article>
                )
              )}

              {!(scoreboards[selectedMatch.id]?.innings || []).length && (
                <div className="empty-state">
                  No innings score summary is available yet.
                </div>
              )}
            </div>

{selectedMatch.source === "sportmonks" &&
  selectedMatch.status === "LIVE" && (() => {
  const tracker = getSportmonksChaseTracker(
    selectedMatch.rawMatch
  );

  if (!tracker) return null;

  return (
    <section className="chase-tracker">
      <div className="chase-top">
        <div>
          <div className="section-label">LIVE CHASE TRACKER</div>
          <h2>{tracker.battingTeam} need {tracker.runsNeeded} runs</h2>
        </div>
        <span className="chase-badge">2ND INNINGS</span>
      </div>

      <p className="chase-status">{tracker.status}</p>

      <div className="chase-stats">
        <div className="chase-stat">
          <span>Target</span>
          <strong>{tracker.target}</strong>
        </div>

        <div className="chase-stat">
          <span>Runs needed</span>
          <strong>{tracker.runsNeeded}</strong>
        </div>

        <div className="chase-stat">
          <span>Balls remaining</span>
          <strong>{tracker.ballsRemaining}</strong>
        </div>

        <div className="chase-stat">
          <span>Wickets remaining</span>
          <strong>{10 - tracker.wickets}</strong>
        </div>

        <div className="chase-stat">
          <span>Current run rate</span>
          <strong>{tracker.currentRunRate}</strong>
        </div>

        <div className="chase-stat">
          <span>Required run rate</span>
          <strong>{tracker.requiredRunRate}</strong>
        </div>
      </div>
    </section>
  );
})()}
{selectedMatch.source === "sportmonks" && (
  <section className="scorecard-section squad-section">
    <div className="section-heading">
      <div>
        <div className="section-label">TEAM INFORMATION</div>
        <h2>
          Squads & Players<span>.</span>
        </h2>
        <p>Player information announced for this match.</p>
      </div>
    </div>

    {squadLoading ? (
      <div className="scorecard-empty">
        Loading team squads...
      </div>
    ) : squadError ? (
      <div className="scorecard-empty">
        {squadError}
      </div>
    ) : matchSquad.length === 0 ? (
      <div className="scorecard-empty">
        <strong>Squad not announced yet.</strong>
        <p>
          Official player information will appear here when
          it becomes available from the data provider.
        </p>
      </div>
    ) : (
      <div className="squad-grid">
        {[...new Set(
          matchSquad
            .map((item) => item.player?.teamName)
            .filter(Boolean)
        )].map((teamName) => {
          const teamPlayers = matchSquad.filter(
            (item) => item.player?.teamName === teamName
          );

          return (
            <div className="scorecard-panel squad-team" key={teamName}>
              <div className="scorecard-header">
                <h3>{teamName}</h3>
                <span>{teamPlayers.length} players</span>
              </div>

              <div className="squad-player-list">
                {teamPlayers.map((item) => {
                  const player = item.player;

                  return (
                    <div
                      className="squad-player"
                      key={item.id}
                    >
                      {player.imageUrl ? (
                        <img
                          className="squad-player-image"
                          src={player.imageUrl}
                          alt={player.name}
                        />
                      ) : (
                        <div className="squad-player-placeholder">
                          {player.name?.charAt(0) || "P"}
                        </div>
                      )}

                      <div className="squad-player-info">
                        <strong
  className="squad-player-name"
  onClick={() => loadPlayerProfile(player.id)}
  role="button"
  tabIndex={0}
  onKeyDown={(event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      loadPlayerProfile(player.id);
    }
  }}
>
  {player.name}
</strong>
                        <span>{player.role || "Player"}</span>

                        <div className="squad-player-tags">
                          {item.isCaptain && (
                            <span>Captain</span>
                          )}

                          {item.isWicketkeeper && (
                            <span>Wicketkeeper</span>
                          )}

                          {item.isSubstitute && (
                            <span>Substitute</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    )}
  </section>
)}

{selectedMatch.source === "sportmonks" && (
  <section className="scorecard-section">
    <div className="section-heading">
      <div>
        <div className="section-label">FULL SCORECARD</div>
        <h2>
          Batting & Bowling<span>.</span>
        </h2>
        <p>Player statistics from the selected innings.</p>
      </div>
    </div>

    {selectedMatch.status === "UPCOMING" ? (
      <div className="scorecard-panel scorecard-empty upcoming-scorecard">
        <strong>Match has not started yet.</strong>
        <p>
          The full scorecard, batting and bowling statistics,
          extras and fall of wickets will appear here once
          the match begins.
        </p>
      </div>
    ) : (() => {
      const scorecard = getSportmonksScorecard(
        selectedMatch.rawMatch,
        selectedDeliveryInnings
      );

      const inningsNumber = Number(
        String(selectedDeliveryInnings).replace("S", "")
      );

      const inningsSummary =
        scoreboards[selectedMatch.id]?.innings?.[inningsNumber - 1];

      return (
        <div className="scorecard-panel">
          <div className="scorecard-header">
            <h3>
              {inningsSummary?.battingTeam || `Innings ${inningsNumber}`}
            </h3>
            <span>
              {inningsSummary
                ? `${inningsSummary.runs}/${inningsSummary.wickets} (${inningsSummary.overs} overs)`
                : "Innings score unavailable"}
            </span>
          </div>

          <div className="scorecard-subheading">Batting</div>

          {scorecard.batting.length > 0 ? (
            <div className="scorecard-table-wrap">
              <table className="scorecard-table">
                <thead>
                  <tr>
                    <th>Batter</th>
                    <th>R</th>
                    <th>B</th>
                    <th>4s</th>
                    <th>6s</th>
                    <th>SR</th>
                  </tr>
                </thead>
                <tbody>
                  {scorecard.batting.map((player, index) => (
                    <tr key={player.id || index}>
                      <td>
                        {player.name}
                        <span className="player-dismissal">
                          {player.dismissal}
                        </span>
                      </td>
                      <td className="number-cell">{player.runs}</td>
                      <td>{player.balls}</td>
                      <td>{player.fours}</td>
                      <td>{player.sixes}</td>
                      <td>
                        {player.strikeRate
                          ? player.strikeRate.toFixed(2)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="scorecard-empty">
              Batting statistics are not available for this innings.
            </div>
          )}

          <div className="scorecard-extras">
            <div className="scorecard-subheading">Extras</div>
            <div className="scorecard-extras-row">
              <strong>{scorecard.extras.total}</strong>
              <span>
                (Wides {scorecard.extras.wides}, No Balls{" "}
                {scorecard.extras.noBalls}, Byes {scorecard.extras.byes},
                Leg Byes {scorecard.extras.legByes})
              </span>
            </div>
          </div>

          <div className="scorecard-subheading">Bowling</div>

          {scorecard.bowling.length > 0 ? (
            <div className="scorecard-table-wrap">
              <table className="scorecard-table">
                <thead>
                  <tr>
                    <th>Bowler</th>
                    <th>O</th>
                    <th>M</th>
                    <th>R</th>
                    <th>W</th>
                    <th>Econ</th>
                  </tr>
                </thead>
                <tbody>
                  {scorecard.bowling.map((player, index) => (
                    <tr key={player.id || index}>
                      <td>{player.name}</td>
                      <td>{player.overs}</td>
                      <td>{player.maidens}</td>
                      <td>{player.runs}</td>
                      <td className="number-cell">{player.wickets}</td>
                      <td>
                        {player.economy
                          ? player.economy.toFixed(2)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="scorecard-empty">
              Bowling statistics are not available for this innings.
            </div>
          )}

          <div className="scorecard-subheading">Fall of Wickets</div>

          {scorecard.fallOfWickets.length > 0 ? (
            <div className="fall-of-wickets">
              {scorecard.fallOfWickets.map((wicket) => (
                <div className="fow-row" key={wicket.id}>
                  <div className="fow-number">{wicket.wicket}</div>
                  <div className="fow-details">
                    <strong>{wicket.batter}</strong>
                    <span>{wicket.dismissal}</span>
                  </div>
                  <div className="fow-score">
                    <strong>{wicket.score}</strong>
                    <span>{wicket.over} ov</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="scorecard-empty">
              No wicket information available for this innings yet.
            </div>
          )}

          <div className="scorecard-total">
            <span>Innings total</span>
            <span>
              {inningsSummary
                ? `${inningsSummary.runs}/${inningsSummary.wickets}`
                : "Unavailable"}
            </span>
            <span>
              Run rate: {inningsSummary?.runRate || "—"}
            </span>
          </div>
        </div>
      );
    })()}
  </section>
)}

{/* M4: PREDICTIONS AND LEADERBOARD */}
{selectedMatch && (
  <section className="predictions-section">
    <div className="section-heading">
      <div>
        <div className="section-label">FAN ZONE</div>
        <h2>
          Predictions<span>.</span>
        </h2>
        <p>Predict the runs scored in the next over.</p>
      </div>
    </div>

  {authUser?.role === "FAN" &&
 selectedMatch.status === "LIVE" &&
 !predictionLoading &&
 predictionCanPredict && (
  <div className="prediction-form">
    <div className="prediction-target">
      <strong>Your prediction</strong>
      <p>
        Innings {predictionInnings} · Over {predictionOver}
      </p>
    </div>

    <label htmlFor="prediction-runs">Expected total runs</label>
    <input
      id="prediction-runs"
      type="number"
      min="0"
      max="100"
      value={predictionRuns}
      onChange={(event) => setPredictionRuns(event.target.value)}
    />

    <label htmlFor="prediction-fours">Expected fours</label>
    <input
      id="prediction-fours"
      type="number"
      min="0"
      max="6"
      value={predictionFours}
      onChange={(event) => setPredictionFours(event.target.value)}
    />

    <label htmlFor="prediction-sixes">Expected sixes</label>
    <input
      id="prediction-sixes"
      type="number"
      min="0"
      max="6"
      value={predictionSixes}
      onChange={(event) => setPredictionSixes(event.target.value)}
    />

    <label htmlFor="prediction-wicket">Will a wicket fall?</label>
    <select
      id="prediction-wicket"
      value={predictionWicket ? "yes" : "no"}
      onChange={(event) =>
        setPredictionWicket(event.target.value === "yes")
      }
    >
      <option value="no">No</option>
      <option value="yes">Yes</option>
    </select>

    <button
      type="button"
      onClick={submitPrediction}
      disabled={predictionLoading || predictionOver === ""}
    >
      {predictionLoading ? "Submitting..." : "Submit Prediction"}
    </button>
  </div>
)}
{authUser?.role === "FAN" &&
 selectedMatch.status === "LIVE" &&
 !predictionLoading &&
 !predictionCanPredict && (
  <p className="prediction-info">
    Predictions are locked because this over has started or the innings has finished.
  </p>
)}
    {predictionError && (
      <p className="prediction-error">{predictionError}</p>
    )}

    {predictionMessage && (
      <p className="prediction-success">{predictionMessage}</p>
    )}

    <div className="prediction-results">
      <h3>Your Predictions</h3>

      {predictionLoading ? (
        <p>Loading predictions...</p>
      ) : myPredictions.length === 0 ? (
        <p>No predictions submitted yet.</p>
      ) : (
        myPredictions
  .filter((prediction) => prediction.over >= 1)
  .map((prediction) => (
          <div
            className="prediction-row"
            key={prediction.id}
          >
            <span>
              Innings {prediction.innings} · Over {prediction.over}
            </span>
           <strong>
  Runs: {prediction.predictedRuns} ·
  Fours: {prediction.predictedFours} ·
  Sixes: {prediction.predictedSixes} ·
  Wicket: {prediction.predictedWicket ? "Yes" : "No"}
</strong>
            <span>{prediction.points} points</span>
          </div>
        ))
      )}

      <h3>Leaderboard</h3>

      {leaderboard.length === 0 ? (
        <p>No leaderboard entries yet.</p>
      ) : (
        leaderboard.map((player, index) => (
          <div
            className="leaderboard-row"
            key={player.userId || player.id || index}
          >
            <span>#{player.rank || index + 1}</span>
            <strong>{player.name || player.username || "Player"}</strong>
            <span>{player.points ?? player.totalPoints ?? 0} pts</span>
          </div>
        ))
      )}
    </div>
  </section>
)}
            <div className="section-heading">
              <div>
              {/* M5: FAN CHAT */}
{selectedMatch.source !== "cricketdata" && (
    <section className="chat-section">
      <div className="section-heading">
        <div>
          <div className="section-label">FAN ZONE</div>
          <h2>
            Live Fan Chat<span>.</span>
          </h2>
          <p>Discuss the match with other Krikbuzz fans.</p>
        </div>
      </div>

      <div className="chat-panel">
        <div className="chat-messages">
          {chatLoading ? (
            <p>Loading chat...</p>
          ) : chatMessages.length === 0 ? (
            <p>No messages yet. Start the conversation!</p>
          ) : (
            chatMessages.map((message) => (
              <div className="chat-message" key={message.id}>
                <div className="chat-message-meta">
                  <strong>{message.user?.name || "Fan"}</strong>
                  <span>
                    {message.createdAt
                      ? new Date(message.createdAt).toLocaleTimeString(
                          "en-IN",
                          {
                            hour: "numeric",
                            minute: "2-digit",
                          }
                        )
                      : ""}
                  </span>
                </div>

                <p>{message.text}</p>
              </div>
            ))
          )}
        </div>

        {authUser?.role === "FAN" ? (
          <form className="chat-form" onSubmit={submitChatMessage}>
            <input
              className="chat-input"
              type="text"
              value={chatText}
              onChange={(event) => setChatText(event.target.value)}
              placeholder="Share your thoughts..."
              maxLength={500}
              disabled={chatSending}
            />

            <button
              className="chat-submit"
              type="submit"
              disabled={chatSending || !chatText.trim()}
            >
              {chatSending ? "Sending..." : "Send"}
            </button>
          </form>
        ) : (
          <p className="chat-notice">
            Sign in with a fan account to send messages.
          </p>
        )}

        {chatError && <p className="chat-error">{chatError}</p>}
      </div>
    </section>
  )}
  {/* ASK THE MATCH AI */}
  {selectedMatch.source !== "cricketdata" && (
    <section className="ask-match-section">
      <div className="section-heading">
        <div>
          <div className="section-label">KRIKBUZZ AI</div>
          <h2>Ask the Match<span>.</span></h2>
          <p>Get answers based on this match's actual data.</p>
        </div>
      </div>

      <div className="ask-match-panel">
        <form className="ask-match-form" onSubmit={submitAskQuestion}>
          <input
            className="ask-match-input"
            type="text"
            value={askQuestion}
            onChange={(event) => setAskQuestion(event.target.value)}
            placeholder="Ask about scores, players, wickets or deliveries..."
            maxLength={500}
            disabled={askLoading}
          />
          <button
            className="ask-match-button"
            type="submit"
            disabled={askLoading || !askQuestion.trim()}
          >
            {askLoading ? "Thinking..." : "Ask AI"}
          </button>
        </form>

        {askError && <p className="ask-match-error">{askError}</p>}

        {askLoading && (
          <p className="ask-match-loading">Analyzing this match...</p>
        )}

        {askAnswer && (
          <div className="ask-match-answer">
            <div className="ask-match-answer-label">KRIKBUZZ AI ANSWER</div>
            <p>{askAnswer}</p>
          </div>
        )}
      </div>
    </section>
  )}
                <div className="section-label">BALL BY BALL</div>
                <h2>
                  {selectedMatch.source === "sportmonks"
                    ? "Delivery Feed"
                    : "Commentary"}
                  <span>.</span>
                </h2>
                <p>
                  {selectedMatch.source === "sportmonks"
                    ? "Ball-by-ball events."
                    : "Delivery information available for this match."}
                </p>
              </div>
            </div>
{selectedMatch.source === "sportmonks" && (
  <div className="match-tabs delivery-innings-tabs">
    {[...new Set(
      selectedDeliveries
        .map((delivery) => delivery.inningKey)
        .filter(Boolean)
    )]
      .sort(
        (a, b) =>
          Number(a.replace("S", "")) -
          Number(b.replace("S", ""))
      )
      .map((inningKey) => {
        const inningNumber = Number(inningKey.replace("S", ""));

        return (
          <button
            key={inningKey}
            className={
              selectedDeliveryInnings === inningKey
                ? "tab active-tab"
                : "tab"
            }
            onClick={() => setSelectedDeliveryInnings(inningKey)}
          >
            {inningNumber === 1
              ? "1st Innings"
              : inningNumber === 2
                ? "2nd Innings"
                : `${inningNumber}th Innings`}
          </button>
        );
      })}
  </div>
)}
            {selectedMatch.source === "cricketdata" ? (
              <article className="match-card">
                <h3>Commentary not available in this feed</h3>
                <p>
                  This match feed provides the match score summary.
                  It does not provide ball-by-ball commentary through
                  the current endpoint.
                </p>

                {selectedMatch.rawMatch?.bbbEnabled === false && (
                  <p>
                    The provider marks ball-by-ball coverage as unavailable
                    for this match.
                  </p>
                )}
              </article>
            ) : (
              <article className="match-card">
                <h3>
                  {selectedMatch.source === "sportmonks"
                    ? "Actual match deliveries"
                    : "Local match delivery history"}
                </h3>

                {detailsLoading ? (
                  <p>Loading deliveries...</p>
                ) : selectedDeliveries.length > 0 ? (
  <div className="delivery-list">
    {(selectedMatch.source === "sportmonks"
      ? selectedDeliveries.filter(
          (delivery) =>
            delivery.inningKey === selectedDeliveryInnings
        )
      : selectedDeliveries
    )
      .slice()
      .reverse()
                      .map((delivery, index) => (
                        <div
                          className="team-row"
                          key={delivery.id || delivery.seq || index}
                        >
                          <strong>
                            {delivery.overLabel ||
                              delivery.over ||
                              delivery.seq ||
                              `Ball ${index + 1}`}
                          </strong>
                          <span>{formatDelivery(delivery)}</span>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p>
                    No delivery history is available for this match yet.
                  </p>
                )}
              </article>
            )}

            <button
              className="primary-button"
              onClick={closeMatchDetails}
            >
              Back to all matches <span>&larr;</span>
            </button>
          </section>
        )}

        <footer className="footer">
          <div className="brand footer-brand">
            <span className="brand-icon">K</span>
            <span>
              KRIK<span className="brand-highlight">BUZZ</span>
              <small>LIVE CRICKET. LIVE PASSION.</small>
            </span>
          </div>

          <p>Made for the love of cricket.</p>
          <span>Copyright 2026 KRIKBUZZ LIVE</span>
        </footer>
      </main>
      {showAuthModal && (
  <div
    className="auth-overlay"
    onClick={() => {
  if (isAuthenticated) {
    setShowAuthModal(false);
  }
}}
  >
    <section
      className="auth-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-title"
      onClick={(event) => event.stopPropagation()}
    >
      <button
        className="auth-close"
        onClick={() => {
  if (isAuthenticated) {
    setShowAuthModal(false);
  }
}}
        aria-label="Close authentication"
      >
        ×
      </button>

      <div className="auth-brand-icon">K</div>

      <p className="auth-eyebrow">WELCOME TO KRIKBUZZ</p>

      <h2 id="auth-title">
        {authMode === "login" ? "Welcome Back!" : "Join the Fans!"}
      </h2>

      <p className="auth-description">
        {authMode === "login"
          ? "Sign in to continue your cricket experience."
          : "Create your account and be part of the action."}
      </p>
<div className="account-type-selector">
  <button
    type="button"
    className={accountType === "FAN" ? "account-type active" : "account-type"}
    onClick={() => {
      setAccountType("FAN");
      setAuthError("");
    }}
  >
    <strong>Fan Account</strong>
    <span>Follow matches and join the action</span>
  </button>

  <button
    type="button"
    className={accountType === "ADMIN" ? "account-type active" : "account-type"}
    onClick={() => {
      setAccountType("ADMIN");
      setAuthMode("login");
      setAuthError("");
    }}
  >
    <strong>Admin Account</strong>
    <span>Sign in to manage Krikbuzz</span>
  </button>
</div>
      <form onSubmit={handleAuthSubmit}>
        {authMode === "signup" && (
          <label className="auth-field">
            Full Name
            <input
              type="text"
              value={authName}
              onChange={(event) => setAuthName(event.target.value)}
              placeholder="Enter your name"
              autoComplete="name"
              required
            />
          </label>
        )}

        <label className="auth-field">
          Email Address
          <input
            type="email"
            value={authEmail}
            onChange={(event) => setAuthEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </label>

        <label className="auth-field">
  Password

  <div className="password-input-wrap">
    <input
      type={showPassword ? "text" : "password"}
      value={authPassword}
      onChange={(event) => setAuthPassword(event.target.value)}
      placeholder="Enter your password"
      autoComplete={
        authMode === "login"
          ? "current-password"
          : "new-password"
      }
      minLength={8}
      required
    />

    <button
      type="button"
      className="password-toggle"
      onClick={() => setShowPassword((previous) => !previous)}
    >
      {showPassword ? "Hide" : "Show"}
    </button>
  </div>
</label>

        {authError && (
          <p className="auth-error" role="alert">
            {authError}
          </p>
        )}

        <button
          type="submit"
          className="auth-submit"
          disabled={authLoading}
        >
          {authLoading
            ? "Please wait..."
            : authMode === "login"
              ? "Sign In"
              : "Create Account"}
        </button>
      </form>

      <p className="auth-switch">
        {authMode === "login"
          ? "Don't have an account?"
          : "Already have an account?"}

      <button
  type="button"
  onClick={() => {
    if (accountType === "ADMIN") {
      setAuthError("Admin accounts are created by the system administrator.");
      return;
    }

    setAuthMode(authMode === "login" ? "signup" : "login");
    setAuthError("");
  }}
>
  {authMode === "login"
    ? "Create an account"
    : "Already have an account? Sign in"}
</button>
      </p>
    </section>
  </div>
)}
    </div>
  );
}

export default App;



