import * as THREE from 'three';
import type { ZombieAIState, ZombieArchetype, ZombieDeathPose } from './types';
import { getSharedZombieTextures } from './zombieTextures';

export interface ZombieRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Mesh;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  materials: {
    skin: THREE.MeshStandardMaterial;
    face: THREE.MeshStandardMaterial;
    cloth: THREE.MeshStandardMaterial;
    secondary: THREE.MeshStandardMaterial;
    wound: THREE.MeshStandardMaterial;
    metal: THREE.MeshStandardMaterial;
  };
  applyDecay: (factor: number) => void;
  dispose: () => void;
}

function tagHitPart(obj: THREE.Object3D, zombieId: string, part: 'head' | 'torso' | 'arm' | 'leg'): void {
  obj.userData = { zombieId, hitPart: part };
}

/** Build an anatomically realistic, gaunt/damaged infected human rig for any of the 16 archetypes */
export function buildZombieRig(zombieId: string, arch: ZombieArchetype): ZombieRig {
  const tex = getSharedZombieTextures();
  const root = new THREE.Group();
  root.scale.setScalar(arch.heightScale);
  root.name = `Zombie_${arch.id}_${zombieId}`;

  const skin = new THREE.MeshStandardMaterial({
    color: arch.skinTint,
    map: tex.skinAlbedo,
    bumpMap: tex.skinBump,
    bumpScale: 0.015,
    roughness: 0.72,
    metalness: 0.04,
  });
  const face = new THREE.MeshStandardMaterial({
    color: arch.skinTint,
    map: tex.faceAlbedo,
    bumpMap: tex.skinBump,
    bumpScale: 0.018,
    roughness: 0.68,
    metalness: 0.04,
  });
  const cloth = new THREE.MeshStandardMaterial({
    color: arch.clothColor,
    map: tex.clothAlbedo,
    bumpMap: tex.clothBump,
    bumpScale: 0.012,
    roughness: 0.94,
    metalness: 0.03,
  });
  const secondary = new THREE.MeshStandardMaterial({
    color: arch.clothSecondary,
    map: tex.clothAlbedo,
    roughness: 0.9,
    metalness: 0.06,
  });
  const wound = new THREE.MeshStandardMaterial({
    color: '#4f1512',
    roughness: 0.42,
    metalness: 0.08,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: '#31363b',
    roughness: 0.46,
    metalness: 0.78,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: arch.eyeColor });
  const socketMat = new THREE.MeshBasicMaterial({ color: '#110d0d' });
  const hairMat = new THREE.MeshStandardMaterial({ color: arch.hairColor, roughness: 0.96 });
  const teethMat = new THREE.MeshStandardMaterial({ color: '#8f8973', roughness: 0.65 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: '#6b7568',
    transparent: true,
    opacity: 0.52,
    roughness: 0.35,
    metalness: 0.45,
  });

  const em = arch.emaciation;
  const bw = arch.buildWidth;

  const hips = new THREE.Group();
  hips.position.set(0, arch.isCrawler ? 0.24 : 0.91, 0);
  root.add(hips);

  // Pelvis
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.142 * em, 0.132 * em, 0.15, 10),
    arch.clothing === 'hospital_gown' || arch.clothing === 'nurse_uniform' ? cloth : secondary
  );
  pelvis.scale.set(1.04, 1.0, 0.68);
  pelvis.castShadow = true;
  tagHitPart(pelvis, zombieId, 'torso');
  hips.add(pelvis);

  // Torso (gaunt tapered ribcage, hunched forward)
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  hips.add(torso);

  const chestTop = 0.185 * em;
  const waist = 0.122 * em;
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(chestTop, waist, 0.48, 12), cloth);
  chest.scale.set(1.06, 1.0, 0.64);
  chest.position.set(0, 0.24, 0);
  chest.castShadow = true;
  chest.receiveShadow = true;
  tagHitPart(chest, zombieId, 'torso');
  torso.add(chest);

  // Exposed necrotic wound slash across torso
  const torsoWound = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.025), wound);
  torsoWound.position.set(0.04, 0.28, chestTop * 0.62);
  torsoWound.rotation.z = -0.35;
  torso.add(torsoWound);

  // Identity-specific clothing geometry
  if (arch.clothing === 'hospital_gown' || arch.clothing === 'nurse_uniform') {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.145 * em, 0.185 * em, 0.34, 10), cloth);
    skirt.position.set(0, -0.1, 0);
    skirt.scale.set(1.0, 1.0, 0.72);
    tagHitPart(skirt, zombieId, 'torso');
    torso.add(skirt);
  }
  if (arch.clothing === 'doctor_coat' || arch.clothing === 'surgeon_apron') {
    const coatTail = new THREE.Mesh(new THREE.BoxGeometry(0.32 * bw, 0.42, 0.2), arch.clothing === 'surgeon_apron' ? secondary : cloth);
    coatTail.position.set(0, -0.06, -0.02);
    tagHitPart(coatTail, zombieId, 'torso');
    torso.add(coatTail);
    if (arch.clothing === 'surgeon_apron') {
      // Blood-soaked heavy front surgical apron
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.28 * bw, 0.62, 0.03), wound);
      apron.position.set(0, 0.08, chestTop * 0.65 + 0.01);
      torso.add(apron);
    }
  }
  if (arch.clothing === 'security_uniform' || arch.clothing === 'riot_armor') {
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.34 * bw, 0.36, 0.24), secondary);
    vest.position.set(0, 0.26, 0);
    vest.castShadow = true;
    tagHitPart(vest, zombieId, 'torso');
    torso.add(vest);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.32 * bw, 0.048, 0.22), metal);
    belt.position.set(0, 0.01, 0);
    torso.add(belt);
    if (arch.clothing === 'riot_armor') {
      for (const sx of [-0.19 * bw, 0.19 * bw]) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.16), metal);
        pad.position.set(sx, 0.44, 0);
        torso.add(pad);
      }
    }
  }
  if (arch.clothing === 'hazmat_suit') {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.34, 8), metal);
    tank.position.set(0, 0.26, -0.17);
    torso.add(tank);
  }

  // Gaunt neck & skull with sunken sockets, cataracts, crooked gaping jaw & wounds
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.13, 8), skin);
  neck.position.set(0, 0.52, 0.02);
  neck.rotation.x = 0.22;
  tagHitPart(neck, zombieId, 'head');
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.65, 0.035);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.104, 16, 14), face);
  skull.scale.set(0.92, 1.12, 0.96);
  skull.castShadow = true;
  tagHitPart(skull, zombieId, 'head');
  head.add(skull);

  // Sunken dark orbital sockets + small milky/cataract irises
  for (const sx of [-0.034, 0.034]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), socketMat);
    socket.scale.set(1.15, 0.88, 0.55);
    socket.position.set(sx, 0.018, 0.088);
    head.add(socket);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 6, 6), eyeMat);
    eye.position.set(sx, 0.018, 0.095);
    head.add(eye);
  }

  // Damaged nose cavity
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.028, 6), wound);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.012, 0.098);
  head.add(nose);

  // Hinged jaw (opens wider when screaming / biting!)
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.044, 0.082), skin);
  jaw.position.set(0, -0.072, 0.04);
  tagHitPart(jaw, zombieId, 'head');
  head.add(jaw);

  const mouthCav = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.028, 0.035), socketMat);
  mouthCav.position.set(0, -0.048, 0.082);
  head.add(mouthCav);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.008, 0.012), teethMat);
  teeth.position.set(0, -0.038, 0.094);
  head.add(teeth);

  // Patchy damaged hair
  if (arch.hasHair) {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.106, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.44),
      hairMat
    );
    hair.position.set(0.004, 0.032, -0.014);
    hair.rotation.z = 0.08;
    head.add(hair);
  }

  // Identity headwear
  if (arch.clothing === 'nurse_uniform') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.06), cloth);
    cap.position.set(0, 0.115, -0.01);
    cap.rotation.z = -0.18;
    head.add(cap);
  } else if (arch.clothing === 'hazmat_suit') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 10), cloth);
    hood.position.set(0, 0.01, -0.01);
    head.add(hood);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.078, 0.05), visorMat);
    visor.position.set(0, 0.016, 0.108);
    head.add(visor);
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.055, 8), metal);
    mask.rotation.x = Math.PI / 2;
    mask.position.set(0, -0.044, 0.122);
    head.add(mask);
  } else if (arch.clothing === 'surgeon_apron') {
    // Boss: surgical headlamp band + faint metallic reflector
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.008, 6, 14), metal);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.068, 0);
    head.add(band);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 10), new THREE.MeshBasicMaterial({ color: '#c4b898' }));
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, 0.068, 0.108);
    head.add(disc);
  } else if (arch.clothing === 'riot_armor') {
    // Boss: cracked tactical helmet + broken visor
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.124, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), metal);
    helm.position.set(0, 0.02, -0.008);
    head.add(helm);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.058, 0.04), visorMat);
    visor.position.set(-0.012, 0.016, 0.11);
    visor.rotation.z = -0.14; // cracked lopsided
    head.add(visor);
  }

  // Arms (gaunt, elongated reach)
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (chestTop * 1.05 + 0.015), 0.42, 0);
    torso.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * em, 0.036 * em, 0.28, 8), cloth);
    upper.position.set(0, -0.14, 0);
    upper.castShadow = true;
    tagHitPart(upper, zombieId, 'arm');
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    // Torn sleeve exposing infected forearm flesh
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.034 * em, 0.028 * em, 0.26, 8), skin);
    forearm.position.set(0, -0.13, 0);
    forearm.castShadow = true;
    tagHitPart(forearm, zombieId, 'arm');
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.072, 0.052), skin);
    hand.position.set(0, -0.28, 0.01);
    tagHitPart(hand, zombieId, 'arm');
    elbow.add(hand);

    return { shoulder, elbow };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Boss weapon props (bone cleaver / riot baton)
  if (arch.id === 'chief_surgeon') {
    const cleaver = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.34, 0.095), metal);
    cleaver.position.set(0, -0.32, 0.12);
    cleaver.rotation.x = Math.PI / 2 - 0.25;
    rightArm.elbow.add(cleaver);
  } else if (arch.id === 'warden_brute') {
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.56, 8), metal);
    baton.position.set(0, -0.3, 0.14);
    baton.rotation.x = Math.PI / 2 - 0.25;
    rightArm.elbow.add(baton);
  }

  // Legs (omitted or damaged flat on crawler)
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.088 * em, -0.04, 0);
    hips.add(hip);
    const thighLen = arch.isCrawler ? 0.28 : 0.43;
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064 * em, 0.05 * em, thighLen, 8),
      arch.clothing === 'hospital_gown' ? skin : secondary
    );
    thigh.position.set(0, -thighLen / 2, 0);
    thigh.castShadow = true;
    tagHitPart(thigh, zombieId, 'leg');
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -thighLen, 0);
    hip.add(knee);
    if (!arch.isCrawler) {
      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.048 * em, 0.038 * em, 0.39, 8), skin);
      calf.position.set(0, -0.195, 0);
      calf.castShadow = true;
      tagHitPart(calf, zombieId, 'leg');
      knee.add(calf);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.082, 0.21), metal);
      foot.position.set(0, -0.415, 0.04);
      knee.add(foot);
    } else {
      const stump = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 6), wound);
      stump.position.set(0, -0.02, 0);
      knee.add(stump);
    }
    return { hip, knee };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const baseSkinCol = new THREE.Color(arch.skinTint);
  const baseClothCol = new THREE.Color(arch.clothColor);
  const decayTarget = new THREE.Color('#282522');

  const applyDecay = (factor: number) => {
    const f = Math.max(0, Math.min(1, factor));
    skin.color.copy(baseSkinCol).lerp(decayTarget, f * 0.65);
    face.color.copy(baseSkinCol).lerp(decayTarget, f * 0.65);
    cloth.color.copy(baseClothCol).lerp(decayTarget, f * 0.5);
  };

  return {
    root,
    hips,
    torso,
    head,
    jaw,
    leftShoulder: leftArm.shoulder,
    rightShoulder: rightArm.shoulder,
    leftElbow: leftArm.elbow,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    rightHip: rightLeg.hip,
    leftKnee: leftLeg.knee,
    rightKnee: rightLeg.knee,
    materials: { skin, face, cloth, secondary, wound, metal },
    applyDecay,
    dispose: () => {
      const geos = new Set<THREE.BufferGeometry>();
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry && !geos.has(m.geometry)) {
          geos.add(m.geometry);
          m.geometry.dispose();
        }
      });
      [skin, face, cloth, secondary, wound, metal, eyeMat, socketMat, hairMat, teethMat, visorMat].forEach((m) =>
        m.dispose()
      );
    },
  };
}

