import * as THREE from 'three';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { MaterialLibrary } from '../materials/materialLibrary';
import { COMPOUND, ROADS } from '../config/layout';
import { mulberry32 } from '../materials/textures';

function addRoadBarricade(
  parent: THREE.Group,
  collision: CollisionWorld,
  id: string,
  cx: number,
  cz: number,
  ry: number,
  width: number,
  mats: MaterialLibrary,
  withSign = true
): void {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = ry;

  // Concrete Jersey barrier line
  const segs = Math.max(2, Math.floor(width / 2.6));
  for (let i = 0; i < segs; i++) {
    const ox = -width / 2 + (i + 0.5) * (width / segs);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 0.55), mats.extConcrete);
    bar.position.set(ox, 0.47, (i % 2) * 0.14);
    bar.castShadow = true;
    bar.receiveShadow = true;
    g.add(bar);
    // Hazard top stripe
    const st = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.18, 0.57), mats.yellowHazard);
    st.position.set(ox, 0.84, (i % 2) * 0.14);
    g.add(st);
  }

  // Sandbag mounds
  for (let s = 0; s < 5; s++) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.36), mats.fabricBed);
    bag.position.set(-width * 0.35 + s * 0.72, 0.12, 0.55);
    g.add(bag);
  }

  if (withSign) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), mats.rustMetal);
    post.position.set(0, 1.2, 0.1);
    g.add(post);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 0.08), mats.signQuarantine);
    sign.position.set(0, 2.1, 0.15);
    sign.rotation.z = 0.05;
    g.add(sign);
  }

  parent.add(g);
  const sx = Math.abs(Math.sin(ry)) > 0.5 ? 1.4 : width;
  const sz = Math.abs(Math.sin(ry)) > 0.5 ? width : 1.4;
  collision.addSolidBox(id, cx, 1.0, cz, sx, 2.0, sz, 'barrier', 'concrete');
}

function addFallenTree(
  parent: THREE.Group,
  collision: CollisionWorld,
  id: string,
  cx: number,
  cz: number,
  ry: number,
  len: number,
  mats: MaterialLibrary
): void {
  const g = new THREE.Group();
  g.position.set(cx, 0.42, cz);
  g.rotation.y = ry;
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, len, 8), mats.bark);
  log.rotation.z = Math.PI / 2;
  log.castShadow = true;
  g.add(log);
  const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), mats.pineFoliage);
  foliage.scale.set(1.3, 0.7, 1.1);
  foliage.position.set(len * 0.42, 0.45, 0);
  g.add(foliage);
  parent.add(g);
  const sx = Math.abs(Math.sin(ry)) > 0.5 ? 1.2 : len;
  const sz = Math.abs(Math.sin(ry)) > 0.5 ? len : 1.2;
  collision.addSolidBox(id, cx, 0.65, cz, sx, 1.3, sz, 'barrier', 'wood');
}

/**
 * Dense surrounding forest (instanced trunks + dark multi-tier pine/oak canopies),
 * undergrowth shrubs, fallen roadblock trees, military quarantine barricades & physical map boundaries.
 */
