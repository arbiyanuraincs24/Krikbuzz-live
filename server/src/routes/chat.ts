
import express from "express";
import { prisma } from "../config/prisma.ts";
import { authenticate } from "../middleware/auth.ts";
import { moderateChatMessage } from "../services/chatModeration.ts";
import { broadcastChat } from "../websocket/hub.ts";

const router = express.Router();

const MESSAGE_LIMIT = 500;
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 10_000;

// Maximum 5 messages per user per 10 seconds.
const messageAttempts = new Map<string, number[]>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();

  const recentAttempts = (messageAttempts.get(userId) ?? []).filter(
    (timestamp) => now - timestamp < RATE_WINDOW_MS
  );

  if (recentAttempts.length >= RATE_LIMIT) {
    messageAttempts.set(userId, recentAttempts);
    return true;
  }

  recentAttempts.push(now);
  messageAttempts.set(userId, recentAttempts);

  return false;
}

// GET /api/matches/:matchId/chat
// Return the latest 50 approved messages.
router.get("/:matchId/chat", async (req, res) => {
  try {
    const matchId = String(req.params.matchId);

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true },
    });

    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    const messages = await prisma.chatMessage.findMany({
      where: {
        matchId,
        isBlocked: false,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 50,
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.json({
      messages: messages.reverse(),
    });
  } catch (error) {
    console.error("Chat history error:", error);
    res.status(500).json({ error: "Unable to load chat messages" });
  }
});

// POST /api/matches/:matchId/chat
// Authenticate, rate-limit, moderate, save, and broadcast.
router.post("/:matchId/chat", authenticate, async (req, res) => {
  try {
    const matchId = String(req.params.matchId);
    const userId = req.authUser?.id;

    const text = typeof req.body?.text === "string"
      ? req.body.text.trim()
      : "";

    if (!userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    if (!text || text.length > MESSAGE_LIMIT) {
      res.status(400).json({
        error: `Message must contain between 1 and ${MESSAGE_LIMIT} characters`,
      });
      return;
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true },
    });

    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    if (isRateLimited(userId)) {
      res.status(429).json({
        error: "Too many messages. Please wait before sending another.",
      });
      return;
    }

    let moderation;

    try {
      moderation = await moderateChatMessage(text);
    } catch (error) {
      console.error("AI moderation error:", error);

      res.status(503).json({
        error: "Chat moderation is temporarily unavailable. Please try again.",
      });
      return;
    }

    if (moderation.blocked) {
      await prisma.chatMessage.create({
        data: {
          userId,
          matchId,
          text,
          isBlocked: true,
        },
      });

      res.status(422).json({
        error: "Your message was blocked by AI moderation.",
        reason: moderation.reason,
      });
      return;
    }

    const message = await prisma.chatMessage.create({
      data: {
        userId,
        matchId,
        text,
        isBlocked: false,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Broadcast only after the approved message is saved.
    broadcastChat(matchId, {
      id: message.id,
      matchId: message.matchId,
      text: message.text,
      createdAt: message.createdAt,
      user: message.user,
    });

    res.status(201).json({
      message,
    });
  } catch (error) {
    console.error("Send chat message error:", error);

    res.status(500).json({
      error: "Unable to send chat message",
    });
  }
});

export default router;
