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
    rawSeconds: seconds,
  };
}

export default function LaunchCountdown({ reducedMotion = false, compact = false }) {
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

  const orbitPct = ((60 - timeLeft.rawSeconds) / 60) * 100;

  return (
    <motion.aside
      aria-label="Countdown to NOID launch on 01 January 2027"
      data-testid={compact ? 'launch-countdown-details' : 'launch-countdown'}
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className={`relative mx-auto w-full overflow-hidden border border-white/14 bg-[#07070a]/88 backdrop-blur-md ${
        compact
          ? 'max-w-[540px] rounded-xl px-3.5 py-2.5 sm:px-5 sm:py-3'
          : 'max-w-[660px] rounded-2xl px-4 py-3 sm:px-6 sm:py-4'
      }`}
    >
      {/* Top 60s orbital sweep bar */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-white/[0.06]">
        <div
          className="h-full bg-gradient-to-r from-[#63060b] via-[#ff1a1a] to-[#ff7d6b] transition-[width] duration-700 ease-out"
          style={{ width: `${Math.max(4, orbitPct)}%` }}
        />
      </div>

      {/* Prominent Highlighted Launch Date Banner (Main focal point) */}
      <div
        className={`flex items-center justify-between gap-3 border-b border-white/[0.08] ${
          compact ? 'pb-2 mb-2.5' : 'pb-2.5 mb-3'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#ff1a1a]/50 bg-[#ff1a1a]/15 shadow-[0_0_16px_rgba(255,26,26,0.22)]">
            <Calendar className="h-4 w-4 text-[#ff2b2b]" aria-hidden="true" />
          </div>
          <div className="text-left">
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full bg-[#ff1a1a] ${
                  reducedMotion ? '' : 'animate-pulse'
                }`}
                aria-hidden="true"
              />
              <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-400 sm:text-[10px]">
                LAUNCH DATE
              </span>
            </div>
            <p
              className={`font-pixel font-bold leading-tight tracking-[0.14em] text-[#ff2b2b] [text-shadow:0_0_22px_rgba(255,26,26,0.55)] ${
                compact ? 'text-lg sm:text-2xl' : 'text-xl sm:text-[1.7rem]'
              }`}
            >
              01 JAN 2027
            </p>
          </div>
        </div>

        <div className="hidden flex-col items-end text-right sm:flex">
          <span className="font-mono text-[9px] tracking-[0.2em] text-zinc-500">
            ORBITAL LOCK
          </span>
          <span className="mt-0.5 rounded border border-[#ff1a1a]/35 bg-[#ff1a1a]/10 px-2 py-0.5 font-pixel text-[10px] tracking-[0.16em] text-[#ff5252]">
            WAVE 01
          </span>
        </div>
      </div>

      {/* Crisp High-Contrast Countdown Grid with subtle dot-matrix texture */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
        {units.map((unit) => (
          <div
            key={unit.label}
            className={`relative flex flex-col items-center justify-center overflow-hidden rounded-lg border ${
              compact ? 'py-1.5 sm:py-2' : 'py-2 sm:py-2.5'
            } ${
              unit.accent
                ? 'border-[#ff1a1a]/45 bg-[#ff1a1a]/[0.09]'
                : 'border-white/10 bg-[#0d0d11]/95'
            }`}
            style={{
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)',
              backgroundSize: '6px 6px',
            }}
          >
            <span
              className={`font-pixel leading-none tracking-[0.06em] tabular-nums ${
                compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-[1.85rem]'
              } ${
                unit.accent
                  ? 'text-[#ff4040] [text-shadow:0_0_16px_rgba(255,26,26,0.55)]'
                  : 'text-white'
              }`}
            >
              {unit.value}
            </span>
            <span className="mt-1 font-mono text-[8px] tracking-[0.2em] text-zinc-400 sm:text-[9px]">
              {unit.label}
            </span>
          </div>
        ))}
      </div>
    </motion.aside>
  );
}
