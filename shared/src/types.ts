export const ENGINE_VERSION = '1.0.0';

export const PLAYER_COLORS = ['red', 'green', 'yellow', 'blue'] as const;
export type PlayerColor = (typeof PLAYER_COLORS)[number];

export type AIDifficulty = 'easy' | 'medium' | 'hard';

export interface RulesConfig {
  tokensPerPlayer: number;
  rollToLeaveHome: number;
  extraTurnOnSix: boolean;
  extraTurnOnCapture: boolean;
  extraTurnOnFinish: boolean;
  forfeitOnThreeSixes: boolean;
  exactFinishRequired: boolean;
  allowBlocks: boolean;
  autoMoveSingle: boolean;
}

export const DEFAULT_CLASSIC_RULES: RulesConfig = {
  tokensPerPlayer: 4,
  rollToLeaveHome: 6,
  extraTurnOnSix: true,
  extraTurnOnCapture: true,
  extraTurnOnFinish: false,
  forfeitOnThreeSixes: true,
  exactFinishRequired: true,
  allowBlocks: false,
  autoMoveSingle: true,
};

export interface TokenState {
  id: string;
  color: PlayerColor;
  index: number;
  /**
   * -1 = in base (yard)
   * 0..50 = on outer shared track (relative to player's start)
   * 51..55 = in private home column
   * 56 = finished in center
   */
  progress: number;
}

export interface PlayerConfig {
  id: string;
  name: string;
  color: PlayerColor;
  isAI?: boolean;
  aiDifficulty?: AIDifficulty;
}

export interface PlayerState {
  id: string;
  name: string;
  color: PlayerColor;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  tokens: TokenState[];
  finishedRank: number | null;
}

export type GameStatus = 'playing' | 'finished';
export type TurnPhase = 'awaiting_roll' | 'awaiting_move' | 'finished';

export type GameEvent =
  | {
      type: 'rolled';
      playerColor: PlayerColor;
      dice: number;
    }
  | {
      type: 'moved';
      playerColor: PlayerColor;
      tokenId: string;
      fromProgress: number;
      toProgress: number;
      dice: number;
      capturedTokenIds: string[];
      extraTurn: boolean;
    }
  | {
      type: 'three_sixes_forfeit';
      playerColor: PlayerColor;
      dice: number;
    }
  | {
      type: 'no_legal_moves';
      playerColor: PlayerColor;
      dice: number;
    }
  | {
      type: 'game_over';
      rankings: PlayerColor[];
    };

export interface GameState {
  id: string;
  rules: RulesConfig;
  status: GameStatus;
  turnPhase: TurnPhase;
  players: PlayerState[];
  currentPlayerIndex: number;
  currentDice: number | null;
  consecutiveSixes: number;
  rankings: PlayerColor[];
  turnNumber: number;
  lastEvent: GameEvent | null;
}

export interface CreateGameOptions {
  id?: string;
  players: PlayerConfig[];
  rules?: Partial<RulesConfig>;
}

export interface LegalMove {
  tokenId: string;
  color: PlayerColor;
  fromProgress: number;
  toProgress: number;
  willLeaveBase: boolean;
  willFinish: boolean;
  willCaptureIds: string[];
}

export interface RollResult {
  state: GameState;
  dice: number;
  legalMoves: LegalMove[];
  forfeitedOnThreeSixes: boolean;
  autoPassed: boolean;
}

export interface MoveResult {
  state: GameState;
  move: LegalMove;
  capturedTokens: TokenState[];
  extraTurn: boolean;
  playerFinished: boolean;
  gameFinished: boolean;
}

export type EngineErrorCode =
  'INVALID_CONFIG' | 'GAME_FINISHED' | 'INVALID_PHASE' | 'INVALID_DICE' | 'ILLEGAL_MOVE';

export class EngineError extends Error {
  readonly code: EngineErrorCode;

  constructor(code: EngineErrorCode, message: string) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
  }
}
