import * as THREE from 'three';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { WorldRegistry } from '../collision/WorldRegistry';
import type { MaterialLibrary } from '../materials/materialLibrary';

function addWheel(g: THREE.Group, x: number, y: number, z: number, mats: MaterialLibrary, flat = false): void {
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), mats.rubberTire);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(x, y - (flat ? 0.06 : 0), z);
  if (flat) wheel.scale.set(0.84, 1, 1.08);
  g.add(wheel);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 8), mats.rustMetal);
  rim.rotation.z = Math.PI / 2;
  rim.position.set(x, y - (flat ? 0.06 : 0), z);
  g.add(rim);
}

/** Detailed procedural 1970s/80s abandoned ambulance with ajar rear doors */
function addAmbulance(
  parent: THREE.Group,
  collision: CollisionWorld,
  registry: WorldRegistry,
  id: string,
  x: number,
  z: number,
  ry: number,
  mats: MaterialLibrary
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.rotation.z = 0.03; // sagging flat-tire tilt

  // Cab lower & hood
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.25, 2.1), mats.ambulanceWhite);
  cab.position.set(0, 0.98, 1.75);
  cab.castShadow = true;
  g.add(cab);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 1.05), mats.ambulanceWhite);
  hood.position.set(0, 0.74, 2.85);
  hood.castShadow = true;
  g.add(hood);
  // Broken windshield
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.7, 0.06), mats.glassBroken);
  ws.position.set(0, 1.62, 2.35);
  ws.rotation.x = -0.35;
  g.add(ws);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.24, 1.65), mats.ambulanceWhite);
  cabRoof.position.set(0, 1.98, 1.55);
  g.add(cabRoof);

  // Rear patient box
  const boxBody = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.05, 3.65), mats.ambulanceWhite);
  boxBody.position.set(0, 1.52, -0.95);
  boxBody.castShadow = true;
  boxBody.receiveShadow = true;
  g.add(boxBody);
  // Faded red horizontal stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.26, 3.68), mats.ambulanceRed);
  stripe.position.set(0, 1.38, -0.95);
  g.add(stripe);
  // Cross insignia on both sides
  for (const sx of [-1.19, 1.19]) {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.56), mats.ambulanceRed);
    ch.position.set(sx, 1.85, -0.95);
    g.add(ch);
    const cv = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.16), mats.ambulanceRed);
    cv.position.set(sx, 1.85, -0.95);
    g.add(cv);
  }
  // Dead unpowered roof lightbar
  const lbar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 0.34), mats.ambulanceRed);
  lbar.position.set(0, 2.62, 0.55);
  g.add(lbar);
  // Dark rear interior cavity & ajar back door
  const darkBack = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.55, 0.08), new THREE.MeshBasicMaterial({ color: '#080b0e' }));
  darkBack.position.set(0, 1.48, -2.76);
  g.add(darkBack);
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.08), mats.ambulanceWhite);
  doorL.position.set(-1.35, 1.48, -3.15);
  doorL.rotation.y = 0.85;
  g.add(doorL);

  addWheel(g, -1.04, 0.36, 2.35, mats, true);
  addWheel(g, 1.04, 0.36, 2.35, mats, false);
  addWheel(g, -1.1, 0.36, -1.55, mats, false);
  addWheel(g, 1.1, 0.36, -1.55, mats, true);

  parent.add(g);

  const sx = Math.abs(Math.sin(ry)) > 0.5 ? 5.8 : 2.5;
  const sz = Math.abs(Math.sin(ry)) > 0.5 ? 2.5 : 5.8;
  collision.addSolidBox(id, x, 1.2, z, sx, 2.4, sz, 'vehicle', 'metal');
  registry.addAnchor({
    id: `anchor_${id}_loot`,
    category: 'loot_medical',
    label: 'Abandoned Ambulance Cargo',
    position: [x, 1.1, z],
    floor: null,
    roomId: 'exterior_ambulance',
  });
}

