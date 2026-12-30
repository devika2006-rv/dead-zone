import * as THREE from 'three';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { WorldRegistry } from '../collision/WorldRegistry';
import type { MaterialLibrary } from '../materials/materialLibrary';
import { HOSPITAL } from '../config/layout';

/**
 * Environmental survival prop placements & 50-year abandonment storytelling props.
 * Strictly visual environmental props & metadata anchors — NO functional pickup/inventory mechanics.
 */
export function buildSurvivalProps(
  mats: MaterialLibrary,
  collision: CollisionWorld,
  registry: WorldRegistry
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'SurvivalEnvironmentProps';

  const addCrate = (id: string, x: number, y: number, z: number, ry: number, label: string, roomId: string) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.72), mats.woodDark);
    c.position.set(x, y + 0.36, z);
    c.rotation.y = ry;
    c.castShadow = true;
    root.add(c);
    // Strapping bands
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.97, 0.08, 0.74), mats.rustMetal);
    band.position.set(x, y + 0.36, z);
    band.rotation.y = ry;
    root.add(band);
    collision.addSolidBox(id, x, y + 0.36, z, 0.95, 0.72, 0.72, 'furniture', 'wood');
    registry.addAnchor({
      id: `anchor_${id}`,
      category: 'loot_supply',
      label,
      position: [x, y + 0.75, z],
      floor: y > 7 ? 2 : y > 3 ? 1 : y > 0.3 ? 0 : null,
      roomId,
    });
  };

  const addFirstAidBox = (id: string, x: number, y: number, z: number, ry: number, floor: number | null, roomId: string) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.16), mats.ambulanceWhite);
    g.add(box);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.18), mats.ambulanceRed);
    g.add(ch);
    const cv = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.18), mats.ambulanceRed);
    g.add(cv);
    root.add(g);
    registry.addAnchor({
      id: `anchor_${id}`,
      category: 'loot_medical',
      label: 'First-Aid Wall Cabinet',
      position: [x, y, z],
      floor,
      roomId,
    });
  };

  const addWheelchair = (x: number, y: number, z: number, ry: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.rotation.z = 0.06;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.46), mats.darkSteel);
    seat.position.y = 0.48;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.05), mats.fabricBed);
    back.position.set(0, 0.72, -0.22);
    g.add(back);
    for (const wx of [-0.29, 0.29]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12), mats.rubberTire);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(wx, 0.32, -0.05);
      g.add(wh);
    }
    root.add(g);
  };

  const addJerrycan = (id: string, x: number, y: number, z: number, ry: number) => {
    const can = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.34), mats.ambulanceRed);
    can.position.set(x, y + 0.21, z);
    can.rotation.y = ry;
    can.castShadow = true;
    root.add(can);
    registry.addAnchor({
      id: `anchor_${id}`,
      category: 'fuel',
      label: 'Fuel Jerrycan',
      position: [x, y + 0.3, z],
      floor: null,
      roomId: 'exterior_fuel',
    });
  };

  // First-aid cabinets mounted logically along corridors on all 3 floors
  addFirstAidBox('fa_gf_main', -5.5, HOSPITAL.floorY[0] + 1.45, -6.32, 0, 0, 'gf_reception');
  addFirstAidBox('fa_gf_emer', 20.66, HOSPITAL.floorY[0] + 1.45, 5.2, Math.PI / 2, 0, 'gf_emer_triage');
  addFirstAidBox('fa_ff_nurse', 6.2, HOSPITAL.floorY[1] + 1.45, -6.32, 0, 1, 'ff_nurse');
  addFirstAidBox('fa_sf_icu', -17.66, HOSPITAL.floorY[2] + 1.45, -1.2, -Math.PI / 2, 2, 'sf_icu_ctrl');

  // Abandoned wheelchairs in corridors & outside courtyard
  addWheelchair(-14.5, HOSPITAL.floorY[0], -7.4, 0.45);
  addWheelchair(18.6, HOSPITAL.floorY[1], 8.2, -0.75);
  addWheelchair(18.9, HOSPITAL.floorY[2], 3.4, 1.9);
  addWheelchair(-9.2, 0, 17.5, -0.5);

  // Overturned stretcher outside Emergency Entrance ambulance bay
  const gurney = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 1.95), mats.rustMetal);
  gurney.position.set(29.8, 0.72, 9.8);
  gurney.rotation.set(0.08, 0.55, 0.16);
  gurney.castShadow = true;
  root.add(gurney);

  // Hidden supply crates in secluded storage areas & rear yard
  addCrate('crate_hosp_rear', -16.5, 0, -21.0, 0.2, 'Secluded Rear Supply Crate', 'exterior_rear');
  addCrate('crate_emer_corner', 24.4, HOSPITAL.floorY[0], 18.2, -0.3, 'Emergency Storage Crate', 'gf_east_side_vest');
  addCrate('crate_petrol_side', -89.5, 0, 74.5, 0.12, 'Garage Supply Crate', 'petrol_station');
  addCrate('crate_police_alley', 45.8, 0, 74.2, 0.4, 'Police Alley Crate', 'exterior_town');

  // Fuel jerrycans near Petrol Station pumps & garage
  addJerrycan('fuel_pump1', -80.4, 0.14, 48.0, 0.3);
  addJerrycan('fuel_pump2', -81.8, 0.14, 51.2, -0.5);
  addJerrycan('fuel_garage', -87.0, 0.16, 72.5, 0.1);

  // Collapsed plaster ceiling tiles scattered along hospital spine corridors
  for (let f = 0; f < 3; f++) {
    const fy = HOSPITAL.floorY[f];
    for (let i = 0; i < 6; i++) {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.58), mats.intCeiling);
      tile.position.set(-14 + i * 5.2, fy + 0.025, -8.0 + (i % 2 === 0 ? 0.55 : -0.55));
      tile.rotation.y = i * 0.7;
      root.add(tile);
    }
  }

  // Quarantine warning sign outside Hospital Main Gate
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6), mats.rustMetal);
  post.position.set(8.6, 1.15, 47.4);
  root.add(post);
  const wSign = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 0.06), mats.signQuarantine);
  wSign.position.set(8.6, 2.15, 47.45);
  wSign.rotation.z = -0.06;
  root.add(wSign);

  // Sidewalk trash bins, rusted traffic cones & abandoned oil drums framing roads (clear of walk routes!)
  for (const [bx, bz] of [
    [-12, 46.8],
    [12, 46.8],
    [-29, 63.1],
    [9, 63.1],
    [46, 63.1],
  ]) {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.88, 8), mats.rustMetal);
    bin.position.set(bx, 0.48, bz);
    bin.castShadow = true;
    root.add(bin);
  }
  for (const [cx, cz] of [
    [29.5, 44.5],
    [38.5, 44.5],
    [-11.2, 50.2],
    [11.5, 59.5],
  ]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.62, 6), mats.ambulanceRed);
    cone.position.set(cx, 0.31, cz);
    cone.rotation.z = cx > 20 ? 0.08 : -0.1;
    root.add(cone);
  }
  // Stacked weathered spare tyres beside hospital parking wall
  for (let i = 0; i < 3; i++) {
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.13, 8, 12), mats.rubberTire);
    tyre.rotation.x = Math.PI / 2;
    tyre.position.set(-44.5, 0.14 + i * 0.25, 42.5);
    root.add(tyre);
  }
  // Fallen tree branches along compound edges
  for (let i = 0; i < 8; i++) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 2.2 + (i % 3) * 0.8, 5), mats.bark);
    br.rotation.z = Math.PI / 2;
    br.rotation.y = i * 0.8;
    br.position.set(-42 + i * 11, 0.08, i % 2 === 0 ? 44.8 : -29.0);
    root.add(br);
  }

  return root;
}
