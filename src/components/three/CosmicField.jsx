import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReducedMotion;
  uniform float uBurst;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vec3 pos = position;
    if (uReducedMotion < 0.5) {
      pos.z += uBurst * 1.25;
    }
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = uReducedMotion > 0.5
      ? 0.82
      : 0.48 + 0.52 * sin(uTime * 1.8 + aPhase);
    vAlpha = twinkle;
    gl_PointSize = aSize * uPixelRatio * (18.0 / max(1.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float glow = exp(-d * 3.0);
    gl_FragColor = vec4(vColor, vAlpha * glow);
  }
`;

const PIXEL_BAND_VERTEX_SHADER = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uPixelRatio;
  uniform float uReducedMotion;
  uniform float uBurst;
  uniform float uCenterY;
  varying float vEnergy;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    vec2 cursorWorld = vec2(uPointer.x * 6.5, uPointer.y * 2.8 + uCenterY);
    float dist = distance(pos.xy, cursorWorld);

    float wave = 0.0;
    if (uReducedMotion < 0.5) {
      wave = sin(pos.x * 1.2 - uTime * 1.3 + pos.y * 1.5) * 0.5 + 0.5;
    }

    float rippleRadius = 2.5 + uBurst * 2.8;
    float cursorProximity = smoothstep(rippleRadius, 0.0, dist);
    float ringWave = smoothstep(0.55, 0.0, abs(dist - mod(uTime * 2.2, 5.2)));

    float bandEnvelope = exp(-pow((pos.y - uCenterY) * 0.68, 2.0));
    float energy = clamp(
      bandEnvelope * (0.14 + wave * 0.24) + cursorProximity * 0.84 + ringWave * 0.18 * bandEnvelope + uBurst * 0.55,
      0.0,
      1.0
    );

    vEnergy = energy;
    vAlpha = clamp(bandEnvelope * 0.5 + cursorProximity * 0.9, 0.03, 0.95);

    if (uReducedMotion < 0.5) {
      pos.z += cursorProximity * 0.85 + sin(uTime * 1.6 + aSeed * 6.28) * 0.08;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float baseSize = 2.6 + energy * 4.8;
    gl_PointSize = baseSize * uPixelRatio * (10.0 / max(1.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const PIXEL_BAND_FRAGMENT_SHADER = /* glsl */ `
  varying float vEnergy;
  varying float vAlpha;

  void main() {
    // Luminous circular mini-dot cell
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float dotShape = (1.0 - smoothstep(0.32, 0.55, d)) + exp(-d * 3.4) * 0.45;

    vec3 darkCrimson = vec3(0.16, 0.015, 0.02);
    vec3 brandRed = vec3(1.0, 0.1, 0.09);
    vec3 hotCore = vec3(1.0, 0.62, 0.52);

    vec3 col = mix(darkCrimson, brandRed, smoothstep(0.1, 0.65, vEnergy));
    col = mix(col, hotCore, smoothstep(0.76, 1.0, vEnergy));

    gl_FragColor = vec4(col, vAlpha * dotShape);
  }
`;

export default function CosmicField({
  pointerRef,
  scrollRef,
  isMobile,
  reducedMotion,
  burstSignal = 0,
  gameMode = 'idle',
}) {
  const starsRef = useRef(null);
  const bandRef = useRef(null);
  const orbitRingRef = useRef(null);
  const fragmentsRef = useRef(null);
  const burstRef = useRef(0);
  const lastBurstRef = useRef(0);
  const { viewport } = useThree();

  const centerY = viewport.height * (isMobile ? 0.285 : 0.27);
  const starCount = isMobile ? 620 : 1500;
  const fragmentCount = isMobile ? 12 : 22;

  const starGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const phases = new Float32Array(starCount);
    const colors = new Float32Array(starCount * 3);

    const palette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#c4c4cc'),
      new THREE.Color('#6b6c75'),
      new THREE.Color('#ff2424'),
      new THREE.Color('#800b10'),
    ];

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 34;
      positions[i3 + 1] = (Math.random() - 0.5) * 24;
      positions[i3 + 2] = -2.2 - Math.random() * 26;

      sizes[i] = 1.2 + Math.random() * 2.5;
      phases[i] = Math.random() * Math.PI * 2;

      const pick = Math.random();
      const c =
        pick > 0.87
          ? palette[3]
          : pick > 0.77
            ? palette[4]
            : pick > 0.45
              ? palette[1]
              : pick > 0.18
                ? palette[2]
                : palette[0];

      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [starCount]);

  const starMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uReducedMotion: { value: reducedMotion ? 1 : 0 },
        uBurst: { value: 0 },
      },
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });
  }, [reducedMotion]);

  const bandGeo = useMemo(() => {
    const cols = isMobile ? 34 : 62;
    const rows = isMobile ? 11 : 16;
    const total = cols * rows;
    const positions = new Float32Array(total * 3);
    const seeds = new Float32Array(total);

    const width = isMobile ? 9.0 : 16.0;
    const height = isMobile ? 2.8 : 4.0;

    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1) - 0.5;
        const v = r / (rows - 1) - 0.5;
        const edgeNoise = Math.abs(v) > 0.34 && Math.random() > 0.55 ? 999 : 0;
        positions[idx * 3] = u * width;
        positions[idx * 3 + 1] = v * height + centerY + edgeNoise;
        positions[idx * 3 + 2] = -3.8 - Math.abs(u) * 1.4;
        seeds[idx] = Math.random();
        idx++;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    return geo;
  }, [isMobile, centerY]);

  const bandMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uReducedMotion: { value: reducedMotion ? 1 : 0 },
        uBurst: { value: 0 },
        uCenterY: { value: centerY },
      },
      vertexShader: PIXEL_BAND_VERTEX_SHADER,
      fragmentShader: PIXEL_BAND_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, [reducedMotion, centerY]);

  // Subtle retro orbital trajectory ring around the NOID universe
  const orbitGeo = useMemo(() => {
    const pts = [];
    const segs = 96;
    const rx = isMobile ? 2.4 : 4.5;
    const ry = isMobile ? 0.72 : 1.15;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * ry, 0));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [isMobile]);

  const fragments = useMemo(() => {
    return Array.from({ length: fragmentCount }, (_, i) => ({
      id: i,
      position: [
        (Math.random() - 0.5) * (isMobile ? 6.5 : 13.5),
        (Math.random() - 0.5) * (isMobile ? 6.0 : 8.0),
        -1.5 - Math.random() * 8,
      ],
      scale: 0.055 + Math.random() * 0.12,
      speed: 0.28 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      isRed: i % 3 === 0,
    }));
  }, [fragmentCount, isMobile]);

  useEffect(() => {
    return () => {
      starGeo.dispose();
      starMat.dispose();
      bandGeo.dispose();
      bandMat.dispose();
      orbitGeo.dispose();
    };
  }, [starGeo, starMat, bandGeo, bandMat, orbitGeo]);

  const speedMult = gameMode === 'playing' ? 1.85 : 1.0;

  useFrame((state) => {
    const elapsed = state.clock.getElapsedTime();
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    if (burstSignal !== lastBurstRef.current) {
      lastBurstRef.current = burstSignal;
      burstRef.current = 1.0;
    }
    burstRef.current = THREE.MathUtils.lerp(burstRef.current, 0, 0.045);

    starMat.uniforms.uTime.value = elapsed * speedMult;
    starMat.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
    starMat.uniforms.uBurst.value = burstRef.current;

    bandMat.uniforms.uTime.value = elapsed * speedMult;
    bandMat.uniforms.uPointer.value.set(px, py);
    bandMat.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
    bandMat.uniforms.uBurst.value = burstRef.current;
    const p = scrollRef?.current ?? 0;
    bandMat.uniforms.uCenterY.value =
      gameMode === 'playing'
        ? viewport.height * (isMobile ? 0.14 : 0.13)
        : viewport.height *
          THREE.MathUtils.lerp(
            isMobile ? 0.08 : 0.06,
            isMobile ? 0.365 : 0.345,
            p
          );

    if (starsRef.current && !reducedMotion) {
      starsRef.current.position.x = THREE.MathUtils.lerp(
        starsRef.current.position.x,
        -px * 0.8,
        0.05
      );
      starsRef.current.position.y = THREE.MathUtils.lerp(
        starsRef.current.position.y,
        -py * 0.6 + p * 1.35,
        0.06
      );
      starsRef.current.rotation.z = elapsed * 0.014 + p * 0.12;
    }

    if (orbitRingRef.current && !reducedMotion) {
      orbitRingRef.current.rotation.x = THREE.MathUtils.lerp(
        orbitRingRef.current.rotation.x,
        0.38 - py * 0.14,
        0.06
      );
      orbitRingRef.current.rotation.y = THREE.MathUtils.lerp(
        orbitRingRef.current.rotation.y,
        px * 0.18,
        0.06
      );
      orbitRingRef.current.rotation.z = -0.14 + Math.sin(elapsed * 0.35) * 0.03;
    }

    if (fragmentsRef.current && !reducedMotion) {
      fragmentsRef.current.children.forEach((child, idx) => {
        const meta = fragments[idx];
        if (!meta) return;
        child.rotation.x = elapsed * meta.speed * 0.75 + meta.phase;
        child.rotation.y = elapsed * meta.speed + meta.phase;
        child.position.y =
          meta.position[1] + Math.sin(elapsed * meta.speed + meta.phase) * 0.25;
        child.position.x = meta.position[0] - px * (0.22 + (idx % 4) * 0.08);
      });
    }
  });

  return (
    <group>
      <points ref={starsRef} geometry={starGeo} material={starMat} frustumCulled={false} />
      <points ref={bandRef} geometry={bandGeo} material={bandMat} frustumCulled={false} />

      {/* Subtle orbital trajectory ring around the logo */}
      <lineLoop
        ref={orbitRingRef}
        geometry={orbitGeo}
        position={[0, centerY, -1.6]}
      >
        <lineBasicMaterial color="#ff1a1a" transparent opacity={0.18} />
      </lineLoop>

      {/* Distant glowing red planet horizon arc at the base of the spaceframe (Frame 170 homage) */}
      <mesh position={[0, -viewport.height * 0.92, -9]} scale={isMobile ? 1.1 : 1.75}>
        <sphereGeometry args={[3.4, 48, 32]} />
        <meshBasicMaterial color="#2a0305" transparent opacity={0.65} />
      </mesh>
      <mesh position={[0, -viewport.height * 0.92, -9.05]} scale={isMobile ? 1.12 : 1.78}>
        <sphereGeometry args={[3.4, 32, 20]} />
        <meshBasicMaterial color="#ff1a1a" wireframe transparent opacity={0.07} />
      </mesh>

      <group ref={fragmentsRef}>
        {fragments.map((frag) => (
          <mesh key={frag.id} position={frag.position} scale={frag.scale}>
            {frag.id % 2 === 0 ? (
              <boxGeometry args={[1, 1, 1]} />
            ) : (
              <octahedronGeometry args={[0.85, 0]} />
            )}
            <meshBasicMaterial
              color={frag.isRed ? '#ff1a1a' : '#52525b'}
              wireframe={frag.id % 4 !== 0}
              transparent
              opacity={frag.isRed ? 0.6 : 0.35}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