/** Procedural multi-state animation tailored per zombie archetype */
export function animateZombieRig(
  rig: ZombieRig,
  arch: ZombieArchetype,
  state: ZombieAIState,
  t: number,
  phase: number,
  stateTimer: number,
  deathPose: ZombieDeathPose,
  crippled: boolean
): void {
  const tt = t + phase;

  if (state === 'dead') {
    if (deathPose === 'fall_back') {
      rig.hips.position.y = 0.14;
      rig.hips.rotation.set(-Math.PI / 2, 0, 0.12);
      rig.torso.rotation.set(0.06, 0, 0);
      rig.leftShoulder.rotation.set(-0.35, 0, 0.55);
      rig.rightShoulder.rotation.set(-0.2, 0, -0.68);
      rig.leftHip.rotation.x = 0.08;
      rig.rightHip.rotation.x = -0.15;
    } else if (deathPose === 'fall_front') {
      rig.hips.position.y = 0.13;
      rig.hips.rotation.set(Math.PI / 2, 0, -0.1);
      rig.torso.rotation.set(0.05, 0, 0);
      rig.leftShoulder.rotation.set(-0.6, 0, 0.45);
      rig.rightShoulder.rotation.set(-0.9, 0, -0.32);
    } else {
      rig.hips.position.y = 0.19;
      rig.hips.rotation.set(-1.1, 0.35, 0.55);
      rig.torso.rotation.set(0.5, 0, 0.35);
      rig.leftKnee.rotation.x = 1.6;
      rig.rightKnee.rotation.x = 1.3;
    }
    rig.jaw.position.y = -0.078;
    return;
  }

  if (arch.isCrawler) {
    const move = state === 'chase' || state === 'wander' || state === 'investigate';
    const r = state === 'chase' ? 6.2 : 3.2;
    const s = move ? Math.sin(tt * r) : Math.sin(tt * 1.4) * 0.25;
    rig.hips.position.y = 0.19;
    rig.hips.rotation.set(1.22, 0, s * 0.08);
    rig.torso.rotation.set(0.18, s * 0.14, 0);
    rig.head.rotation.set(-0.95, Math.sin(tt * 2.1) * 0.18, 0);
    rig.leftShoulder.rotation.set(-1.45 + s * 0.55, 0, 0.18);
    rig.rightShoulder.rotation.set(-1.45 - s * 0.55, 0, -0.18);
    rig.leftElbow.rotation.x = -0.4;
    rig.rightElbow.rotation.x = -0.4;
    rig.leftHip.rotation.x = 0.2;
    rig.rightHip.rotation.x = 0.2;
    rig.jaw.position.y = state === 'attack' ? -0.094 : -0.074;
    return;
  }

  if (state === 'scream') {
    rig.hips.position.y = 0.89;
    rig.hips.rotation.set(0, 0, 0);
    rig.torso.rotation.set(-0.22 + Math.sin(tt * 18) * 0.03, 0, Math.sin(tt * 14) * 0.04);
    rig.head.rotation.set(-0.48, Math.sin(tt * 22) * 0.08, 0);
    rig.jaw.position.y = -0.105; // wide shriek gape
    rig.leftShoulder.rotation.set(-1.2, 0, 0.48);
    rig.rightShoulder.rotation.set(-1.2, 0, -0.48);
    return;
  }

  if (state === 'stagger') {
    const k = Math.sin(Math.min(1, stateTimer * 3) * Math.PI);
    rig.hips.position.y = 0.88;
    rig.torso.rotation.set(-0.32 * k, 0.12 * k, 0.14 * k);
    rig.head.rotation.set(-0.36 * k, 0.2 * k, 0);
    rig.leftShoulder.rotation.set(-0.8 * k, 0, 0.4);
    rig.rightShoulder.rotation.set(-0.5 * k, 0, -0.4);
    return;
  }

  if (state === 'lurk') {
    const twitch = Math.sin(tt * 7.5) > 0.94 ? 0.14 : 0;
    rig.hips.position.y = 0.56;
    rig.hips.rotation.set(0, 0, 0);
    rig.torso.rotation.set(0.62, 0, 0.08);
    rig.head.rotation.set(-0.22, Math.sin(tt * 0.8) * 0.12 + twitch, 0.12);
    rig.leftHip.rotation.x = -0.95;
    rig.rightHip.rotation.x = -0.95;
    rig.leftKnee.rotation.x = 1.35;
    rig.rightKnee.rotation.x = 1.35;
    rig.leftShoulder.rotation.set(-0.55, 0, 0.12);
    rig.rightShoulder.rotation.set(-0.55, 0, -0.12);
    rig.jaw.position.y = -0.072;
    return;
  }

  if (state === 'attack') {
    rig.hips.position.y = 0.9;
    rig.hips.rotation.set(0, 0, 0);
    if (stateTimer < 0.56) {
      // Phase 1: readable wind-up telegraph — pulls back, raises arms high, opens jaw wide!
      const p = Math.min(1, stateTimer / 0.56);
      rig.torso.rotation.set(arch.hunchAngle - 0.24 * p, -0.18 * p, 0);
      rig.head.rotation.set(-0.26 * p, 0.12 * p, 0.06 * p);
      rig.jaw.position.y = -0.078 - 0.025 * p;
      rig.leftShoulder.rotation.set(-2.35 * p, 0, 0.34);
      rig.rightShoulder.rotation.set(-2.45 * p, 0, -0.34);
      rig.leftElbow.rotation.x = -0.58;
      rig.rightElbow.rotation.x = -0.62;
    } else {
      // Phase 2: lunge strike downward
      const strike = Math.min(1, (stateTimer - 0.56) / 0.26);
      rig.torso.rotation.set(arch.hunchAngle + 0.34 * strike, 0.22 * strike, 0);
      rig.head.rotation.set(-0.14, -0.12 * strike, 0.08);
      rig.jaw.position.y = -0.098;
      rig.leftShoulder.rotation.set(-2.35 + 1.55 * strike, 0, 0.12);
      rig.rightShoulder.rotation.set(-2.45 + 1.65 * strike, 0, -0.12);
      rig.leftElbow.rotation.x = -0.32;
      rig.rightElbow.rotation.x = -0.32;
    }
    return;
  }

  const moving = state === 'wander' || state === 'investigate' || state === 'chase' || state === 'search';
  const chasing = state === 'chase';
  const limping = Boolean(arch.isLimping) || crippled;
  // Stride rate synchronized with balanced zombie speeds (~30% slower normal zombies!)
  const rate = chasing ? (arch.chaseSpeed > 2.6 ? 8.2 : 5.6) : limping ? 3.0 : 3.6;
  const amp = chasing ? 0.66 : limping ? 0.34 : 0.38;
  const s = moving ? Math.sin(tt * rate) : Math.sin(tt * 1.4) * 0.08;
  const limpDrop = limping && moving ? Math.max(0, s) * 0.14 : 0;

  rig.hips.position.y = 0.9 + Math.abs(s) * (chasing ? 0.04 : 0.015) - limpDrop;
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(
    arch.hunchAngle + (chasing ? 0.16 : 0) + Math.sin(tt * 1.7) * 0.025,
    moving ? s * 0.08 : 0,
    limping ? 0.12 * s : Math.sin(tt * 1.1) * 0.03
  );
  rig.head.rotation.set(
    -arch.hunchAngle * 0.45 + Math.sin(tt * 1.3) * 0.06,
    moving ? Math.sin(tt * 1.8) * 0.16 : Math.sin(tt * 0.9) * 0.24,
    0.08 + (arch.isScreamer ? Math.sin(tt * 5) * 0.06 : 0)
  );
  rig.jaw.position.y = chasing ? -0.088 : -0.072;

  if (moving) {
    rig.leftHip.rotation.x = s * amp;
    rig.rightHip.rotation.x = -s * amp * (limping ? 0.45 : 1.0);
    rig.leftKnee.rotation.x = Math.max(0, -s * amp * 0.85);
    rig.rightKnee.rotation.x = Math.max(0, s * amp * 0.85);
    rig.leftShoulder.rotation.x = chasing ? -1.18 + s * 0.22 : -0.45 - s * 0.35;
    rig.rightShoulder.rotation.x = chasing ? -1.12 - s * 0.24 : -0.4 + s * 0.35;
    rig.leftElbow.rotation.x = chasing ? -0.28 : -0.38;
    rig.rightElbow.rotation.x = chasing ? -0.3 : -0.42;
  } else {
    rig.leftHip.rotation.x = 0.05;
    rig.rightHip.rotation.x = -0.04;
    rig.leftKnee.rotation.x = 0.08;
    rig.rightKnee.rotation.x = 0.06;
    rig.leftShoulder.rotation.set(-0.2 + Math.sin(tt * 1.3) * 0.05, 0, 0.12);
    rig.rightShoulder.rotation.set(-0.24 - Math.sin(tt * 1.5) * 0.05, 0, -0.14);
  }
}
