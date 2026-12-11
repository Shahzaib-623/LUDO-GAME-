import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { DEFAULT_CLASSIC_RULES, type RulesConfig } from '@ludo/shared';
import { soundManager } from '../audio/soundManager';

export interface UserSettings {
  playerName: string;
  playerAvatar: string;
  soundEnabled: boolean;
  musicEnabled: boolean;
  volume: number;
  defaultRules: RulesConfig;
}

const STORAGE_KEY = 'ludo_settings_v1';

const DEFAULT_SETTINGS: UserSettings = {
  playerName: 'Player 1',
  playerAvatar: '👑',
  soundEnabled: true,
  musicEnabled: false,
  volume: 0.75,
  defaultRules: { ...DEFAULT_CLASSIC_RULES },
};

function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      defaultRules: {
        ...DEFAULT_CLASSIC_RULES,
        ...(parsed.defaultRules ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface SettingsContextValue {
  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => void;
  updateDefaultRules: (patch: Partial<RulesConfig>) => void;
  resetSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<UserSettings>(loadSettings);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
    soundManager.setVolume(settings.volume);
    soundManager.setSoundEnabled(settings.soundEnabled);
    soundManager.setMusicEnabled(settings.musicEnabled);
  }, [settings]);

  const updateSettings = (patch: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const updateDefaultRules = (patch: Partial<RulesConfig>) => {
    setSettings((prev) => ({
      ...prev,
      defaultRules: { ...prev.defaultRules, ...patch },
    }));
  };

  const resetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
  };

  return (
    <SettingsContext.Provider
      value={{ settings, updateSettings, updateDefaultRules, resetSettings }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return ctx;
}
