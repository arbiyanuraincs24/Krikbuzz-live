
import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../config/prisma.ts";

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is missing from .env");
}

// Add authenticated user information to Express requests
declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: string;
        role: "FAN" | "ADMIN";
      };
    }
  }
}

// Verify JWT and fetch the current user from Neon
export const authenticate: RequestHandler = async (
  req,
  res,
  next
) => {
  // 1. Read the Authorization header
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      error: "Authentication required",
    });
    return;
  }

  // 2. Extract the JWT token
  const token = authHeader.slice(7);

  // 3. Verify the token
  let userId: string;

  try {
    const verified = jwt.verify(token, JWT_SECRET);

    if (
      typeof verified !== "object" ||
      verified === null ||
      typeof verified.userId !== "string"
    ) {
      res.status(401).json({
        error: "Invalid token",
      });
      return;
    }

    userId = verified.userId;

  } catch {
    res.status(401).json({
      error: "Invalid or expired token",
    });
    return;
  }

  // 4. Find the user in the database
  try {
    const user = await prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        role: true,
      },
    });

    if (!user) {
      res.status(401).json({
        error: "User no longer exists",
      });
      return;
    }

    // 5. Attach authenticated user to the request
    req.authUser = {
      id: user.id,
      role: user.role,
    };

    next();

  } catch (error) {
    console.error("Authentication error:", error);

    res.status(500).json({
      error: "Unable to authenticate user",
    });
  }
};

// Allow only administrators
export const requireAdmin: RequestHandler = (
  req,
  res,
  next
) => {
  if (req.authUser?.role !== "ADMIN") {
    res.status(403).json({
      error: "Administrator access required",
    });
    return;
  }

  next();
};
