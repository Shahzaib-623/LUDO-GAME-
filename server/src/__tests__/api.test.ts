import http from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

describe('Auth, Stats, Leaderboard & Match History API', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeEach(async () => {
    const app = createApp({ clientUrl: 'http://localhost:5173' });
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Unexpected address');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('registers, logs in, supports guest login, and persists match stats/leaderboard/history', async () => {
    const uname = `Alice_${Date.now()}`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: uname, password: 'secret123', avatar: '👑' }),
    });
    expect(regRes.status).toBe(201);
    const regBody = (await regRes.json()) as {
      token: string;
      user: { id: string; username: string };
    };
    expect(regBody.token).toBeTruthy();

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: uname, password: 'secret123' }),
    });
    expect(loginRes.status).toBe(200);

    const guestRes = await fetch(`${baseUrl}/api/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: `Guest_${Date.now()}` }),
    });
    expect(guestRes.status).toBe(201);
    const guestBody = (await guestRes.json()) as { user: { id: string; username: string } };

    // Record finished match
    const matchRes = await fetch(`${baseUrl}/api/matches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: 'LOCAL1',
        mode: 'ai',
        players: [
          {
            playerId: regBody.user.id,
            name: regBody.user.username,
            color: 'red',
            rank: 1,
            captures: 3,
            isAI: false,
          },
          {
            playerId: guestBody.user.id,
            name: guestBody.user.username,
            color: 'yellow',
            rank: 2,
            captures: 1,
            isAI: false,
          },
        ],
        winnerName: regBody.user.username,
        winnerColor: 'red',
        totalTurns: 24,
        durationSeconds: 95,
      }),
    });
    expect(matchRes.status).toBe(201);

    // Check /api/auth/me reflects updated win + captures
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${regBody.token}` },
    });
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as {
      user: { stats: { wins: number; gamesPlayed: number; captures: number } };
    };
    expect(meBody.user.stats.wins).toBe(1);
    expect(meBody.user.stats.gamesPlayed).toBe(1);
    expect(meBody.user.stats.captures).toBe(3);

    // Check leaderboard
    const lbRes = await fetch(`${baseUrl}/api/leaderboard`);
    expect(lbRes.status).toBe(200);
    const lbBody = (await lbRes.json()) as { leaderboard: Array<{ username: string }> };
    expect(lbBody.leaderboard.some((u) => u.username === uname)).toBe(true);

    // Check history
    const histRes = await fetch(`${baseUrl}/api/history`);
    expect(histRes.status).toBe(200);
    const histBody = (await histRes.json()) as { matches: Array<{ roomCode: string }> };
    expect(histBody.matches.some((m) => m.roomCode === 'LOCAL1')).toBe(true);
  });
});
