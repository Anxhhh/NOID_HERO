import { Component, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import NoidArcadeArena from './NoidArcadeArena';
import CosmicField from './CosmicField';
import Noid2DFallback from './Noid2DFallback';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function hasWebGLSupport() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

function CameraRig({
  pointerRef,
  activeWindow,
  windowProgressRef,
  isMobile,
  reducedMotion,
  gameMode,
}) {
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const target = gameMode === 'playing' ? 0 : activeWindow;
    if (reducedMotion) {
      windowProgressRef.current = target;
    } else {
      const k = 1 - Math.exp(-delta * 6.2);
      windowProgressRef.current = THREE.MathUtils.lerp(
        windowProgressRef.current,
        target,
        k
      );
    }

    const cam = state.camera;
    const baseZ = isMobile ? 7.6 : 6.4;
    if (reducedMotion || gameMode === 'playing') {
      cam.position.x = THREE.MathUtils.lerp(cam.position.x, 0, 0.08);
      cam.position.y = THREE.MathUtils.lerp(cam.position.y, 0, 0.08);
      cam.position.z = THREE.MathUtils.lerp(cam.position.z, baseZ, 0.08);
      cam.lookAt(0, 0, 0);
      return;
    }

    const p = windowProgressRef.current;
    const warpDip = Math.sin(p * Math.PI) * 0.72;
    const targetX = pointerRef.current.x * (isMobile ? 0.56 : 0.44);
    const targetY = pointerRef.current.y * (isMobile ? 0.34 : 0.28) - p * 0.24;
    cam.position.x = THREE.MathUtils.lerp(cam.position.x, targetX, 0.065);
    cam.position.y = THREE.MathUtils.lerp(cam.position.y, targetY, 0.065);
    cam.position.z = THREE.MathUtils.lerp(cam.position.z, baseZ - warpDip + p * 0.35, 0.08);
    cam.lookAt(0, -p * 0.06, 0);
  });
  return null;
}

export default function NoidUniverseCanvas({
  isMobile,
  reducedMotion,
  burstSignal = 0,
  gameMode = 'idle',
  gameSessionId = 0,
  activeWindow = 0, // 0 = Window 1, 1 = Window 2
  gyroRef,
  tiltEnabled = false,
  onHudUpdate,
  onGameOver,
}) {
  const [webglReady, setWebglReady] = useState(() => hasWebGLSupport());
  const pointerRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0, active: false });
  const touchActiveRef = useRef(false);
  const windowProgressRef = useRef(activeWindow);

  useEffect(() => {
    if (reducedMotion && gameMode !== 'playing') return undefined;

    let rafId = 0;
    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      pointerRef.current.active = true;
      pointerRef.current.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.targetY = -((e.clientY / window.innerHeight) * 2 - 1);
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
      pointerRef.current.targetX = 0;
      pointerRef.current.targetY = 0;
    };

    const onTouchStart = (e) => {
      const touch = e.touches?.[0];
      if (!touch) return;
      touchActiveRef.current = true;
      pointerRef.current.active = true;
      pointerRef.current.targetX = (touch.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.targetY = -((touch.clientY / window.innerHeight) * 2 - 1);
    };

    const onTouchMove = (e) => {
      const touch = e.touches?.[0];
      if (!touch) return;
      touchActiveRef.current = true;
      pointerRef.current.active = true;
      pointerRef.current.targetX = (touch.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.targetY = -((touch.clientY / window.innerHeight) * 2 - 1);
    };

    const onTouchEnd = () => {
      touchActiveRef.current = false;
    };

    const smoothStep = (timeMs) => {
      const g = gyroRef?.current;
      const useGyro = Boolean(tiltEnabled && g?.active && !touchActiveRef.current);

      if (useGyro) {
        pointerRef.current.active = true;
        pointerRef.current.targetX = Math.max(-1, Math.min(1, g.x * 1.15));
        pointerRef.current.targetY = Math.max(-1, Math.min(1, g.y * 1.05));
      } else if (isMobile && !touchActiveRef.current && gameMode !== 'playing' && !reducedMotion) {
        // Gentle ambient spatial figure-8 drift on mobile when neither touching nor using gyro
        const t = timeMs * 0.001;
        pointerRef.current.active = true;
        pointerRef.current.targetX = Math.sin(t * 0.52) * 0.32;
        pointerRef.current.targetY = Math.cos(t * 0.41) * 0.22;
      }

      pointerRef.current.x += (pointerRef.current.targetX - pointerRef.current.x) * 0.22;
      pointerRef.current.y += (pointerRef.current.targetY - pointerRef.current.y) * 0.22;
      rafId = requestAnimationFrame(smoothStep);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    rafId = requestAnimationFrame(smoothStep);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [reducedMotion, gameMode, isMobile, gyroRef, tiltEnabled]);

  const fallback = <Noid2DFallback isMobile={isMobile} reducedMotion={reducedMotion} />;

  if (!webglReady) {
    return fallback;
  }

  return (
    <WebGLErrorBoundary fallback={fallback}>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      >
        <Canvas
          dpr={isMobile ? [1, 1.5] : [1, 2]}
          camera={{ position: [0, 0, isMobile ? 7.6 : 6.4], fov: 46, near: 0.1, far: 80 }}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance',
          }}
          onCreated={({ gl }) => {
            const handleLost = (e) => {
              e.preventDefault();
              setWebglReady(false);
            };
            gl.domElement.addEventListener('webglcontextlost', handleLost, false);
          }}
        >
          <color attach="background" args={['#050505']} />
          <fogExp2 attach="fog" args={['#050505', 0.04]} />

          <ambientLight intensity={0.55} />
          <directionalLight position={[3, 4, 5]} intensity={1.4} color="#ffffff" />
          <directionalLight position={[-4, -2, 2]} intensity={0.95} color="#ff1a1a" />

          <Suspense fallback={null}>
            <CameraRig
              pointerRef={pointerRef}
              activeWindow={activeWindow}
              windowProgressRef={windowProgressRef}
              isMobile={isMobile}
              reducedMotion={reducedMotion}
              gameMode={gameMode}
            />
            <CosmicField
              pointerRef={pointerRef}
              scrollRef={windowProgressRef}
              isMobile={isMobile}
              reducedMotion={reducedMotion}
              burstSignal={burstSignal}
              gameMode={gameMode}
            />
            <NoidArcadeArena
              pointerRef={pointerRef}
              scrollRef={windowProgressRef}
              isMobile={isMobile}
              reducedMotion={reducedMotion}
              burstSignal={burstSignal}
              gameMode={gameMode}
              gameSessionId={gameSessionId}
              onHudUpdate={onHudUpdate}
              onGameOver={onGameOver}
            />
          </Suspense>
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}
