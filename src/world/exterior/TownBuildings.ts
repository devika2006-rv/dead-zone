import * as THREE from 'three';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { WorldRegistry } from '../collision/WorldRegistry';
import type { MaterialLibrary } from '../materials/materialLibrary';
import { TOWN_BUILDINGS } from '../config/layout';
import { mulberry32 } from '../materials/textures';

function makeBox(
  parent: THREE.Group,
  collision: CollisionWorld | null,
  id: string,
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  mat: THREE.Material,
  cat: 'wall' | 'furniture' | 'building' = 'wall'
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  m.position.set(cx, cy, cz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  if (collision) {
    collision.addSolidBox(id, cx, cy, cz, sx, sy, sz, cat, 'concrete');
  }
  return m;
}

/** Enterable storefront shell with front opening, damaged roll-up shutter, interior floor, roof & signboard */
function buildEnterableShop(
  parent: THREE.Group,
  collision: CollisionWorld,
  registry: WorldRegistry,
  cfg: {
    id: string;
    name: string;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    height: number;
    wallMat: THREE.Material;
    signMat: THREE.Material;
    doorWidth: number;
  },
  mats: MaterialLibrary
): void {
  const { id, name, minX, maxX, minZ, maxZ, height, wallMat, signMat, doorWidth } = cfg;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const t = 0.34;

  registry.addZone({
    id,
    name,
    floor: null,
    wing: 'town',
    acoustic: 'town_interior',
    minX,
    maxX,
    minY: 0,
    maxY: height,
    minZ,
    maxZ,
  });

  // Interior dusty tiled floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), mats.floorHospitalTile);
  floor.position.set(cx, 0.08, cz);
  floor.receiveShadow = true;
  parent.add(floor);
  collision.addFloorSlab(`${id}_floor`, minX, maxX, 0.16, 0.16, minZ, maxZ, 'tile');

  // Back, West, East solid walls
  makeBox(parent, collision, `${id}_back`, cx, height / 2, maxZ, w, height, t, wallMat);
  makeBox(parent, collision, `${id}_west`, minX, height / 2, cz, t, height, d, wallMat);
  makeBox(parent, collision, `${id}_east`, maxX, height / 2, cz, t, height, d, wallMat);

  // Front wall (North face at minZ) with wide open entrance
  const sideW = (w - doorWidth) / 2;
  makeBox(parent, collision, `${id}_fl`, minX + sideW / 2, height / 2, minZ, sideW, height, t, wallMat);
  makeBox(parent, collision, `${id}_fr`, maxX - sideW / 2, height / 2, minZ, sideW, height, t, wallMat);
  // Lintel above entrance
  makeBox(parent, collision, `${id}_ft`, cx, height - 0.9, minZ, doorWidth, 1.8, t, wallMat);

  // Jammed half-dropped rusted roll-up shutter
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(doorWidth - 0.1, 0.85, 0.12), mats.rustMetal);
  shutter.position.set(cx, 2.75, minZ + 0.06);
  shutter.rotation.z = 0.06; // jammed crooked!
  parent.add(shutter);

  // Roof + small parapet
  makeBox(parent, null, `${id}_roof`, cx, height + 0.15, cz, w + 0.4, 0.3, d + 0.4, mats.roofSurface);
  makeBox(parent, null, `${id}_parapet`, cx, height + 0.55, minZ - 0.05, w + 0.4, 0.75, 0.32, mats.extDarkConcrete);

  // Weathered exterior signboard facing North toward Main Road (preserve natural aspect ratio)
  const signW = Math.min(w * 0.72, 11.5);
  const signH = Math.min(signW * 0.23, 2.3);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(signW, signH, 0.16), signMat);
  sign.position.set(cx, height + signH * 0.35, minZ - 0.25);
  sign.rotation.y = Math.PI;
  sign.rotation.z = 0.02;
  parent.add(sign);
}

