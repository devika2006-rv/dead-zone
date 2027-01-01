import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  BASE_UPGRADES,
  CRAFTING_RECIPES,
  INITIAL_RESOURCES,
  MAP_LANDMARKS,
  MISSIONS,
  TRADE_OFFERS,
} from './gameData';
import type {
  DynamicWeather,
  EndingId,
  GameSettings,
  MissionStatus,
  MultiSaveSlot,
  ResourceStock,
} from './types';

const SETTINGS_KEY = 'dead_zone_game_settings_v1';
const SLOTS_KEY = 'dead_zone_save_slots_v1';
const WORLD_KEY = 'dead_zone_world_state_v1';

const DEFAULT_SETTINGS: GameSettings = {
  difficulty: 'normal',
  graphicsQuality: 'medium',
  permadeath: false,
  showCompass: true,
  showObjectiveHud: true,
  hudScale: 1.0,
  colorblindMode: 'none',
  textScale: 1.0,
  timeCycleEnabled: true,
  mouseSensitivity: 1.0,
};

interface GameplayContextValue {
  resources: ResourceStock;
  missionStatus: Record<string, MissionStatus>;
  activeMissionId: string;
  discoveredLandmarks: string[];
  waypoint: [number, number] | null;
  baseUpgrades: string[];
  baseDefense: number;
  factionRep: { st_jude: number; precinct: number };
  achievements: string[];
  kills: number;
  headshots: number;
  bossesKilled: string[];
  craftedCount: number;
  driveDistance: number;
  ending: EndingId;
  newGamePlusUnlocked: boolean;
  worldHour: number;
  weather: DynamicWeather;
  settings: GameSettings;
  saveSlots: MultiSaveSlot[];
  setActiveMissionId: (id: string) => void;
  setWaypoint: (pt: [number, number] | null) => void;
  addResources: (delta: Partial<ResourceStock>) => void;
  canAfford: (cost: Partial<ResourceStock>) => boolean;
  craftRecipe: (recipeId: string, grantItem: (id: string, qty: number) => void, repairWeapon: () => boolean, notify: (m: string) => void) => boolean;
  buyBaseUpgrade: (upgradeId: string, notify: (m: string) => void) => boolean;
  executeTrade: (offerId: string, grantItem: (id: string, qty: number) => void, notify: (m: string) => void) => boolean;
  completeMissionById: (id: string, grantItem: (id: string, qty: number) => void, notify: (m: string) => void) => void;
  chooseEnding: (ending: Exclude<EndingId, null>, notify: (m: string) => void) => void;
  recordKill: (isHeadshot: boolean, bossName?: string) => void;
  recordDriveDistance: (meters: number) => void;
  discoverZone: (zoneName: string) => void;
  syncMissionProgress: (args: {
    zoneName: string;
    collectedCount: number;
    recruitedIds: string[];
    grantItem: (id: string, qty: number) => void;
    notify: (m: string) => void;
  }) => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  setWeatherManual: (w: DynamicWeather) => void;
  setWorldHourManual: (h: number) => void;
  saveToSlot: (slot: 1 | 2 | 3, characterName: string, zoneName: string, notify: (m: string) => void) => void;
  loadFromSlot: (slot: 1 | 2 | 3, notify: (m: string) => void) => boolean;
  resetGameplay: () => void;
}

const GameplayContext = createContext<GameplayContextValue | null>(null);

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
}

function initialMissionStatus(): Record<string, MissionStatus> {
  const m: Record<string, MissionStatus> = {};
  MISSIONS.forEach((def, idx) => {
    m[def.id] = idx === 0 ? 'active' : 'available';
  });
  return m;
}

