import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export const SELECT_STATION_POS: [number, number, number] = [2.6, 0, 36.4];

interface CharacterSelectStationProps {
  visible: boolean;
  onNearChange: (near: boolean) => void;
}

/**
 * Diegetic in-world "CHOOSE YOUR CHARACTER" survivor staging locker placed
 * right beside the hospital starting entrance walkway (clear of main path).
 */
export function CharacterSelectStation({ visible, onNearChange }: CharacterSelectStationProps) {
  const { camera } = useThree();
  const beaconRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const nearRef = useRef(false);
  const timerRef = useRef(0);

  const assets = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#182026';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#9aa8b6';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 172);
    ctx.fillStyle = '#d4a359';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ST. JUDE FIELD LOCKER', 256, 66);
    ctx.fillStyle = '#eef4fa';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('CHOOSE YOUR CHARACTER', 256, 122);
    ctx.fillStyle = '#8fa4bc';
    ctx.font = '20px monospace';
    ctx.fillText('[E] INSPECT SURVIVORS', 256, 160);
    const signTex = new THREE.CanvasTexture(c);
    signTex.colorSpace = THREE.SRGBColorSpace;

    const steelMat = new THREE.MeshStandardMaterial({ color: '#2b343c', roughness: 0.72, metalness: 0.58 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#474f57', roughness: 0.58, metalness: 0.7 });
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: '#3b2e1b',
      emissiveMap: signTex,
      emissiveIntensity: 0.55,
      roughness: 0.65,
    });
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#f0b865' });
    return { signTex, steelMat, trimMat, signMat, beaconMat };
  }, []);

  useEffect(() => {
    return () => {
      assets.signTex.dispose();
      assets.steelMat.dispose();
      assets.trimMat.dispose();
      assets.signMat.dispose();
      assets.beaconMat.dispose();
    };
  }, [assets]);

  useFrame((state, rawDelta) => {
    if (!visible) return;
    const t = state.clock.elapsedTime;
    const pulse = 0.65 + Math.sin(t * 2.6) * 0.35;
    if (lightRef.current) lightRef.current.intensity = 5.5 + pulse * 3.5;
    if (beaconRef.current) beaconRef.current.scale.setScalar(0.92 + pulse * 0.14);

    timerRef.current += rawDelta;
    if (timerRef.current > 0.12) {
      timerRef.current = 0;
      const d = Math.hypot(camera.position.x - SELECT_STATION_POS[0], camera.position.z - SELECT_STATION_POS[2]);
      const isNear = d < 6.5;
      if (isNear !== nearRef.current) {
        nearRef.current = isNear;
        onNearChange(isNear);
      }
    }
  });

  if (!visible) return null;

  return (
    <group position={SELECT_STATION_POS} rotation={[0, -0.35, 0]} name="ChooseCharacterStation">
      {/* Concrete plinth */}
      <mesh position={[0, 0.08, 0]} receiveShadow castShadow material={assets.trimMat}>
        <boxGeometry args={[1.6, 0.16, 0.9]} />
      </mesh>
      {/* Twin field locker cabinet */}
      <mesh position={[0, 0.98, -0.06]} castShadow receiveShadow material={assets.steelMat}>
        <boxGeometry args={[1.38, 1.65, 0.62]} />
      </mesh>
      {/* Top canopy rail */}
      <mesh position={[0, 1.84, 0.02]} castShadow material={assets.trimMat}>
        <boxGeometry args={[1.5, 0.08, 0.78]} />
      </mesh>
      {/* Stenciled glowing sign plaque */}
      <mesh position={[0, 1.48, 0.265]} material={assets.signMat}>
        <planeGeometry args={[1.18, 0.44]} />
      </mesh>
      {/* Locker door vents */}
      {[-0.34, 0.34].map((x) => (
        <mesh key={x} position={[x, 0.72, 0.258]} material={assets.trimMat}>
          <boxGeometry args={[0.52, 0.88, 0.02]} />
        </mesh>
      ))}
      {/* Warm amber lantern beacon */}
      <mesh ref={beaconRef} position={[0, 1.98, 0.18]} material={assets.beaconMat}>
        <sphereGeometry args={[0.07, 12, 10]} />
      </mesh>
      <pointLight ref={lightRef} position={[0, 2.02, 0.52]} color="#f4bd6e" intensity={8} distance={9} decay={1.6} />
    </group>
  );
}