/** Populate grocery shelves, freezers, refrigerators, shopping baskets, bottles, broken glass & goods */
function populateGrocery(
  parent: THREE.Group,
  collision: CollisionWorld,
  registry: WorldRegistry,
  cfg: { id: string; minX: number; maxX: number; minZ: number; maxZ: number },
  mats: MaterialLibrary,
  seed: number
): void {
  const rand = mulberry32(seed);
  const cx = (cfg.minX + cfg.maxX) / 2;
  const cz = (cfg.minZ + cfg.maxZ) / 2;

  // Checkout counter near front left + cash register + shopping baskets
  makeBox(parent, collision, `${cfg.id}_cnt`, cfg.minX + 3.2, 0.62, cfg.minZ + 3.6, 3.2, 0.96, 0.85, mats.woodDark, 'furniture');
  makeBox(parent, null, `${cfg.id}_reg`, cfg.minX + 2.6, 1.24, cfg.minZ + 3.6, 0.42, 0.3, 0.4, mats.darkSteel);
  for (let b = 0; b < 3; b++) {
    makeBox(parent, null, `${cfg.id}_bsk_${b}`, cfg.minX + 5.6 + b * 0.55, 0.28 + (b === 2 ? 0.16 : 0), cfg.minZ + 2.8, 0.42, 0.24, 0.32, b === 0 ? mats.ambulanceRed : mats.darkSteel);
  }

  // Commercial glass-door refrigerators along East wall
  for (let r = 0; r < 2; r++) {
    const rz = cfg.minZ + 3.0 + r * 2.6;
    makeBox(parent, collision, `${cfg.id}_fr_${r}`, cfg.maxX - 0.72, 1.15, rz, 0.82, 2.0, 2.2, mats.ambulanceWhite, 'furniture');
    makeBox(parent, null, `${cfg.id}_frg_${r}`, cfg.maxX - 1.15, 1.25, rz, 0.05, 1.48, 1.85, mats.glassBroken);
  }

  // Low chest freezer along West interior wall
  makeBox(parent, collision, `${cfg.id}_fz`, cfg.minX + 0.9, 0.55, cz + 1.0, 0.95, 0.82, 2.4, mats.plasticOld, 'furniture');

  // Faded promotional poster / ad signboard on side wall
  makeBox(parent, null, `${cfg.id}_ad`, cfg.minX + 0.22, 2.15, cfg.minZ + 3.8, 0.06, 0.95, 1.45, mats.signGrocery1);

  // Back storage partition cleanly inside rear area leaving generous 3.6m doorway & 1.9m aisle behind shelves
  const partW = (cfg.maxX - cfg.minX) - 3.6;
  const partCx = cfg.maxX - partW / 2 - 0.18;
  makeBox(parent, collision, `${cfg.id}_st_w`, partCx, 2.0, cfg.maxZ - 3.6, partW, 3.8, 0.22, mats.intWallDirty);

  // Aisles of tilted grocery shelves stocked with abandoned food cans, boxes & empty bottles
  for (const ax of [cfg.minX + 4.0, cx + 0.4, cfg.maxX - 3.2]) {
    const sh = makeBox(parent, collision, `${cfg.id}_sh_${ax}`, ax, 1.15, cz, 0.65, 2.0, 4.0, mats.rustMetal, 'furniture');
    sh.rotation.z = (rand() - 0.5) * 0.06;
    for (let j = 0; j < 9; j++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.2 + rand() * 0.16, 0.3),
        rand() > 0.5 ? mats.paper : rand() > 0.5 ? mats.woodAged : mats.ambulanceRed
      );
      box.position.set(ax + (rand() > 0.5 ? 0.16 : -0.16), 0.72 + (j % 3) * 0.52, cz - 1.6 + j * 0.42);
      parent.add(box);
    }
  }

  // Scattered fallen products, crushed cans & broken entrance glass glints
  for (let i = 0; i < 8; i++) {
    const shard = new THREE.Mesh(new THREE.PlaneGeometry(0.18 + rand() * 0.16, 0.14 + rand() * 0.14), mats.glassBroken);
    shard.rotation.x = -Math.PI / 2;
    shard.rotation.z = rand() * Math.PI * 2;
    shard.position.set(cx + (rand() - 0.5) * 3.0, 0.172, cfg.minZ + 1.1 + rand() * 1.4);
    parent.add(shard);
  }
  for (let i = 0; i < 6; i++) {
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 6), mats.glassDirty);
    bottle.rotation.z = Math.PI / 2;
    bottle.rotation.y = rand() * Math.PI;
    bottle.position.set(cx + (rand() - 0.5) * 7.5, 0.21, cz + (rand() - 0.5) * 4.5);
    parent.add(bottle);
  }

  // Tipped fallen display rack tucked neatly in far-east corner (aisle stays clear!)
  const fallen = makeBox(parent, null, `${cfg.id}_fall`, cfg.maxX - 2.1, 0.38, cfg.maxZ - 5.2, 0.45, 1.4, 1.6, mats.rustMetal);
  fallen.rotation.z = Math.PI / 2 - 0.2;

  // Storage boxes in rear room
  for (let i = 0; i < 5; i++) {
    makeBox(parent, null, `${cfg.id}_cr_${i}`, cfg.maxX - 2.4 - i * 1.1, 0.52, cfg.maxZ - 1.6, 0.85, 0.72, 0.85, mats.woodAged);
  }

  registry.addAnchor({
    id: `anchor_${cfg.id}_sup`,
    category: 'loot_supply',
    label: 'Abandoned Store Goods',
    position: [cfg.maxX - 2.4, 0.9, cfg.maxZ - 1.6],
    floor: null,
    roomId: cfg.id,
  });
}

