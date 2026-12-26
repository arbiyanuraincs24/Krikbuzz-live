# 🏏 Krikbuzz Live

### Every Ball. Every Insight. Every Fan.

Krikbuzz Live is a full-stack, AI-powered cricket platform that brings live cricket scores, ball-by-ball updates, player statistics, cricket records, fan predictions, match discussions and intelligent AI insights into one experience.

Built for the **AccioJob India AI Open Round 2 – Full Stack Developer Challenge**.

---

## 🚀 Key Features

### 🏠 1. Home & Match Discovery
- Home dashboard for discovering cricket matches.
- Match listings with match status.
- Upcoming, live and completed match information.
- Dedicated match centre for detailed match information.

### 🔐 2. Authentication & Role-Based Access
- Fan registration and login.
- Secure password hashing using bcrypt.
- JWT-based authentication.
- FAN and ADMIN roles.
- Server-side role-based authorization.
- Protected administrative operations.

### 🏏 3. Live Match Centre
- Detailed match information.
- Live scoreboards.
- Ball-by-ball delivery feed.
- Innings-wise match information.
- Runs, wickets, overs and run-rate calculations.
- Extras support, including wides and no-balls.
- Match result and Player of the Match information.
- Full batting and bowling scorecards.
- Live chase tracker.
- Match summaries and recent delivery information.

### ⚡ 4. Real-Time Match Engine
- WebSocket-based live match communication.
- Match-specific subscriptions.
- Sequential delivery tracking.
- Delivery persistence in PostgreSQL.
- Reconnection using the last received sequence number.
- Replay of missed deliveries in the correct order.
- Scoreboard updates based on stored delivery data.

### 🎯 5. Fan Predictions
- Predict the runs scored in the next over.
- Runs-bucket prediction system.
- One prediction per fan per over.
- Predictions lock when the over begins.
- Automatic prediction evaluation after the over.
- 10 points for an exact prediction.
- 3 points for an adjacent prediction.
- Fan prediction leaderboard.

### 💬 6. Fan Match Chat
- Match-specific chat rooms.
- Persistent chat messages.
- Message rate limiting: 5 messages per 10 seconds.
- AI-powered message moderation.
- Abusive messages rejected with HTTP 422.

*Real-time delivery of chat messages to other fans is still being improved.*

### 🤖 7. AI-Powered Cricket Intelligence

**AI Ball-by-Ball Commentary**
- Generates one-line commentary for individual deliveries.
- Uses actual ball and match information.
- Designed not to block live scoreboard updates.
- Commentary is integrated into the delivery experience.

**Ask the Match**
- Natural-language questions about cricket matches.
- Player batting and bowling statistics.
- Highest run scorers and wicket takers.
- Strike rate, economy, fours, sixes and balls faced.
- Answers grounded in stored match information.
- Refuses unsupported questions instead of inventing statistics.

**AI Innings Summary**
- AI-generated summary at the end of an innings.
- Three key highlights from the innings.
- Important moments and match developments.

### 👤 8. Player Details & Profiles
- Individual player profiles.
- Player photographs and profile information.
- Player roles and team information.
- Squad and lineup information from cricket data providers.
- Captain, wicketkeeper and substitute information where available.
- Match-specific batting and bowling statistics.

### 📊 9. Cricket Records
- Dedicated Cricket Records page.
- Collection of 77 cricket records.
- IPL and international cricket records.
- Player achievements and record holders.
- Record categories and format filters.
- Batting, bowling and fielding records.

### 🏆 10. Leaderboards
- Fan prediction leaderboard.
- Prediction points and performance tracking.
- Competitive fan engagement.

### 🛡️ 11. Admin Dashboard
- Administrative access with server-side role protection.
- Admin-only match operations.
- Match simulation functionality.
- Demo match delivery simulation.
- Controlled generation of ball-by-ball events.

### 🔗 12. Cricket Data Integrations
- Sportmonks cricket API integration.
- Fixture synchronization.
- Match and scorecard data.
- Player profiles and squad information.
- Lineup information where available.
- CricketData integration for cricket data workflows.

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React 19, Vite 7 |
| Frontend styling | CSS |
| Backend | Node.js, Express 5 |
| Backend language | TypeScript |
| Frontend language | JavaScript |
| Database | PostgreSQL |
| Database ORM | Prisma 7 |
| Database hosting | Neon |
| Authentication | JWT, bcryptjs |
| Real-time communication | WebSockets |
| AI integration | Google Gemini |
| Cricket data | Sportmonks, CricketData |
| Version control | Git, GitHub |

---

## 🏗️ Architecture

Krikbuzz Live follows a client-server architecture.

