import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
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
  const heroInputRef = useRef(null);
  const [burstSignal, setBurstSignal] = useState(0);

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

  const handleStartGame = useCallback(() => {
    retroSfx.setEnabled(sfxEnabled);
    retroSfx.playStart();
    setGameSessionId((id) => id + 1);
    setGameMode('playing');
    setBurstSignal((prev) => prev + 1);
  }, [sfxEnabled]);

  const handleExitGame = useCallback(() => {
    setGameMode('idle');
    setBurstSignal((prev) => prev + 1);
  }, []);

  const handleWaitlistClick = useCallback(() => {
    setGameMode('idle');
    setBurstSignal((prev) => prev + 1);
    window.setTimeout(() => {
      heroInputRef.current?.focus();
    }, 60);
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

  // Clicking anywhere in open cosmic space fires a cursor-centered sonar shockwave
  useEffect(() => {
    if (gameMode !== 'idle') return undefined;
    const onPointerDown = (e) => {
      if (e.target?.closest('button, a, input, form')) return;
      setBurstSignal((prev) => prev + 1);
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [gameMode]);

  // ESC exits active arcade gameplay cleanly back to the waitlist screen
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

  return (
    <div className="relative min-h-[100dvh] bg-[#050505] text-[#f5f5f5]">
      <Suspense fallback={<div aria-hidden="true" className="fixed inset-0 bg-[#050505]" />}>
        <NoidUniverseCanvas
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          burstSignal={burstSignal}
          gameMode={gameMode}
          gameSessionId={gameSessionId}
          onHudUpdate={handleHudUpdate}
          onGameOver={handleGameOver}
        />
      </Suspense>

      {/* Pixelated CRT scanlines & retro crimson planet glow */}
      <div
        aria-hidden="true"
        className="noid-scanlines pointer-events-none fixed inset-0 z-[1] opacity-45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_50%_24%,rgba(255,26,26,0.09),transparent_48%),radial-gradient(ellipse_85%_34%_at_50%_108%,rgba(255,26,26,0.22),transparent_68%),radial-gradient(circle_at_50%_50%,transparent_55%,rgba(5,5,5,0.82)_100%)]"
      />

      <a
        href="#hero-heading"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[#ff1a1a] focus:px-3 focus:py-2 focus:font-pixel focus:text-xs focus:text-white"
      >
        Skip to main content
      </a>

      <Navbar
        gameMode={gameMode}
        onStartGame={handleStartGame}
        onExitGame={handleExitGame}
        onWaitlistClick={handleWaitlistClick}
        sfxEnabled={sfxEnabled}
        onToggleSfx={handleToggleSfx}
      />

      <main className="relative z-10">
        <HeroSection
          inputRef={heroInputRef}
          onSuccessBurst={handlePulse}
          reducedMotion={reducedMotion}
          gameMode={gameMode}
          hudStats={hudStats}
          hiScore={hiScore}
          lastRunStats={lastRunStats}
          onStartGame={handleStartGame}
          onExitGame={handleExitGame}
          onWaitlistClick={handleWaitlistClick}
        />
      </main>
    </div>
  );
}
