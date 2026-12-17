import { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import { motion } from 'framer-motion';

const TARGET_TIMESTAMP = new Date('2027-01-01T00:00:00').getTime();

function getTimeRemaining() {
  const diff = Math.max(0, TARGET_TIMESTAMP - Date.now());
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

export default function LaunchCountdown({ reducedMotion = false }) {
  const [timeLeft, setTimeLeft] = useState(getTimeRemaining);

  useEffect(() => {
    setTimeLeft(getTimeRemaining());
    const id = window.setInterval(() => {
      setTimeLeft(getTimeRemaining());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const units = [
    { label: 'DAYS', value: timeLeft.days, accent: false },
    { label: 'HOURS', value: timeLeft.hours, accent: false },
    { label: 'MIN', value: timeLeft.minutes, accent: false },
    { label: 'SEC', value: timeLeft.seconds, accent: true },
  ];

  return (
    <motion.aside
      aria-label="Countdown to NOID launch on 01 January 2027"
      data-testid="launch-countdown"
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto w-full max-w-[680px] overflow-hidden rounded-2xl border border-white/12 bg-[#080808]/85 px-3.5 py-2.5 backdrop-blur-md sm:px-5 sm:py-3"
    >
      {/* Signature 1px glowing red horizon line across top edge (inspired by reference) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#ff1a1a]/80 to-transparent"
      />

      <div className="flex flex-col items-center justify-between gap-2.5 sm:flex-row sm:gap-4">
        {/* Left: Target date readout */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#ff1a1a]/35 bg-[#ff1a1a]/10">
            <Calendar className="h-4 w-4 text-[#ff2b2b]" aria-hidden="true" />
          </div>
          <div className="h-6 w-px bg-white/10" aria-hidden="true" />
          <div className="text-left">
            <p className="flex items-center gap-1.5 font-mono text-[9px] tracking-[0.2em] text-zinc-400 sm:text-[10px]">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#ff1a1a]" aria-hidden="true" />
              <span>SOMETHING IS COMING</span>
            </p>
            <p className="font-pixel text-sm tracking-[0.12em] text-[#ff2b2b] sm:text-base">
              01 JAN 2027
            </p>
          </div>
        </div>

        {/* Right: 4 crisp pixelated countdown tiles */}
        <div className="grid w-full grid-cols-4 gap-1.5 sm:w-auto sm:gap-2">
          {units.map((unit) => (
            <div
              key={unit.label}
              className={`flex flex-col items-center justify-center rounded-lg border px-2 py-1.5 sm:min-w-[66px] sm:px-3 sm:py-1.5 ${
                unit.accent
                  ? 'border-[#ff1a1a]/40 bg-[#ff1a1a]/[0.08]'
                  : 'border-white/10 bg-[#0e0e11]/95'
              }`}
            >
              <span
                className={`font-pixel text-lg leading-none tracking-[0.06em] tabular-nums sm:text-2xl ${
                  unit.accent
                    ? 'text-[#ff4d4d] [text-shadow:0_0_12px_rgba(255,26,26,0.45)]'
                    : 'text-white'
                }`}
              >
                {unit.value}
              </span>
              <span className="mt-1 font-mono text-[8px] tracking-[0.18em] text-zinc-400 sm:text-[9px]">
                {unit.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </motion.aside>
  );
}