/** Populate Police Station: reception counter, CRT/phones, offices, notice board, evidence storage, lockers */
function populatePoliceStation(
  parent: THREE.Group,
  collision: CollisionWorld,
  registry: WorldRegistry,
  mats: MaterialLibrary
): void {
  const p = TOWN_BUILDINGS.police;
  const cx = (p.minX + p.maxX) / 2;
  const cz = (p.minZ + p.maxZ) / 2;

  // Front reception counter + dusty CRT computer + telephone + papers
  makeBox(parent, collision, 'pol_desk', cx - 1.0, 0.68, p.minZ + 4.0, 5.2, 1.04, 0.9, mats.woodDark, 'furniture');
  makeBox(parent, null, 'pol_crt', cx - 2.4, 1.38, p.minZ + 4.0, 0.4, 0.34, 0.34, mats.plasticOld);
  makeBox(parent, null, 'pol_phone', cx - 0.2, 1.26, p.minZ + 4.0, 0.22, 0.1, 0.22, mats.darkSteel);
  makeBox(parent, null, 'pol_reg', cx + 0.8, 1.24, p.minZ + 4.0, 0.36, 0.06, 0.42, mats.paper);

  // Lobby waiting bench & wall notice board
  makeBox(parent, collision, 'pol_bench', p.maxX - 4.4, 0.38, p.minZ + 2.4, 3.2, 0.46, 0.56, mats.woodAged, 'furniture');
  makeBox(parent, null, 'pol_board', p.minX + 0.26, 2.0, p.minZ + 5.2, 0.08, 1.2, 2.1, mats.woodAged);
  for (let i = 0; i < 4; i++) {
    makeBox(parent, null, `pol_fl_${i}`, p.minX + 0.31, 1.9 + (i % 2) * 0.34, p.minZ + 4.5 + i * 0.42, 0.02, 0.32, 0.24, mats.paper);
  }

  // Interior walls dividing lobby / offices / evidence / equipment storage
  makeBox(parent, collision, 'pol_div_mid', p.minX + 12, 2.2, p.maxZ - 4.4, 0.24, 4.4, 8.8, mats.intWallMid);
  makeBox(parent, collision, 'pol_div_e', p.maxX - 10, 2.2, p.maxZ - 4.4, 0.24, 4.4, 8.8, mats.intWallMid);
  makeBox(parent, collision, 'pol_div_back', p.minX + 5, 2.2, cz + 0.6, 8.5, 4.4, 0.24, mats.intWallMid);

  // Office desks + swivel chairs (one tipped!) + filing cabinets + scattered case files
  for (const ox of [p.minX + 4.2, p.minX + 8.6]) {
    makeBox(parent, collision, `pol_od_${ox}`, ox, 0.54, p.minZ + 5.2, 1.7, 0.78, 0.85, mats.woodAged, 'furniture');
    makeBox(parent, null, `pol_od_crt_${ox}`, ox + 0.45, 1.08, p.minZ + 5.2, 0.36, 0.3, 0.3, mats.plasticOld);
    const ch = makeBox(parent, null, `pol_ch_${ox}`, ox, 0.46, p.minZ + 6.1, 0.46, 0.52, 0.46, mats.darkSteel);
    if (ox > p.minX + 6) ch.rotation.z = 0.85;
    makeBox(parent, null, `pol_cab_${ox}`, ox - 0.6, 0.82, p.minZ + 1.5, 0.7, 1.35, 0.55, mats.darkSteel);
  }
  for (let i = 0; i < 9; i++) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.32), mats.paper);
    sh.rotation.x = -Math.PI / 2;
    sh.rotation.z = i * 0.7;
    sh.position.set(p.minX + 3.0 + (i % 5) * 3.8, 0.172, p.minZ + 3.5 + Math.floor(i / 5) * 4.5);
    parent.add(sh);
  }

  // Evidence storage caged shelves & tagged boxes (rear-center)
  for (const ex of [cx - 2.0, cx + 2.5]) {
    makeBox(parent, collision, `pol_ev_${ex}`, ex, 1.15, p.maxZ - 2.2, 2.4, 2.0, 0.65, mats.rustMetal, 'furniture');
    makeBox(parent, null, `pol_evb_${ex}`, ex - 0.5, 1.35, p.maxZ - 2.2, 0.55, 0.36, 0.48, mats.paper);
    makeBox(parent, null, `pol_evb2_${ex}`, ex + 0.5, 0.85, p.maxZ - 2.2, 0.52, 0.34, 0.46, mats.woodAged);
  }
  registry.addAnchor({
    id: 'anchor_police_ev',
    category: 'document',
    label: 'Case Evidence Archive',
    position: [cx, 1.1, p.maxZ - 2.2],
    floor: null,
    roomId: p.id,
  });

  // Equipment storage locker racks (rear-east — props only, no weapons)
  makeBox(parent, collision, 'pol_eq1', p.maxX - 3.2, 1.15, p.maxZ - 1.6, 4.6, 2.0, 0.62, mats.rustedDoor, 'furniture');
  makeBox(parent, null, 'pol_eq_rad', p.maxX - 4.4, 2.28, p.maxZ - 1.6, 0.36, 0.24, 0.28, mats.darkSteel);
  registry.addAnchor({
    id: 'anchor_police_gear',
    category: 'police_gear',
    label: 'Precinct Equipment Locker',
    position: [p.maxX - 3.2, 1.2, p.maxZ - 2.0],
    floor: null,
    roomId: p.id,
  });
}

