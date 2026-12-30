import * as THREE from 'three';
import type { AccessoryKind, BackpackKind, CharacterCustomization, CharacterProfile } from './types';
import { getSharedCharacterTextures } from './characterTextures';

export interface CharacterRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  backpackGroup: THREE.Group;
  accessoryGroup: THREE.Group;
  heldWeaponGroup: THREE.Group;
  materials: {
    skin: THREE.MeshStandardMaterial;
    hair: THREE.MeshStandardMaterial;
    jacket: THREE.MeshStandardMaterial;
    shirt: THREE.MeshStandardMaterial;
    trousers: THREE.MeshStandardMaterial;
    shoes: THREE.MeshStandardMaterial;
    gloves: THREE.MeshStandardMaterial;
    gear: THREE.MeshStandardMaterial;
    metal: THREE.MeshStandardMaterial;
  };
  applyCustomization: (c: CharacterCustomization) => void;
  setHeldWeapon: (weaponId: string | null) => void;
  dispose: () => void;
}

function buildHair(head: THREE.Group, style: CharacterProfile['hairStyle'], mat: THREE.Material): void {
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.45), mat);
  cap.scale.set(1.01, 1.08, 1.02);
  cap.position.set(0, 0.036, -0.012);
  cap.castShadow = true;
  head.add(cap);

  switch (style) {
    case 'bob': {
      const wrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.114, 0.122, 0.18, 16, 1, false, Math.PI * 0.34, Math.PI * 1.32),
        mat
      );
      wrap.position.set(0, -0.022, -0.016);
      head.add(wrap);
      break;
    }
    case 'crop_beard': {
      const beard = new THREE.Mesh(
        new THREE.SphereGeometry(0.088, 14, 10, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
        mat
      );
      beard.scale.set(1.06, 0.92, 1.03);
      beard.position.set(0, -0.034, 0.026);
      head.add(beard);
      const stache = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.078, 8), mat);
      stache.rotation.z = Math.PI / 2;
      stache.position.set(0, -0.038, 0.094);
      head.add(stache);
      break;
    }
    case 'ponytail': {
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.015, 0.27, 10), mat);
      tail.position.set(0, -0.035, -0.142);
      tail.rotation.x = 0.44;
      head.add(tail);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), mat);
      knot.position.set(0, 0.046, -0.105);
      head.add(knot);
      // Soft side strands framing temples
      for (const sx of [-0.088, 0.088]) {
        const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.008, 0.14, 6), mat);
        strand.position.set(sx, 0.004, 0.042);
        strand.rotation.z = sx < 0 ? 0.1 : -0.1;
        head.add(strand);
      }
      break;
    }
    case 'buzz_mustache': {
      const stache = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.076, 8), mat);
      stache.rotation.z = Math.PI / 2;
      stache.position.set(0, -0.038, 0.095);
      head.add(stache);
      break;
    }
    case 'asymmetric': {
      const wrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.114, 0.116, 0.15, 16, 1, false, Math.PI * 0.42, Math.PI * 1.15),
        mat
      );
      wrap.position.set(-0.008, -0.015, -0.014);
      head.add(wrap);
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 10), mat);
      fringe.scale.set(0.95, 1.25, 0.6);
      fringe.position.set(-0.068, 0.022, 0.042);
      fringe.rotation.z = 0.25;
      head.add(fringe);
      break;
    }
    case 'curly_short': {
      for (let i = 0; i < 10; i++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), mat);
        const a = (i / 10) * Math.PI * 2;
        puff.position.set(Math.cos(a) * 0.068, 0.106 + (i % 2) * 0.008, Math.sin(a) * 0.064 - 0.012);
        head.add(puff);
      }
      break;
    }
  }
}

