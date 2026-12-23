import express, { type Request, type Response } from "express";

const router = express.Router();

// GET /api/cricket/matches
router.get("/matches", async (_req: Request, res: Response): Promise<void> => {
  try {
    const apiKey = process.env.CRICKETDATA_API_KEY;

    if (!apiKey) {
      res.status(500).json({ error: "CricketData API key is not configured" });
      return;
    }

    const url = new URL("https://api.cricapi.com/v1/currentMatches");
    url.searchParams.set("apikey", apiKey);
    url.searchParams.set("offset", "0");

    const response = await fetch(url.toString());

    if (!response.ok) {
      res.status(502).json({
        error: "CricketData provider request failed",
        providerStatus: response.status,
      });
      return;
    }

    const payload = await response.json() as Record<string, unknown>;

    // Never send the API key back to the client.
    delete payload.apikey;

    res.status(200).json(payload);
  } catch (error) {
    console.error("CricketData fetch error:", error);
    res.status(502).json({ error: "Unable to fetch cricket data" });
  }
});

export default router;
