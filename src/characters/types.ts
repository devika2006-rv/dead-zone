export type Gender = 'male' | 'female';

export type HairStyle =
  | 'bob'
  | 'crop_beard'
  | 'ponytail'
  | 'buzz_mustache'
  | 'asymmetric'
  | 'curly_short';

export interface FaceTraits {
  jawWidth: number;      // 0.85 – 1.15
  cheekboneWidth: number;// 0.90 – 1.12
  noseScale: number;     // 0.80 – 1.25
  browThickness: number; // 0.80 – 1.35
  browAngle: number;     // -0.18 – 0.18 (serious vs inquisitive)
  lipColor: string;
  hasStubble?: boolean;
  hasGlasses?: boolean;
  scarSide?: 'left' | 'right' | 'none';
}

export type AccessoryKind =
  | 'none'
  | 'stethoscope'
  | 'camera'
  | 'badge'
  | 'satchel'
  | 'headset'
  | 'scarf'
  | 'goggles';

export type BackpackKind = 'none' | 'satchel' | 'field_pack' | 'tactical_rucksack';

export interface CharacterCustomization {
  jacketColor: string;
  shirtColor: string;
  trousersColor: string;
  shoesColor: string;
  gloveColor: string;
  backpack: BackpackKind;
  accessory: AccessoryKind;
}

export interface CustomizationOption {
  id: string;
  label: string;
  value: string;
}

export type SkillKey = 'strength' | 'stamina' | 'shooting' | 'medical' | 'stealth';

export interface CharacterSkills {
  strength: number; // 1–100
  stamina: number;
  shooting: number;
  medical: number;
  stealth: number;
}

export interface BodyInjuries {
  head: number; // 0 = ruined, 100 = healthy
  torso: number;
  leftArm: number;
  rightArm: number;
  leftLeg: number;
  rightLeg: number;
  bleeding: boolean;
  fracture: boolean;
  pain: number; // 0–100
  unconscious: boolean;
  dead: boolean;
}

export interface SurvivalNeeds {
  hunger: number; // 100 = full, 0 = starving
  thirst: number; // 100 = hydrated, 0 = dehydrated
  sleep: number; // 100 = rested, 0 = exhausted
  stamina: number; // 100 = fresh
  temperature: number; // Celsius (36.8 normal)
  infection: number; // 0 = clean, 100 = critical
  fatigue: number; // 0 = fresh, 100 = spent
  sanity: number; // 100 = steady
}

export type ItemCategory =
  | 'medical'
  | 'food'
  | 'water'
  | 'ammo'
  | 'weapon'
  | 'tool'
  | 'key'
  | 'document'
  | 'flashlight'
  | 'backpack'
  | 'supply';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  weight: number; // kg
  size: number; // inventory slots
  maxStack: number;
  description: string;
  /** Optional weapon stats */
  weaponType?: 'melee' | 'firearm';
  damage?: number;
  magSize?: number;
  ammoItemId?: string;
  /** Backpack carry capacity bonus (kg) */
  carryCapacity?: number;
  /** Consumable effects */
  effects?: {
    health?: number;
    hunger?: number;
    thirst?: number;
    sleep?: number;
    stamina?: number;
    sanity?: number;
    infection?: number;
    pain?: number;
    stopBleeding?: boolean;
    fixFracture?: boolean;
  };
}

export interface InventoryItem {
  itemId: string;
  qty: number;
  /** For weapons/tools: 0–100 condition */
  condition?: number;
  /** For firearms: loaded rounds in magazine */
  ammoInMag?: number;
}

export interface EquippedGear {
  weaponItemId: string | null;
  secondaryItemId: string | null;
  backpackItemId: string | null;
  flashlightEquipped: boolean;
}

export type CompanionCommand =
  | 'follow'
  | 'stay'
  | 'move'
  | 'stop'
  | 'hide'
  | 'attack'
  | 'defend'
  | 'search'
  | 'heal'
  | 'regroup';

export type GroupRole = 'guard' | 'medic' | 'scavenger' | 'fighter' | 'collector';

export interface RelationshipState {
  trust: number; // 0–100
  loyalty: number; // 0–100
  fear: number; // 0–100
  stress: number; // 0–100
  opinion: string;
}

export interface DialogueChoice {
  id: string;
  label: string;
  response: string;
  trustDelta?: number;
  loyaltyDelta?: number;
  fearDelta?: number;
  stressDelta?: number;
  decisionFlag?: string;
  recruit?: boolean;
}

export interface DialogueNode {
  greeting: string;
  hospitalMemory: string;
  choices: DialogueChoice[];
}

export interface VoiceProfile {
  pitch: number; // 0.6 – 1.4
  rate: number; // 0.8 – 1.15
  preferredGender: Gender;
  toneTag: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  profession: string;
  heightScale: number;
  buildWidth: number;
  skinColor: string;
  hairColor: string;
  eyeColor: string;
  hairStyle: HairStyle;
  face?: FaceTraits;
  personality: string;
  background: string;
  secret: string;
  hospitalConnection: string;
  strengths: string[];
  weaknesses: string[];
  specialSkill: string;
  stageAccent: string;
  voiceSample: string;
  voiceProfile: VoiceProfile;
  defaultCustomization: CharacterCustomization;
  baseSkills: CharacterSkills;
  dialogue: DialogueNode;
  spawnPos: [number, number, number];
  spawnYaw: number;
  isRecruitableSurvivor?: boolean;
}

export interface CharacterRuntimeState {
  id: string;
  isRecruited: boolean;
  isMain: boolean;
  pos: [number, number, number]; // x, feetY, z
  yaw: number;
  pitch: number;
  health: number; // 0–100
  injuries: BodyInjuries;
  needs: SurvivalNeeds;
  skills: CharacterSkills;
  inventory: InventoryItem[];
  equipped: EquippedGear;
  customization: CharacterCustomization;
  command: CompanionCommand;
  role: GroupRole;
  relationship: RelationshipState;
  schedule: 'active' | 'watch' | 'rest';
  moveTarget: [number, number, number] | null;
}

export interface SaveSnapshot {
  version: number;
  savedAt: string;
  characterSelected?: boolean;
  activeCharacterId: string;
  checkpointPos: [number, number, number];
  checkpointYaw: number;
  collectedAnchorIds: string[];
  storyFlags: string[];
  characters: Record<string, CharacterRuntimeState>;
}
