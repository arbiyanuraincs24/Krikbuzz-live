
import { useState } from "react";
import "./App.css";

const matches = [
  {
    id: 1,
    status: "LIVE",
    tournament: "INDIAN PREMIER LEAGUE",
    team1: "India",
    team2: "Australia",
    flag1: "🇮🇳",
    flag2: "🇦🇺",
    score1: "186/4",
    score2: "142/6",
    overs1: "20.0",
    overs2: "16.2",
    result: "Australia need 45 runs from 22 balls",
    venue: "M. Chinnaswamy Stadium, Bengaluru",
  },
  {
    id: 2,
    status: "UPCOMING",
    tournament: "INTERNATIONAL T20",
    team1: "England",
    team2: "South Africa",
    flag1: "🏴",
    flag2: "🇿🇦",
    score1: "—",
    score2: "—",
    overs1: "",
    overs2: "",
    result: "Starts at 7:30 PM",
    venue: "Lord's, London",
  },
  {
    id: 3,
    status: "COMPLETED",
    tournament: "ASIA CUP",
    team1: "Pakistan",
    team2: "Sri Lanka",
    flag1: "🇵🇰",
    flag2: "🇱🇰",
    score1: "174/8",
    score2: "175/5",
    overs1: "20.0",
    overs2: "19.2",
    result: "Sri Lanka won by 5 wickets",
    venue: "Dubai International Stadium",
  },
];

function App() {
  const [activeTab, setActiveTab] = useState("ALL");
  const [activeNav, setActiveNav] = useState("Home");

  const filteredMatches =
    activeTab === "ALL"
      ? matches
      : matches.filter((match) => match.status === activeTab);

  return (
    <div className="app">
      {/* NAVIGATION */}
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
                className={activeNav === item ? "nav-link active" : "nav-link"}
                onClick={() => setActiveNav(item)}
              >
                {item}
              </button>
            ))}
          </nav>

          <button className="login-button">Sign In ↗</button>
        </div>
      </header>

      <main className="main-container" id="home">
        {/* HERO */}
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
              Live scores, match insights and everything in between.
            </p>

            <a href="#matches" className="primary-button">
              Explore matches <span>→</span>
            </a>
          </div>

          <div className="hero-visual">
            <div className="hero-circle"></div>
            <div className="hero-ball">🏏</div>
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

        {/* MATCH SECTION */}
        <section className="matches-section" id="matches">
          <div className="section-heading">
            <div>
              <div className="section-label">THE ACTION</div>
              <h2>Match Centre<span>.</span></h2>
              <p>Follow every game as it unfolds.</p>
            </div>

            <div className="match-tabs">
              {["ALL", "LIVE", "UPCOMING", "COMPLETED"].map((tab) => (
                <button
                  key={tab}
                  className={activeTab === tab ? "tab active-tab" : "tab"}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                  {tab === "LIVE" && <span className="tab-dot"></span>}
                </button>
              ))}
            </div>
          </div>

          <div className="match-grid">
            {filteredMatches.map((match) => (
              <article className="match-card" key={match.id}>
                <div className="card-top">
                  <span>{match.tournament}</span>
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

                <div className="team-row">
                  <div className="team-name">
                    <span className="flag">{match.flag1}</span>
                    <strong>{match.team1}</strong>
                  </div>
                  <div className="team-score">
                    <strong>{match.score1}</strong>
                    <small>{match.overs1 && `${match.overs1} OV`}</small>
                  </div>
                </div>

                <div className="team-row">
                  <div className="team-name">
                    <span className="flag">{match.flag2}</span>
                    <strong>{match.team2}</strong>
                  </div>
                  <div className="team-score">
                    <strong>{match.score2}</strong>
                    <small>{match.overs2 && `${match.overs2} OV`}</small>
                  </div>
                </div>

                <div className="match-result">{match.result}</div>
                <div className="venue">⌖ {match.venue}</div>

                <button className="match-link">
                  View match details <span>↗</span>
                </button>
              </article>
            ))}

            {filteredMatches.length === 0 && (
              <div className="empty-state">
                No matches in this category right now.
              </div>
            )}
          </div>
        </section>

        {/* FOOTER */}
        <footer className="footer">
          <div className="brand footer-brand">
            <span className="brand-icon">K</span>
            <span>
              KRIK<span className="brand-highlight">BUZZ</span>
              <small>LIVE CRICKET. LIVE PASSION.</small>
            </span>
          </div>

          <p>Made for the love of cricket.</p>
          <span>© 2026 KRIKBUZZ LIVE</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
