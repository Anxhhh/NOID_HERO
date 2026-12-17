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
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float twinkle = uReducedMotion > 0.5
      ? 0.82
      : 0.46 + 0.54 * sin(uTime * 1.8 + aPhase);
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
  uniform float uScrollProgress;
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

    // Tighten vertical spread on Screen 2 so red band dots stay strictly around the top NOID logo
    float spread = mix(0.68, 2.05, uScrollProgress);
    float bandEnvelope = exp(-pow((pos.y - uCenterY) * spread, 2.0));
    float energy = clamp(
      bandEnvelope * (0.14 + wave * 0.24) + cursorProximity * 0.84 * bandEnvelope + ringWave * 0.18 * bandEnvelope + uBurst * 0.55 * bandEnvelope,
      0.0,
      1.0
    );

    vEnergy = energy;
    float screenFade = mix(1.0, 0.45, uScrollProgress);
    vAlpha = clamp((bandEnvelope * 0.5 + cursorProximity * 0.85 * bandEnvelope) * screenFade, 0.0, 0.95);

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

const PLANET_RIM_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const PLANET_RIM_FRAGMENT_SHADER = /* glsl */ `
  uniform float uPulse;
  uniform float uEclipse;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float fresnel = pow(1.0 - clamp(dot(vNormal, vViewDir), 0.0, 1.0), 3.0 - uEclipse * 0.5);
    vec3 rimCol = mix(vec3(0.55, 0.03, 0.05), vec3(1.0, 0.22, 0.16), fresnel);
    float alpha = fresnel * (0.42 + uPulse * 0.16 + uEclipse * 0.24);
    gl_FragColor = vec4(rimCol, alpha);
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
  const planetGroupRef = useRef(null);
  const planetWireRef = useRef(null);
  const planetPointsRef = useRef(null);
  const planetRing1Ref = useRef(null);
  const planetRing2Ref = useRef(null);
  const planetRing1TiltRef = useRef(null);
  const planetRing2TiltRef = useRef(null);
  const moon1Ref = useRef(null);
  const moon2Ref = useRef(null);
  const fragmentsRef = useRef(null);
  const fgDebrisRef = useRef(null);
  const meteorRef = useRef(null);
  const burstRef = useRef(0);
  const lastBurstRef = useRef(0);
  const { viewport } = useThree();

  const centerY = viewport.height * (isMobile ? 0.285 : 0.27);
  const starCount = isMobile ? 650 : 1550;
  const fragmentCount = isMobile ? 10 : 20;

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
        uScrollProgress: { value: 0 },
      },
      vertexShader: PIXEL_BAND_VERTEX_SHADER,
      fragmentShader: PIXEL_BAND_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, [reducedMotion, centerY]);

  // Subtle orbital trajectory ring around the NOID logo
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

  // Dotted latitude/longitude surface particles on the rotating universe globe
  const planetDotsGeo = useMemo(() => {
    const pts = [];
    const latSteps = isMobile ? 16 : 22;
    const lonSteps = isMobile ? 28 : 42;
    const radius = 3.44;
    for (let lat = 1; lat < latSteps; lat++) {
      const phi = (lat / latSteps) * Math.PI;
      for (let lon = 0; lon < lonSteps; lon++) {
        const theta = (lon / lonSteps) * Math.PI * 2;
        pts.push(
          radius * Math.sin(phi) * Math.cos(theta),
          radius * Math.cos(phi),
          radius * Math.sin(phi) * Math.sin(theta)
        );
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, [isMobile]);

  const planetRimMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uPulse: { value: 0 },
          uEclipse: { value: 0 },
        },
        vertexShader: PLANET_RIM_VERTEX_SHADER,
        fragmentShader: PLANET_RIM_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  // Two concentric tilted planetary ring paths
  const ring1Geo = useMemo(() => {
    const pts = [];
    const segs = 128;
    const r = 4.55;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);

  const ring2Geo = useMemo(() => {
    const pts = [];
    const segs = 128;
    const r = 5.25;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);

  // #5 Near-camera outer-margin foreground debris for strong 3-layer spatial depth
  const fgDebris = useMemo(() => {
    const count = isMobile ? 6 : 8;
    return Array.from({ length: count }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const xSpread = isMobile ? 1.15 : 2.9;
      return {
        id: i,
        baseX: side * (xSpread + Math.random() * (isMobile ? 0.45 : 1.4)),
        baseY: (Math.random() - 0.5) * (isMobile ? 3.8 : 3.4),
        baseZ: 1.5 + Math.random() * 1.1,
        scale: 0.032 + Math.random() * 0.036,
        speed: 0.45 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        isRed: i % 2 === 0,
      };
    });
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
      planetDotsGeo.dispose();
      planetRimMat.dispose();
      ring1Geo.dispose();
      ring2Geo.dispose();
    };
  }, [
    starGeo,
    starMat,
    bandGeo,
    bandMat,
    orbitGeo,
    planetDotsGeo,
    planetRimMat,
    ring1Geo,
    ring2Geo,
  ]);

  const speedMult = gameMode === 'playing' ? 1.85 : 1.0;

  useFrame((state) => {
    const elapsed = state.clock.getElapsedTime();
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;
    const p = scrollRef?.current ?? 0;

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
    bandMat.uniforms.uScrollProgress.value = p;
    bandMat.uniforms.uCenterY.value =
      gameMode === 'playing'
        ? viewport.height * (isMobile ? 0.14 : 0.13)
        : viewport.height *
          THREE.MathUtils.lerp(
            isMobile ? 0.08 : 0.06,
            isMobile ? 0.388 : 0.345,
            p
          );

    planetRimMat.uniforms.uPulse.value =
      (reducedMotion ? 0 : 0.5 + 0.5 * Math.sin(elapsed * 1.4)) + burstRef.current * 0.6;
    planetRimMat.uniforms.uEclipse.value = p;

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

    // Living, rotating 3D crimson universe globe framed cleanly below the Screen 2 headline
    if (planetGroupRef.current) {
      const targetPlanetY =
        gameMode === 'playing'
          ? -viewport.height * 1.08
          : THREE.MathUtils.lerp(
              -viewport.height * (isMobile ? 0.66 : 0.62),
              -viewport.height * (isMobile ? 0.36 : 0.34),
              p
            );
      const targetPlanetZ = THREE.MathUtils.lerp(-8.8, -10.8, p);
      const targetPlanetScale =
        (isMobile ? 1.05 : 1.55) * THREE.MathUtils.lerp(1.0, 1.12, p);

      planetGroupRef.current.position.y = THREE.MathUtils.lerp(
        planetGroupRef.current.position.y,
        targetPlanetY - (reducedMotion ? 0 : py * 0.25),
        0.065
      );
      planetGroupRef.current.position.x = THREE.MathUtils.lerp(
        planetGroupRef.current.position.x,
        reducedMotion ? 0 : -px * 0.35,
        0.055
      );
      planetGroupRef.current.position.z = THREE.MathUtils.lerp(
        planetGroupRef.current.position.z,
        targetPlanetZ,
        0.06
      );
      planetGroupRef.current.scale.setScalar(
        THREE.MathUtils.lerp(planetGroupRef.current.scale.x, targetPlanetScale, 0.06)
      );

      if (!reducedMotion) {
        // Continuous axial rotation giving real universe motion
        const spin = elapsed * 0.14 + p * 0.85;
        if (planetWireRef.current) planetWireRef.current.rotation.y = spin;
        if (planetPointsRef.current) planetPointsRef.current.rotation.y = spin;
        if (planetRing1Ref.current) {
          planetRing1Ref.current.rotation.y = -elapsed * 0.18;
        }
        if (planetRing2Ref.current) {
          planetRing2Ref.current.rotation.y = elapsed * 0.13;
        }
        // #4 Planetary Ring Tilt shift between Screen 1 and Screen 2
        if (planetRing1TiltRef.current) {
          planetRing1TiltRef.current.rotation.x = THREE.MathUtils.lerp(0.08, 0.44, p);
          planetRing1TiltRef.current.rotation.z = THREE.MathUtils.lerp(0.04, -0.34, p);
        }
        if (planetRing2TiltRef.current) {
          planetRing2TiltRef.current.rotation.x = THREE.MathUtils.lerp(-0.08, -0.3, p);
          planetRing2TiltRef.current.rotation.z = THREE.MathUtils.lerp(-0.04, 0.24, p);
        }
        if (moon1Ref.current) {
          const a1 = elapsed * 0.42;
          moon1Ref.current.position.set(Math.cos(a1) * 4.55, 0, Math.sin(a1) * 4.55);
        }
        if (moon2Ref.current) {
          const a2 = -elapsed * 0.28 + 2.2;
          moon2Ref.current.position.set(Math.cos(a2) * 5.25, 0, Math.sin(a2) * 5.25);
        }
      }
    }

    // Periodic faint cosmic shooting star streak
    if (meteorRef.current) {
      if (reducedMotion || gameMode === 'playing') {
        meteorRef.current.visible = false;
      } else {
        const cycle = elapsed % 7.0;
        if (cycle < 0.85) {
          meteorRef.current.visible = true;
          const t = cycle / 0.85;
          meteorRef.current.position.set(
            THREE.MathUtils.lerp(-7.5, 6.5, t),
            THREE.MathUtils.lerp(3.8, 0.6, t),
            -6.5
          );
          meteorRef.current.material.opacity = Math.sin(t * Math.PI) * 0.75;
        } else {
          meteorRef.current.visible = false;
        }
      }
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

    // #5 Near-camera foreground debris whip-through (~2.6x faster parallax)
    if (fgDebrisRef.current) {
      fgDebrisRef.current.visible = gameMode !== 'playing';
      if (!reducedMotion && gameMode !== 'playing') {
        const whip = Math.sin(p * Math.PI);
        fgDebrisRef.current.children.forEach((child, idx) => {
          const meta = fgDebris[idx];
          if (!meta) return;
          child.rotation.x = elapsed * meta.speed * 1.1 + meta.phase;
          child.rotation.y = elapsed * meta.speed * 1.4 + meta.phase;
          child.position.x =
            meta.baseX - px * 0.85 + Math.cos(elapsed * 0.6 + meta.phase) * 0.14;
          child.position.y =
            meta.baseY - py * 0.65 + p * 2.2 + Math.sin(elapsed * meta.speed + meta.phase) * 0.18;
          child.position.z = meta.baseZ + whip * 0.8;
        });
      }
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
        visible={gameMode !== 'playing'}
      >
        <lineBasicMaterial color="#ff1a1a" transparent opacity={0.14} />
      </lineLoop>

      {/* Rotating 3D Crimson Universe Globe + Geodesic Wireframe + Dotted Lattice + Rings */}
      <group
        ref={planetGroupRef}
        position={[0, -viewport.height * 0.62, -8.8]}
        rotation={[0.24, 0, -0.22]}
        scale={isMobile ? 1.05 : 1.55}
      >
        {/* Solid dark crimson core occluding deep stars behind the globe */}
        <mesh>
          <sphereGeometry args={[3.38, 48, 36]} />
          <meshBasicMaterial color="#120103" />
        </mesh>

        {/* Atmospheric Fresnel horizon rim glow */}
        <mesh material={planetRimMat}>
          <sphereGeometry args={[3.41, 48, 36]} />
        </mesh>

        {/* Rotating wireframe globe */}
        <mesh ref={planetWireRef}>
          <sphereGeometry args={[3.42, 32, 22]} />
          <meshBasicMaterial color="#ff1a1a" wireframe transparent opacity={0.15} />
        </mesh>

        {/* Rotating surface mini-dot lattice on globe */}
        <points ref={planetPointsRef} geometry={planetDotsGeo}>
          <pointsMaterial color="#ff3b3b" size={0.036} transparent opacity={0.22} />
        </points>

        {/* Concentric rotating planetary orbital rings + orbiting moons */}
        <group ref={planetRing1TiltRef} rotation={[0.08, 0, 0.04]}>
          <lineLoop ref={planetRing1Ref} geometry={ring1Geo}>
            <lineBasicMaterial color="#ff1a1a" transparent opacity={0.24} />
          </lineLoop>
          <mesh ref={moon1Ref} position={[4.55, 0, 0]}>
            <sphereGeometry args={[0.09, 12, 12]} />
            <meshBasicMaterial color="#ff3b3b" />
          </mesh>
        </group>
        <group ref={planetRing2TiltRef} rotation={[-0.08, 0, -0.04]}>
          <lineLoop ref={planetRing2Ref} geometry={ring2Geo}>
            <lineBasicMaterial color="#ffffff" transparent opacity={0.1} />
          </lineLoop>
          <mesh ref={moon2Ref} position={[-5.25, 0, 0]}>
            <sphereGeometry args={[0.065, 10, 10]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      </group>

      {/* Occasional cosmic shooting star */}
      <mesh ref={meteorRef} visible={false} rotation={[0, 0, -0.24]}>
        <planeGeometry args={[1.35, 0.025]} />
        <meshBasicMaterial color="#ff6b6b" transparent opacity={0.6} />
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

      {/* #5 Near-camera outer-margin foreground debris */}
      <group ref={fgDebrisRef}>
        {fgDebris.map((item) => (
          <mesh
            key={item.id}
            position={[item.baseX, item.baseY, item.baseZ]}
            scale={item.scale}
          >
            <octahedronGeometry args={[0.9, 0]} />
            <meshBasicMaterial
              color={item.isRed ? '#ff2a2a' : '#9ca3af'}
              wireframe
              transparent
              opacity={item.isRed ? 0.45 : 0.25}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
