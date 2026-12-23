# Krikbuzz Live 🏏

A real-time cricket match platform built with React, Express, PostgreSQL, Prisma and WebSockets.

Krikbuzz Live aims to bring live cricket scores, ball-by-ball updates, match insights and interactive fan experiences into one platform.

## Project Goals

- Display cricket matches and scoreboards.
- Deliver ball-by-ball updates in real time.
- Recover missed updates after WebSocket reconnection.
- Provide secure fan and admin authentication.
- Add predictions, leaderboards, fan chat and AI-powered match insights.

## Technology Stack

### Frontend
- React 19
- Vite 7
- JavaScript
- CSS

### Backend
- Node.js
- Express 5
- TypeScript
- WebSocket (ws)
- JWT authentication
- bcryptjs

### Database
- PostgreSQL
- Neon
- Prisma ORM

## Current Features

- Fan and admin authentication.
- Role-based admin access.
- Match listing API.
- Match scoreboard API.
- Ball-by-ball delivery API.
- Real-time WebSocket updates.
- Automatic WebSocket reconnection.
- Missed-delivery replay using sequence numbers.
- Admin-only delivery simulator.
- Live and completed match UI.

**Development note:** The current live demo uses simulated deliveries. Integration with a verified external cricket-data provider is planned.

## Project Structure

```text
krikbuzz-live/
├── client/
│   ├── public/
│   └── src/
├── server/
│   ├── prisma/
│   │   └── schema.prisma
│   └── src/
│       ├── routes/
│       ├── websocket/
│       ├── generated/
│       └── index.ts
└── .gitignore
```

## Getting Started

### Prerequisites

- Node.js
- npm
- PostgreSQL database (Neon can be used)
- Git

### 1. Clone the repository

git clone https://github.com/arbiyanuraincs24/Krikbuzz-live.git
cd Krikbuzz-live

### 2. Install frontend dependencies

cd client
npm install

### 3. Install backend dependencies

Open another terminal:

cd server
npm install

### 4. Configure environment variables

Create server/.env:

PORT=5000
DATABASE_URL="your_postgresql_connection_string"
DIRECT_URL="your_direct_postgresql_connection_string"
JWT_SECRET="your_secure_random_secret"

Never commit .env or expose database credentials and JWT secrets.

### 5. Generate Prisma Client and sync the database

From the server directory:

npx prisma generate
npx prisma db push

### 6. Start the backend

From server:

npm run dev

Backend: http://localhost:5000

### 7. Start the frontend

From client:

npm run dev

Frontend: http://localhost:5173

On Windows PowerShell, use npm.cmd and npx.cmd if execution policy blocks npm or npx.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/health | Backend health check |
| POST | /api/auth/signup | Register |
| POST | /api/auth/login | Login |
| GET | /api/matches | List matches |
| GET | /api/matches/:id/balls?since=0 | Retrieve deliveries |
| GET | /api/matches/:id/scoreboard | Retrieve scoreboard |
| POST | /api/matches/:id/simulate | Simulated delivery (admin only) |

## WebSocket

ws://localhost:5000/ws?matchId=MATCH_ID&since=SEQUENCE_NUMBER

The sequence number allows the server to replay missed deliveries after reconnection.

## Database Models

- User
- Match
- Delivery
- Innings
- Prediction
- ChatMessage

## Planned Development

- External live cricket data integration.
- Real ball-by-ball commentary.
- Over predictions and scoring.
- Fan leaderboards.
- Real-time fan chat.
- AI-powered match insights.
- Deployment and production testing.

## Project Status

Krikbuzz Live is under active development.

The current focus is improving real-time reliability and integrating verified cricket match data.

## Repository

https://github.com/arbiyanuraincs24/Krikbuzz-live

