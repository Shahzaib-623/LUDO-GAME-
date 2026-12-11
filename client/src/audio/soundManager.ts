import { Howl, Howler } from 'howler';

type SoundEffectName =
  'diceRoll' | 'tokenStep' | 'tokenLeave' | 'capture' | 'finish' | 'win' | 'uiClick';

/**
 * Generates a mono 16-bit PCM WAV data URI from a sample generator function.
 */
function createWavDataUri(durationSec: number, sampleFn: (t: number, i: number) => number): string {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const raw = Math.max(-1, Math.min(1, sampleFn(t, i)));
    view.setInt16(44 + i * 2, Math.floor(raw * 32767), true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function buildEffects(): Record<SoundEffectName, Howl> {
  const diceRoll = new Howl({
    src: [
      createWavDataUri(0.28, (t) => {
        const env = Math.exp(-t * 10);
        const rattle = Math.sin(2 * Math.PI * (220 + Math.sin(t * 95) * 140) * t);
        const click = Math.sin(2 * Math.PI * 760 * t) * Math.max(0, Math.sin(t * 80));
        return (rattle * 0.45 + click * 0.35) * env;
      }),
    ],
    volume: 0.65,
  });

  const tokenStep = new Howl({
    src: [
      createWavDataUri(0.07, (t) => {
        const env = Math.exp(-t * 45);
        return Math.sin(2 * Math.PI * (520 - t * 1800) * t) * env * 0.6;
      }),
    ],
    volume: 0.5,
  });

  const tokenLeave = new Howl({
    src: [
      createWavDataUri(0.24, (t) => {
        const freq = t < 0.12 ? 523.25 : 783.99;
        const env = Math.exp(-t * 10);
        return Math.sin(2 * Math.PI * freq * t) * env * 0.55;
      }),
    ],
    volume: 0.6,
  });

  const capture = new Howl({
    src: [
      createWavDataUri(0.32, (t) => {
        const env = Math.exp(-t * 9);
        const drop = Math.sin(2 * Math.PI * (340 - t * 650) * t);
        const punch = Math.sin(2 * Math.PI * 120 * t);
        return (drop * 0.6 + punch * 0.4) * env;
      }),
    ],
    volume: 0.75,
  });

  const finish = new Howl({
    src: [
      createWavDataUri(0.45, (t) => {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        const idx = Math.min(3, Math.floor(t / 0.1));
        const freq = notes[idx] ?? 523.25;
        const env = Math.exp(-(t % 0.1) * 14);
        return Math.sin(2 * Math.PI * freq * t) * env * 0.55;
      }),
    ],
    volume: 0.65,
  });

  const win = new Howl({
    src: [
      createWavDataUri(0.85, (t) => {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        const idx = Math.min(4, Math.floor(t / 0.15));
        const freq = notes[idx] ?? 1046.5;
        const env = Math.exp(-t * 2.5);
        return (
          (Math.sin(2 * Math.PI * freq * t) + 0.35 * Math.sin(2 * Math.PI * freq * 1.5 * t)) *
          env *
          0.45
        );
      }),
    ],
    volume: 0.7,
  });

  const uiClick = new Howl({
    src: [
      createWavDataUri(0.04, (t) => {
        const env = Math.exp(-t * 70);
        return Math.sin(2 * Math.PI * 660 * t) * env * 0.35;
      }),
    ],
    volume: 0.4,
  });

  return { diceRoll, tokenStep, tokenLeave, capture, finish, win, uiClick };
}

function buildMusic(): Howl {
  // 4-second seamless ambient chord loop (C major7 -> A minor7)
  const src = createWavDataUri(4.0, (t) => {
    const fade = Math.min(1, t * 4, (4.0 - t) * 4);
    const freqs = t < 2.0 ? [261.63, 329.63, 392.0, 493.88] : [220.0, 261.63, 329.63, 392.0];
    let sum = 0;
    for (const f of freqs) {
      sum += Math.sin(2 * Math.PI * f * t);
    }
    return (sum / freqs.length) * 0.18 * fade;
  });

  return new Howl({
    src: [src],
    loop: true,
    volume: 0.22,
  });
}

class SoundManager {
  private effects: Record<SoundEffectName, Howl> | null = null;
  private music: Howl | null = null;
  private soundEnabled = true;
  private musicEnabled = false;

  private ensureInit() {
    if (!this.effects) {
      this.effects = buildEffects();
    }
    if (!this.music) {
      this.music = buildMusic();
    }
  }

  setVolume(volume: number) {
    Howler.volume(Math.max(0, Math.min(1, volume)));
  }

  setSoundEnabled(enabled: boolean) {
    this.soundEnabled = enabled;
    if (!enabled) {
      Howler.mute(true);
    } else {
      Howler.mute(false);
    }
  }

  setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.music?.stop();
      return;
    }
    if (this.soundEnabled) {
      this.ensureInit();
      if (this.music && !this.music.playing()) {
        this.music.play();
      }
    }
  }

  play(name: SoundEffectName) {
    if (!this.soundEnabled) return;
    this.ensureInit();
    this.effects?.[name]?.play();
    if (this.musicEnabled && this.music && !this.music.playing()) {
      this.music.play();
    }
  }
}

export const soundManager = new SoundManager();
