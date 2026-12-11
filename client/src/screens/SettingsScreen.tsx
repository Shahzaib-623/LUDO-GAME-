import { useNavigate } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';

const AVATARS = ['👑', '🦁', '🦊', '🐼', '🚀', '🎲'];

export function SettingsScreen() {
  const navigate = useNavigate();
  const { settings, updateSettings, updateDefaultRules, resetSettings } = useSettings();

  return (
    <main className="min-h-screen max-w-[540px] mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Settings</h1>
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="arena-btn px-5 cursor-pointer"
        >
          Back
        </button>
      </div>

      {/* Profile */}
      <section className="arena-card p-5 space-y-3">
        <h2 className="text-lg font-bold">Player profile</h2>
        <input
          type="text"
          maxLength={20}
          value={settings.playerName}
          onChange={(e) => updateSettings({ playerName: e.target.value })}
          aria-label="Default player name"
          className="w-full min-h-[46px] rounded-[14px] bg-[var(--card2)] border-2 border-[var(--line)] px-3 text-sm focus:border-[var(--yellow)] focus:outline-none"
        />
        <div className="flex gap-2">
          {AVATARS.map((av) => (
            <button
              key={av}
              type="button"
              aria-pressed={settings.playerAvatar === av}
              onClick={() => updateSettings({ playerAvatar: av })}
              className="arena-opt w-11 min-h-[44px] text-xl grid place-items-center cursor-pointer"
            >
              {av}
            </button>
          ))}
        </div>
      </section>

      {/* Audio */}
      <section className="arena-card p-5 space-y-3">
        <h2 className="text-lg font-bold">Audio</h2>

        <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.soundEnabled}
            onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
            className="w-6 h-6 accent-[#8a63ff]"
          />
          <span>Sound effects</span>
        </label>

        <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.musicEnabled}
            onChange={(e) => updateSettings({ musicEnabled: e.target.checked })}
            className="w-6 h-6 accent-[#8a63ff]"
          />
          <span>Background music</span>
        </label>

        <div className="space-y-1 pt-1">
          <div className="flex justify-between text-xs text-[var(--mute)]">
            <span>Master volume</span>
            <span>{Math.round(settings.volume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => updateSettings({ volume: Number(e.target.value) })}
            className="w-full accent-[#8a63ff]"
          />
        </div>
      </section>

      {/* Default Rules */}
      <section className="arena-card p-5 space-y-2">
        <h2 className="text-lg font-bold">Default rules</h2>
        <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.defaultRules.forfeitOnThreeSixes}
            onChange={(e) => updateDefaultRules({ forfeitOnThreeSixes: e.target.checked })}
            className="w-6 h-6 accent-[#8a63ff]"
          />
          <span>Three 6s lose the turn</span>
        </label>
        <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.defaultRules.autoMoveSingle}
            onChange={(e) => updateDefaultRules({ autoMoveSingle: e.target.checked })}
            className="w-6 h-6 accent-[#8a63ff]"
          />
          <span>Auto-move when only one choice</span>
        </label>
        <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.defaultRules.extraTurnOnFinish}
            onChange={(e) => updateDefaultRules({ extraTurnOnFinish: e.target.checked })}
            className="w-6 h-6 accent-[#8a63ff]"
          />
          <span>Extra turn on reaching finish</span>
        </label>
        <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.defaultRules.allowBlocks}
            onChange={(e) => updateDefaultRules({ allowBlocks: e.target.checked })}
            className="w-6 h-6 accent-[#8a63ff]"
          />
          <span>Allow stacked opponent blocks</span>
        </label>
      </section>

      <button
        type="button"
        onClick={resetSettings}
        className="arena-btn w-full flex items-center justify-center gap-2 text-[#ff8fa3] cursor-pointer"
      >
        <RotateCcw className="w-4 h-4" /> Reset to defaults
      </button>
    </main>
  );
}
