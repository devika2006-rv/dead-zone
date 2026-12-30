import type { TeleportPreset } from '../../types/world';

/**
 * DEAD ZONE — Master World Layout & Coordinate System (Single Source of Truth)
 * Units: meters (1 unit = 1m). Right-handed Y-up. Ground level y = 0.0.
 */

export const WORLD = {
  size: 260,
  halfSize: 130,
  playBoundX: 112,
  playBoundZ: 112,
} as const;

export const HOSPITAL = {
  /** Base finished floor levels (FFL) */
  floorY: [0.6, 4.6, 8.6] as readonly [number, number, number],
  /** Slab thickness */
  slabThickness: 0.3,
  /** Floor-to-floor height */
  floorHeight: 4.0,
  /** Clear ceiling height */
  clearHeight: 3.7,
  /** Roof top surface Y */
  roofTopY: 12.6,
  /** Exterior parapet top Y */
  parapetTopY: 13.5,
  /** Exterior & structural wall thickness */
  extWallThick: 0.42,
  /** Interior partition wall thickness */
  intWallThick: 0.22,
  /** U-Shape outer footprints */
  central: { minX: -26, maxX: 26, minZ: -16, maxZ: -2 },
  westWing: { minX: -26, maxX: -12, minZ: -2, maxZ: 20 },
  eastWing: { minX: 12, maxX: 26, minZ: -2, maxZ: 20 },
  courtyard: { minX: -12, maxX: 12, minZ: -2, maxZ: 20 },
  /** Key corridor strips */
  spineCorridor: { minX: -19, maxX: 19, minZ: -9.5, maxZ: -6.5 },
  westCorridor: { minX: -20.5, maxX: -17.5, minZ: -6.5, maxZ: 20 },
  eastCorridor: { minX: 17.5, maxX: 20.5, minZ: -6.5, maxZ: 20 },
  /** Stairwells — full-height switchback stairs with punched floor slabs */
  westStair: { minX: -26, maxX: -19, minZ: -16, maxZ: -9.5 },
  eastStair: { minX: 19, maxX: 26, minZ: -16, maxZ: -9.5 },
  /** Central elevator lobby & double shaft */
  elevator: { minX: -3.5, maxX: 3.5, minZ: -16, maxZ: -9.5 },
  /** Entrances */
  mainEntrance: { x: 0, z: -2, width: 4.8 },
  emergencyEntrance: { x: 26, z: 6.5, width: 3.6 },
  westSideEntrance: { x: -26, z: 9.5, width: 1.8 },
  eastSideEntrance: { x: 26, z: 15.5, width: 1.8 },
} as const;

export const COMPOUND = {
  minX: -48,
  maxX: 48,
  minZ: -32,
  maxZ: 46,
  wallHeight: 2.8,
  mainGateX: { min: -7, max: 7 },
  emergencyGateX: { min: 28, max: 40 },
} as const;

export const ROADS = {
  /** Wide main road East-West in front of hospital */
  mainRoad: { minX: -120, maxX: 120, minZ: 48, maxZ: 62 },
  /** Approach road running straight South from main road */
  approachRoad: { minX: -7, maxX: 7, minZ: 62, maxZ: 120 },
  /** Interconnected town South street */
  southStreet: { minX: -98, maxX: 98, minZ: 82, maxZ: 94 },
  /** West & East north-south avenues */
  westStreet: { minX: -66, maxX: -54, minZ: -40, maxZ: 110 },
  eastStreet: { minX: 54, maxX: 66, minZ: -40, maxZ: 110 },
  /** Ambulance driveway loop on east side of hospital */
  ambulanceDrive: { minX: 28, maxX: 42, minZ: 0, maxZ: 48 },
} as const;

