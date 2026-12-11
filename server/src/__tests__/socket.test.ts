import http from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io as createClient, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  GameState,
  MatchmakingMatchedPayload,
  RoomInfo,
  ServerToClientEvents,
  SocketAck,
} from '@ludo/shared';
import { createApp } from '../app.js';
import { RoomManager } from '../rooms/roomManager.js';
import { createSocketServer } from '../socket/registerSocketHandlers.js';

type TestClient = Socket<ServerToClientEvents, ClientToServerEvents>;

function connectClient(url: string): Promise<TestClient> {
  return new Promise((resolve, reject) => {
    const client: TestClient = createClient(url, {
      transports: ['websocket'],
      forceNew: true,
    });
    client.on('connect', () => resolve(client));
    client.on('connect_error', reject);
  });
}

describe('Socket.IO Authoritative Game Server', () => {
  let httpServer: http.Server;
  let serverUrl: string;
  let cleanupServer: () => void;
  let roomManagerRef: RoomManager;
  const clients: TestClient[] = [];

  beforeEach(async () => {
    const app = createApp({ clientUrl: '*' });
    httpServer = http.createServer(app);
    const sock = createSocketServer(httpServer, {
      clientUrl: '*',
      turnTimeoutMs: 60_000,
      autoMoveDelayMs: 60,
    });
    cleanupServer = sock.cleanup;
    roomManagerRef = sock.roomManager;

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });

    const address = httpServer.address();
    if (!address || typeof address === 'string') {
      throw new Error('Unexpected address');
    }
    serverUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    for (const c of clients) {
      c.disconnect();
    }
    clients.length = 0;
    cleanupServer();
    await new Promise<void>((resolve, reject) => {
      httpServer.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('supports room create, join by code, ready, and host start', async () => {
    const host = await connectClient(serverUrl);
    const guest = await connectClient(serverUrl);
    clients.push(host, guest);

    const createRes = await new Promise<SocketAck<{ room: RoomInfo }>>((resolve) => {
      host.emit('room:create', { playerId: 'p-host', playerName: 'Alice', maxPlayers: 2 }, resolve);
    });
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;

    const code = createRes.data.room.code;
    expect(code).toHaveLength(6);

    const joinRes = await new Promise<SocketAck<{ room: RoomInfo; gameState: GameState | null }>>(
      (resolve) => {
        guest.emit('room:join', { code, playerId: 'p-guest', playerName: 'Bob' }, resolve);
      },
    );
    expect(joinRes.ok).toBe(true);
    if (!joinRes.ok) return;
    expect(joinRes.data.room.players).toHaveLength(2);
    expect(joinRes.data.room.players[1]?.color).toBe('yellow');

    // Host cannot start until guest is ready
    const prematureStart = await new Promise<SocketAck<{ room: RoomInfo; gameState: GameState }>>(
      (resolve) => {
        host.emit('game:start', { code, playerId: 'p-host' }, resolve);
      },
    );
    expect(prematureStart.ok).toBe(false);

    // Guest readies up
    await new Promise<SocketAck<{ room: RoomInfo }>>((resolve) => {
      guest.emit('room:ready', { code, playerId: 'p-guest', ready: true }, resolve);
    });

    // Host starts game
    const startRes = await new Promise<SocketAck<{ room: RoomInfo; gameState: GameState }>>(
      (resolve) => {
        host.emit('game:start', { code, playerId: 'p-host' }, resolve);
      },
    );
    expect(startRes.ok).toBe(true);
    if (!startRes.ok) return;
    expect(startRes.data.room.status).toBe('playing');
    expect(startRes.data.gameState.players[0]?.id).toBe('p-host');
  });

  it('enforces turn order and rejects illegal/out-of-turn actions', async () => {
    const host = await connectClient(serverUrl);
    const guest = await connectClient(serverUrl);
    clients.push(host, guest);

    const createRes = await new Promise<SocketAck<{ room: RoomInfo }>>((resolve) => {
      host.emit('room:create', { playerId: 'p1', playerName: 'Host', maxPlayers: 2 }, resolve);
    });
    if (!createRes.ok) throw new Error('Create failed');
    const code = createRes.data.room.code;

    await new Promise((resolve) => {
      guest.emit('room:join', { code, playerId: 'p2', playerName: 'Guest' }, resolve);
    });
    await new Promise((resolve) => {
      guest.emit('room:ready', { code, playerId: 'p2', ready: true }, resolve);
    });
    await new Promise((resolve) => {
      host.emit('game:start', { code, playerId: 'p1' }, resolve);
    });

    // Guest tries to roll out of turn -> rejected
    const outOfTurnRoll = await new Promise<SocketAck<unknown>>((resolve) => {
      guest.emit('game:roll', { code, playerId: 'p2' }, resolve);
    });
    expect(outOfTurnRoll.ok).toBe(false);

    // Host rolls
    const hostRoll = await new Promise<SocketAck<{ dice: number; autoPassed: boolean }>>(
      (resolve) => {
        host.emit('game:roll', { code, playerId: 'p1' }, resolve);
      },
    );
    expect(hostRoll.ok).toBe(true);
    if (!hostRoll.ok) return;
    expect(hostRoll.data.dice).toBeGreaterThanOrEqual(1);
    expect(hostRoll.data.dice).toBeLessThanOrEqual(6);

    // Attempting to move an invalid tokenId is rejected
    const illegalMove = await new Promise<SocketAck<unknown>>((resolve) => {
      host.emit('game:move', { code, playerId: 'p1', tokenId: 'invalid-token' }, resolve);
    });
    expect(illegalMove.ok).toBe(false);
  });

  it('detects disconnect and allows reconnecting to the same seat with active gameState', async () => {
    const host = await connectClient(serverUrl);
    const guest = await connectClient(serverUrl);
    clients.push(host, guest);

    const createRes = await new Promise<SocketAck<{ room: RoomInfo }>>((resolve) => {
      host.emit('room:create', { playerId: 'p1', playerName: 'Host', maxPlayers: 2 }, resolve);
    });
    if (!createRes.ok) throw new Error('Create failed');
    const code = createRes.data.room.code;

    await new Promise((resolve) => {
      guest.emit('room:join', { code, playerId: 'p2', playerName: 'Guest' }, resolve);
    });
    await new Promise((resolve) => {
      guest.emit('room:ready', { code, playerId: 'p2', ready: true }, resolve);
    });
    await new Promise((resolve) => {
      host.emit('game:start', { code, playerId: 'p1' }, resolve);
    });

    // Listen for room:updated when guest disconnects
    const disconnectNotice = new Promise<RoomInfo>((resolve) => {
      host.once('room:updated', resolve);
    });
    guest.disconnect();
    const updatedAfterDrop = await disconnectNotice;
    const droppedGuest = updatedAfterDrop.players.find((p) => p.id === 'p2');
    expect(droppedGuest?.connected).toBe(false);

    // Reconnect with a new socket using the same playerId
    const guestReconnected = await connectClient(serverUrl);
    clients.push(guestReconnected);

    const rejoinRes = await new Promise<SocketAck<{ room: RoomInfo; gameState: GameState | null }>>(
      (resolve) => {
        guestReconnected.emit('room:join', { code, playerId: 'p2', playerName: 'Guest' }, resolve);
      },
    );

    expect(rejoinRes.ok).toBe(true);
    if (!rejoinRes.ok) return;
    expect(rejoinRes.data.gameState).not.toBeNull();
    expect(rejoinRes.data.room.players.find((p) => p.id === 'p2')?.connected).toBe(true);
  });

  it('rejects identity spoofing (anti-cheat) and enforces rate limiting', async () => {
    const host = await connectClient(serverUrl);
    const guest = await connectClient(serverUrl);
    clients.push(host, guest);

    const createRes = await new Promise<SocketAck<{ room: RoomInfo }>>((resolve) => {
      host.emit('room:create', { playerId: 'p1', playerName: 'Host', maxPlayers: 2 }, resolve);
    });
    if (!createRes.ok) throw new Error('Create failed');
    const code = createRes.data.room.code;

    await new Promise((resolve) => {
      guest.emit('room:join', { code, playerId: 'p2', playerName: 'Guest' }, resolve);
    });
    await new Promise((resolve) => {
      guest.emit('room:ready', { code, playerId: 'p2', ready: true }, resolve);
    });
    await new Promise((resolve) => {
      host.emit('game:start', { code, playerId: 'p1' }, resolve);
    });

    // Guest tries to spoof Host's playerId -> rejected!
    const spoofedRoll = await new Promise<SocketAck<unknown>>((resolve) => {
      guest.emit('game:roll', { code, playerId: 'p1' }, resolve);
    });
    expect(spoofedRoll.ok).toBe(false);
    if (!spoofedRoll.ok) {
      expect(spoofedRoll.error).toContain('Unauthorized');
    }

    // Burst > 25 events from guest triggers rate limiting
    const results: Array<SocketAck<unknown>> = [];
    for (let i = 0; i < 28; i += 1) {
      const res = await new Promise<SocketAck<unknown>>((resolve) => {
        guest.emit('room:chat', { code, playerId: 'p2', text: `msg ${i}` }, resolve);
      });
      results.push(res);
    }
    expect(results.some((r) => !r.ok && r.error === 'Rate limit exceeded')).toBe(true);
  });

  it('pairs two players in random matchmaking queue and expires idle rooms', async () => {
    const p1 = await connectClient(serverUrl);
    const p2 = await connectClient(serverUrl);
    clients.push(p1, p2);

    const matchP1 = new Promise<MatchmakingMatchedPayload>((resolve) => {
      p1.once('matchmaking:matched', resolve);
    });
    const matchP2 = new Promise<MatchmakingMatchedPayload>((resolve) => {
      p2.once('matchmaking:matched', resolve);
    });

    const q1 = await new Promise<SocketAck<{ queued: boolean; position: number }>>((resolve) => {
      p1.emit('matchmaking:join', { playerId: 'm1', playerName: 'M1', maxPlayers: 2 }, resolve);
    });
    expect(q1.ok).toBe(true);
    if (q1.ok) {
      expect(q1.data.queued).toBe(true);
      expect(q1.data.position).toBe(1);
    }

    const q2 = await new Promise<SocketAck<{ queued: boolean; position: number }>>((resolve) => {
      p2.emit('matchmaking:join', { playerId: 'm2', playerName: 'M2', maxPlayers: 2 }, resolve);
    });
    expect(q2.ok).toBe(true);
    if (q2.ok) {
      expect(q2.data.queued).toBe(false);
    }

    const [res1, res2] = await Promise.all([matchP1, matchP2]);
    expect(res1.room.code).toBe(res2.room.code);
    expect(res1.room.status).toBe('playing');
    expect(res1.gameState.players).toHaveLength(2);

    // Room expiration check
    const mgr = new RoomManager();
    const created = mgr.createRoom(
      { playerId: 'exp1', playerName: 'Exp', maxPlayers: 2 },
      'sock-exp',
    );
    const internal = mgr.getRoom(created.code);
    if (internal) internal.updatedAt = Date.now() - 10_000;
    const removed = mgr.cleanupExpiredRooms(5_000);
    expect(removed).toEqual([created.code]);
    expect(mgr.getRoom(created.code)).toBeUndefined();
  });

  it('auto-moves on the server when autoMoveSingle is enabled and only one legal move exists', async () => {
    const host = await connectClient(serverUrl);
    const guest = await connectClient(serverUrl);
    clients.push(host, guest);

    const createRes = await new Promise<SocketAck<{ room: RoomInfo }>>((resolve) => {
      host.emit(
        'room:create',
        {
          playerId: 'am1',
          playerName: 'Host',
          maxPlayers: 2,
          rules: { autoMoveSingle: true },
        },
        resolve,
      );
    });
    if (!createRes.ok) throw new Error('Create failed');
    const code = createRes.data.room.code;

    await new Promise((resolve) => {
      guest.emit('room:join', { code, playerId: 'am2', playerName: 'Guest' }, resolve);
    });
    await new Promise((resolve) => {
      guest.emit('room:ready', { code, playerId: 'am2', ready: true }, resolve);
    });
    await new Promise((resolve) => {
      host.emit('game:start', { code, playerId: 'am1' }, resolve);
    });

    // Place exactly one token on the track so any roll 1..5 has 1 legal move
    const room = roomManagerRef.getRoom(code);
    if (!room?.gameState) throw new Error('Missing gameState');
    room.gameState.players[0]!.tokens[0]!.progress = 0;

    const movedPromise = new Promise<{ tokenId: string; toProgress: number }>((resolve) => {
      host.once('game:moved', resolve);
    });

    const rollRes = await new Promise<SocketAck<{ dice: number; legalMoves: unknown[] }>>(
      (resolve) => {
        host.emit('game:roll', { code, playerId: 'am1' }, resolve);
      },
    );
    expect(rollRes.ok).toBe(true);
    if (rollRes.ok && rollRes.data.legalMoves.length === 1) {
      const moved = await movedPromise;
      expect(moved.tokenId).toBe('red-0');
      expect(moved.toProgress).toBe(rollRes.data.dice);
    }
  });

  it('waits on a real choice and rejects illegal or duplicate moves', async () => {
    const host = await connectClient(serverUrl);
    const guest = await connectClient(serverUrl);
    clients.push(host, guest);

    const createRes = await new Promise<SocketAck<{ room: RoomInfo }>>((resolve) => {
      host.emit(
        'room:create',
        {
          playerId: 'ch1',
          playerName: 'Host',
          maxPlayers: 2,
          rules: { autoMoveSingle: true },
        },
        resolve,
      );
    });
    if (!createRes.ok) throw new Error('Create failed');
    const code = createRes.data.room.code;

    await new Promise((resolve) => {
      guest.emit('room:join', { code, playerId: 'ch2', playerName: 'Guest' }, resolve);
    });
    await new Promise((resolve) => {
      guest.emit('room:ready', { code, playerId: 'ch2', ready: true }, resolve);
    });
    await new Promise((resolve) => {
      host.emit('game:start', { code, playerId: 'ch1' }, resolve);
    });

    // Place two tokens at different track positions -> any roll gives a real choice
    const room = roomManagerRef.getRoom(code);
    if (!room?.gameState) throw new Error('Missing gameState');
    room.gameState.players[0]!.tokens[0]!.progress = 5;
    room.gameState.players[0]!.tokens[1]!.progress = 10;

    let autoMoved = false;
    host.on('game:moved', () => {
      autoMoved = true;
    });

    const rollRes = await new Promise<SocketAck<{ dice: number; legalMoves: unknown[] }>>(
      (resolve) => {
        host.emit('game:roll', { code, playerId: 'ch1' }, resolve);
      },
    );
    expect(rollRes.ok).toBe(true);
    if (!rollRes.ok) return;
    expect(rollRes.data.legalMoves.length).toBeGreaterThanOrEqual(2);

    // Wait longer than autoMoveDelayMs (60ms) -> server must NOT auto-move
    await new Promise((resolve) => setTimeout(resolve, 140));
    expect(autoMoved).toBe(false);

    // Illegal token move is rejected
    const badMove = await new Promise<SocketAck<unknown>>((resolve) => {
      host.emit('game:move', { code, playerId: 'ch1', tokenId: 'red-99' }, resolve);
    });
    expect(badMove.ok).toBe(false);

    // Valid client move succeeds
    const goodMove = await new Promise<SocketAck<{ tokenId: string }>>((resolve) => {
      host.emit('game:move', { code, playerId: 'ch1', tokenId: 'red-1' }, resolve);
    });
    expect(goodMove.ok).toBe(true);

    // Duplicate move in the same turn is rejected
    const dupMove = await new Promise<SocketAck<unknown>>((resolve) => {
      host.emit('game:move', { code, playerId: 'ch1', tokenId: 'red-1' }, resolve);
    });
    expect(dupMove.ok).toBe(false);
  });
});
