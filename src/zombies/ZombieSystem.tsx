import type { MutableRefObject } from 'react';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { CollisionWorld } from '../world/collision/CollisionWorld';
import type { CompanionCombatNode } from '../characters/CompanionSystem';
import type { TargetedZombieInfo } from '../components/ActionBar';
import { ZOMBIE_ARCHETYPES, ZOMBIE_SPAWN_PLAN } from './zombieRoster';
import { animateZombieRig, buildZombieRig } from './zombieModelBuilder';
import type { ZombieRig } from './zombieModelBuilder';
import type { ZombieAudioManager } from './zombieAudio';
import { audioManager } from '../audio/AudioManager';
import { getSharedZombieTextures } from './zombieTextures';
import type {
  ZombieAIState,
  ZombieArchetype,
  ZombieDeathPose,
  ZombieDebugStats,
  ZombieHitResult,
} from './types';

interface ZombieEntity {
  id: string;
  arch: ZombieArchetype;
  rig: ZombieRig;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  state: ZombieAIState;
  stateTimer: number;
  attackCd: number;
  vocalCd: number;
  screamUsed: boolean;
  crippled: boolean;
  targetX: number;
  targetZ: number;
  phase: number;
  deathPose: ZombieDeathPose;
  deadAt: number;
  decayFactor: number;
  lodTick: number;
  curSpeed: number;
  attackStruck: boolean;
}

