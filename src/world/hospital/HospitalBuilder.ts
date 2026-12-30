import * as THREE from 'three';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { WorldRegistry } from '../collision/WorldRegistry';
import type { MaterialLibrary } from '../materials/materialLibrary';
import type { WindowState } from '../../types/world';
import { HOSPITAL } from '../config/layout';
import { HOSPITAL_ROOMS } from './hospitalLayout';
import { populateHospitalRoom } from './HospitalProps';
import { mulberry32 } from '../materials/textures';

interface WallOpening {
  at: number; // world coordinate along wall axis (X if horizontal wall, Z if vertical wall)
  width: number;
  bottom: number; // relative to wall bottomY
  top: number; // relative to wall bottomY
  type: 'door' | 'window' | 'open';
  windowState?: WindowState;
  doorStyle?: 'open' | 'ajar_wood' | 'ajar_steel' | 'heavy_restricted' | 'locked_metal' | 'double_open';
  lockedId?: string;
  lockedLabel?: string;
  requiresTag?: string;
}

/**
 * Helper to create a segmented wall along X (at fixed Z) or along Z (at fixed X),
 * automatically cutting openings and registering matching solid collision AABBs.
 */
function buildWallWithOpenings(
  parent: THREE.Group,
  collision: CollisionWorld,
  registry: WorldRegistry,
  idPrefix: string,
  axis: 'x' | 'z',
  fixedCoord: number,
  start: number,
  end: number,
  bottomY: number,
  height: number,
  thickness: number,
  matOuter: THREE.Material,
  mats: MaterialLibrary,
  openings: WallOpening[]
): void {
  const sorted = [...openings].sort((a, b) => a.at - b.at);
  let cursor = start;

  const addSeg = (segStart: number, segEnd: number, relBot: number, relTop: number, tag: string, collide = true) => {
    const len = segEnd - segStart;
    const h = relTop - relBot;
    if (len < 0.04 || h < 0.04) return;
    const mid = (segStart + segEnd) / 2;
    const cy = bottomY + (relBot + relTop) / 2;

    const sx = axis === 'x' ? len : thickness;
    const sz = axis === 'x' ? thickness : len;
    const cx = axis === 'x' ? mid : fixedCoord;
    const cz = axis === 'x' ? fixedCoord : mid;

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), matOuter);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);

    if (collide) {
      collision.addSolidBox(`${idPrefix}_${tag}`, cx, cy, cz, sx, h, sz, 'wall', 'concrete');
    }
  };

  sorted.forEach((op, idx) => {
    const oStart = Math.max(start, op.at - op.width / 2);
    const oEnd = Math.min(end, op.at + op.width / 2);

    // Solid pier before opening
    if (oStart > cursor + 0.04) {
      addSeg(cursor, oStart, 0, height, `p${idx}`);
    }
    // Sill below opening
    if (op.bottom > 0.04) {
      addSeg(oStart, oEnd, 0, op.bottom, `sill${idx}`);
    }
    // Lintel above opening
    if (op.top < height - 0.04) {
      addSeg(oStart, oEnd, op.top, height, `lint${idx}`);
    }

    const mid = (oStart + oEnd) / 2;
    const oH = op.top - op.bottom;
    const oW = oEnd - oStart;
    const cx = axis === 'x' ? mid : fixedCoord;
    const cz = axis === 'x' ? fixedCoord : mid;
    const cy = bottomY + op.bottom + oH / 2;

    // Window treatments (varied 50-year abandonment states!)
    if (op.type === 'window') {
      const ws = op.windowState ?? 'broken';
      // Rusty steel outer frame
      const frameThick = 0.07;
      const fMat = mats.darkSteel;
      const placeBar = (bw: number, bh: number, bd: number, ox: number, oy: number, oz: number, m: THREE.Material = fMat) => {
        const bm = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m);
        bm.position.set(cx + ox, cy + oy, cz + oz);
        parent.add(bm);
      };
      if (axis === 'x') {
        placeBar(oW, frameThick, thickness + 0.05, 0, oH / 2, 0);
        placeBar(oW, frameThick, thickness + 0.09, 0, -oH / 2, 0, mats.extDarkConcrete);
        placeBar(frameThick, oH, thickness + 0.05, -oW / 2, 0, 0);
        placeBar(frameThick, oH, thickness + 0.05, oW / 2, 0, 0);
        placeBar(0.05, oH, 0.08, 0, 0, 0); // center mullion
      } else {
        placeBar(thickness + 0.05, frameThick, oW, 0, oH / 2, 0);
        placeBar(thickness + 0.09, frameThick, oW, 0, -oH / 2, 0, mats.extDarkConcrete);
        placeBar(thickness + 0.05, oH, frameThick, 0, 0, -oW / 2);
        placeBar(thickness + 0.05, oH, frameThick, 0, 0, oW / 2);
        placeBar(0.08, oH, 0.05, 0, 0, 0);
      }

      if (ws === 'intact_dirty' || ws === 'cracked') {
        const gm = new THREE.Mesh(
          new THREE.BoxGeometry(axis === 'x' ? oW - 0.1 : 0.03, oH - 0.1, axis === 'x' ? 0.03 : oW - 0.1),
          ws === 'cracked' ? mats.glassBroken : mats.glassDirty
        );
        gm.position.set(cx, cy, cz);
        parent.add(gm);
      } else if (ws === 'broken') {
        // Jagged partial glass pane in upper corner leaving broken opening
        const shard = new THREE.Mesh(
          new THREE.BoxGeometry(axis === 'x' ? oW * 0.4 : 0.03, oH * 0.45, axis === 'x' ? 0.03 : oW * 0.4),
          mats.glassBroken
        );
        shard.position.set(
          cx + (axis === 'x' ? -oW * 0.28 : 0),
          cy + oH * 0.25,
          cz + (axis === 'z' ? -oW * 0.28 : 0)
        );
        parent.add(shard);
      } else if (ws === 'grilled') {
        const barCount = Math.max(3, Math.floor(oW / 0.28));
        for (let b = 1; b < barCount; b++) {
          const offset = -oW / 2 + (b / barCount) * oW;
          if (axis === 'x') placeBar(0.035, oH - 0.08, 0.035, offset, 0, 0, mats.rustMetal);
          else placeBar(0.035, oH - 0.08, 0.035, 0, 0, offset, mats.rustMetal);
        }
      } else if (ws === 'boarded') {
        for (let p = -1; p <= 1; p++) {
          const plank = new THREE.Mesh(
            new THREE.BoxGeometry(axis === 'x' ? oW + 0.15 : 0.06, 0.2, axis === 'x' ? 0.06 : oW + 0.15),
            mats.woodAged
          );
          plank.position.set(cx, cy + p * 0.42, cz);
          plank.rotation.z = axis === 'x' ? p * 0.08 : 0;
          plank.rotation.x = axis === 'z' ? p * 0.08 : 0;
          parent.add(plank);
        }
      }

      // Low sill/window always blocks walk-through safely
      collision.addSolidBox(
        `${idPrefix}_winblock_${idx}`,
        cx,
        cy,
        cz,
        axis === 'x' ? oW : thickness,
        oH,
        axis === 'x' ? thickness : oW,
        'wall',
        'concrete'
      );
    }

    // Door treatments
    if (op.type === 'door') {
      const style = op.doorStyle ?? 'open';
      const dw = oW;
      const dh = oH;
      // Door frame jambs
      const jMat = mats.darkSteel;
      const jm = (w: number, h: number, d: number, ox: number, oz: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), jMat);
        m.position.set(cx + ox, bottomY + dh / 2, cz + oz);
        parent.add(m);
      };
      if (axis === 'x') {
        jm(0.08, dh, thickness + 0.06, -dw / 2 + 0.04, 0);
        jm(0.08, dh, thickness + 0.06, dw / 2 - 0.04, 0);
      } else {
        jm(thickness + 0.06, dh, 0.08, 0, -dw / 2 + 0.04);
        jm(thickness + 0.06, dh, 0.08, 0, dw / 2 - 0.04);
      }

      if (style === 'ajar_wood' || style === 'ajar_steel') {
        const dMat = style === 'ajar_wood' ? mats.woodAged : mats.rustedDoor;
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.88, dh - 0.08, 0.06), dMat);
        // Swing open 70 degrees clear of doorway
        const pivot = new THREE.Group();
        pivot.position.set(
          axis === 'x' ? cx - dw / 2 + 0.08 : cx,
          bottomY + dh / 2,
          axis === 'z' ? cz - dw / 2 + 0.08 : cz
        );
        pivot.rotation.y = axis === 'x' ? 1.15 : Math.PI / 2 + 1.15;
        leaf.position.set(0.44, 0, 0);
        leaf.castShadow = true;
        pivot.add(leaf);
        parent.add(pivot);
      } else if (style === 'heavy_restricted') {
        const leaf = new THREE.Mesh(
          new THREE.BoxGeometry(axis === 'x' ? dw - 0.14 : 0.12, dh - 0.06, axis === 'x' ? 0.12 : dw - 0.14),
          mats.rustedDoor
        );
        leaf.position.set(cx, bottomY + dh / 2, cz);
        parent.add(leaf);
        // Warning sign mounted above door
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(axis === 'x' ? 1.2 : 0.04, 0.42, axis === 'x' ? 0.04 : 1.2),
          mats.signRestricted
        );
        sign.position.set(cx, bottomY + dh + 0.3, cz + (axis === 'x' ? thickness / 2 + 0.03 : 0));
        parent.add(sign);
        // Damaged access card reader panel
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.08), mats.darkSteel);
        pad.position.set(
          cx + (axis === 'x' ? dw / 2 + 0.18 : thickness / 2 + 0.04),
          bottomY + 1.28,
          cz + (axis === 'x' ? thickness / 2 + 0.04 : dw / 2 + 0.18)
        );
        parent.add(pad);
        // Keep door slightly walkable open? No — restricted doors are closed visually & physically!
        collision.addSolidBox(
          `${idPrefix}_rdoor_${idx}`,
          cx,
          bottomY + dh / 2,
          cz,
          axis === 'x' ? dw : thickness,
          dh,
          axis === 'x' ? thickness : dw,
          'door_locked',
          'metal'
        );
        registry.addAnchor({
          id: op.lockedId ?? `${idPrefix}_locked_${idx}`,
          category: 'locked_door',
          label: op.lockedLabel ?? 'Restricted Door (Keycard Required)',
          position: [cx, bottomY + 1.2, cz],
          floor: null,
          roomId: idPrefix,
          requiresItemTag: op.requiresTag ?? 'access_card',
        });
      } else if (style === 'locked_metal') {
        const leaf = new THREE.Mesh(
          new THREE.BoxGeometry(axis === 'x' ? dw - 0.12 : 0.12, dh - 0.05, axis === 'x' ? 0.12 : dw - 0.12),
          mats.rustedDoor
        );
        leaf.position.set(cx, bottomY + dh / 2, cz);
        leaf.castShadow = true;
        parent.add(leaf);
        // Padlock / keypad indicator box
        const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.12), mats.yellowHazard);
        lock.position.set(cx + (axis === 'z' ? 0.25 : 0.35), bottomY + 1.15, cz + (axis === 'x' ? 0.25 : 0.35));
        parent.add(lock);
        collision.addSolidBox(
          `${idPrefix}_ldoor_${idx}`,
          cx,
          bottomY + dh / 2,
          cz,
          axis === 'x' ? dw : thickness,
          dh,
          axis === 'x' ? thickness : dw,
          'door_locked',
          'metal'
        );
        registry.addAnchor({
          id: op.lockedId ?? `${idPrefix}_locked_${idx}`,
          category: 'locked_door',
          label: op.lockedLabel ?? 'Locked Wing Side Door',
          position: [cx, bottomY + 1.2, cz],
          floor: 0,
          roomId: idPrefix,
          requiresItemTag: op.requiresTag ?? 'side_key',
        });
      }
    }

    cursor = oEnd;
  });

  if (cursor < end - 0.04) {
    addSeg(cursor, end, 0, height, 'end');
  }
}

