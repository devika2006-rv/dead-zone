import type { MutableRefObject } from 'react';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { CollisionWorld } from '../world/collision/CollisionWorld';
import { animateCharacterRig, buildCharacterRig } from './CharacterModelBuilder';
import type { CharacterRig } from './CharacterModelBuilder';
import type { CharacterProfile, CharacterRuntimeState } from './types';

export interface CompanionCombatNode {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  weaponItemId: string | null;
}

interface CompanionSystemProps {
  collision: CollisionWorld;
  profiles: CharacterProfile[];
  characters: Record<string, CharacterRuntimeState>;
  activeId: string;
  paused?: boolean;
  companionNodesRef?: MutableRefObject<CompanionCombatNode[]>;
  onNearCompanionChange: (id: string | null) => void;
}

/**
 * Renders & simulates ALL non-active playable companions + discoverable town survivors
 * inside the real existing DEAD ZONE world using the shared spatial-hashed CollisionWorld.
 */
export function CompanionSystem({
  collision,
  profiles,
  characters,
  activeId,
  paused = false,
  companionNodesRef,
  onNearCompanionChange,
}: CompanionSystemProps) {
  const { camera } = useThree();

  const charsRef = useRef(characters);
  charsRef.current = characters;

  const rigsRef = useRef<Map<string, CharacterRig>>(new Map());
  const posRef = useRef<Map<string, { x: number; y: number; z: number; yaw: number }>>(new Map());
  const timerRef = useRef(0);
  const lastNearRef = useRef<string | null>(null);

  const visibleProfiles = useMemo(
    () => profiles.filter((p) => p.id !== activeId),
    [profiles, activeId]
  );

  // Build rigs lazily and dispose removed ones cleanly
  useEffect(() => {
    const map = rigsRef.current;
    const activeSet = new Set(visibleProfiles.map((p) => p.id));

    for (const [id, rig] of map.entries()) {
      if (!activeSet.has(id)) {
        rig.dispose();
        map.delete(id);
      }
    }

    for (const prof of visibleProfiles) {
      if (!map.has(prof.id)) {
        const st = charsRef.current[prof.id];
        const rig = buildCharacterRig(prof, st?.customization);
        if (st) {
          rig.setHeldWeapon(st.equipped.weaponItemId);
          rig.root.position.set(st.pos[0], st.pos[1], st.pos[2]);
          rig.root.rotation.y = st.yaw;
          posRef.current.set(prof.id, { x: st.pos[0], y: st.pos[1], z: st.pos[2], yaw: st.yaw });
        }
        map.set(prof.id, rig);
      }
    }
  }, [visibleProfiles]);

  // Keep customization & held weapon synced live
  useEffect(() => {
    for (const prof of visibleProfiles) {
      const rig = rigsRef.current.get(prof.id);
      const st = characters[prof.id];
      if (rig && st) {
        rig.applyCustomization(st.customization);
        rig.setHeldWeapon(st.equipped.weaponItemId);
      }
    }
  }, [visibleProfiles, characters]);

  useFrame((state, rawDelta) => {
    if (paused) return;
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const px = camera.position.x;
    const pz = camera.position.z;
    const curChars = charsRef.current;

    let nearestId: string | null = null;
    let nearestDist = 3.2;
    const combatNodes: CompanionCombatNode[] = [];

    visibleProfiles.forEach((prof, idx) => {
      const rig = rigsRef.current.get(prof.id);
      const st = curChars[prof.id];
      if (!rig || !st) return;

      let p = posRef.current.get(prof.id);
      if (!p) {
        p = { x: st.pos[0], y: st.pos[1], z: st.pos[2], yaw: st.yaw };
        posRef.current.set(prof.id, p);
      }

      if (st.injuries.dead) {
        animateCharacterRig(rig, t, 'DEATH', idx * 1.1);
        rig.root.position.set(p.x, p.y, p.z);
        return;
      }

      const distToPlayer = Math.hypot(px - p.x, pz - p.z);
      // Bulletproof near-camera clip guard so FPS camera never renders inside a companion's chest
      rig.root.visible = distToPlayer > 0.72;
      if (distToPlayer < nearestDist) {
        nearestDist = distToPlayer;
        nearestId = prof.id;
      }

      let anim: 'IDLE' | 'WALKING' | 'RUNNING' | 'CROUCHING' | 'SITTING' | 'LIMPING' = 'IDLE';

      if (st.isRecruited && (st.command === 'follow' || st.command === 'regroup' || st.command === 'defend')) {
        // Fan formation BEHIND the player (+Z rear arc relative to initial hospital sightline)
        // so opening hospital vista is never blocked by companions!
        const spread = visibleProfiles.length > 1 ? idx / (visibleProfiles.length - 1) - 0.5 : 0;
        const angle = spread * Math.PI * 0.85; // -76 deg to +76 deg behind player
        const followRadius = st.command === 'regroup' ? 2.6 : 4.2 + (idx % 2) * 1.3;
        const tx = px + Math.sin(angle) * followRadius;
        const tz = pz + Math.cos(angle) * followRadius;
        const dx = tx - p.x;
        const dz = tz - p.z;
        const d = Math.hypot(dx, dz);

        if (d > 1.2) {
          const legHurt = st.injuries.leftLeg < 60 || st.injuries.rightLeg < 60 || st.injuries.fracture;
          const speed = legHurt ? 1.8 : d > 9 ? 4.8 : 2.9;
          const next = collision.resolveHorizontal(
            p.x + (dx / d) * speed * dt,
            p.z + (dz / d) * speed * dt,
            p.y,
            0.34,
            1.78
          );
          p.x = next.x;
          p.z = next.z;
          const g = collision.getGroundHeight(p.x, p.z, p.y);
          p.y = g.y;
          const targetYaw = Math.atan2(dx, dz);
          p.yaw += Math.sin(targetYaw - p.yaw) * Math.min(1, dt * 6);
          anim = legHurt ? 'LIMPING' : d > 9 ? 'RUNNING' : 'WALKING';
        }
      } else if (st.isRecruited && st.command === 'hide') {
        anim = 'CROUCHING';
      } else if (st.isRecruited && st.schedule === 'rest') {
        anim = 'SITTING';
      } else {
        // Subtle idle facing player when close
        if (distToPlayer < 4.5) {
          const targetYaw = Math.atan2(px - p.x, pz - p.z);
          p.yaw += Math.sin(targetYaw - p.yaw) * Math.min(1, dt * 3);
        }
      }

      rig.root.position.set(p.x, p.y, p.z);
      rig.root.rotation.y = p.yaw;
      animateCharacterRig(rig, t, anim, idx * 1.4);

      if (st.isRecruited && (st.command === 'follow' || st.command === 'defend' || st.command === 'regroup')) {
        combatNodes.push({
          id: prof.id,
          name: prof.name,
          x: p.x,
          y: p.y,
          z: p.z,
          weaponItemId: st.equipped.weaponItemId,
        });
      }
    });

    if (companionNodesRef) {
      companionNodesRef.current = combatNodes;
    }

    timerRef.current += dt;
    if (timerRef.current > 0.16) {
      timerRef.current = 0;
      if (nearestId !== lastNearRef.current) {
        lastNearRef.current = nearestId;
        onNearCompanionChange(nearestId);
      }
    }
  });

  useEffect(() => {
    return () => {
      for (const rig of rigsRef.current.values()) rig.dispose();
      rigsRef.current.clear();
    };
  }, []);

  return (
    <group name="CompanionsAndSurvivors">
      {visibleProfiles.map((p) => {
        const rig = rigsRef.current.get(p.id);
        return rig ? <primitive key={p.id} object={rig.root} /> : null;
      })}
    </group>
  );
}