interface BloodBurst {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface ZombieSystemProps {
  collision: CollisionWorld;
  audio: ZombieAudioManager;
  active: boolean;
  paused: boolean;
  playerMoving: boolean;
  playerRunning: boolean;
  playerStealth: boolean;
  flashlightOn: boolean;
  weaponItemId: string | null;
  weaponDamage: number;
  fireSignal: number;
  assistedFireSignal?: number;
  meleeSignal?: number;
  decoyEvent?: { x: number; y: number; z: number; rev: number } | null;
  companionNodesRef?: MutableRefObject<CompanionCombatNode[]>;
  onPlayerDamaged: (damage: number, part: 'torso' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg', bleed: boolean, infection: number) => void;
  onHitConfirm: (res: ZombieHitResult) => void;
  onTargetChange?: (t: TargetedZombieInfo | null) => void;
}

declare global {
  interface Window {
    __DEAD_ZONE_ZOMBIES__?: {
      getStats: () => ZombieDebugStats;
      getNearest: () => { id: string; name: string; dist: number; hp: number; state: string; pos: [number, number, number] } | null;
      getBosses: () => { name: string; hp: number; maxHp: number; state: string; pos: [number, number, number] }[];
    };
  }
}

const MAX_CORPSES = 24;
const DEATH_POSES: ZombieDeathPose[] = ['fall_back', 'fall_front', 'crumple'];

export function ZombieSystem({
  collision,
  audio,
  active,
  paused,
  playerMoving,
  playerRunning,
  playerStealth,
  flashlightOn,
  weaponItemId,
  weaponDamage,
  fireSignal,
  assistedFireSignal = 0,
  meleeSignal = 0,
  decoyEvent = null,
  companionNodesRef,
  onPlayerDamaged,
  onHitConfirm,
  onTargetChange,
}: ZombieSystemProps) {
  const { camera, scene } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const muzzleLightRef = useRef<THREE.PointLight>(null);
  const targetRingRef = useRef<THREE.Mesh>(null);
  const targetTimerRef = useRef(0);
  const lastTargetKeyRef = useRef<string>('');
  const muzzleTimerRef = useRef(0);
  const playerHitGraceRef = useRef(0);
  const compAttackCdRef = useRef(1.8);
  const entitiesRef = useRef<ZombieEntity[]>([]);
  const bloodBurstsRef = useRef<BloodBurst[]>([]);
  const bloodDecalsRef = useRef<THREE.Mesh[]>([]);
  const lastFireRef = useRef(fireSignal);
  const lastAssistedFireRef = useRef(assistedFireSignal);
  const lastMeleeRef = useRef(meleeSignal);
  const lastDecoyRevRef = useRef(decoyEvent?.rev ?? 0);
  const raycasterRef = useRef(new THREE.Raycaster());
  const centerNdcRef = useRef(new THREE.Vector2(0, 0));
  const tmpFwdRef = useRef(new THREE.Vector3());

  const sharedMats = useMemo(() => {
    const tex = getSharedZombieTextures();
    return {
      bloodDrop: new THREE.MeshBasicMaterial({ color: '#6b0f0c' }),
      bloodGeo: new THREE.SphereGeometry(0.036, 5, 5),
      decalGeo: new THREE.PlaneGeometry(1.55, 1.55),
      decalMat: new THREE.MeshBasicMaterial({
        map: tex.bloodPool,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    };
  }, []);

  // Build all location-aware zombie instances deterministically via useMemo so R3F mounts them on frame 1!
  const built = useMemo(() => {
    const entities: ZombieEntity[] = [];
    const decals: THREE.Mesh[] = [];

    ZOMBIE_SPAWN_PLAN.forEach((sp, i) => {
      const arch = ZOMBIE_ARCHETYPES[sp.archetype];
      const id = `z_${i}_${sp.archetype}`;
      const rig = buildZombieRig(id, arch);
      const g = collision.getGroundHeight(sp.pos[0], sp.pos[2], sp.pos[1]);
      rig.root.position.set(sp.pos[0], g.y, sp.pos[2]);
      rig.root.rotation.y = sp.yaw;

      const initState: ZombieAIState = arch.isLurker ? 'lurk' : i % 3 === 0 ? 'idle' : 'wander';
      entities.push({
        id,
        arch,
        rig,
        hp: arch.maxHp,
        maxHp: arch.maxHp,
        x: sp.pos[0],
        y: g.y,
        z: sp.pos[2],
        yaw: sp.yaw,
        homeX: sp.pos[0],
        homeZ: sp.pos[2],
        state: initState,
        stateTimer: 1 + (i % 5),
        attackCd: 0,
        vocalCd: 4 + (i % 9) * 1.3,
        screamUsed: false,
        crippled: false,
        targetX: sp.pos[0],
        targetZ: sp.pos[2],
        phase: i * 1.73,
        deathPose: DEATH_POSES[i % DEATH_POSES.length],
        deadAt: 0,
        decayFactor: 0,
        lodTick: i % 6,
        curSpeed: 0,
        attackStruck: false,
      });

      // Subtle environmental bloodstain clue near bosses, lurkers & medical areas
      if (arch.tier === 'boss' || arch.isLurker || i % 4 === 0) {
        const decal = new THREE.Mesh(sharedMats.decalGeo, sharedMats.decalMat);
        decal.rotation.x = -Math.PI / 2;
        decal.position.set(sp.pos[0] + 0.4, g.y + 0.015, sp.pos[2] - 0.3);
        decals.push(decal);
      }
    });

    return { entities, decals };
  }, [collision, sharedMats]);

  entitiesRef.current = built.entities;
  bloodDecalsRef.current = built.decals;

  useEffect(() => {
    return () => {
      built.entities.forEach((e) => e.rig.dispose());
      bloodBurstsRef.current.forEach((b) => scene.remove(b.mesh));
      bloodBurstsRef.current = [];
      sharedMats.bloodDrop.dispose();
      sharedMats.bloodGeo.dispose();
      sharedMats.decalGeo.dispose();
      sharedMats.decalMat.dispose();
    };
  }, [built, scene, sharedMats]);

  // Helper: spawn localized dark crimson blood burst on hit
  const spawnBloodBurst = (pt: THREE.Vector3, count = 6) => {
    for (let i = 0; i < count; i++) {
      if (bloodBurstsRef.current.length > 48) {
        const old = bloodBurstsRef.current.shift()!;
        scene.remove(old.mesh);
      }
      const m = new THREE.Mesh(sharedMats.bloodGeo, sharedMats.bloodDrop);
      m.position.copy(pt);
      scene.add(m);
      bloodBurstsRef.current.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.4,
          1.2 + Math.random() * 2.2,
          (Math.random() - 0.5) * 3.4
        ),
        life: 0.42 + Math.random() * 0.25,
      });
    }
  };

  // Alert nearby zombies to a sound origin (gunshot or screamer shriek!)
  const emitNoiseAlert = (nx: number, ny: number, nz: number, radius: number, forceChase: boolean) => {
    for (const z of entitiesRef.current) {
      if (z.state === 'dead') continue;
      if (Math.abs(z.y - ny) > 3.8) continue; // respect floor separation
      const d = Math.hypot(z.x - nx, z.z - nz);
      if (d <= Math.max(radius, z.arch.hearingRange)) {
        z.targetX = nx;
        z.targetZ = nz;
        if (z.state !== 'chase' && z.state !== 'attack') {
          z.state = forceChase && d < radius * 0.72 ? 'chase' : 'investigate';
          z.stateTimer = 0;
        }
      }
    }
  };