export const TOWN_BUILDINGS = {
  grocery1: { id: 'grocery1', name: 'Corner Grocery Shop', minX: -48, maxX: -30, minZ: 64, maxZ: 79, height: 4.8 },
  grocery2: { id: 'grocery2', name: 'Provision Mart', minX: -27, maxX: -11, minZ: 64, maxZ: 79, height: 4.5 },
  police: { id: 'police', name: 'Police Station — Precinct 4', minX: 11, maxX: 44, minZ: 64, maxZ: 80, height: 5.4 },
  petrolCanopy: { id: 'petrol_canopy', minX: -92, maxX: -70, minZ: 42, maxZ: 60 },
  petrolBuilding: { id: 'petrol_station', name: 'FuelCo Petrol Station & Garage', minX: -92, maxX: -70, minZ: 63, maxZ: 79, height: 4.6 },
} as const;

export const PLAYER = {
  eyeHeight: 1.65,
  crouchEyeHeight: 1.04,
  crawlEyeHeight: 0.44,
  sitFloorEyeHeight: 0.78,
  sitChairEyeHeight: 1.14,
  radius: 0.34,
  height: 1.78,
  crouchHeight: 1.16,
  crawlHeight: 0.56,
  sitHeight: 1.24,
  walkSpeed: 4.2,
  fastSpeed: 7.2,
  crouchSpeed: 2.25,
  crawlSpeed: 1.15,
  jumpVelocity: 6.4,
  gravity: 21.0,
  stepUpHeight: 0.52,
  /** Starting spawn facing the U-shaped hospital across the road & compound gate */
  spawn: {
    position: [0, 1.65, 42] as [number, number, number],
    yaw: 0,
    pitch: 0.08,
  },
} as const;

/**
 * Curated inspection & QA teleport presets spanning every major zone, floor, and overview.
 */
