import * as THREE from 'three';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { MaterialLibrary } from '../materials/materialLibrary';
import { COMPOUND, ROADS, WORLD } from '../config/layout';

function addFlatRect(
  parent: THREE.Group,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  y: number,
  mat: THREE.Material
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX, maxZ - minZ), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set((minX + maxX) / 2, y, (minZ + maxZ) / 2);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addWallRun(
  parent: THREE.Group,
  collision: CollisionWorld,
  id: string,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  h: number,
  mat: THREE.Material,
  thick = 0.42
): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.2) return;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const isX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
  const sx = isX ? len : thick;
  const sz = isX ? thick : len;

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), mat);
  mesh.position.set(cx, h / 2, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  // Coping stone cap on undamaged segments
  if (h >= 2.2) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.08, 0.14, sz + 0.08), mat);
    cap.position.set(cx, h + 0.07, cz);
    parent.add(cap);
  }

  collision.addSolidBox(id, cx, h / 2, cz, sx, h, sz, 'wall', 'concrete');
}

export function buildTerrainAndRoads(mats: MaterialLibrary, collision: CollisionWorld): THREE.Group {
  const root = new THREE.Group();
  root.name = 'TerrainAndRoads';

  // Base terrain ground plane (260 x 260m)
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.size, WORLD.size, 32, 32),
    mats.groundForest
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = 0;
  terrain.receiveShadow = true;
  root.add(terrain);

  // Slight organic earthen berms far at the outer perimeter edge to blend forest & fog
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const dist = 118;
    const mound = new THREE.Mesh(new THREE.SphereGeometry(18, 8, 6), mats.groundForest);
    mound.scale.set(1.6, 0.25, 1.0);
    mound.position.set(Math.cos(ang) * dist, -0.5, Math.sin(ang) * dist);
    mound.rotation.y = ang;
    root.add(mound);
  }

  // ---------------------------------------------------------
  // Main Road & Interconnected Town Streets
  // ---------------------------------------------------------
  const roadY = 0.025;
  addFlatRect(root, ROADS.mainRoad.minX, ROADS.mainRoad.maxX, ROADS.mainRoad.minZ, ROADS.mainRoad.maxZ, roadY, mats.asphaltRoad);
  addFlatRect(root, ROADS.approachRoad.minX, ROADS.approachRoad.maxX, ROADS.approachRoad.minZ, ROADS.approachRoad.maxZ, roadY + 0.002, mats.asphaltRoad);
  addFlatRect(root, ROADS.southStreet.minX, ROADS.southStreet.maxX, ROADS.southStreet.minZ, ROADS.southStreet.maxZ, roadY + 0.002, mats.asphaltRoad);
  addFlatRect(root, ROADS.westStreet.minX, ROADS.westStreet.maxX, ROADS.westStreet.minZ, ROADS.westStreet.maxZ, roadY + 0.002, mats.asphaltRoad);
  addFlatRect(root, ROADS.eastStreet.minX, ROADS.eastStreet.maxX, ROADS.eastStreet.minZ, ROADS.eastStreet.maxZ, roadY + 0.002, mats.asphaltRoad);

  // Cracked sidewalks lining Main Road
  addFlatRect(root, -110, 110, 46, 48, 0.055, mats.sidewalk);
  addFlatRect(root, -110, -7, 62, 64, 0.055, mats.sidewalk);
  addFlatRect(root, 7, 110, 62, 64, 0.055, mats.sidewalk);

  // Faded yellow dashed centerline stripes along Main Road
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#706030', roughness: 0.96 });
  for (let x = -104; x <= 104; x += 6.5) {
    if (Math.abs(x) < 8 || Math.abs(x + 60) < 8 || Math.abs(x - 60) < 8) continue;
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.18), stripeMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(x, roadY + 0.012, 55);
    root.add(stripe);
  }
  for (let z = 66; z <= 108; z += 6) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 2.8), stripeMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(0, roadY + 0.012, z);
    root.add(stripe);
  }

  // ---------------------------------------------------------
  // Hospital Parking Area & Dedicated Ambulance Access Road
  // ---------------------------------------------------------
  addFlatRect(root, -45, 24, 21, 46, 0.032, mats.asphaltParking);
  // Central concrete walkway from main gate -> courtyard
  addFlatRect(root, -5.5, 5.5, 20, 48, 0.045, mats.sidewalk);
  // Dedicated Ambulance Bay loop road along East side of hospital
  addFlatRect(root, 26, 44, -6, 48, 0.034, mats.asphaltParking);

  // Faded white parking bay lines
  const parkLineMat = new THREE.MeshStandardMaterial({ color: '#6b6d65', roughness: 0.95 });
  for (let px = -42; px <= -10; px += 3.6) {
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5.2), parkLineMat);
    ln.rotation.x = -Math.PI / 2;
    ln.position.set(px, 0.04, 34);
    root.add(ln);
  }
  for (let px = -42; px <= -10; px += 3.6) {
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5.2), parkLineMat);
    ln.rotation.x = -Math.PI / 2;
    ln.position.set(px, 0.04, 25.5);
    root.add(ln);
  }

  // ---------------------------------------------------------
  // Broken Hospital Compound Wall (with breaches & open gates)
  // ---------------------------------------------------------
  const cw = COMPOUND.wallHeight;
  // South Front Wall (Z = +46): open Main Gate [-7, +7], open Emergency Gate [+28, +40], collapsed breach around [-28..-22]
  addWallRun(root, collision, 'cw_s1', -48, 46, -28, 46, cw, mats.compoundWall);
  addWallRun(root, collision, 'cw_s2_low', -28, 46, -23, 46, 0.85, mats.rubble); // broken wall breach
  addWallRun(root, collision, 'cw_s3', -23, 46, -7, 46, cw, mats.compoundWall);
  addWallRun(root, collision, 'cw_s4', 7, 46, 28, 46, cw, mats.compoundWall);
  addWallRun(root, collision, 'cw_s5', 40, 46, 48, 46, cw, mats.compoundWall);

  // Heavy gate pillars flanking Main Gate (with rusted half-open iron gate leaves!)
  for (const gx of [-7, 7, 28, 40]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.95, cw + 0.9, 0.95), mats.extConcrete);
    pil.position.set(gx, (cw + 0.9) / 2, 46);
    pil.castShadow = true;
    root.add(pil);
    collision.addSolidBox(`gate_pil_${gx}`, gx, (cw + 0.9) / 2, 46, 1.0, cw + 0.9, 1.0, 'wall', 'concrete');
  }
  // Open rusted iron gate leaves
  const gLeft = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 0.1), mats.rustMetal);
  gLeft.position.set(-8.6, 1.25, 44.2);
  gLeft.rotation.y = 1.05;
  root.add(gLeft);
  const gRight = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 0.1), mats.rustMetal);
  gRight.position.set(8.8, 1.25, 44.0);
  gRight.rotation.y = -0.9;
  root.add(gRight);

  // West, East, and North compound walls with realistic breaks/rubble
  addWallRun(root, collision, 'cw_w1', -48, -32, -48, 4, cw, mats.compoundWall);
  addWallRun(root, collision, 'cw_w_br', -48, 4, -48, 11, 0.75, mats.rubble);
  addWallRun(root, collision, 'cw_w2', -48, 11, -48, 46, cw, mats.compoundWall);

  addWallRun(root, collision, 'cw_e1', 48, -32, 48, 18, cw, mats.compoundWall);
  addWallRun(root, collision, 'cw_e_br', 48, 18, 48, 25, 0.8, mats.rubble);
  addWallRun(root, collision, 'cw_e2', 48, 25, 48, 46, cw, mats.compoundWall);

  addWallRun(root, collision, 'cw_n1', -48, -32, -10, -32, cw, mats.compoundWall);
  addWallRun(root, collision, 'cw_n_br', -10, -32, -3, -32, 0.7, mats.rubble);
  addWallRun(root, collision, 'cw_n2', -3, -32, 48, -32, cw, mats.compoundWall);

  // Non-functioning rusted streetlamp poles along Main Road (DARK — zero light emitters!)
  for (let lx = -52; lx <= 52; lx += 26) {
    if (lx === 0) continue;
    for (const lz of [47.2, 62.8]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6), mats.rustMetal);
      pole.position.set(lx, 3.1, lz);
      pole.rotation.z = lx % 52 === 0 ? 0.05 : -0.02;
      pole.castShadow = true;
      root.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 1.5), mats.rustMetal);
      arm.position.set(lx, 6.0, lz + (lz < 55 ? 0.65 : -0.65));
      root.add(arm);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.56), mats.darkSteel);
      head.position.set(lx, 5.9, lz + (lz < 55 ? 1.25 : -1.25));
      root.add(head);
    }
  }

  return root;
}