  // Shared helper: find nearest visible, wall-unoccluded zombie inside forward cone
  const findSmartTarget = (maxRange: number, minDot: number): { entity: ZombieEntity; dist: number } | null => {
    const fwd = tmpFwdRef.current.set(0, 0, -1).applyQuaternion(camera.quaternion);
    let best: ZombieEntity | null = null;
    let bestScore = Infinity;
    let bestDist = 0;
    for (const z of entitiesRef.current) {
      if (z.state === 'dead') continue;
      if (Math.abs(z.y - (camera.position.y - 1.6)) > 2.9) continue;
      const dx = z.x - camera.position.x;
      const dz = z.z - camera.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxRange) continue;
      const dot = (dx * fwd.x + dz * fwd.z) / Math.max(0.01, dist);
      if (dot < minDot && dist > 2.2) continue;
      if (!collision.hasLineOfSight(camera.position.x, camera.position.y, camera.position.z, z.x, z.y + 1.15, z.z)) {
        continue;
      }
      const score = dist * (1.25 - Math.max(0, dot) * 0.45);
      if (score < bestScore) {
        bestScore = score;
        best = z;
        bestDist = dist;
      }
    }
    return best ? { entity: best, dist: bestDist } : null;
  };

  // Dedicated smart melee attack (ATTACK button or B) — generous 4.0m cone, blocked by walls
  useEffect(() => {
    if (!active || paused || meleeSignal === lastMeleeRef.current) return;
    lastMeleeRef.current = meleeSignal;
    const hit = findSmartTarget(4.0, 0.05);
    if (!hit) {
      onHitConfirm({ hit: false, part: 'torso', damage: 0, killed: false });
      return;
    }
    const z = hit.entity;
    const dx = z.x - camera.position.x;
    const dz = z.z - camera.position.z;
    const dist = Math.max(0.1, hit.dist);
    const dmg = weaponItemId && weaponItemId !== 'pistol_9mm' ? Math.max(24, weaponDamage) : 22;
    z.hp = Math.max(0, z.hp - dmg);
    spawnBloodBurst(new THREE.Vector3(z.x, z.y + 1.25, z.z), 6);
    const kRes = collision.resolveHorizontal(z.x + (dx / dist) * 0.75, z.z + (dz / dist) * 0.75, z.y, 0.34, 1.72);
    z.x = kRes.x;
    z.z = kRes.z;
    if (z.hp <= 0) {
      z.state = 'dead';
      z.deadAt = performance.now() / 1000;
      z.stateTimer = 0;
      audio.playVocal(z.arch, [z.x, z.y + 1.4, z.z], 'death');
      if (bloodDecalsRef.current.length < 36 && groupRef.current) {
        const decal = new THREE.Mesh(sharedMats.decalGeo, sharedMats.decalMat);
        decal.rotation.x = -Math.PI / 2;
        decal.position.set(z.x, z.y + 0.018, z.z);
        groupRef.current.add(decal);
        bloodDecalsRef.current.push(decal);
      }
      const deadList = entitiesRef.current.filter((e) => e.state === 'dead').sort((a, b) => a.deadAt - b.deadAt);
      if (deadList.length > MAX_CORPSES) deadList[0].rig.root.visible = false;
    } else {
      z.state = 'stagger';
      z.stateTimer = 0;
      audio.playVocal(z.arch, [z.x, z.y + 1.4, z.z], 'hit');
    }
    onHitConfirm({
      hit: true,
      part: 'torso',
      damage: dmg,
      killed: z.hp <= 0,
      archetypeName: z.arch.name,
    });
  }, [meleeSignal, active, paused, camera, collision, weaponItemId, weaponDamage, audio, onHitConfirm, sharedMats]);

