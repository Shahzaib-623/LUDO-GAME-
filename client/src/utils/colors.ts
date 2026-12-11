import type { PlayerColor } from '@ludo/shared';

export interface ColorTheme {
  name: string;
  symbol: string;
  bg: string;
  bgSoft: string;
  border: string;
  text: string;
  ring: string;
  hex: string;
  darkHex: string;
}

export const COLOR_THEMES: Record<PlayerColor, ColorTheme> = {
  red: {
    name: 'Red',
    symbol: '●',
    bg: 'bg-[#ff4d6d]',
    bgSoft: 'bg-[#ff4d6d]/20',
    border: 'border-[#ff4d6d]',
    text: 'text-[#ff4d6d]',
    ring: 'ring-[#ff4d6d]',
    hex: '#ff4d6d',
    darkHex: '#b82542',
  },
  green: {
    name: 'Green',
    symbol: '▲',
    bg: 'bg-[#1fcf8f]',
    bgSoft: 'bg-[#1fcf8f]/20',
    border: 'border-[#1fcf8f]',
    text: 'text-[#1fcf8f]',
    ring: 'ring-[#1fcf8f]',
    hex: '#1fcf8f',
    darkHex: '#0d8c5e',
  },
  yellow: {
    name: 'Yellow',
    symbol: '■',
    bg: 'bg-[#ffc233]',
    bgSoft: 'bg-[#ffc233]/20',
    border: 'border-[#ffc233]',
    text: 'text-[#ffc233]',
    ring: 'ring-[#ffc233]',
    hex: '#ffc233',
    darkHex: '#b38108',
  },
  blue: {
    name: 'Blue',
    symbol: '◆',
    bg: 'bg-[#2fa8ff]',
    bgSoft: 'bg-[#2fa8ff]/20',
    border: 'border-[#2fa8ff]',
    text: 'text-[#2fa8ff]',
    ring: 'ring-[#2fa8ff]',
    hex: '#2fa8ff',
    darkHex: '#0f6cb5',
  },
};