/** Build one concrete switchback stairwell flight with solid treads, balusters & handrail */
function buildStairFlight(
  parent: THREE.Group,
  collision: CollisionWorld,
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  yBottom: number,
  yTop: number,
  ascendingToward: 'north' | 'south',
  mats: MaterialLibrary
): void {
  const width = maxX - minX;
  const run = maxZ - minZ;
  const rise = yTop - yBottom;
  const steps = 12;
  const stepH = rise / steps;
  const stepD = run / steps;

  for (let i = 0; i < steps; i++) {
    const z =
      ascendingToward === 'north'
        ? maxZ - stepD * (i + 0.5)
        : minZ + stepD * (i + 0.5);
    const h = stepH * (i + 1);
    const step = new THREE.Mesh(new THREE.BoxGeometry(width, h, stepD + 0.03), mats.floorConcrete);
    step.position.set((minX + maxX) / 2, yBottom + h / 2, z);
    step.receiveShadow = true;
    step.castShadow = true;
    parent.add(step);

    // Subtle weathered yellow-ochre safety nosing strip on every step edge for clear dark-night visibility
    const nosingZ = ascendingToward === 'north' ? z + stepD * 0.45 : z - stepD * 0.45;
    const nosing = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.024, 0.07), mats.yellowHazard);
    nosing.position.set((minX + maxX) / 2, yBottom + h + 0.008, nosingZ);
    parent.add(nosing);
  }

  // Handrail + vertical balusters along open center edge
  const railX = ascendingToward === 'north' ? minX + 0.09 : maxX - 0.09;
  const railLen = Math.hypot(run, rise);
  const railAng = Math.atan2(rise, run) * (ascendingToward === 'north' ? 1 : -1);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, railLen), mats.rustMetal);
  rail.position.set(railX, (yBottom + yTop) / 2 + 0.94, (minZ + maxZ) / 2);
  rail.rotation.x = railAng;
  parent.add(rail);

  for (let p = 0; p <= 4; p++) {
    const t = p / 4;
    const pz = ascendingToward === 'north' ? maxZ - run * t : minZ + run * t;
    const py = yBottom + rise * t;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.96, 0.05), mats.darkSteel);
    post.position.set(railX, py + 0.48, pz);
    parent.add(post);
  }

  // Overlap ramp edges slightly into corridor floor & mid-landing for zero-seam traversal
  collision.addRamp({
    id,
    minX,
    maxX,
    minZ: minZ - 0.18,
    maxZ: maxZ + 0.22,
    axis: 'z',
    yStart: ascendingToward === 'north' ? yTop : yBottom,
    yEnd: ascendingToward === 'north' ? yBottom : yTop,
    surface: 'concrete',
  });
}

