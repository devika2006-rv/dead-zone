import type { ColliderBox, SeatPoint, SurfaceMaterial, WalkableRamp } from '../../types/world';
import { PLAYER, WORLD } from '../config/layout';

const CELL_SIZE = 12;

function cellKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

/**
 * High-performance spatial-hashed AABB + Ramp collision world.
 * Only inspects colliders inside the player's neighboring 12m grid cells
 * (~5–15 boxes instead of 1000+ every frame).
 *
 * Also supports:
 * - Ceiling height queries (prevents standing/jumping through overhead slabs/beams)
 * - Headroom checks (for crouch/crawl/sit -> stand transitions)
 * - Proximity seat anchors (chairs, benches, beds) for realistic sitting
 */
export class CollisionWorld {
  public readonly boxes: ColliderBox[] = [];
  public readonly ramps: WalkableRamp[] = [];
  public readonly seats: SeatPoint[] = [];
  private solidBoxes: ColliderBox[] = [];
  private floorBoxes: ColliderBox[] = [];
  private solidGrid = new Map<string, ColliderBox[]>();
  private floorGrid = new Map<string, ColliderBox[]>();
  private queryStamp = 0;

  public clear(): void {
    this.boxes.length = 0;
    this.ramps.length = 0;
    this.seats.length = 0;
    this.solidBoxes.length = 0;
    this.floorBoxes.length = 0;
    this.solidGrid.clear();
    this.floorGrid.clear();
  }

