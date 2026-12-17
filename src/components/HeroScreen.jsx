import { ArrowDown, Compass, Gamepad2, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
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

export default function HeroScreen({
  reducedMotion,
  gameMode,
  hudStats,
  hiScore,
  lastRunStats,
  sfxEnabled,
  tiltSupported,
  tiltEnabled,
  onToggleSfx,
  onToggleTilt,
  onCalibrateTilt,
  onStartGame,
  onExitGame,
  onGoToDetails,
}) {
  const isPlaying = gameMode === 'playing';
  const isGameOver = gameMode === 'gameover';

  return (
    <section
      id="screen-hero"
      aria-label="NOID Cosmic Stage and Launch Countdown"
      className={`relative mx-auto flex h-[100dvh] w-full max-w-6xl flex-col overflow-hidden px-4 pb-3 pt-4 sm:px-6 sm:pb-5 sm:pt-6 md:px-14 lg:px-16 ${
        isPlaying ? 'noid-game-locked' : ''
      }`}
    >
      {/* Subtle left/right HUD crosshair rails */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-16 left-4 top-24 hidden flex-col justify-between md:flex lg:left-6"
      >
        <HudCrosshairMarker />
        <HudCrosshairMarker />
        <HudCrosshairMarker />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-16 right-4 top-24 hidden flex-col justify-between md:flex lg:right-6"
      >
        <HudCrosshairMarker />
        <HudCrosshairMarker />
        <HudCrosshairMarker />
      </div>

      {/* Top Minimal Status Tags / Locked Arcade Scoreboard */}
      {isPlaying ? (
        <div
          role="status"
          aria-live="polite"
          className="grid grid-cols-2 items-center gap-2 border border-[#ff1a1a]/50 bg-[#080808]/90 px-3 py-2 font-pixel text-xs tracking-[0.12em] backdrop-blur-sm sm:grid-cols-5 sm:px-4"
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

          <div className="flex items-center justify-end gap-2 text-white sm:justify-center">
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

          <div className="col-span-2 flex items-center justify-end gap-1.5 sm:col-span-1">
            {tiltSupported ? (
              <>
                <button
                  type="button"
                  onClick={onToggleTilt}
                  aria-label={tiltEnabled ? 'Disable hand tilt steering' : 'Enable hand tilt steering'}
                  className={`inline-flex h-7 cursor-pointer items-center gap-1 border px-2 font-pixel text-[10px] tracking-[0.1em] transition-colors sm:hidden ${
                    tiltEnabled
                      ? 'border-[#ff1a1a]/70 bg-[#ff1a1a]/20 text-white'
                      : 'border-white/15 bg-white/[0.04] text-zinc-400'
                  }`}
                >
                  <Compass className="h-3 w-3 text-[#ff4d4d]" aria-hidden="true" />
                  <span>{tiltEnabled ? 'TILT ON' : 'TILT OFF'}</span>
                </button>
                {tiltEnabled ? (
                  <button
                    type="button"
                    onClick={onCalibrateTilt}
                    aria-label="Recalibrate tilt center angle"
                    className="inline-flex h-7 cursor-pointer items-center border border-white/15 bg-white/[0.04] px-2 font-pixel text-[10px] tracking-[0.08em] text-zinc-300 hover:text-white sm:hidden"
                  >
                    ZERO
                  </button>
                ) : null}
              </>
            ) : null}

            <button
              type="button"
              onClick={onToggleSfx}
              aria-label={sfxEnabled ? 'Mute 8-bit arcade sound effects' : 'Enable 8-bit arcade sound effects'}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-white/15 bg-white/[0.04] text-zinc-300 hover:border-[#ff1a1a]/60 hover:text-white"
            >
              {sfxEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#ff3b3b]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onExitGame}
              className="inline-flex h-7 cursor-pointer items-center gap-1 border border-white/25 bg-white/[0.06] px-2.5 font-pixel text-[11px] tracking-[0.12em] text-white transition-colors hover:border-[#ff1a1a] hover:bg-[#ff1a1a]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>EXIT</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex w-full items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 border border-white/15 bg-[#121212]/80 px-2.5 py-1 backdrop-blur-sm sm:px-3">
            <span className="h-1.5 w-1.5 bg-[#ff1a1a]" aria-hidden="true" />
            <span className="font-pixel text-[11px] tracking-[0.08em] text-zinc-100 sm:text-xs">
              NOID. Get in first
            </span>
          </div>

          <div className="inline-flex items-center gap-2 font-pixel text-[11px] tracking-[0.14em] text-[#ff4d4d]">
            <span className="inline-block h-1.5 w-1.5 animate-pulse bg-[#ff1a1a]" aria-hidden="true" />
            <span>HI-SCORE // {String(hiScore).padStart(6, '0')}</span>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {isPlaying ? (
        <div className="flex flex-1 flex-col items-center justify-end pb-3 text-center">
          <p className="pointer-events-none border border-white/15 bg-[#050505]/75 px-3 py-1 font-pixel text-[10px] tracking-[0.14em] text-zinc-300 backdrop-blur-sm sm:text-xs">
            <span className="hidden sm:inline">
              MOVE CURSOR OR ← → TO STEER · CLICK / SPACE RAPID FIRE · ESC TO EXIT
            </span>
            <span className="sm:hidden">
              {tiltEnabled
                ? 'ROTATE PHONE IN HANDS OR DRAG TO STEER · AUTO-FIRE'
                : 'DRAG ANYWHERE TO STEER · AUTO-FIRE ACTIVE'}
            </span>
          </p>
        </div>
      ) : isGameOver ? (
        <div className="my-auto flex flex-col items-center justify-center py-3 text-center">
          <div className="noid-pixel-box w-full max-w-md bg-[#0a0a0a]/92 p-5 backdrop-blur-md sm:p-6">
            <p className="font-pixel text-xs tracking-[0.2em] text-[#ff3b3b]">
              MISSION OVER // NOID-80
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              SCORE {String(lastRunStats.score).padStart(6, '0')}
            </h2>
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
                BACK TO SCREEN 1
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Open Center Stage — Reserved for the huge centered 3D NOID logo */}
          <div className="flex-1" aria-hidden="true" />

          {/* Screen 1 Lower Dock: Game Controls + Countdown + Transition Prompt */}
          <div className="mt-auto flex flex-col items-center gap-3 sm:gap-3.5">
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onStartGame}
                className="group inline-flex cursor-pointer items-center gap-2 border border-[#ff1a1a]/65 bg-[#080808]/90 px-3.5 py-1.5 font-pixel text-[11px] tracking-[0.14em] text-white transition-all hover:border-[#ff1a1a] hover:bg-[#ff1a1a] hover:shadow-[0_0_20px_rgba(255,26,26,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
              >
                <Gamepad2 className="h-3.5 w-3.5 text-[#ff3b3b] group-hover:text-white" aria-hidden="true" />
                <span>▶ PLAY NOID-80 // BLAST THE LOGO</span>
              </button>

              <button
                type="button"
                onClick={onToggleSfx}
                aria-label={sfxEnabled ? 'Mute 8-bit arcade sound effects' : 'Enable 8-bit arcade sound effects'}
                title={sfxEnabled ? 'SFX: ON' : 'SFX: OFF'}
                className="inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center border border-white/15 bg-[#080808]/90 text-zinc-300 transition-colors hover:border-[#ff1a1a]/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
              >
                {sfxEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-[#ff3b3b]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                )}
              </button>
            </div>

            <LaunchCountdown reducedMotion={reducedMotion} />

            <button
              type="button"
              onClick={onGoToDetails}
              className="group inline-flex cursor-pointer items-center gap-2 pt-0.5 font-pixel text-[11px] tracking-[0.18em] text-zinc-400 transition-colors hover:text-[#ff4d4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
            >
              <span>SCROLL TO ENTER</span>
              <ArrowDown
                className={`h-3.5 w-3.5 text-[#ff1a1a] transition-transform group-hover:translate-y-0.5 ${
                  reducedMotion ? '' : 'animate-bounce'
                }`}
                aria-hidden="true"
              />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
