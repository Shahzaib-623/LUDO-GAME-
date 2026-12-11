import { useEffect, useState } from 'react';
import type { PlayerColor } from '@ludo/shared';
import { COLOR_THEMES } from '../utils/colors';

interface Dice3DProps {
  value: number | null;
  rolling: boolean;
  canRoll: boolean;
  activeColor: PlayerColor;
  onRoll: () => void;
}

const FACE_ROTATIONS: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 0, y: 180 },
};

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiceFace({ pips, transform }: { pips: number[]; transform: string }) {
  return (
    <div
      className="absolute inset-0 rounded-[18px] bg-white border border-[#d3d9f2] shadow-[0_6px_0_#c9cfee] grid grid-cols-3 grid-rows-3 p-2.5 gap-1"
      style={{
        transform,
        backfaceVisibility: 'hidden',
      }}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={`rounded-full w-full h-full transition-transform ${
            pips.includes(i) ? 'bg-[#1b2250] scale-75' : 'bg-transparent'
          }`}
        />
      ))}
    </div>
  );
}

export function Dice3D({ value, rolling, canRoll, activeColor, onRoll }: Dice3DProps) {
  const [spinCount, setSpinCount] = useState(0);
  const displayValue = value ?? 1;

  useEffect(() => {
    if (rolling) {
      setSpinCount((c) => c + 1);
    }
  }, [rolling]);

  const target = FACE_ROTATIONS[displayValue] ?? { x: 0, y: 0 };
  const extraTurns = spinCount * 360;
  const rotX = rolling ? extraTurns + 220 : extraTurns + target.x;
  const rotY = rolling ? extraTurns + 310 : extraTurns + target.y;

  const theme = COLOR_THEMES[activeColor];

  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={!canRoll || rolling}
      aria-label={
        canRoll ? `Roll dice for ${theme.name}` : value ? `Dice shows ${value}` : 'Waiting for turn'
      }
      className={`relative flex items-center justify-center w-21 h-21 rounded-[20px] p-2 transition-all focus-visible:outline-3 focus-visible:outline-white ${
        canRoll && !rolling
          ? 'cursor-pointer hover:scale-105 active:scale-95 bg-[#252f66] shadow-[0_12px_20px_rgba(0,0,0,0.4)]'
          : 'cursor-default opacity-90 bg-[#141a40]'
      }`}
    >
      <div className="w-15 h-15" style={{ perspective: '440px' }}>
        <div
          className="relative w-full h-full transition-transform duration-500 ease-out"
          style={{
            transformStyle: 'preserve-3d',
            transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
          }}
        >
          <DiceFace pips={PIP_LAYOUTS[1] ?? []} transform="translateZ(30px)" />
          <DiceFace pips={PIP_LAYOUTS[6] ?? []} transform="rotateY(180deg) translateZ(30px)" />
          <DiceFace pips={PIP_LAYOUTS[3] ?? []} transform="rotateY(90deg) translateZ(30px)" />
          <DiceFace pips={PIP_LAYOUTS[4] ?? []} transform="rotateY(-90deg) translateZ(30px)" />
          <DiceFace pips={PIP_LAYOUTS[2] ?? []} transform="rotateX(90deg) translateZ(30px)" />
          <DiceFace pips={PIP_LAYOUTS[5] ?? []} transform="rotateX(-90deg) translateZ(30px)" />
        </div>
      </div>
    </button>
  );
}