export const TELEPORT_PRESETS: TeleportPreset[] = [
  // Exterior
  {
    id: 'front_approach',
    label: 'Hospital Front Gate',
    group: 'Exterior',
    position: [0, 1.65, 42],
    yaw: 0,
    pitch: 0.08,
  },
  {
    id: 'courtyard_center',
    label: 'Central Courtyard',
    group: 'Exterior',
    position: [0, 1.65, 13],
    yaw: 0,
    pitch: 0.1,
  },
  {
    id: 'parking_lot',
    label: 'Parking Area',
    group: 'Exterior',
    position: [-26, 1.65, 36],
    yaw: -0.45,
    pitch: 0.04,
  },
  {
    id: 'emergency_bay',
    label: 'Emergency Entrance',
    group: 'Exterior',
    position: [36, 1.65, 18],
    yaw: 0.65,
    pitch: 0.06,
  },
  {
    id: 'west_side_door',
    label: 'West Wing Side Door',
    group: 'Exterior',
    position: [-34, 1.65, 10],
    yaw: -Math.PI / 2,
    pitch: 0.04,
  },

  // Ground Floor
  {
    id: 'gf_reception',
    label: 'Reception & Lobby',
    group: 'Ground Floor',
    position: [0, 0.6 + 1.65, -3.5],
    yaw: 0,
    pitch: -0.02,
  },
  {
    id: 'gf_emergency',
    label: 'Emergency Dept',
    group: 'Ground Floor',
    position: [23.2, 0.6 + 1.65, 6.5],
    yaw: 0,
    pitch: -0.03,
  },
  {
    id: 'gf_pharmacy',
    label: 'Pharmacy',
    group: 'Ground Floor',
    position: [-7.5, 0.6 + 1.65, -10.5],
    yaw: 0,
    pitch: -0.04,
  },
  {
    id: 'gf_lab',
    label: 'Laboratory',
    group: 'Ground Floor',
    position: [-15.2, 0.6 + 1.65, -10.5],
    yaw: 0,
    pitch: -0.03,
  },
  {
    id: 'gf_xray',
    label: 'X-Ray Room',
    group: 'Ground Floor',
    position: [7.5, 0.6 + 1.65, -10.5],
    yaw: 0,
    pitch: -0.03,
  },
  {
    id: 'gf_west_stair',
    label: 'West Stairwell (GF)',
    group: 'Ground Floor',
    position: [-19.5, 0.6 + 1.65, -8.0],
    yaw: Math.PI / 2,
    pitch: 0.05,
  },

  // First Floor
  {
    id: 'ff_nurse',
    label: 'Nurse Station',
    group: 'First Floor',
    position: [0, 4.6 + 1.65, -7.8],
    yaw: Math.PI,
    pitch: -0.03,
  },
  {
    id: 'ff_ward',
    label: 'General Ward A',
    group: 'First Floor',
    position: [-19.0, 4.6 + 1.65, -1.5],
    yaw: Math.PI / 2,
    pitch: -0.04,
  },
  {
    id: 'ff_doctor',
    label: 'Doctor Room 1',
    group: 'First Floor',
    position: [-15.2, 4.6 + 1.65, -10.5],
    yaw: 0,
    pitch: -0.04,
  },
  {
    id: 'ff_bath',
    label: 'Bathroom (Central)',
    group: 'First Floor',
    position: [15.2, 4.6 + 1.65, -10.5],
    yaw: 0,
    pitch: -0.04,
  },

  // Second Floor
  {
    id: 'sf_icu',
    label: 'ICU Ward A',
    group: 'Second Floor',
    position: [-23.2, 8.6 + 1.65, 0.5],
    yaw: 0,
    pitch: -0.04,
  },
  {
    id: 'sf_ot1',
    label: 'Operating Theatre 1',
    group: 'Second Floor',
    position: [23.2, 8.6 + 1.65, -1.0],
    yaw: Math.PI,
    pitch: -0.05,
  },
  {
    id: 'sf_restricted',
    label: 'Restricted Area',
    group: 'Second Floor',
    position: [-7.5, 8.6 + 1.65, -7.8],
    yaw: 0,
    pitch: 0.02,
  },
  {
    id: 'sf_staff',
    label: 'Staff Lounge & Lockers',
    group: 'Second Floor',
    position: [0, 8.6 + 1.65, -7.5],
    yaw: Math.PI,
    pitch: -0.04,
  },

  // Town
  {
    id: 'town_main_road',
    label: 'Main Town Road',
    group: 'Town',
    position: [-8, 1.65, 55],
    yaw: Math.PI / 2,
    pitch: 0.02,
  },
  {
    id: 'town_grocery',
    label: 'Grocery Shop 1',
    group: 'Town',
    position: [-39, 1.65, 62],
    yaw: Math.PI,
    pitch: -0.02,
  },
  {
    id: 'town_police',
    label: 'Police Station',
    group: 'Town',
    position: [27, 1.65, 61],
    yaw: Math.PI,
    pitch: 0.02,
  },
  {
    id: 'town_petrol',
    label: 'Petrol Station',
    group: 'Town',
    position: [-65, 1.65, 54],
    yaw: Math.PI / 2,
    pitch: 0.03,
  },
  {
    id: 'town_barricade',
    label: 'South Quarantine Gate',
    group: 'Town',
    position: [0, 1.65, 86],
    yaw: Math.PI,
    pitch: 0.02,
  },

  // Overview QA Views (freeCam = ignores gravity)
  {
    id: 'overview_aerial',
    label: 'Aerial U-Shape Overview',
    group: 'Overview',
    position: [-38, 36, 52],
    yaw: -0.62,
    pitch: -0.48,
    freeCam: true,
  },
  {
    id: 'overview_town',
    label: 'Aerial Town & Forest',
    group: 'Overview',
    position: [65, 48, 92],
    yaw: 0.65,
    pitch: -0.42,
    freeCam: true,
  },
  {
    id: 'overview_rear',
    label: 'Hospital Rear & Roof',
    group: 'Overview',
    position: [38, 28, -44],
    yaw: 2.38,
    pitch: -0.42,
    freeCam: true,
  },
];
