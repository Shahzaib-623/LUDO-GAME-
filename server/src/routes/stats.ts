import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { dataStore } from '../db/dataStore.js';

const RecordMatchSchema = z.object({
  roomCode: z.string().min(1).max(32),
  mode: z.enum(['online', 'ai', 'local']),
  players: z
    .array(
      z.object({
        playerId: z.string().min(1).max(64),
        name: z.string().min(1).max(32),
        color: z.string().min(1).max(16),
        rank: z.number().int().min(1).max(4),
        captures: z.number().int().min(0).default(0),
        isAI: z.boolean().default(false),
      }),
    )
    .min(2)
    .max(4),
  winnerName: z.string().min(1).max(32),
  winnerColor: z.string().min(1).max(16),
  totalTurns: z.number().int().min(0),
  durationSeconds: z.number().int().min(0),
});

export function createStatsRouter(): Router {
  const router = Router();

  router.get('/leaderboard', async (_req: Request, res: Response) => {
    const entries = await dataStore.getLeaderboard(25);
    res.json({ leaderboard: entries });
  });

  router.get('/history', async (req: Request, res: Response) => {
    const playerName =
      typeof req.query.playerName === 'string' ? req.query.playerName.trim() : undefined;
    const matches = await dataStore.getMatchHistory(30, playerName || undefined);
    res.json({ matches });
  });

  router.post('/matches', async (req: Request, res: Response) => {
    const parsed = RecordMatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid match summary payload' });
      return;
    }

    const saved = await dataStore.recordFinishedMatch(parsed.data);
    res.status(201).json({ match: saved });
  });

  return router;
}
