import { useEffect, useState } from 'react';
import { Pause, Play, Square } from 'lucide-react';

function formatClock(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function FocusTimerCard() {
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const handleStopReset = () => {
    setRunning(false);
    setSeconds(0);
  };

  return (
    <section className="relative overflow-hidden rounded-3xl dark-feature-card p-5 flex flex-col justify-between min-h-[218px]">
      {/* Subtle botanical wave lines */}
      <svg
        viewBox="0 0 280 220"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        preserveAspectRatio="xMidYMid slice"
      >
        <path
          d="M-30 165 C 40 95, 110 210, 195 115 C 245 58, 285 95, 320 40"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M-20 190 C 55 120, 130 225, 215 130 C 260 78, 295 115, 330 65"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M-40 135 C 30 65, 95 180, 180 85 C 230 30, 270 65, 310 15"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M-10 215 C 70 145, 145 240, 235 150 C 275 108, 305 140, 340 95"
          stroke="currentColor"
          strokeWidth="0.9"
        />
      </svg>

      <div className="relative z-10 flex items-center justify-between">
        <h2 className="text-sm font-medium text-white/90">Chronomètre</h2>
        <span className="text-[11px] text-white/65">
          {running ? 'En cours' : seconds > 0 ? 'En pause' : 'Session'}
        </span>
      </div>

      <div className="relative z-10 my-3 text-center">
        <div className="font-mono text-3xl sm:text-[32px] font-semibold tracking-tight tabular-nums text-white">
          {formatClock(seconds)}
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          aria-label={running ? 'Mettre en pause' : 'Démarrer le chronomètre'}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#10241b] shadow-sm transition-transform hover:scale-105"
        >
          {running ? (
            <Pause className="w-4 h-4 fill-current" strokeWidth={2} />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" strokeWidth={2} />
          )}
        </button>

        <button
          type="button"
          onClick={handleStopReset}
          aria-label="Arrêter et réinitialiser le chronomètre"
          disabled={seconds === 0 && !running}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#d9363e] text-white shadow-sm transition-all hover:scale-105 disabled:opacity-45 disabled:hover:scale-100 disabled:cursor-not-allowed"
        >
          <Square className="w-3.5 h-3.5 fill-current" strokeWidth={2} />
        </button>
      </div>
    </section>
  );
}