export function GameplayProvider({ children }: { children: ReactNode }) {
  const [resources, setResources] = useState<ResourceStock>(INITIAL_RESOURCES);
  const [missionStatus, setMissionStatus] = useState<Record<string, MissionStatus>>(initialMissionStatus);
  const [activeMissionId, setActiveMissionId] = useState<string>(MISSIONS[0].id);
  const [discoveredLandmarks, setDiscoveredLandmarks] = useState<string[]>(['gate']);
  const [waypoint, setWaypoint] = useState<[number, number] | null>([0, -2]);
  const [baseUpgrades, setBaseUpgrades] = useState<string[]>([]);
  const [factionRep, setFactionRep] = useState({ st_jude: 20, precinct: 10 });
  const [achievements, setAchievements] = useState<string[]>([]);
  const [kills, setKills] = useState(0);
  const [headshots, setHeadshots] = useState(0);
  const [bossesKilled, setBossesKilled] = useState<string[]>([]);
  const [craftedCount, setCraftedCount] = useState(0);
  const [driveDistance, setDriveDistance] = useState(0);
  const [ending, setEnding] = useState<EndingId>(null);
  const [newGamePlusUnlocked, setNewGamePlusUnlocked] = useState(false);
  const [worldHour, setWorldHour] = useState(23.2); // starts dark cinematic night
  const [weather, setWeather] = useState<DynamicWeather>('fog');
  const [settings, setSettings] = useState<GameSettings>(() => loadJson(SETTINGS_KEY, DEFAULT_SETTINGS));
  const [saveSlots, setSaveSlots] = useState<MultiSaveSlot[]>(() => {
    try {
      const raw = localStorage.getItem(SLOTS_KEY);
      return raw ? (JSON.parse(raw) as MultiSaveSlot[]) : [];
    } catch {
      return [];
    }
  });
  const missionStatusRef = useRef(missionStatus);
  missionStatusRef.current = missionStatus;

  // Gentle real-time Day/Night & dynamic Weather cycle
  useEffect(() => {
    const id = window.setInterval(() => {
      if (settings.timeCycleEnabled) {
        setWorldHour((h) => (h + 0.015) % 24);
      }
    }, 3000);
    return () => clearInterval(id);
  }, [settings.timeCycleEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  const baseDefense = useMemo(() => {
    let def = 15;
    if (baseUpgrades.includes('barricades')) def += 25;
    if (baseUpgrades.includes('infirmary')) def += 20;
    if (baseUpgrades.includes('water_purifier')) def += 15;
    if (baseUpgrades.includes('watchtower')) def += 30;
    return Math.min(100, def);
  }, [baseUpgrades]);

  const unlockAchievement = useCallback((id: string) => {
    setAchievements((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const addResources = useCallback((delta: Partial<ResourceStock>) => {
    setResources((prev) => {
      const next = { ...prev };
      (Object.keys(delta) as (keyof ResourceStock)[]).forEach((k) => {
        next[k] = Math.max(0, next[k] + (delta[k] ?? 0));
      });
      return next;
    });
  }, []);

  const canAfford = useCallback(
    (cost: Partial<ResourceStock>): boolean => {
      return (Object.keys(cost) as (keyof ResourceStock)[]).every((k) => resources[k] >= (cost[k] ?? 0));
    },
    [resources]
  );

  const craftRecipe = useCallback(
    (recipeId: string, grantItem: (id: string, qty: number) => void, repairWeapon: () => boolean, notify: (m: string) => void): boolean => {
      const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
      if (!recipe) return false;
      if (!canAfford(recipe.cost)) {
        notify('Insufficient crafting materials.');
        return false;
      }
      if (recipe.repairEquippedWeapon) {
        if (!repairWeapon()) {
          notify('Equip a weapon first to repair it.');
          return false;
        }
      } else if (recipe.outputItemId && recipe.outputQty) {
        grantItem(recipe.outputItemId, recipe.outputQty);
      }
      const neg: Partial<ResourceStock> = {};
      (Object.keys(recipe.cost) as (keyof ResourceStock)[]).forEach((k) => {
        neg[k] = -(recipe.cost[k] ?? 0);
      });
      addResources(neg);
      setCraftedCount((n) => n + 1);
      unlockAchievement('ach_craftsman');
      notify(`Crafted: ${recipe.name}`);
      return true;
    },
    [canAfford, addResources, unlockAchievement]
  );

  const buyBaseUpgrade = useCallback(
    (upgradeId: string, notify: (m: string) => void): boolean => {
      if (baseUpgrades.includes(upgradeId)) return false;
      const up = BASE_UPGRADES.find((u) => u.id === upgradeId);
      if (!up || !canAfford(up.cost)) {
        notify('Not enough resources for this base upgrade.');
        return false;
      }
      const neg: Partial<ResourceStock> = {};
      (Object.keys(up.cost) as (keyof ResourceStock)[]).forEach((k) => {
        neg[k] = -(up.cost[k] ?? 0);
      });
      addResources(neg);
      setBaseUpgrades((prev) => [...prev, upgradeId]);
      setFactionRep((r) => ({ ...r, st_jude: Math.min(100, r.st_jude + 10) }));
      notify(`Base upgraded: ${up.name}`);
      return true;
    },
    [baseUpgrades, canAfford, addResources]
  );

  const executeTrade = useCallback(
    (offerId: string, grantItem: (id: string, qty: number) => void, notify: (m: string) => void): boolean => {
      const offer = TRADE_OFFERS.find((o) => o.id === offerId);
      if (!offer) return false;
      if (factionRep[offer.factionId] < offer.minReputation) {
        notify('Faction reputation too low for this trade.');
        return false;
      }
      if (!canAfford(offer.give)) {
        notify('Not enough resources to trade.');
        return false;
      }
      const neg: Partial<ResourceStock> = {};
      (Object.keys(offer.give) as (keyof ResourceStock)[]).forEach((k) => {
        neg[k] = -(offer.give[k] ?? 0);
      });
      addResources(neg);
      if (offer.receiveItemId && offer.receiveQty) grantItem(offer.receiveItemId, offer.receiveQty);
      if (offer.receiveResources) addResources(offer.receiveResources);
      setFactionRep((r) => ({
        ...r,
        [offer.factionId]: Math.min(100, r[offer.factionId] + 6),
      }));
      notify(`Trade completed: ${offer.label}`);
      return true;
    },
    [factionRep, canAfford, addResources]
  );

  const completeMissionById = useCallback(
    (id: string, grantItem: (id: string, qty: number) => void, notify: (m: string) => void) => {
      const def = MISSIONS.find((m) => m.id === id);
      if (!def || missionStatusRef.current[id] === 'completed') return;
      const next = { ...missionStatusRef.current, [id]: 'completed' as MissionStatus };
      const nextAvail = MISSIONS.find((m) => next[m.id] === 'available' || next[m.id] === 'active');
      if (nextAvail) {
        next[nextAvail.id] = 'active';
      }
      missionStatusRef.current = next;
      setMissionStatus(next);
      if (nextAvail) {
        setActiveMissionId(nextAvail.id);
        setWaypoint(nextAvail.targetCoords);
      }
      if (def.rewardResources) addResources(def.rewardResources);
      if (def.rewardItems) def.rewardItems.forEach((it) => grantItem(it.itemId, it.qty));
      notify(`MISSION COMPLETE: ${def.title}`);
    },
    [addResources]
  );

  const chooseEnding = useCallback((endId: Exclude<EndingId, null>, notify: (m: string) => void) => {
    setEnding(endId);
    setNewGamePlusUnlocked(true);
    setMissionStatus((prev) => ({ ...prev, m_finale: 'completed' }));
    unlockAchievement('ach_ending');
    notify(`Ending reached: ${endId.replace('_', ' ').toUpperCase()} · New Game+ Unlocked!`);
  }, [unlockAchievement]);

  const recordKill = useCallback((isHeadshot: boolean, bossName?: string) => {
    setKills((k) => k + 1);
    unlockAchievement('ach_first_kill');
    if (isHeadshot) {
      setHeadshots((h) => h + 1);
      unlockAchievement('ach_headshot');
    }
    if (bossName) {
      setBossesKilled((prev) => (prev.includes(bossName) ? prev : [...prev, bossName]));
      unlockAchievement('ach_boss');
    }
    // Slight salvage resources on combat kill
    addResources({ cloth: 1, metal: bossName ? 4 : 0 });
  }, [unlockAchievement, addResources]);

  const recordDriveDistance = useCallback((meters: number) => {
    if (meters <= 0) return;
    setDriveDistance((d) => {
      const next = d + meters;
      if (next >= 2) unlockAchievement('ach_driver');
      return next;
    });
  }, [unlockAchievement]);

  const discoverZone = useCallback((zoneName: string) => {
    const low = zoneName.toLowerCase();
    for (const lm of MAP_LANDMARKS) {
      if (low.includes(lm.zoneMatch.toLowerCase())) {
        setDiscoveredLandmarks((prev) => (prev.includes(lm.id) ? prev : [...prev, lm.id]));
      }
    }
  }, []);

  const syncMissionProgress = useCallback(
    (args: {
      zoneName: string;
      collectedCount: number;
      recruitedIds: string[];
      grantItem: (id: string, qty: number) => void;
      notify: (m: string) => void;
    }) => {
      if (args.collectedCount >= 2) unlockAchievement('ach_scavenger');
      if (args.recruitedIds.includes('priya') || args.recruitedIds.includes('eli')) {
        unlockAchievement('ach_recruiter');
      }

      for (const m of MISSIONS) {
        if (missionStatus[m.id] === 'completed') continue;
        const tr = m.trigger;
        if (tr.kind === 'enter_zone' && args.zoneName.toLowerCase().includes(tr.zoneMatch.toLowerCase())) {
          completeMissionById(m.id, args.grantItem, args.notify);
        } else if (tr.kind === 'collect_count' && args.collectedCount >= tr.count) {
          completeMissionById(m.id, args.grantItem, args.notify);
        } else if (tr.kind === 'recruit_id' && args.recruitedIds.includes(tr.survivorId)) {
          completeMissionById(m.id, args.grantItem, args.notify);
        } else if (tr.kind === 'kill_boss' && bossesKilled.includes(tr.bossName)) {
          completeMissionById(m.id, args.grantItem, args.notify);
        } else if (tr.kind === 'kill_total' && kills >= tr.count) {
          completeMissionById(m.id, args.grantItem, args.notify);
        } else if (tr.kind === 'craft_any' && craftedCount > 0) {
          completeMissionById(m.id, args.grantItem, args.notify);
        } else if (tr.kind === 'drive_distance' && driveDistance >= tr.meters) {
          completeMissionById(m.id, args.grantItem, args.notify);
        }
      }
    },
    [missionStatus, bossesKilled, kills, craftedCount, driveDistance, completeMissionById, unlockAchievement]
  );

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const saveToSlot = useCallback(
    (slot: 1 | 2 | 3, characterName: string, zoneName: string, notify: (m: string) => void) => {
      const payload = JSON.stringify({
        resources,
        missionStatus,
        activeMissionId,
        discoveredLandmarks,
        baseUpgrades,
        factionRep,
        achievements,
        kills,
        headshots,
        bossesKilled,
        craftedCount,
        driveDistance,
        ending,
        worldHour,
        weather,
      });
      const entry: MultiSaveSlot = {
        slot,
        savedAt: new Date().toLocaleTimeString(),
        characterName,
        missionCount: Object.values(missionStatus).filter((s) => s === 'completed').length,
        zoneName,
        payload,
      };
      setSaveSlots((prev) => {
        const next = [...prev.filter((s) => s.slot !== slot), entry].sort((a, b) => a.slot - b.slot);
        try {
          localStorage.setItem(SLOTS_KEY, JSON.stringify(next));
          localStorage.setItem(WORLD_KEY, payload);
        } catch {}
        return next;
      });
      notify(`Saved world state to Slot ${slot}.`);
    },
    [resources, missionStatus, activeMissionId, discoveredLandmarks, baseUpgrades, factionRep, achievements, kills, headshots, bossesKilled, craftedCount, driveDistance, ending, worldHour, weather]
  );

  const loadFromSlot = useCallback(
    (slot: 1 | 2 | 3, notify: (m: string) => void): boolean => {
      const entry = saveSlots.find((s) => s.slot === slot);
      if (!entry) {
        notify(`Slot ${slot} is empty.`);
        return false;
      }
      try {
        const p = JSON.parse(entry.payload);
        if (p.resources) setResources(p.resources);
        if (p.missionStatus) setMissionStatus(p.missionStatus);
        if (p.activeMissionId) setActiveMissionId(p.activeMissionId);
        if (p.discoveredLandmarks) setDiscoveredLandmarks(p.discoveredLandmarks);
        if (p.baseUpgrades) setBaseUpgrades(p.baseUpgrades);
        if (p.factionRep) setFactionRep(p.factionRep);
        if (p.achievements) setAchievements(p.achievements);
        if (typeof p.kills === 'number') setKills(p.kills);
        if (typeof p.headshots === 'number') setHeadshots(p.headshots);
        if (p.bossesKilled) setBossesKilled(p.bossesKilled);
        if (typeof p.craftedCount === 'number') setCraftedCount(p.craftedCount);
        if (typeof p.driveDistance === 'number') setDriveDistance(p.driveDistance);
        if (p.ending) setEnding(p.ending);
        if (typeof p.worldHour === 'number') setWorldHour(p.worldHour);
        if (p.weather) setWeather(p.weather);
        notify(`Loaded Slot ${slot} (${entry.savedAt}).`);
        return true;
      } catch {
        notify(`Failed to load Slot ${slot}.`);
        return false;
      }
    },
    [saveSlots]
  );

  const resetGameplay = useCallback(() => {
    setResources(INITIAL_RESOURCES);
    setMissionStatus(initialMissionStatus());
    setActiveMissionId(MISSIONS[0].id);
    setDiscoveredLandmarks(['gate']);
    setBaseUpgrades([]);
    setFactionRep({ st_jude: 20, precinct: 10 });
    setAchievements([]);
    setKills(0);
    setHeadshots(0);
    setBossesKilled([]);
    setCraftedCount(0);
    setDriveDistance(0);
    setEnding(null);
    setWorldHour(23.2);
    setWeather('fog');
  }, []);

  const value = useMemo<GameplayContextValue>(
    () => ({
      resources,
      missionStatus,
      activeMissionId,
      discoveredLandmarks,
      waypoint,
      baseUpgrades,
      baseDefense,
      factionRep,
      achievements,
      kills,
      headshots,
      bossesKilled,
      craftedCount,
      driveDistance,
      ending,
      newGamePlusUnlocked,
      worldHour,
      weather,
      settings,
      saveSlots,
      setActiveMissionId,
      setWaypoint,
      addResources,
      canAfford,
      craftRecipe,
      buyBaseUpgrade,
      executeTrade,
      completeMissionById,
      chooseEnding,
      recordKill,
      recordDriveDistance,
      discoverZone,
      syncMissionProgress,
      updateSettings,
      setWeatherManual: setWeather,
      setWorldHourManual: setWorldHour,
      saveToSlot,
      loadFromSlot,
      resetGameplay,
    }),
    [
      resources,
      missionStatus,
      activeMissionId,
      discoveredLandmarks,
      waypoint,
      baseUpgrades,
      baseDefense,
      factionRep,
      achievements,
      kills,
      headshots,
      bossesKilled,
      craftedCount,
      driveDistance,
      ending,
      newGamePlusUnlocked,
      worldHour,
      weather,
      settings,
      saveSlots,
      addResources,
      canAfford,
      craftRecipe,
      buyBaseUpgrade,
      executeTrade,
      completeMissionById,
      chooseEnding,
      recordKill,
      recordDriveDistance,
      discoverZone,
      syncMissionProgress,
      updateSettings,
      saveToSlot,
      loadFromSlot,
      resetGameplay,
    ]
  );

  return <GameplayContext.Provider value={value}>{children}</GameplayContext.Provider>;
}

export function useGameplay(): GameplayContextValue {
  const ctx = useContext(GameplayContext);
  if (!ctx) throw new Error('useGameplay must be used inside GameplayProvider');
  return ctx;
}