  // Assisted aim shooting (SHOOT button on Action Bar) — smart locks nearest visible zombie (still blocked by walls!)
  useEffect(() => {
    if (!active || paused || assistedFireSignal === lastAssistedFireRef.current) return;
    lastAssistedFireRef.current = assistedFireSignal;
    if (!weaponItemId || weaponItemId !== 'pistol_9mm') return;
    muzzleTimerRef.current = 0.065;
    emitNoiseAlert(camera.position.x, camera.position.y - 1.65, camera.position.z, 46, true);
    const hit = findSmartTarget(28, 0.35);
    if (!hit) {
      onHitConfirm({ hit: false, part: 'torso', damage: 0, killed: false });
      return;
    }
    const z = hit.entity;
    const dmg = Math.max(12, Math.round(weaponDamage * (z.arch.isArmored ? 0.8 : 1.0)));
    z.hp = Math.max(0, z.hp - dmg);
    spawnBloodBurst(new THREE.Vector3(z.x, z.y + 1.32, z.z), 8);
    if (z.hp <= 0) {
      z.state = 'dead';
      z.deadAt = performance.now() / 1000;
      z.stateTimer = 0;
      audio.playVocal(z.arch, [z.x, z.y + 1.4, z.z], 'death');
      if (bloodDecalsRef.current.length < 36 && groupRef.current) {
        const decal = new THREE.Mesh(sharedMats.decalGeo, sharedMats.decalMat);
        decal.rotation.x = -Math.PI / 2;
        decal.position.set(z.x, z.y + 0.018, z.z);
        groupRef.current.add(decal);
        bloodDecalsRef.current.push(decal);
      }
      const deadList = entitiesRef.current.filter((e) => e.state === 'dead').sort((a, b) => a.deadAt - b.deadAt);
      if (deadList.length > MAX_CORPSES) deadList[0].rig.root.visible = false;
    } else {
      z.targetX = camera.position.x;
      z.targetZ = camera.position.z;
      z.state = 'stagger';
      z.stateTimer = 0;
      audio.playVocal(z.arch, [z.x, z.y + 1.4, z.z], 'hit');
    }
    onHitConfirm({
      hit: true,
      part: 'torso',
      damage: dmg,
      killed: z.hp <= 0,
      archetypeName: z.arch.name,
    });
  }, [assistedFireSignal, active, paused, camera, collision, weaponItemId, weaponDamage, audio, onHitConfirm, sharedMats]);

  // Lure nearby zombies toward a thrown stealth decoy (Z)
  useEffect(() => {
    if (!decoyEvent || decoyEvent.rev === lastDecoyRevRef.current) return;
    lastDecoyRevRef.current = decoyEvent.rev;
    if (!active || paused) return;
    emitNoiseAlert(decoyEvent.x, decoyEvent.y, decoyEvent.z, 30, false);
  }, [decoyEvent, active, paused]);

  // Combat hitscan / melee detection whenever player fires or swings
  useEffect(() => {
    if (!active || paused || fireSignal === lastFireRef.current) return;
    lastFireRef.current = fireSignal;
    if (!weaponItemId) return;

    const isFirearm = weaponItemId === 'pistol_9mm';
    const maxDist = isFirearm ? 52 : 2.85;

    if (isFirearm) {
      muzzleTimerRef.current = 0.065;
      emitNoiseAlert(camera.position.x, camera.position.y - 1.65, camera.position.z, 46, true);
    }

    const meshes: THREE.Object3D[] = [];
    for (const z of entitiesRef.current) {
      if (z.state !== 'dead') meshes.push(z.rig.root);
    }
    if (meshes.length === 0) return;

    const rc = raycasterRef.current;
    rc.setFromCamera(centerNdcRef.current, camera);
    rc.far = maxDist;
    const hits = rc.intersectObjects(meshes, true);

    for (const h of hits) {
      // Prevent bullets / melee from damaging enemies through solid walls, pillars, or closed doors
      if (!collision.hasLineOfSight(camera.position.x, camera.position.y, camera.position.z, h.point.x, h.point.y, h.point.z)) {
        break;
      }
      const { zombieId, hitPart } = h.object.userData as {
        zombieId?: string;
        hitPart?: 'head' | 'torso' | 'arm' | 'leg';
      };
      if (!zombieId || !hitPart) continue;
      const z = entitiesRef.current.find((e) => e.id === zombieId && e.state !== 'dead');
      if (!z) continue;

      const mult = hitPart === 'head' ? 2.4 : hitPart === 'torso' ? 1.0 : 0.75;
      const armorMult = z.arch.isArmored && hitPart === 'torso' ? 0.72 : 1.0;
      const dmg = Math.max(8, Math.round(weaponDamage * mult * armorMult));
      z.hp = Math.max(0, z.hp - dmg);
      spawnBloodBurst(h.point, hitPart === 'head' ? 11 : 6);

      if (hitPart === 'leg' && z.hp > 0) {
        z.crippled = true;
      }

      if (z.hp <= 0) {
        z.state = 'dead';
        z.deadAt = performance.now() / 1000;
        z.stateTimer = 0;
        audio.playVocal(z.arch, [z.x, z.y + 1.4, z.z], 'death');
        // Drop blood pool beneath killed zombie
        if (bloodDecalsRef.current.length < 36 && groupRef.current) {
          const decal = new THREE.Mesh(sharedMats.decalGeo, sharedMats.decalMat);
          decal.rotation.x = -Math.PI / 2;
          decal.position.set(z.x, z.y + 0.018, z.z);
          groupRef.current.add(decal);
          bloodDecalsRef.current.push(decal);
        }
        // Enforce performance-friendly corpse cap
        const deadList = entitiesRef.current.filter((e) => e.state === 'dead').sort((a, b) => a.deadAt - b.deadAt);
        if (deadList.length > MAX_CORPSES) {
          deadList[0].rig.root.visible = false;
        }
      } else {
        z.targetX = camera.position.x;
        z.targetZ = camera.position.z;
        z.state = 'stagger';
        z.stateTimer = 0;
        audio.playVocal(z.arch, [z.x, z.y + 1.4, z.z], 'hit');
      }

      onHitConfirm({
        hit: true,
        part: hitPart,
        damage: dmg,
        killed: z.hp <= 0,
        archetypeName: z.arch.name,
        point: [h.point.x, h.point.y, h.point.z],
      });
      return;
    }
    onHitConfirm({ hit: false, part: 'torso', damage: 0, killed: false });
  }, [active, paused, fireSignal, weaponItemId, weaponDamage, camera, collision, audio, onHitConfirm, sharedMats]);

