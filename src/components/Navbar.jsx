import { ArrowUpRight, Gamepad2, Volume2, VolumeX, X } from 'lucide-react';
import { NOID_LOGO_DOTS } from '../data/noidLogoDots';

export function NoidPixelLogoSvg({ className = 'h-5 w-auto', title = 'NOID mini-dot emblem' }) {
  return (
    <svg
      viewBox="-0.56 -0.23 1.12 0.46"
      className={className}
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      {NOID_LOGO_DOTS.map(([nx, ny], idx) => (
        <circle key={idx} cx={nx} cy={-ny} r={0.0095} fill="#ff1a1a" />
      ))}
    </svg>
  );
}

export default function Navbar({
  gameMode,
  onStartGame,
  onExitGame,
  onWaitlistClick,
  sfxEnabled,
  onToggleSfx,
}) {
  const isPlaying = gameMode === 'playing';

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-white/[0.08] bg-[#050505]/75 backdrop-blur-md">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-8"
      >
        {/* Top-left pixelated NOID emblem only (no NOID text), linking to wearenoid.com/index */}
        <a
          href="https://wearenoid.com/index"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="NOID Index — wearenoid.com/index"
          title="wearenoid.com/index"
          className="group inline-flex shrink-0 items-center py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a] focus-visible:ring-offset-4 focus-visible:ring-offset-[#050505]"
        >
          <NoidPixelLogoSvg className="h-[22px] w-auto transition-transform duration-300 group-hover:scale-105 sm:h-6" />
        </a>

        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href="https://wearenoid.com/index"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1 font-pixel text-xs tracking-[0.14em] text-[#ff3b3b] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a] md:inline-flex"
          >
            <span>WEARENOID.COM</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          {/* 2x2 white/red mini-dot indicator from Frame 170 */}
          <div className="hidden grid-cols-2 gap-1 sm:grid" aria-hidden="true">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff1a1a]" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff1a1a]" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff1a1a]" />
          </div>

          <button
            type="button"
            onClick={onToggleSfx}
            aria-label={sfxEnabled ? 'Mute 8-bit arcade sound effects' : 'Enable 8-bit arcade sound effects'}
            title={sfxEnabled ? 'SFX: ON' : 'SFX: OFF'}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-white/15 bg-white/[0.03] text-zinc-300 transition-colors hover:border-[#ff1a1a]/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
          >
            {sfxEnabled ? (
              <Volume2 className="h-4 w-4 text-[#ff3b3b]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-zinc-500" aria-hidden="true" />
            )}
          </button>

          {isPlaying ? (
            <button
              type="button"
              onClick={onExitGame}
              className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap border border-white/25 bg-white/[0.06] px-3 py-1.5 font-pixel text-xs tracking-[0.12em] text-white transition-all hover:border-[#ff1a1a] hover:bg-[#ff1a1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">EXIT GAME</span>
              <span className="sm:hidden">EXIT</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartGame}
              className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap border border-[#ff1a1a]/75 bg-[#ff1a1a]/15 px-3 py-1.5 font-pixel text-xs tracking-[0.12em] text-white transition-all hover:bg-[#ff1a1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
            >
              <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">PLAY NOID-80</span>
              <span className="sm:hidden">PLAY</span>
            </button>
          )}

          <button
            type="button"
            onClick={onWaitlistClick}
            className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-white/[0.05] px-3.5 py-1.5 font-pixel text-xs tracking-[0.12em] text-white transition-all hover:border-[#ff1a1a] hover:bg-[#ff1a1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
          >
            <span>WAITLIST</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </nav>
    </header>
  );
}