/** Build FuelCo Petrol Station canopy, 3 detailed fuel pumps w/ hoses, tyres, oil barrels, tools & garage */
function buildPetrolStation(
  parent: THREE.Group,
  collision: CollisionWorld,
  registry: WorldRegistry,
  mats: MaterialLibrary
): void {
  const can = TOWN_BUILDINGS.petrolCanopy;
  const bld = TOWN_BUILDINGS.petrolBuilding;
  const canCx = (can.minX + can.maxX) / 2;
  const canCz = (can.minZ + can.maxZ) / 2;

  // Concrete apron slab under canopy
  const apron = new THREE.Mesh(new THREE.BoxGeometry(24, 0.14, 20), mats.floorConcrete);
  apron.position.set(canCx, 0.07, canCz);
  apron.receiveShadow = true;
  parent.add(apron);

  // Rusted canopy roof & 4 steel support columns
  makeBox(parent, null, 'petrol_canopy_top', canCx, 5.2, canCz, 21, 0.72, 15, mats.darkSteel);
  makeBox(parent, null, 'petrol_canopy_fascia', canCx, 5.3, canCz, 21.3, 0.52, 15.3, mats.ambulanceRed);
  for (const px of [canCx - 7.5, canCx + 7.5]) {
    for (const pz of [canCz - 4.8, canCz + 4.8]) {
      makeBox(parent, collision, `petrol_col_${px}_${pz}`, px, 2.6, pz, 0.48, 5.2, 0.48, mats.rustMetal);
    }
  }

  // 3 Weathered Fuel Dispensers with damaged sagging rubber hoses & cracked meter dials
  for (const pz of [canCz - 3.8, canCz, canCz + 3.8]) {
    makeBox(parent, collision, `petrol_isl_${pz}`, canCx, 0.2, pz, 2.4, 0.24, 1.0, mats.extConcrete);
    makeBox(parent, collision, `petrol_pump_${pz}`, canCx, 1.1, pz, 0.74, 1.68, 0.58, mats.ambulanceRed);
    makeBox(parent, null, `petrol_dial_${pz}`, canCx, 1.56, pz, 0.54, 0.4, 0.62, mats.plasticOld);
    const hose = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.036, 6, 12, Math.PI * 1.15), mats.rubberTire);
    hose.position.set(canCx + 0.46, 0.92, pz);
    hose.rotation.z = -Math.PI * 0.65;
    parent.add(hose);
  }

  // Tall unlit monolith FUELCO sign near main road intersection
  makeBox(parent, collision, 'petrol_pole', can.maxX - 1.5, 3.8, can.minZ + 1.5, 0.45, 7.6, 0.45, mats.rustMetal);
  const pSign = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.1, 0.3), mats.signPetrol);
  pSign.position.set(can.maxX - 1.5, 7.6, can.minZ + 1.5);
  pSign.rotation.z = -0.04;
  parent.add(pSign);

  // Enterable Station Shop & Open Garage Bay behind canopy
  buildEnterableShop(
    parent,
    collision,
    registry,
    {
      id: bld.id,
      name: bld.name,
      minX: bld.minX,
      maxX: bld.maxX,
      minZ: bld.minZ,
      maxZ: bld.maxZ,
      height: bld.height,
      wallMat: mats.extCream,
      signMat: mats.signPetrol,
      doorWidth: 5.2,
    },
    mats
  );

  // Oil drums (one tipped!), stacked spare rubber tyres, tool chest, workbench, billing counter & office chair
  for (let i = 0; i < 4; i++) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 10), i % 2 === 0 ? mats.ambulanceRed : mats.rustMetal);
    if (i === 3) {
      drum.rotation.z = Math.PI / 2;
      drum.position.set(bld.minX + 5.2, 0.48, bld.maxZ - 2.6);
    } else {
      drum.position.set(bld.minX + 3.0 + (i % 2) * 0.85, 0.62, bld.maxZ - 2.6 - Math.floor(i / 2) * 0.85);
    }
    drum.castShadow = true;
    parent.add(drum);
  }
  // Stacked old spare tyres outside & inside garage corner
  for (let t = 0; t < 3; t++) {
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 8, 14), mats.rubberTire);
    tyre.rotation.x = Math.PI / 2;
    tyre.position.set(bld.minX + 1.4, 0.28 + t * 0.24, bld.minZ + 3.0);
    parent.add(tyre);
  }
  // Red rolling mechanic tool chest + workbench + billing counter + register + oil shelf
  makeBox(parent, collision, 'petrol_tools', bld.maxX - 1.6, 0.72, bld.minZ + 4.8, 0.95, 1.15, 0.56, mats.ambulanceRed, 'furniture');
  makeBox(parent, collision, 'petrol_bench', bld.maxX - 4.0, 0.58, bld.maxZ - 2.0, 3.2, 0.86, 0.85, mats.woodDark, 'furniture');
  makeBox(parent, collision, 'petrol_cnt', bld.maxX - 4.0, 0.62, bld.minZ + 2.4, 2.8, 0.96, 0.78, mats.woodAged, 'furniture');
  makeBox(parent, null, 'petrol_reg', bld.maxX - 3.6, 1.24, bld.minZ + 2.4, 0.42, 0.3, 0.38, mats.darkSteel);
  makeBox(parent, null, 'petrol_oil_rack', bld.maxX - 0.8, 1.1, bld.maxZ - 4.5, 0.55, 1.85, 2.6, mats.rustMetal);

  registry.addAnchor({
    id: 'anchor_petrol_fuel',
    category: 'fuel',
    label: 'Fuel Containers & Oil Drums',
    position: [bld.minX + 3.5, 0.9, bld.maxZ - 2.6],
    floor: null,
    roomId: bld.id,
  });
}