function makeFloorSignMesh(label: string, sublabel: string): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b2226';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#6f6544';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = '#d4d8cf';
  ctx.font = 'bold 58px Oswald, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 76);
  ctx.fillStyle = '#b9ad84';
  ctx.font = 'bold 30px "IBM Plex Mono", Arial, sans-serif';
  ctx.fillText(sublabel, 256, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: '#181e20',
    emissiveMap: tex,
    emissiveIntensity: 0.48,
    roughness: 0.85,
  });
  return new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.68, 0.06), mat);
}

function buildStairwell(
  parent: THREE.Group,
  collision: CollisionWorld,
  side: 'west' | 'east',
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  mats: MaterialLibrary
): void {
  const midX = (x0 + x1) / 2;
  const landingMinZ = z0 + 0.18;
  const landingMaxZ = z0 + 2.25;
  const flightMaxZ = z1 - 0.06;

  // Ground-floor bulkhead wall closing off the inaccessible underside of Flight B
  const underMinX = side === 'west' ? x0 + 0.18 : midX + 0.04;
  const underMaxX = side === 'west' ? midX - 0.04 : x1 - 0.18;
  const underW = underMaxX - underMinX;
  const underCx = (underMinX + underMaxX) / 2;
  const underWall = new THREE.Mesh(new THREE.BoxGeometry(underW, 3.7, 0.24), mats.intWallDirty);
  underWall.position.set(underCx, HOSPITAL.floorY[0] + 1.85, z1 - 0.02);
  underWall.receiveShadow = true;
  parent.add(underWall);
  collision.addSolidBox(
    `stair_${side}_under_gf`,
    underCx,
    HOSPITAL.floorY[0] + 1.85,
    z1 - 0.02,
    underW,
    3.7,
    0.32,
    'wall',
    'concrete'
  );

  // Clear wall signs inside stairwell & above entrance on each floor
  const floorSignTexts = [
    ['GROUND FLOOR', 'GF · LOBBY / ER  |  UP TO 1F ↑'],
    ['FIRST FLOOR', '1F · WARDS  |  ↓ GF   UP TO 2F ↑'],
    ['SECOND FLOOR', '2F · ICU / OT  |  ↓ DOWN TO 1F'],
  ] as const;

  for (let f = 0; f < 3; f++) {
    const sign = makeFloorSignMesh(floorSignTexts[f][0], floorSignTexts[f][1]);
    sign.position.set(midX, HOSPITAL.floorY[f] + 2.95, z1 + 0.14);
    parent.add(sign);
  }

  for (let f = 0; f < 2; f++) {
    const yb = HOSPITAL.floorY[f];
    const ym = yb + 2.0;
    const yt = HOSPITAL.floorY[f + 1];

    // Flight A: goes North from corridor (z1) up to mid-landing (landingMaxZ) on inner side
    const aMinX = side === 'west' ? midX + 0.14 : x0 + 0.24;
    const aMaxX = side === 'west' ? x1 - 0.24 : midX - 0.14;
    buildStairFlight(
      parent,
      collision,
      `stair_${side}_f${f}_a`,
      aMinX,
      aMaxX,
      landingMaxZ,
      flightMaxZ,
      yb,
      ym,
      'north',
      mats
    );

    // Mid-landing flat slab (full width connecting Flight A -> Flight B)
    const lW = x1 - x0 - 0.28;
    const lD = landingMaxZ - landingMinZ;
    const lMesh = new THREE.Mesh(new THREE.BoxGeometry(lW, 0.26, lD + 0.08), mats.floorConcrete);
    lMesh.position.set(midX, ym - 0.13, (landingMinZ + landingMaxZ) / 2);
    lMesh.receiveShadow = true;
    parent.add(lMesh);
    collision.addFloorSlab(
      `stair_${side}_f${f}_landing`,
      x0 + 0.14,
      x1 - 0.14,
      ym,
      0.28,
      landingMinZ - 0.1,
      landingMaxZ + 0.18,
      'concrete'
    );

    // Half-landing directional marker facing ascending players on North wall
    const landSign = makeFloorSignMesh(
      `LANDING ${f === 0 ? '0→1' : '1→2'}`,
      side === 'west' ? '← TURN LEFT · UP' : 'TURN RIGHT · UP →'
    );
    landSign.position.set(midX, ym + 1.65, z0 + 0.26);
    parent.add(landSign);

    // Flight B: goes South from mid-landing back to next floor corridor on outer side
    const bMinX = side === 'west' ? x0 + 0.24 : midX + 0.14;
    const bMaxX = side === 'west' ? midX - 0.14 : x1 - 0.24;
    buildStairFlight(
      parent,
      collision,
      `stair_${side}_f${f}_b`,
      bMinX,
      bMaxX,
      landingMaxZ,
      flightMaxZ,
      ym,
      yt,
      'south',
      mats
    );

    // Central safety rail divider between Flight A and Flight B so player cannot step sideways off the stairs
    collision.addSolidBox(
      `stair_${side}_f${f}_div`,
      midX,
      ym + 0.4,
      (landingMaxZ + flightMaxZ) / 2,
      0.16,
      4.4,
      flightMaxZ - landingMaxZ - 0.2,
      'wall',
      'metal'
    );
  }
}

