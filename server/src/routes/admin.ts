import express from "express";
import { authenticate, requireAdmin } from "../middleware/auth.ts";

const router = express.Router();

// GET /api/admin/check
router.get("/check", authenticate, requireAdmin, (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Administrator access verified",
  });
});

export default router;