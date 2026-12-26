
import "dotenv/config";
import express from "express";
import cors from "cors";
import { createServer } from "node:http";

import simulationRoutes from "./routes/simulation.ts";
import authRoutes from "./routes/auth.ts";
import matchRoutes from "./routes/matches.ts";
import adminRoutes from "./routes/admin.ts";
import cricketDataRoutes from "./routes/cricketData.ts";
import sportmonksRoutes from "./routes/sportmonks.ts";
import predictionsRoutes from "./routes/predictions.ts";
import { attachWebSocket } from "./websocket/hub.ts";
import chatRoutes from "./routes/chat.ts";
import playersRoutes from "./routes/players.ts";
import askMatchRoutes from "./routes/askMatch.ts";
const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Create HTTP server
const server = createServer(app);

// Middleware
const allowedOrigins = [
  "http://localhost:5173",
  process.env.CLIENT_URL,
].filter((origin): origin is string => Boolean(origin));

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
  })
);

app.use(express.json());

// Health check
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/predictions", predictionsRoutes);
app.use("/api/players", playersRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/matches", simulationRoutes);
app.use("/api/cricket", cricketDataRoutes);
app.use("/api/matches", askMatchRoutes);

// Sportmonks live cricket API
app.use("/api/sportmonks", sportmonksRoutes);

// Attach WebSocket
attachWebSocket(server);

// Start server
server.listen(PORT, () => {
  console.log(`Krikbuzz Live backend running on port ${PORT}`);
});
