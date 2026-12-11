import { BASE_PROGRESS, FINISH_PROGRESS, HOME_COLUMN_START, isSafeGlobalCell, toGlobalTrackIndex, } from './board.js';
import { DEFAULT_CLASSIC_RULES, EngineError, } from './types.js';
function cloneGameState(state) {
    return {
        ...state,
        rules: { ...state.rules },
        players: state.players.map((p) => ({
            ...p,
            tokens: p.tokens.map((t) => ({ ...t })),
        })),
        rankings: [...state.rankings],
        lastEvent: state.lastEvent ? { ...state.lastEvent } : null,
    };
}
function findNextActivePlayerIndex(players, currentIndex) {
    const count = players.length;
    for (let offset = 1; offset <= count; offset += 1) {
        const idx = (currentIndex + offset) % count;
        const candidate = players[idx];
        if (candidate && candidate.finishedRank === null) {
            return idx;
        }
    }
    return currentIndex;
}
function getCurrentPlayer(state) {
    const player = state.players[state.currentPlayerIndex];
    if (!player) {
        throw new EngineError('INVALID_CONFIG', 'Current player index is out of bounds');
    }
    return player;
}
/**
 * Creates a new serializable Ludo GameState from player and rule configuration.
 */
export function createGame(options) {
    if (options.players.length < 2 || options.players.length > 4) {
        throw new EngineError('INVALID_CONFIG', 'Ludo requires between 2 and 4 players');
    }
    const rules = {
        ...DEFAULT_CLASSIC_RULES,
        ...options.rules,
    };
    if (rules.tokensPerPlayer < 1 || rules.tokensPerPlayer > 4) {
        throw new EngineError('INVALID_CONFIG', 'tokensPerPlayer must be between 1 and 4');
    }
    if (rules.rollToLeaveHome < 1 || rules.rollToLeaveHome > 6) {
        throw new EngineError('INVALID_CONFIG', 'rollToLeaveHome must be between 1 and 6');
    }
    const seenColors = new Set();
    const seenIds = new Set();
    const players = options.players.map((cfg) => {
        if (seenColors.has(cfg.color)) {
            throw new EngineError('INVALID_CONFIG', `Duplicate player color: ${cfg.color}`);
        }
        if (seenIds.has(cfg.id)) {
            throw new EngineError('INVALID_CONFIG', `Duplicate player id: ${cfg.id}`);
        }
        seenColors.add(cfg.color);
        seenIds.add(cfg.id);
        const tokens = Array.from({ length: rules.tokensPerPlayer }, (_, index) => ({
            id: `${cfg.color}-${index}`,
            color: cfg.color,
            index,
            progress: BASE_PROGRESS,
        }));
        return {
            id: cfg.id,
            name: cfg.name,
            color: cfg.color,
            isAI: cfg.isAI ?? false,
            aiDifficulty: cfg.aiDifficulty ?? 'medium',
            tokens,
            finishedRank: null,
        };
    });
    return {
        id: options.id ?? `game-${Date.now()}`,
        rules,
        status: 'playing',
        turnPhase: 'awaiting_roll',
        players,
        currentPlayerIndex: 0,
        currentDice: null,
        consecutiveSixes: 0,
        rankings: [],
        turnNumber: 1,
        lastEvent: null,
    };
}
/**
 * Computes all legal moves for the current player given `state.currentDice`.
 * Returns an empty array if the game is not in `awaiting_move` phase.
 */
