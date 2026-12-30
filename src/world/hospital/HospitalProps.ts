import * as THREE from 'three';
import type { HospitalRoomDef } from '../../types/world';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { WorldRegistry } from '../collision/WorldRegistry';
import type { MaterialLibrary } from '../materials/materialLibrary';
import { mulberry32 } from '../materials/textures';
import { HOSPITAL } from '../config/layout';

/** Cached reusable small props textures (analog clock, chest X-ray film, notice board flyers) */
let _clockMat: THREE.MeshStandardMaterial | null = null;
let _xrayFilmMat: THREE.MeshStandardMaterial | null = null;
let _monitorMat: THREE.MeshStandardMaterial | null = null;

function getClockMat(): THREE.MeshStandardMaterial {
  if (_clockMat) return _clockMat;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#333632';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b4b09e';
  ctx.beginPath();
  ctx.arc(128, 128, 106, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#252622';
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80);
    ctx.lineTo(128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98);
    ctx.stroke();
  }
  // Frozen hands at 3:17
  ctx.strokeStyle = '#181816';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(182, 134);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(192, 92);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _clockMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.15 });
  return _clockMat;
}

function getXrayFilmMat(): THREE.MeshStandardMaterial {
  if (_xrayFilmMat) return _xrayFilmMat;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1c2428';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#70848a';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 244, 180);
  // Subtle ribcage X-ray film silhouettes
  for (let p = 0; p < 2; p++) {
    const cx = 68 + p * 120;
    ctx.fillStyle = 'rgba(130, 160, 172, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, 96, 38, 56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 210, 220, 0.55)';
    ctx.lineWidth = 2.5;
    for (let r = 0; r < 6; r++) {
      const ry = 54 + r * 14;
      ctx.beginPath();
      ctx.ellipse(cx, ry, 28 - Math.abs(r - 2.5) * 3, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, 44);
    ctx.lineTo(cx, 152);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _xrayFilmMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: '#10181b',
    emissiveMap: tex,
    emissiveIntensity: 0.22,
    roughness: 0.45,
  });
  return _xrayFilmMat;
}

function getMonitorScreenMat(): THREE.MeshStandardMaterial {
  if (_monitorMat) return _monitorMat;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c1614';
  ctx.fillRect(0, 0, 128, 96);
  ctx.strokeStyle = 'rgba(90, 140, 118, 0.28)';
  ctx.lineWidth = 1.5;
  for (let y = 16; y < 96; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(130, 185, 160, 0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 52);
  ctx.lineTo(38, 52);
  ctx.lineTo(44, 30);
  ctx.lineTo(50, 68);
  ctx.lineTo(58, 52);
  ctx.lineTo(128, 52);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _monitorMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.35 });
  return _monitorMat;
}

/** Helper to place a box mesh relative to room parent */
function box(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  ry = 0,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

function addWallClock(group: THREE.Group, x: number, y: number, z: number, ry = 0): void {
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), getClockMat());
  clock.rotation.x = Math.PI / 2;
  clock.rotation.z = ry;
  clock.position.set(x, y, z);
  group.add(clock);
}

function addTelephone(group: THREE.Group, x: number, y: number, z: number, mats: MaterialLibrary, ry = 0): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  box(g, 0.19, 0.08, 0.21, 0, 0.04, 0, mats.darkSteel, 0, false);
  box(g, 0.24, 0.045, 0.055, 0, 0.1, -0.02, mats.darkSteel, 0.08, false);
  group.add(g);
}

function addCRTComputer(group: THREE.Group, x: number, y: number, z: number, mats: MaterialLibrary, ry = 0): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  box(g, 0.38, 0.32, 0.34, 0, 0.16, 0, mats.plasticOld, 0, false);
  box(g, 0.3, 0.22, 0.02, 0, 0.17, 0.172, getMonitorScreenMat(), 0, false);
  box(g, 0.4, 0.03, 0.16, 0, 0.015, 0.28, mats.plasticOld, 0, false);
  group.add(g);
}

function addOfficeChair(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  mats: MaterialLibrary,
  ry = 0,
  tipped = false
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  if (tipped) {
    g.rotation.z = Math.PI / 2 - 0.18;
    g.position.y = y + 0.28;
  }
  box(g, 0.48, 0.07, 0.46, 0, 0.46, 0, mats.darkSteel, 0, false);
  box(g, 0.46, 0.44, 0.06, 0, 0.72, -0.21, mats.fabricBed, 0, false);
  // Armrests
  for (const ax of [-0.24, 0.24]) {
    box(g, 0.04, 0.18, 0.34, ax, 0.56, -0.02, mats.rustMetal, 0, false);
  }
  // Swivel pedestal + star base
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.42, 6), mats.rustMetal);
  stem.position.set(0, 0.22, 0);
  g.add(stem);
  box(g, 0.48, 0.04, 0.06, 0, 0.04, 0, mats.darkSteel, 0, false);
  box(g, 0.06, 0.04, 0.48, 0, 0.04, 0, mats.darkSteel, 0, false);
  group.add(g);
}

function addFilingCabinet(
  group: THREE.Group,
  collision: CollisionWorld,
  id: string,
  x: number,
  y: number,
  z: number,
  mats: MaterialLibrary,
  ry = 0,
  drawerOpen = false
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  box(g, 0.52, 1.38, 0.62, 0, 0.69, 0, mats.rustedDoor);
  for (let d = 0; d < 4; d++) {
    const out = drawerOpen && d === 2 ? 0.24 : 0.015;
    box(g, 0.46, 0.28, 0.04 + (drawerOpen && d === 2 ? 0.28 : 0), 0, 0.22 + d * 0.32, 0.31 + out * 0.5, mats.darkSteel, 0, false);
    if (drawerOpen && d === 2) {
      box(g, 0.36, 0.14, 0.22, 0, 0.24 + d * 0.32, 0.42, mats.paper, 0.08, false);
    }
  }
  group.add(g);
  collision.addSolidBox(id, x, y + 0.69, z, 0.58, 1.38, 0.68, 'furniture', 'metal');
}

