import { motion } from 'framer-motion';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import WaitlistForm from './WaitlistForm';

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
  onScrollToTop,
}) {
  const reveal = reducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { amount: 0.35, once: false },
        transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
      };

  return (
    <section
      id="screen-details"
      aria-labelledby="details-screen-heading"
      className="relative mx-auto flex h-[100dvh] w-full max-w-6xl shrink-0 snap-start snap-always flex-col overflow-hidden px-4 pb-3 pt-4 sm:px-6 sm:pb-5 sm:pt-6 md:px-14 lg:px-16"
    >
      {/* Subtle left/right HUD crosshair rails matching Screen 1 */}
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

      {/* Top micro status indicator */}
      <div className="flex w-full items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 border border-white/15 bg-[#121212]/80 px-2.5 py-1 font-pixel text-[11px] tracking-[0.12em] text-zinc-200 backdrop-blur-sm sm:px-3">
          <span className="h-1.5 w-1.5 bg-[#ff1a1a]" aria-hidden="true" />
          <span>ACCESS // SCREEN 02</span>
        </span>

        <span className="font-pixel text-[11px] tracking-[0.16em] text-[#ff4d4d]">
          WAITLIST // OPEN
        </span>
      </div>

      {/* Cosmic stage keeping the persistent 3D NOID logo visible & unobstructed */}
      <div
        className="h-[24dvh] min-h-[140px] max-h-[225px] w-full shrink-0 sm:h-[26dvh] sm:min-h-[165px] sm:max-h-[245px]"
        aria-hidden="true"
      />

      {/* Screen 2 Core Content: Job Title + Email Waitlist */}
      <motion.div
        {...reveal}
        className="mx-auto my-auto w-full max-w-3xl text-center"
      >
        <h2
          id="details-screen-heading"
          className="noid-glitch-hover font-display text-[2.1rem] font-bold leading-[1.03] tracking-[-0.035em] text-white sm:text-5xl md:text-[3.75rem]"
        >
          You are not your
          <br />
          job title.
        </h2>

        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-300 sm:mt-4 sm:text-base">
          We’re building something for people who never fit in one.
        </p>

        <div className="mt-5 sm:mt-6">
          <WaitlistForm
            inputRef={inputRef}
            onSuccessBurst={onSuccessBurst}
            reducedMotion={reducedMotion}
            idSuffix="details"
          />
          <p className="mt-2.5 font-pixel text-xs tracking-[0.14em] text-zinc-400">
            WAITLIST GETS IN FIRST.
          </p>
        </div>
      </motion.div>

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
            onClick={onScrollToTop}
            className="inline-flex cursor-pointer items-center gap-1 font-pixel text-[11px] tracking-[0.14em] text-zinc-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
          >
            <span>BACK TO TOP</span>
            <ArrowUp className="h-3 w-3" aria-hidden="true" />
          </button>
          <NoidCornerDotCluster />
        </div>
      </footer>
    </section>
  );
}
