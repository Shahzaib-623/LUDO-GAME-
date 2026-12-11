export { ENGINE_VERSION, PLAYER_COLORS, DEFAULT_CLASSIC_RULES, EngineError, } from './types.js';
export { GRID_SIZE, TRACK_LENGTH, TRACK_MAX_PROGRESS, BASE_PROGRESS, HOME_COLUMN_START, HOME_COLUMN_END, FINISH_PROGRESS, START_OFFSETS, SAFE_GLOBAL_CELLS, STAR_GLOBAL_CELLS, OUTER_TRACK_COORDS, HOME_COLUMN_COORDS, FINISH_COORDS, YARD_SLOT_COORDS, toGlobalTrackIndex, isSafeGlobalCell, isTokenSafe, getTokenCoord, getPathCoords, } from './board.js';
export { createGame, getLegalMoves, rollDice, applyMove, serializeGameState, deserializeGameState, } from './engine.js';
export { getAutoMove } from './autoMove.js';
export { chooseAIMove } from './ai.js';
//# sourceMappingURL=index.js.map