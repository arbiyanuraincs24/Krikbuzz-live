
import express from "express";
import { authenticate, requireAdmin } from "../middleware/auth.ts";
import { prisma } from "../config/prisma.ts";

const router = express.Router();

// All routes in this file require an authenticated admin.
router.use(authenticate, requireAdmin);

// GET /api/admin/check
router.get("/check", (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Administrator access verified",
  });
});

// GET /api/admin/stats
router.get("/stats", async (_req, res) => {
  try {
    const [
      totalUsers,
      totalFans,
      totalAdmins,
      totalMatches,
      liveMatches,
      upcomingMatches,
      completedMatches,
      totalDeliveries,
      totalPredictions,
      totalChatMessages,
      blockedMessages,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: "FAN" } }),
      prisma.user.count({ where: { role: "ADMIN" } }),
      prisma.match.count(),
      prisma.match.count({ where: { status: "LIVE" } }),
      prisma.match.count({ where: { status: "UPCOMING" } }),
      prisma.match.count({ where: { status: "COMPLETED" } }),
      prisma.delivery.count(),
      prisma.prediction.count(),
      prisma.chatMessage.count(),
      prisma.chatMessage.count({ where: { isBlocked: true } }),
    ]);

    res.json({
      users: {
        total: totalUsers,
        fans: totalFans,
        admins: totalAdmins,
      },
      matches: {
        total: totalMatches,
        live: liveMatches,
        upcoming: upcomingMatches,
        completed: completedMatches,
      },
      deliveries: totalDeliveries,
      predictions: totalPredictions,
      chat: {
        total: totalChatMessages,
        blocked: blockedMessages,
      },
    });
  } catch (error) {
    console.error("Admin statistics error:", error);
    res.status(500).json({
      error: "Failed to load admin statistics",
    });
  }
});

// GET /api/admin/matches
router.get("/matches", async (_req, res) => {
  try {
    const matches = await prisma.match.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        innings: true,
        _count: {
          select: {
            deliveries: true,
            predictions: true,
            chatMessages: true,
          },
        },
      },
    });

    res.json({ matches });
  } catch (error) {
    console.error("Admin matches error:", error);
    res.status(500).json({
      error: "Failed to load matches",
    });
  }
});

// GET /api/admin/users
router.get("/users", async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: {
          select: {
            predictions: true,
            chatMessages: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    res.json({ users });
  } catch (error) {
    console.error("Admin users error:", error);
    res.status(500).json({
      error: "Failed to load users",
    });
  }
});

// GET /api/admin/chat
router.get("/chat", async (_req, res) => {
  try {
    const messages = await prisma.chatMessage.findMany({
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
        match: {
          select: {
            title: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    res.json({ messages });
  } catch (error) {
    console.error("Admin chat error:", error);
    res.status(500).json({
      error: "Failed to load chat messages",
    });
  }
});
// PATCH /api/admin/chat/:messageId
// Block or unblock a chat message.
router.patch("/chat/:messageId", async (req, res) => {
  try {
    const messageId = String(req.params.messageId);
    const { isBlocked } = req.body as { isBlocked?: unknown };

    if (typeof isBlocked !== "boolean") {
      res.status(400).json({
        error: "isBlocked must be a boolean",
      });
      return;
    }

    const message = await prisma.chatMessage.update({
      where: { id: messageId },
      data: { isBlocked },
      select: {
        id: true,
        isBlocked: true,
      },
    });

    res.json({ message });
  } catch (error) {
    const prismaError = error as { code?: string };

    if (prismaError?.code === "P2025") {
      res.status(404).json({
        error: "Chat message not found",
      });
      return;
    }

    console.error("Admin chat moderation error:", error);

    res.status(500).json({
      error: "Failed to update chat message",
    });
  }
});
export default router;
