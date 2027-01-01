export type MissionCategory = 'main' | 'side' | 'rescue' | 'hidden' | 'character' | 'boss';
export type MissionStatus = 'available' | 'active' | 'completed' | 'failed';

export interface MissionDef {
  id: string;
  title: string;
  category: MissionCategory;
  description: string;
  targetZone: string;
  targetCoords: [number, number];
  objectiveLabel: string;
  trigger:
    | { kind: 'enter_zone'; zoneMatch: string }
    | { kind: 'collect_count'; count: number }
    | { kind: 'recruit_id'; survivorId: string }
    | { kind: 'kill_boss'; bossName: string }
    | { kind: 'kill_total'; count: number }
    | { kind: 'craft_any' }
    | { kind: 'drive_distance'; meters: number }
    | { kind: 'finale_choice' };
  rewardText: string;
  rewardResources: Partial<ResourceStock>;
  rewardItems?: { itemId: string; qty: number }[];
  failureConsequence?: string;
}

export interface ResourceStock {
  wood: number;
  metal: number;
  cloth: number;
  chemicals: number;
  components: number;
  fuel: number;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  outputItemId?: string;
  outputQty?: number;
  repairEquippedWeapon?: boolean;
  description: string;
  cost: Partial<ResourceStock>;
}

export interface BaseUpgradeDef {
  id: 'barricades' | 'infirmary' | 'water_purifier' | 'watchtower';
  name: string;
  description: string;
  bonusText: string;
  cost: Partial<ResourceStock>;
}

export interface TradeOffer {
  id: string;
  factionId: 'st_jude' | 'precinct';
  label: string;
  give: Partial<ResourceStock>;
  receiveItemId?: string;
  receiveQty?: number;
  receiveResources?: Partial<ResourceStock>;
  minReputation: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
}

export type DifficultyMode = 'easy' | 'normal' | 'hardcore';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type ColorblindMode = 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia';
export type DynamicWeather = 'fog' | 'rain_light' | 'rain_heavy' | 'storm';

export interface GameSettings {
  difficulty: DifficultyMode;
  graphicsQuality: GraphicsQuality;
  permadeath: boolean;
  showCompass: boolean;
  showObjectiveHud: boolean;
  hudScale: number; // 0.85 – 1.15
  colorblindMode: ColorblindMode;
  textScale: number; // 0.9 – 1.15
  timeCycleEnabled: boolean;
  mouseSensitivity: number; // 0.4 – 2.2
}

export type EndingId = null | 'expose_truth' | 'seal_district' | 'rebuild_haven';
export type GameplayTab = 'missions' | 'map' | 'crafting' | 'base' | 'trade' | 'settings' | 'achievements';

export interface MapLandmark {
  id: string;
  label: string;
  x: number;
  z: number;
  zoneMatch: string;
  secret?: boolean;
}

export interface MultiSaveSlot {
  slot: 1 | 2 | 3;
  savedAt: string;
  characterName: string;
  missionCount: number;
  zoneName: string;
  payload: string;
}
