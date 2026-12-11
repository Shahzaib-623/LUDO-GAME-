import { getLegalMoves } from './engine.js';
/**
 * Returns the move to play automatically, or null when the player must choose.
 *
 * A move is automatic when `rules.autoMoveSingle` is on and every legal move has the
 * same effect (same from/to progress). That covers: exactly one movable token, four
 * tokens in base on a 6, or two tokens stacked on one cell. Because the destination
 * is the same, any captures are the same too.
 */
export function getAutoMove(state) {
    if (!state.rules.autoMoveSingle) {
        return null;
    }
    const moves = getLegalMoves(state);
    const first = moves[0];
    if (!first) {
        return null;
    }
    const identical = moves.every((m) => m.fromProgress === first.fromProgress && m.toProgress === first.toProgress);
    return identical ? first : null;
}
//# sourceMappingURL=autoMove.js.map