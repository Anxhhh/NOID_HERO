import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import HeroScreen from './components/HeroScreen';
import DetailsScreen from './components/DetailsScreen';
import TeamAccessModal from './components/TeamAccessModal';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useViewport } from './hooks/useViewport';
import { useGyroTilt } from './hooks/useGyroTilt';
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
  const {
    isSupported: tiltSupported,
    tiltEnabled,
    gyroRef,
    requestTiltPermission,
    toggleTilt,
    calibrate: calibrateTilt,
  } = useGyroTilt({ enabled: !reducedMotion, reducedMotion });

  const rootRef = useRef(null);
  const emailInputRef = useRef(null);
  const window1Ref = useRef(null);
  const window2Ref = useRef(null);
  const [burstSignal, setBurstSignal] = useState(0);
  const [activeWindow, setActiveWindow] = useState(0); // 0 = Screen 1, 1 = Screen 2
  const [teamAccessOpen, setTeamAccessOpen] = useState(false);
  const lastTransitionRef = useRef(0);
  const touchStartRef = useRef({ x: 0, y: 0 });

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

  const switchWindow = useCallback(
    (nextWindow) => {
      if (gameMode !== 'idle' || teamAccessOpen) return;
      const now = Date.now();
      if (now - lastTransitionRef.current < 420) return;
      lastTransitionRef.current = now;
      if (isMobile && nextWindow === 1) {
        // Request spatial gyro permission on user swipe/tap gesture if supported
        requestTiltPermission();
      }
      setActiveWindow((prev) => {
        if (prev === nextWindow) return prev;
        setBurstSignal((b) => b + 1);
        return nextWindow;
      });
    },
    [gameMode, teamAccessOpen, isMobile, requestTiltPermission]
  );

  // Wheel, touch swipe, and keyboard single-window parallax controls (zero native scroll)
  useEffect(() => {
    if (gameMode !== 'idle' || teamAccessOpen) return undefined;

    const onWheel = (e) => {
      if (Math.abs(e.deltaY) < 16) return;
      if (e.deltaY > 0 && activeWindow === 0) {
        switchWindow(1);
      } else if (e.deltaY < 0 && activeWindow === 1) {
        switchWindow(0);
      }
    };

    const onTouchStart = (e) => {
      const t = e.touches?.[0];
      if (!t) return;
      touchStartRef.current = { x: t.clientX, y: t.clientY };
    };

    const onTouchEnd = (e) => {
      const t = e.changedTouches?.[0];
      if (!t) return;
      const dy = touchStartRef.current.y - t.clientY;
      const dx = touchStartRef.current.x - t.clientX;
      if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx)) {
        if (dy > 0 && activeWindow === 0) {
          switchWindow(1);
        } else if (dy < 0 && activeWindow === 1) {
          switchWindow(0);
        }
      }
    };

    const onKeyDown = (e) => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      if ((e.key === 'ArrowDown' || e.key === 'PageDown') && activeWindow === 0) {
        e.preventDefault();
        switchWindow(1);
      } else if ((e.key === 'ArrowUp' || e.key === 'PageUp') && activeWindow === 1) {
        e.preventDefault();
        switchWindow(0);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeWindow, gameMode, teamAccessOpen, switchWindow]);

  // Sync native inert state reliably on window transitions and modal lock
  useEffect(() => {
    if (window1Ref.current) {
      window1Ref.current.inert = activeWindow !== 0 || teamAccessOpen;
    }
    if (window2Ref.current) {
      window2Ref.current.inert = activeWindow !== 1 || teamAccessOpen;
    }
  }, [activeWindow, teamAccessOpen]);

  // Lock mobile viewport touch/scroll/orientation cleanly during active NOID-80 arcade play
  useEffect(() => {
    if (gameMode !== 'playing') return undefined;

    document.documentElement.classList.add('noid-game-locked');
    document.body.classList.add('noid-game-locked');
    const preventTouchDefault = (e) => {
      if (e.target?.closest('button, a, input')) return;
      e.preventDefault();
    };
    window.addEventListener('touchmove', preventTouchDefault, { passive: false });

    try {
      window.screen?.orientation?.lock?.('portrait')?.catch?.(() => {});
    } catch {
      // Orientation lock unsupported on some mobile browsers
    }

    return () => {
      document.documentElement.classList.remove('noid-game-locked');
      document.body.classList.remove('noid-game-locked');
      window.removeEventListener('touchmove', preventTouchDefault);
      try {
        window.screen?.orientation?.unlock?.();
      } catch {
        // Ignore
      }
    };
  }, [gameMode]);

  // Smooth spatial parallax CSS variables (--sx, --sy) for mobile tilt & desktop pointer depth
  useEffect(() => {
    if (reducedMotion) return undefined;
    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;

    const onPointer = (e) => {
      if (e.pointerType === 'touch') return;
      targetX = (e.clientX / window.innerWidth) * 2 - 1;
      targetY = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const tick = (timeMs) => {
      const g = gyroRef.current;
      if (tiltEnabled && g.active) {
        targetX = g.x;
        targetY = -g.y;
      } else if (isMobile) {
        const t = timeMs * 0.001;
        targetX = Math.sin(t * 0.52) * 0.35;
        targetY = Math.cos(t * 0.41) * 0.25;
      }

      curX += (targetX - curX) * 0.14;
      curY += (targetY - curY) * 0.14;
      if (rootRef.current) {
        rootRef.current.style.setProperty('--sx', curX.toFixed(3));
        rootRef.current.style.setProperty('--sy', curY.toFixed(3));
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointer, { passive: true });
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointer);
    };
  }, [reducedMotion, isMobile, tiltEnabled, gyroRef]);

  const handleStartGame = useCallback(() => {
    setActiveWindow(0);
    if (isMobile || tiltSupported) {
      requestTiltPermission();
    }
    retroSfx.setEnabled(sfxEnabled);
    retroSfx.playStart();
    setGameSessionId((id) => id + 1);
    setGameMode('playing');
    setBurstSignal((prev) => prev + 1);
  }, [sfxEnabled, isMobile, tiltSupported, requestTiltPermission]);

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
    if (gameMode !== 'idle' || teamAccessOpen) return undefined;
    const onPointerDown = (e) => {
      if (e.target?.closest('button, a, input, form')) return;
      setBurstSignal((prev) => prev + 1);
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [gameMode, teamAccessOpen]);

  // ESC exits active arcade gameplay or game-over score popup cleanly back to Screen 1
  useEffect(() => {
    if (gameMode === 'idle') return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleExitGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameMode, handleExitGame]);

  const handleSkipToWaitlist = useCallback(
    (e) => {
      e.preventDefault();
      setTeamAccessOpen(false);
      setGameMode('idle');
      setActiveWindow(1);
      window.setTimeout(() => {
        emailInputRef.current?.focus();
      }, 120);
    },
    []
  );

  const screenAnnouncement =
    gameMode === 'playing'
      ? 'NOID-80 arcade active. Use mouse cursor, arrow keys, drag, or hand tilt to steer.'
      : gameMode === 'gameover'
        ? `Mission over. Score ${lastRunStats.score}. Waitlist email form is available inside the score popup.`
        : activeWindow === 1
          ? 'Screen 2 active: Waitlist email signup, launch countdown, and team access.'
          : 'Screen 1 active: Interactive NOID 3D logo and launch countdown.';

  const parallaxTransition = reducedMotion
    ? { duration: 0.01 }
    : { duration: 0.72, ease: [0.22, 1, 0.36, 1] };

  return (
    <div
      ref={rootRef}
      className={`relative h-[100dvh] w-full overflow-hidden bg-[#050505] text-[#f5f5f5] ${
        gameMode === 'playing' ? 'noid-game-locked' : ''
      }`}
    >
      <a
        href="#screen-details"
        onClick={handleSkipToWaitlist}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:border focus:border-white focus:bg-[#b80f14] focus:px-4 focus:py-2 focus:font-pixel focus:text-xs focus:tracking-[0.12em] focus:text-white"
      >
        Skip to waitlist email signup
      </a>

      <div aria-live="polite" className="sr-only">
        {screenAnnouncement}
      </div>
      {/* Fixed interactive Three.js cosmic universe + rotating globe + persistent 3D NOID logo */}
      <Suspense fallback={<div aria-hidden="true" className="fixed inset-0 bg-[#050505]" />}>
        <NoidUniverseCanvas
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          burstSignal={burstSignal}
          gameMode={gameMode}
          gameSessionId={gameSessionId}
          activeWindow={activeWindow}
          gyroRef={gyroRef}
          tiltEnabled={tiltEnabled}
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
        className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_50%_42%,rgba(255,26,26,0.09),transparent_50%),radial-gradient(ellipse_85%_34%_at_50%_108%,rgba(255,26,26,0.22),transparent_68%),radial-gradient(circle_at_50%_50%,transparent_55%,rgba(5,5,5,0.82)_100%)]"
      />

      {/* Single-Window Dual-Layer Spatial Parallax Stage */}
      <main className="relative z-10 h-[100dvh] w-full overflow-hidden">
        {/* Window 1: Centered Logo Space + Game + Compact Countdown */}
        <motion.div
          ref={window1Ref}
          aria-hidden={activeWindow !== 0 || teamAccessOpen}
          animate={
            activeWindow === 0
              ? { opacity: 1, y: 0, scale: 1 }
              : { opacity: 0, y: -96, scale: 0.94 }
          }
          transition={parallaxTransition}
          className={`absolute inset-0 ${
            activeWindow === 0 ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <HeroScreen
            reducedMotion={reducedMotion}
            gameMode={gameMode}
            hudStats={hudStats}
            hiScore={hiScore}
            lastRunStats={lastRunStats}
            sfxEnabled={sfxEnabled}
            tiltSupported={tiltSupported}
            tiltEnabled={tiltEnabled}
            onToggleSfx={handleToggleSfx}
            onToggleTilt={toggleTilt}
            onCalibrateTilt={calibrateTilt}
            onStartGame={handleStartGame}
            onExitGame={handleExitGame}
            onGoToDetails={() => switchWindow(1)}
            onSuccessBurst={handlePulse}
          />
        </motion.div>

        {/* Window 2: Docked Top Logo + Spatial Mobile Layout (Text Top -> Email Mid -> Clock Bottom) */}
        <motion.div
          ref={window2Ref}
          aria-hidden={activeWindow !== 1 || teamAccessOpen}
          animate={
            activeWindow === 1
              ? { opacity: 1, y: 0, scale: 1 }
              : { opacity: 0, y: 96, scale: 1.04 }
          }
          transition={parallaxTransition}
          className={`absolute inset-0 ${
            activeWindow === 1 ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <DetailsScreen
            inputRef={emailInputRef}
            onSuccessBurst={handlePulse}
            reducedMotion={reducedMotion}
            isActive={activeWindow === 1}
            onBackToHero={() => switchWindow(0)}
            onOpenTeamAccess={() => setTeamAccessOpen(true)}
          />
        </motion.div>
      </main>

      {/* NOID team access modal */}
      <TeamAccessModal
        open={teamAccessOpen}
        onClose={() => setTeamAccessOpen(false)}
        reducedMotion={reducedMotion}
      />
    </div>
  );
}