  private indexBox(grid: Map<string, ColliderBox[]>, b: ColliderBox): void {
    const x0 = Math.floor(b.minX / CELL_SIZE);
    const x1 = Math.floor(b.maxX / CELL_SIZE);
    const z0 = Math.floor(b.minZ / CELL_SIZE);
    const z1 = Math.floor(b.maxZ / CELL_SIZE);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = cellKey(cx, cz);
        let arr = grid.get(k);
        if (!arr) {
          arr = [];
          grid.set(k, arr);
        }
        arr.push(b);
      }
    }
  }

  public addBox(box: ColliderBox): void {
    this.boxes.push(box);
    if (box.walkableOnly || box.category === 'floor' || box.category === 'roof') {
      this.floorBoxes.push(box);
      this.indexBox(this.floorGrid, box);
    } else {
      this.solidBoxes.push(box);
      this.indexBox(this.solidGrid, box);
    }
  }

  public addSolidBox(
    id: string,
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    category: ColliderBox['category'] = 'wall',
    surface: SurfaceMaterial = 'concrete'
  ): void {
    this.addBox({
      id,
      minX: cx - sx / 2,
      maxX: cx + sx / 2,
      minY: cy - sy / 2,
      maxY: cy + sy / 2,
      minZ: cz - sz / 2,
      maxZ: cz + sz / 2,
      category,
      surface,
    });
  }

  public addFloorSlab(
    id: string,
    minX: number,
    maxX: number,
    topY: number,
    thickness: number,
    minZ: number,
    maxZ: number,
    surface: SurfaceMaterial = 'tile'
  ): void {
    this.addBox({
      id,
      minX,
      maxX,
      minY: topY - thickness,
      maxY: topY,
      minZ,
      maxZ,
      category: 'floor',
      surface,
      walkableOnly: true,
    });
  }

  public addRamp(ramp: WalkableRamp): void {
    this.ramps.push(ramp);
  }

  public addSeat(seat: SeatPoint): void {
    this.seats.push(seat);
  }

  /** Finds nearest chair/bench/bed seat within `maxDist` meters on the same floor level. */
  public findNearbySeat(x: number, feetY: number, z: number, maxDist = 1.9): SeatPoint | null {
    let best: SeatPoint | null = null;
    let bestD2 = maxDist * maxDist;
    for (let i = 0; i < this.seats.length; i++) {
      const s = this.seats[i];
      if (Math.abs(s.y - feetY) > 0.65) continue;
      const dx = s.x - x;
      const dz = s.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = s;
      }
    }
    return best;
  }

  /** Returns lowest overhead slab/solid bottom strictly above `feetY + 0.35`. */
  public getCeilingHeight(x: number, z: number, feetY: number, radius = PLAYER.radius * 0.7): number {
    let minCeil = Infinity;
    const minCheck = feetY + 0.45;
    const cx0 = Math.floor((x - radius) / CELL_SIZE);
    const cx1 = Math.floor((x + radius) / CELL_SIZE);
    const cz0 = Math.floor((z - radius) / CELL_SIZE);
    const cz1 = Math.floor((z + radius) / CELL_SIZE);

    const checkList = (arr: ColliderBox[] | undefined) => {
      if (!arr) return;
      for (let i = 0; i < arr.length; i++) {
        const b = arr[i];
        if (b.minY < minCheck) continue;
        if (
          x + radius > b.minX &&
          x - radius < b.maxX &&
          z + radius > b.minZ &&
          z - radius < b.maxZ
        ) {
          if (b.minY < minCeil) minCeil = b.minY;
        }
      }
    };

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const k = cellKey(cx, cz);
        checkList(this.floorGrid.get(k));
        checkList(this.solidGrid.get(k));
      }
    }
    return minCeil;
  }

  /** Checks whether standing/rising to `targetHeight` clears overhead obstacles. */
  public hasHeadroom(x: number, z: number, feetY: number, targetHeight: number): boolean {
    const ceilY = this.getCeilingHeight(x, z, feetY);
    return ceilY >= feetY + targetHeight + 0.04;
  }

  /**
   * Fast spatial-hashed line-of-sight check between two 3D points.
   * Blocks bullets and melee attacks on solid walls, pillars, closed doors, and vehicles.
   */
  public hasLineOfSight(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number
  ): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.2) return true;
    const steps = Math.max(1, Math.ceil(dist / 0.35));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x0 + dx * t;
      const py = y0 + dy * t;
      const pz = z0 + dz * t;
      const arr = this.solidGrid.get(cellKey(Math.floor(px / CELL_SIZE), Math.floor(pz / CELL_SIZE)));
      if (!arr) continue;
      for (let j = 0; j < arr.length; j++) {
        const b = arr[j];
        if (b.category === 'furniture') continue;
        if (
          px >= b.minX &&
          px <= b.maxX &&
          py >= b.minY &&
          py <= b.maxY &&
          pz >= b.minZ &&
          pz <= b.maxZ
        ) {
          return false;
        }
      }
    }
    return true;
  }

  /**
   * Computes highest walkable ground height directly under (x, z)
   * reachable from `feetY` within `stepUp`.
   */
  public getGroundHeight(
    x: number,
    z: number,
    feetY: number,
    stepUp: number = PLAYER.stepUpHeight
  ): { y: number; surface: SurfaceMaterial } {
    let bestY = 0;
    let bestSurface: SurfaceMaterial = 'dirt';
    const maxReachable = feetY + stepUp;

    const k = cellKey(Math.floor(x / CELL_SIZE), Math.floor(z / CELL_SIZE));
    const nearbyFloors = this.floorGrid.get(k);
    if (nearbyFloors) {
      for (let i = 0; i < nearbyFloors.length; i++) {
        const b = nearbyFloors[i];
        if (x >= b.minX - 0.08 && x <= b.maxX + 0.08 && z >= b.minZ - 0.08 && z <= b.maxZ + 0.08) {
          if (b.maxY <= maxReachable && b.maxY > bestY) {
            bestY = b.maxY;
            bestSurface = b.surface ?? 'concrete';
          }
        }
      }
    }

    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      if (x >= r.minX - 0.1 && x <= r.maxX + 0.1 && z >= r.minZ - 0.1 && z <= r.maxZ + 0.1) {
        let t = r.axis === 'x'
          ? (x - r.minX) / Math.max(0.001, r.maxX - r.minX)
          : (z - r.minZ) / Math.max(0.001, r.maxZ - r.minZ);
        t = Math.max(0, Math.min(1, t));
        const ry = r.yStart + (r.yEnd - r.yStart) * t;
        if (ry <= maxReachable + 0.2 && ry > bestY) {
          bestY = ry;
          bestSurface = r.surface;
        }
      }
    }

    return { y: bestY, surface: bestSurface };
  }

  /**
   * Resolves horizontal player circle against nearby spatial-hashed solid AABBs.
   * Respects dynamic capsule `playerHeight` (standing, crouching, crawling, sitting).
   */
  public resolveHorizontal(
    x: number,
    z: number,
    feetY: number,
    radius: number = PLAYER.radius,
    playerHeight: number = PLAYER.height
  ): { x: number; z: number } {
    let px = Math.max(-WORLD.playBoundX, Math.min(WORLD.playBoundX, x));
    let pz = Math.max(-WORLD.playBoundZ, Math.min(WORLD.playBoundZ, z));

    const feetCheck = feetY + PLAYER.stepUpHeight * 0.6;
    const headCheck = feetY + playerHeight - 0.06;
    const candidates: ColliderBox[] = [];
    const seen = new Set<string>();

    const cx0 = Math.floor((px - radius - 0.5) / CELL_SIZE);
    const cx1 = Math.floor((px + radius + 0.5) / CELL_SIZE);
    const cz0 = Math.floor((pz - radius - 0.5) / CELL_SIZE);
    const cz1 = Math.floor((pz + radius + 0.5) / CELL_SIZE);
    this.queryStamp++;

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const arr = this.solidGrid.get(cellKey(cx, cz));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const b = arr[i];
          if (!seen.has(b.id)) {
            seen.add(b.id);
            candidates.push(b);
          }
        }
      }
    }

    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < candidates.length; i++) {
        const b = candidates[i];
        if (b.maxY <= feetCheck || b.minY >= headCheck) continue;

        const closestX = Math.max(b.minX, Math.min(px, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(pz, b.maxZ));
        const dx = px - closestX;
        const dz = pz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq >= radius * radius) continue;

        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          px += (dx / dist) * overlap;
          pz += (dz / dist) * overlap;
        } else {
          const penLeft = px - b.minX;
          const penRight = b.maxX - px;
          const penBack = pz - b.minZ;
          const penFront = b.maxZ - pz;
          const minPen = Math.min(penLeft, penRight, penBack, penFront);
          if (minPen === penLeft) px = b.minX - radius;
          else if (minPen === penRight) px = b.maxX + radius;
          else if (minPen === penBack) pz = b.minZ - radius;
          else pz = b.maxZ + radius;
        }
      }
    }

    return { x: px, z: pz };
  }
}
