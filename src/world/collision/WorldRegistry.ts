import type { AcousticZoneType, InteractionAnchor, ZoneBox } from '../../types/world';

/**
 * Spatial registry for rooms, zones, acoustics, and future gameplay anchors
 * (locked doors, loot spots, clues, documents, access cards, keys, fuel).
 *
 * Strictly world-building metadata — NO functional inventory or collection logic.
 */
export class WorldRegistry {
  public readonly zones: ZoneBox[] = [];
  public readonly anchors: InteractionAnchor[] = [];

  public clear(): void {
    this.zones.length = 0;
    this.anchors.length = 0;
  }

  public addZone(zone: ZoneBox): void {
    this.zones.push(zone);
  }

  public addAnchor(anchor: InteractionAnchor): void {
    this.anchors.push(anchor);
  }

  /** Returns the most specific zone containing (x, y, z). */
  public queryZone(
    x: number,
    y: number,
    z: number
  ): { name: string; floor: number | null; acoustic: AcousticZoneType } {
    // Prefer smallest-volume matching zone so rooms override broad wing/exterior zones
    let best: ZoneBox | null = null;
    let bestVol = Infinity;

    for (let i = 0; i < this.zones.length; i++) {
      const zn = this.zones[i];
      if (
        x >= zn.minX &&
        x <= zn.maxX &&
        y >= zn.minY &&
        y <= zn.maxY &&
        z >= zn.minZ &&
        z <= zn.maxZ
      ) {
        const vol = (zn.maxX - zn.minX) * (zn.maxY - zn.minY) * (zn.maxZ - zn.minZ);
        if (vol < bestVol) {
          bestVol = vol;
          best = zn;
        }
      }
    }

    if (best) {
      return { name: best.name, floor: best.floor, acoustic: best.acoustic };
    }

    // Fallback region labeling
    if (z > 46 && z < 64) return { name: 'Main Road — Hospital Ave', floor: null, acoustic: 'exterior' };
    if (Math.abs(x) > 54 || z < -34 || z > 94) {
      return { name: 'Surrounding Forest', floor: null, acoustic: 'exterior' };
    }
    return { name: 'Hospital Grounds', floor: null, acoustic: 'exterior' };
  }
}