/** Generate varied realistic window openings along a facade segment */
function makeFacadeWindows(
  start: number,
  end: number,
  step: number,
  floorHeight: number,
  seed: number,
  skipRange?: [number, number]
): WallOpening[] {
  const rand = mulberry32(seed);
  const states: WindowState[] = ['broken', 'empty', 'grilled', 'cracked', 'boarded', 'broken', 'intact_dirty'];
  const out: WallOpening[] = [];
  for (let p = start + step * 0.6; p < end - step * 0.4; p += step) {
    if (skipRange && p > skipRange[0] && p < skipRange[1]) continue;
    const st = states[Math.floor(rand() * states.length)];
    out.push({
      at: p,
      width: 1.5 + (rand() > 0.7 ? 0.5 : 0),
      bottom: 0.95,
      top: Math.min(floorHeight - 0.55, 2.75),
      type: 'window',
      windowState: st,
    });
  }
  return out;
}

/**
 * Builds the entire massive U-shaped 3-storey 1970s Government Hospital.
 */
export function buildHospital(
  mats: MaterialLibrary,
  collision: CollisionWorld,
  registry: WorldRegistry
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'MainHospital';

  const C = HOSPITAL.central;
  const WW = HOSPITAL.westWing;
  const EW = HOSPITAL.eastWing;
  const fh = HOSPITAL.floorHeight;
  const wt = HOSPITAL.extWallThick;
  const it = HOSPITAL.intWallThick;
  const st = HOSPITAL.slabThickness;

  // Register room zones for HUD & audio reverb detection
  for (const r of HOSPITAL_ROOMS) {
    registry.addZone({
      id: r.id,
      name: r.name,
      floor: r.floor,
      wing: r.wing,
      acoustic: 'hospital',
      minX: r.minX,
      maxX: r.maxX,
      minY: HOSPITAL.floorY[r.floor],
      maxY: HOSPITAL.floorY[r.floor] + HOSPITAL.clearHeight + 0.1,
      minZ: r.minZ,
      maxZ: r.maxZ,
    });
  }
  // Corridor & Stairwell zones
  for (let f = 0; f < 3; f++) {
    const fy = HOSPITAL.floorY[f];
    const fn = f === 0 ? 'Ground Floor' : f === 1 ? 'First Floor' : 'Second Floor';
    registry.addZone({
      id: `corridor_spine_f${f}`,
      name: `Central Corridor (${fn})`,
      floor: f,
      wing: 'central',
      acoustic: 'hospital',
      minX: -26,
      maxX: 26,
      minY: fy,
      maxY: fy + 3.8,
      minZ: -9.5,
      maxZ: -6.5,
    });
    registry.addZone({
      id: `corridor_w_f${f}`,
      name: `West Wing Corridor (${fn})`,
      floor: f,
      wing: 'west',
      acoustic: 'hospital',
      minX: -20.5,
      maxX: -17.5,
      minY: fy,
      maxY: fy + 3.8,
      minZ: -6.5,
      maxZ: 20,
    });
    registry.addZone({
      id: `corridor_e_f${f}`,
      name: `East Wing Corridor (${fn})`,
      floor: f,
      wing: 'east',
      acoustic: 'hospital',
      minX: 17.5,
      maxX: 20.5,
      minY: fy,
      maxY: fy + 3.8,
      minZ: -6.5,
      maxZ: 20,
    });
    registry.addZone({
      id: `stair_west_f${f}`,
      name: `West Stairwell (${fn})`,
      floor: f,
      wing: 'west',
      acoustic: 'hospital',
      minX: -26,
      maxX: -19,
      minY: fy - 0.1,
      maxY: fy + 3.9,
      minZ: -16,
      maxZ: -9.5,
    });
    registry.addZone({
      id: `stair_east_f${f}`,
      name: `East Stairwell (${fn})`,
      floor: f,
      wing: 'east',
      acoustic: 'hospital',
      minX: 19,
      maxX: 26,
      minY: fy - 0.1,
      maxY: fy + 3.9,
      minZ: -16,
      maxZ: -9.5,
    });
  }

  // ---------------------------------------------------------
  // 1. Concrete Foundation Plinth (y = 0 -> 0.6)
  // ---------------------------------------------------------
  const addPlinth = (minX: number, maxX: number, minZ: number, maxZ: number, tag: string) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, 0.6, maxZ - minZ), mats.extDarkConcrete);
    m.position.set((minX + maxX) / 2, 0.3, (minZ + maxZ) / 2);
    m.receiveShadow = true;
    root.add(m);
    collision.addFloorSlab(`plinth_${tag}`, minX, maxX, 0.6, 0.6, minZ, maxZ, 'concrete');
  };
  addPlinth(C.minX, C.maxX, C.minZ, C.maxZ, 'central');
  addPlinth(WW.minX, WW.maxX, WW.minZ, WW.maxZ, 'west');
  addPlinth(EW.minX, EW.maxX, EW.minZ, EW.maxZ, 'east');

  // ---------------------------------------------------------
  // 2. Floor Slabs (Floors 0, 1, 2) with exact stairwell cutouts!
  // ---------------------------------------------------------
  const addSlab = (minX: number, maxX: number, minZ: number, maxZ: number, topY: number, mat: THREE.Material, id: string) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, st, maxZ - minZ), mat);
    m.position.set((minX + maxX) / 2, topY - st / 2, (minZ + maxZ) / 2);
    m.receiveShadow = true;
    m.castShadow = true;
    root.add(m);
    collision.addFloorSlab(id, minX, maxX, topY, st, minZ, maxZ, 'tile');
  };

  for (let f = 0; f < 3; f++) {
    const fy = HOSPITAL.floorY[f];
    const floorMat = f === 0 ? mats.floorCorridor : mats.floorHospitalTile;

    // West & East wings always solid
    addSlab(WW.minX, WW.maxX, WW.minZ, WW.maxZ, fy, floorMat, `slab_w_f${f}`);
    addSlab(EW.minX, EW.maxX, EW.minZ, EW.maxZ, fy, floorMat, `slab_e_f${f}`);

    if (f === 0) {
      // Ground floor central is solid
      addSlab(C.minX, C.maxX, C.minZ, C.maxZ, fy, floorMat, `slab_c_f0`);
    } else {
      // Floors 1 & 2 leave clean cutouts over West Stair [-26,-19] and East Stair [19,26] in Z [-16,-9.5]
      addSlab(C.minX, C.maxX, -9.5, C.maxZ, fy, floorMat, `slab_c_front_f${f}`);
      addSlab(-19, 19, C.minZ, -9.5, fy, floorMat, `slab_c_back_f${f}`);
    }
  }

  // ---------------------------------------------------------
  // 3. Exterior Walls + Varied Windows + Entrances (All 3 Floors)
  // ---------------------------------------------------------
  const extPalette = [mats.extWhite, mats.extCream, mats.extConcrete];

  for (let f = 0; f < 3; f++) {
    const by = HOSPITAL.floorY[f];
    const extMat = extPalette[f === 1 ? 1 : 0];
    const wingMat = f === 2 ? mats.extConcrete : mats.extCream;

    // North Rear Wall of Central Block (Z = -16)
    buildWallWithOpenings(
      root, collision, registry, `ext_cn_f${f}`, 'x', C.minZ, C.minX, C.maxX, by, fh, wt, extMat, mats,
      makeFacadeWindows(C.minX, C.maxX, 5.2, fh, 100 + f * 31)
    );

    // Central Front Courtyard Wall (Z = -2, between X=-12 and X=+12)
    const cFrontOpenings: WallOpening[] = makeFacadeWindows(-12, 12, 4.6, fh, 200 + f * 17, f === 0 ? [-3.2, 3.2] : undefined);
    if (f === 0) {
      // Grand Main Entrance double doorway
      cFrontOpenings.push({
        at: 0,
        width: HOSPITAL.mainEntrance.width,
        bottom: 0,
        top: 3.1,
        type: 'door',
        doorStyle: 'double_open',
      });
    }
    buildWallWithOpenings(root, collision, registry, `ext_cf_f${f}`, 'x', C.maxZ, -12, 12, by, fh, wt, extMat, mats, cFrontOpenings);

    // Outer West Wall (X = -26, Z = -16 .. +20)
    const wOutOps: WallOpening[] = makeFacadeWindows(-16, 20, 4.8, fh, 300 + f * 23, f === 0 ? [7.6, 11.4] : undefined);
    if (f === 0) {
      // West Wing Locked Side Entrance
      wOutOps.push({
        at: HOSPITAL.westSideEntrance.z,
        width: HOSPITAL.westSideEntrance.width,
        bottom: 0,
        top: 2.5,
        type: 'door',
        doorStyle: 'locked_metal',
        lockedId: 'door_west_side',
        lockedLabel: 'West Wing Side Entrance (Locked)',
        requiresTag: 'west_wing_key',
      });
    }
    buildWallWithOpenings(root, collision, registry, `ext_w_out_f${f}`, 'z', WW.minX, -16, 20, by, fh, wt, wingMat, mats, wOutOps);

    // Outer East Wall (X = +26, Z = -16 .. +20)
    const eOutOps: WallOpening[] = makeFacadeWindows(
      -16,
      20,
      4.8,
      fh,
      400 + f * 29,
      f === 0 ? [4.2, 8.8] : undefined
    );
    if (f === 0) {
      // Separate Emergency Entrance (direct ambulance bay connection!)
      eOutOps.push({
        at: HOSPITAL.emergencyEntrance.z,
        width: HOSPITAL.emergencyEntrance.width,
        bottom: 0,
        top: 2.9,
        type: 'door',
        doorStyle: 'double_open',
      });
      // East Wing Locked Side Entrance
      eOutOps.push({
        at: HOSPITAL.eastSideEntrance.z,
        width: HOSPITAL.eastSideEntrance.width,
        bottom: 0,
        top: 2.5,
        type: 'door',
        doorStyle: 'locked_metal',
        lockedId: 'door_east_side',
        lockedLabel: 'East Wing Side Entrance (Keycard Locked)',
        requiresTag: 'east_access_card',
      });
    }
    buildWallWithOpenings(root, collision, registry, `ext_e_out_f${f}`, 'z', EW.maxX, -16, 20, by, fh, wt, wingMat, mats, eOutOps);

    // Courtyard Inner Walls (West Wing East Face X = -12, East Wing West Face X = +12, Z = -2 .. +20)
    const wCourtyardOps: WallOpening[] = makeFacadeWindows(-2, 20, 4.4, fh, 500 + f * 13, f === 0 ? [4.5, 8.5] : undefined);
    if (f === 0) {
      wCourtyardOps.push({ at: 6.5, width: 2.2, bottom: 0, top: 2.5, type: 'door', doorStyle: 'ajar_steel' });
    }
    buildWallWithOpenings(root, collision, registry, `ext_wc_f${f}`, 'z', WW.maxX, -2, 20, by, fh, wt, extMat, mats, wCourtyardOps);

    const eCourtyardOps: WallOpening[] = makeFacadeWindows(-2, 20, 4.4, fh, 600 + f * 19, f === 0 ? [4.5, 8.5] : undefined);
    if (f === 0) {
      eCourtyardOps.push({ at: 6.5, width: 2.2, bottom: 0, top: 2.5, type: 'door', doorStyle: 'ajar_steel' });
    }
    buildWallWithOpenings(root, collision, registry, `ext_ec_f${f}`, 'z', EW.minX, -2, 20, by, fh, wt, extMat, mats, eCourtyardOps);

    // Wing South End Walls (Z = +20)
    buildWallWithOpenings(
      root, collision, registry, `ext_ws_f${f}`, 'x', WW.maxZ, WW.minX, WW.maxX, by, fh, wt, extMat, mats,
      [
        { at: -19, width: 2.2, bottom: 0.7, top: 2.85, type: 'window', windowState: f === 1 ? 'empty' : 'broken' },
        { at: -23.3, width: 1.8, bottom: 0.9, top: 2.6, type: 'window', windowState: 'grilled' },
        { at: -14.7, width: 1.8, bottom: 0.9, top: 2.6, type: 'window', windowState: 'boarded' },
      ]
    );
    buildWallWithOpenings(
      root, collision, registry, `ext_es_f${f}`, 'x', EW.maxZ, EW.minX, EW.maxX, by, fh, wt, extMat, mats,
      [
        { at: 19, width: 2.2, bottom: 0.7, top: 2.85, type: 'window', windowState: f === 2 ? 'empty' : 'cracked' },
        { at: 14.7, width: 1.8, bottom: 0.9, top: 2.6, type: 'window', windowState: 'broken' },
        { at: 23.3, width: 1.8, bottom: 0.9, top: 2.6, type: 'window', windowState: 'grilled' },
      ]
    );

    // ---------------------------------------------------------
    // 4. Interior Corridor Partitions & Room Walls
    // ---------------------------------------------------------
    const iMat = f === 2 ? mats.intWallDirty : f === 1 ? mats.intWallMid : mats.intWallClean;

    // Spine corridor north wall (Z = -9.5) — FULL-WIDTH stairwell openings on BOTH flights!
    buildWallWithOpenings(root, collision, registry, `int_sp_n_f${f}`, 'x', -9.5, -26, 26, by, fh, it, iMat, mats, [
      {
        at: f === 0 ? -20.8 : -22.5,
        width: f === 0 ? 3.2 : 6.2,
        bottom: 0,
        top: 3.45,
        type: 'door',
        doorStyle: 'open',
      }, // West Stair (Flight A on GF, Flights A+B on 1F/2F!)
      { at: -15.2, width: 1.5, bottom: 0, top: 2.38, type: 'door', doorStyle: 'ajar_wood' },
      { at: -7.5, width: 1.5, bottom: 0, top: 2.38, type: 'door', doorStyle: f === 2 ? 'heavy_restricted' : 'ajar_wood', lockedLabel: 'Biohazard Archive (Restricted)' },
      { at: 0, width: 3.4, bottom: 0, top: 2.8, type: 'door', doorStyle: 'open' }, // Elevator Lobby
      { at: 7.5, width: 1.5, bottom: 0, top: 2.38, type: 'door', doorStyle: f === 2 ? 'heavy_restricted' : 'ajar_steel', lockedLabel: 'Power & Control (Restricted)' },
      { at: 15.2, width: 1.5, bottom: 0, top: 2.38, type: 'door', doorStyle: 'ajar_wood' },
      {
        at: f === 0 ? 20.8 : 22.5,
        width: f === 0 ? 3.2 : 6.2,
        bottom: 0,
        top: 3.45,
        type: 'door',
        doorStyle: 'open',
      }, // East Stair (Flight A on GF, Flights A+B on 1F/2F!)
    ]);

    // Central block back-room divider walls (Z: -16 .. -9.5)
    for (const dx of [-19, -11.5, -3.5, 3.5, 11.5, 19]) {
      buildWallWithOpenings(root, collision, registry, `int_cb_f${f}_${dx}`, 'z', dx, -16, -9.5, by, fh, it, iMat, mats, []);
    }

    // Spine corridor south wall (Z = -6.5) — wide 8.6m opening cleanly around BOTH sides of Reception desk!
    buildWallWithOpenings(root, collision, registry, `int_sp_s_f${f}`, 'x', -6.5, -17.5, 17.5, by, fh, it, iMat, mats, [
      { at: 0, width: 8.6, bottom: 0, top: 2.95, type: 'door', doorStyle: 'open' },
      { at: -14.7, width: 1.5, bottom: 0, top: 2.4, type: 'door', doorStyle: 'open' },
      { at: 14.7, width: 1.5, bottom: 0, top: 2.4, type: 'door', doorStyle: 'open' },
    ]);

    // West Wing Corridor Walls (X = -20.5 and X = -17.5, Z = -6.5 .. +20)
    buildWallWithOpenings(root, collision, registry, `int_ww_o_f${f}`, 'z', -20.5, -6.5, 20, by, fh, it, iMat, mats, [
      { at: -2.2, width: 1.4, bottom: 0, top: 2.35, type: 'door', doorStyle: 'ajar_wood' },
      { at: 6.5, width: 1.4, bottom: 0, top: 2.35, type: 'door', doorStyle: 'ajar_wood' },
      { at: 15.5, width: 1.4, bottom: 0, top: 2.35, type: 'door', doorStyle: 'ajar_steel' },
    ]);
    buildWallWithOpenings(root, collision, registry, `int_ww_i_f${f}`, 'z', -17.5, -6.5, 20, by, fh, it, iMat, mats, [
      { at: -2.2, width: 1.4, bottom: 0, top: 2.35, type: 'door', doorStyle: 'ajar_wood' },
      { at: 6.5, width: 1.8, bottom: 0, top: 2.45, type: 'door', doorStyle: 'open' },
      { at: 15.5, width: 1.4, bottom: 0, top: 2.35, type: 'door', doorStyle: 'ajar_wood' },
    ]);

    // East Wing Corridor Walls (X = +17.5 and X = +20.5, Z = -6.5 .. +20)
    buildWallWithOpenings(root, collision, registry, `int_ew_i_f${f}`, 'z', 17.5, -6.5, 20, by, fh, it, iMat, mats, [
      { at: -2.2, width: 1.4, bottom: 0, top: 2.35, type: 'door', doorStyle: 'ajar_wood' },
      { at: 6.5, width: 1.8, bottom: 0, top: 2.45, type: 'door', doorStyle: f === 2 ? 'heavy_restricted' : 'open', lockedLabel: 'Quarantine Airlock (Restricted)' },
      { at: 15.5, width: 1.4, bottom: 0, top: 2.35, type: 'door', doorStyle: 'ajar_wood' },
    ]);
    buildWallWithOpenings(root, collision, registry, `int_ew_o_f${f}`, 'z', 20.5, -6.5, 20, by, fh, it, iMat, mats, [
      { at: -2.2, width: 1.6, bottom: 0, top: 2.45, type: 'door', doorStyle: 'ajar_steel' },
      { at: 6.5, width: 2.2, bottom: 0, top: 2.6, type: 'door', doorStyle: 'open' }, // Ambulance bay path
      { at: 15.5, width: 1.5, bottom: 0, top: 2.35, type: 'door', doorStyle: 'ajar_steel' },
    ]);

    // Cross dividers inside West & East wings at Z = +2.0 and Z = +11.0
    for (const dz of [2, 11]) {
      buildWallWithOpenings(root, collision, registry, `int_wd_o_f${f}_${dz}`, 'x', dz, -26, -20.5, by, fh, it, iMat, mats, []);
      buildWallWithOpenings(root, collision, registry, `int_wd_i_f${f}_${dz}`, 'x', dz, -17.5, -12, by, fh, it, iMat, mats, []);
      buildWallWithOpenings(root, collision, registry, `int_ed_i_f${f}_${dz}`, 'x', dz, 12, 17.5, by, fh, it, iMat, mats, []);
      buildWallWithOpenings(root, collision, registry, `int_ed_o_f${f}_${dz}`, 'x', dz, 20.5, 26, by, fh, it, iMat, mats, []);
    }

    // ---------------------------------------------------------
    // 5. Elevator Double Shaft & Half-Open Rusted Doors
    // ---------------------------------------------------------
    const shaftWall = new THREE.Mesh(new THREE.BoxGeometry(6.8, fh, 0.25), mats.extDarkConcrete);
    shaftWall.position.set(0, by + fh / 2, -12.4);
    root.add(shaftWall);
    collision.addSolidBox(`elev_wall_f${f}`, 0, by + fh / 2, -12.4, 6.8, fh, 0.3, 'wall', 'concrete');
    for (const ex of [-1.4, 1.4]) {
      // Elevator door frame + recessed dark cavity
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 0.14), mats.darkSteel);
      frame.position.set(ex, by + 1.15, -12.24);
      root.add(frame);
      const cav = new THREE.Mesh(new THREE.BoxGeometry(1.22, 2.15, 0.08), new THREE.MeshBasicMaterial({ color: '#050709' }));
      cav.position.set(ex, by + 1.08, -12.2);
      root.add(cav);
      // Left/right sliding leaves (one slightly pried open!)
      const lDoor = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.12, 0.05), mats.rustedDoor);
      lDoor.position.set(ex - (ex < 0 && f === 0 ? 0.44 : 0.3), by + 1.08, -12.16);
      root.add(lDoor);
      const rDoor = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.12, 0.05), mats.rustedDoor);
      rDoor.position.set(ex + 0.3, by + 1.08, -12.16);
      root.add(rDoor);
    }
  }

  // ---------------------------------------------------------
  // 6. Both Full-Height Switchback Stairwells (GF -> 1F -> 2F)
  // ---------------------------------------------------------
  buildStairwell(root, collision, 'west', -26, -19, -16, -9.5, mats);
  buildStairwell(root, collision, 'east', 19, 26, -16, -9.5, mats);

  // ---------------------------------------------------------
  // 7. Mixed-Damage Roof, Partial Collapse, Parapets & Penthouse
  // ---------------------------------------------------------
  const ry = HOSPITAL.roofTopY;
  const addRoofSlab = (x0: number, x1: number, z0: number, z1: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.36, z1 - z0), mats.roofSurface);
    m.position.set((x0 + x1) / 2, ry - 0.18, (z0 + z1) / 2);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
  };
  addRoofSlab(C.minX - 0.2, C.maxX + 0.2, C.minZ - 0.2, C.maxZ + 0.2);
  addRoofSlab(WW.minX - 0.2, WW.maxX + 0.2, WW.minZ - 0.2, WW.maxZ + 0.2);
  // East Wing roof with deliberate partial collapse opening over [14..23, 12..18]
  addRoofSlab(EW.minX - 0.2, EW.maxX + 0.2, EW.minZ - 0.2, 12.2);
  addRoofSlab(EW.minX - 0.2, EW.maxX + 0.2, 17.8, EW.maxZ + 0.2);
  addRoofSlab(EW.minX - 0.2, 14.2, 12.2, 17.8);
  addRoofSlab(22.8, EW.maxX + 0.2, 12.2, 17.8);

  // Broken collapsed roof chunks & exposed rusted rebar rods hanging into East Wing
  for (let i = 0; i < 6; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 5.2), mats.rustMetal);
    bar.position.set(14.8 + i * 1.4, ry - 0.55, 14.9);
    bar.rotation.x = 0.22 + (i % 2) * 0.18;
    root.add(bar);
  }
  const tiltSlab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.26, 2.8), mats.extConcrete);
  tiltSlab.position.set(19.0, ry - 1.15, 15.2);
  tiltSlab.rotation.set(0.32, 0.1, -0.25);
  root.add(tiltSlab);

  // Exterior perimeter parapet walls around entire U-shaped roofline
  const ph = 0.95;
  const addParapet = (x0: number, x1: number, z0: number, z1: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, ph, z1 - z0), mats.extDarkConcrete);
    m.position.set((x0 + x1) / 2, ry + ph / 2, (z0 + z1) / 2);
    m.castShadow = true;
    root.add(m);
  };
  addParapet(-26.2, 26.2, -16.2, -15.8);
  addParapet(-26.2, -25.8, -16.2, 20.2);
  addParapet(25.8, 26.2, -16.2, 20.2);
  addParapet(-26.2, -11.8, 19.8, 20.2);
  addParapet(11.8, 26.2, 19.8, 20.2);
  addParapet(-12.2, -11.8, -2.2, 20.2);
  addParapet(11.8, 12.2, -2.2, 20.2);
  addParapet(-12.2, 12.2, -2.2, -1.8);

  // Rooftop elevator machine penthouse
  const pent = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.2, 4.6), mats.extConcrete);
  pent.position.set(0, ry + 1.6, -13.8);
  pent.castShadow = true;
  root.add(pent);

  // Rusted cylindrical overhead water tanks + HVAC units
  for (const tx of [-17, -14.2]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.8, 12), mats.rustMetal);
    tank.position.set(tx, ry + 1.8, -10.5);
    tank.castShadow = true;
    root.add(tank);
  }
  const hvac = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 2.2), mats.darkSteel);
  hvac.position.set(17, ry + 0.7, -9.5);
  hvac.castShadow = true;
  root.add(hvac);

  // Overgrown rooftop moss/shrub clusters
  const rr = mulberry32(9912);
  for (let i = 0; i < 18; i++) {
    const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + rr() * 0.65, 0), mats.shrubFoliage);
    sh.scale.set(1.2, 0.55, 1.1);
    sh.position.set((rr() - 0.5) * 48, ry + 0.25, -15 + rr() * 11);
    root.add(sh);
  }

  // ---------------------------------------------------------
  // 8. Grand Main Entrance Portico, Pillars, Stairs & Hospital Signboard
  // ---------------------------------------------------------
  const porticoCanopy = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.65, 4.8), mats.extConcrete);
  porticoCanopy.position.set(0, 4.25, 0.4);
  porticoCanopy.castShadow = true;
  porticoCanopy.receiveShadow = true;
  root.add(porticoCanopy);

  // Four monumental brutalist concrete columns
  for (const px of [-5.0, -2.5, 2.5, 5.0]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.78, 4.2, 0.78), mats.extCream);
    col.position.set(px, 2.1, 2.2);
    col.castShadow = true;
    col.receiveShadow = true;
    root.add(col);
    collision.addSolidBox(`portico_col_${px}`, px, 2.1, 2.2, 0.82, 4.2, 0.82, 'wall', 'concrete');
  }

  // Wide damaged grand entrance stairs (y=0 -> y=0.6, flush with portico_landing at Z=0.72)
  for (let s = 0; s < 4; s++) {
    const stepH = (s + 1) * 0.15;
    const step = new THREE.Mesh(new THREE.BoxGeometry(10.6, stepH, 0.65), mats.extDarkConcrete);
    step.position.set(0, stepH / 2, 2.86 - s * 0.62);
    step.receiveShadow = true;
    root.add(step);
  }
  collision.addRamp({
    id: 'main_entrance_stairs',
    minX: -5.4,
    maxX: 5.4,
    minZ: 0.7,
    maxZ: 3.18,
    axis: 'z',
    yStart: 0.6,
    yEnd: 0,
    surface: 'concrete',
  });
  // Concrete landing under portico
  const pLanding = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.6, 2.8), mats.extDarkConcrete);
  pLanding.position.set(0, 0.3, -0.6);
  pLanding.receiveShadow = true;
  root.add(pLanding);
  collision.addFloorSlab('portico_landing', -5.7, 5.7, 0.6, 0.6, -2.1, 0.82, 'concrete');

  // Rusted Hospital Main Signboard mounted prominently on parapet edge facing South!
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(14.8, 3.2, 0.35), mats.rustMetal);
  signFrame.position.set(0, 14.3, -1.9);
  signFrame.rotation.z = -0.025; // slightly tilted/damaged after 50 years!
  root.add(signFrame);
  const signFace = new THREE.Mesh(new THREE.BoxGeometry(14.2, 2.8, 0.08), mats.signHospital);
  signFace.position.set(0, 14.3, -1.68);
  signFace.rotation.z = -0.025;
  root.add(signFace);

  // Also smaller weathered fascia sign directly above the portico canopy
  const pSign = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.35, 0.14), mats.signHospital);
  pSign.position.set(0, 5.05, 2.75);
  root.add(pSign);

  // ---------------------------------------------------------
  // 9. Separate Emergency Entrance & Ambulance Canopy (East Wing outer wall)
  // ---------------------------------------------------------
  const eCanopy = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.5, 7.6), mats.extDarkConcrete);
  eCanopy.position.set(29.4, 4.1, 6.5);
  eCanopy.castShadow = true;
  root.add(eCanopy);
  for (const ez of [3.2, 9.8]) {
    const eCol = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.1, 0.55), mats.rustMetal);
    eCol.position.set(32.2, 2.05, ez);
    eCol.castShadow = true;
    root.add(eCol);
    collision.addSolidBox(`emer_col_${ez}`, 32.2, 2.05, ez, 0.6, 4.1, 0.6, 'wall', 'metal');
  }
  // Emergency Signboard
  const emerSign = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 5.4), mats.signEmergency);
  emerSign.position.set(32.85, 4.45, 6.5);
  root.add(emerSign);
  // Flush concrete ambulance ramp descending smoothly from doorway (X=26.0, y=0.6) to driveway (X=30.2, y=0.0)
  const eRampSteps = 6;
  for (let s = 0; s < eRampSteps; s++) {
    const t = s / eRampSteps;
    const sh = 0.6 * (1 - t);
    const sx = 4.2 / eRampSteps;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.04, sh, 4.8), mats.floorConcrete);
    mesh.position.set(26.0 + sx * (s + 0.5), sh / 2, 6.5);
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  collision.addRamp({
    id: 'emergency_ramp',
    minX: 25.9,
    maxX: 30.2,
    minZ: 4.1,
    maxZ: 8.9,
    axis: 'x',
    yStart: 0.6,
    yEnd: 0,
    surface: 'concrete',
  });

  // Side Entrance Awnings (West & East Wing)
  const wAwn = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 2.8), mats.rustedDoor);
  wAwn.position.set(-27.2, 3.05, HOSPITAL.westSideEntrance.z);
  root.add(wAwn);
  const eAwn = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 2.8), mats.rustedDoor);
  eAwn.position.set(27.2, 3.05, HOSPITAL.eastSideEntrance.z);
  root.add(eAwn);

  // Courtyard-to-Wing concrete steps + flush walkable ramps (y=0.0 courtyard <-> y=0.6 Ground Floor!)
  for (const side of ['west', 'east'] as const) {
    const dir = side === 'west' ? 1 : -1;
    const doorX = side === 'west' ? -12.0 : 12.0;
    for (let s = 0; s < 4; s++) {
      const h = (s + 1) * 0.15;
      const sx = 0.42;
      const step = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.04, h, 2.5), mats.extDarkConcrete);
      step.position.set(doorX + dir * (1.5 - s * sx), h / 2, 6.5);
      step.receiveShadow = true;
      root.add(step);
    }
    collision.addRamp({
      id: `courtyard_${side}_ramp`,
      minX: side === 'west' ? -12.1 : 10.2,
      maxX: side === 'west' ? -10.2 : 12.1,
      minZ: 5.2,
      maxZ: 7.8,
      axis: 'x',
      yStart: side === 'west' ? 0.6 : 0.0,
      yEnd: side === 'west' ? 0.0 : 0.6,
      surface: 'concrete',
    });
  }

  // Interior Corridor Wayfinding Plaques (diegetic navigation signs — NO teleportation!)
  for (let f = 0; f < 3; f++) {
    const fy = HOSPITAL.floorY[f];
    const wSign = makeFloorSignMesh('← WEST STAIRS', f === 0 ? 'TO 1F / 2F  ·  LAB' : f === 1 ? 'GF / 2F  ·  WARDS' : 'DOWN TO 1F  ·  ICU');
    wSign.position.set(-16.5, fy + 2.8, -6.68);
    wSign.rotation.y = Math.PI;
    root.add(wSign);
    const eSign = makeFloorSignMesh('EAST STAIRS →', f === 0 ? 'TO 1F / 2F  ·  ER' : f === 1 ? 'GF / 2F  ·  ROOMS' : 'DOWN TO 1F  ·  OT');
    eSign.position.set(16.5, fy + 2.8, -6.68);
    eSign.rotation.y = Math.PI;
    root.add(eSign);
  }

  // Exterior creeping vines climbing corners & courtyard facade
  for (let i = 0; i < 16; i++) {
    const sideX = i % 2 === 0 ? -11.9 : 11.9;
    const vz = -1 + rr() * 19;
    const vh = 3 + rr() * 8.5;
    const vine = new THREE.Mesh(new THREE.BoxGeometry(0.14, vh, 0.9 + rr() * 0.8), mats.vine);
    vine.position.set(sideX, vh / 2, vz);
    root.add(vine);
  }

  // Rubble piles near portico & broken corners
  for (let i = 0; i < 10; i++) {
    const rx = (i % 2 === 0 ? -1 : 1) * (4.8 + rr() * 2.5);
    const rz = 2.6 + rr() * 2.2;
    const s = 0.25 + rr() * 0.4;
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mats.rubble);
    chunk.scale.set(1.4, 0.6, 1.1);
    chunk.position.set(rx, s * 0.28, rz);
    root.add(chunk);
  }

  // ---------------------------------------------------------
  // 10. Populate ALL Hospital Interior Rooms & Medical Props
  // ---------------------------------------------------------
  for (const room of HOSPITAL_ROOMS) {
    populateHospitalRoom(root, room, mats, collision, registry);
  }

  return root;
}
