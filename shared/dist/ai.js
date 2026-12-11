import { FINISH_PROGRESS, HOME_COLUMN_START, TRACK_LENGTH, isTokenSafe, toGlobalTrackIndex, } from './board.js';
import { getLegalMoves } from './engine.js';
function isCellThreatened(state, color, progress) {
    if (isTokenSafe(color, progress)) {
        return false;
    }
    const myGlobal = toGlobalTrackIndex(color, progress);
    if (myGlobal === null) {
        return false;
    }
    for (const player of state.players) {
        if (player.color === color) {
            continue;
        }
        for (const token of player.tokens) {
            if (token.progress < 0 || token.progress >= HOME_COLUMN_START) {
                continue;
            }
            const oppGlobal = toGlobalTrackIndex(player.color, token.progress);
            if (oppGlobal === null) {
                continue;
            }
            const dist = (myGlobal - oppGlobal + TRACK_LENGTH) % TRACK_LENGTH;
            if (dist >= 1 && dist <= 6) {
                return true;
            }
        }
    }
    return false;
}
function scoreMove(state, move, difficulty) {
    if (difficulty === 'medium') {
        let score = 0;
        if (move.willCaptureIds.length > 0)
            score += 100 * move.willCaptureIds.length;
        if (move.willFinish)
            score += 80;
        if (move.willLeaveBase)
            score += 60;
        if (isTokenSafe(move.color, move.toProgress))
            score += 30;
        score += move.toProgress * 0.5;
        return score;
    }
    // 'hard' difficulty
    let score = 0;
    if (move.willCaptureIds.length > 0)
        score += 140 * move.willCaptureIds.length;
    if (move.willFinish)
        score += 120;
    if (move.willLeaveBase)
        score += 75;
    const wasSafe = isTokenSafe(move.color, move.fromProgress);
    const willBeSafe = isTokenSafe(move.color, move.toProgress);
    const wasThreatened = isCellThreatened(state, move.color, move.fromProgress);
    const willBeThreatened = isCellThreatened(state, move.color, move.toProgress);
    if (willBeSafe && !wasSafe)
        score += 45;
    if (wasSafe && !willBeSafe && move.willCaptureIds.length === 0)
        score -= 20;
    if (wasThreatened && !willBeThreatened)
        score += 50;
    if (willBeThreatened)
        score -= 35;
    // Entering home column is great
    if (move.fromProgress < HOME_COLUMN_START && move.toProgress >= HOME_COLUMN_START) {
        score += 65;
    }
    // Forming a block on a non-safe cell when allowBlocks is enabled
    if (state.rules.allowBlocks &&
        !willBeSafe &&
        move.toProgress >= 0 &&
        move.toProgress < HOME_COLUMN_START) {
        const owner = state.players.find((p) => p.color === move.color);
        const hasAllyOnTarget = owner?.tokens.some((t) => t.id !== move.tokenId && t.progress === move.toProgress);
        if (hasAllyOnTarget) {
            score += 25;
        }
    }
    // Slight preference for advancing leading tokens (closer to finish)
    score += (move.toProgress / FINISH_PROGRESS) * 20;
    return score;
}
/**
 * Selects a legal move for an AI player according to difficulty.
 * Returns null if no legal moves exist.
 */
export function chooseAIMove(state, difficulty, rng = Math.random) {
    const legalMoves = getLegalMoves(state);
    if (legalMoves.length === 0) {
        return null;
    }
    if (legalMoves.length === 1) {
        return legalMoves[0] ?? null;
    }
    if (difficulty === 'easy') {
        const idx = Math.floor(rng() * legalMoves.length);
        return legalMoves[idx] ?? legalMoves[0] ?? null;
    }
    let bestMove = legalMoves[0];
    let bestScore = -Infinity;
    for (const move of legalMoves) {
        const s = scoreMove(state, move, difficulty);
        if (s > bestScore) {
            bestScore = s;
            bestMove = move;
        }
    }
    return bestMove;
}
//# sourceMappingURL=ai.js.map