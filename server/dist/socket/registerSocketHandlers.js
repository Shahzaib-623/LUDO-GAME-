import { randomUUID } from 'node:crypto';
import { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';
import { EngineError, getAutoMove, } from '@ludo/shared';
import { dataStore } from '../db/dataStore.js';
import { MatchmakingQueue } from '../rooms/matchmaking.js';
import { RoomError, RoomManager } from '../rooms/roomManager.js';
const RulesPatchSchema = z
    .object({
    tokensPerPlayer: z.number().int().min(1).max(4).optional(),
    rollToLeaveHome: z.number().int().min(1).max(6).optional(),
    extraTurnOnSix: z.boolean().optional(),
    extraTurnOnCapture: z.boolean().optional(),
    extraTurnOnFinish: z.boolean().optional(),
    forfeitOnThreeSixes: z.boolean().optional(),
    exactFinishRequired: z.boolean().optional(),
    allowBlocks: z.boolean().optional(),
    autoMoveSingle: z.boolean().optional(),
})
    .optional();
const CreateRoomSchema = z.object({
    playerId: z.string().min(1).max(64),
    playerName: z.string().min(1).max(24),
    playerAvatar: z.string().max(8).optional(),
    maxPlayers: z.union([z.literal(2), z.literal(3), z.literal(4)]),
    rules: RulesPatchSchema,
});
const JoinRoomSchema = z.object({
    code: z.string().min(4).max(10),
    playerId: z.string().min(1).max(64),
    playerName: z.string().min(1).max(24),
    playerAvatar: z.string().max(8).optional(),
});
const ReadySchema = z.object({
    code: z.string().min(4).max(10),
    playerId: z.string().min(1).max(64),
    ready: z.boolean(),
});
const RoomActionSchema = z.object({
    code: z.string().min(4).max(10),
    playerId: z.string().min(1).max(64),
});
const MoveTokenSchema = z.object({
    code: z.string().min(4).max(10),
    playerId: z.string().min(1).max(64),
    tokenId: z.string().min(1).max(32),
});
const ChatSchema = z.object({
    code: z.string().min(4).max(10),
    playerId: z.string().min(1).max(64),
    text: z.string().trim().min(1).max(240),
});
const EmojiSchema = z.object({
    code: z.string().min(4).max(10),
    playerId: z.string().min(1).max(64),
    emoji: z.string().min(1).max(8),
});
const MatchmakingJoinSchema = z.object({
    playerId: z.string().min(1).max(64),
    playerName: z.string().min(1).max(24),
    playerAvatar: z.string().max(8).optional(),
    maxPlayers: z.union([z.literal(2), z.literal(4)]),
});
const MatchmakingLeaveSchema = z.object({
    playerId: z.string().min(1).max(64),
});
export function createSocketServer(httpServer, options) {
    const io = new SocketIOServer(httpServer, {
        cors: {
            origin: options.clientUrl,
            credentials: true,
        },
    });
    const roomManager = new RoomManager();
    const matchmaking = new MatchmakingQueue();
    const turnTimeoutMs = options.turnTimeoutMs ?? 30_000;
    const roomExpirationMs = options.roomExpirationMs ?? 60 * 60 * 1000;
    const reconnectGraceMs = options.reconnectGraceMs ?? 20_000;
    const autoMoveDelayMs = options.autoMoveDelayMs ?? 400;
    const turnTimers = new Map();
    const autoMoveTimers = new Map();
    const graceTimers = new Map();
    const rateWindows = new Map();
    function isRateLimited(socketId) {
        const now = Date.now();
        const list = (rateWindows.get(socketId) ?? []).filter((ts) => now - ts < 5000);
        if (list.length >= 25) {
            rateWindows.set(socketId, list);
            return true;
        }
        list.push(now);
        rateWindows.set(socketId, list);
        return false;
    }
    function clearTurnTimer(code) {
        const existing = turnTimers.get(code);
        if (existing) {
            clearTimeout(existing);
            turnTimers.delete(code);
        }
    }
    function clearAutoMoveTimer(code) {
        const existing = autoMoveTimers.get(code);
        if (existing) {
            clearTimeout(existing);
            autoMoveTimers.delete(code);
        }
    }
    function scheduleTurnTimer(code) {
        clearTurnTimer(code);
        const room = roomManager.getRoom(code);
        if (!room || room.status !== 'playing' || !room.gameState)
            return null;
        const deadlineMs = Date.now() + turnTimeoutMs;
        room.turnDeadlineMs = deadlineMs;
        const timer = setTimeout(() => {
            const outcome = roomManager.handleTurnTimeout(code);
            if (!outcome)
                return;
            const nextDeadline = outcome.room.status === 'playing' ? scheduleTurnTimer(code) : null;
            if (outcome.rolled) {
                io.to(code).emit('game:rolled', { ...outcome.rolled, turnDeadlineMs: nextDeadline });
            }
            if (outcome.moved) {
                io.to(code).emit('game:moved', { ...outcome.moved, turnDeadlineMs: nextDeadline });
            }
            if (outcome.room.status !== 'playing') {
                clearTurnTimer(code);
                io.to(code).emit('room:updated', outcome.room);
            }
        }, turnTimeoutMs);
        turnTimers.set(code, timer);
        return deadlineMs;
    }
    const cleanupInterval = setInterval(() => {
        const removedCodes = roomManager.cleanupExpiredRooms(roomExpirationMs);
        for (const code of removedCodes) {
            clearTurnTimer(code);
        }
    }, 60 * 1000);
    cleanupInterval.unref();
    function formatError(err) {
        if (err instanceof RoomError || err instanceof EngineError || err instanceof Error) {
            return err.message;
        }
        return 'Unexpected server error';
    }
    function safeAck(ack, res) {
        if (typeof ack === 'function') {
            ack(res);
        }
    }
    io.on('connection', (socket) => {
        socket.on('room:create', (rawPayload, ack) => {
            if (isRateLimited(socket.id)) {
                safeAck(ack, { ok: false, error: 'Rate limit exceeded' });
                return;
            }
            const parsed = CreateRoomSchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid room creation payload' });
                return;
            }
            try {
                const room = roomManager.createRoom(parsed.data, socket.id);
                void socket.join(room.code);
                safeAck(ack, { ok: true, data: { room } });
            }
            catch (err) {
                safeAck(ack, { ok: false, error: formatError(err) });
            }
        });
        socket.on('room:join', (rawPayload, ack) => {
            if (isRateLimited(socket.id)) {
                safeAck(ack, { ok: false, error: 'Rate limit exceeded' });
                return;
            }
            const parsed = JoinRoomSchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid join payload' });
                return;
            }
            try {
                const result = roomManager.joinRoom(parsed.data, socket.id);
                const graceKey = `${result.room.code}:${parsed.data.playerId}`;
                const existingGrace = graceTimers.get(graceKey);
                if (existingGrace) {
                    clearTimeout(existingGrace);
                    graceTimers.delete(graceKey);
                }
                void socket.join(result.room.code);
                io.to(result.room.code).emit('room:updated', result.room);
                safeAck(ack, {
                    ok: true,
                    data: { room: result.room, gameState: result.gameState },
                });
            }
            catch (err) {
                safeAck(ack, { ok: false, error: formatError(err) });
            }
        });
        socket.on('room:ready', (rawPayload, ack) => {
            if (isRateLimited(socket.id)) {
                safeAck(ack, { ok: false, error: 'Rate limit exceeded' });
                return;
            }
            const parsed = ReadySchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid ready payload' });
                return;
            }
            if (!roomManager.verifySocketPlayer(parsed.data.code, socket.id, parsed.data.playerId)) {
                safeAck(ack, { ok: false, error: 'Unauthorized player identity' });
                return;
            }
            try {
                const room = roomManager.setReady(parsed.data.code, parsed.data.playerId, parsed.data.ready);
                io.to(room.code).emit('room:updated', room);
                safeAck(ack, { ok: true, data: { room } });
            }
            catch (err) {
                safeAck(ack, { ok: false, error: formatError(err) });
            }
        });
        socket.on('room:leave', (rawPayload, ack) => {
            const parsed = RoomActionSchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid leave payload' });
                return;
            }
            const code = parsed.data.code.trim().toUpperCase();
            void socket.leave(code);
            const result = roomManager.leaveRoom(code, parsed.data.playerId);
            if (result.deleted) {
                clearTurnTimer(code);
            }
            else if (result.room) {
                io.to(result.room.code).emit('room:updated', result.room);
            }
            safeAck(ack, { ok: true, data: { left: true } });
        });
        socket.on('game:start', (rawPayload, ack) => {
            if (isRateLimited(socket.id)) {
                safeAck(ack, { ok: false, error: 'Rate limit exceeded' });
                return;
            }
            const parsed = RoomActionSchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid start payload' });
                return;
            }
            if (!roomManager.verifySocketPlayer(parsed.data.code, socket.id, parsed.data.playerId)) {
                safeAck(ack, { ok: false, error: 'Unauthorized player identity' });
                return;
            }
            try {
                const started = roomManager.startGame(parsed.data.code, parsed.data.playerId);
                const turnDeadlineMs = scheduleTurnTimer(started.room.code);
                io.to(started.room.code).emit('game:started', { ...started, turnDeadlineMs });
                safeAck(ack, { ok: true, data: started });
            }
            catch (err) {
                safeAck(ack, { ok: false, error: formatError(err) });
            }
        });
        socket.on('game:roll', (rawPayload, ack) => {
            if (isRateLimited(socket.id)) {
                safeAck(ack, { ok: false, error: 'Rate limit exceeded' });
                return;
            }
            const parsed = RoomActionSchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid roll payload' });
                return;
            }
            if (!roomManager.verifySocketPlayer(parsed.data.code, socket.id, parsed.data.playerId)) {
                safeAck(ack, { ok: false, error: 'Unauthorized player identity' });
                return;
            }
            try {
                const broadcast = roomManager.rollDiceForPlayer(parsed.data.code, parsed.data.playerId);
                const code = parsed.data.code.trim().toUpperCase();
                const turnDeadlineMs = scheduleTurnTimer(code);
                const fullBroadcast = { ...broadcast, turnDeadlineMs };
                io.to(code).emit('game:rolled', fullBroadcast);
                safeAck(ack, { ok: true, data: fullBroadcast });
                const room = roomManager.getRoom(code);
                const currentPlayer = room?.gameState?.players[room.gameState.currentPlayerIndex];
                const autoMove = room?.gameState ? getAutoMove(room.gameState) : null;
                if (room && autoMove && currentPlayer && !currentPlayer.isAI) {
                    clearAutoMoveTimer(code);
                    const timer = setTimeout(() => {
                        autoMoveTimers.delete(code);
                        try {
                            const { broadcast: moveBroadcast, room: updatedRoom } = roomManager.moveTokenForPlayer(code, parsed.data.playerId, autoMove.tokenId);
                            const nextDeadline = moveBroadcast.gameFinished ? null : scheduleTurnTimer(code);
                            io.to(code).emit('game:moved', { ...moveBroadcast, turnDeadlineMs: nextDeadline });
                            if (moveBroadcast.gameFinished) {
                                clearTurnTimer(code);
                                io.to(code).emit('room:updated', updatedRoom);
                                const finalState = moveBroadcast.state;
                                const winnerColor = finalState.rankings[0] ?? 'red';
                                const winner = finalState.players.find((p) => p.color === winnerColor);
                                void dataStore.recordFinishedMatch({
                                    roomCode: updatedRoom.code,
                                    mode: 'online',
                                    players: finalState.players.map((p) => ({
                                        playerId: p.id,
                                        name: p.name,
                                        color: p.color,
                                        rank: p.finishedRank ?? finalState.players.length,
                                        captures: 0,
                                        isAI: p.isAI,
                                    })),
                                    winnerName: winner?.name ?? winnerColor,
                                    winnerColor,
                                    totalTurns: finalState.turnNumber,
                                    durationSeconds: Math.max(1, Math.round((Date.now() - room.createdAt) / 1000)),
                                });
                            }
                        }
                        catch {
                            // Player may have already moved manually or turn ended
                        }
                    }, autoMoveDelayMs);
                    autoMoveTimers.set(code, timer);
                }
            }
            catch (err) {
                safeAck(ack, { ok: false, error: formatError(err) });
            }
        });
        socket.on('game:move', (rawPayload, ack) => {
            if (isRateLimited(socket.id)) {
                safeAck(ack, { ok: false, error: 'Rate limit exceeded' });
                return;
            }
            const parsed = MoveTokenSchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid move payload' });
                return;
            }
            if (!roomManager.verifySocketPlayer(parsed.data.code, socket.id, parsed.data.playerId)) {
                safeAck(ack, { ok: false, error: 'Unauthorized player identity' });
                return;
            }
            try {
                clearAutoMoveTimer(parsed.data.code.trim().toUpperCase());
                const { broadcast, room } = roomManager.moveTokenForPlayer(parsed.data.code, parsed.data.playerId, parsed.data.tokenId);
                const turnDeadlineMs = broadcast.gameFinished ? null : scheduleTurnTimer(room.code);
                const fullBroadcast = { ...broadcast, turnDeadlineMs };
                io.to(room.code).emit('game:moved', fullBroadcast);
                if (broadcast.gameFinished) {
                    clearTurnTimer(room.code);
                    io.to(room.code).emit('room:updated', room);
                    const finalState = broadcast.state;
                    const winnerColor = finalState.rankings[0] ?? 'red';
                    const winner = finalState.players.find((p) => p.color === winnerColor);
                    void dataStore.recordFinishedMatch({
                        roomCode: room.code,
                        mode: 'online',
                        players: finalState.players.map((p) => ({
                            playerId: p.id,
                            name: p.name,
                            color: p.color,
                            rank: p.finishedRank ?? finalState.players.length,
                            captures: 0,
                            isAI: p.isAI,
                        })),
                        winnerName: winner?.name ?? winnerColor,
                        winnerColor,
                        totalTurns: finalState.turnNumber,
                        durationSeconds: Math.max(1, Math.round((Date.now() - room.createdAt) / 1000)),
                    });
                }
                safeAck(ack, { ok: true, data: fullBroadcast });
            }
            catch (err) {
                safeAck(ack, { ok: false, error: formatError(err) });
            }
        });
        socket.on('game:rematch', (rawPayload, ack) => {
            if (isRateLimited(socket.id)) {
                safeAck(ack, { ok: false, error: 'Rate limit exceeded' });
                return;
            }
            const parsed = RoomActionSchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid rematch payload' });
                return;
            }
            if (!roomManager.verifySocketPlayer(parsed.data.code, socket.id, parsed.data.playerId)) {
                safeAck(ack, { ok: false, error: 'Unauthorized player identity' });
                return;
            }
            try {
                const res = roomManager.voteRematch(parsed.data.code, parsed.data.playerId);
                if (res.started && res.gameState) {
                    const turnDeadlineMs = scheduleTurnTimer(res.room.code);
                    io.to(res.room.code).emit('game:started', {
                        room: res.room,
                        gameState: res.gameState,
                        turnDeadlineMs,
                    });
                }
                else {
                    io.to(res.room.code).emit('rematch:updated', {
                        votes: res.votes,
                        required: res.required,
                    });
                }
                safeAck(ack, {
                    ok: true,
                    data: { votes: res.votes, required: res.required, started: res.started },
                });
            }
            catch (err) {
                safeAck(ack, { ok: false, error: formatError(err) });
            }
        });
        socket.on('matchmaking:join', (rawPayload, ack) => {
            if (isRateLimited(socket.id)) {
                safeAck(ack, { ok: false, error: 'Rate limit exceeded' });
                return;
            }
            const parsed = MatchmakingJoinSchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid matchmaking payload' });
                return;
            }
            const { matched, position } = matchmaking.enqueue({
                playerId: parsed.data.playerId,
                playerName: parsed.data.playerName.trim() || 'Player',
                playerAvatar: parsed.data.playerAvatar ?? '🎲',
                socketId: socket.id,
                maxPlayers: parsed.data.maxPlayers,
                joinedAt: Date.now(),
            });
            if (matched) {
                const created = roomManager.createMatchedRoom(matched, parsed.data.maxPlayers);
                const turnDeadlineMs = scheduleTurnTimer(created.room.code);
                for (const entry of matched) {
                    const targetSocket = io.sockets.sockets.get(entry.socketId);
                    if (targetSocket) {
                        void targetSocket.join(created.room.code);
                    }
                }
                io.to(created.room.code).emit('matchmaking:matched', {
                    room: created.room,
                    gameState: created.gameState,
                    turnDeadlineMs,
                });
            }
            safeAck(ack, { ok: true, data: { queued: !matched, position } });
        });
        socket.on('matchmaking:leave', (rawPayload, ack) => {
            const parsed = MatchmakingLeaveSchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid matchmaking leave payload' });
                return;
            }
            const left = matchmaking.removeByPlayerId(parsed.data.playerId);
            safeAck(ack, { ok: true, data: { left } });
        });
        socket.on('room:chat', (rawPayload, ack) => {
            if (isRateLimited(socket.id)) {
                safeAck(ack, { ok: false, error: 'Rate limit exceeded' });
                return;
            }
            const parsed = ChatSchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid chat message' });
                return;
            }
            if (!roomManager.verifySocketPlayer(parsed.data.code, socket.id, parsed.data.playerId)) {
                safeAck(ack, { ok: false, error: 'Unauthorized player identity' });
                return;
            }
            const room = roomManager.getRoom(parsed.data.code);
            const sender = room?.players.find((p) => p.id === parsed.data.playerId);
            if (!room || !sender) {
                safeAck(ack, { ok: false, error: 'Not in room' });
                return;
            }
            io.to(room.code).emit('room:chat', {
                id: randomUUID(),
                senderId: sender.id,
                senderName: sender.name,
                text: parsed.data.text,
                timestamp: Date.now(),
            });
            safeAck(ack, { ok: true, data: { sent: true } });
        });
        socket.on('room:emoji', (rawPayload, ack) => {
            if (isRateLimited(socket.id)) {
                safeAck(ack, { ok: false, error: 'Rate limit exceeded' });
                return;
            }
            const parsed = EmojiSchema.safeParse(rawPayload);
            if (!parsed.success) {
                safeAck(ack, { ok: false, error: 'Invalid emoji payload' });
                return;
            }
            if (!roomManager.verifySocketPlayer(parsed.data.code, socket.id, parsed.data.playerId)) {
                safeAck(ack, { ok: false, error: 'Unauthorized player identity' });
                return;
            }
            const room = roomManager.getRoom(parsed.data.code);
            const sender = room?.players.find((p) => p.id === parsed.data.playerId);
            if (!room || !sender) {
                safeAck(ack, { ok: false, error: 'Not in room' });
                return;
            }
            io.to(room.code).emit('room:emoji', {
                id: randomUUID(),
                senderId: sender.id,
                senderName: sender.name,
                emoji: parsed.data.emoji,
                timestamp: Date.now(),
            });
            safeAck(ack, { ok: true, data: { sent: true } });
        });
        socket.on('disconnect', () => {
            rateWindows.delete(socket.id);
            matchmaking.removeBySocketId(socket.id);
            const affected = roomManager.markSocketDisconnected(socket.id);
            for (const room of affected) {
                io.to(room.code).emit('room:updated', room);
                if (room.status === 'playing') {
                    const dropped = room.players.filter((p) => !p.connected);
                    for (const p of dropped) {
                        const graceKey = `${room.code}:${p.id}`;
                        if (graceTimers.has(graceKey))
                            continue;
                        const gt = setTimeout(() => {
                            graceTimers.delete(graceKey);
                            const liveRoom = roomManager.getRoom(room.code);
                            if (!liveRoom || liveRoom.status !== 'playing' || !liveRoom.gameState)
                                return;
                            const current = liveRoom.gameState.players[liveRoom.gameState.currentPlayerIndex];
                            if (current && current.id === p.id) {
                                const outcome = roomManager.handleTurnTimeout(room.code);
                                if (outcome?.rolled)
                                    io.to(room.code).emit('game:rolled', outcome.rolled);
                                if (outcome?.moved)
                                    io.to(room.code).emit('game:moved', outcome.moved);
                            }
                        }, reconnectGraceMs);
                        graceTimers.set(graceKey, gt);
                    }
                }
            }
        });
    });
    const cleanup = () => {
        clearInterval(cleanupInterval);
        for (const timer of turnTimers.values())
            clearTimeout(timer);
        for (const timer of autoMoveTimers.values())
            clearTimeout(timer);
        for (const timer of graceTimers.values())
            clearTimeout(timer);
        turnTimers.clear();
        autoMoveTimers.clear();
        graceTimers.clear();
    };
    return { io, roomManager, cleanup };
}
