import { motion } from 'framer-motion';
import { ArrowUpRight, Gamepad2, RotateCcw } from 'lucide-react';
import WaitlistForm from './WaitlistForm';
import LaunchCountdown from './LaunchCountdown';

function HudCrosshairMarker({ className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center border border-[#ff1a1a]/55 bg-[#ff1a1a]/15 font-mono text-[10px] leading-none text-[#ff3b3b] ${className}`}
    >
      +
    </span>
  );
}

function NoidCornerPixelCluster() {
  return (
    <svg
      width="42"
      height="16"
      viewBox="0 0 42 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0 opacity-95"
    >
      <circle cx="3" cy="4" r="1.8" fill="#ff1a1a" />
      <circle cx="10.5" cy="4" r="1.8" fill="#ff1a1a" />
      <circle cx="18" cy="4" r="1.8" fill="#ff1a1a" />
      <circle cx="25.5" cy="4" r="1.8" fill="#ff1a1a" />
      <circle cx="33" cy="4" r="1.8" fill="#ff1a1a" />
      <circle cx="25.5" cy="11.5" r="1.8" fill="#ff1a1a" />
      <circle cx="33" cy="11.5" r="1.8" fill="#ff1a1a" />
    </svg>
  );
}

export default function HeroSection({
  inputRef,
  onSuccessBurst,
  reducedMotion,
  gameMode,
  hudStats,
  hiScore,
  lastRunStats,
  onStartGame,
  onExitGame,
  onWaitlistClick,
}) {
  const isPlaying = gameMode === 'playing';
  const isGameOver = gameMode === 'gameover';

  const fadeUp = (delay = 0) =>
    reducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-6xl flex-col px-4 pb-3 pt-15 sm:px-6 sm:pb-4 sm:pt-18 md:px-14 lg:px-16"
    >
      {/* Subtle left/right HUD crosshair rails */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-18 left-4 top-32 hidden flex-col justify-between md:flex lg:left-6"
      >
        <HudCrosshairMarker />
        <HudCrosshairMarker />
        <HudCrosshairMarker />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-18 right-4 top-32 hidden flex-col justify-between md:flex lg:right-6"
      >
        <HudCrosshairMarker />
        <HudCrosshairMarker />
        <HudCrosshairMarker />
      </div>

      {/* Top HUD Status / Live Arcade Scoreboard */}
      {isPlaying ? (
        <div
          role="status"
          aria-live="polite"
          className="grid grid-cols-2 items-center gap-2 border border-[#ff1a1a]/50 bg-[#080808]/88 px-3 py-2 font-pixel text-xs tracking-[0.12em] backdrop-blur-sm sm:grid-cols-4 sm:px-4"
        >
          <div className="flex items-center gap-2 text-white">
            <span className="text-zinc-400">SCORE</span>
            <span className="text-[#ff4d4d]">
              {String(hudStats.score).padStart(6, '0')}
            </span>
            {hudStats.combo > 1 ? (
              <span className="bg-[#ff1a1a] px-1 text-[10px] text-white">
                x{hudStats.combo}
              </span>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2 text-white sm:justify-center">
            <span className="text-zinc-400">WAVE</span>
            <span>{String(hudStats.wave).padStart(2, '0')}</span>
            {hudStats.twinSeconds > 0 ? (
              <span className="bg-amber-500/90 px-1.5 py-0.5 text-[10px] text-black">
                TWIN {hudStats.twinSeconds}s
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2 text-zinc-300 sm:justify-center">
            <span className="text-zinc-400">PIXELS</span>
            <span>{hudStats.remaining}/185</span>
          </div>

          <div className="flex items-center justify-end gap-2 text-white">
            <span className="text-zinc-400">SHIELD</span>
            <span className="inline-flex gap-1" aria-label={`${hudStats.lives} shields remaining`}>
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className={`inline-block h-2.5 w-2.5 ${
                    idx < hudStats.lives ? 'bg-[#ff1a1a]' : 'bg-white/15'
                  }`}
                />
              ))}
            </span>
          </div>
        </div>
      ) : (
        <div className="flex w-full items-center justify-between gap-3">
          <motion.div
            {...fadeUp(0.05)}
            className="inline-flex items-center gap-2 border border-white/15 bg-[#121212]/80 px-2.5 py-1 backdrop-blur-sm sm:px-3"
          >
            <span className="h-1.5 w-1.5 bg-[#ff1a1a]" aria-hidden="true" />
            <span className="font-pixel text-[11px] tracking-[0.08em] text-zinc-100 sm:text-xs">
              NOID. Get in first
            </span>
          </motion.div>

          <motion.div
            {...fadeUp(0.1)}
            className="inline-flex items-center gap-2 font-pixel text-[11px] tracking-[0.14em] text-[#ff4d4d]"
          >
            <span className="inline-block h-1.5 w-1.5 animate-pulse bg-[#ff1a1a]" aria-hidden="true" />
            <span>HI-SCORE // {String(hiScore).padStart(6, '0')}</span>
          </motion.div>
        </div>
      )}

      {/* Main Content Area: Arcade Arena OR Waitlist Hero */}
      {isPlaying ? (
        <div className="flex flex-1 flex-col items-center justify-end pb-4 text-center">
          <p className="pointer-events-none border border-white/15 bg-[#050505]/75 px-3 py-1 font-pixel text-[10px] tracking-[0.16em] text-zinc-400 backdrop-blur-sm sm:text-xs">
            <span className="hidden sm:inline">
              MOVE CURSOR OR ← → TO STEER · CLICK / SPACE RAPID FIRE · ESC TO EXIT
            </span>
            <span className="sm:hidden">
              DRAG ANYWHERE TO STEER · AUTO-FIRE ACTIVE
            </span>
          </p>
        </div>
      ) : isGameOver ? (
        <div className="my-auto flex flex-col items-center justify-center py-3 text-center">
          <div className="noid-pixel-box w-full max-w-md bg-[#0a0a0a]/92 p-5 backdrop-blur-md sm:p-6">
            <p className="font-pixel text-xs tracking-[0.2em] text-[#ff3b3b]">
              MISSION OVER // NOID-80
            </p>
            <h1
              id="hero-heading"
              className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              SCORE {String(lastRunStats.score).padStart(6, '0')}
            </h1>
            <p className="mt-2 font-pixel text-xs tracking-[0.14em] text-zinc-400">
              WAVE {String(lastRunStats.wave).padStart(2, '0')} · HI-SCORE{' '}
              {String(hiScore).padStart(6, '0')}
            </p>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={onStartGame}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 bg-[#b80f14] px-5 py-2 font-pixel text-xs tracking-[0.14em] text-white transition-colors hover:bg-[#ff1a1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>PLAY AGAIN</span>
              </button>
              <button
                type="button"
                onClick={onExitGame}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center border border-white/20 bg-white/[0.04] px-5 py-2 font-pixel text-xs tracking-[0.14em] text-zinc-200 transition-colors hover:border-white/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
              >
                BACK TO WAITLIST
              </button>
            </div>
          </div>

          <div className="mt-4 w-full">
            <WaitlistForm
              inputRef={inputRef}
              onSuccessBurst={onSuccessBurst}
              reducedMotion={reducedMotion}
              idSuffix="gameover"
            />
          </div>
        </div>
      ) : (
        <>
          {/* Interactive Cosmic Stage over the floating 185-dot NOID constellation */}
          <div className="relative flex h-[20dvh] min-h-[125px] max-h-[195px] w-full items-end justify-center sm:h-[22dvh] sm:min-h-[145px] sm:max-h-[215px]">
            <button
              type="button"
              onClick={onStartGame}
              className="group relative inline-flex cursor-pointer items-center gap-2 border border-[#ff1a1a]/60 bg-[#080808]/88 px-3.5 py-1.5 font-pixel text-[11px] tracking-[0.14em] text-white transition-all hover:border-[#ff1a1a] hover:bg-[#ff1a1a] hover:shadow-[0_0_20px_rgba(255,26,26,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
            >
              <Gamepad2 className="h-3.5 w-3.5 text-[#ff3b3b] group-hover:text-white" aria-hidden="true" />
              <span>▶ PLAY NOID-80 // BLAST THE LOGO</span>
            </button>
          </div>

          {/* Primary Hero Copy & Waitlist Input */}
          <div className="mx-auto mt-1.5 w-full max-w-3xl text-center sm:mt-2">
            <motion.h1
              id="hero-heading"
              {...fadeUp(0.16)}
              className="noid-glitch-hover font-display text-[2rem] font-bold leading-[1.03] tracking-[-0.035em] text-white sm:text-5xl md:text-[3.5rem]"
            >
              You are not your
              <br />
              job title.
            </motion.h1>

            <motion.p
              {...fadeUp(0.24)}
              className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-300 sm:mt-2.5 sm:text-base"
            >
              We’re building something for people who never fit in one.
            </motion.p>

            <motion.div {...fadeUp(0.32)} className="mt-3.5 sm:mt-4">
              <WaitlistForm
                inputRef={inputRef}
                onSuccessBurst={onSuccessBurst}
                reducedMotion={reducedMotion}
                idSuffix="hero"
              />
              <p className="mt-2 font-pixel text-xs tracking-[0.14em] text-zinc-400">
                WAITLIST GETS IN FIRST.
              </p>
            </motion.div>
          </div>

          {/* Visible Orbital Launch Countdown (only in standby, removed during gameplay) */}
          <div className="mt-auto py-1.5 sm:py-2">
            <LaunchCountdown reducedMotion={reducedMotion} />
          </div>
        </>
      )}

      {/* Bottom single-page HUD frame footer with wearenoid.com/index link */}
      <motion.footer
        {...fadeUp(0.4)}
        className={`${isPlaying || isGameOver ? 'mt-auto' : ''} flex w-full items-center justify-between gap-3 border-t border-white/10 pt-3`}
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <HudCrosshairMarker />
          {isPlaying ? (
            <button
              type="button"
              onClick={onWaitlistClick}
              className="cursor-pointer truncate font-pixel text-[11px] tracking-[0.13em] text-[#ff4d4d] underline-offset-4 hover:underline"
            >
              JOIN WAITLIST EARLY →
            </button>
          ) : (
            <a
              href="https://wearenoid.com/index"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 truncate font-pixel text-[11px] tracking-[0.13em] text-[#ff3b3b] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
            >
              <span>WEARENOID.COM/INDEX</span>
              <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden font-pixel text-[11px] tracking-[0.14em] text-zinc-500 sm:inline">
            GET ACCESS BEFORE PUBLIC ORBIT.
          </span>
          <NoidCornerPixelCluster />
        </div>
      </motion.footer>
    </section>
  );
}
