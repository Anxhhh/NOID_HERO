import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import HeroScreen from './components/HeroScreen';
import DetailsScreen from './components/DetailsScreen';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useViewport } from './hooks/useViewport';
import { retroSfx } from './audio/retroSfx';

const NoidUniverseCanvas = lazy(() => import('./components/three/NoidUniverseCanvas'));

const HI_SCORE_KEY = 'noid_arcade_hi_score';

function loadHiScore() {
  try {
    const raw = window.localStorage.getItem(HI_SCORE_KEY);
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

export default function App() {
  const { isMobile } = useViewport();
  const reducedMotion = useReducedMotion();
  const scrollContainerRef = useRef(null);
  const emailInputRef = useRef(null);
  const [burstSignal, setBurstSignal] = useState(0);
  const [activeScreen, setActiveScreen] = useState(0); // 0 = Hero, 1 = Details

  const [gameMode, setGameMode] = useState('idle'); // 'idle' | 'playing' | 'gameover'
  const [gameSessionId, setGameSessionId] = useState(0);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [hiScore, setHiScore] = useState(loadHiScore);
  const [hudStats, setHudStats] = useState({
    score: 0,
    wave: 1,
    lives: 3,
    remaining: 185,
    combo: 1,
    twinSeconds: 0,
  });
  const [lastRunStats, setLastRunStats] = useState({ score: 0, wave: 1 });

  const scrollToScreen = useCallback(
    (screenIndex) => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const top = screenIndex * container.clientHeight;
      container.scrollTo({
        top,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [reducedMotion]
  );

  // Track active screen index cleanly
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return undefined;

    const onScroll = () => {
      const h = Math.max(container.clientHeight, 1);
      const next = container.scrollTop >= h * 0.5 ? 1 : 0;
      setActiveScreen(next);
    };

    container.addEventListener('scroll', onScroll, { passive: true });
    return () => container.removeEventListener('scroll', onScroll);
  }, []);

  const handleStartGame = useCallback(() => {
    scrollToScreen(0);
    retroSfx.setEnabled(sfxEnabled);
    retroSfx.playStart();
    setGameSessionId((id) => id + 1);
    setGameMode('playing');
    setBurstSignal((prev) => prev + 1);
  }, [sfxEnabled, scrollToScreen]);

  const handleExitGame = useCallback(() => {
    setGameMode('idle');
    setBurstSignal((prev) => prev + 1);
  }, []);

  const handleToggleSfx = useCallback(() => {
    setSfxEnabled((prev) => {
      const next = !prev;
      retroSfx.setEnabled(next);
      return next;
    });
  }, []);

  const handleHudUpdate = useCallback((nextStats) => {
    setHudStats(nextStats);
    setHiScore((prevHi) => {
      if (nextStats.score > prevHi) {
        try {
          window.localStorage.setItem(HI_SCORE_KEY, String(nextStats.score));
        } catch {
          // Ignore storage unavailability
        }
        return nextStats.score;
      }
      return prevHi;
    });
  }, []);

  const handleGameOver = useCallback((finalScore, finalWave) => {
    setLastRunStats({ score: finalScore, wave: finalWave });
    setGameMode('gameover');
  }, []);

  const handlePulse = useCallback(() => {
    setBurstSignal((prev) => prev + 1);
  }, []);

  // Clicking open cosmic space fires a cursor-centered sonar shockwave
  useEffect(() => {
    if (gameMode !== 'idle') return undefined;
    const onPointerDown = (e) => {
      if (e.target?.closest('button, a, input, form')) return;
      setBurstSignal((prev) => prev + 1);
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [gameMode]);

  // ESC exits active arcade gameplay cleanly back to Screen 1
  useEffect(() => {
    if (gameMode !== 'playing') return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleExitGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameMode, handleExitGame]);

  const isScrollLocked = gameMode !== 'idle';

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#050505] text-[#f5f5f5]">
      {/* Fixed interactive Three.js universe keeping the 3D NOID logo visible across both screens */}
      <Suspense fallback={<div aria-hidden="true" className="fixed inset-0 bg-[#050505]" />}>
        <NoidUniverseCanvas
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          burstSignal={burstSignal}
          gameMode={gameMode}
          gameSessionId={gameSessionId}
          scrollContainerRef={scrollContainerRef}
          onHudUpdate={handleHudUpdate}
          onGameOver={handleGameOver}
        />
      </Suspense>

      {/* Atmospheric crimson planet glow + retro CRT scanlines */}
      <div
        aria-hidden="true"
        className="noid-scanlines pointer-events-none fixed inset-0 z-[1] opacity-45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_50%_24%,rgba(255,26,26,0.09),transparent_48%),radial-gradient(ellipse_85%_34%_at_50%_108%,rgba(255,26,26,0.22),transparent_68%),radial-gradient(circle_at_50%_50%,transparent_55%,rgba(5,5,5,0.82)_100%)]"
      />

      {/* Minimal 2-screen scroll progress indicator */}
      {!isScrollLocked ? (
        <div
          aria-label="Screen navigation"
          className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2.5 sm:flex lg:right-5"
        >
          {[
            { idx: 0, label: 'Screen 1: Hero & Countdown' },
            { idx: 1, label: 'Screen 2: Details & Waitlist' },
          ].map((dot) => (
            <button
              key={dot.idx}
              type="button"
              onClick={() => scrollToScreen(dot.idx)}
              aria-label={dot.label}
              aria-current={activeScreen === dot.idx ? 'step' : undefined}
              className={`h-2 w-2 cursor-pointer rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a] ${
                activeScreen === dot.idx
                  ? 'scale-125 bg-[#ff1a1a] shadow-[0_0_10px_rgba(255,26,26,0.8)]'
                  : 'bg-white/25 hover:bg-white/60'
              }`}
            />
          ))}
        </div>
      ) : null}

      {/* Controlled Two-Screen Scroll-Snap Experience */}
      <main
        ref={scrollContainerRef}
        className={`relative z-10 h-[100dvh] w-full overflow-x-hidden ${
          isScrollLocked
            ? 'overflow-y-hidden'
            : 'snap-y snap-mandatory overflow-y-auto scroll-smooth'
        }`}
      >
        <HeroScreen
          reducedMotion={reducedMotion}
          gameMode={gameMode}
          hudStats={hudStats}
          hiScore={hiScore}
          lastRunStats={lastRunStats}
          sfxEnabled={sfxEnabled}
          onToggleSfx={handleToggleSfx}
          onStartGame={handleStartGame}
          onExitGame={handleExitGame}
          onScrollToDetails={() => scrollToScreen(1)}
        />

        <DetailsScreen
          inputRef={emailInputRef}
          onSuccessBurst={handlePulse}
          reducedMotion={reducedMotion}
          onScrollToTop={() => scrollToScreen(0)}
        />
      </main>
    </div>
  );
}