/** Background multi-storey abandoned town building shells framing the streets & forest edge */
function addTownShell(
  parent: THREE.Group,
  collision: CollisionWorld,
  id: string,
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  wallMat: THREE.Material,
  mats: MaterialLibrary
): void {
  makeBox(parent, collision, id, cx, h / 2, cz, w, h, d, wallMat, 'building');
  makeBox(parent, null, `${id}_rf`, cx, h + 0.25, cz, w + 0.3, 0.5, d + 0.3, mats.extDarkConcrete);
  // Dark recessed broken window grid
  const cols = Math.max(2, Math.floor(w / 4.2));
  const rows = Math.max(1, Math.floor(h / 3.4));
  const winMat = new THREE.MeshBasicMaterial({ color: '#0b1015' });
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = cx - w / 2 + (c + 0.5) * (w / cols);
      const wy = 2.0 + r * 3.1;
      if (wy > h - 1.2) continue;
      const wp1 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.55), winMat);
      wp1.position.set(wx, wy, cz - d / 2 - 0.03);
      wp1.rotation.y = Math.PI;
      parent.add(wp1);
      const wp2 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.55), winMat);
      wp2.position.set(wx, wy, cz + d / 2 + 0.03);
      parent.add(wp2);
    }
  }
}

export function buildTownBuildings(
  mats: MaterialLibrary,
  collision: CollisionWorld,
  registry: WorldRegistry
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'TownBuildings';

  // 1. Grocery Shop 1 (Corner Grocery)
  buildEnterableShop(
    root,
    collision,
    registry,
    {
      ...TOWN_BUILDINGS.grocery1,
      wallMat: mats.extCream,
      signMat: mats.signGrocery1,
      doorWidth: 3.4,
    },
    mats
  );
  populateGrocery(root, collision, registry, TOWN_BUILDINGS.grocery1, mats, 1001);

  // 2. Grocery Shop 2 (Provision Mart)
  buildEnterableShop(
    root,
    collision,
    registry,
    {
      ...TOWN_BUILDINGS.grocery2,
      wallMat: mats.extBrick,
      signMat: mats.signGrocery2,
      doorWidth: 3.2,
    },
    mats
  );
  populateGrocery(root, collision, registry, TOWN_BUILDINGS.grocery2, mats, 2002);

  // 3. Police Station — Precinct 4
  buildEnterableShop(
    root,
    collision,
    registry,
    {
      ...TOWN_BUILDINGS.police,
      wallMat: mats.extConcrete,
      signMat: mats.signPolice,
      doorWidth: 3.8,
    },
    mats
  );
  populatePoliceStation(root, collision, registry, mats);

  // 4. Petrol Station & Garage
  buildPetrolStation(root, collision, registry, mats);

  // 5. Framing Abandoned Town Buildings (residential/commercial silhouettes)
  addTownShell(root, collision, 'tb_nw_apts', -82, 20, 20, 10.5, 16, mats.extBrick, mats);
  addTownShell(root, collision, 'tb_nw_shop', -80, -4, 16, 6.2, 14, mats.extWhite, mats);
  addTownShell(root, collision, 'tb_east_diner', 82, 34, 22, 5.8, 16, mats.extCream, mats);
  addTownShell(root, collision, 'tb_east_apts', 82, 72, 22, 9.8, 18, mats.extBrick, mats);
  addTownShell(root, collision, 'tb_east_north', 82, 0, 18, 7.6, 16, mats.extConcrete, mats);
  addTownShell(root, collision, 'tb_north_bg1', -26, -54, 24, 9.5, 14, mats.extConcrete, mats);
  addTownShell(root, collision, 'tb_north_bg2', 24, -52, 22, 8.2, 14, mats.extBrick, mats);
  addTownShell(root, collision, 'tb_south_bg1', -30, 106, 20, 6.4, 12, mats.extCream, mats);
  addTownShell(root, collision, 'tb_south_bg2', 32, 106, 22, 7.4, 12, mats.extConcrete, mats);

  return root;
}
