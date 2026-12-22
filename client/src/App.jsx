
import { useEffect, useRef, useState } from "react";
import "./App.css";

function App() {
  const [activeTab, setActiveTab] = useState("ALL");
  const [activeNav, setActiveNav] = useState("Home");

  const [matches, setMatches] = useState([]);
  const [scoreboards, setScoreboards] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connectionStatuses, setConnectionStatuses] = useState({});

  const lastSeqRef = useRef({});

  // Fetch matches and initial scoreboards.
  useEffect(() => {
    const fetchMatches = async () => {
      try {
        const response = await fetch(
          "http://localhost:5000/api/matches"
        );

        if (!response.ok) {
          throw new Error("Unable to load matches from server.");
        }

        const data = await response.json();
        setMatches(data);

        const scoreboardResults = await Promise.all(
          data.map(async (match) => {
            try {
              const scoreboardResponse = await fetch(
                `http://localhost:5000/api/matches/${match.id}/scoreboard`
              );

              if (!scoreboardResponse.ok) {
                return [match.id, null];
              }

              const scoreboardData = await scoreboardResponse.json();
              return [match.id, scoreboardData];
            } catch {
              return [match.id, null];
            }
          })
        );

        setScoreboards(Object.fromEntries(scoreboardResults));
      } catch (err) {
        setError(err.message || "Something went wrong.");
      } finally {
        setLoading(false);
      }
    };

    fetchMatches();
  }, []);

  // WebSocket connection and automatic reconnection.
  useEffect(() => {
    if (matches.length === 0) return;

    let active = true;

    const sockets = new Map();
    const reconnectTimers = new Map();
    const reconnectAttempts = new Map();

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
          `http://localhost:5000/api/matches/${matchId}/scoreboard`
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

    const scheduleReconnect = (match, firstConnection) => {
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
    };

    const connect = async (match, firstConnection = false) => {
      if (!active) return;

      const matchId = match.id;

      // Find latest delivery on initial connection only.
      if (firstConnection) {
        try {
          const response = await fetch(
            `http://localhost:5000/api/matches/${matchId}/balls?since=0`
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
        `ws://localhost:5000/ws?matchId=${encodeURIComponent(
          matchId
        )}&since=${since}`
      );

      sockets.set(matchId, socket);

      socket.onopen = () => {
        reconnectAttempts.set(matchId, 0);
        updateConnectionStatus(matchId, "connected");

        console.log(`WebSocket connected: ${matchId}`);
        console.log(`Connected after sequence: ${since}`);
      };

      socket.onmessage = async (message) => {
        try {
          const event = JSON.parse(message.data);

          if (
            event.type !== "ball" ||
            typeof event.seq !== "number"
          ) {
            return;
          }

          const previousSeq = lastSeqRef.current[matchId] ?? 0;

          if (event.seq <= previousSeq) return;

          lastSeqRef.current[matchId] = event.seq;

          console.log(
            `New delivery for ${matchId}:`,
            event
          );

          await refreshScoreboard(matchId);
        } catch (err) {
          console.error(
            "Unable to process WebSocket message:",
            err
          );
        }
      };

      socket.onerror = (err) => {
        console.error(`WebSocket error for ${matchId}:`, err);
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

    // Connect only to LIVE matches.
    matches
      .filter((match) => match.status === "LIVE")
      .forEach((match) => {
        connect(match, true);
      });

    return () => {
      active = false;

      reconnectTimers.forEach((timer) => clearTimeout(timer));
      reconnectTimers.clear();

      sockets.forEach((socket) => {
        socket.close();
      });

      sockets.clear();
    };
  }, [matches]);

  const filteredMatches =
    activeTab === "ALL"
      ? matches
      : matches.filter((match) => match.status === activeTab);

  const getTeamInnings = (matchId, teamName) => {
    const innings = scoreboards[matchId]?.innings || [];

    return innings.find(
      (item) => item.battingTeam === teamName
    );
  };

  return (
    <div className="app">
      <header className="navbar">
        <div className="nav-container">
          <a className="brand" href="#home">
            <span className="brand-icon">K</span>
            <span>
              KRIK<span className="brand-highlight">BUZZ</span>
              <small>LIVE CRICKET. LIVE PASSION.</small>
            </span>
          </a>

          <nav className="nav-links">
            {["Home", "Matches", "Series", "News"].map((item) => (
              <button
                key={item}
                className={
                  activeNav === item
                    ? "nav-link active"
                    : "nav-link"
                }
                onClick={() => setActiveNav(item)}
              >
                {item}
              </button>
            ))}
          </nav>

          <button className="login-button">Sign In</button>
        </div>
      </header>

      <main className="main-container" id="home">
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
                    activeTab === tab
                      ? "tab active-tab"
                      : "tab"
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
              <div className="empty-state">
                Loading matches...
              </div>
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

                    {match.status === "LIVE" && (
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
                        <span className="flag">CR</span>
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
                        <span className="flag">CR</span>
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
                      {currentInnings
                        ? `Run rate: ${currentInnings.runRate}`
                        : match._count?.deliveries > 0
                          ? `${match._count.deliveries} deliveries recorded`
                          : "Scorecard details loading soon"}
                    </div>

                    <div className="venue">
                      {match.venue || "Venue not announced"}
                    </div>

                    <button className="match-link">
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
    </div>
  );
}

export default App;
