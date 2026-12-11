import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  DEFAULT_CLASSIC_RULES,
  type AIDifficulty,
  type PlayerColor,
  type PlayerConfig,
  type PlayerState,
  type RulesConfig,
} from '@ludo/shared';

export type LocalGameMode = 'ai' | 'local';

export interface MatchSetup {
  mode: LocalGameMode;
  playerCount: 2 | 3 | 4;
  aiDifficulty: AIDifficulty;
  players: PlayerConfig[];
  rules: RulesConfig;
}

export interface MatchResultSummary {
  rankings: PlayerColor[];
  players: PlayerState[];
  totalTurns: number;
  capturesByColor: Record<PlayerColor, number>;
  durationSeconds: number;
  onlineRoomCode?: string;
}

interface GameSessionContextValue {
  setup: MatchSetup;
  setSetup: (setup: MatchSetup) => void;
  lastResult: MatchResultSummary | null;
  setLastResult: (result: MatchResultSummary | null) => void;
}

const DEFAULT_SETUP: MatchSetup = {
  mode: 'ai',
  playerCount: 4,
  aiDifficulty: 'medium',
  players: [
    { id: 'p-1', name: 'Player 1', color: 'red', isAI: false },
    { id: 'p-2', name: 'Bot Green', color: 'green', isAI: true, aiDifficulty: 'medium' },
    { id: 'p-3', name: 'Bot Yellow', color: 'yellow', isAI: true, aiDifficulty: 'medium' },
    { id: 'p-4', name: 'Bot Blue', color: 'blue', isAI: true, aiDifficulty: 'medium' },
  ],
  rules: { ...DEFAULT_CLASSIC_RULES },
};

const GameSessionContext = createContext<GameSessionContextValue | null>(null);

export function GameSessionProvider({ children }: { children: ReactNode }) {
  const [setup, setSetup] = useState<MatchSetup>(DEFAULT_SETUP);
  const [lastResult, setLastResult] = useState<MatchResultSummary | null>(null);

  return (
    <GameSessionContext.Provider value={{ setup, setSetup, lastResult, setLastResult }}>
      {children}
    </GameSessionContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGameSession(): GameSessionContextValue {
  const ctx = useContext(GameSessionContext);
  if (!ctx) {
    throw new Error('useGameSession must be used inside GameSessionProvider');
  }
  return ctx;
}
