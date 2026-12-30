export type ZombieArchetypeId =
  | 'patient'
  | 'nurse'
  | 'doctor'
  | 'security'
  | 'civilian'
  | 'feral'
  | 'crawler'
  | 'lurker'
  | 'runner'
  | 'limping'
  | 'heavy'
  | 'screamer'
  | 'hazmat'
  | 'blighted_stalker'
  | 'chief_surgeon'
  | 'warden_brute';

export type ZombieTier = 'standard' | 'special' | 'boss';

export type ZombieAIState =
  | 'idle'
  | 'wander'
  | 'lurk'
  | 'investigate'
  | 'chase'
  | 'search'
  | 'attack'
  | 'scream'
  | 'stagger'
  | 'knockdown'
  | 'dead';

export type ZombieDeathPose = 'fall_back' | 'fall_front' | 'crumple';

export type ZombieClothingKind =
  | 'hospital_gown'
  | 'nurse_uniform'
  | 'doctor_coat'
  | 'security_uniform'
  | 'civilian_jacket'
  | 'feral_rags'
  | 'hazmat_suit'
  | 'surgeon_apron'
  | 'riot_armor';

export interface ZombieArchetype {
  id: ZombieArchetypeId;
  name: string;
  tier: ZombieTier;
  maxHp: number;
  heightScale: number;
  buildWidth: number;
  walkSpeed: number;
  chaseSpeed: number;
  attackDamage: number;
  attackRange: number;
  attackCooldown: number;
  bleedChance: number;
  infectionAmount: number;
  sightRange: number;
  hearingRange: number;
  skinTint: string;
  clothColor: string;
  clothSecondary: string;
  clothing: ZombieClothingKind;
  eyeColor: string;
  hairColor: string;
  hasHair: boolean;
  isCrawler?: boolean;
  isLurker?: boolean;
  isLimping?: boolean;
  isScreamer?: boolean;
  isArmored?: boolean;
  voicePitch: number;
  voiceKind: 'groan' | 'rasp' | 'snarl' | 'shriek' | 'deep_roar';
  hunchAngle: number;
  emaciation: number; // 0.72 = severely gaunt, 1.0 = average, 1.16 = broad realistic
}

export interface ZombieSpawnPoint {
  archetype: ZombieArchetypeId;
  pos: [number, number, number];
  yaw: number;
  zoneTag: string;
}

export interface ZombieHitResult {
  hit: boolean;
  part?: 'head' | 'torso' | 'arm' | 'leg';
  damage?: number;
  killed?: boolean;
  archetypeName?: string;
  point?: [number, number, number];
}

export interface ZombieDebugStats {
  total: number;
  alive: number;
  corpses: number;
  chasing: number;
  bossesAlive: number;
  nearestDist: number;
}