function buildBackpackMesh(group: THREE.Group, kind: BackpackKind, gearMat: THREE.Material, metalMat: THREE.Material): void {
  while (group.children.length) group.remove(group.children[0]);
  if (kind === 'none') return;

  if (kind === 'satchel') {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.11), gearMat);
    bag.position.set(0.19, -0.15, -0.11);
    bag.rotation.y = 0.24;
    bag.castShadow = true;
    group.add(bag);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.248, 0.09, 0.118), metalMat);
    flap.position.set(0.19, -0.09, -0.11);
    flap.rotation.y = 0.24;
    group.add(flap);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.48, 0.24), metalMat);
    strap.position.set(0.02, 0.19, 0);
    strap.rotation.z = -0.62;
    group.add(strap);
  } else if (kind === 'field_pack') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.42, 0.17), gearMat);
    pack.position.set(0, 0.24, -0.19);
    pack.castShadow = true;
    group.add(pack);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.31, 10), metalMat);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 0.47, -0.19);
    group.add(roll);
    // Shoulder straps
    for (const sx of [-0.095, 0.095]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.36, 0.03), gearMat);
      s.position.set(sx, 0.32, 0.118);
      group.add(s);
    }
  } else if (kind === 'tactical_rucksack') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.48, 0.21), gearMat);
    pack.position.set(0, 0.24, -0.2);
    pack.castShadow = true;
    group.add(pack);
    for (const px of [-0.19, 0.19]) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.14), metalMat);
      pouch.position.set(px, 0.18, -0.19);
      group.add(pouch);
    }
    for (const sx of [-0.1, 0.1]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.38, 0.032), metalMat);
      s.position.set(sx, 0.32, 0.125);
      group.add(s);
    }
  }
}

function buildAccessoryMesh(group: THREE.Group, kind: AccessoryKind, gearMat: THREE.Material, metalMat: THREE.Material): void {
  while (group.children.length) group.remove(group.children[0]);
  if (kind === 'none') return;

  if (kind === 'stethoscope') {
    const tube = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.011, 8, 16, Math.PI * 1.25), metalMat);
    tube.position.set(0, 0.48, 0.04);
    tube.rotation.x = Math.PI * 0.45;
    group.add(tube);
    const chestPiece = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 10), metalMat);
    chestPiece.rotation.x = Math.PI / 2;
    chestPiece.position.set(-0.08, 0.37, 0.142);
    group.add(chestPiece);
  } else if (kind === 'camera') {
    const cam = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.075, 0.068), metalMat);
    cam.position.set(0, 0.28, 0.155);
    group.add(cam);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.06, 12), gearMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.28, 0.198);
    group.add(lens);
  } else if (kind === 'badge') {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.058, 0.016),
      new THREE.MeshStandardMaterial({ color: '#d4b45e', metalness: 0.88, roughness: 0.26 })
    );
    b.position.set(0.095, 0.36, 0.136);
    group.add(b);
  } else if (kind === 'headset') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.011, 8, 16, Math.PI), metalMat);
    band.position.set(0, 0.69, 0);
    group.add(band);
    for (const sx of [-0.118, 0.118]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.028, 10), gearMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx, 0.67, 0);
      group.add(cup);
    }
  } else if (kind === 'scarf') {
    const sc = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.034, 8, 16), gearMat);
    sc.rotation.x = Math.PI / 2;
    sc.position.set(0, 0.51, 0.008);
    group.add(sc);
  } else if (kind === 'goggles') {
    const g = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.044, 0.048), metalMat);
    g.position.set(0, 0.72, 0.09);
    group.add(g);
    for (const sx of [-0.042, 0.042]) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 10), gearMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(sx, 0.72, 0.114);
      group.add(rim);
    }
  } else if (kind === 'satchel') {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.44, 0.24), gearMat);
    belt.position.set(0, 0.25, 0);
    belt.rotation.z = 0.65;
    group.add(belt);
  }
}