export function getLegalMoves(state) {
    if (state.status !== 'playing' ||
        state.turnPhase !== 'awaiting_move' ||
        state.currentDice === null) {
        return [];
    }
    const dice = state.currentDice;
    const currentPlayer = getCurrentPlayer(state);
    const legalMoves = [];
    for (const token of currentPlayer.tokens) {
        if (token.progress >= FINISH_PROGRESS) {
            continue;
        }
        let toProgress;
        let willLeaveBase = false;
        if (token.progress === BASE_PROGRESS) {
            if (dice !== state.rules.rollToLeaveHome) {
                continue;
            }
            toProgress = 0;
            willLeaveBase = true;
        }
        else {
            const rawTarget = token.progress + dice;
            if (rawTarget > FINISH_PROGRESS) {
                if (state.rules.exactFinishRequired) {
                    continue;
                }
                toProgress = FINISH_PROGRESS;
            }
            else {
                toProgress = rawTarget;
            }
        }
        const willCaptureIds = [];
        if (toProgress >= 0 && toProgress < HOME_COLUMN_START) {
            const targetGlobal = toGlobalTrackIndex(currentPlayer.color, toProgress);
            if (targetGlobal !== null && !isSafeGlobalCell(targetGlobal)) {
                const opponentsAtTarget = [];
                for (const otherPlayer of state.players) {
                    if (otherPlayer.color === currentPlayer.color) {
                        continue;
                    }
                    for (const oppToken of otherPlayer.tokens) {
                        if (oppToken.progress < 0 || oppToken.progress >= HOME_COLUMN_START) {
                            continue;
                        }
                        if (toGlobalTrackIndex(oppToken.color, oppToken.progress) === targetGlobal) {
                            opponentsAtTarget.push(oppToken);
                        }
                    }
                }
                if (state.rules.allowBlocks && opponentsAtTarget.length >= 2) {
                    const countByColor = new Map();
                    let isBlocked = false;
                    for (const opp of opponentsAtTarget) {
                        const count = (countByColor.get(opp.color) ?? 0) + 1;
                        countByColor.set(opp.color, count);
                        if (count >= 2) {
                            isBlocked = true;
                            break;
                        }
                    }
                    if (isBlocked) {
                        continue;
                    }
                }
                for (const opp of opponentsAtTarget) {
                    willCaptureIds.push(opp.id);
                }
            }
        }
        legalMoves.push({
            tokenId: token.id,
            color: currentPlayer.color,
            fromProgress: token.progress,
            toProgress,
            willLeaveBase,
            willFinish: toProgress === FINISH_PROGRESS,
            willCaptureIds,
        });
    }
    return legalMoves;
}
/**
 * Rolls a die (1..6) using the provided RNG (defaults to Math.random).
 * Handles three-consecutive-sixes forfeiture and auto-pass when no legal moves exist.
 */
export function rollDice(state, rng = Math.random) {
    if (state.status !== 'playing') {
        throw new EngineError('GAME_FINISHED', 'Cannot roll dice after the game has finished');
    }
    if (state.turnPhase !== 'awaiting_roll') {
        throw new EngineError('INVALID_PHASE', `Cannot roll dice during phase "${state.turnPhase}"`);
    }
    const raw = rng();
    if (!Number.isFinite(raw) || raw < 0 || raw >= 1) {
        throw new EngineError('INVALID_DICE', 'RNG must return a number in [0, 1)');
    }
    const dice = Math.floor(raw * 6) + 1;
    const nextState = cloneGameState(state);
    const currentPlayer = getCurrentPlayer(nextState);
    const nextSixes = dice === 6 ? nextState.consecutiveSixes + 1 : 0;
    if (nextState.rules.forfeitOnThreeSixes && nextSixes >= 3) {
        nextState.consecutiveSixes = 0;
        nextState.currentDice = null;
        nextState.turnPhase = 'awaiting_roll';
        nextState.currentPlayerIndex = findNextActivePlayerIndex(nextState.players, nextState.currentPlayerIndex);
        nextState.turnNumber += 1;
        nextState.lastEvent = {
            type: 'three_sixes_forfeit',
            playerColor: currentPlayer.color,
            dice,
        };
        return {
            state: nextState,
            dice,
            legalMoves: [],
            forfeitedOnThreeSixes: true,
            autoPassed: true,
        };
    }
    nextState.currentDice = dice;
    nextState.consecutiveSixes = nextSixes;
    nextState.turnPhase = 'awaiting_move';
    nextState.lastEvent = {
        type: 'rolled',
        playerColor: currentPlayer.color,
        dice,
    };
    const legalMoves = getLegalMoves(nextState);
    if (legalMoves.length === 0) {
        nextState.consecutiveSixes = 0;
        nextState.currentDice = null;
        nextState.turnPhase = 'awaiting_roll';
        nextState.currentPlayerIndex = findNextActivePlayerIndex(nextState.players, nextState.currentPlayerIndex);
        nextState.turnNumber += 1;
        nextState.lastEvent = {
            type: 'no_legal_moves',
            playerColor: currentPlayer.color,
            dice,
        };
        return {
            state: nextState,
            dice,
            legalMoves: [],
            forfeitedOnThreeSixes: false,
            autoPassed: true,
        };
    }
    return {
        state: nextState,
        dice,
        legalMoves,
        forfeitedOnThreeSixes: false,
        autoPassed: false,
    };
}
/**
 * Applies a legal move for `tokenId` and returns the updated state and move outcome.
 * Throws EngineError('ILLEGAL_MOVE') for out-of-turn, missing, or illegal token moves.
 */
