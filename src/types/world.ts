export type SurfaceMaterial =
  | 'concrete'
  | 'tile'
  | 'asphalt'
  | 'grass'
  | 'dirt'
  | 'wood'
  | 'metal'
  | 'rubble';

export type AcousticZoneType = 'exterior' | 'courtyard' | 'hospital' | 'town_interior';

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  category:
    | 'wall'
    | 'floor'
    | 'roof'
    | 'furniture'
    | 'vehicle'
    | 'tree'
    | 'barrier'
    | 'door_locked'
    | 'building';
  surface?: SurfaceMaterial;
  /** If true, blocks vertical grounding/floor support only, not horizontal sweep. */
  walkableOnly?: boolean;
}

export interface WalkableRamp {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Axis along which elevation changes */
  axis: 'x' | 'z';
  /** Height at min coordinate of axis */
  yStart: number;
  /** Height at max coordinate of axis */
  yEnd: number;
  surface: SurfaceMaterial;
}

export interface ZoneBox {
  id: string;
  name: string;
  floor: number | null; // null for exterior
  wing?: 'central' | 'west' | 'east' | 'exterior' | 'town';
  acoustic: AcousticZoneType;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export type AnchorCategory =
  | 'locked_door'
  | 'loot_medical'
  | 'loot_vehicle'
  | 'loot_supply'
  | 'key_item'
  | 'access_card'
  | 'fuel'
  | 'police_gear'
  | 'document'
  | 'clue';

export interface InteractionAnchor {
  id: string;
  category: AnchorCategory;
  label: string;
  position: [number, number, number];
  floor: number | null;
  roomId: string;
  requiresItemTag?: string; // future key/card system hook
}

export interface TeleportPreset {
  id: string;
  label: string;
  group: 'Exterior' | 'Ground Floor' | 'First Floor' | 'Second Floor' | 'Town' | 'Overview';
  position: [number, number, number]; // eye position
  yaw: number; // radians, 0 faces -Z
  pitch: number; // radians
  /** Optional free-camera elevated view for QA inspection */
  freeCam?: boolean;
}

export type MovementState =
  | 'IDLE'
  | 'WALKING'
  | 'RUNNING'
  | 'JUMPING'
  | 'FALLING'
  | 'CROUCHING'
  | 'CRAWLING'
  | 'SITTING';

export interface SeatPoint {
  id: string;
  label: string;
  x: number;
  y: number; // floor height beneath seat
  z: number;
  seatEyeY: number; // eye height when seated
  material: 'wood' | 'metal';
}

export interface PlayerTelemetry {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  floor: number | null;
  zoneName: string;
  acoustic: AcousticZoneType;
  surface: SurfaceMaterial;
  grounded: boolean;
  locked: boolean;
  state: MovementState;
  nearSeatLabel: string | null;
  headroomBlocked: boolean;
  flashlightOn: boolean;
}

export type WindowState = 'intact_dirty' | 'cracked' | 'broken' | 'empty' | 'grilled' | 'boarded';

export type RoomKind =
  | 'reception'
  | 'lobby'
  | 'emergency'
  | 'op_consult'
  | 'pharmacy'
  | 'waiting'
  | 'laboratory'
  | 'xray'
  | 'xray_control'
  | 'general_ward'
  | 'private_room'
  | 'nurse_station'
  | 'doctor_room'
  | 'medical_storage'
  | 'bathroom'
  | 'icu'
  | 'icu_control'
  | 'operating_theatre'
  | 'sterilization'
  | 'recovery'
  | 'equipment_room'
  | 'staff_room'
  | 'locker_room'
  | 'restricted'
  | 'corridor'
  | 'stairwell'
  | 'elevator_lobby'
  | 'side_vestibule';

export interface HospitalRoomDef {
  id: string;
  name: string;
  floor: 0 | 1 | 2;
  wing: 'central' | 'west' | 'east';
  kind: RoomKind;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** 0 = mild wear, 1 = moderate abandonment, 2 = heavy decay */
  decay: 0 | 1 | 2;
}

export interface DoorOpening {
  wall: 'north' | 'south' | 'east' | 'west';
  /** Center position along the wall */
  at: number;
  width: number;
  height?: number;
  style?: 'open' | 'ajar_wood' | 'ajar_steel' | 'heavy_restricted' | 'double_glass' | 'double_metal' | 'locked_metal';
  lockedTag?: string;
  signLabel?: string;
}

export interface WindowOpening {
  wall: 'north' | 'south' | 'east' | 'west';
  at: number;
  width: number;
  sill?: number;
  height?: number;
  state: WindowState;
}
