import { type CreateGameOptions, type GameState, type LegalMove, type MoveResult, type RollResult } from './types.js';
/**
 * Creates a new serializable Ludo GameState from player and rule configuration.
 */
export declare function createGame(options: CreateGameOptions): GameState;
/**
 * Computes all legal moves for the current player given `state.currentDice`.
 * Returns an empty array if the game is not in `awaiting_move` phase.
 */
export declare function getLegalMoves(state: GameState): LegalMove[];
/**
 * Rolls a die (1..6) using the provided RNG (defaults to Math.random).
 * Handles three-consecutive-sixes forfeiture and auto-pass when no legal moves exist.
 */
export declare function rollDice(state: GameState, rng?: () => number): RollResult;
/**
 * Applies a legal move for `tokenId` and returns the updated state and move outcome.
 * Throws EngineError('ILLEGAL_MOVE') for out-of-turn, missing, or illegal token moves.
 */
export declare function applyMove(state: GameState, tokenId: string): MoveResult;
export declare function serializeGameState(state: GameState): string;
export declare function deserializeGameState(json: string): GameState;
//# sourceMappingURL=engine.d.ts.map