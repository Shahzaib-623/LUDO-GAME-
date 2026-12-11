import type { AIDifficulty, GameState, LegalMove } from './types.js';
/**
 * Selects a legal move for an AI player according to difficulty.
 * Returns null if no legal moves exist.
 */
export declare function chooseAIMove(state: GameState, difficulty: AIDifficulty, rng?: () => number): LegalMove | null;
//# sourceMappingURL=ai.d.ts.map