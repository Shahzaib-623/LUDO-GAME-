import type { PlayerColor } from './types.js';

export const GRID_SIZE = 15;
export const TRACK_LENGTH = 52;
export const TRACK_MAX_PROGRESS = 50;
export const BASE_PROGRESS = -1;
export const HOME_COLUMN_START = 51;
export const HOME_COLUMN_END = 55;
export const FINISH_PROGRESS = 56;

export interface GridCoord {
  row: number;
  col: number;
}

/**
 * Clockwise start cell offsets on the 52-cell shared outer track.
 */
export const START_OFFSETS: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

/**
 * Global indices of safe cells on the 52-cell shared outer track:
 * 4 start cells (0, 13, 26, 39) + 4 star cells (8, 21, 34, 47).
 */
export const SAFE_GLOBAL_CELLS: readonly number[] = [0, 8, 13, 21, 26, 34, 39, 47];
const SAFE_GLOBAL_CELL_SET = new Set<number>(SAFE_GLOBAL_CELLS);

export const STAR_GLOBAL_CELLS: readonly number[] = [8, 21, 34, 47];

/**
 * 52-cell clockwise outer track mapped onto a 15x15 grid (0..14).
 */
export const OUTER_TRACK_COORDS: readonly GridCoord[] = [
  // Red arm -> up top arm (0..12)
  { row: 6, col: 1 }, // 0: Red start
  { row: 6, col: 2 },
  { row: 6, col: 3 },
  { row: 6, col: 4 },
  { row: 6, col: 5 },
  { row: 5, col: 6 },
  { row: 4, col: 6 },
  { row: 3, col: 6 },
  { row: 2, col: 6 }, // 8: Star
  { row: 1, col: 6 },
  { row: 0, col: 6 },
  { row: 0, col: 7 },
  { row: 0, col: 8 },
  // Green arm -> right arm (13..25)
  { row: 1, col: 8 }, // 13: Green start
  { row: 2, col: 8 },
  { row: 3, col: 8 },
  { row: 4, col: 8 },
  { row: 5, col: 8 },
  { row: 6, col: 9 },
  { row: 6, col: 10 },
  { row: 6, col: 11 },
  { row: 6, col: 12 }, // 21: Star
  { row: 6, col: 13 },
  { row: 6, col: 14 },
  { row: 7, col: 14 },
  { row: 8, col: 14 },
  // Yellow arm -> down bottom arm (26..38)
  { row: 8, col: 13 }, // 26: Yellow start
  { row: 8, col: 12 },
  { row: 8, col: 11 },
  { row: 8, col: 10 },
  { row: 8, col: 9 },
  { row: 9, col: 8 },
  { row: 10, col: 8 },
  { row: 11, col: 8 },
  { row: 12, col: 8 }, // 34: Star
  { row: 13, col: 8 },
  { row: 14, col: 8 },
  { row: 14, col: 7 },
  { row: 14, col: 6 },
  // Blue arm -> left arm (39..51)
  { row: 13, col: 6 }, // 39: Blue start
  { row: 12, col: 6 },
  { row: 11, col: 6 },
  { row: 10, col: 6 },
  { row: 9, col: 6 },
  { row: 8, col: 5 },
  { row: 8, col: 4 },
  { row: 8, col: 3 },
  { row: 8, col: 2 }, // 47: Star
  { row: 8, col: 1 },
  { row: 8, col: 0 },
  { row: 7, col: 0 },
  { row: 6, col: 0 },
];

/**
 * Private 5-cell home column coordinates (progress 52..56) for each color.
 */
export const HOME_COLUMN_COORDS: Record<PlayerColor, readonly GridCoord[]> = {
  red: [
    { row: 7, col: 1 },
    { row: 7, col: 2 },
    { row: 7, col: 3 },
    { row: 7, col: 4 },
    { row: 7, col: 5 },
  ],
  green: [
    { row: 1, col: 7 },
    { row: 2, col: 7 },
    { row: 3, col: 7 },
    { row: 4, col: 7 },
    { row: 5, col: 7 },
  ],
  yellow: [
    { row: 7, col: 13 },
    { row: 7, col: 12 },
    { row: 7, col: 11 },
    { row: 7, col: 10 },
    { row: 7, col: 9 },
  ],
  blue: [
    { row: 13, col: 7 },
    { row: 12, col: 7 },
    { row: 11, col: 7 },
    { row: 10, col: 7 },
    { row: 9, col: 7 },
  ],
};