/** Build an articulated, textured, anatomically distinct 3D humanoid rig tailored to a CharacterProfile */
export function buildCharacterRig(profile: CharacterProfile, initialCust?: CharacterCustomization): CharacterRig {
  const cust = initialCust ?? profile.defaultCustomization;
  const tex = getSharedCharacterTextures();
  const root = new THREE.Group();
  root.scale.setScalar(profile.heightScale);

  const skin = new THREE.MeshStandardMaterial({
    color: profile.skinColor,
    roughness: 0.68,
    metalness: 0.03,
    bumpMap: tex.skinMicro,
    bumpScale: 0.003,
  });
  const hair = new THREE.MeshStandardMaterial({ color: profile.hairColor, roughness: 0.86, metalness: 0.06 });
  const jacket = new THREE.MeshStandardMaterial({
    color: cust.jacketColor,
    roughness: 0.88,
    roughnessMap: tex.fabricRough,
    bumpMap: tex.fabricBump,
    bumpScale: 0.008,
    metalness: 0.05,
  });
  const shirt = new THREE.MeshStandardMaterial({
    color: cust.shirtColor,
    roughness: 0.9,
    bumpMap: tex.fabricBump,
    bumpScale: 0.005,
  });
  const trousers = new THREE.MeshStandardMaterial({
    color: cust.trousersColor,
    roughness: 0.92,
    roughnessMap: tex.fabricRough,
    bumpMap: tex.fabricBump,
    bumpScale: 0.007,
  });
  const shoes = new THREE.MeshStandardMaterial({
    color: cust.shoesColor,
    roughness: 0.78,
    metalness: 0.08,
    bumpMap: tex.polymerGrip,
    bumpScale: 0.006,
  });
  const gloves = new THREE.MeshStandardMaterial({
    color: cust.gloveColor === 'none' ? profile.skinColor : cust.gloveColor,
    roughness: cust.gloveColor === 'none' ? 0.68 : 0.82,
    bumpMap: tex.polymerGrip,
    bumpScale: 0.004,
  });
  const gear = new THREE.MeshStandardMaterial({
    color: '#4a4134',
    roughness: 0.88,
    bumpMap: tex.fabricBump,
    bumpScale: 0.007,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: '#343a40',
    map: tex.gunmetalAlbedo,
    roughnessMap: tex.gunmetalRough,
    roughness: 0.42,
    metalness: 0.78,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: profile.eyeColor });
  const pupilDarkMat = new THREE.MeshBasicMaterial({ color: '#0d0e10' });
  const scleraMat = new THREE.MeshBasicMaterial({ color: '#c4c8cc' });
  const f = profile.face ?? {
    jawWidth: 1,
    cheekboneWidth: 1,
    noseScale: 1,
    browThickness: 1,
    browAngle: -0.05,
    lipColor: '#8d6254',
  };
  const lipMat = new THREE.MeshStandardMaterial({ color: f.lipColor, roughness: 0.74 });
  const scarMat = new THREE.MeshStandardMaterial({ color: '#6e453e', roughness: 0.82 });
  const stubbleMat = new THREE.MeshStandardMaterial({
    color: profile.hairColor,
    transparent: true,
    opacity: 0.24,
    roughness: 0.95,
  });

  const bw = profile.buildWidth;
  const isFemale = profile.gender === 'female';

  // Pelvis / Hips root (y = 0.92 standing height)
  const hips = new THREE.Group();
  hips.position.set(0, 0.92, 0);
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(
    new THREE.CylinderGeometry((isFemale ? 0.155 : 0.162) * bw, (isFemale ? 0.164 : 0.152) * bw, 0.16, 16),
    trousers
  );
  pelvisMesh.scale.set(1.06, 1.0, 0.74);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Tapered survival jacket torso + lapels + pockets + belt & buckle
  const torso = new THREE.Group();
  torso.position.set(0, 0.09, 0);
  hips.add(torso);

  const chestTopR = (isFemale ? 0.174 : 0.205) * bw;
  const waistR = (isFemale ? 0.136 : 0.158) * bw;
  const chestMesh = new THREE.Mesh(new THREE.CylinderGeometry(chestTopR, waistR, 0.5, 16), jacket);
  chestMesh.scale.set(1.08, 1.0, 0.68);
  chestMesh.position.set(0, 0.245, 0);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torso.add(chestMesh);

  // Jacket collar + front lapels + chest pockets for authentic worn survival silhouette
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.116, 0.075, 14), jacket);
  collar.position.set(0, 0.495, -0.004);
  torso.add(collar);

  const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.43, 0.028), shirt);
  shirtFront.position.set(0, 0.24, chestTopR * 0.68 - 0.012);
  torso.add(shirtFront);

  for (const sx of [-0.068, 0.068]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.28, 0.02), jacket);
    lapel.position.set(sx, 0.34, chestTopR * 0.68 + 0.002);
    lapel.rotation.z = sx < 0 ? 0.18 : -0.18;
    torso.add(lapel);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.016), jacket);
    pocket.position.set(sx * 1.38, 0.13, waistR * 0.72 + 0.008);
    torso.add(pocket);
  }

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(waistR * 1.03, waistR * 1.03, 0.046, 16), gear);
  belt.scale.set(1.08, 1.0, 0.7);
  belt.position.set(0, 0.01, 0);
  torso.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.046, 0.022), metal);
  buckle.position.set(0, 0.01, waistR * 0.72 + 0.004);
  torso.add(buckle);

  // Neck & sculpted individually proportioned Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.058, 0.12, 12), skin);
  neck.position.set(0, 0.535, 0);
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.675, 0.006);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.108, 22, 18), skin);
  skull.scale.set((isFemale ? 0.91 : 0.96) * f.cheekboneWidth, 1.12, 0.97);
  skull.castShadow = true;
  head.add(skull);

  // Individualized lower jaw silhouette
  const jawShape = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), skin);
  jawShape.scale.set(f.jawWidth * (isFemale ? 0.86 : 0.98), 0.72, 0.86);
  jawShape.position.set(0, -0.056, 0.024);
  head.add(jawShape);

  // Ears
  for (const sx of [-0.098, 0.098]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), skin);
    ear.scale.set(0.45, 1.15, 0.75);
    ear.position.set(sx * f.cheekboneWidth, 0.004, -0.004);
    head.add(ear);
  }

  // Distinct nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014 * f.noseScale, 0.04 * f.noseScale, 8), skin);
  nose.rotation.x = Math.PI / 2 - 0.18;
  nose.position.set(0, -0.014, 0.105);
  head.add(nose);

  // Mouth
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, 0.012), lipMat);
  mouth.position.set(0, -0.054, 0.091);
  head.add(mouth);

  // Optional stubble shading
  if (f.hasStubble && profile.hairStyle !== 'crop_beard') {
    const stubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 12, 10, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
      stubbleMat
    );
    stubble.scale.set(f.jawWidth * 0.98, 0.78, 0.94);
    stubble.position.set(0, -0.044, 0.028);
    head.add(stubble);
  }

  // Optional weathered cheek scar
  if (f.scarSide && f.scarSide !== 'none') {
    const sgn = f.scarSide === 'left' ? -1 : 1;
    const scar = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.038, 0.006), scarMat);
    scar.position.set(sgn * 0.048, -0.012, 0.092);
    scar.rotation.z = sgn * 0.28;
    head.add(scar);
  }

  // Layered eyes: sclera, iris ring, dark pupil, eyelid crease & individualized brow ridge
  for (const sx of [-0.034, 0.034]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), scleraMat);
    sclera.scale.set(1.22, 0.64, 0.58);
    sclera.position.set(sx, 0.016, 0.09);
    head.add(sclera);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 8, 8), eyeMat);
    iris.position.set(sx, 0.016, 0.094);
    head.add(iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 6, 6), pupilDarkMat);
    pupil.position.set(sx, 0.016, 0.098);
    head.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.008 * f.browThickness, 0.015), hair);
    brow.position.set(sx, 0.034, 0.093);
    brow.rotation.z = sx < 0 ? f.browAngle : -f.browAngle;
    head.add(brow);
  }

  // Optional wire-frame glasses (Emmanuel Voss)
  if (f.hasGlasses) {
    const glassFrameMat = new THREE.MeshStandardMaterial({ color: '#1b1e22', metalness: 0.85, roughness: 0.28 });
    for (const sx of [-0.034, 0.034]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0028, 6, 14), glassFrameMat);
      ring.position.set(sx, 0.016, 0.104);
      head.add(ring);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.003, 0.004), glassFrameMat);
    bridge.position.set(0, 0.02, 0.104);
    head.add(bridge);
  }

  buildHair(head, profile.hairStyle, hair);

  // Arms with deltoid shoulder caps, elbow joints, sleeve cuffs & customizable gloves
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (chestTopR * 1.05 + 0.012), 0.435, 0);
    torso.add(shoulder);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), jacket);
    cap.castShadow = true;
    shoulder.add(cap);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.043, 0.27, 12), jacket);
    upper.position.set(0, -0.135, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), jacket);
    elbow.add(elbowCap);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.036, 0.24, 12), jacket);
    forearm.position.set(0, -0.12, 0);
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.032, 10), metal);
    cuff.position.set(0, -0.24, 0);
    elbow.add(cuff);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.072, 0.064), gloves);
    hand.position.set(0, -0.28, 0.012);
    elbow.add(hand);
    return { shoulder, elbow };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const heldWeaponGroup = new THREE.Group();
  heldWeaponGroup.position.set(0, -0.28, 0.025);
  rightArm.elbow.add(heldWeaponGroup);

  // Legs with knee detail & lugged survival boots
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095 * bw, -0.04, 0);
    hips.add(hip);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.061, 0.43, 12), trousers);
    thigh.position.set(0, -0.22, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.047, 0.39, 12), trousers);
    calf.position.set(0, -0.195, 0);
    calf.castShadow = true;
    knee.add(calf);
    const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.088, 0.225), shoes);
    bootUpper.position.set(0, -0.415, 0.042);
    bootUpper.castShadow = true;
    knee.add(bootUpper);
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.022, 0.236), metal);
    bootSole.position.set(0, -0.456, 0.042);
    knee.add(bootSole);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const backpackGroup = new THREE.Group();
  torso.add(backpackGroup);
  const accessoryGroup = new THREE.Group();
  torso.add(accessoryGroup);

  const setHeldWeapon = (weaponId: string | null) => {
    while (heldWeaponGroup.children.length) heldWeaponGroup.remove(heldWeaponGroup.children[0]);
    if (!weaponId) return;
    if (weaponId === 'crowbar' || weaponId === 'heavy_wrench') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.52, 0.026), metal);
      bar.position.set(0, -0.01, 0.14);
      bar.rotation.x = Math.PI / 2 - 0.15;
      heldWeaponGroup.add(bar);
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.038, 0.095), metal);
      hook.position.set(0, 0.02, 0.39);
      heldWeaponGroup.add(hook);
    } else if (weaponId === 'hunting_knife') {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.095, 0.032), gear);
      handle.position.set(0, 0, 0.01);
      handle.rotation.x = Math.PI / 2;
      heldWeaponGroup.add(handle);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.19, 0.034), metal);
      blade.position.set(0, 0.0, 0.13);
      blade.rotation.x = Math.PI / 2;
      heldWeaponGroup.add(blade);
    } else if (weaponId === 'pistol_9mm') {
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.044, 0.195), metal);
      slide.position.set(0, 0.03, 0.08);
      heldWeaponGroup.add(slide);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.17), gear);
      frame.position.set(0, 0.008, 0.068);
      heldWeaponGroup.add(frame);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.092, 0.042), gear);
      grip.position.set(0, -0.032, 0.006);
      grip.rotation.x = -0.22;
      heldWeaponGroup.add(grip);
    }
  };

  const applyCustomization = (c: CharacterCustomization) => {
    jacket.color.set(c.jacketColor);
    shirt.color.set(c.shirtColor);
    trousers.color.set(c.trousersColor);
    shoes.color.set(c.shoesColor);
    if (c.gloveColor === 'none') {
      gloves.color.set(profile.skinColor);
      gloves.roughness = 0.68;
    } else {
      gloves.color.set(c.gloveColor);
      gloves.roughness = 0.84;
    }
    buildBackpackMesh(backpackGroup, c.backpack, gear, metal);
    buildAccessoryMesh(accessoryGroup, c.accessory, gear, metal);
  };
  applyCustomization(cust);

  return {
    root,
    hips,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    rightShoulder: rightArm.shoulder,
    leftElbow: leftArm.elbow,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    rightHip: rightLeg.hip,
    leftKnee: leftLeg.knee,
    rightKnee: rightLeg.knee,
    backpackGroup,
    accessoryGroup,
    heldWeaponGroup,
    materials: { skin, hair, jacket, shirt, trousers, shoes, gloves, gear, metal },
    applyCustomization,
    setHeldWeapon,
    dispose: () => {
      const geos = new Set<THREE.BufferGeometry>();
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry && !geos.has(m.geometry)) {
          geos.add(m.geometry);
          m.geometry.dispose();
        }
      });
      [skin, hair, jacket, shirt, trousers, shoes, gloves, gear, metal, eyeMat, pupilDarkMat, scleraMat, lipMat, scarMat, stubbleMat].forEach((m) =>
        m.dispose()
      );
    },
  };
}

