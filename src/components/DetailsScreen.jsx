import { ArrowUp, ArrowUpRight } from 'lucide-react';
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

function NoidCornerDotCluster() {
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

export default function DetailsScreen({
  inputRef,
  onSuccessBurst,
  reducedMotion,
  onBackToHero,
}) {
  return (
    <section
      id="screen-details"
      aria-labelledby="details-screen-heading"
      className="relative mx-auto flex h-[100dvh] w-full max-w-6xl flex-col overflow-hidden px-4 pb-3.5 pt-4 sm:px-6 sm:pb-5 sm:pt-6 md:px-14 lg:px-16"
    >
      {/* Subtle left/right HUD crosshair rails matching Screen 1 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-16 left-4 top-20 hidden flex-col justify-between md:flex lg:left-6"
      >
        <HudCrosshairMarker />
        <HudCrosshairMarker />
        <HudCrosshairMarker />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-16 right-4 top-20 hidden flex-col justify-between md:flex lg:right-6"
      >
        <HudCrosshairMarker />
        <HudCrosshairMarker />
        <HudCrosshairMarker />
      </div>

      {/* Top cosmic stage framing the docked persistent 3D NOID logo */}
      <div
        className="h-[18dvh] min-h-[108px] max-h-[168px] w-full shrink-0 sm:h-[21dvh] sm:min-h-[138px] sm:max-h-[195px]"
        aria-hidden="true"
      />

      {/* Refined Screen 2 Core Content over the rotating universe globe */}
      <div className="mx-auto my-auto flex w-full max-w-2xl flex-col items-center text-center">
        <div className="mb-4 w-full sm:mb-5">
          <LaunchCountdown reducedMotion={reducedMotion} compact />
        </div>

        <h1
          id="details-screen-heading"
          className="noid-glitch-hover font-display text-[2rem] font-bold leading-[1.03] tracking-[-0.035em] text-white sm:text-5xl md:text-[3.6rem]"
        >
          You are not your
          <br />
          job title.
        </h1>

        <p className="mx-auto mt-2.5 max-w-md text-[13px] leading-relaxed text-zinc-300 sm:mt-3.5 sm:text-base">
          We’re building something for people who never fit in one.
        </p>

        <div className="mt-4 w-full sm:mt-6">
          <WaitlistForm
            inputRef={inputRef}
            onSuccessBurst={onSuccessBurst}
            reducedMotion={reducedMotion}
            idSuffix="details"
          />
          <p className="mt-2.5 font-pixel text-[11px] tracking-[0.14em] text-zinc-400 sm:text-xs">
            WAITLIST GETS IN FIRST.
          </p>
        </div>
      </div>

      {/* Minimal Bottom HUD Bar */}
      <footer className="mt-auto flex w-full items-center justify-between gap-3 border-t border-white/10 pt-3">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <HudCrosshairMarker />
          <a
            href="https://wearenoid.com/index"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 truncate font-pixel text-[11px] tracking-[0.13em] text-[#ff3b3b] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
          >
            <span>WEARENOID.COM/INDEX</span>
            <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={onBackToHero}
            className="inline-flex cursor-pointer items-center gap-1 font-pixel text-[11px] tracking-[0.14em] text-zinc-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
          >
            <span>BACK</span>
            <ArrowUp className="h-3 w-3" aria-hidden="true" />
          </button>
          <NoidCornerDotCluster />
        </div>
      </footer>
    </section>
  );
}
