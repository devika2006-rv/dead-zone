import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { CollisionWorld } from '../world/collision/CollisionWorld';

export interface VehicleTelemetry {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  fuel: number;
  health: number;
  headlights: boolean;
}

interface DrivableVehicleProps {
  collision: CollisionWorld;
  driving: boolean;
  paused: boolean;
  onNearChange: (near: boolean) => void;
  onTelemetry: (t: VehicleTelemetry) => void;
  onDistanceDriven: (meters: number) => void;
}

const INITIAL_POS: [number, number, number] = [-7.5, 0, 53.5];

/**
 * Functional drivable abandoned utility SUV parked cleanly by Hospital Avenue.
 * Controls while driving: W/S accelerate/reverse, A/D steer, Space brake, F headlights, E exit.
 */
export function DrivableVehicle({
  collision,
  driving,
  paused,
  onNearChange,
  onTelemetry,
  onDistanceDriven,
}: DrivableVehicleProps) {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const hlLeftRef = useRef<THREE.SpotLight>(null);
  const hlRightRef = useRef<THREE.SpotLight>(null);
  const poseRef = useRef({
    x: INITIAL_POS[0],
    y: INITIAL_POS[1],
    z: INITIAL_POS[2],
    yaw: Math.PI / 2,
    speed: 0,
    fuel: 86,
    health: 92,
    headlights: true,
  });
  const keysRef = useRef<Record<string, boolean>>({});
  const nearRef = useRef(false);
  const timerRef = useRef(0);

  const mats = useMemo(() => {
    const body = new THREE.MeshStandardMaterial({ color: '#3b4a42', roughness: 0.78, metalness: 0.35 });
    const trim = new THREE.MeshStandardMaterial({ color: '#222629', roughness: 0.7, metalness: 0.65 });
    const glass = new THREE.MeshStandardMaterial({ color: '#1b2630', roughness: 0.2, metalness: 0.85, transparent: true, opacity: 0.72 });
    const tire = new THREE.MeshStandardMaterial({ color: '#161718', roughness: 0.96 });
    const rim = new THREE.MeshStandardMaterial({ color: '#6f7780', roughness: 0.42, metalness: 0.75 });
    const lamp = new THREE.MeshBasicMaterial({ color: '#fff0cc' });
    const tail = new THREE.MeshBasicMaterial({ color: '#9c1f1a' });
    return { body, trim, glass, tire, rim, lamp, tail };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (driving && e.code === 'KeyL' && !e.repeat) {
        poseRef.current.headlights = !poseRef.current.headlights;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [driving]);

  // Immediately publish telemetry when entering vehicle so instant exit has valid coordinates
  useEffect(() => {
    if (!driving) return;
    const p = poseRef.current;
    onTelemetry({
      x: p.x,
      z: p.z,
      yaw: p.yaw,
      speed: Math.abs(p.speed),
      fuel: p.fuel,
      health: p.health,
      headlights: p.headlights,
    });
  }, [driving, onTelemetry]);

  useFrame((_, rawDelta) => {
    if (paused) return;
    const dt = Math.min(rawDelta, 0.05);
    const p = poseRef.current;
    const k = keysRef.current;

    if (driving) {
      const accel = k['KeyW'] || k['ArrowUp'] ? 1 : k['KeyS'] || k['ArrowDown'] ? -0.7 : 0;
      const steer = k['KeyA'] || k['ArrowLeft'] ? 1 : k['KeyD'] || k['ArrowRight'] ? -1 : 0;
      const brake = Boolean(k['Space']);

      if (accel !== 0 && p.fuel > 0) {
        p.speed = THREE.MathUtils.clamp(p.speed + accel * 11.5 * dt, -6.5, 16.5);
        p.fuel = Math.max(0, p.fuel - Math.abs(accel) * 0.22 * dt);
      } else {
        p.speed *= Math.pow(0.28, dt);
      }
      if (brake) p.speed *= Math.pow(0.06, dt);

      if (Math.abs(p.speed) > 0.25) {
        const dir = p.speed >= 0 ? 1 : -1;
        p.yaw += steer * dir * 1.85 * Math.min(1, Math.abs(p.speed) / 4) * dt;
        const dx = -Math.sin(p.yaw) * p.speed * dt;
        const dz = -Math.cos(p.yaw) * p.speed * dt;
        const res = collision.resolveHorizontal(p.x + dx, p.z + dz, p.y, 1.35, 1.9);
        const moved = Math.hypot(res.x - p.x, res.z - p.z);
        if (moved < Math.abs(p.speed * dt) * 0.4 && Math.abs(p.speed) > 3) {
          p.health = Math.max(15, p.health - Math.abs(p.speed) * 0.6);
          p.speed *= -0.25;
        }
        p.x = res.x;
        p.z = res.z;
        const g = collision.getGroundHeight(p.x, p.z, p.y);
        p.y = g.y;
        onDistanceDriven(moved);
      }

      // Smooth driver chase-hood camera
      camera.position.set(p.x + Math.sin(p.yaw) * 0.35, p.y + 1.92, p.z + Math.cos(p.yaw) * 0.35);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = p.yaw;
      camera.rotation.x = -0.06;
    }

    if (groupRef.current) {
      groupRef.current.position.set(p.x, p.y, p.z);
      groupRef.current.rotation.y = p.yaw;
    }
    if (hlLeftRef.current) hlLeftRef.current.visible = p.headlights;
    if (hlRightRef.current) hlRightRef.current.visible = p.headlights;

    timerRef.current += dt;
    if (timerRef.current > 0.14) {
      timerRef.current = 0;
      const d = Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
      const isNear = !driving && d < 4.5;
      if (isNear !== nearRef.current) {
        nearRef.current = isNear;
        onNearChange(isNear);
      }
      if (driving) {
        onTelemetry({
          x: p.x,
          z: p.z,
          yaw: p.yaw,
          speed: Math.abs(p.speed),
          fuel: p.fuel,
          health: p.health,
          headlights: p.headlights,
        });
      }
    }
  });

  return (
    <group ref={groupRef} position={INITIAL_POS} rotation={[0, Math.PI / 2, 0]} name="DrivableUtilitySUV">
      {/* Chassis */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow material={mats.body}>
        <boxGeometry args={[2.0, 0.78, 4.4]} />
      </mesh>
      {/* Cabin */}
      <mesh position={[0, 1.4, 0.35]} castShadow material={mats.body}>
        <boxGeometry args={[1.88, 0.68, 2.5]} />
      </mesh>
      {/* Windshield & side glass */}
      <mesh position={[0, 1.38, -0.9]} material={mats.glass}>
        <boxGeometry args={[1.76, 0.56, 0.08]} />
      </mesh>
      {/* Bumpers, roof rack rails & side mirrors */}
      <mesh position={[0, 0.44, -2.26]} material={mats.trim}>
        <boxGeometry args={[2.06, 0.24, 0.2]} />
      </mesh>
      <mesh position={[0, 0.44, 2.26]} material={mats.trim}>
        <boxGeometry args={[2.06, 0.24, 0.2]} />
      </mesh>
      <mesh position={[-0.74, 1.79, 0.4]} material={mats.trim}>
        <boxGeometry args={[0.08, 0.08, 2.15]} />
      </mesh>
      <mesh position={[0.74, 1.79, 0.4]} material={mats.trim}>
        <boxGeometry args={[0.08, 0.08, 2.15]} />
      </mesh>
      <mesh position={[-1.08, 1.24, -0.78]} material={mats.trim}>
        <boxGeometry args={[0.24, 0.14, 0.12]} />
      </mesh>
      <mesh position={[1.08, 1.24, -0.78]} material={mats.trim}>
        <boxGeometry args={[0.24, 0.14, 0.12]} />
      </mesh>
      {/* Rear spare tire & taillights */}
      <mesh position={[0, 0.98, 2.24]} rotation={[Math.PI / 2, 0, 0]} castShadow material={mats.tire}>
        <cylinderGeometry args={[0.38, 0.38, 0.22, 14]} />
      </mesh>
      <mesh position={[-0.76, 0.86, 2.22]} material={mats.tail}>
        <boxGeometry args={[0.24, 0.18, 0.06]} />
      </mesh>
      <mesh position={[0.76, 0.86, 2.22]} material={mats.tail}>
        <boxGeometry args={[0.24, 0.18, 0.06]} />
      </mesh>
      {/* 4 Wheels with metallic hubs */}
      {[
        [-1.02, 0.4, -1.4],
        [1.02, 0.4, -1.4],
        [-1.02, 0.4, 1.4],
        [1.02, 0.4, 1.4],
      ].map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow material={mats.tire}>
            <cylinderGeometry args={[0.42, 0.42, 0.32, 14]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} position={[x < 0 ? -0.14 : 0.14, 0, 0]} material={mats.rim}>
            <cylinderGeometry args={[0.22, 0.22, 0.06, 10]} />
          </mesh>
        </group>
      ))}
      {/* Headlights */}
      <mesh position={[-0.68, 0.82, -2.22]} material={mats.lamp}>
        <boxGeometry args={[0.28, 0.16, 0.08]} />
      </mesh>
      <mesh position={[0.68, 0.82, -2.22]} material={mats.lamp}>
        <boxGeometry args={[0.28, 0.16, 0.08]} />
      </mesh>
      <spotLight ref={hlLeftRef} position={[-0.68, 0.85, -2.35]} intensity={35} distance={36} angle={0.48} penumbra={0.6} color="#fff2d2" />
      <spotLight ref={hlRightRef} position={[0.68, 0.85, -2.35]} intensity={35} distance={36} angle={0.48} penumbra={0.6} color="#fff2d2" />
    </group>
  );
}
