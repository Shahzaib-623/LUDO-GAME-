import type { PlayerColor } from './types.js';
export declare const GRID_SIZE = 15;
export declare const TRACK_LENGTH = 52;
export declare const TRACK_MAX_PROGRESS = 50;
export declare const BASE_PROGRESS = -1;
export declare const HOME_COLUMN_START = 51;
export declare const HOME_COLUMN_END = 55;
export declare const FINISH_PROGRESS = 56;
export interface GridCoord {
    row: number;
    col: number;
}
/**
 * Clockwise start cell offsets on the 52-cell shared outer track.
 */
export declare const START_OFFSETS: Record<PlayerColor, number>;
/**
 * Global indices of safe cells on the 52-cell shared outer track:
 * 4 start cells (0, 13, 26, 39) + 4 star cells (8, 21, 34, 47).
 */
export declare const SAFE_GLOBAL_CELLS: readonly number[];
export declare const STAR_GLOBAL_CELLS: readonly number[];
/**
 * 52-cell clockwise outer track mapped onto a 15x15 grid (0..14).
 */
export declare const OUTER_TRACK_COORDS: readonly GridCoord[];
/**
 * Private 5-cell home column coordinates (progress 52..56) for each color.
 */
export declare const HOME_COLUMN_COORDS: Record<PlayerColor, readonly GridCoord[]>;
/**
 * Center finish coordinates (progress 57) for each color inside the 3x3 center.
 */
export declare const FINISH_COORDS: Record<PlayerColor, GridCoord>;
/**
 * Yard slot coordinates (progress -1) centered inside each 6x6 corner yard pad.
 */
export declare const YARD_SLOT_COORDS: Record<PlayerColor, readonly GridCoord[]>;
/**
 * Converts a token's relative track progress (0..50) to a global outer track index (0..51).
 * Returns null if the token is in base (-1), home column (51..55), or finished (56).
 */
export declare function toGlobalTrackIndex(color: PlayerColor, progress: number): number | null;
/**
 * Returns true if the given global outer-track index is a safe cell.
 */
export declare function isSafeGlobalCell(globalIndex: number): boolean;
/**
 * Returns true if a token at (color, progress) cannot be captured.
 * Tokens in base, on safe outer cells, in home column, or finished are safe.
 */
export declare function isTokenSafe(color: PlayerColor, progress: number): boolean;
/**
 * Maps a token's state to its 15x15 grid coordinate.
 */
export declare function getTokenCoord(color: PlayerColor, progress: number, tokenIndex: number): GridCoord;
/**
 * Returns the sequence of 15x15 grid coordinates for step-by-step animation
 * from `fromProgress` to `toProgress` (inclusive of destination, exclusive of start).
 */
export declare function getPathCoords(color: PlayerColor, fromProgress: number, toProgress: number, tokenIndex: number): GridCoord[];
//# sourceMappingURL=board.d.ts.map