  // Expose read-only QA telemetry (no spawning/teleporting hacks)
  useEffect(() => {
    window.__DEAD_ZONE_ZOMBIES__ = {
      getStats: () => {
        const list = entitiesRef.current;
        const alive = list.filter((z) => z.state !== 'dead');
        const chasing = alive.filter((z) => z.state === 'chase' || z.state === 'attack').length;
        const bossesAlive = alive.filter((z) => z.arch.tier === 'boss').length;
        let nearestDist = Infinity;
        for (const z of alive) {
          const d = Math.hypot(z.x - camera.position.x, z.z - camera.position.z);
          if (d < nearestDist) nearestDist = d;
        }
        return {
          total: list.length,
          alive: alive.length,
          corpses: list.length - alive.length,
          chasing,
          bossesAlive,
          nearestDist: Number((nearestDist === Infinity ? 0 : nearestDist).toFixed(2)),
        };
      },
      getNearest: () => {
        let best: ZombieEntity | null = null;
        let bestD = Infinity;
        for (const z of entitiesRef.current) {
          if (z.state === 'dead') continue;
          const d = Math.hypot(z.x - camera.position.x, z.z - camera.position.z);
          if (d < bestD) {
            bestD = d;
            best = z;
          }
        }
        if (!best) return null;
        return {
          id: best.id,
          name: best.arch.name,
          dist: Number(bestD.toFixed(2)),
          hp: best.hp,
          state: best.state,
          pos: [Number(best.x.toFixed(2)), Number(best.y.toFixed(2)), Number(best.z.toFixed(2))],
        };
      },
      getBosses: () =>
        entitiesRef.current
          .filter((z) => z.arch.tier === 'boss')
          .map((z) => ({
            name: z.arch.name,
            hp: z.hp,
            maxHp: z.maxHp,
            state: z.state,
            pos: [Number(z.x.toFixed(2)), Number(z.y.toFixed(2)), Number(z.z.toFixed(2))],
          })),
    };
    return () => {
      delete window.__DEAD_ZONE_ZOMBIES__;
    };
  }, [camera]);