function addNoticeBoard(group: THREE.Group, x: number, y: number, z: number, mats: MaterialLibrary, ry = 0): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  box(g, 1.85, 1.12, 0.06, 0, 0, 0, mats.woodAged, 0, false);
  box(g, 1.72, 0.98, 0.04, 0, 0, 0.025, mats.woodDark, 0, false);
  const flyers: [number, number, number][] = [
    [-0.55, 0.18, 0.08],
    [-0.12, -0.1, -0.12],
    [0.32, 0.22, 0.06],
    [0.58, -0.18, -0.05],
    [-0.45, -0.22, 0.14],
  ];
  for (const [fx, fy, rot] of flyers) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.32), mats.paper);
    f.position.set(fx, fy, 0.052);
    f.rotation.z = rot;
    g.add(f);
  }
  group.add(g);
}

function addWheelchair(group: THREE.Group, x: number, y: number, z: number, mats: MaterialLibrary, ry = 0): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.rotation.z = 0.05;
  box(g, 0.52, 0.05, 0.46, 0, 0.48, 0, mats.darkSteel, 0, false);
  box(g, 0.52, 0.48, 0.05, 0, 0.72, -0.22, mats.fabricBed, 0, false);
  for (const wx of [-0.3, 0.3]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12), mats.rubberTire);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.32, -0.05);
    g.add(wh);
    const cast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8), mats.rubberTire);
    cast.rotation.z = Math.PI / 2;
    cast.position.set(wx * 0.75, 0.08, 0.22);
    g.add(cast);
  }
  group.add(g);
}

function addHospitalBed(
  group: THREE.Group,
  collision: CollisionWorld,
  id: string,
  wx: number,
  wy: number,
  wz: number,
  mats: MaterialLibrary,
  ry = 0,
  tipped = false
): void {
  const g = new THREE.Group();
  g.position.set(wx, wy, wz);
  g.rotation.y = ry;
  if (tipped) {
    g.rotation.z = 0.14;
    g.rotation.x = 0.06;
  }

  // Metal frame + legs
  box(g, 0.95, 0.08, 2.05, 0, 0.46, 0, mats.rustMetal);
  for (const lx of [-0.42, 0.42]) {
    for (const lz of [-0.94, 0.94]) {
      box(g, 0.06, 0.46, 0.06, lx, 0.23, lz, mats.darkSteel);
    }
  }
  // Headboard & footboard + patient chart clipboard
  box(g, 0.96, 0.65, 0.06, 0, 0.78, -1.0, mats.rustMetal);
  box(g, 0.96, 0.42, 0.06, 0, 0.66, 1.0, mats.rustMetal);
  box(g, 0.24, 0.32, 0.03, 0, 0.74, 1.05, mats.paper, 0.08, false);
  // Stained mattress + rumpled yellowed pillow
  box(g, 0.88, 0.18, 1.92, 0, 0.59, 0, mats.fabricBed);
  box(g, 0.54, 0.11, 0.34, 0, 0.73, -0.7, mats.paper);
  // Side rails
  box(g, 0.04, 0.26, 1.2, 0.46, 0.68, -0.1, mats.rustMetal);

  group.add(g);

  const sx = Math.abs(Math.sin(ry)) > 0.5 ? 2.05 : 0.98;
  const sz = Math.abs(Math.sin(ry)) > 0.5 ? 0.98 : 2.05;
  collision.addSolidBox(id, wx, wy + 0.42, wz, sx, 0.84, sz, 'furniture', 'metal');
}

function addStretcher(
  group: THREE.Group,
  collision: CollisionWorld,
  id: string,
  x: number,
  y: number,
  z: number,
  mats: MaterialLibrary,
  ry = 0
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  box(g, 0.7, 0.07, 1.96, 0, 0.72, 0, mats.rustMetal);
  box(g, 0.66, 0.09, 1.9, 0, 0.79, 0, mats.fabricBed);
  for (const lx of [-0.28, 0.28]) {
    for (const lz of [-0.72, 0.72]) {
      box(g, 0.05, 0.72, 0.05, lx, 0.36, lz, mats.darkSteel, 0, false);
    }
  }
  box(g, 0.62, 0.04, 1.4, 0, 0.26, 0, mats.rustMetal, 0, false);
  group.add(g);
  const sx = Math.abs(Math.sin(ry)) > 0.5 ? 1.96 : 0.74;
  const sz = Math.abs(Math.sin(ry)) > 0.5 ? 0.74 : 1.96;
  collision.addSolidBox(id, x, y + 0.42, z, sx, 0.84, sz, 'furniture', 'metal');
}

function addIVStand(group: THREE.Group, x: number, y: number, z: number, mats: MaterialLibrary): void {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.75, 6), mats.rustMetal);
  pole.position.set(x, y + 0.88, z);
  group.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.05, 5), mats.darkSteel);
  base.position.set(x, y + 0.03, z);
  group.add(base);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.03), mats.rustMetal);
  hook.position.set(x, y + 1.73, z);
  group.add(hook);
  // Hanging empty glass IV bottle
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.19, 8), mats.glassDirty);
  bottle.position.set(x + 0.1, y + 1.56, z);
  group.add(bottle);
}

