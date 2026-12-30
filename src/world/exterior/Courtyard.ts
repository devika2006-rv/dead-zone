import * as THREE from 'three';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { WorldRegistry } from '../collision/WorldRegistry';
import type { MaterialLibrary } from '../materials/materialLibrary';
import { mulberry32 } from '../materials/textures';

/**
 * Overgrown Central Courtyard garden inside the U-shaped hospital:
 * X: [-12, +12], Z: [-2, +20] (24m x 22m).
 * Mature trees, tall grass, shrubs, vines, damaged paths, broken stone fountain,
 * broken benches, fallen branches, and debris.
 */
export function buildCourtyard(
  mats: MaterialLibrary,
  collision: CollisionWorld,
  registry: WorldRegistry
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'CentralCourtyard';
  const rand = mulberry32(7711);

  registry.addZone({
    id: 'central_courtyard',
    name: 'Central Courtyard Garden',
    floor: null,
    wing: 'exterior',
    acoustic: 'courtyard',
    minX: -12,
    maxX: 12,
    minY: 0,
    maxY: 14,
    minZ: -2,
    maxZ: 20,
  });

  // Low broken brick/iron courtyard enclosure along South line (Z = 20) with wide open central entry
  for (const seg of [
    [-12, -4.5],
    [4.5, 12],
  ] as const) {
    const w = seg[1] - seg[0];
    const cx = (seg[0] + seg[1]) / 2;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 0.95, 0.36), mats.compoundWall);
    wall.position.set(cx, 0.47, 20);
    wall.castShadow = true;
    wall.receiveShadow = true;
    root.add(wall);
    collision.addSolidBox(`ct_wall_${cx}`, cx, 0.47, 20, w, 0.95, 0.4, 'wall', 'concrete');
    // Rusted iron fence pickets
    for (let px = seg[0] + 0.5; px < seg[1] - 0.3; px += 0.65) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.04), mats.rustMetal);
      p.position.set(px, 1.3, 20);
      p.rotation.z = (rand() - 0.5) * 0.14;
      root.add(p);
    }
  }

  // Cracked concrete cross-paths connecting Main Entrance, both wing courtyard doors, and front gate
  const pathNS = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 22), mats.courtyardPath);
  pathNS.rotation.x = -Math.PI / 2;
  pathNS.position.set(0, 0.048, 9);
  pathNS.receiveShadow = true;
  root.add(pathNS);

  const pathEW = new THREE.Mesh(new THREE.PlaneGeometry(24, 3.0), mats.courtyardPath);
  pathEW.rotation.x = -Math.PI / 2;
  pathEW.position.set(0, 0.05, 6.5);
  pathEW.receiveShadow = true;
  root.add(pathEW);

  // Broken octagonal stone fountain / planter centerpiece (Z = 10.5 — shifted cleanly off straight walkway!)
  const fRim = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.65, 8), mats.extConcrete);
  fRim.position.set(0, 0.32, 10.8);
  fRim.receiveShadow = true;
  fRim.castShadow = true;
  root.add(fRim);
  const fSoil = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.45, 8), mats.groundForest);
  fSoil.position.set(0, 0.36, 10.8);
  root.add(fSoil);
  const fPed = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 1.45, 7), mats.extDarkConcrete);
  fPed.position.set(0, 0.85, 10.8);
  fPed.rotation.z = 0.09; // cracked/leaning after 50 years
  root.add(fPed);
  collision.addSolidBox('ct_fountain', 0, 0.55, 10.8, 3.9, 1.1, 3.9, 'barrier', 'concrete');

  // Mature gnarled courtyard trees (4 quadrant corners framing the grand entrance view!)
  const treeCoords: [number, number, number][] = [
    [-7.6, 15.2, 1.15],
    [7.8, 14.8, 1.05],
    [-8.2, 2.2, 0.92],
    [8.1, 2.0, 1.0],
  ];
  treeCoords.forEach(([tx, tz, sc], idx) => {
    const g = new THREE.Group();
    g.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * sc, 0.48 * sc, 5.4 * sc, 8), mats.bark);
    trunk.position.y = 2.7 * sc;
    trunk.rotation.z = (rand() - 0.5) * 0.1;
    trunk.castShadow = true;
    g.add(trunk);
    // Branches & mossy irregular canopy
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2 + rand() * 0.6;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 2.6 * sc, 6), mats.bark);
      limb.position.set(Math.cos(ang) * 1.1 * sc, 4.9 * sc, Math.sin(ang) * 1.1 * sc);
      limb.rotation.z = Math.cos(ang) * 0.85;
      limb.rotation.x = Math.sin(ang) * 0.85;
      g.add(limb);

      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 * sc + rand() * 0.4, 0), mats.shrubFoliage);
      leaf.scale.set(1.25, 0.72, 1.2);
      leaf.position.set(Math.cos(ang) * 1.8 * sc, 5.9 * sc + rand() * 0.9, Math.sin(ang) * 1.8 * sc);
      leaf.castShadow = true;
      g.add(leaf);
    }
    const topCan = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1 * sc, 0), mats.pineFoliage);
    topCan.scale.set(1.15, 0.75, 1.15);
    topCan.position.y = 6.9 * sc;
    g.add(topCan);
    root.add(g);
    collision.addSolidBox(`ct_tree_${idx}`, tx, 2.0, tz, 0.9, 4.0, 0.9, 'tree', 'wood');
  });

  // Broken wooden/iron courtyard benches
  const benches: [number, number, number, boolean][] = [
    [-5.8, 10.8, Math.PI / 2, false],
    [5.8, 10.8, -Math.PI / 2, true],
    [-6.2, 4.0, 0.12, false],
    [6.2, 4.0, -0.2, true],
  ];
  benches.forEach(([bx, bz, ry, broken], idx) => {
    const g = new THREE.Group();
    g.position.set(bx, 0, bz);
    g.rotation.y = ry;
    if (broken) g.rotation.z = 0.09;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.46), mats.woodAged);
    seat.position.y = 0.44;
    seat.castShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.36, 0.06), mats.woodDark);
    back.position.set(0, 0.72, -0.2);
    back.rotation.x = -0.18;
    g.add(back);
    for (const lx of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.42), mats.rustMetal);
      leg.position.set(lx, 0.22, 0);
      g.add(leg);
    }
    root.add(g);
    collision.addSolidBox(`ct_bench_${idx}`, bx, 0.4, bz, Math.abs(Math.sin(ry)) > 0.5 ? 0.55 : 1.85, 0.8, Math.abs(Math.sin(ry)) > 0.5 ? 1.85 : 0.55, 'furniture', 'wood');
    if (!broken) {
      collision.addSeat({
        id: `seat_ct_bench_${idx}`,
        label: 'Courtyard Bench',
        x: bx,
        y: 0,
        z: bz,
        seatEyeY: 1.12,
        material: 'wood',
      });
    }
  });

  // Instanced tall overgrown grass & shrubs filling garden beds
  const grassGeo = new THREE.ConeGeometry(0.085, 0.62, 4);
  const grassCount = 340;
  const grassInst = new THREE.InstancedMesh(grassGeo, mats.grassBlade, grassCount);
  const dummy = new THREE.Object3D();
  let placed = 0;
  for (let i = 0; i < grassCount * 2 && placed < grassCount; i++) {
    const gx = -11.4 + rand() * 22.8;
    const gz = -1.2 + rand() * 20.6;
    // Skip straight walkways & fountain footprint
    if (Math.abs(gx) < 2.3 || (gz > 5.0 && gz < 8.1)) continue;
    dummy.position.set(gx, 0.26, gz);
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI, (rand() - 0.5) * 0.35);
    const s = 0.7 + rand() * 0.9;
    dummy.scale.set(s, s * (0.75 + rand() * 0.65), s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placed++, dummy.matrix);
  }
  grassInst.count = placed;
  grassInst.instanceMatrix.needsUpdate = true;
  root.add(grassInst);

  // Fallen branches & stone rubble
  for (let i = 0; i < 12; i++) {
    const bx = -10.5 + rand() * 21;
    const bz = 0 + rand() * 19;
    if (Math.abs(bx) < 2.4) continue;
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 1.4 + rand() * 1.2, 5), mats.bark);
    br.rotation.z = Math.PI / 2;
    br.rotation.y = rand() * Math.PI;
    br.position.set(bx, 0.08, bz);
    root.add(br);
  }

  // Shrub mounds near wing walls
  for (let i = 0; i < 18; i++) {
    const sx = i % 2 === 0 ? -10.6 + rand() * 3.8 : 6.8 + rand() * 3.8;
    const sz = -0.6 + rand() * 19.6;
    if (sz > 4.6 && sz < 8.5) continue; // keep wing doors clear!
    const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65 + rand() * 0.45, 0), mats.shrubFoliage);
    sh.scale.set(1.2, 0.75, 1.1);
    sh.position.set(sx, 0.42, sz);
    root.add(sh);
  }

  return root;
}