export function applyMove(state, tokenId) {
    if (state.status !== 'playing') {
        throw new EngineError('GAME_FINISHED', 'Cannot apply move after the game has finished');
    }
    if (state.turnPhase !== 'awaiting_move' || state.currentDice === null) {
        throw new EngineError('INVALID_PHASE', `Cannot apply move during phase "${state.turnPhase}"`);
    }
    const legalMoves = getLegalMoves(state);
    const move = legalMoves.find((m) => m.tokenId === tokenId);
    if (!move) {
        throw new EngineError('ILLEGAL_MOVE', `Token "${tokenId}" has no legal move for dice ${state.currentDice}`);
    }
    const dice = state.currentDice;
    const nextState = cloneGameState(state);
    const currentPlayer = getCurrentPlayer(nextState);
    const movedToken = currentPlayer.tokens.find((t) => t.id === tokenId);
    if (!movedToken) {
        throw new EngineError('ILLEGAL_MOVE', `Token "${tokenId}" does not belong to current player`);
    }
    movedToken.progress = move.toProgress;
    const capturedTokens = [];
    if (move.willCaptureIds.length > 0) {
        const captureSet = new Set(move.willCaptureIds);
        for (const player of nextState.players) {
            if (player.color === currentPlayer.color) {
                continue;
            }
            for (const token of player.tokens) {
                if (captureSet.has(token.id)) {
                    token.progress = BASE_PROGRESS;
                    capturedTokens.push({ ...token });
                }
            }
        }
    }
    const playerFinished = currentPlayer.tokens.every((t) => t.progress === FINISH_PROGRESS);
    if (playerFinished) {
        currentPlayer.finishedRank = nextState.rankings.length + 1;
        nextState.rankings.push(currentPlayer.color);
        const remainingPlayers = nextState.players.filter((p) => p.finishedRank === null);
        if (remainingPlayers.length <= 1) {
            for (const remaining of remainingPlayers) {
                remaining.finishedRank = nextState.rankings.length + 1;
                nextState.rankings.push(remaining.color);
            }
            nextState.status = 'finished';
            nextState.turnPhase = 'finished';
            nextState.currentDice = null;
            nextState.consecutiveSixes = 0;
            nextState.lastEvent = {
                type: 'game_over',
                rankings: [...nextState.rankings],
            };
            return {
                state: nextState,
                move,
                capturedTokens,
                extraTurn: false,
                playerFinished: true,
                gameFinished: true,
            };
        }
    }
    const extraTurn = !playerFinished &&
        ((dice === 6 && nextState.rules.extraTurnOnSix) ||
            (capturedTokens.length > 0 && nextState.rules.extraTurnOnCapture) ||
            (move.willFinish && nextState.rules.extraTurnOnFinish));
    if (extraTurn) {
        nextState.consecutiveSixes = dice === 6 ? nextState.consecutiveSixes : 0;
        nextState.currentDice = null;
        nextState.turnPhase = 'awaiting_roll';
    }
    else {
        nextState.currentPlayerIndex = findNextActivePlayerIndex(nextState.players, nextState.currentPlayerIndex);
        nextState.consecutiveSixes = 0;
        nextState.currentDice = null;
        nextState.turnPhase = 'awaiting_roll';
        nextState.turnNumber += 1;
    }
    nextState.lastEvent = {
        type: 'moved',
        playerColor: currentPlayer.color,
        tokenId: movedToken.id,
        fromProgress: move.fromProgress,
        toProgress: move.toProgress,
        dice,
        capturedTokenIds: move.willCaptureIds,
        extraTurn,
    };
    return {
        state: nextState,
        move,
        capturedTokens,
        extraTurn,
        playerFinished,
        gameFinished: false,
    };
}
export function serializeGameState(state) {
    return JSON.stringify(state);
}
export function deserializeGameState(json) {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.players) || !parsed.rules) {
        throw new EngineError('INVALID_CONFIG', 'Invalid serialized GameState');
    }
    return parsed;
}
//# sourceMappingURL=engine.js.map