function addMedicalTrolley(group: THREE.Group, x: number, y: number, z: number, mats: MaterialLibrary, ry = 0): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  box(g, 0.74, 0.05, 0.48, 0, 0.86, 0, mats.rustMetal);
  box(g, 0.74, 0.05, 0.48, 0, 0.36, 0, mats.rustMetal);
  for (const lx of [-0.33, 0.33]) {
    for (const lz of [-0.21, 0.21]) {
      box(g, 0.045, 0.86, 0.045, lx, 0.43, lz, mats.darkSteel, 0, false);
    }
  }
  // Trays & bottles on top
  box(g, 0.34, 0.035, 0.24, -0.12, 0.9, 0.04, mats.plasticOld, 0.12, false);
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.13, 6), mats.glassDirty);
  b1.position.set(0.22, 0.94, -0.05);
  g.add(b1);
  group.add(g);
}

function addVentilator(group: THREE.Group, x: number, y: number, z: number, mats: MaterialLibrary, ry = 0): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  box(g, 0.44, 1.18, 0.42, 0, 0.59, 0, mats.plasticOld);
  box(g, 0.38, 0.26, 0.04, 0, 1.0, 0.22, getMonitorScreenMat(), 0, false);
  // Draped cable hose
  const hose = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.024, 6, 12, Math.PI * 1.2), mats.darkSteel);
  hose.position.set(0.26, 0.82, 0.06);
  hose.rotation.y = Math.PI / 2;
  g.add(hose);
  group.add(g);
}

function addShelf(
  group: THREE.Group,
  collision: CollisionWorld,
  id: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  mats: MaterialLibrary,
  rand: () => number,
  ry = 0,
  withBottles = false
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;

  for (const sx of [-w / 2 + 0.04, w / 2 - 0.04]) {
    for (const sz of [-d / 2 + 0.04, d / 2 - 0.04]) {
      box(g, 0.06, h, 0.06, sx, h / 2, sz, mats.darkSteel);
    }
  }
  const levels = 4;
  for (let l = 0; l < levels; l++) {
    const ly = 0.25 + (l * (h - 0.35)) / (levels - 1);
    box(g, w, 0.04, d, 0, ly, 0, mats.rustMetal);
    const items = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < items; i++) {
      const ix = (rand() - 0.5) * (w - 0.32);
      const iw = withBottles ? 0.07 + rand() * 0.07 : 0.22 + rand() * 0.24;
      const ih = withBottles ? 0.14 + rand() * 0.12 : 0.16 + rand() * 0.2;
      const idp = withBottles ? 0.08 : 0.22 + rand() * 0.14;
      const m = withBottles
        ? rand() > 0.5
          ? mats.glassDirty
          : mats.plasticOld
        : rand() > 0.5
        ? mats.woodAged
        : mats.paper;
      box(g, iw, ih, idp, ix, ly + 0.02 + ih / 2, (rand() - 0.5) * (d - 0.16), m, (rand() - 0.5) * 0.4, false);
    }
  }

  group.add(g);
  const bx = Math.abs(Math.sin(ry)) > 0.5 ? d : w;
  const bz = Math.abs(Math.sin(ry)) > 0.5 ? w : d;
  collision.addSolidBox(id, x, y + h / 2, z, bx, h, bz, 'furniture', 'metal');
}

function addDeskWithChair(
  group: THREE.Group,
  collision: CollisionWorld,
  id: string,
  x: number,
  y: number,
  z: number,
  mats: MaterialLibrary,
  ry = 0,
  withComputer = false
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;

  box(g, 1.55, 0.06, 0.78, 0, 0.75, 0, mats.woodAged);
  box(g, 0.42, 0.72, 0.7, -0.52, 0.36, 0, mats.woodDark);
  box(g, 0.42, 0.72, 0.7, 0.52, 0.36, 0, mats.woodDark);
  box(g, 0.26, 0.05, 0.32, -0.25, 0.805, 0.08, mats.paper, 0.18, false);
  box(g, 0.22, 0.04, 0.28, -0.18, 0.84, -0.04, mats.paper, -0.24, false);
  addTelephone(g, -0.56, 0.78, -0.1, mats, 0.25);
  if (withComputer) {
    addCRTComputer(g, 0.36, 0.78, -0.08, mats, -0.15);
  }
  addOfficeChair(g, 0, 0, -0.72, mats, 0.15, false);

  group.add(g);
  const bx = Math.abs(Math.sin(ry)) > 0.5 ? 0.8 : 1.55;
  const bz = Math.abs(Math.sin(ry)) > 0.5 ? 1.55 : 0.8;
  collision.addSolidBox(id, x, y + 0.4, z, bx, 0.8, bz, 'furniture', 'wood');
}

function addWaitingRow(
  group: THREE.Group,
  collision: CollisionWorld,
  id: string,
  x: number,
  y: number,
  z: number,
  count: number,
  mats: MaterialLibrary,
  ry = 0
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  const totalW = count * 0.56;
  box(g, totalW, 0.06, 0.08, 0, 0.38, 0, mats.darkSteel);
  for (let i = 0; i < count; i++) {
    const cx = -totalW / 2 + 0.28 + i * 0.56;
    box(g, 0.46, 0.06, 0.44, cx, 0.44, 0, mats.plasticOld);
    box(g, 0.46, 0.4, 0.06, cx, 0.65, -0.19, mats.plasticOld);
  }
  box(g, 0.08, 0.38, 0.36, -totalW / 2 + 0.14, 0.19, 0, mats.darkSteel);
  box(g, 0.08, 0.38, 0.36, totalW / 2 - 0.14, 0.19, 0, mats.darkSteel);
  group.add(g);

  const bx = Math.abs(Math.sin(ry)) > 0.5 ? 0.5 : totalW;
  const bz = Math.abs(Math.sin(ry)) > 0.5 ? totalW : 0.5;
  collision.addSolidBox(id, x, y + 0.38, z, bx, 0.76, bz, 'furniture', 'metal');
  collision.addSeat({
    id: `seat_${id}`,
    label: 'Waiting Bench',
    x,
    y,
    z,
    seatEyeY: 1.14,
    material: 'metal',
  });
}

