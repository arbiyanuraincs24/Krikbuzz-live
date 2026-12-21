
import "dotenv/config";
import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import simulationRoutes from "./routes/simulation.ts";
import authRoutes from "./routes/auth.ts";
import matchRoutes from "./routes/matches.ts";
import adminRoutes from "./routes/admin.ts";
import { attachWebSocket } from "./websocket/hub.ts";

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Create HTTP server
const server = createServer(app);

// Middleware
app.use(cors({
  origin: "http://localhost:5173",
}));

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
app.use("/api/admin", adminRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", simulationRoutes);
// Attach WebSocket
attachWebSocket(server);

// Start server
server.listen(PORT, () => {
  console.log(`Krikbuzz Live backend running on port ${PORT}`);
});
