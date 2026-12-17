import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

const TARGET_TIMESTAMP = new Date('2027-01-01T00:00:00').getTime();

// Crisp 5x7 LED/mini-dot matrix glyphs for digits 0-9
const DIGIT_PATTERNS = {
  '0': [
    '01110',
    '10001',
    '10011',
    '10101',
    '11001',
    '10001',
    '01110',
  ],
  '1': [
    '00100',
    '01100',
    '00100',
    '00100',
    '00100',
    '00100',
    '01110',
  ],
  '2': [
    '01110',
    '10001',
    '00001',
    '00110',
    '01000',
    '10000',
    '11111',
  ],
  '3': [
    '11110',
    '00001',
    '00001',
    '01110',
    '00001',
    '00001',
    '11110',
  ],
  '4': [
    '00010',
    '00110',
    '01010',
    '10010',
    '11111',
    '00010',
    '00010',
  ],
  '5': [
    '11111',
    '10000',
    '11110',
    '00001',
    '00001',
    '10001',
    '01110',
  ],
  '6': [
    '01110',
    '10000',
    '10000',
    '11110',
    '10001',
    '10001',
    '01110',
  ],
  '7': [
    '11111',
    '00001',
    '00010',
    '00100',
    '01000',
    '01000',
    '01000',
  ],
  '8': [
    '01110',
    '10001',
    '10001',
    '01110',
    '10001',
    '10001',
    '01110',
  ],
  '9': [
    '01110',
    '10001',
    '10001',
    '01111',
    '00001',
    '00001',
    '01110',
  ],
};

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

function DotMatrixDigit({ char, accent = false, compact = false, reducedMotion = false }) {
  const rows = DIGIT_PATTERNS[char] || DIGIT_PATTERNS['0'];
  const dotSize = compact ? 'h-[3px] w-[3px] sm:h-[3.5px] sm:w-[3.5px]' : 'h-[3.5px] w-[3.5px] sm:h-[4.5px] sm:w-[4.5px]';
  const gap = compact ? 'gap-[2px]' : 'gap-[2px] sm:gap-[3px]';

  return (
    <div className={`grid grid-cols-5 ${gap}`} aria-hidden="true">
      {rows.map((row, rIdx) =>
        row.split('').map((cell, cIdx) => {
          const active = cell === '1';
          return (
            <span
              key={`${rIdx}-${cIdx}`}
              style={
                active && !reducedMotion
                  ? { transitionDelay: `${(rIdx + cIdx) * 14}ms` }
                  : undefined
              }
              className={`${dotSize} rounded-full transition-all duration-200 ${
                active
                  ? accent
                    ? 'scale-105 bg-[#ff2b2b] shadow-[0_0_7px_rgba(255,36,36,0.9)]'
                    : 'bg-white shadow-[0_0_5px_rgba(255,255,255,0.45)]'
                  : 'bg-white/[0.06]'
              }`}
            />
          );
        })
      )}
    </div>
  );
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
    { label: 'HRS', value: timeLeft.hours, accent: false },
    { label: 'MIN', value: timeLeft.minutes, accent: false },
    { label: 'SEC', value: timeLeft.seconds, accent: true },
  ];

  // Live orbital cycle progress across each 60-second revolution
  const orbitPct = ((60 - timeLeft.rawSeconds) / 60) * 100;

  return (
    <motion.aside
      aria-label="Countdown to NOID launch on 01 January 2027"
      data-testid={compact ? 'launch-countdown-details' : 'launch-countdown'}
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className={`group relative mx-auto w-full overflow-hidden border border-white/12 bg-[#070709]/82 backdrop-blur-md transition-colors hover:border-[#ff1a1a]/35 ${
        compact
          ? 'max-w-[520px] rounded-xl px-3 py-2 sm:px-4 sm:py-2.5'
          : 'max-w-[660px] rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-3.5'
      }`}
    >
      {/* Top orbital progress sweep bar */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-white/[0.05]">
        <div
          className="h-full bg-gradient-to-r from-[#5a060a] via-[#ff1a1a] to-[#ff7a66] transition-[width] duration-700 ease-out"
          style={{ width: `${Math.max(4, orbitPct)}%` }}
        />
      </div>

      {/* Header Telemetry Row */}
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-white/[0.07] pb-1.5">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full bg-[#ff1a1a] ${
              reducedMotion ? '' : 'animate-pulse'
            }`}
            aria-hidden="true"
          />
          <span className="font-mono text-[9px] tracking-[0.22em] text-zinc-400 sm:text-[10px]">
            CHRONO // ORBITAL LOCK
          </span>
        </div>

        <span className="font-pixel text-[11px] tracking-[0.16em] text-[#ff3333] sm:text-xs">
          01 JAN 2027
        </span>
      </div>

      {/* 4 Mini-Dot Matrix Digit Modules */}
      <div className="grid grid-cols-4 items-center gap-1.5 sm:gap-3">
        {units.map((unit, idx) => (
          <div
            key={unit.label}
            className={`relative flex flex-col items-center justify-center rounded-lg border transition-colors ${
              compact ? 'py-1.5 px-1 sm:py-2 sm:px-2' : 'py-2 px-1 sm:py-2.5 sm:px-2.5'
            } ${
              unit.accent
                ? 'border-[#ff1a1a]/40 bg-[#ff1a1a]/[0.07]'
                : 'border-white/[0.08] bg-[#0c0c10]/90 group-hover:border-white/[0.14]'
            }`}
          >
            {/* Screen-reader accessible live numeric readout */}
            <span className="sr-only">
              {unit.value} {unit.label}
            </span>

            {/* Visual 5x7 luminous mini-dot matrix pair */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <DotMatrixDigit
                char={unit.value[0]}
                accent={unit.accent}
                compact={compact}
                reducedMotion={reducedMotion}
              />
              <DotMatrixDigit
                char={unit.value[1]}
                accent={unit.accent}
                compact={compact}
                reducedMotion={reducedMotion}
              />
            </div>

            <div className="mt-1.5 flex items-center gap-1">
              <span className="font-mono text-[8px] tracking-[0.2em] text-zinc-400 sm:text-[9px]">
                {unit.label}
              </span>
              {idx < 3 ? (
                <span className="hidden text-[8px] text-[#ff1a1a]/50 sm:inline" aria-hidden="true">
                  ·
                </span>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </motion.aside>
  );
}