export function buildForestAndBounds(mats: MaterialLibrary, collision: CollisionWorld): THREE.Group {
  const root = new THREE.Group();
  root.name = 'ForestAndBoundaries';
  const rand = mulberry32(4242);

  // Exclude hospital compound, roads, town buildings from random tree placement
  const isClearZone = (x: number, z: number): boolean => {
    // Hospital compound
    if (x > COMPOUND.minX - 4 && x < COMPOUND.maxX + 4 && z > COMPOUND.minZ - 4 && z < COMPOUND.maxZ + 2) return true;
    // Main road
    if (z > ROADS.mainRoad.minZ - 4 && z < ROADS.mainRoad.maxZ + 4) return true;
    // Approach & town south streets
    if (Math.abs(x) < 11 && z > 44 && z < 106) return true;
    if (z > ROADS.southStreet.minZ - 4 && z < ROADS.southStreet.maxZ + 4 && Math.abs(x) < 98) return true;
    // West/East streets & town buildings footprint
    if (x > -98 && x < -48 && z > -14 && z < 98) return true;
    if (x > 48 && x < 98 && z > -12 && z < 98) return true;
    if (x > -52 && x < 48 && z > 60 && z < 84) return true;
    // Background building pads
    if (z > -64 && z < -40 && Math.abs(x) < 42) return true;
    if (z > 96 && z < 116 && Math.abs(x) < 48) return true;
    return false;
  };

  // Generate ~360 dense surrounding forest trees using InstancedMesh for silky 60fps rendering!
  const treePositions: { x: number; z: number; h: number; r: number }[] = [];
  for (let i = 0; i < 1600 && treePositions.length < 380; i++) {
    const x = (rand() - 0.5) * 238;
    const z = (rand() - 0.5) * 238;
    // Keep ring denser near perimeter so forest reads continuous into fog
    if (Math.abs(x) < 50 && Math.abs(z) < 46) continue;
    if (isClearZone(x, z)) continue;
    treePositions.push({ x, z, h: 7.5 + rand() * 8.5, r: 0.24 + rand() * 0.24 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 1, 6);
  const coneGeo = new THREE.ConeGeometry(1.0, 2.2, 6);
  const trunks = new THREE.InstancedMesh(trunkGeo, mats.bark, treePositions.length);
  const tier1 = new THREE.InstancedMesh(coneGeo, mats.pineFoliage, treePositions.length);
  const tier2 = new THREE.InstancedMesh(coneGeo, mats.shrubFoliage, treePositions.length);
  trunks.castShadow = false;
  tier1.castShadow = false;

  const dummy = new THREE.Object3D();
  treePositions.forEach((t, i) => {
    const tilt = (rand() - 0.5) * 0.08;
    dummy.position.set(t.x, t.h * 0.48, t.z);
    dummy.rotation.set(tilt, rand() * Math.PI, tilt);
    dummy.scale.set(t.r * 2.4, t.h, t.r * 2.4);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, t.h * 0.65, t.z);
    dummy.scale.set(2.1 + rand() * 1.1, t.h * 0.32, 2.1 + rand() * 1.1);
    dummy.updateMatrix();
    tier1.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, t.h * 0.88, t.z);
    dummy.scale.set(1.45 + rand() * 0.8, t.h * 0.26, 1.45 + rand() * 0.8);
    dummy.updateMatrix();
    tier2.setMatrixAt(i, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  tier1.instanceMatrix.needsUpdate = true;
  tier2.instanceMatrix.needsUpdate = true;
  root.add(trunks, tier1, tier2);

  // Undergrowth shrubs along forest edges & compound perimeter
  const shrubGeo = new THREE.DodecahedronGeometry(0.95, 0);
  const shrubs = new THREE.InstancedMesh(shrubGeo, mats.shrubFoliage, 220);
  let sc = 0;
  for (let i = 0; i < 650 && sc < 220; i++) {
    const x = (rand() - 0.5) * 200;
    const z = (rand() - 0.5) * 200;
    if (isClearZone(x, z)) continue;
    dummy.position.set(x, 0.55, z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    const s = 0.7 + rand() * 1.25;
    dummy.scale.set(s * 1.2, s * 0.7, s);
    dummy.updateMatrix();
    shrubs.setMatrixAt(sc++, dummy.matrix);
  }
  shrubs.count = sc;
  shrubs.instanceMatrix.needsUpdate = true;
  root.add(shrubs);

  // ---------------------------------------------------------
  // Natural Physical Map Boundaries (Barricades, Fallen Trees, Warning Signs)
  // ---------------------------------------------------------
  // South Quarantine Gate closing off main approach road at Z = +98
  addRoadBarricade(root, collision, 'bar_south', 0, 98, 0, 14, mats, true);
  // West Main Road Blockade
  addRoadBarricade(root, collision, 'bar_west_road', -106, 55, Math.PI / 2, 14, mats, true);
  // East Main Road Blockade
  addRoadBarricade(root, collision, 'bar_east_road', 106, 55, Math.PI / 2, 14, mats, true);
  // West & East North Street exits blocked by fallen trees & concrete debris
  addFallenTree(root, collision, 'tree_block_wn', -60, -28, 0.12, 12.5, mats);
  addFallenTree(root, collision, 'tree_block_en', 60, -26, -0.18, 12.5, mats);
  addFallenTree(root, collision, 'tree_block_ws', -60, 102, 0.08, 12.5, mats);
  addFallenTree(root, collision, 'tree_block_es', 60, 102, -0.08, 12.5, mats);

  // Partial road hazard tree on East Street (walkable around alternate route!)
  addFallenTree(root, collision, 'tree_partial_e', 57, 26, 0.35, 7.5, mats);

  return root;
}