/** Procedural skeletal animator supporting all human survival states cleanly */
export function animateCharacterRig(
  rig: CharacterRig,
  t: number,
  state: 'IDLE' | 'WALKING' | 'RUNNING' | 'CROUCHING' | 'CRAWLING' | 'SITTING' | 'LIMPING' | 'PAIN' | 'DEATH',
  phaseOffset = 0,
  introWave = 0
): void {
  const tt = t + phaseOffset;
  if (state === 'DEATH') {
    rig.hips.position.y = 0.22;
    rig.hips.rotation.x = -Math.PI / 2;
    rig.torso.rotation.set(0.05, 0, 0);
    rig.leftShoulder.rotation.set(-0.4, 0, 0.45);
    rig.rightShoulder.rotation.set(-0.2, 0, -0.55);
    return;
  }

  rig.hips.rotation.x = 0;
  if (state === 'WALKING' || state === 'RUNNING' || state === 'LIMPING') {
    const rate = state === 'RUNNING' ? 10.5 : state === 'LIMPING' ? 4.6 : 6.4;
    const amp = state === 'RUNNING' ? 0.72 : state === 'LIMPING' ? 0.38 : 0.44;
    const s = Math.sin(tt * rate);
    const limpBias = state === 'LIMPING' ? Math.max(0, s) * 0.14 : 0;

    rig.hips.position.y = 0.91 + Math.abs(Math.sin(tt * rate)) * (state === 'RUNNING' ? 0.055 : 0.025) - limpBias;
    rig.torso.rotation.x = state === 'RUNNING' ? 0.14 : state === 'LIMPING' ? 0.12 : 0.03;
    rig.torso.rotation.z = state === 'LIMPING' ? 0.08 * s : 0.02 * s;
    rig.leftHip.rotation.x = s * amp;
    rig.rightHip.rotation.x = -s * amp * (state === 'LIMPING' ? 0.55 : 1);
    rig.leftKnee.rotation.x = Math.max(0, -s * amp * 0.85);
    rig.rightKnee.rotation.x = Math.max(0, s * amp * 0.85);
    rig.leftShoulder.rotation.x = -s * amp * 0.72;
    rig.rightShoulder.rotation.x = s * amp * 0.72;
    rig.leftElbow.rotation.x = -0.35;
    rig.rightElbow.rotation.x = -0.35;
    rig.head.rotation.y = Math.sin(tt * 0.9) * 0.06;
  } else if (state === 'CROUCHING') {
    rig.hips.position.y = 0.58;
    rig.torso.rotation.x = 0.36;
    rig.leftHip.rotation.x = -0.9;
    rig.rightHip.rotation.x = -0.9;
    rig.leftKnee.rotation.x = 1.25;
    rig.rightKnee.rotation.x = 1.25;
    rig.leftShoulder.rotation.x = -0.45;
    rig.rightShoulder.rotation.x = -0.45;
  } else if (state === 'CRAWLING') {
    const s = Math.sin(tt * 4.2);
    rig.hips.position.y = 0.24;
    rig.hips.rotation.x = 1.25;
    rig.torso.rotation.set(0.15, s * 0.08, 0);
    rig.head.rotation.set(-0.9, 0, 0);
    rig.leftShoulder.rotation.set(-1.3 + s * 0.35, 0, 0.18);
    rig.rightShoulder.rotation.set(-1.3 - s * 0.35, 0, -0.18);
    rig.leftElbow.rotation.x = -0.6;
    rig.rightElbow.rotation.x = -0.6;
    rig.leftHip.rotation.x = 0.25 - s * 0.22;
    rig.rightHip.rotation.x = 0.25 + s * 0.22;
  } else if (state === 'PAIN') {
    const breath = Math.sin(tt * 4.2);
    rig.hips.position.y = 0.86;
    rig.torso.rotation.set(0.28 + breath * 0.03, 0, 0.06);
    rig.head.rotation.set(0.22, Math.sin(tt * 2.2) * 0.1, 0);
    rig.leftShoulder.rotation.set(-0.55, 0.3, -0.2);
    rig.rightShoulder.rotation.set(-0.62, -0.3, 0.2);
    rig.leftElbow.rotation.x = -0.9;
    rig.rightElbow.rotation.x = -0.9;
  } else if (state === 'SITTING') {
    rig.hips.position.y = 0.52;
    rig.torso.rotation.x = Math.sin(tt * 1.4) * 0.015;
    rig.leftHip.rotation.x = -1.45;
    rig.rightHip.rotation.x = -1.45;
    rig.leftKnee.rotation.x = 1.45;
    rig.rightKnee.rotation.x = 1.45;
    rig.leftShoulder.rotation.x = -0.35;
    rig.rightShoulder.rotation.x = -0.35;
  } else {
    // Individualized IDLE breathing & subtle natural look-around
    const breath = Math.sin(tt * 1.65);
    rig.hips.position.y = 0.92 + breath * 0.008;
    rig.torso.rotation.x = breath * 0.018;
    rig.torso.rotation.z = Math.sin(tt * 0.55) * 0.014;
    rig.head.rotation.y = Math.sin(tt * 0.72) * 0.14;
    rig.head.rotation.x = Math.sin(tt * 0.48) * 0.035;
    rig.leftHip.rotation.x = 0;
    rig.rightHip.rotation.x = 0;
    rig.leftKnee.rotation.x = 0.04;
    rig.rightKnee.rotation.x = 0.04;
    rig.leftShoulder.rotation.set(0.04 + breath * 0.015, 0, 0.08);
    rig.rightShoulder.rotation.set(-0.08 + introWave * -0.95, 0, -0.08 - introWave * 0.25);
    rig.leftElbow.rotation.x = -0.18;
    rig.rightElbow.rotation.x = -0.22 - introWave * 0.55;
  }
}