```text
                 ┌──────────────────────┐
                 │     React Client     │
                 │                      │
                 │ Home & Matches       │
                 │ Live Match Centre    │
                 │ Player Details       │
                 │ Cricket Records      │
                 │ Predictions          │
                 │ Fan Chat              │
                 │ Ask the Match        │
                 │ Admin Dashboard      │
                 └──────────┬───────────┘
                            │
                    HTTP / WebSocket
                            │
                 ┌──────────▼───────────┐
                 │   Express Backend   │
                 │                     │
                 │ Authentication      │
                 │ Match APIs          │
                 │ Prediction APIs     │
                 │ Chat & Moderation   │
                 │ Player APIs         │
                 │ AI Services         │
                 │ Admin Operations    │
                 │ WebSocket Hub       │
                 └──────────┬──────────┘
                            │
              ┌─────────────┴─────────────┐
              │                           │
     ┌────────▼────────┐        ┌────────▼────────┐
     │ Neon PostgreSQL │        │ External APIs   │
     │                 │        │                 │
     │ Users           │        │ Sportmonks      │
     │ Matches         │        │ CricketData     │
     │ Innings         │        │ Gemini AI       │
     │ Deliveries      │        └─────────────────┘
     │ Players         │
     │ Predictions     │
     │ Chat Messages   │
     └─────────────────┘
```

For more implementation details, see [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## 📁 Project Structure

```text
krikbuzz-live/
│
├── client/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── App.jsx
│       ├── App.css
│       ├── RecordsPage.jsx
│       └── RecordsPage.css
│
├── server/
│   ├── prisma/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/
│   │   ├── generated/
│   │   ├── routes/
│   │   │   ├── admin.ts
│   │   │   ├── auth.ts
│   │   │   ├── chat.ts
│   │   │   ├── cricketData.ts
│   │   │   ├── matches.ts
│   │   │   ├── players.ts
│   │   │   ├── predictions.ts
│   │   │   ├── simulation.ts
│   │   │   ├── sportmonks.ts
│   │   │   └── askMatch.ts
│   │   ├── index.ts
│   │   └── ...
│   ├── prisma7.config.ts
│   └── package.json
│
├── ARCHITECTURE.md
├── README.md
└── .gitignore
```

---

## ⚙️ Getting Started

### Prerequisites
- Node.js
- npm
- Git
- PostgreSQL or a Neon PostgreSQL database

### 1. Clone the repository

```bash
git clone https://github.com/arbiyanuraincs24/Krikbuzz-live.git

cd Krikbuzz-live
```

### 2. Install frontend dependencies

```bash
cd client
npm install
```

### 3. Install backend dependencies

Open another terminal:

```bash
cd server
npm install
```

### 4. Configure environment variables

Create a `.env` file inside `server/`.

```env
PORT=5000

DATABASE_URL=your_postgresql_connection_string
DIRECT_URL=your_direct_postgresql_connection_string

JWT_SECRET=your_secure_jwt_secret

GEMINI_API_KEY=your_gemini_api_key
SPORTMONKS_API_TOKEN=your_sportmonks_api_token
```

Configure any additional provider credentials required by your CricketData integration.

**Important:** Never commit API keys, database credentials or `.env` files to GitHub.

### 5. Generate Prisma Client and sync the database

From the `server` directory:

```bash
npx prisma generate
npx prisma db push
```

### 6. Start the backend

```bash
npm run dev
```

Backend:

```text
http://localhost:5000
```

### 7. Start the frontend

From the `client` directory:

```bash
npm run dev
```

Frontend:

```text
http://localhost:5173
```

---

## 🔌 Backend API

The backend provides endpoints for authentication, match data, scoreboards, deliveries, players, predictions, chat, administration and AI functionality.

Some important interfaces:

| Endpoint | Purpose |
|---|---|
| `/api/health` | Backend health check |
| `/api/matches` | Match listing |
| `/matches/:id/balls` | Ball-by-ball delivery data |
| `/scoreboard` | Match scoreboard |
| `/ws` | WebSocket connection |
| `/api/admin/check` | Admin authorization check |
| `/api/sportmonks/fixtures/:id` | Sportmonks fixture synchronization |

Additional routes are available for authentication, player statistics, predictions, chat, simulation and Ask the Match.

---

## 🧪 Testing & Development

The project includes development and testing support for:

- Authentication and role enforcement.
- Match and delivery APIs.
- Scoreboard calculations.
- WebSocket delivery and replay.
- Prediction functionality.
- Chat and moderation.
- AI commentary and match statistics.

See the project source and `ARCHITECTURE.md` for implementation details.

---

## 🔮 Future Improvements

- Redis Pub/Sub for scaling WebSocket communication across multiple backend instances.
- Complete real-time fan-to-fan chat delivery.
- Push notifications for wickets.
- Progressive Web App support.
- Offline scorecards.
- Voice-based Ask the Match.

---

## 👨‍💻 Project Information

**Project:** Krikbuzz Live  
**Challenge:** AccioJob India AI Open Round 2  
**Role:** Full Stack Developer  
**GitHub:** https://github.com/arbiyanuraincs24/Krikbuzz-live

---

### Every delivery tells a story. Krikbuzz Live brings that story to every fan. 🏏