function addLockerBank(
  group: THREE.Group,
  collision: CollisionWorld,
  id: string,
  x: number,
  y: number,
  z: number,
  units: number,
  mats: MaterialLibrary,
  ry = 0
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  const w = units * 0.45;
  box(g, w, 1.92, 0.52, 0, 0.96, 0, mats.rustedDoor);
  for (let i = 0; i < units; i++) {
    const lx = -w / 2 + 0.225 + i * 0.45;
    box(g, 0.02, 1.88, 0.03, lx - 0.21, 0.96, 0.26, mats.darkSteel, 0, false);
    box(g, 0.26, 0.08, 0.02, lx, 1.68, 0.265, mats.darkSteel, 0, false);
  }
  group.add(g);
  const bx = Math.abs(Math.sin(ry)) > 0.5 ? 0.54 : w;
  const bz = Math.abs(Math.sin(ry)) > 0.5 ? w : 0.54;
  collision.addSolidBox(id, x, y + 0.96, z, bx, 1.92, bz, 'furniture', 'metal');
}

function addOxygenTank(group: THREE.Group, x: number, y: number, z: number, mats: MaterialLibrary): void {
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.25, 10), mats.rustedDoor);
  cyl.position.set(x, y + 0.62, z);
  cyl.castShadow = true;
  group.add(cyl);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mats.yellowHazard);
  cap.position.set(x, y + 1.25, z);
  group.add(cap);
  // Regulator valve gauge head
  box(group, 0.12, 0.08, 0.08, x, y + 1.38, z, mats.darkSteel, 0, false);
}

function addCurtain(group: THREE.Group, x: number, y: number, z: number, width: number, mats: MaterialLibrary, ry = 0): void {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, 2.05), mats.fabricCurtain);
  m.position.set(x, y + 1.65, z);
  m.rotation.y = ry;
  group.add(m);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.04, 0.04), mats.rustMetal);
  rail.position.set(x, y + 2.68, z);
  rail.rotation.y = ry;
  group.add(rail);
}

function addDebrisAndPapers(
  group: THREE.Group,
  room: HospitalRoomDef,
  y: number,
  mats: MaterialLibrary,
  rand: () => number
): void {
  const paperCount = 7 + room.decay * 6;
  for (let i = 0; i < paperCount; i++) {
    const px = room.minX + 0.8 + rand() * (room.maxX - room.minX - 1.6);
    const pz = room.minZ + 0.8 + rand() * (room.maxZ - room.minZ - 1.6);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.22 + rand() * 0.1, 0.28 + rand() * 0.1), mats.paper);
    sheet.rotation.x = -Math.PI / 2;
    sheet.rotation.z = rand() * Math.PI * 2;
    sheet.position.set(px, y + 0.012, pz);
    group.add(sheet);
  }
  if (room.decay >= 1) {
    const rubCount = room.decay === 2 ? 7 : 3;
    for (let i = 0; i < rubCount; i++) {
      const rx = room.minX + 0.7 + rand() * (room.maxX - room.minX - 1.4);
      const rz = room.minZ + 0.7 + rand() * (room.maxZ - room.minZ - 1.4);
      const s = 0.12 + rand() * 0.26;
      const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mats.rubble);
      chunk.scale.set(1.2, 0.55, 1.0);
      chunk.position.set(rx, y + s * 0.25, rz);
      chunk.rotation.set(rand(), rand(), rand());
      group.add(chunk);
    }
  }
}

