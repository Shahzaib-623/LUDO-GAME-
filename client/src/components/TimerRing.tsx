interface TimerRingProps {
  secondsLeft: number;
  totalSeconds?: number;
}

export function TimerRing({ secondsLeft, totalSeconds = 30 }: TimerRingProps) {
  const pct = Math.max(0, Math.min(1, secondsLeft / totalSeconds));
  const deg = Math.round(pct * 360);
  const ringColor = secondsLeft <= 7 ? 'var(--red)' : 'var(--yellow)';

  return (
    <div
      className="relative w-12 h-12 rounded-full grid place-items-center font-bold text-sm shrink-0"
      style={{
        background: `conic-gradient(${ringColor} ${deg}deg, var(--line) 0)`,
      }}
      aria-label={`${secondsLeft} seconds remaining`}
    >
      <div className="absolute inset-[5px] rounded-full bg-[var(--card2)]" />
      <span className={`relative ${secondsLeft <= 7 ? 'text-[#ff4d6d]' : 'text-[var(--text)]'}`}>
        {secondsLeft}
      </span>
    </div>
  );
}
