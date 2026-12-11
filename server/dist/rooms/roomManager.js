import { randomInt } from 'node:crypto';
import { DEFAULT_CLASSIC_RULES, PLAYER_COLORS, applyMove, createGame, getAutoMove, getLegalMoves, rollDice, } from '@ludo/shared';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function cryptoRng() {
    return randomInt(0, 1_000_000) / 1_000_000;
}
export class RoomError extends Error {
    constructor(message) {
        super(message);
        this.name = 'RoomError';
    }
}
function toRoomInfo(room) {
    return {
        code: room.code,
        hostId: room.hostId,
        maxPlayers: room.maxPlayers,
        rules: room.rules,
        status: room.status,
        players: room.players.map((p) => ({ ...p })),
        createdAt: room.createdAt,
    };
}
function availableColors(maxPlayers) {
    return maxPlayers === 2
        ? [PLAYER_COLORS[0], PLAYER_COLORS[2]]
        : PLAYER_COLORS.slice(0, maxPlayers);
}
export class RoomManager {
    rooms = new Map();
    generateCode() {
        for (let attempt = 0; attempt < 20; attempt += 1) {
            let code = '';
            for (let i = 0; i < 6; i += 1) {
                code += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)] ?? 'A';
            }
            if (!this.rooms.has(code)) {
                return code;
            }
        }
        throw new RoomError('Unable to allocate unique room code');
    }
    getRoom(code) {
        return this.rooms.get(code.trim().toUpperCase());
    }
    getRoomInfo(code) {
        const room = this.getRoom(code);
        return room ? toRoomInfo(room) : null;
    }
    createRoom(payload, socketId) {
        const code = this.generateCode();
        const now = Date.now();
        const rules = {
            ...DEFAULT_CLASSIC_RULES,
            ...payload.rules,
        };
        const host = {
            id: payload.playerId,
            name: payload.playerName.trim() || 'Host',
            avatar: payload.playerAvatar ?? '👑',
            color: 'red',
            connected: true,
            ready: true,
            isHost: true,
        };
        const room = {
            code,
            hostId: host.id,
            maxPlayers: payload.maxPlayers,
            rules,
            status: 'waiting',
            players: [host],
            gameState: null,
            turnDeadlineMs: null,
            rematchVotes: new Set(),
            createdAt: now,
            updatedAt: now,
            socketToPlayer: new Map([[socketId, host.id]]),
        };
        this.rooms.set(code, room);
        return toRoomInfo(room);
    }
    joinRoom(payload, socketId) {
        const room = this.getRoom(payload.code);
        if (!room) {
            throw new RoomError(`Room "${payload.code}" not found`);
        }
        const existing = room.players.find((p) => p.id === payload.playerId);
        if (existing) {
            existing.connected = true;
            if (payload.playerName.trim()) {
                existing.name = payload.playerName.trim();
            }
            room.socketToPlayer.set(socketId, existing.id);
            room.updatedAt = Date.now();
            return {
                room: toRoomInfo(room),
                gameState: room.gameState,
                reconnected: true,
            };
        }
        if (room.status !== 'waiting') {
            throw new RoomError('Game has already started');
        }
        if (room.players.length >= room.maxPlayers) {
            throw new RoomError('Room is full');
        }
        const palette = availableColors(room.maxPlayers);
        const taken = new Set(room.players.map((p) => p.color));
        const color = palette.find((c) => !taken.has(c));
        if (!color) {
            throw new RoomError('No seat colors remaining');
        }
        const player = {
            id: payload.playerId,
            name: payload.playerName.trim() || `Player ${room.players.length + 1}`,
            avatar: payload.playerAvatar ?? '🎲',
            color,
            connected: true,
            ready: false,
            isHost: false,
        };
        room.players.push(player);
        room.socketToPlayer.set(socketId, player.id);
        room.updatedAt = Date.now();
        return {
            room: toRoomInfo(room),
            gameState: null,
            reconnected: false,
        };
    }
    setReady(code, playerId, ready) {
        const room = this.getRoom(code);
        if (!room) {
            throw new RoomError('Room not found');
        }
        if (room.status !== 'waiting') {
            throw new RoomError('Cannot change ready state after game starts');
        }
        const player = room.players.find((p) => p.id === playerId);
        if (!player) {
            throw new RoomError('Player not in room');
        }
        player.ready = player.isHost ? true : ready;
        room.updatedAt = Date.now();
        return toRoomInfo(room);
    }
    leaveRoom(code, playerId) {
        const room = this.getRoom(code);
        if (!room) {
            return { room: null, deleted: false };
        }
        for (const [sid, pid] of room.socketToPlayer.entries()) {
            if (pid === playerId) {
                room.socketToPlayer.delete(sid);
            }
        }
        if (room.status === 'waiting') {
            room.players = room.players.filter((p) => p.id !== playerId);
            if (room.players.length === 0) {
                this.rooms.delete(room.code);
                return { room: null, deleted: true };
            }
            if (room.hostId === playerId) {
                const nextHost = room.players[0];
                nextHost.isHost = true;
                nextHost.ready = true;
                room.hostId = nextHost.id;
            }
            room.updatedAt = Date.now();
            return { room: toRoomInfo(room), deleted: false };
        }
        const activePlayer = room.players.find((p) => p.id === playerId);
        if (activePlayer) {
            activePlayer.connected = false;
        }
        room.updatedAt = Date.now();
        return { room: toRoomInfo(room), deleted: false };
    }
    markSocketDisconnected(socketId) {
        const updatedRooms = [];
        for (const room of this.rooms.values()) {
            const playerId = room.socketToPlayer.get(socketId);
            if (!playerId)
                continue;
            room.socketToPlayer.delete(socketId);
            // Only mark disconnected if no other socket is active for this playerId
            const stillHasSocket = Array.from(room.socketToPlayer.values()).includes(playerId);
            if (!stillHasSocket) {
                const player = room.players.find((p) => p.id === playerId);
                if (player) {
                    player.connected = false;
                    room.updatedAt = Date.now();
                    updatedRooms.push(toRoomInfo(room));
                }
            }
        }
        return updatedRooms;
    }
    startGame(code, requesterId) {
        const room = this.getRoom(code);
        if (!room) {
            throw new RoomError('Room not found');
        }
        if (room.hostId !== requesterId) {
            throw new RoomError('Only the host can start the game');
        }
        if (room.status !== 'waiting') {
            throw new RoomError('Game has already started');
        }
        if (room.players.length < 2) {
            throw new RoomError('At least 2 players are required to start');
        }
        const allReady = room.players.every((p) => p.isHost || p.ready);
        if (!allReady) {
            throw new RoomError('All players must be ready before starting');
        }
        const gameState = createGame({
            id: room.code,
            players: room.players.map((p) => ({
                id: p.id,
                name: p.name,
                color: p.color,
                isAI: false,
            })),
            rules: room.rules,
        });
        room.gameState = gameState;
        room.status = 'playing';
        room.updatedAt = Date.now();
        return { room: toRoomInfo(room), gameState };
    }
    rollDiceForPlayer(code, playerId) {
        const room = this.getRoom(code);
        if (!room || !room.gameState || room.status !== 'playing') {
            throw new RoomError('No active game in this room');
        }
        const currentPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
        if (!currentPlayer || currentPlayer.id !== playerId) {
            throw new RoomError('Not your turn to roll');
        }
        const result = rollDice(room.gameState, cryptoRng);
        room.gameState = result.state;
        room.updatedAt = Date.now();
        return {
            dice: result.dice,
            rollerColor: currentPlayer.color,
            legalMoves: result.legalMoves,
            forfeitedOnThreeSixes: result.forfeitedOnThreeSixes,
            autoPassed: result.autoPassed,
            state: result.state,
        };
    }
    moveTokenForPlayer(code, playerId, tokenId) {
        const room = this.getRoom(code);
        if (!room || !room.gameState || room.status !== 'playing') {
            throw new RoomError('No active game in this room');
        }
        const currentPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
        if (!currentPlayer || currentPlayer.id !== playerId) {
            throw new RoomError('Not your turn to move');
        }
        const result = applyMove(room.gameState, tokenId);
        room.gameState = result.state;
        if (result.gameFinished) {
            room.status = 'finished';
        }
        room.updatedAt = Date.now();
        return {
            broadcast: {
                tokenId: result.move.tokenId,
                moverColor: result.move.color,
                fromProgress: result.move.fromProgress,
                toProgress: result.move.toProgress,
                capturedTokenIds: result.capturedTokens.map((t) => t.id),
                extraTurn: result.extraTurn,
                playerFinished: result.playerFinished,
                gameFinished: result.gameFinished,
                state: result.state,
            },
            room: toRoomInfo(room),
        };
    }
    /**
     * Executes a fallback action when a player's turn timer expires.
     */
    handleTurnTimeout(code) {
        const room = this.getRoom(code);
        if (!room || !room.gameState || room.status !== 'playing') {
            return null;
        }
        const current = room.gameState.players[room.gameState.currentPlayerIndex];
        if (!current)
            return null;
        let rolled;
        if (room.gameState.turnPhase === 'awaiting_roll') {
            rolled = this.rollDiceForPlayer(code, current.id);
        }
        let moved;
        if (room.gameState.turnPhase === 'awaiting_move') {
            const auto = getAutoMove(room.gameState);
            const moves = getLegalMoves(room.gameState);
            const chosen = auto ?? moves[0];
            if (chosen) {
                const res = this.moveTokenForPlayer(code, current.id, chosen.tokenId);
                moved = res.broadcast;
            }
        }
        return {
            rolled,
            moved,
            room: toRoomInfo(room),
        };
    }
    cleanupExpiredRooms(maxIdleMs) {
        const cutoff = Date.now() - maxIdleMs;
        const removed = [];
        for (const [code, room] of this.rooms.entries()) {
            if (room.updatedAt < cutoff) {
                this.rooms.delete(code);
                removed.push(code);
            }
        }
        return removed;
    }
    /**
     * Anti-cheat check: ensures the socket is bound to the claimed playerId in this room.
     */
    verifySocketPlayer(code, socketId, claimedPlayerId) {
        const room = this.getRoom(code);
        if (!room)
            return false;
        return room.socketToPlayer.get(socketId) === claimedPlayerId;
    }
    /**
     * Creates and immediately starts a room from matched queue entries.
     */
    createMatchedRoom(entries, maxPlayers) {
        const code = this.generateCode();
        const now = Date.now();
        const palette = availableColors(maxPlayers);
        const players = entries.map((entry, idx) => ({
            id: entry.playerId,
            name: entry.playerName,
            avatar: entry.playerAvatar,
            color: palette[idx] ?? 'red',
            connected: true,
            ready: true,
            isHost: idx === 0,
        }));
        const socketToPlayer = new Map();
        for (const entry of entries) {
            socketToPlayer.set(entry.socketId, entry.playerId);
        }
        const gameState = createGame({
            id: code,
            players: players.map((p) => ({
                id: p.id,
                name: p.name,
                color: p.color,
                isAI: false,
            })),
            rules: DEFAULT_CLASSIC_RULES,
        });
        const room = {
            code,
            hostId: players[0].id,
            maxPlayers,
            rules: { ...DEFAULT_CLASSIC_RULES },
            status: 'playing',
            players,
            gameState,
            turnDeadlineMs: null,
            rematchVotes: new Set(),
            createdAt: now,
            updatedAt: now,
            socketToPlayer,
        };
        this.rooms.set(code, room);
        return { room: toRoomInfo(room), gameState };
    }
    voteRematch(code, playerId) {
        const room = this.getRoom(code);
        if (!room) {
            throw new RoomError('Room not found');
        }
        if (room.status !== 'finished') {
            throw new RoomError('Rematch is only available after the match finishes');
        }
        const isMember = room.players.some((p) => p.id === playerId);
        if (!isMember) {
            throw new RoomError('Player not in room');
        }
        room.rematchVotes.add(playerId);
        const connectedPlayers = room.players.filter((p) => p.connected);
        const required = Math.max(2, connectedPlayers.length);
        const votes = room.rematchVotes.size;
        if (votes >= required) {
            const gameState = createGame({
                id: room.code,
                players: room.players.map((p) => ({
                    id: p.id,
                    name: p.name,
                    color: p.color,
                    isAI: false,
                })),
                rules: room.rules,
            });
            room.gameState = gameState;
            room.status = 'playing';
            room.rematchVotes.clear();
            room.updatedAt = Date.now();
            return { votes: 0, required, started: true, room: toRoomInfo(room), gameState };
        }
        room.updatedAt = Date.now();
        return { votes, required, started: false, room: toRoomInfo(room) };
    }
}