/** Populate one room with department-specific furniture, equipment, debris & future loot hooks. */
export function populateHospitalRoom(
  parent: THREE.Group,
  room: HospitalRoomDef,
  mats: MaterialLibrary,
  collision: CollisionWorld,
  registry: WorldRegistry
): void {
  const y = HOSPITAL.floorY[room.floor];
  const cx = (room.minX + room.maxX) / 2;
  const cz = (room.minZ + room.maxZ) / 2;
  const seed = room.id.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 17);
  const rand = mulberry32(seed);

  addDebrisAndPapers(parent, room, y, mats, rand);

  switch (room.kind) {
    case 'reception': {
      // Grand reception desk facing South main entrance (+Z)
      box(parent, 5.4, 1.08, 0.9, cx, y + 0.54, cz - 0.5, mats.woodDark);
      box(parent, 5.6, 0.08, 1.05, cx, y + 1.1, cz - 0.5, mats.extConcrete);
      collision.addSolidBox(`${room.id}_desk`, cx, y + 0.56, cz - 0.5, 5.6, 1.12, 1.05, 'furniture', 'wood');
      // Dusty CRT computers, rotary telephone, patient registration books & scattered files
      addCRTComputer(parent, cx - 1.45, y + 1.14, cz - 0.55, mats, 0.14);
      addCRTComputer(parent, cx + 1.35, y + 1.14, cz - 0.55, mats, -0.18);
      addTelephone(parent, cx - 0.65, y + 1.14, cz - 0.48, mats, 0.3);
      box(parent, 0.34, 0.07, 0.44, cx, y + 1.17, cz - 0.38, mats.paper, 0.22);
      box(parent, 0.28, 0.06, 0.38, cx + 0.55, y + 1.16, cz - 0.52, mats.woodAged, -0.14);
      // Office chairs behind desk
      addOfficeChair(parent, cx - 1.2, y, cz - 1.35, mats, 0.2, false);
      addOfficeChair(parent, cx + 1.1, y, cz - 1.35, mats, -0.45, false);
      // Notice board & stopped analog wall clock
      addNoticeBoard(parent, -6.2, y + 1.85, -6.32, mats, 0);
      addWallClock(parent, 6.2, y + 2.45, -6.36, 0);
      // Side waiting benches + one broken tipped chair
      addWaitingRow(parent, collision, `${room.id}_chairs_w`, -7.8, y, -4.2, 4, mats, 0);
      addWaitingRow(parent, collision, `${room.id}_chairs_e`, 7.8, y, -4.2, 4, mats, 0);
      addOfficeChair(parent, -9.8, y, -3.5, mats, 1.1, true);
      registry.addAnchor({
        id: `anchor_${room.id}_reg`,
        category: 'document',
        label: 'Patient Admission Register',
        position: [cx, y + 1.2, cz - 0.4],
        floor: 0,
        roomId: room.id,
      });
      break;
    }

    case 'waiting': {
      addWaitingRow(parent, collision, `${room.id}_row1`, cx, y, cz - 1.6, 4, mats, 0);
      addWaitingRow(parent, collision, `${room.id}_row2`, cx, y, cz + 1.4, 4, mats, Math.PI);
      addNoticeBoard(parent, room.minX + 0.16, y + 1.75, cz, mats, Math.PI / 2);
      if (room.decay >= 2) {
        addOfficeChair(parent, cx + 1.6, y, cz, mats, 0.6, true);
      }
      break;
    }

    case 'emergency': {
      addHospitalBed(parent, collision, `${room.id}_bed1`, cx + 0.6, y, cz - 1.8, mats, Math.PI / 2, room.decay === 2);
      addStretcher(parent, collision, `${room.id}_str1`, cx + 0.5, y, cz + 1.8, mats, Math.PI / 2);
      addCurtain(parent, cx + 0.5, y, cz, 2.5, mats, 0);
      addIVStand(parent, cx - 0.6, y, cz - 1.4, mats);
      addOxygenTank(parent, cx + 1.8, y, cz - 2.6, mats);
      addMedicalTrolley(parent, cx - 1.25, y, cz + 0.9, mats, 0.28);
      if (room.id === 'gf_emer_triage') {
        addWheelchair(parent, cx - 1.4, y, cz - 2.1, mats, 0.65);
      }
      registry.addAnchor({
        id: `anchor_${room.id}_med`,
        category: 'loot_medical',
        label: 'Emergency Trauma Supplies',
        position: [cx - 1.25, y + 0.9, cz + 0.9],
        floor: 0,
        roomId: room.id,
      });
      break;
    }

    case 'op_consult': {
      addDeskWithChair(parent, collision, `${room.id}_desk`, room.minX + 1.5, y, cz - 1.2, mats, Math.PI / 2, false);
      addHospitalBed(parent, collision, `${room.id}_exam`, room.minX + 1.8, y, cz + 1.8, mats, Math.PI / 2, false);
      addShelf(parent, collision, `${room.id}_cab`, room.minX + 0.5, y, cz - 3.0, 1.4, 1.9, 0.42, mats, rand, Math.PI / 2, true);
      addFilingCabinet(parent, collision, `${room.id}_fc`, room.minX + 0.5, y, cz + 3.2, mats, Math.PI / 2, room.decay >= 1);
      registry.addAnchor({
        id: `anchor_${room.id}_doc`,
        category: 'document',
        label: 'Consultation Notes',
        position: [room.minX + 1.5, y + 0.8, cz - 1.2],
        floor: 0,
        roomId: room.id,
      });
      break;
    }

    case 'pharmacy': {
      addShelf(parent, collision, `${room.id}_s1`, room.minX + 1.2, y, cz - 2.3, 2.2, 2.2, 0.5, mats, rand, 0, true);
      addShelf(parent, collision, `${room.id}_s2`, room.maxX - 1.6, y, cz - 2.3, 2.2, 2.2, 0.5, mats, rand, 0, true);
      addShelf(parent, collision, `${room.id}_s3`, cx, y, cz + 0.4, 2.4, 1.8, 0.5, mats, rand, 0, true);
      // Dispensary billing counter + register + scattered empty medicine bottles
      box(parent, 3.6, 1.0, 0.68, cx, y + 0.5, room.maxZ - 1.3, mats.woodAged);
      box(parent, 0.42, 0.28, 0.38, cx - 1.1, y + 1.14, room.maxZ - 1.3, mats.darkSteel);
      addFilingCabinet(parent, collision, `${room.id}_fc`, room.minX + 0.7, y, cz + 1.2, mats, Math.PI / 2, true);
      for (let b = 0; b < 5; b++) {
        const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 6), mats.glassDirty);
        bottle.rotation.z = Math.PI / 2;
        bottle.position.set(cx - 1.2 + rand() * 2.4, y + 0.045, cz + 1.4 + (rand() - 0.5) * 0.8);
        parent.add(bottle);
      }
      collision.addSolidBox(`${room.id}_cnt`, cx, y + 0.5, room.maxZ - 1.3, 3.6, 1.0, 0.68, 'furniture', 'wood');
      registry.addAnchor({
        id: `anchor_${room.id}_med`,
        category: 'loot_medical',
        label: 'Pharmacy Medicine Cabinet',
        position: [cx, y + 1.1, cz + 0.4],
        floor: 0,
        roomId: room.id,
      });
      break;
    }

    case 'laboratory': {
      box(parent, 4.4, 0.9, 0.85, cx, y + 0.45, room.minZ + 0.9, mats.extConcrete);
      collision.addSolidBox(`${room.id}_b1`, cx, y + 0.45, room.minZ + 0.9, 4.4, 0.9, 0.85, 'furniture', 'concrete');
      box(parent, 2.8, 0.9, 0.9, cx, y + 0.45, cz + 0.5, mats.extConcrete);
      collision.addSolidBox(`${room.id}_b2`, cx, y + 0.45, cz + 0.5, 2.8, 0.9, 0.9, 'furniture', 'concrete');
      // Microscopes + centrifuge box + sample vial rack + stools
      for (const mx of [cx - 1.2, cx + 0.8]) {
        box(parent, 0.22, 0.05, 0.26, mx, y + 0.93, room.minZ + 0.9, mats.darkSteel);
        box(parent, 0.06, 0.34, 0.08, mx, y + 1.1, room.minZ + 0.84, mats.rustMetal);
        box(parent, 0.08, 0.22, 0.08, mx, y + 1.24, room.minZ + 0.94, mats.darkSteel);
      }
      box(parent, 0.46, 0.34, 0.44, cx + 1.65, y + 1.07, room.minZ + 0.9, mats.plasticOld);
      for (let i = 0; i < 8; i++) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.24, 8), mats.glassDirty);
        cyl.position.set(cx - 1.1 + i * 0.3, y + 1.02, cz + 0.5 + (rand() - 0.5) * 0.28);
        parent.add(cyl);
      }
      addOfficeChair(parent, cx - 0.8, y, cz + 1.5, mats, 0.2, false);
      addShelf(parent, collision, `${room.id}_rack`, room.minX + 0.65, y, cz - 0.2, 1.4, 2.0, 0.42, mats, rand, Math.PI / 2, true);
      registry.addAnchor({
        id: `anchor_${room.id}_clue`,
        category: 'clue',
        label: 'Pathology Sample Records',
        position: [cx, y + 0.95, cz + 0.5],
        floor: 0,
        roomId: room.id,
      });
      break;
    }

    case 'xray': {
      // Examination table
      box(parent, 0.85, 0.78, 2.1, cx, y + 0.39, cz, mats.darkSteel);
      box(parent, 0.8, 0.08, 2.05, cx, y + 0.82, cz, mats.plasticOld);
      collision.addSolidBox(`${room.id}_tbl`, cx, y + 0.43, cz, 0.9, 0.86, 2.1, 'furniture', 'metal');
      // Overhead X-Ray gantry boom
      box(parent, 0.28, 0.28, 3.2, cx, y + 3.25, cz - 0.4, mats.rustMetal);
      box(parent, 0.22, 1.45, 0.22, cx, y + 2.5, cz - 0.2, mats.plasticOld);
      box(parent, 0.52, 0.38, 0.44, cx, y + 1.72, cz - 0.2, mats.darkSteel);
      // Wall-mounted X-Ray lightbox viewer showing weathered chest X-ray film
      const viewer = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.86, 0.08), getXrayFilmMat());
      viewer.position.set(room.minX + 0.22, y + 1.85, cz - 0.4);
      viewer.rotation.y = Math.PI / 2;
      parent.add(viewer);
      // Lead-glass control partition corner + damaged film cabinet
      box(parent, 1.8, 2.6, 0.14, room.maxX - 1.1, y + 1.3, cz - 1.2, mats.extConcrete);
      box(parent, 1.1, 0.95, 0.06, room.maxX - 1.1, y + 1.55, cz - 1.12, mats.glassBroken);
      addFilingCabinet(parent, collision, `${room.id}_film`, room.minX + 0.7, y, cz + 1.8, mats, Math.PI / 2, true);
      break;
    }

    case 'xray_control':
    case 'icu_control': {
      addDeskWithChair(parent, collision, `${room.id}_desk`, cx, y, room.minZ + 1.5, mats, 0, true);
      addShelf(parent, collision, `${room.id}_rack`, room.maxX - 1.0, y, cz, 1.6, 2.0, 0.48, mats, rand, Math.PI / 2);
      addFilingCabinet(parent, collision, `${room.id}_fc`, room.minX + 0.7, y, cz + 1.6, mats, Math.PI / 2, false);
      registry.addAnchor({
        id: `anchor_${room.id}_card`,
        category: 'access_card',
        label: 'Technician Access Card Spot',
        position: [cx, y + 0.82, room.minZ + 1.5],
        floor: room.floor,
        roomId: room.id,
      });
      break;
    }

    case 'nurse_station': {
      box(parent, 6.0, 1.05, 0.82, cx, y + 0.52, cz - 0.5, mats.woodDark);
      box(parent, 6.2, 0.08, 0.96, cx, y + 1.07, cz - 0.5, mats.plasticOld);
      collision.addSolidBox(`${room.id}_cnt`, cx, y + 0.55, cz - 0.5, 6.2, 1.1, 0.96, 'furniture', 'wood');
      addCRTComputer(parent, cx - 1.5, y + 1.11, cz - 0.5, mats, 0.1);
      addTelephone(parent, cx + 0.4, y + 1.11, cz - 0.45, mats, -0.2);
      addOfficeChair(parent, cx - 0.8, y, cz - 1.35, mats, 0.1, false);
      addOfficeChair(parent, cx + 1.2, y, cz - 1.35, mats, -0.5, false);
      addWallClock(parent, 6.2, y + 2.45, -6.36, 0);
      addNoticeBoard(parent, -6.2, y + 1.85, -6.32, mats, 0);
      addWaitingRow(parent, collision, `${room.id}_ch1`, -7.2, y, cz, 3, mats, 0);
      addShelf(parent, collision, `${room.id}_files`, 7.2, y, room.minZ + 0.65, 2.2, 2.0, 0.46, mats, rand, 0, true);
      registry.addAnchor({
        id: `anchor_${room.id}_key`,
        category: 'key_item',
        label: 'Ward Keyring Location',
        position: [cx + 1.1, y + 1.14, cz - 0.5],
        floor: 1,
        roomId: room.id,
      });
      break;
    }

    case 'general_ward': {
      addHospitalBed(parent, collision, `${room.id}_b1`, room.minX + 1.5, y, cz - 2.0, mats, Math.PI / 2, false);
      addHospitalBed(parent, collision, `${room.id}_b2`, room.minX + 1.5, y, cz + 1.6, mats, Math.PI / 2, room.decay >= 2);
      addCurtain(parent, room.minX + 1.6, y, cz - 0.2, 2.6, mats, 0);
      addIVStand(parent, room.minX + 2.4, y, cz - 2.8, mats);
      addMedicalTrolley(parent, room.maxX - 1.3, y, cz - 2.2, mats, -0.3);
      if (room.id === 'ff_ward_a' || room.id === 'ff_ward_c') {
        addWheelchair(parent, room.maxX - 1.5, y, cz + 2.6, mats, 2.1);
      }
      box(parent, 0.45, 0.66, 0.45, room.minX + 0.6, y + 0.33, cz - 0.8, mats.woodAged);
      box(parent, 0.45, 0.66, 0.45, room.minX + 0.6, y + 0.33, cz + 2.8, mats.woodAged);
      break;
    }

    case 'private_room': {
      addHospitalBed(parent, collision, `${room.id}_bed`, cx + 0.3, y, cz - 0.8, mats, 0, false);
      box(parent, 0.5, 0.7, 0.5, cx - 0.7, y + 0.35, cz - 1.5, mats.woodAged);
      addOfficeChair(parent, cx - 0.9, y, cz + 0.4, mats, 0.9, false);
      addIVStand(parent, cx + 1.1, y, cz - 1.5, mats);
      addLockerBank(parent, collision, `${room.id}_cab`, room.minX + 0.6, y, cz + 2.1, 2, mats, Math.PI / 2);
      break;
    }

    case 'doctor_room': {
      addDeskWithChair(parent, collision, `${room.id}_desk`, cx - 0.4, y, room.minZ + 1.6, mats, 0, true);
      addShelf(parent, collision, `${room.id}_books`, room.maxX - 1.0, y, cz, 1.8, 2.1, 0.44, mats, rand, Math.PI / 2, true);
      addFilingCabinet(parent, collision, `${room.id}_fc`, room.minX + 0.65, y, cz - 0.5, mats, Math.PI / 2, true);
      addStretcher(parent, collision, `${room.id}_ex`, cx - 0.2, y, room.maxZ - 1.2, mats, Math.PI / 2);
      registry.addAnchor({
        id: `anchor_${room.id}_doc`,
        category: 'document',
        label: 'Medical Case Files',
        position: [cx - 0.4, y + 0.84, room.minZ + 1.6],
        floor: 1,
        roomId: room.id,
      });
      break;
    }

    case 'medical_storage':
    case 'equipment_room':
    case 'sterilization': {
      addShelf(parent, collision, `${room.id}_sh1`, cx - 1.2, y, room.minZ + 1.0, 2.4, 2.2, 0.55, mats, rand, 0, true);
      addShelf(parent, collision, `${room.id}_sh2`, cx + 1.2, y, room.minZ + 1.0, 2.2, 2.2, 0.55, mats, rand, 0);
      addOxygenTank(parent, room.minX + 0.9, y, cz + 1.5, mats);
      addOxygenTank(parent, room.minX + 1.25, y, cz + 1.55, mats);
      box(parent, 0.9, 0.7, 0.9, cx, y + 0.35, cz + 1.2, mats.woodDark);
      collision.addSolidBox(`${room.id}_cr`, cx, y + 0.35, cz + 1.2, 0.9, 0.7, 0.9, 'furniture', 'wood');
      registry.addAnchor({
        id: `anchor_${room.id}_sup`,
        category: 'loot_supply',
        label: 'Hidden Supply Crate',
        position: [cx, y + 0.75, cz + 1.2],
        floor: room.floor,
        roomId: room.id,
      });
      break;
    }

    case 'bathroom': {
      box(parent, 2.8, 0.85, 0.55, cx, y + 0.42, room.minZ + 0.45, mats.extConcrete);
      for (const sx of [cx - 0.9, cx, cx + 0.9]) {
        box(parent, 0.52, 0.14, 0.38, sx, y + 0.86, room.minZ + 0.45, mats.plasticOld);
        box(parent, 0.52, 0.72, 0.04, sx, y + 1.55, room.minZ + 0.14, mats.glassBroken);
      }
      for (const px of [room.minX + 0.35, room.minX + 0.58]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.6, 8), mats.rustMetal);
        pipe.position.set(px, y + 1.8, room.minZ + 0.3);
        parent.add(pipe);
      }
      for (let i = 0; i < 2; i++) {
        const tx = room.maxX - 1.1;
        const tz = cz + 0.6 + i * 1.5;
        box(parent, 1.4, 2.0, 0.06, tx, y + 1.0, tz - 0.7, mats.rustedDoor);
        box(parent, 0.42, 0.44, 0.55, tx + 0.35, y + 0.22, tz, mats.plasticOld);
      }
      break;
    }

    case 'icu': {
      addHospitalBed(parent, collision, `${room.id}_bed1`, cx - 0.3, y, cz - 1.6, mats, Math.PI / 2, false);
      addHospitalBed(parent, collision, `${room.id}_bed2`, cx - 0.3, y, cz + 1.8, mats, Math.PI / 2, false);
      addOxygenTank(parent, room.minX + 0.7, y, cz - 2.6, mats);
      addOxygenTank(parent, room.minX + 0.7, y, cz + 0.8, mats);
      addVentilator(parent, room.minX + 1.1, y, cz - 2.25, mats, Math.PI / 2);
      addVentilator(parent, room.minX + 1.1, y, cz + 1.15, mats, Math.PI / 2);
      addIVStand(parent, cx + 0.9, y, cz - 2.3, mats);
      registry.addAnchor({
        id: `anchor_${room.id}_med`,
        category: 'loot_medical',
        label: 'ICU Medical Kit Spot',
        position: [cx - 0.3, y + 0.75, cz - 1.6],
        floor: 2,
        roomId: room.id,
      });
      break;
    }

    case 'operating_theatre': {
      box(parent, 0.55, 0.82, 0.55, cx, y + 0.41, cz, mats.darkSteel);
      box(parent, 0.78, 0.14, 2.05, cx, y + 0.88, cz, mats.plasticOld);
      collision.addSolidBox(`${room.id}_ot`, cx, y + 0.48, cz, 0.86, 0.96, 2.1, 'furniture', 'metal');
      // Overhead dead surgical light dome + articulated secondary lamp arm
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), mats.rustMetal);
      arm.position.set(cx, y + 3.0, cz);
      parent.add(arm);
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.22, 12), mats.plasticOld);
      dome.position.set(cx, y + 2.35, cz);
      parent.add(dome);
      const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 6), mats.darkSteel);
      arm2.position.set(cx + 0.55, y + 2.85, cz + 0.35);
      arm2.rotation.z = 0.7;
      parent.add(arm2);
      // Anaesthesia machine & instrument trolley & surgical cabinet
      addVentilator(parent, cx + 1.25, y, cz - 1.4, mats, -Math.PI / 2);
      addMedicalTrolley(parent, cx - 1.35, y, cz + 0.8, mats, 0.2);
      addShelf(parent, collision, `${room.id}_inst`, room.maxX - 0.7, y, cz - 1.6, 1.6, 1.9, 0.42, mats, rand, Math.PI / 2, true);
      registry.addAnchor({
        id: `anchor_${room.id}_surg`,
        category: 'loot_medical',
        label: 'Surgical Supply Cabinet',
        position: [cx - 1.35, y + 0.9, cz + 0.8],
        floor: 2,
        roomId: room.id,
      });
      break;
    }

    case 'recovery': {
      addHospitalBed(parent, collision, `${room.id}_b1`, cx - 0.4, y, cz - 1.5, mats, Math.PI / 2, false);
      addHospitalBed(parent, collision, `${room.id}_b2`, cx - 0.4, y, cz + 1.8, mats, Math.PI / 2, false);
      addIVStand(parent, cx + 0.8, y, cz - 1.3, mats);
      addVentilator(parent, room.minX + 0.9, y, cz + 0.8, mats, Math.PI / 2);
      break;
    }

    case 'staff_room':
    case 'locker_room': {
      addLockerBank(parent, collision, `${room.id}_lck`, room.minX + 1.6, y, room.minZ + 0.55, 5, mats, 0);
      box(parent, 2.2, 0.76, 1.0, cx + 0.5, y + 0.38, cz + 0.4, mats.woodAged);
      collision.addSolidBox(`${room.id}_tbl`, cx + 0.5, y + 0.38, cz + 0.4, 2.2, 0.76, 1.0, 'furniture', 'wood');
      addOfficeChair(parent, cx + 0.1, y, cz - 0.45, mats, 0.15, false);
      addOfficeChair(parent, cx + 0.9, y, cz + 1.25, mats, Math.PI - 0.25, false);
      box(parent, 0.28, 0.06, 0.34, cx + 0.4, y + 0.79, cz + 0.35, mats.paper, 0.3, false);
      registry.addAnchor({
        id: `anchor_${room.id}_key`,
        category: 'key_item',
        label: 'Staff Locker Key Spot',
        position: [room.minX + 1.6, y + 1.1, room.minZ + 0.8],
        floor: room.floor,
        roomId: room.id,
      });
      break;
    }

    case 'restricted': {
      addShelf(parent, collision, `${room.id}_r1`, cx - 1.1, y, room.minZ + 0.8, 2.0, 2.3, 0.6, mats, rand, 0);
      box(parent, 1.4, 1.9, 0.7, cx + 1.4, y + 0.95, room.minZ + 0.8, mats.darkSteel);
      collision.addSolidBox(`${room.id}_pn`, cx + 1.4, y + 0.95, room.minZ + 0.8, 1.4, 1.9, 0.7, 'furniture', 'metal');
      box(parent, 0.9, 0.35, 0.04, cx, y + 2.25, room.maxZ - 0.16, mats.signRestricted);
      registry.addAnchor({
        id: `anchor_${room.id}_card`,
        category: 'clue',
        label: 'Restricted Archive Evidence',
        position: [cx + 1.4, y + 1.2, room.minZ + 1.3],
        floor: 2,
        roomId: room.id,
        requiresItemTag: 'card_level_2',
      });
      break;
    }

    case 'side_vestibule': {
      addShelf(parent, collision, `${room.id}_s1`, cx - 1.2, y, cz - 1.4, 1.8, 2.0, 0.5, mats, rand, Math.PI / 2);
      addOxygenTank(parent, cx + 1.4, y, cz - 1.2, mats);
      break;
    }

    default:
      break;
  }
}
