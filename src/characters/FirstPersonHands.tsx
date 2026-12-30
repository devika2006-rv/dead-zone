import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { MovementState } from '../types/world';
import { getSharedCharacterTextures } from './characterTextures';

interface FirstPersonHandsProps {
  skinColor: string;
  jacketColor: string;
  gloveColor: string;
  weaponItemId: string | null;
  flashlightOn: boolean;
  movementState: MovementState;
  armInjured: boolean;
  aiming: boolean;
  reloadSignal: number;
  interactSignal: number;
  fireSignal: number;
  inspectSignal: number;
}

/**
 * Realistic camera-locked first-person hands, sleeves, optional gloves, knurled flashlight
 * and detailed worn PBR weapons (9mm Service Pistol w/ slide, sights, trigger guard & muzzle flash;
 * forged Steel Crowbar; full-tang Hunting Knife; heavy Garage Wrench).
 * Handles ADS aiming, recoil kick, melee slash swing, reload dip, interact reach & weapon inspection!
 */
export function FirstPersonHands({
  skinColor,
  jacketColor,
  gloveColor,
  weaponItemId,
  flashlightOn,
  movementState,
  armInjured,
  aiming,
  reloadSignal,
  interactSignal,
  fireSignal,
  inspectSignal,
}: FirstPersonHandsProps) {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const rightHandRef = useRef<THREE.Group>(null);
  const leftHandRef = useRef<THREE.Group>(null);
  const slideRef = useRef<THREE.Mesh>(null);
  const muzzleRef = useRef<THREE.Mesh>(null);
  const muzzleLightRef = useRef<THREE.PointLight>(null);

  const reloadAnimRef = useRef(0);
  const interactAnimRef = useRef(0);
  const recoilRef = useRef(0);
  const meleeRef = useRef(0);
  const inspectRef = useRef(0);
  const muzzleTimerRef = useRef(0);
  const adsLerpRef = useRef(0);
  const phaseRef = useRef(0);

  const lastReloadRef = useRef(reloadSignal);
  const lastInteractRef = useRef(interactSignal);
  const lastFireRef = useRef(fireSignal);
  const lastInspectRef = useRef(inspectSignal);

  const mats = useMemo(() => {
    const tex = getSharedCharacterTextures();
    const skin = new THREE.MeshStandardMaterial({
      color: skinColor,
      roughness: 0.68,
      bumpMap: tex.skinMicro,
      bumpScale: 0.003,
    });
    const handMat = new THREE.MeshStandardMaterial({
      color: gloveColor === 'none' ? skinColor : gloveColor,
      roughness: gloveColor === 'none' ? 0.68 : 0.84,
      bumpMap: tex.polymerGrip,
      bumpScale: 0.005,
    });
    const sleeve = new THREE.MeshStandardMaterial({
      color: jacketColor,
      roughness: 0.88,
      roughnessMap: tex.fabricRough,
      bumpMap: tex.fabricBump,
      bumpScale: 0.008,
    });
    const metal = new THREE.MeshStandardMaterial({
      color: '#464d54',
      map: tex.gunmetalAlbedo,
      roughnessMap: tex.gunmetalRough,
      roughness: 0.36,
      metalness: 0.84,
    });
    const darkMetal = new THREE.MeshStandardMaterial({
      color: '#202428',
      roughness: 0.48,
      metalness: 0.82,
    });
    const polymer = new THREE.MeshStandardMaterial({
      color: '#252627',
      map: tex.polymerGrip,
      roughness: 0.78,
      metalness: 0.08,
    });
    const wood = new THREE.MeshStandardMaterial({
      color: '#5c3c27',
      map: tex.wornWood,
      roughness: 0.8,
      metalness: 0.05,
    });
    const crowbarSteel = new THREE.MeshStandardMaterial({
      color: '#5a322d',
      roughness: 0.54,
      metalness: 0.72,
    });
    const sightDot = new THREE.MeshBasicMaterial({ color: '#c4e3be' });
    const lensOn = new THREE.MeshBasicMaterial({ color: '#fff4d6' });
    const lensOff = new THREE.MeshStandardMaterial({ color: '#1b2024', roughness: 0.3, metalness: 0.7 });
    const flashMat = new THREE.MeshBasicMaterial({
      color: '#ffd98e',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return { skin, handMat, sleeve, metal, darkMetal, polymer, wood, crowbarSteel, sightDot, lensOn, lensOff, flashMat };
  }, []);

  useEffect(() => {
    mats.skin.color.set(skinColor);
    mats.sleeve.color.set(jacketColor);
    mats.handMat.color.set(gloveColor === 'none' ? skinColor : gloveColor);
    mats.handMat.roughness = gloveColor === 'none' ? 0.68 : 0.84;
  }, [skinColor, jacketColor, gloveColor, mats]);

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  useEffect(() => {
    if (reloadSignal !== lastReloadRef.current) {
      lastReloadRef.current = reloadSignal;
      reloadAnimRef.current = 1.0;
    }
  }, [reloadSignal]);

  useEffect(() => {
    if (interactSignal !== lastInteractRef.current) {
      lastInteractRef.current = interactSignal;
      interactAnimRef.current = 1.0;
    }
  }, [interactSignal]);

  useEffect(() => {
    if (fireSignal !== lastFireRef.current) {
      lastFireRef.current = fireSignal;
      if (weaponItemId === 'pistol_9mm') {
        recoilRef.current = 1.0;
        muzzleTimerRef.current = 0.065;
      } else if (weaponItemId) {
        meleeRef.current = 1.0;
      }
    }
  }, [fireSignal, weaponItemId]);

  useEffect(() => {
    if (inspectSignal !== lastInspectRef.current) {
      lastInspectRef.current = inspectSignal;
      inspectRef.current = 1.0;
    }
  }, [inspectSignal]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const g = groupRef.current;
    if (!g) return;

    g.position.copy(camera.position);
    g.quaternion.copy(camera.quaternion);

    const speed =
      movementState === 'RUNNING' ? 11.2 :
      movementState === 'WALKING' ? 7.4 :
      movementState === 'CRAWLING' ? 4.2 :
      movementState === 'CROUCHING' ? 5.2 : 1.5;
    phaseRef.current += dt * speed;

    const moving = movementState === 'WALKING' || movementState === 'RUNNING' || movementState === 'CROUCHING' || movementState === 'CRAWLING';
    const targetAds = aiming && weaponItemId === 'pistol_9mm' && reloadAnimRef.current < 0.05 ? 1 : 0;
    adsLerpRef.current += (targetAds - adsLerpRef.current) * (1 - Math.exp(-12 * dt));

    const bobScale = 1 - adsLerpRef.current * 0.78;
    const bobAmp = (movementState === 'RUNNING' ? 0.026 : moving ? 0.014 : 0.004) * bobScale;
    const tremor = armInjured ? Math.sin(phaseRef.current * 14) * 0.006 : 0;

    reloadAnimRef.current = Math.max(0, reloadAnimRef.current - dt * 1.35);
    interactAnimRef.current = Math.max(0, interactAnimRef.current - dt * 2.4);
    recoilRef.current = Math.max(0, recoilRef.current - dt * 7.5);
    meleeRef.current = Math.max(0, meleeRef.current - dt * 3.1);
    inspectRef.current = Math.max(0, inspectRef.current - dt * 0.65);
    muzzleTimerRef.current = Math.max(0, muzzleTimerRef.current - dt);

    // Subtle FOV zoom when aiming down sights
    const persp = camera as THREE.PerspectiveCamera;
    if (persp.isPerspectiveCamera) {
      const targetFov = 66 - adsLerpRef.current * 14;
      if (Math.abs(persp.fov - targetFov) > 0.05) {
        persp.fov += (targetFov - persp.fov) * (1 - Math.exp(-10 * dt));
        persp.updateProjectionMatrix();
      }
    }

    const rh = rightHandRef.current;
    if (rh) {
      const rDip = Math.sin(reloadAnimRef.current * Math.PI) * 0.19;
      const rRot = Math.sin(reloadAnimRef.current * Math.PI) * 0.58;
      const kick = Math.pow(recoilRef.current, 1.5);
      const swing = Math.sin(meleeRef.current * Math.PI);
      const insp = Math.sin(inspectRef.current * Math.PI);

      const baseX = THREE.MathUtils.lerp(0.24, 0.0, adsLerpRef.current);
      const baseY = THREE.MathUtils.lerp(-0.2, -0.118, adsLerpRef.current);
      const baseZ = THREE.MathUtils.lerp(-0.36, -0.29, adsLerpRef.current);

      rh.position.set(
        baseX + Math.cos(phaseRef.current * 0.5) * bobAmp * 0.55 + tremor - swing * 0.14 - insp * 0.08,
        baseY + Math.sin(phaseRef.current) * bobAmp - rDip + kick * 0.024 - (movementState === 'CRAWLING' ? 0.06 : 0) + insp * 0.05,
        baseZ + kick * 0.065 - swing * 0.1
      );
      rh.rotation.set(
        rRot + kick * 0.28 - swing * 0.72 + insp * 0.18,
        THREE.MathUtils.lerp(-0.08, 0.0, adsLerpRef.current) + swing * 0.65 + insp * 0.62,
        tremor * 8 - swing * 0.45 - insp * 0.52
      );
    }

    if (slideRef.current) {
      slideRef.current.position.z = -0.025 + recoilRef.current * 0.042;
    }
    if (muzzleRef.current) {
      muzzleRef.current.visible = muzzleTimerRef.current > 0;
      muzzleRef.current.rotation.z += dt * 42;
    }
    if (muzzleLightRef.current) {
      muzzleLightRef.current.intensity = muzzleTimerRef.current > 0 ? 14 : 0;
    }

    const lh = leftHandRef.current;
    if (lh) {
      const reach = Math.sin(interactAnimRef.current * Math.PI) * 0.22;
      lh.position.set(
        -0.22 - Math.cos(phaseRef.current * 0.5) * bobAmp * 0.4 - adsLerpRef.current * 0.08,
        -0.21 + Math.sin(phaseRef.current + 1.4) * bobAmp * 0.8 + reach * 0.25 - adsLerpRef.current * 0.06,
        -0.34 - reach
      );
      lh.rotation.set(reach * 0.4, 0.14, 0);
    }
  });

  return (
    <group ref={groupRef} name="FirstPersonHands">
      {/* Right hand + realistic PBR weapon */}
      <group ref={rightHandRef} position={[0.24, -0.2, -0.36]}>
        {/* Forearm sleeve + cuff + articulated gloved hand */}
        <mesh position={[0.04, -0.05, 0.17]} rotation={[Math.PI / 2, 0, -0.1]} material={mats.sleeve}>
          <cylinderGeometry args={[0.045, 0.052, 0.34, 12]} />
        </mesh>
        <mesh position={[0.015, -0.028, 0.03]} rotation={[Math.PI / 2, 0, -0.08]} material={mats.darkMetal}>
          <cylinderGeometry args={[0.042, 0.044, 0.032, 10]} />
        </mesh>
        <mesh position={[0, -0.008, -0.018]} material={mats.handMat}>
          <boxGeometry args={[0.072, 0.058, 0.088]} />
        </mesh>
        <mesh position={[-0.036, 0.008, -0.026]} rotation={[0.3, 0, 0.4]} material={mats.handMat}>
          <boxGeometry args={[0.024, 0.026, 0.06]} />
        </mesh>

        {/* Detailed 9mm Service Pistol */}
        {weaponItemId === 'pistol_9mm' && (
          <group position={[-0.005, 0.056, -0.085]}>
            {/* Brushed steel reciprocating slide */}
            <mesh ref={slideRef} position={[0, 0.026, -0.025]} material={mats.metal}>
              <boxGeometry args={[0.034, 0.04, 0.215]} />
            </mesh>
            {/* Barrel bore */}
            <mesh position={[0, 0.024, -0.136]} rotation={[Math.PI / 2, 0, 0]} material={mats.darkMetal}>
              <cylinderGeometry args={[0.008, 0.008, 0.018, 10]} />
            </mesh>
            {/* Iron sights (rear notch + luminous front dot) */}
            <mesh position={[-0.011, 0.05, 0.068]} material={mats.darkMetal}>
              <boxGeometry args={[0.006, 0.012, 0.014]} />
            </mesh>
            <mesh position={[0.011, 0.05, 0.068]} material={mats.darkMetal}>
              <boxGeometry args={[0.006, 0.012, 0.014]} />
            </mesh>
            <mesh position={[0, 0.05, -0.12]} material={mats.sightDot}>
              <boxGeometry args={[0.005, 0.01, 0.01]} />
            </mesh>
            {/* Matte polymer lower receiver & trigger guard */}
            <mesh position={[0, 0.001, -0.018]} material={mats.polymer}>
              <boxGeometry args={[0.032, 0.022, 0.19]} />
            </mesh>
            <mesh position={[0, -0.024, -0.035]} material={mats.darkMetal}>
              <boxGeometry args={[0.012, 0.006, 0.055]} />
            </mesh>
            <mesh position={[0, -0.012, -0.06]} material={mats.darkMetal}>
              <boxGeometry args={[0.012, 0.024, 0.006]} />
            </mesh>
            {/* Stippled angled pistol grip & magazine baseplate */}
            <mesh position={[0, -0.044, 0.04]} rotation={[-0.24, 0, 0]} material={mats.polymer}>
              <boxGeometry args={[0.03, 0.105, 0.046]} />
            </mesh>
            <mesh position={[0, -0.095, 0.053]} rotation={[-0.24, 0, 0]} material={mats.darkMetal}>
              <boxGeometry args={[0.034, 0.012, 0.052]} />
            </mesh>
            {/* Muzzle flash star & transient light */}
            <mesh ref={muzzleRef} visible={false} position={[0, 0.026, -0.175]} material={mats.flashMat}>
              <octahedronGeometry args={[0.055, 0]} />
            </mesh>
            <pointLight ref={muzzleLightRef} position={[0, 0.03, -0.22]} color="#ffc876" intensity={0} distance={9} />
          </group>
        )}

        {/* Forged Steel Crowbar */}
        {weaponItemId === 'crowbar' && (
          <group position={[-0.018, 0.09, -0.14]} rotation={[0.42, 0, -0.22]}>
            <mesh material={mats.crowbarSteel}>
              <boxGeometry args={[0.022, 0.44, 0.026]} />
            </mesh>
            <mesh position={[0, 0.21, 0.045]} rotation={[0.25, 0, 0]} material={mats.metal}>
              <boxGeometry args={[0.028, 0.032, 0.11]} />
            </mesh>
            <mesh position={[0, -0.22, -0.022]} material={mats.metal}>
              <boxGeometry args={[0.032, 0.05, 0.018]} />
            </mesh>
          </group>
        )}

        {/* Heavy Garage Wrench */}
        {weaponItemId === 'heavy_wrench' && (
          <group position={[-0.018, 0.085, -0.14]} rotation={[0.42, 0, -0.22]}>
            <mesh material={mats.metal}>
              <boxGeometry args={[0.026, 0.39, 0.024]} />
            </mesh>
            <mesh position={[0, 0.21, 0.024]} material={mats.darkMetal}>
              <boxGeometry args={[0.034, 0.085, 0.078]} />
            </mesh>
            <mesh position={[0, -0.1, 0]} material={mats.polymer}>
              <boxGeometry args={[0.032, 0.14, 0.03]} />
            </mesh>
          </group>
        )}

        {/* Full-Tang Hunting Knife with stacked leather/wood handle & guard */}
        {weaponItemId === 'hunting_knife' && (
          <group position={[-0.01, 0.04, -0.115]} rotation={[Math.PI / 2 - 0.12, 0, 0]}>
            <mesh position={[0, -0.055, 0]} material={mats.wood}>
              <boxGeometry args={[0.026, 0.11, 0.034]} />
            </mesh>
            <mesh position={[0, 0.005, 0]} material={mats.darkMetal}>
              <boxGeometry args={[0.038, 0.012, 0.054]} />
            </mesh>
            <mesh position={[0, 0.1, 0.002]} material={mats.metal}>
              <boxGeometry args={[0.008, 0.19, 0.034]} />
            </mesh>
            <mesh position={[0, 0.21, 0.005]} rotation={[0, 0, -0.3]} material={mats.metal}>
              <coneGeometry args={[0.018, 0.045, 4]} />
            </mesh>
          </group>
        )}
      </group>

      {/* Left hand + knurled tactical flashlight */}
      <group ref={leftHandRef} position={[-0.22, -0.21, -0.34]}>
        <mesh position={[-0.04, -0.05, 0.17]} rotation={[Math.PI / 2, 0, 0.1]} material={mats.sleeve}>
          <cylinderGeometry args={[0.044, 0.05, 0.34, 12]} />
        </mesh>
        <mesh position={[-0.015, -0.028, 0.03]} rotation={[Math.PI / 2, 0, 0.08]} material={mats.darkMetal}>
          <cylinderGeometry args={[0.04, 0.042, 0.032, 10]} />
        </mesh>
        <mesh position={[0, -0.008, -0.018]} material={mats.handMat}>
          <boxGeometry args={[0.07, 0.056, 0.086]} />
        </mesh>
        {/* Knurled torch body & bezel */}
        <mesh position={[0.01, 0.01, -0.11]} rotation={[Math.PI / 2, 0, 0]} material={mats.polymer}>
          <cylinderGeometry args={[0.022, 0.019, 0.18, 12]} />
        </mesh>
        <mesh position={[0.01, 0.01, -0.198]} rotation={[Math.PI / 2, 0, 0]} material={mats.darkMetal}>
          <cylinderGeometry args={[0.028, 0.022, 0.038, 12]} />
        </mesh>
        <mesh
          position={[0.01, 0.01, -0.218]}
          rotation={[Math.PI / 2, 0, 0]}
          material={flashlightOn ? mats.lensOn : mats.lensOff}
        >
          <cylinderGeometry args={[0.025, 0.025, 0.01, 12]} />
        </mesh>
      </group>
    </group>
  );
}
