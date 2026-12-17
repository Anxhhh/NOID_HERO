import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { NOID_LOGO_DOTS } from '../../data/noidLogoDots';
import { retroSfx } from '../../audio/retroSfx';

const DOT_COUNT = NOID_LOGO_DOTS.length;
const MAX_PLAYER_BOLTS = 42;
const MAX_ENEMY_BOLTS = 18;
const MAX_SPARKS = 220;
const ORBIT_DUST_COUNT = 110;

// 8-bit mini-dot starfighter silhouette [x, y, colorType (0=white, 1=red)]
const PLAYER_SHIP_NODES = [
  [0, 1.5, 0],
  [0, 0.5, 0],
  [-1, 0.5, 1],
  [1, 0.5, 1],
  [0, -0.5, 1],
  [-1, -0.5, 0],
  [1, -0.5, 0],
  [-2, -0.5, 1],
  [2, -0.5, 1],
  [-2, -1.5, 0],
  [2, -1.5, 0],
  [-1, -1.5, 1],
  [1, -1.5, 1],
];

const MINI_DOT_VERTEX_SHADER = /* glsl */ `
  attribute float aLit;
  varying vec2 vUv;
  varying float vLit;

  void main() {
    vUv = uv;
    vLit = aLit;
    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const MINI_DOT_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying float vLit;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float dist = length(p);
    if (dist > 1.0) discard;

    // Sleek crisp circular mini-dot core (~26% quad radius) with generous dark void around each dot
    float core = 1.0 - smoothstep(0.22, 0.29, dist);

    // Multi-layered luminous crimson-to-solar-coral aura
    float innerGlow = exp(-dist * 5.0) * (0.16 + vLit * 0.96);
    float outerHalo = exp(-dist * 2.4) * (vLit * 0.58);
    float hotCenter = exp(-dist * 11.0) * (vLit * 0.72);

    vec3 dimCoreColor = vec3(0.22, 0.16, 0.18);      // Dark obsidian-crimson resting dot
    vec3 rubyRedColor = vec3(0.95, 0.08, 0.11);      // Deep NOID ruby
    vec3 neonRedColor = vec3(1.0, 0.16, 0.14);       // Vivid luminous red
    vec3 warmCoreColor = vec3(1.0, 0.78, 0.66);      // Solar-coral pinpoint peak

    vec3 coreCol = mix(dimCoreColor, rubyRedColor, smoothstep(0.04, 0.45, vLit));
    coreCol = mix(coreCol, neonRedColor, smoothstep(0.45, 0.85, vLit));
    coreCol = mix(coreCol, warmCoreColor, smoothstep(0.75, 1.0, vLit) * 0.52);

    vec3 glowCol = neonRedColor * (innerGlow + outerHalo) + warmCoreColor * hotCenter;
    vec3 finalColor = coreCol * core + glowCol * (1.0 - core * 0.3);

    float alpha = clamp(core * 0.98 + innerGlow + outerHalo, 0.0, 1.0);
    if (alpha < 0.012) discard;

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export default function NoidArcadeArena({
  pointerRef,
  scrollRef,
  isMobile,
  reducedMotion,
  burstSignal = 0,
  gameMode, // 'idle' | 'playing' | 'gameover'
  gameSessionId,
  onHudUpdate,
  onGameOver,
}) {
  const { viewport } = useThree();

  const logoMeshRef = useRef(null);
  const logoGroupRef = useRef(null);
  const filamentsRef = useRef(null);
  const dustMeshRef = useRef(null);
  const shipGroupRef = useRef(null);
  const thrusterRef = useRef(null);
  const powerupRef = useRef(null);
  const playerBoltsRef = useRef(null);
  const enemyBoltsRef = useRef(null);
  const sparksRef = useRef(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const logoPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const hitPoint = useMemo(() => new THREE.Vector3(), []);
  const pointerNdc = useMemo(() => new THREE.Vector2(), []);
  const smoothLocalCursor = useRef(new THREE.Vector2(0, 0));
  const clickWaveRef = useRef({ x: 0, y: 0, startTime: -10 });
  const prevPointerRef = useRef({ x: 0, y: 0 });
  const cursorSpeedRef = useRef(0);
  const mountTimeRef = useRef(null);
  const lastBurstRef = useRef(0);
  const burstPowerRef = useRef(0);

  const dotTrailRef = useRef(new Float32Array(DOT_COUNT));
  const litArray = useMemo(() => new Float32Array(DOT_COUNT), []);

  const keysRef = useRef({ left: false, right: false, fire: false });
  const firingPointerRef = useRef(false);

  // Precompute neighbor pairs (for synaptic constellation threads & hit ripples)
  const { neighborPairs, neighborAdj } = useMemo(() => {
    const pairs = [];
    const adj = Array.from({ length: DOT_COUNT }, () => []);
    for (let i = 0; i < DOT_COUNT; i++) {
      const [ax, ay] = NOID_LOGO_DOTS[i];
      for (let j = i + 1; j < DOT_COUNT; j++) {
        const [bx, by] = NOID_LOGO_DOTS[j];
        const d = Math.hypot(ax - bx, ay - by);
        if (d < 0.058) {
          pairs.push([i, j]);
          adj[i].push(j);
          adj[j].push(i);
        }
      }
    }
    return { neighborPairs: pairs, neighborAdj: adj };
  }, []);

  // Orbital perimeter micro-dust particles
  const dustMeta = useMemo(() => {
    return Array.from({ length: ORBIT_DUST_COUNT }, (_, i) => {
      const angle = (i / ORBIT_DUST_COUNT) * Math.PI * 2 + Math.random() * 0.2;
      const rx = 0.52 + Math.random() * 0.14;
      const ry = 0.21 + Math.random() * 0.09;
      return {
        angle,
        rx,
        ry,
        speed: (0.12 + Math.random() * 0.18) * (i % 2 === 0 ? 1 : -1),
        zOff: (Math.random() - 0.5) * 0.35,
        size: 0.012 + Math.random() * 0.014,
        phase: Math.random() * Math.PI * 2,
      };
    });
  }, []);

  const gameRef = useRef({
    alive: new Uint8Array(DOT_COUNT).fill(1),
    aliveCount: DOT_COUNT,
    swayX: 0,
    swayDir: 1,
    shipX: 0,
    lives: 3,
    score: 0,
    wave: 1,
    combo: 1,
    twinUntil: 0,
    lastHitAt: -10,
    invulnUntil: 0,
    lastShotAt: 0,
    lastEnemyShotAt: 0,
    lastDiveAt: 0,
    waveTransitionUntil: 0,
    hitsSincePowerup: 0,
    powerup: { active: false, x: 0, y: 0, vy: -1.75 },
    diver: {
      active: false,
      dotIdx: -1,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      phase: 0,
    },
    playerBolts: Array.from({ length: MAX_PLAYER_BOLTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: 0,
      twin: false,
    })),
    enemyBolts: Array.from({ length: MAX_ENEMY_BOLTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: 0,
    })),
    sparks: Array.from({ length: MAX_SPARKS }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.4,
      isHot: false,
    })),
  });

  useEffect(() => {
    const g = gameRef.current;
    if (gameMode === 'playing') {
      g.alive.fill(1);
      g.aliveCount = DOT_COUNT;
      g.swayX = 0;
      g.swayDir = 1;
      g.shipX = 0;
      g.lives = 3;
      g.score = 0;
      g.wave = 1;
      g.combo = 1;
      g.twinUntil = 0;
      g.lastHitAt = -10;
      g.invulnUntil = 0;
      g.lastShotAt = 0;
      g.lastEnemyShotAt = 0;
      g.lastDiveAt = 0;
      g.waveTransitionUntil = 0;
      g.hitsSincePowerup = 0;
      g.powerup.active = false;
      g.diver.active = false;
      g.playerBolts.forEach((b) => (b.active = false));
      g.enemyBolts.forEach((b) => (b.active = false));
      g.sparks.forEach((s) => (s.active = false));
      onHudUpdate?.({
        score: 0,
        wave: 1,
        lives: 3,
        remaining: DOT_COUNT,
        combo: 1,
        twinSeconds: 0,
      });
    } else if (gameMode === 'idle') {
      g.alive.fill(1);
      g.aliveCount = DOT_COUNT;
      g.swayX = 0;
      g.powerup.active = false;
      g.diver.active = false;
      g.playerBolts.forEach((b) => (b.active = false));
      g.enemyBolts.forEach((b) => (b.active = false));
    }
  }, [gameMode, gameSessionId, onHudUpdate]);

  useEffect(() => {
    if (gameMode !== 'playing') return undefined;

    const onKeyDown = (e) => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        keysRef.current.fire = true;
      }
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
      if (e.key === ' ' || e.code === 'Space') keysRef.current.fire = false;
    };
    const onPointerDown = (e) => {
      if (e.target?.closest('button, a, input, form')) return;
      firingPointerRef.current = true;
    };
    const onPointerUp = () => {
      firingPointerRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });

    return () => {
      keysRef.current = { left: false, right: false, fire: false };
      firingPointerRef.current = false;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [gameMode]);

  const dotMeta = useMemo(() => {
    return NOID_LOGO_DOTS.map(([nx, ny], idx) => {
      const distFromCenter = Math.hypot(nx, ny);
      const hash = Math.abs(Math.sin(idx * 12.9898 + nx * 78.233) * 43758.5453) % 1;
      return {
        nx,
        ny,
        dist: distFromCenter,
        phase: hash * Math.PI * 2,
      };
    });
  }, []);

  const dotQuadGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1);
    const attr = new THREE.InstancedBufferAttribute(litArray, 1);
    attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aLit', attr);
    return geo;
  }, [litArray]);

  const dotShaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: MINI_DOT_VERTEX_SHADER,
        fragmentShader: MINI_DOT_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  // Synaptic orbital light-threads connecting nearby illuminated mini-dots
  const { filamentGeo, filamentPositions, filamentColors } = useMemo(() => {
    const segCount = neighborPairs.length;
    const pos = new Float32Array(segCount * 6);
    const col = new Float32Array(segCount * 6);
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(pos, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(col, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('color', colAttr);
    return { filamentGeo: geo, filamentPositions: pos, filamentColors: col };
  }, [neighborPairs]);

  const filamentMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const dustGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const dustMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: MINI_DOT_VERTEX_SHADER,
        fragmentShader: MINI_DOT_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  // Add constant aLit=0.55 attribute on dustGeo so it reuses the same luminous mini-dot shader cleanly
  useEffect(() => {
    const dustLit = new Float32Array(ORBIT_DUST_COUNT).fill(0.55);
    const attr = new THREE.InstancedBufferAttribute(dustLit, 1);
    dustGeo.setAttribute('aLit', attr);
  }, [dustGeo]);

  const boltGeo = useMemo(() => new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10), []);
  const playerBoltMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff' }), []);
  const enemyBoltMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ff2424' }), []);
  const sparkGeo = useMemo(() => new THREE.SphereGeometry(0.03, 8, 8), []);
  const sparkMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff' }), []);

  useEffect(() => {
    return () => {
      dotQuadGeo.dispose();
      dotShaderMat.dispose();
      filamentGeo.dispose();
      filamentMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      boltGeo.dispose();
      playerBoltMat.dispose();
      enemyBoltMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
    };
  }, [
    dotQuadGeo,
    dotShaderMat,
    filamentGeo,
    filamentMat,
    dustGeo,
    dustMat,
    boltGeo,
    playerBoltMat,
    enemyBoltMat,
    sparkGeo,
    sparkMat,
  ]);

  const spawnSparks = (wx, wy, wz, count, hot = false) => {
    const g = gameRef.current;
    let spawned = 0;
    for (let i = 0; i < MAX_SPARKS && spawned < count; i++) {
      const s = g.sparks[i];
      if (!s.active) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.2 + Math.random() * 2.9;
        s.active = true;
        s.x = wx;
        s.y = wy;
        s.z = wz;
        s.vx = Math.cos(angle) * speed;
        s.vy = Math.sin(angle) * speed;
        s.vz = (Math.random() - 0.3) * 2.0;
        s.life = 0;
        s.maxLife = 0.28 + Math.random() * 0.28;
        s.isHot = hot || Math.random() > 0.45;
        spawned++;
      }
    }
  };

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const mesh = logoMeshRef.current;
    const group = logoGroupRef.current;
    if (!mesh || !group) return;

    const elapsed = state.clock.getElapsedTime();
    if (mountTimeRef.current === null) mountTimeRef.current = elapsed;
    const age = elapsed - mountTimeRef.current;

    if (burstSignal !== lastBurstRef.current) {
      lastBurstRef.current = burstSignal;
      burstPowerRef.current = 1.0;
      clickWaveRef.current = {
        x: THREE.MathUtils.clamp(smoothLocalCursor.current.x, -0.52, 0.52),
        y: THREE.MathUtils.clamp(smoothLocalCursor.current.y, -0.22, 0.22),
        startTime: elapsed,
      };
    }
    burstPowerRef.current = THREE.MathUtils.lerp(burstPowerRef.current, 0, 0.05);

    const isPlaying = gameMode === 'playing';
    const g = gameRef.current;

    const scrollProgress = scrollRef?.current ?? 0;
    const maxWidthFit = viewport.width * (isMobile ? 0.86 : isPlaying ? 0.44 : 0.68);
    const maxHeightFit = viewport.height * (isMobile ? 0.62 : 0.72);
    // Screen 1 (0): commanding centered NOID logo filling the middle space;
    // Screen 2 (1): compact emblem docked high inside the top stage cleanly above the headline
    const scrollScaleFactor = isPlaying
      ? 1
      : THREE.MathUtils.lerp(1.0, isMobile ? 0.49 : 0.56, scrollProgress);
    const logoScale = Math.min(maxWidthFit, maxHeightFit * 1.9, 6.4) * scrollScaleFactor;
    const quadSize = 0.072 * logoScale;

    const targetBaseY = isPlaying
      ? viewport.height * (isMobile ? 0.14 : 0.13)
      : viewport.height *
        THREE.MathUtils.lerp(
          isMobile ? 0.08 : 0.06,
          isMobile ? 0.388 : 0.345,
          scrollProgress
        );

    const px = pointerRef.current.x;
    const py = pointerRef.current.y;
    const pVel = Math.hypot(px - prevPointerRef.current.x, py - prevPointerRef.current.y);
    prevPointerRef.current.x = px;
    prevPointerRef.current.y = py;
    cursorSpeedRef.current = THREE.MathUtils.lerp(
      cursorSpeedRef.current,
      Math.min(pVel * 14, 1.5),
      0.16
    );

    const playHalfW = viewport.width * (isMobile ? 0.42 : 0.39);
    const shipY = -viewport.height * (isMobile ? 0.24 : 0.25);

    // Track per-dot computed coordinates for synaptic filaments & diver
    const computedX = new Float32Array(DOT_COUNT);
    const computedY = new Float32Array(DOT_COUNT);
    const computedZ = new Float32Array(DOT_COUNT);

    if (isPlaying) {
      const ratioCleared = 1 - g.aliveCount / DOT_COUNT;
      const swaySpeed = (0.48 + g.wave * 0.16 + ratioCleared * 0.95) * (reducedMotion ? 0.4 : 1);
      const maxSway = Math.max(0.35, playHalfW - logoScale * 0.48);
      g.swayX += g.swayDir * swaySpeed * delta;
      if (g.swayX > maxSway) {
        g.swayX = maxSway;
        g.swayDir = -1;
      } else if (g.swayX < -maxSway) {
        g.swayX = -maxSway;
        g.swayDir = 1;
      }

      group.position.x = THREE.MathUtils.lerp(group.position.x, g.swayX, 0.25);
      group.position.y = THREE.MathUtils.lerp(
        group.position.y,
        targetBaseY + Math.sin(elapsed * 2.2) * 0.04,
        0.14
      );
      group.position.z = THREE.MathUtils.lerp(group.position.z, 0, 0.12);
      group.rotation.set(
        THREE.MathUtils.lerp(group.rotation.x, 0.04, 0.12),
        THREE.MathUtils.lerp(group.rotation.y, g.swayDir * 0.04, 0.08),
        THREE.MathUtils.lerp(group.rotation.z, 0, 0.12)
      );

      const keyDir = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
      if (keyDir !== 0) {
        g.shipX += keyDir * (isMobile ? 4.4 : 5.8) * delta;
      } else if (pointerRef.current.active) {
        const targetShipX = px * playHalfW * 1.05;
        g.shipX = THREE.MathUtils.lerp(g.shipX, targetShipX, 0.24);
      }
      g.shipX = THREE.MathUtils.clamp(g.shipX, -playHalfW, playHalfW);

      if (shipGroupRef.current) {
        const invulnBlink = elapsed < g.invulnUntil && Math.floor(elapsed * 18) % 2 === 0;
        shipGroupRef.current.visible = !invulnBlink;
        shipGroupRef.current.position.set(g.shipX, shipY, 0);
        shipGroupRef.current.rotation.z = THREE.MathUtils.clamp(
          (px * playHalfW - g.shipX) * -0.09,
          -0.28,
          0.28
        );
      }
      if (thrusterRef.current) {
        const flicker = 0.75 + Math.sin(elapsed * 45) * 0.35;
        thrusterRef.current.scale.set(1, flicker, 1);
      }

      const hasTwin = elapsed < g.twinUntil;
      const rapidBoost = keysRef.current.fire || firingPointerRef.current;
      const fireCooldown = rapidBoost ? 0.14 : 0.25;
      if (elapsed - g.lastShotAt >= fireCooldown && elapsed > g.waveTransitionUntil) {
        const offsets = hasTwin ? [-0.11, 0.11] : [0];
        let fired = false;
        for (const ox of offsets) {
          for (let b = 0; b < MAX_PLAYER_BOLTS; b++) {
            if (!g.playerBolts[b].active) {
              g.playerBolts[b].active = true;
              g.playerBolts[b].x = g.shipX + ox;
              g.playerBolts[b].y = shipY + 0.24;
              g.playerBolts[b].vy = 7.6;
              g.playerBolts[b].twin = hasTwin;
              fired = true;
              break;
            }
          }
        }
        if (fired) {
          g.lastShotAt = elapsed;
          retroSfx.playShoot();
        }
      }

      // Enemy NOID bolt fire
      const enemyCooldown = Math.max(0.45, 1.35 - g.wave * 0.14);
      if (
        elapsed - g.lastEnemyShotAt >= enemyCooldown &&
        g.aliveCount > 0 &&
        elapsed > g.waveTransitionUntil
      ) {
        const pickOffset = Math.floor(Math.random() * DOT_COUNT);
        for (let k = 0; k < DOT_COUNT; k++) {
          const idx = (pickOffset + k) % DOT_COUNT;
          if (g.alive[idx]) {
            for (let eb = 0; eb < MAX_ENEMY_BOLTS; eb++) {
              if (!g.enemyBolts[eb].active) {
                g.enemyBolts[eb].active = true;
                g.enemyBolts[eb].x = group.position.x + dotMeta[idx].nx * logoScale;
                g.enemyBolts[eb].y = group.position.y + dotMeta[idx].ny * logoScale;
                g.enemyBolts[eb].vy = -(2.9 + Math.min(g.wave * 0.35, 2.2));
                g.lastEnemyShotAt = elapsed;
                break;
              }
            }
            break;
          }
        }
      }

      // Galaga-style diving mini-dot hunter every ~4.5s
      if (
        !g.diver.active &&
        g.aliveCount > 6 &&
        elapsed - g.lastDiveAt > Math.max(3.0, 5.2 - g.wave * 0.4) &&
        elapsed > g.waveTransitionUntil
      ) {
        const pickOffset = Math.floor(Math.random() * DOT_COUNT);
        for (let k = 0; k < DOT_COUNT; k++) {
          const idx = (pickOffset + k) % DOT_COUNT;
          if (g.alive[idx]) {
            g.diver.active = true;
            g.diver.dotIdx = idx;
            g.diver.x = group.position.x + dotMeta[idx].nx * logoScale;
            g.diver.y = group.position.y + dotMeta[idx].ny * logoScale;
            g.diver.vy = -(2.25 + Math.min(g.wave * 0.25, 1.4));
            g.diver.vx = (g.shipX - g.diver.x) * 0.45;
            g.diver.phase = elapsed;
            g.lastDiveAt = elapsed;
            break;
          }
        }
      }

      let hudDirty = false;
      if (g.diver.active) {
        g.diver.y += g.diver.vy * delta;
        g.diver.x += (g.diver.vx + Math.sin((elapsed - g.diver.phase) * 7.5) * 1.45) * delta;
        g.diver.x = THREE.MathUtils.clamp(g.diver.x, -playHalfW, playHalfW);

        // Diver collides with player ship
        if (
          elapsed >= g.invulnUntil &&
          Math.abs(g.diver.x - g.shipX) < 0.26 &&
          Math.abs(g.diver.y - shipY) < 0.24
        ) {
          g.diver.active = false;
          g.alive[g.diver.dotIdx] = 0;
          g.aliveCount--;
          g.lives -= 1;
          g.combo = 1;
          g.invulnUntil = elapsed + 1.4;
          hudDirty = true;
          retroSfx.playPlayerHit();
          spawnSparks(g.shipX, shipY, 0.1, 16, true);
          if (g.lives <= 0) {
            onGameOver?.(g.score, g.wave);
          }
        } else if (g.diver.y < -viewport.height * 0.54) {
          // Missed diver smoothly rejoins formation
          g.diver.active = false;
        }
      }

      // Advance twin-laser power-up orb
      if (g.powerup.active) {
        g.powerup.y += g.powerup.vy * delta;
        if (
          Math.abs(g.powerup.x - g.shipX) < 0.3 &&
          Math.abs(g.powerup.y - shipY) < 0.26
        ) {
          g.powerup.active = false;
          g.twinUntil = elapsed + 8.5;
          g.score += 500;
          hudDirty = true;
          retroSfx.playWaveClear();
          spawnSparks(g.shipX, shipY + 0.1, 0.08, 12, true);
        } else if (g.powerup.y < -viewport.height * 0.55) {
          g.powerup.active = false;
        }
      }

      if (powerupRef.current) {
        powerupRef.current.visible = g.powerup.active;
        if (g.powerup.active) {
          powerupRef.current.position.set(g.powerup.x, g.powerup.y, 0.06);
          powerupRef.current.rotation.z = elapsed * 3.5;
          powerupRef.current.rotation.y = elapsed * 2.5;
        }
      }

      const hitRadius = Math.max(0.025 * logoScale, 0.105);
      for (let b = 0; b < MAX_PLAYER_BOLTS; b++) {
        const bolt = g.playerBolts[b];
        if (!bolt.active) continue;
        bolt.y += bolt.vy * delta;
        if (bolt.y > viewport.height * 0.56) {
          bolt.active = false;
          continue;
        }

        // Check hit on swooping diver first (+300 bonus)
        if (
          g.diver.active &&
          Math.abs(bolt.x - g.diver.x) < hitRadius * 1.4 &&
          Math.abs(bolt.y - g.diver.y) < hitRadius * 1.4
        ) {
          bolt.active = false;
          g.alive[g.diver.dotIdx] = 0;
          g.aliveCount--;
          g.diver.active = false;
          g.combo = Math.min(g.combo + 1, 8);
          g.lastHitAt = elapsed;
          g.score += 300 * g.combo;
          hudDirty = true;
          retroSfx.playHit();
          spawnSparks(g.diver.x, g.diver.y, 0.1, 14, true);
          continue;
        }

        for (let i = 0; i < DOT_COUNT; i++) {
          if (!g.alive[i]) continue;
          const vx = group.position.x + dotMeta[i].nx * logoScale;
          const vy = group.position.y + dotMeta[i].ny * logoScale;
          if (Math.abs(bolt.x - vx) < hitRadius && Math.abs(bolt.y - vy) < hitRadius) {
            bolt.active = false;
            g.alive[i] = 0;
            g.aliveCount--;
            g.hitsSincePowerup++;
            g.combo = elapsed - g.lastHitAt < 0.75 ? Math.min(g.combo + 1, 8) : 1;
            g.lastHitAt = elapsed;
            g.score += 100 * g.combo;
            hudDirty = true;
            retroSfx.playHit();
            spawnSparks(vx, vy, 0.08, 7, true);

            // Flash neighboring surviving mini-dots on impact
            for (const nb of neighborAdj[i]) {
              dotTrailRef.current[nb] = 1.0;
            }

            // Spawn Twin Laser orb every 24 hits
            if (g.hitsSincePowerup >= 24 && !g.powerup.active) {
              g.hitsSincePowerup = 0;
              g.powerup.active = true;
              g.powerup.x = vx;
              g.powerup.y = vy;
            }
            break;
          }
        }
      }

      if (g.aliveCount === 0) {
        g.wave += 1;
        g.score += 1000;
        g.alive.fill(1);
        g.aliveCount = DOT_COUNT;
        g.diver.active = false;
        g.waveTransitionUntil = elapsed + 0.75;
        burstPowerRef.current = 1.0;
        hudDirty = true;
        retroSfx.playWaveClear();
      }

      const shipHitW = 0.24;
      const shipHitH = 0.2;
      for (let eb = 0; eb < MAX_ENEMY_BOLTS; eb++) {
        const bolt = g.enemyBolts[eb];
        if (!bolt.active) continue;
        bolt.y += bolt.vy * delta;
        if (bolt.y < -viewport.height * 0.55) {
          bolt.active = false;
          continue;
        }
        if (
          elapsed >= g.invulnUntil &&
          Math.abs(bolt.x - g.shipX) < shipHitW &&
          Math.abs(bolt.y - shipY) < shipHitH
        ) {
          bolt.active = false;
          g.lives -= 1;
          g.combo = 1;
          g.invulnUntil = elapsed + 1.4;
          hudDirty = true;
          retroSfx.playPlayerHit();
          spawnSparks(g.shipX, shipY, 0.1, 14, true);
          if (g.lives <= 0) {
            onGameOver?.(g.score, g.wave);
          }
        }
      }

      const twinSeconds = Math.max(0, Math.ceil(g.twinUntil - elapsed));
      if (hudDirty || twinSeconds > 0) {
        onHudUpdate?.({
          score: g.score,
          wave: g.wave,
          lives: g.lives,
          remaining: g.aliveCount,
          combo: g.combo,
          twinSeconds,
        });
      }
    } else {
      if (shipGroupRef.current) shipGroupRef.current.visible = false;
      if (powerupRef.current) powerupRef.current.visible = false;

      if (reducedMotion) {
        group.position.set(0, targetBaseY, 0);
        group.rotation.set(0, 0, 0);
      } else {
        const floatY = Math.sin(elapsed * 0.95) * 0.055;
        group.position.x = THREE.MathUtils.lerp(group.position.x, px * 0.24, 0.08);
        group.position.y = THREE.MathUtils.lerp(
          group.position.y,
          targetBaseY + floatY + py * 0.14,
          0.08
        );
        group.position.z = THREE.MathUtils.lerp(
          group.position.z,
          burstPowerRef.current * 0.38,
          0.08
        );

        const scrollTilt = Math.sin(scrollProgress * Math.PI) * 0.42;
        group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, px * 0.28 + scrollTilt, 0.08);
        group.rotation.x = THREE.MathUtils.lerp(
          group.rotation.x,
          -py * 0.2 - scrollProgress * 0.1,
          0.08
        );
        group.rotation.z = THREE.MathUtils.lerp(
          group.rotation.z,
          Math.sin(elapsed * 0.5) * 0.012 - px * 0.032,
          0.06
        );
      }
    }

    // Raycast cursor into logo plane for 1:1 mouse-steered epicenter
    pointerNdc.set(px, py);
    raycaster.setFromCamera(pointerNdc, state.camera);
    logoPlane.setFromNormalAndCoplanarPoint(
      new THREE.Vector3(0, 0, 1).applyQuaternion(group.quaternion),
      group.position
    );
    if (pointerRef.current.active && raycaster.ray.intersectPlane(logoPlane, hitPoint)) {
      group.worldToLocal(hitPoint);
      const clampedX = THREE.MathUtils.clamp(hitPoint.x / logoScale, -0.58, 0.58);
      const clampedY = THREE.MathUtils.clamp(hitPoint.y / logoScale, -0.26, 0.26);
      smoothLocalCursor.current.lerp(new THREE.Vector2(clampedX, clampedY), 0.28);
    } else if (!pointerRef.current.active) {
      smoothLocalCursor.current.lerp(new THREE.Vector2(0, 0), 0.06);
    }

    const cursorLocalX = smoothLocalCursor.current.x;
    const cursorLocalY = smoothLocalCursor.current.y;
    const activePointer = pointerRef.current.active;
    const cw = clickWaveRef.current;
    const clickAge = elapsed - cw.startTime;
    const trailDecay = Math.exp(-delta * 2.1);

    const aLitAttr = dotQuadGeo.getAttribute('aLit');

    const transitionWave =
      !isPlaying && !reducedMotion ? Math.sin(scrollProgress * Math.PI) : 0;

    for (let i = 0; i < DOT_COUNT; i++) {
      if (isPlaying && !g.alive[i]) {
        dummy.position.set(0, 0, -999);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        litArray[i] = 0;
        continue;
      }

      const d = dotMeta[i];
      const enterDelay = d.dist * 0.5;
      const enterT = reducedMotion
        ? 1
        : THREE.MathUtils.clamp((age - enterDelay) / 0.6, 0, 1);
      const easeOut = 1 - Math.pow(1 - enterT, 3);

      const dx = d.nx - cursorLocalX;
      const dy = d.ny - cursorLocalY;
      const cursorDist = Math.hypot(dx, dy);

      let targetLit = 0;
      if (!isPlaying) {
        if (reducedMotion) {
          targetLit = Math.max(0, 1 - cursorDist / 0.34);
        } else {
          const ringRadius = (elapsed * 0.36) % 0.68;
          const ringBand = Math.exp(-Math.pow((cursorDist - ringRadius) / 0.085, 2));
          const ringRadius2 = (elapsed * 0.36 + 0.34) % 0.68;
          const ringBand2 =
            Math.exp(-Math.pow((cursorDist - ringRadius2) / 0.085, 2)) * 0.72;

          const hotspot = activePointer
            ? Math.exp(-Math.pow(cursorDist / 0.135, 2)) * 1.0
            : Math.exp(-Math.pow(cursorDist / 0.1, 2)) * 0.45;

          let clickRing = 0;
          if (clickAge >= 0 && clickAge < 1.3) {
            const cDist = Math.hypot(d.nx - cw.x, d.ny - cw.y);
            const cRadius = clickAge * 0.72;
            clickRing =
              Math.exp(-Math.pow((cDist - cRadius) / 0.08, 2)) *
              (1 - clickAge / 1.3) *
              1.25;
          }

          const instantLit = THREE.MathUtils.clamp(
            Math.max(ringBand, ringBand2, hotspot) + clickRing + transitionWave * 0.85,
            0,
            1
          );
          dotTrailRef.current[i] = Math.max(
            dotTrailRef.current[i] * trailDecay,
            instantLit
          );
          targetLit = dotTrailRef.current[i];
        }
      } else {
        dotTrailRef.current[i] *= Math.exp(-delta * 4.5);
        targetLit = THREE.MathUtils.clamp(
          0.82 + Math.sin(elapsed * 4.5 + d.nx * 8.0) * 0.14 + dotTrailRef.current[i] * 0.35,
          0,
          1
        );
      }

      litArray[i] = targetLit;

      let x = d.nx * logoScale;
      let y = d.ny * logoScale;
      let z = (1 - easeOut) * -2.8;

      if (isPlaying && g.diver.active && g.diver.dotIdx === i) {
        // Position swooping diver in local logo group coordinates
        x = g.diver.x - group.position.x;
        y = g.diver.y - group.position.y;
        z = 0.25;
        litArray[i] = 1.0;
      } else if (!isPlaying && !reducedMotion) {
        // #2 Constellation Scatter & Re-Assemble Morph during Screen 1 <-> Screen 2 transition
        if (transitionWave > 0.005) {
          const scatterAngle = d.phase * 1.4 + scrollProgress * 2.5;
          const scatterRadius = transitionWave * 0.16 * logoScale * (0.4 + d.dist);
          x += Math.cos(scatterAngle) * scatterRadius;
          y += Math.sin(scatterAngle) * scatterRadius;
          z += Math.sin(d.phase * 3.1) * 0.65 * transitionWave;
        }

        // Subtle ferrofluid magnetic lift toward the cursor
        const magPull = activePointer ? Math.exp(-Math.pow(cursorDist / 0.18, 2)) : 0;
        const cosmicZ =
          Math.sin(elapsed * 2.0 + d.nx * 6.5 + d.ny * 4.5 + d.phase * 0.25) * 0.032;
        z += cosmicZ + targetLit * 0.18 + magPull * 0.18;
      }

      computedX[i] = x;
      computedY[i] = y;
      computedZ[i] = z;

      const sizeScale =
        quadSize * easeOut * (1 + (isPlaying ? 0.1 : targetLit * 0.26));
      dummy.position.set(x, y, z);
      dummy.scale.set(sizeScale, sizeScale, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
    aLitAttr.needsUpdate = true;

    // Update synaptic luminous constellation threads between nearby lit mini-dots
    if (filamentsRef.current) {
      const showThreads = !isPlaying && !reducedMotion;
      filamentsRef.current.visible = showThreads;
      if (showThreads) {
        for (let p = 0; p < neighborPairs.length; p++) {
          const [i, j] = neighborPairs[p];
          const pairLit = Math.min(litArray[i], litArray[j]);
          const intensity = Math.max(0, (pairLit - 0.32) / 0.68);
          const p6 = p * 6;
          if (intensity <= 0.01) {
            filamentPositions[p6] = 0;
            filamentPositions[p6 + 1] = 0;
            filamentPositions[p6 + 2] = -999;
            filamentPositions[p6 + 3] = 0;
            filamentPositions[p6 + 4] = 0;
            filamentPositions[p6 + 5] = -999;
            filamentColors[p6] = 0;
            filamentColors[p6 + 1] = 0;
            filamentColors[p6 + 2] = 0;
            filamentColors[p6 + 3] = 0;
            filamentColors[p6 + 4] = 0;
            filamentColors[p6 + 5] = 0;
          } else {
            filamentPositions[p6] = computedX[i];
            filamentPositions[p6 + 1] = computedY[i];
            filamentPositions[p6 + 2] = computedZ[i];
            filamentPositions[p6 + 3] = computedX[j];
            filamentPositions[p6 + 4] = computedY[j];
            filamentPositions[p6 + 5] = computedZ[j];
            const cR = intensity * 0.95;
            const cG = intensity * 0.12;
            const cB = intensity * 0.14;
            filamentColors[p6] = cR;
            filamentColors[p6 + 1] = cG;
            filamentColors[p6 + 2] = cB;
            filamentColors[p6 + 3] = cR;
            filamentColors[p6 + 4] = cG;
            filamentColors[p6 + 5] = cB;
          }
        }
        filamentGeo.getAttribute('position').needsUpdate = true;
        filamentGeo.getAttribute('color').needsUpdate = true;
      }
    }

    // Update orbital micro-dust particles around the NOID constellation
    if (dustMeshRef.current) {
      const swirl = cursorSpeedRef.current * 0.45;
      for (let i = 0; i < ORBIT_DUST_COUNT; i++) {
        const dm = dustMeta[i];
        const a = reducedMotion ? dm.angle : dm.angle + elapsed * dm.speed + swirl * 0.25;
        const dx = Math.cos(a) * dm.rx * logoScale;
        const dy = Math.sin(a) * dm.ry * logoScale;
        const dz = dm.zOff + (reducedMotion ? 0 : Math.sin(elapsed * 1.4 + dm.phase) * 0.08);
        const s = dm.size * logoScale * (0.7 + 0.3 * Math.sin(elapsed * 2.2 + dm.phase));
        dummy.position.set(dx, dy, dz);
        dummy.scale.set(s, s, 1);
        dummy.updateMatrix();
        dustMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      dustMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (playerBoltsRef.current) {
      for (let b = 0; b < MAX_PLAYER_BOLTS; b++) {
        const bolt = g.playerBolts[b];
        if (!bolt.active) {
          dummy.position.set(0, 0, -999);
          dummy.scale.set(0, 0, 0);
        } else {
          dummy.position.set(bolt.x, bolt.y, 0.05);
          dummy.scale.set(bolt.twin ? 1.15 : 1, 1, 1);
        }
        dummy.updateMatrix();
        playerBoltsRef.current.setMatrixAt(b, dummy.matrix);
      }
      playerBoltsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (enemyBoltsRef.current) {
      for (let eb = 0; eb < MAX_ENEMY_BOLTS; eb++) {
        const bolt = g.enemyBolts[eb];
        if (!bolt.active) {
          dummy.position.set(0, 0, -999);
          dummy.scale.set(0, 0, 0);
        } else {
          dummy.position.set(bolt.x, bolt.y, 0.05);
          dummy.scale.set(1.2, 0.85, 1);
        }
        dummy.updateMatrix();
        enemyBoltsRef.current.setMatrixAt(eb, dummy.matrix);
      }
      enemyBoltsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (sparksRef.current) {
      for (let s = 0; s < MAX_SPARKS; s++) {
        const sp = g.sparks[s];
        if (!sp.active) {
          dummy.position.set(0, 0, -999);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          sparksRef.current.setMatrixAt(s, dummy.matrix);
          continue;
        }
        sp.life += delta;
        if (sp.life >= sp.maxLife) {
          sp.active = false;
          dummy.position.set(0, 0, -999);
          dummy.scale.set(0, 0, 0);
        } else {
          sp.x += sp.vx * delta;
          sp.y += sp.vy * delta;
          sp.z += sp.vz * delta;
          const fade = 1 - sp.life / sp.maxLife;
          dummy.position.set(sp.x, sp.y, sp.z);
          dummy.scale.set(fade, fade, fade);
          color.set(sp.isHot ? '#ffaa44' : '#ff1a1a');
          sparksRef.current.setColorAt(s, color);
        }
        dummy.updateMatrix();
        sparksRef.current.setMatrixAt(s, dummy.matrix);
      }
      sparksRef.current.instanceMatrix.needsUpdate = true;
      if (sparksRef.current.instanceColor) sparksRef.current.instanceColor.needsUpdate = true;
    }
  });

  const shipDotRadius = isMobile ? 0.025 : 0.03;
  const shipStep = isMobile ? 0.058 : 0.068;

  return (
    <>
      <group ref={logoGroupRef} position={[0, 1.2, 0]}>
        <instancedMesh
          ref={logoMeshRef}
          args={[dotQuadGeo, dotShaderMat, DOT_COUNT]}
          frustumCulled={false}
        />
        <lineSegments
          ref={filamentsRef}
          geometry={filamentGeo}
          material={filamentMat}
          frustumCulled={false}
        />
        <instancedMesh
          ref={dustMeshRef}
          args={[dustGeo, dustMat, ORBIT_DUST_COUNT]}
          frustumCulled={false}
        />
        <pointLight
          color="#ff1a1a"
          intensity={isMobile ? 2.0 : 3.0}
          distance={8}
          decay={2}
          position={[0, 0, -1.1]}
        />
      </group>

      {/* Sleek mini-dot starfighter */}
      <group ref={shipGroupRef} visible={false}>
        {PLAYER_SHIP_NODES.map(([vx, vy, c], idx) => (
          <mesh key={idx} position={[vx * shipStep, vy * shipStep, 0]}>
            <sphereGeometry args={[shipDotRadius, 12, 12]} />
            <meshBasicMaterial color={c === 1 ? '#ff1a1a' : '#f5f5f5'} />
          </mesh>
        ))}
        <mesh ref={thrusterRef} position={[0, -2.5 * shipStep, 0]}>
          <sphereGeometry args={[shipDotRadius * 1.15, 10, 10]} />
          <meshBasicMaterial color="#ff9933" />
        </mesh>
      </group>

      {/* Twin-laser power-up orb */}
      <mesh ref={powerupRef} visible={false}>
        <octahedronGeometry args={[0.095, 0]} />
        <meshBasicMaterial color="#ffaa44" wireframe />
      </mesh>

      <instancedMesh
        ref={playerBoltsRef}
        args={[boltGeo, playerBoltMat, MAX_PLAYER_BOLTS]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={enemyBoltsRef}
        args={[boltGeo, enemyBoltMat, MAX_ENEMY_BOLTS]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={sparksRef}
        args={[sparkGeo, sparkMat, MAX_SPARKS]}
        frustumCulled={false}
      />
    </>
  );
}