/**
 * Center finish coordinates (progress 57) for each color inside the 3x3 center.
 */
export const FINISH_COORDS: Record<PlayerColor, GridCoord> = {
  red: { row: 7, col: 6 },
  green: { row: 6, col: 7 },
  yellow: { row: 7, col: 8 },
  blue: { row: 8, col: 7 },
};

/**
 * Yard slot coordinates (progress -1) centered inside each 6x6 corner yard pad.
 */
export const YARD_SLOT_COORDS: Record<PlayerColor, readonly GridCoord[]> = {
  red: [
    { row: 1.25, col: 1.25 },
    { row: 1.25, col: 3.75 },
    { row: 3.75, col: 1.25 },
    { row: 3.75, col: 3.75 },
  ],
  green: [
    { row: 1.25, col: 10.25 },
    { row: 1.25, col: 12.75 },
    { row: 3.75, col: 10.25 },
    { row: 3.75, col: 12.75 },
  ],
  yellow: [
    { row: 10.25, col: 10.25 },
    { row: 10.25, col: 12.75 },
    { row: 12.75, col: 10.25 },
    { row: 12.75, col: 12.75 },
  ],
  blue: [
    { row: 10.25, col: 1.25 },
    { row: 10.25, col: 3.75 },
    { row: 12.75, col: 1.25 },
    { row: 12.75, col: 3.75 },
  ],
};

/**
 * Converts a token's relative track progress (0..50) to a global outer track index (0..51).
 * Returns null if the token is in base (-1), home column (51..55), or finished (56).
 */
export function toGlobalTrackIndex(color: PlayerColor, progress: number): number | null {
  if (progress < 0 || progress > TRACK_MAX_PROGRESS) {
    return null;
  }
  return (START_OFFSETS[color] + progress) % TRACK_LENGTH;
}

/**
 * Returns true if the given global outer-track index is a safe cell.
 */
export function isSafeGlobalCell(globalIndex: number): boolean {
  return SAFE_GLOBAL_CELL_SET.has(globalIndex);
}

/**
 * Returns true if a token at (color, progress) cannot be captured.
 * Tokens in base, on safe outer cells, in home column, or finished are safe.
 */
export function isTokenSafe(color: PlayerColor, progress: number): boolean {
  if (progress < 0 || progress >= HOME_COLUMN_START) {
    return true;
  }
  const globalIndex = toGlobalTrackIndex(color, progress);
  return globalIndex !== null && isSafeGlobalCell(globalIndex);
}

/**
 * Maps a token's state to its 15x15 grid coordinate.
 */
export function getTokenCoord(color: PlayerColor, progress: number, tokenIndex: number): GridCoord {
  if (progress < 0) {
    const slots = YARD_SLOT_COORDS[color];
    const slot = slots[tokenIndex % slots.length];
    if (!slot) {
      throw new Error(`Missing yard slot for ${color} token ${tokenIndex}`);
    }
    return slot;
  }

  if (progress >= FINISH_PROGRESS) {
    return FINISH_COORDS[color];
  }

  if (progress >= HOME_COLUMN_START) {
    const homeIndex = progress - HOME_COLUMN_START;
    const coord = HOME_COLUMN_COORDS[color][homeIndex];
    if (!coord) {
      throw new Error(`Invalid home column progress ${progress} for ${color}`);
    }
    return coord;
  }

  const globalIndex = toGlobalTrackIndex(color, progress);
  if (globalIndex === null) {
    throw new Error(`Invalid track progress ${progress} for ${color}`);
  }
  const coord = OUTER_TRACK_COORDS[globalIndex];
  if (!coord) {
    throw new Error(`Missing outer track coord at global index ${globalIndex}`);
  }
  return coord;
}

/**
 * Returns the sequence of 15x15 grid coordinates for step-by-step animation
 * from `fromProgress` to `toProgress` (inclusive of destination, exclusive of start).
 */
export function getPathCoords(
  color: PlayerColor,
  fromProgress: number,
  toProgress: number,
  tokenIndex: number,
): GridCoord[] {
  if (fromProgress < 0 && toProgress === 0) {
    return [getTokenCoord(color, 0, tokenIndex)];
  }
  if (toProgress <= fromProgress) {
    return [];
  }
  const path: GridCoord[] = [];
  for (let p = fromProgress + 1; p <= toProgress; p += 1) {
    path.push(getTokenCoord(color, p, tokenIndex));
  }
  return path;
}