  useFrame((state, rawDelta) => {
    if (!active || paused) return;
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const nowSec = performance.now() / 1000;
    const px = camera.position.x;
    const py = camera.position.y - 1.65;
    const pz = camera.position.z;
    playerHitGraceRef.current = Math.max(0, playerHitGraceRef.current - dt);

    audio.updateListener(px, camera.position.y, pz, camera.rotation.y);

    // Update transient blood splatter particles
    for (let i = bloodBurstsRef.current.length - 1; i >= 0; i--) {
      const b = bloodBurstsRef.current[i];
      b.life -= dt;
      if (b.life <= 0) {
        scene.remove(b.mesh);
        bloodBurstsRef.current.splice(i, 1);
      } else {
        b.vel.y -= 9.5 * dt;
        b.mesh.position.addScaledVector(b.vel, dt);
      }
    }

    const noiseRange = playerRunning ? 19 : playerMoving ? (playerStealth ? 4.5 : 10.5) : 0;
    let chasingCount = 0;
    let bossNear = false;
    let closestAlive = Infinity;

    for (const z of entitiesRef.current) {
      const dist = Math.hypot(px - z.x, pz - z.z);
      const dy = Math.abs(py - z.y);

      if (z.state !== 'dead') {
        if (dist < closestAlive) closestAlive = dist;
        if (z.state === 'chase' || z.state === 'attack') chasingCount += 1;
        if (z.arch.tier === 'boss' && dist < 24 && dy < 4.5) bossNear = true;
      }

      // Persistent corpse gradual visual decay (skip distant corpses to save CPU/GPU)
      if (z.state === 'dead') {
        if (dist < 36) {
          const age = Math.max(0, nowSec - z.deadAt);
          const targetDecay = Math.min(1, age / 90);
          if (Math.abs(targetDecay - z.decayFactor) > 0.06) {
            z.decayFactor = targetDecay;
            z.rig.applyDecay(targetDecay);
          }
          animateZombieRig(z.rig, z.arch, 'dead', t, z.phase, z.stateTimer, z.deathPose, z.crippled);
        }
        continue;
      }

      // Hierarchical AI & animation LOD: distant zombies sleep smoothly for steady frame rate
      if (dist > 64) continue;
      if (dist > 36) {
        z.lodTick = (z.lodTick + 1) % 6;
        if (z.lodTick !== 0) continue;
      } else if (dist > 19) {
        z.lodTick = (z.lodTick + 1) % 3;
        if (z.lodTick !== 0) continue;
      }

      z.stateTimer += dt;
      z.attackCd = Math.max(0, z.attackCd - dt);
      z.vocalCd -= dt;

      // Multi-sense detection (sight cone boosted by flashlight + hearing)
      const sameFloor = dy < 3.4;
      const sightBoost = flashlightOn ? 1.28 : 0.78;
      const effectiveSight = z.arch.sightRange * sightBoost * (playerStealth ? 0.65 : 1.0);
      const canSee = sameFloor && dist < effectiveSight;
      const canHear = sameFloor && dist < Math.max(noiseRange, z.arch.isScreamer ? 12 : 0) && noiseRange > 0;

      // Terrifying non-repetitive infected vocalizations (frequent when chasing!)
      if (z.vocalCd <= 0 && dist < 44 && (sameFloor || z.arch.tier === 'boss' || z.arch.isScreamer)) {
        z.vocalCd =
          z.state === 'chase'
            ? 2.4 + Math.random() * 2.4
            : 5.5 + Math.random() * 7.5;
        audio.playVocal(
          z.arch,
          [z.x, z.y + 1.4, z.z],
          z.state === 'chase' ? 'alert' : 'idle'
        );
      }

      // State transitions
      if (z.state === 'stagger') {
        if (z.stateTimer >= 0.38) {
          z.state = 'chase';
          z.stateTimer = 0;
        }
      } else if (z.state === 'scream') {
        if (z.stateTimer >= 1.15) {
          z.state = 'chase';
          z.stateTimer = 0;
        }
      } else if (z.state === 'attack') {
        // 0.00–0.56s wind-up telegraph (player can dodge/retreat!); 0.56s strike check; 0.56–0.92s recovery
        if (z.stateTimer >= 0.56 && !z.attackStruck) {
          z.attackStruck = true;
          if (sameFloor && dist <= z.arch.attackRange + 0.32 && playerHitGraceRef.current <= 0) {
            playerHitGraceRef.current = 1.15; // prevents multi-zombie instant chain damage
            const parts: ('torso' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg')[] = [
              'torso',
              'leftArm',
              'rightArm',
              'leftLeg',
              'rightLeg',
            ];
            const part = parts[Math.floor(Math.random() * parts.length)];
            onPlayerDamaged(
              z.arch.attackDamage,
              part,
              Math.random() < z.arch.bleedChance,
              z.arch.infectionAmount
            );
          }
        }
        if (z.stateTimer >= 0.92) {
          z.attackCd = z.arch.attackCooldown;
          z.attackStruck = false;
          z.state = 'chase';
          z.stateTimer = 0;
        }
      } else if (z.state === 'lurk') {
        if ((sameFloor && dist < 6.8) || (canHear && dist < 8.5)) {
          z.state = 'chase';
          z.stateTimer = 0;
          audio.playVocal(z.arch, [z.x, z.y + 1.4, z.z], 'alert');
        }
      } else if (z.state === 'chase') {
        if (canSee) {
          z.targetX = px;
          z.targetZ = pz;
        }
        if (sameFloor && dist <= z.arch.attackRange && z.attackCd <= 0) {
          z.state = 'attack';
          z.attackStruck = false;
          z.stateTimer = 0;
          audio.playVocal(z.arch, [z.x, z.y + 1.4, z.z], 'attack');
        } else if (dist > effectiveSight * 1.65 || !sameFloor) {
          z.state = 'search';
          z.stateTimer = 0;
        }
      } else {
        // idle / wander / investigate / search
        if (canSee || canHear) {
          z.targetX = px;
          z.targetZ = pz;
          if (z.arch.isScreamer && !z.screamUsed && canSee) {
            z.screamUsed = true;
            z.state = 'scream';
            z.stateTimer = 0;
            audio.playVocal(z.arch, [z.x, z.y + 1.5, z.z], 'scream');
            emitNoiseAlert(px, py, pz, 28, true);
          } else {
            z.state = canSee ? 'chase' : 'investigate';
            z.stateTimer = 0;
            if (canSee) audio.playVocal(z.arch, [z.x, z.y + 1.4, z.z], 'alert');
          }
        } else if (z.state === 'idle' && z.stateTimer > 5 + (z.phase % 5)) {
          z.targetX = z.homeX + (Math.random() - 0.5) * 9;
          z.targetZ = z.homeZ + (Math.random() - 0.5) * 9;
          z.state = 'wander';
          z.stateTimer = 0;
        } else if (z.state === 'search' && z.stateTimer > 7) {
          z.targetX = z.homeX;
          z.targetZ = z.homeZ;
          z.state = 'wander';
          z.stateTimer = 0;
        }
      }

      // Locomotion with smooth acceleration & shared spatial-hashed CollisionWorld
      const movingState =
        z.state === 'chase' || z.state === 'wander' || z.state === 'investigate' || z.state === 'search';
      if (movingState) {
        const dx = z.targetX - z.x;
        const dz = z.targetZ - z.z;
        const dGoal = Math.hypot(dx, dz);
        if (dGoal > 0.65) {
          const baseSpd = z.state === 'chase' ? z.arch.chaseSpeed : z.arch.walkSpeed;
          const targetSpd = z.crippled ? baseSpd * 0.52 : baseSpd;
          z.curSpeed += (targetSpd - z.curSpeed) * Math.min(1, dt * 3.8);
          const nx = z.x + (dx / dGoal) * z.curSpeed * dt;
          const nz = z.z + (dz / dGoal) * z.curSpeed * dt;
          const res = collision.resolveHorizontal(nx, nz, z.y, 0.34, z.arch.isCrawler ? 0.65 : 1.72);
          z.x = res.x;
          z.z = res.z;
          const g = collision.getGroundHeight(z.x, z.z, z.y);
          z.y = g.y;
          const tyaw = Math.atan2(dx, dz);
          z.yaw += Math.sin(tyaw - z.yaw) * Math.min(1, dt * 5.2);
        } else if (z.state !== 'chase') {
          z.curSpeed = 0;
          z.state = 'idle';
          z.stateTimer = 0;
        }
      } else {
        z.curSpeed *= Math.pow(0.08, dt);
        if (z.state === 'attack' || z.state === 'scream') {
          const tyaw = Math.atan2(px - z.x, pz - z.z);
          z.yaw += Math.sin(tyaw - z.yaw) * Math.min(1, dt * 6.5);
        }
      }

      z.rig.root.position.set(z.x, z.y, z.z);
      z.rig.root.rotation.y = z.yaw;
      if (dist < 46) {
        animateZombieRig(z.rig, z.arch, z.state, t, z.phase, z.stateTimer, z.deathPose, z.crippled);
      }
    }

    // Update muzzle flash light pulse near camera barrel
    if (muzzleLightRef.current) {
      if (muzzleTimerRef.current > 0) {
        muzzleTimerRef.current = Math.max(0, muzzleTimerRef.current - dt);
        const fwd = tmpFwdRef.current.set(0, 0, -0.75).applyQuaternion(camera.quaternion);
        muzzleLightRef.current.position.copy(camera.position).add(fwd);
        muzzleLightRef.current.intensity = (muzzleTimerRef.current / 0.065) * 16;
      } else {
        muzzleLightRef.current.intensity = 0;
      }
    }

    // Active recruited companion combat assist against visible nearby zombies
    if (companionNodesRef && companionNodesRef.current.length > 0) {
      compAttackCdRef.current -= dt;
      if (compAttackCdRef.current <= 0) {
        compAttackCdRef.current = 2.25;
        for (const comp of companionNodesRef.current) {
          let target: ZombieEntity | null = null;
          let bestD = 12.5;
          for (const z of entitiesRef.current) {
            if (z.state === 'dead' || Math.abs(z.y - comp.y) > 2.6) continue;
            const d = Math.hypot(z.x - comp.x, z.z - comp.z);
            if (d < bestD && collision.hasLineOfSight(comp.x, comp.y + 1.4, comp.z, z.x, z.y + 1.2, z.z)) {
              bestD = d;
              target = z;
            }
          }
          if (target) {
            const isGun = comp.weaponItemId === 'pistol_9mm' && bestD > 2.4;
            if (!isGun && bestD > 2.9) continue;
            const dmg = isGun ? 24 : 14;
            target.hp = Math.max(0, target.hp - dmg);
            spawnBloodBurst(new THREE.Vector3(target.x, target.y + 1.25, target.z), 4);
            if (isGun) {
              audioManager.playFile('/audio/weapons/pistol_fire_ext.wav', {
                bus: 'weapons',
                pos: [comp.x, comp.y + 1.4, comp.z],
                volume: 0.55,
              });
            }
            if (target.hp <= 0) {
              target.state = 'dead';
              target.deadAt = performance.now() / 1000;
              target.stateTimer = 0;
              audio.playVocal(target.arch, [target.x, target.y + 1.4, target.z], 'death');
              onHitConfirm({
                hit: true,
                part: 'torso',
                damage: dmg,
                killed: true,
                archetypeName: target.arch.name,
              });
            } else {
              target.state = 'stagger';
              target.stateTimer = 0;
            }
            break;
          }
        }
      }
    }

    // Smart nearest-visible-zombie targeting ring + throttled HUD update
    targetTimerRef.current += dt;
    if (targetTimerRef.current >= 0.14) {
      targetTimerRef.current = 0;
      const smart = findSmartTarget(24, 0.35);
      if (targetRingRef.current) {
        if (smart) {
          targetRingRef.current.visible = true;
          targetRingRef.current.position.set(smart.entity.x, smart.entity.y + 0.05, smart.entity.z);
          const pulse = 1 + Math.sin(t * 7.5) * 0.09;
          targetRingRef.current.scale.set(pulse, pulse, 1);
          const mat = targetRingRef.current.material as THREE.MeshBasicMaterial;
          mat.color.set(smart.dist <= 4.0 ? '#ff6f59' : '#f0b85c');
        } else {
          targetRingRef.current.visible = false;
        }
      }
      if (onTargetChange) {
        const key = smart ? `${smart.entity.id}:${smart.entity.hp}:${Math.round(smart.dist * 2)}:${smart.dist <= 4.0}` : '';
        if (key !== lastTargetKeyRef.current) {
          lastTargetKeyRef.current = key;
          onTargetChange(
            smart
              ? {
                  id: smart.entity.id,
                  name: smart.entity.arch.name,
                  hp: smart.entity.hp,
                  maxHp: smart.entity.maxHp,
                  dist: smart.dist,
                  inMelee: smart.dist <= 4.0,
                }
              : null
          );
        }
      }
    }

    // Drive adaptive cinematic horror music mood seamlessly from live threat level!
    if (bossNear) audioManager.setMusicMood('boss');
    else if (chasingCount >= 2) audioManager.setMusicMood('chase');
    else if (chasingCount === 1 || closestAlive < 14) audioManager.setMusicMood('tension');
    else audioManager.setMusicMood('exploration');
  });

  if (!active) return null;

  return (
    <group ref={groupRef} name="ZombieEcosystem">
      <pointLight ref={muzzleLightRef} color="#ffcf88" intensity={0} distance={14} decay={2} />
      <mesh ref={targetRingRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.52, 0.68, 28]} />
        <meshBasicMaterial color="#f0b85c" transparent opacity={0.78} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {built.entities.map((z) => (
        <primitive key={z.id} object={z.rig.root} />
      ))}
      {built.decals.map((d, idx) => (
        <primitive key={`bd_${idx}`} object={d} />
      ))}
    </group>
  );
}
