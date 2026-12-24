
import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { prisma } from "../config/prisma.ts";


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

type BallEvent = {
  type: "ball";
  seq: number;
  [key: string]: unknown;
};
type CommentaryEvent = {
  type: "commentary";
  matchId: string;
  seq: number;
  commentary: string;
};
type ChatEvent = {
  type: "chat";
  message: {
    id: string;
    matchId: string;
    text: string;
    createdAt: Date;
    user: {
      id: string;
      name: string;
    };
  };
};

type ClientState = {
  socket: WebSocket;
  matchId: string;
  replaying: boolean;
  pending: BallEvent[];
  pendingChat: ChatEvent[];
  lastSent: number;
  isAlive: boolean;
};

const clients = new Set<ClientState>();

function sendEvent(state: ClientState, event: BallEvent) {
  if (state.socket.readyState !== WebSocket.OPEN) return;

  state.socket.send(JSON.stringify(event));
  state.lastSent = event.seq;
}

function sendChatEvent(state: ClientState, event: ChatEvent) {
  if (state.socket.readyState !== WebSocket.OPEN) return;

  state.socket.send(JSON.stringify(event));
}
function sendCommentaryEvent(
  state: ClientState,
  event: CommentaryEvent
) {
  if (state.socket.readyState !== WebSocket.OPEN) return;

  state.socket.send(JSON.stringify(event));
}
export function broadcastBall(
  matchId: string,
  delivery: DeliveryEvent
) {
  const event: BallEvent = {
    type: "ball",
    ...delivery,
  };

  for (const client of clients) {
    if (client.matchId !== matchId) continue;

    if (client.replaying) {
      client.pending.push(event);
    } else if (event.seq > client.lastSent) {
      sendEvent(client, event);
    }
  }
}
export function broadcastCommentary(
  matchId: string,
  seq: number,
  commentary: string
) {
  const event: CommentaryEvent = {
    type: "commentary",
    matchId,
    seq,
    commentary,
  };

  for (const client of clients) {
    if (client.matchId !== matchId) continue;

    sendCommentaryEvent(client, event);
  }
}
export function broadcastChat(
  matchId: string,
  message: ChatEvent["message"]
) {
  const event: ChatEvent = {
    type: "chat",
    message,
  };

  for (const client of clients) {
    if (client.matchId !== matchId) continue;

    if (client.replaying) {
      client.pendingChat.push(event);
    } else {
      sendChatEvent(client, event);
    }
  }
}

export function attachWebSocket(server: Server) {
  const wss = new WebSocketServer({
    noServer: true,
  });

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

  // Check every connected client periodically.
  const heartbeatTimer = setInterval(() => {
    for (const client of clients) {
      if (!client.isAlive) {
        client.socket.terminate();
        clients.delete(client);
        continue;
      }

      client.isAlive = false;
      client.socket.ping();
    }
  }, 10000);

  wss.on("close", () => {
    clearInterval(heartbeatTimer);
  });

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
        pendingChat: [],
        lastSent: since,
        isAlive: true,
      };

      clients.add(state);

      socket.on("pong", () => {
        state.isAlive = true;
      });

      socket.on("close", () => {
        clients.delete(state);
      });

      socket.on("error", () => {
        clients.delete(state);
      });

      void (async () => {
        try {
          const match = await prisma.match.findUnique({
            where: { id: matchId },
            select: { id: true },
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
                seq: { gt: since },
              },
              orderBy: { seq: "asc" },
            });

          for (const delivery of missedDeliveries) {
            if (socket.readyState !== WebSocket.OPEN) return;

            sendEvent(state, {
              type: "ball",
              ...delivery,
            });
          }

          state.pending.sort((a, b) => a.seq - b.seq);

          for (const event of state.pending) {
            if (socket.readyState !== WebSocket.OPEN) return;

            if (event.seq > state.lastSent) {
              sendEvent(state, event);
            }
          }

          state.pending = [];

          // Deliver chat messages received during ball replay.
          for (const event of state.pendingChat) {
            if (socket.readyState !== WebSocket.OPEN) return;

            sendChatEvent(state, event);
          }

          state.pendingChat = [];
          state.replaying = false;
        } catch (error) {
          console.error("WebSocket replay error:", error);

          if (socket.readyState === WebSocket.OPEN) {
            socket.close(1011, "Unable to replay deliveries");
          }

          clients.delete(state);
        }
      })();
    }
  );

  console.log("WebSocket server attached at /ws");
}
