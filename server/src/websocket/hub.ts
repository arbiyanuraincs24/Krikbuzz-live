
import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { prisma } from "../config/prisma.ts";

// Structure of a delivery stored in PostgreSQL
type DeliveryEvent = {
  id: string;
  matchId: string;
  seq: number;
  innings: number;
  over: number;
  ball: number;
  runs: number;
  extras: number;
  totalRuns: number;
  isWicket: boolean;
  wicketType: string | null;
  isLegalBall: boolean;
  commentary: string | null;
  createdAt: Date;
};

// Message sent to connected clients
type BallEvent = {
  type: "ball";
  seq: number;
  [key: string]: unknown;
};

// Information maintained for each connected client
type ClientState = {
  socket: WebSocket;
  matchId: string;
  replaying: boolean;
  pending: BallEvent[];
  lastSent: number;
};

// All connected WebSocket clients
const clients = new Set<ClientState>();

// Send a delivery to one connected client
function sendEvent(state: ClientState, event: BallEvent) {
  if (state.socket.readyState !== WebSocket.OPEN) {
    return;
  }

  state.socket.send(JSON.stringify(event));
  state.lastSent = event.seq;
}

// Broadcast a new delivery to clients watching a match
export function broadcastBall(
  matchId: string,
  delivery: DeliveryEvent
) {
  const event: BallEvent = {
    type: "ball",
    ...delivery,
  };

  for (const client of clients) {
    if (client.matchId !== matchId) {
      continue;
    }

    // Queue live events while historical events are replaying
    if (client.replaying) {
      client.pending.push(event);
    } else if (event.seq > client.lastSent) {
      sendEvent(client, event);
    }
  }
}

// Attach WebSocket functionality to the HTTP server
export function attachWebSocket(server: Server) {
  const wss = new WebSocketServer({
    noServer: true,
  });

  // Handle incoming WebSocket upgrade requests
  server.on(
    "upgrade",
    (
      request: IncomingMessage,
      socket: Duplex,
      head: Buffer
    ) => {
      const url = new URL(
        request.url ?? "/",
        "http://localhost"
      );

      if (url.pathname !== "/ws") {
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
  );

  // Handle a newly connected client
  wss.on(
    "connection",
    (socket: WebSocket, request: IncomingMessage) => {
      const url = new URL(
        request.url ?? "/",
        "http://localhost"
      );

      const matchId = url.searchParams.get("matchId");
      const sinceValue = url.searchParams.get("since") ?? "0";
      const since = Number(sinceValue);

      if (
        !matchId ||
        !Number.isSafeInteger(since) ||
        since < 0
      ) {
        socket.close(1008, "Invalid matchId or since");
        return;
      }

      const state: ClientState = {
        socket,
        matchId,
        replaying: true,
        pending: [],
        lastSent: since,
      };

      clients.add(state);

      // Remove disconnected clients
      socket.on("close", () => {
        clients.delete(state);
      });

      socket.on("error", () => {
        clients.delete(state);
      });

      // Replay missed deliveries before live deliveries
      void (async () => {
        try {
          const match = await prisma.match.findUnique({
            where: {
              id: matchId,
            },
            select: {
              id: true,
            },
          });

          if (!match) {
            socket.close(1008, "Match not found");
            clients.delete(state);
            return;
          }

          const missedDeliveries =
            await prisma.delivery.findMany({
              where: {
                matchId,
                seq: {
                  gt: since,
                },
              },
              orderBy: {
                seq: "asc",
              },
            });

          // Send previously missed deliveries
          for (const delivery of missedDeliveries) {
            if (socket.readyState !== WebSocket.OPEN) {
              return;
            }

            sendEvent(state, {
              type: "ball",
              ...delivery,
            });
          }

          // Sort live events received during replay
          state.pending.sort(
            (a, b) => a.seq - b.seq
          );

          // Send queued events that were not in replay
          for (const event of state.pending) {
            if (
              socket.readyState !== WebSocket.OPEN
            ) {
              return;
            }

            if (event.seq > state.lastSent) {
              sendEvent(state, event);
            }
          }

          state.pending = [];
          state.replaying = false;

        } catch (error) {
          console.error(
            "WebSocket replay error:",
            error
          );

          if (socket.readyState === WebSocket.OPEN) {
            socket.close(
              1011,
              "Unable to replay deliveries"
            );
          }

          clients.delete(state);
        }
      })();
    }
  );

  console.log("WebSocket server attached at /ws");
}