/** Detailed procedural abandoned rusted sedan / SUV */
function addCar(
  parent: THREE.Group,
  collision: CollisionWorld,
  registry: WorldRegistry,
  id: string,
  x: number,
  z: number,
  ry: number,
  bodyMat: THREE.Material,
  mats: MaterialLibrary,
  isSuv = false
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.rotation.x = 0.025; // sagging suspension

  const len = isSuv ? 4.6 : 4.4;
  const hLower = isSuv ? 0.78 : 0.62;
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.88, hLower, len), bodyMat);
  lower.position.set(0, 0.36 + hLower / 2, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  const cabLen = isSuv ? 2.9 : 2.15;
  const cabZ = isSuv ? -0.35 : -0.15;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.62, cabLen), bodyMat);
  cab.position.set(0, 0.36 + hLower + 0.3, cabZ);
  cab.castShadow = true;
  g.add(cab);

  // Broken side & front glass band
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.44, cabLen - 0.12), mats.glassBroken);
  glass.position.set(0, 0.36 + hLower + 0.28, cabZ);
  g.add(glass);

  // Rusted bumpers
  for (const bz of [-len / 2 - 0.05, len / 2 + 0.05]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.14), mats.darkSteel);
    b.position.set(0, 0.38, bz);
    g.add(b);
  }

  addWheel(g, -0.9, 0.34, len / 2 - 0.9, mats, true);
  addWheel(g, 0.9, 0.34, len / 2 - 0.9, mats, false);
  addWheel(g, -0.9, 0.34, -len / 2 + 0.9, mats, false);
  addWheel(g, 0.9, 0.34, -len / 2 + 0.9, mats, true);

  parent.add(g);

  const sx = Math.abs(Math.sin(ry)) > 0.5 ? len + 0.2 : 2.0;
  const sz = Math.abs(Math.sin(ry)) > 0.5 ? 2.0 : len + 0.2;
  collision.addSolidBox(id, x, 0.9, z, sx, 1.8, sz, 'vehicle', 'metal');
  registry.addAnchor({
    id: `anchor_${id}_loot`,
    category: 'loot_vehicle',
    label: 'Abandoned Vehicle Trunk',
    position: [x, 0.85, z],
    floor: null,
    roomId: 'exterior_vehicle',
  });
}

export function buildVehicles(
  mats: MaterialLibrary,
  collision: CollisionWorld,
  registry: WorldRegistry
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'AbandonedVehicles';

  // Two old ambulances on the dedicated Emergency Ambulance driveway
  addAmbulance(root, collision, registry, 'amb_bay', 33.8, 6.8, -0.14, mats);
  addAmbulance(root, collision, registry, 'amb_drive', 35.6, 28.5, 0.42, mats);

  // Hospital Parking Area abandoned cars (leaving clear walkable routes to gate & courtyard!)
  addCar(root, collision, registry, 'park_c1', -36, 33.8, 0.08, mats.carRustBlue, mats, false);
  addCar(root, collision, registry, 'park_c2', -28.5, 34.4, -0.22, mats.carRustRed, mats, true);
  addCar(root, collision, registry, 'park_c3', -17.5, 33.6, 0.16, mats.carRustGrey, mats, false);
  addCar(root, collision, registry, 'park_c4', -32.2, 25.4, Math.PI + 0.12, mats.carRustGreen, mats, false);
  addCar(root, collision, registry, 'park_c5', -14.2, 25.6, Math.PI - 0.18, mats.carRustBlue, mats, true);
  addCar(root, collision, registry, 'park_c6', 15.5, 34.2, 0.35, mats.carRustRed, mats, false);

  // Town road stalled/crashed cars
  addCar(root, collision, registry, 'road_c1', -18, 52.5, Math.PI / 2 + 0.25, mats.carRustGrey, mats, false);
  addCar(root, collision, registry, 'road_c2', 22, 57.5, Math.PI / 2 - 0.4, mats.carRustGreen, mats, true);
  addCar(root, collision, registry, 'road_c3', -59, 68, 0.15, mats.carRustRed, mats, false);
  addCar(root, collision, registry, 'road_c4', 58, 72, -0.35, mats.carRustBlue, mats, false);
  // Car abandoned beside Petrol Station Fuel Pump #2
  addCar(root, collision, registry, 'petrol_c1', -78.5, 53.5, Math.PI / 2 + 0.06, mats.carRustGrey, mats, true);

  return root;
}
