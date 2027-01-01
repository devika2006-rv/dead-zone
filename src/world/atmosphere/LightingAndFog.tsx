import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { DynamicWeather, GraphicsQuality } from '../../gameplay/types';

interface LightingAndFogProps {
  worldHour?: number;
  weather?: DynamicWeather;
  quality?: GraphicsQuality;
}

/**
 * Optimized dynamic day/night & weather atmosphere (starts dark-night moonlight & dense fog).
 * Scales shadow resolution, bounce lights, shafts, and particles directly from GraphicsQuality.
 */
export function LightingAndFog({ worldHour = 23.2, weather = 'fog', quality = 'medium' }: LightingAndFogProps) {
  const dustRef = useRef<THREE.Points>(null);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const lightningTimerRef = useRef(7 + Math.random() * 10);
  const lightningFlashRef = useRef(0);
  const { gl } = useThree();

  // Freeze shadow map after initial bake — the entire abandoned town & hospital are static!
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    const t = window.setTimeout(() => {
      gl.shadowMap.needsUpdate = true;
    }, 350);
    return () => {
      clearTimeout(t);
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);

  // Night sky gradient dome shader matching fog & background horizon seamlessly
  const skyGeo = useMemo(() => new THREE.SphereGeometry(380, 28, 18), []);
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          topColor: { value: new THREE.Color('#070d17') },
          midColor: { value: new THREE.Color('#0e1928') },
          horizonColor: { value: new THREE.Color('#132030') },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 topColor;
          uniform vec3 midColor;
          uniform vec3 horizonColor;
          varying vec3 vWorldPos;
          void main() {
            float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
            vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
            col = mix(col, topColor, smoothstep(0.22, 0.85, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    []
  );

  // Soft radial-gradient moon glow texture (eliminates hard sphere halo edge!)
  const moonGlowTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 128);
    g.addColorStop(0, 'rgba(218, 232, 250, 0.96)');
    g.addColorStop(0.18, 'rgba(182, 206, 236, 0.55)');
    g.addColorStop(0.45, 'rgba(95, 130, 178, 0.16)');
    g.addColorStop(1, 'rgba(19, 32, 48, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }, []);

  // Subtle moonlight-lit drifting fog/dust particles near courtyard & entrance
  const dustGeo = useMemo(() => {
    const count = 360;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = 0.6 + Math.random() * 14;
      pos[i * 3 + 2] = -18 + Math.random() * 88;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  // Faint high-altitude stars dimmed by fog
  const starGeo = useMemo(() => {
    const count = 240;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.4;
      const r = 340;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi) + 12;
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  // Volumetric moonlight shafts angling through broken openings / roof collapse
  const shaftMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#93b9e2',
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    []
  );

  useEffect(() => {
    return () => {
      skyGeo.dispose();
      skyMat.dispose();
      moonGlowTex.dispose();
      dustGeo.dispose();
      starGeo.dispose();
      shaftMat.dispose();
    };
  }, [skyGeo, skyMat, moonGlowTex, dustGeo, starGeo, shaftMat]);

  // Compute time-of-day brightness (0 at deep night, 1 at midday) keeping default 23.2 identical to original look
  const daylight = Math.max(0, Math.sin(((worldHour - 6) / 24) * Math.PI * 2));
  const duskMix = Math.max(0, 1 - Math.abs(worldHour - 6.5) / 2.2, 1 - Math.abs(worldHour - 18.5) / 2.2);
  const fogHex = useMemo(() => {
    const night = new THREE.Color(weather === 'storm' ? '#0d1520' : '#132030');
    const day = new THREE.Color(weather === 'storm' ? '#5e7082' : weather === 'rain_heavy' ? '#6d8094' : '#90a6bc');
    const dusk = new THREE.Color('#6b4d5a');
    const out = night.clone().lerp(day, daylight * 0.92);
    if (duskMix > 0) out.lerp(dusk, duskMix * 0.42);
    return `#${out.getHexString()}`;
  }, [daylight, duskMix, weather]);
  const fogDensity =
    weather === 'storm' ? 0.0155 : weather === 'rain_heavy' ? 0.0142 : weather === 'rain_light' ? 0.013 : 0.0122;
  const moonIntensity = 1.75 + daylight * 2.1;
  const hemiIntensity = 1.48 + daylight * 1.1;
  const ambIntensity = 0.42 + daylight * 0.42;

  useEffect(() => {
    const hCol = new THREE.Color(fogHex);
    skyMat.uniforms.horizonColor.value.copy(hCol);
    skyMat.uniforms.midColor.value.copy(hCol).multiplyScalar(daylight > 0.3 ? 0.85 : 0.72);
    skyMat.uniforms.topColor.value.copy(hCol).multiplyScalar(daylight > 0.3 ? 0.62 : 0.38);
    skyMat.uniformsNeedUpdate = true;
  }, [fogHex, daylight, skyMat]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (dustRef.current) {
      dustRef.current.rotation.y += dt * (weather === 'storm' ? 0.03 : 0.008);
      dustRef.current.position.y = Math.sin(performance.now() * 0.0002) * 0.16;
    }
    if (dirLightRef.current) {
      if (weather === 'storm') {
        lightningTimerRef.current -= dt;
        if (lightningTimerRef.current <= 0) {
          lightningFlashRef.current = 1.0;
          lightningTimerRef.current = 8 + Math.random() * 14;
        }
        lightningFlashRef.current = Math.max(0, lightningFlashRef.current - dt * 3.8);
        dirLightRef.current.intensity = moonIntensity + lightningFlashRef.current * 4.5;
      } else {
        lightningFlashRef.current = 0;
        dirLightRef.current.intensity = moonIntensity;
      }
    }
  });

  return (
    <group name="AtmosphereLightingFog">
      <color attach="background" args={[fogHex]} />
      {/* Dense atmospheric fog blending forest & town seamlessly into dynamic time/weather */}
      <fogExp2 attach="fog" args={[fogHex, fogDensity]} />

      {/* Sky dome */}
      <mesh geometry={skyGeo} material={skyMat} />

      {/* Dim high-altitude stars (fade out in daytime) */}
      <points geometry={starGeo} visible={daylight < 0.45}>
        <pointsMaterial
          color="#b4c8e0"
          size={0.9}
          sizeAttenuation
          transparent
          opacity={Math.max(0, 0.4 * (1 - daylight * 2.2))}
          fog={false}
        />
      </points>

      {/* Natural Pale Moon with smooth soft atmospheric glow sprite (fades in daylight) */}
      <sprite position={[-58, 76, -130]} scale={[44, 44, 1]} visible={daylight < 0.55}>
        <spriteMaterial
          map={moonGlowTex}
          transparent
          opacity={Math.max(0, 1 - daylight * 1.8)}
          depthWrite={false}
          fog={false}
        />
      </sprite>

      {/* Primary Natural Moonlight — scales shadow map cleanly by graphics quality */}
      <directionalLight
        ref={dirLightRef}
        position={[-46, 68, 54]}
        intensity={moonIntensity}
        color="#acc8eb"
        castShadow={quality !== 'low'}
        shadow-mapSize={quality === 'medium' ? [1024, 1024] : [2048, 2048]}
        shadow-camera-left={-82}
        shadow-camera-right={82}
        shadow-camera-top={82}
        shadow-camera-bottom={-82}
        shadow-camera-near={10}
        shadow-camera-far={240}
        shadow-bias={-0.0005}
      />

      {/* Cool night sky ambient fill so shadowed town facades & interiors stay readable yet haunting */}
      <hemisphereLight args={['#607fa6', '#1e2824', hemiIntensity]} />
      <ambientLight intensity={ambIntensity} color="#587296" />

      {/* Opposing skylight bounce so North-facing town shops, Police Station & East ambulance bay read cleanly */}
      <directionalLight position={[48, 52, -56]} intensity={0.86} color="#82a0c6" />

      {/* Cool moonlight bounce fills scaled by GraphicsQuality */}
      {quality !== 'low' && (
        <>
          <pointLight position={[0, 2.8, -1.8]} intensity={4.0} distance={24} decay={2} color="#84a6cf" />
          <pointLight position={[-22.5, 6.2, -12.5]} intensity={5.2} distance={26} decay={2} color="#88aad4" />
          <pointLight position={[22.5, 6.2, -12.5]} intensity={5.2} distance={26} decay={2} color="#88aad4" />
        </>
      )}
      {(quality === 'high' || quality === 'ultra') && (
        <>
          <pointLight position={[22.0, 10.6, 12.0]} intensity={4.8} distance={24} decay={2} color="#8cb0dc" />
          <pointLight position={[27.0, 3.6, 62.0]} intensity={3.8} distance={26} decay={2} color="#84a6cf" />
          <pointLight position={[-52.0, 3.6, 60.0]} intensity={4.2} distance={34} decay={2} color="#84a6cf" />
        </>
      )}

      {/* Volumetric Moonlight Shafts through broken entrance, wings & collapsed East roof */}
      {quality !== 'low' && (
        <>
          <mesh position={[0, 2.2, -3.2]} rotation={[0.55, 0, -0.15]} material={shaftMat}>
            <coneGeometry args={[2.8, 7.5, 10, 1, true]} />
          </mesh>
          <mesh position={[18.6, 10.6, 15.0]} rotation={[0.25, 0, 0.25]} material={shaftMat}>
            <coneGeometry args={[3.2, 6.2, 10, 1, true]} />
          </mesh>
          <mesh position={[-19.0, 6.2, 16.5]} rotation={[-0.6, 0, 0.1]} material={shaftMat}>
            <coneGeometry args={[1.9, 6.5, 8, 1, true]} />
          </mesh>
        </>
      )}

      {/* Subtle drifting atmospheric fog dust particles */}
      {quality !== 'low' && (
      <points ref={dustRef} geometry={dustGeo}>
        <pointsMaterial
          color="#a4bdd8"
          size={0.13}
          transparent
          opacity={0.22}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      )}
    </group>
  );
}
