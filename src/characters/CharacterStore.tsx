import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ALL_CHARACTERS,
  ITEM_CATALOG,
  MAIN_CHARACTERS,
} from './characterRoster';
import type {
  CharacterCustomization,
  CharacterProfile,
  CharacterRuntimeState,
  CompanionCommand,
  DialogueChoice,
  GroupRole,
  InventoryItem,
  SaveSnapshot,
  SkillKey,
} from './types';
import { clearSaveSnapshot, readSaveSnapshot, writeSaveSnapshot } from './SaveManager';

function makeDefaultInventory(charId: string): { items: InventoryItem[]; weapon: string | null; pack: string } {
  switch (charId) {
    case 'gladson':
      return {
        items: [
          { itemId: 'pack_tactical', qty: 1 },
          { itemId: 'pistol_9mm', qty: 1, condition: 88, ammoInMag: 10 },
          { itemId: 'hunting_knife', qty: 1, condition: 94 },
          { itemId: 'ammo_9mm', qty: 24 },
          { itemId: 'bandage', qty: 2 },
          { itemId: 'canned_ration', qty: 1 },
          { itemId: 'water_bottle', qty: 2 },
          { itemId: 'passkey_hosp', qty: 1 },
        ],
        weapon: 'pistol_9mm',
        pack: 'pack_tactical',
      };
    case 'emmanuel':
      return {
        items: [
          { itemId: 'pack_field', qty: 1 },
          { itemId: 'pistol_9mm', qty: 1, condition: 82, ammoInMag: 8 },
          { itemId: 'crowbar', qty: 1, condition: 86 },
          { itemId: 'ammo_9mm', qty: 16 },
          { itemId: 'battery', qty: 2 },
          { itemId: 'bandage', qty: 2 },
          { itemId: 'canned_ration', qty: 2 },
          { itemId: 'water_bottle', qty: 2 },
        ],
        weapon: 'pistol_9mm',
        pack: 'pack_field',
      };
    case 'jagan':
      return {
        items: [
          { itemId: 'pack_field', qty: 1 },
          { itemId: 'crowbar', qty: 1, condition: 92 },
          { itemId: 'heavy_wrench', qty: 1, condition: 90 },
          { itemId: 'canned_ration', qty: 2 },
          { itemId: 'water_bottle', qty: 2 },
          { itemId: 'bandage', qty: 2 },
        ],
        weapon: 'crowbar',
        pack: 'pack_field',
      };
    case 'ashley':
      return {
        items: [
          { itemId: 'pack_satchel', qty: 1 },
          { itemId: 'hunting_knife', qty: 1, condition: 95 },
          { itemId: 'pistol_9mm', qty: 1, condition: 84, ammoInMag: 7 },
          { itemId: 'ammo_9mm', qty: 12 },
          { itemId: 'battery', qty: 2 },
          { itemId: 'energy_bar', qty: 3 },
          { itemId: 'water_bottle', qty: 2 },
          { itemId: 'doc_evac', qty: 1 },
        ],
        weapon: 'hunting_knife',
        pack: 'pack_satchel',
      };
    case 'archana':
      return {
        items: [
          { itemId: 'pack_satchel', qty: 1 },
          { itemId: 'hunting_knife', qty: 1, condition: 92 },
          { itemId: 'first_aid_kit', qty: 1 },
          { itemId: 'bandage', qty: 3 },
          { itemId: 'antibiotics', qty: 2 },
          { itemId: 'water_bottle', qty: 2 },
          { itemId: 'doc_autopsy', qty: 1 },
        ],
        weapon: 'hunting_knife',
        pack: 'pack_satchel',
      };
    case 'karthik':
      return {
        items: [
          { itemId: 'pack_field', qty: 1 },
          { itemId: 'pistol_9mm', qty: 1, condition: 86, ammoInMag: 9 },
          { itemId: 'hunting_knife', qty: 1, condition: 90 },
          { itemId: 'ammo_9mm', qty: 18 },
          { itemId: 'bandage', qty: 2 },
          { itemId: 'painkillers', qty: 2 },
          { itemId: 'energy_bar', qty: 4 },
          { itemId: 'water_bottle', qty: 2 },
        ],
        weapon: 'pistol_9mm',
        pack: 'pack_field',
      };
    default:
      return {
        items: [
          { itemId: 'pack_field', qty: 1 },
          { itemId: 'crowbar', qty: 1, condition: 84 },
          { itemId: 'bandage', qty: 2 },
          { itemId: 'water_bottle', qty: 2 },
        ],
        weapon: 'crowbar',
        pack: 'pack_field',
      };
  }
}

function buildInitialCharacters(): Record<string, CharacterRuntimeState> {
  const out: Record<string, CharacterRuntimeState> = {};
  for (const p of ALL_CHARACTERS) {
    const defInv = makeDefaultInventory(p.id);
    out[p.id] = {
      id: p.id,
      isRecruited: !p.isRecruitableSurvivor,
      isMain: !p.isRecruitableSurvivor,
      pos: [...p.spawnPos],
      yaw: p.spawnYaw,
      pitch: 0.04,
      health: 100,
      injuries: {
        head: 100,
        torso: 100,
        leftArm: 100,
        rightArm: 100,
        leftLeg: 100,
        rightLeg: 100,
        bleeding: false,
        fracture: false,
        pain: 0,
        unconscious: false,
        dead: false,
      },
      needs: {
        hunger: 88,
        thirst: 86,
        sleep: 90,
        stamina: 100,
        temperature: 36.8,
        infection: 0,
        fatigue: 8,
        sanity: 94,
      },
      skills: { ...p.baseSkills },
      inventory: defInv.items,
      equipped: {
        weaponItemId: defInv.weapon,
        secondaryItemId: null,
        backpackItemId: defInv.pack,
        flashlightEquipped: true,
      },
      customization: { ...p.defaultCustomization },
      command: p.isRecruitableSurvivor ? 'stay' : 'follow',
      role:
        p.id === 'archana' || p.id === 'priya'
          ? 'medic'
          : p.id === 'gladson'
          ? 'guard'
          : p.id === 'jagan'
          ? 'fighter'
          : p.id === 'karthik' || p.id === 'eli'
          ? 'scavenger'
          : 'collector',
      relationship: {
        trust: p.isRecruitableSurvivor ? 40 : 62,
        loyalty: p.isRecruitableSurvivor ? 35 : 60,
        fear: 14,
        stress: 18,
        opinion: p.isRecruitableSurvivor ? 'Wary of strangers' : 'Cautious ally',
      },
      schedule: 'active',
      moveTarget: null,
    };
  }
  return out;
}

export function getCarryWeight(items: InventoryItem[]): number {
  let w = 0;
  for (const it of items) {
    const def = ITEM_CATALOG[it.itemId];
    if (def) w += def.weight * it.qty;
  }
  return Number(w.toFixed(2));
}

export function getCarryCapacity(state: CharacterRuntimeState): number {
  const bpId = state.equipped.backpackItemId;
  const bpCap = bpId && ITEM_CATALOG[bpId]?.carryCapacity ? ITEM_CATALOG[bpId].carryCapacity! : 12;
  const strBonus = Math.floor(state.skills.strength / 10) * 1.2;
  return Number((bpCap + strBonus).toFixed(1));
}

interface CharacterContextValue {
  profiles: CharacterProfile[];
  characters: Record<string, CharacterRuntimeState>;
  activeId: string;
  activeProfile: CharacterProfile;
  activeState: CharacterRuntimeState;
  collectedAnchors: string[];
  storyFlags: string[];
  lastSaveTime: string | null;
  checkpointPos: [number, number, number];
  toast: string | null;
  characterSelected: boolean;
  selectInitialCharacter: (id: string, keepLivePose?: boolean) => void;
  updateCustomization: (id: string, patch: Partial<CharacterCustomization>) => void;
  switchCharacter: (id: string) => { pos: [number, number, number]; yaw: number; pitch: number } | null;
  syncActiveTransform: (x: number, feetY: number, z: number, yaw: number, pitch: number) => void;
  setActiveMovementSnapshot: (moving: boolean, running: boolean, crouchedOrCrawling: boolean, sitting: boolean, indoors: boolean, flashlightOn: boolean) => void;
  useItem: (charId: string, itemId: string) => boolean;
  dropItem: (charId: string, itemId: string) => void;
  equipItem: (charId: string, itemId: string) => void;
  transferItem: (fromId: string, toId: string, itemId: string) => boolean;
  reloadActiveWeapon: () => boolean;
  fireActiveWeapon: () => { fired: boolean; empty?: boolean; isMelee?: boolean; weaponId: string | null };
  quickSwitchWeapon: (slotIndex: number) => string | null;
  grantItemToActive: (itemId: string, qty: number) => void;
  repairActiveWeapon: () => boolean;
  collectWorldAnchor: (anchorId: string, category: string, label: string) => boolean;
  applyDamage: (charId: string, amount: number, part: keyof CharacterRuntimeState['injuries'], infectionDelta?: number) => void;
  setCompanionCommand: (id: string | 'all', cmd: CompanionCommand, target?: [number, number, number]) => void;
  setCompanionRole: (id: string, role: GroupRole) => void;
  setCompanionPos: (id: string, pos: [number, number, number], yaw: number) => void;
  chooseDialogueOption: (charId: string, choice: DialogueChoice) => void;
  saveGame: (isCheckpoint?: boolean) => boolean;
  loadGame: () => { pos: [number, number, number]; yaw: number; pitch: number } | null;
  resetSave: () => void;
  respawnActiveAtCheckpoint: () => { pos: [number, number, number]; yaw: number; pitch: number };
  gainSkillXp: (charId: string, skill: SkillKey, amount: number) => void;
  getHasSave: () => boolean;
  showToast: (msg: string) => void;
  setSimulationPaused: (paused: boolean) => void;
  syncRevision: number;
}

const CharacterContext = createContext<CharacterContextValue | null>(null);

export function CharacterProvider({ children }: { children: ReactNode }) {
  const [characters, setCharacters] = useState<Record<string, CharacterRuntimeState>>(buildInitialCharacters);
  const [activeId, setActiveId] = useState<string>(MAIN_CHARACTERS[0].id);
  const [characterSelected, setCharacterSelected] = useState<boolean>(false);
  const [collectedAnchors, setCollectedAnchors] = useState<string[]>([]);
  const [storyFlags, setStoryFlags] = useState<string[]>([]);
  const [checkpointPos, setCheckpointPos] = useState<[number, number, number]>([0, 0, 42]);
  const [checkpointYaw, setCheckpointYaw] = useState<number>(0);
  const [lastSaveTime, setLastSaveTime] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [syncRevision, setSyncRevision] = useState(0);

  const liveTransformRef = useRef<{ x: number; fy: number; z: number; yaw: number; pitch: number }>({
    x: 0,
    fy: 0,
    z: 42,
    yaw: 0,
    pitch: 0.08,
  });
  const actRef = useRef({
    moving: false,
    running: false,
    stealth: false,
    sitting: false,
    indoors: false,
    flashlightOn: true,
  });
  const toastTimerRef = useRef<number | null>(null);
  const pausedRef = useRef<boolean>(false);

  const setSimulationPaused = useCallback((paused: boolean) => {
    pausedRef.current = paused;
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const profiles = ALL_CHARACTERS;
  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeId) ?? MAIN_CHARACTERS[0],
    [profiles, activeId]
  );
  const activeState = characters[activeId];

  const syncActiveTransform = useCallback((x: number, fy: number, z: number, yaw: number, pitch: number) => {
    liveTransformRef.current = { x, fy, z, yaw, pitch };
  }, []);

  const setActiveMovementSnapshot = useCallback(
    (moving: boolean, running: boolean, stealth: boolean, sitting: boolean, indoors: boolean, flashlightOn: boolean) => {
      actRef.current = { moving, running, stealth, sitting, indoors, flashlightOn };
    },
    []
  );

  // Realistic calm survival tick (runs once per second — freezes cleanly when game is paused!)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (pausedRef.current) return;
      const a = actRef.current;
      setCharacters((prev) => {
        const cur = prev[activeId];
        if (!cur || cur.injuries.dead) return prev;
        const n = { ...cur.needs };
        const inj = { ...cur.injuries };
        let hp = cur.health;

        // Gentle believable survival depletion
        n.hunger = Math.max(0, n.hunger - (a.running ? 0.05 : 0.015));
        n.thirst = Math.max(0, n.thirst - (a.running ? 0.075 : 0.024));
        n.sleep = Math.max(0, n.sleep - (a.sitting ? 0 : 0.009));

        // Stamina & Fatigue
        if (a.running) {
          const drain = 4.2 * (1 - cur.skills.stamina / 220);
          n.stamina = Math.max(0, n.stamina - drain);
          n.fatigue = Math.min(100, n.fatigue + 0.16);
        } else {
          const regen = a.sitting ? 9.5 : a.moving ? 2.4 : 5.4;
          const hungerPenalty = n.hunger < 25 ? 0.55 : 1;
          const thirstPenalty = n.thirst < 25 ? 0.6 : 1;
          n.stamina = Math.min(100, n.stamina + regen * hungerPenalty * thirstPenalty);
          if (a.sitting) n.fatigue = Math.max(0, n.fatigue - 0.55);
        }

        // Cool night temperature (slightly warmer indoors)
        const targetTemp = a.indoors ? 36.6 : 36.1;
        n.temperature = Number((n.temperature + (targetTemp - n.temperature) * 0.015).toFixed(2));

        // Sanity dips very slowly in dark interiors without flashlight
        if (a.indoors && !a.flashlightOn) n.sanity = Math.max(0, n.sanity - 0.18);
        else if (a.sitting) n.sanity = Math.min(100, n.sanity + 0.12);

        // Active bleeding & infection drain
        if (inj.bleeding) {
          hp = Math.max(0, hp - 0.65);
          inj.pain = Math.min(100, inj.pain + 0.4);
          n.infection = Math.min(100, n.infection + 0.12);
        }
        if (n.infection > 35) {
          hp = Math.max(0, hp - (n.infection / 100) * 0.3);
        }
        if (hp <= 0) {
          inj.dead = true;
          inj.unconscious = true;
        }

        // Slow organic skill growth
        const sk = { ...cur.skills };
        if (a.running && n.stamina > 15) sk.stamina = Math.min(100, sk.stamina + 0.015);
        if (a.stealth && a.moving) sk.stealth = Math.min(100, sk.stealth + 0.025);

        return {
          ...prev,
          [activeId]: {
            ...cur,
            health: hp,
            injuries: inj,
            needs: n,
            skills: sk,
          },
        };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activeId]);

  const selectInitialCharacter = useCallback((id: string, keepLivePose = false) => {
    setActiveId(id);
    setCharacterSelected(true);
    setCharacters((prev) => {
      const target = prev[id];
      if (!target) return prev;
      const live = liveTransformRef.current;
      const px = keepLivePose ? live.x : 0;
      const py = keepLivePose ? live.fy : 0;
      const pz = keepLivePose ? live.z : 42;
      const yaw = keepLivePose ? live.yaw : 0;
      const pitch = keepLivePose ? live.pitch : 0.08;
      liveTransformRef.current = { x: px, fy: py, z: pz, yaw, pitch };
      return {
        ...prev,
        [id]: { ...target, pos: [px, py, pz], yaw, pitch, isRecruited: true },
      };
    });
    setSyncRevision((r) => r + 1);
  }, []);

  const updateCustomization = useCallback((id: string, patch: Partial<CharacterCustomization>) => {
    setCharacters((prev) => {
      const c = prev[id];
      if (!c) return prev;
      return {
        ...prev,
        [id]: { ...c, customization: { ...c.customization, ...patch } },
      };
    });
  }, []);

  const switchCharacter = useCallback(
    (newId: string) => {
      if (newId === activeId) return null;
      const target = characters[newId];
      if (!target || !target.isRecruited || target.injuries.dead) {
        showToast('Cannot switch to that character.');
        return null;
      }

      const live = liveTransformRef.current;
      // Preserve departing character's live position & yaw — nudge slightly aside if overlapping target so camera never clips inside torso!
      const dist = Math.hypot(live.x - target.pos[0], live.z - target.pos[2]);
      const depX = dist < 1.8 ? live.x + 1.9 : live.x;
      const depZ = dist < 1.8 ? live.z + 1.2 : live.z;
      setCharacters((prev) => ({
        ...prev,
        [activeId]: {
          ...prev[activeId],
          pos: [depX, live.fy, depZ],
          yaw: live.yaw,
          pitch: live.pitch,
          command: 'stay',
        },
      }));
      setActiveId(newId);
      const nextPose = { pos: [...target.pos] as [number, number, number], yaw: target.yaw, pitch: target.pitch };
      liveTransformRef.current = { x: nextPose.pos[0], fy: nextPose.pos[1], z: nextPose.pos[2], yaw: nextPose.yaw, pitch: nextPose.pitch };
      setSyncRevision((r) => r + 1);
      const prof = profiles.find((p) => p.id === newId);
      showToast(`Switched to ${prof?.name ?? newId}`);
      return nextPose;
    },
    [activeId, characters, profiles, showToast]
  );

  const gainSkillXp = useCallback((charId: string, skill: SkillKey, amount: number) => {
    setCharacters((prev) => {
      const c = prev[charId];
      if (!c) return prev;
      return {
        ...prev,
        [charId]: {
          ...c,
          skills: { ...c.skills, [skill]: Math.min(100, Number((c.skills[skill] + amount).toFixed(2))) },
        },
      };
    });
  }, []);

  const useItem = useCallback(
    (charId: string, itemId: string): boolean => {
      const def = ITEM_CATALOG[itemId];
      if (!def || !def.effects) return false;
      let used = false;
      setCharacters((prev) => {
        const c = prev[charId];
        if (!c) return prev;
        const idx = c.inventory.findIndex((i) => i.itemId === itemId && i.qty > 0);
        if (idx === -1) return prev;
        used = true;
        const medMult = 1 + c.skills.medical / 140;
        const eff = def.effects!;
        const n = { ...c.needs };
        const inj = { ...c.injuries };
        let hp = c.health;
        if (eff.health) hp = Math.min(100, hp + eff.health * (def.category === 'medical' ? medMult : 1));
        if (eff.hunger) n.hunger = Math.min(100, n.hunger + eff.hunger);
        if (eff.thirst) n.thirst = Math.min(100, n.thirst + eff.thirst);
        if (eff.sleep) n.sleep = Math.min(100, n.sleep + eff.sleep);
        if (eff.stamina) n.stamina = Math.min(100, n.stamina + eff.stamina);
        if (eff.sanity) n.sanity = Math.min(100, n.sanity + eff.sanity);
        if (eff.infection) n.infection = Math.max(0, n.infection + eff.infection);
        if (eff.pain) inj.pain = Math.max(0, inj.pain + eff.pain);
        if (eff.stopBleeding) inj.bleeding = false;
        if (eff.fixFracture) {
          inj.fracture = false;
          inj.leftLeg = Math.min(100, inj.leftLeg + 45);
          inj.rightLeg = Math.min(100, inj.rightLeg + 45);
          inj.leftArm = Math.min(100, inj.leftArm + 35);
          inj.rightArm = Math.min(100, inj.rightArm + 35);
        }
        const nextInv = c.inventory
          .map((it, i) => (i === idx ? { ...it, qty: it.qty - 1 } : it))
          .filter((it) => it.qty > 0);
        const sk = { ...c.skills };
        if (def.category === 'medical') sk.medical = Math.min(100, sk.medical + 1.5);
        return {
          ...prev,
          [charId]: { ...c, health: hp, injuries: inj, needs: n, inventory: nextInv, skills: sk },
        };
      });
      if (used) showToast(`Used ${def.name}`);
      return used;
    },
    [showToast]
  );

  const dropItem = useCallback((charId: string, itemId: string) => {
    setCharacters((prev) => {
      const c = prev[charId];
      if (!c) return prev;
      const nextInv = c.inventory
        .map((it) => (it.itemId === itemId ? { ...it, qty: it.qty - 1 } : it))
        .filter((it) => it.qty > 0);
      const eq = { ...c.equipped };
      if (eq.weaponItemId === itemId && !nextInv.some((i) => i.itemId === itemId)) eq.weaponItemId = null;
      return { ...prev, [charId]: { ...c, inventory: nextInv, equipped: eq } };
    });
  }, []);

  const equipItem = useCallback(
    (charId: string, itemId: string) => {
      const def = ITEM_CATALOG[itemId];
      if (!def) return;
      setCharacters((prev) => {
        const c = prev[charId];
        if (!c) return prev;
        const eq = { ...c.equipped };
        const cust = { ...c.customization };
        if (def.category === 'weapon' || def.category === 'tool') {
          eq.weaponItemId = eq.weaponItemId === itemId ? null : itemId;
        } else if (def.category === 'backpack') {
          eq.backpackItemId = itemId;
          cust.backpack =
            itemId === 'pack_tactical'
              ? 'tactical_rucksack'
              : itemId === 'pack_field'
              ? 'field_pack'
              : 'satchel';
        }
        return { ...prev, [charId]: { ...c, equipped: eq, customization: cust } };
      });
      showToast(`Equipped ${def.name}`);
    },
    [showToast]
  );

  const transferItem = useCallback(
    (fromId: string, toId: string, itemId: string): boolean => {
      const def = ITEM_CATALOG[itemId];
      if (!def || fromId === toId) return false;
      let ok = false;
      setCharacters((prev) => {
        const from = prev[fromId];
        const to = prev[toId];
        if (!from || !to) return prev;
        const srcIdx = from.inventory.findIndex((i) => i.itemId === itemId && i.qty > 0);
        if (srcIdx === -1) return prev;
        if (getCarryWeight(to.inventory) + def.weight > getCarryCapacity(to)) {
          showToast('Target inventory is too heavy.');
          return prev;
        }
        ok = true;
        const nextFrom = from.inventory
          .map((i, idx) => (idx === srcIdx ? { ...i, qty: i.qty - 1 } : i))
          .filter((i) => i.qty > 0);
        const existingTo = to.inventory.find((i) => i.itemId === itemId);
        const nextTo = existingTo
          ? to.inventory.map((i) => (i.itemId === itemId ? { ...i, qty: i.qty + 1 } : i))
          : [...to.inventory, { itemId, qty: 1, condition: from.inventory[srcIdx].condition, ammoInMag: from.inventory[srcIdx].ammoInMag }];
        return {
          ...prev,
          [fromId]: { ...from, inventory: nextFrom },
          [toId]: { ...to, inventory: nextTo },
        };
      });
      if (ok) showToast(`Transferred ${def.name}`);
      return ok;
    },
    [showToast]
  );

  const fireActiveWeapon = useCallback((): { fired: boolean; empty?: boolean; isMelee?: boolean; weaponId: string | null } => {
    const c = characters[activeId];
    const wId = c?.equipped.weaponItemId ?? null;
    if (!c || !wId) return { fired: false, weaponId: null };
    const wDef = ITEM_CATALOG[wId];
    if (!wDef) return { fired: false, weaponId: null };
    if (wDef.weaponType === 'firearm') {
      const wEntry = c.inventory.find((i) => i.itemId === wId);
      const ammo = wEntry?.ammoInMag ?? 0;
      if (ammo <= 0) {
        showToast('Magazine empty — press R to reload');
        return { fired: false, empty: true, weaponId: wId };
      }
      setCharacters((prev) => {
        const cur = prev[activeId];
        if (!cur) return prev;
        return {
          ...prev,
          [activeId]: {
            ...cur,
            inventory: cur.inventory.map((it) =>
              it.itemId === wId
                ? {
                    ...it,
                    ammoInMag: Math.max(0, (it.ammoInMag ?? 0) - 1),
                    condition: Math.max(10, Number(((it.condition ?? 90) - 0.35).toFixed(1))),
                  }
                : it
            ),
            skills: { ...cur.skills, shooting: Math.min(100, cur.skills.shooting + 0.15) },
          },
        };
      });
      return { fired: true, isMelee: false, weaponId: wId };
    }
    // Melee weapon swing (crowbar / hunting knife / heavy wrench)
    setCharacters((prev) => {
      const cur = prev[activeId];
      if (!cur) return prev;
      return {
        ...prev,
        [activeId]: {
          ...cur,
          needs: { ...cur.needs, stamina: Math.max(0, cur.needs.stamina - 3.5) },
          inventory: cur.inventory.map((it) =>
            it.itemId === wId ? { ...it, condition: Math.max(10, Number(((it.condition ?? 90) - 0.2).toFixed(1))) } : it
          ),
        },
      };
    });
    return { fired: true, isMelee: true, weaponId: wId };
  }, [activeId, characters, showToast]);

  const quickSwitchWeapon = useCallback(
    (slotIndex: number): string | null => {
      const c = characters[activeId];
      if (!c) return null;
      const carryable = c.inventory.filter((it) => {
        const d = ITEM_CATALOG[it.itemId];
        return d && (d.category === 'weapon' || d.category === 'tool');
      });
      if (slotIndex >= carryable.length) return null;
      const targetItem = carryable[slotIndex];
      const def = ITEM_CATALOG[targetItem.itemId];
      setCharacters((prev) => ({
        ...prev,
        [activeId]: {
          ...prev[activeId],
          equipped: { ...prev[activeId].equipped, weaponItemId: targetItem.itemId },
        },
      }));
      showToast(`Equipped ${def?.name ?? targetItem.itemId}`);
      return targetItem.itemId;
    },
    [activeId, characters, showToast]
  );

  const grantItemToActive = useCallback((itemId: string, qty: number) => {
    const def = ITEM_CATALOG[itemId];
    if (!def || qty <= 0) return;
    setCharacters((prev) => {
      const c = prev[activeId];
      if (!c) return prev;
      const exists = c.inventory.find((i) => i.itemId === itemId);
      const nextInv = exists
        ? c.inventory.map((i) => (i.itemId === itemId ? { ...i, qty: i.qty + qty } : i))
        : [...c.inventory, { itemId, qty, condition: 100 }];
      return { ...prev, [activeId]: { ...c, inventory: nextInv } };
    });
  }, [activeId]);

  const repairActiveWeapon = useCallback((): boolean => {
    let ok = false;
    setCharacters((prev) => {
      const c = prev[activeId];
      const wId = c?.equipped.weaponItemId;
      if (!c || !wId) return prev;
      ok = true;
      return {
        ...prev,
        [activeId]: {
          ...c,
          inventory: c.inventory.map((it) => (it.itemId === wId ? { ...it, condition: 100 } : it)),
        },
      };
    });
    return ok;
  }, [activeId]);

  const reloadActiveWeapon = useCallback((): boolean => {
    let reloaded = false;
    let feedback: string | null = null;
    setCharacters((prev) => {
      const c = prev[activeId];
      const wId = c.equipped.weaponItemId;
      if (!wId) return prev;
      const wDef = ITEM_CATALOG[wId];
      if (!wDef || wDef.weaponType !== 'firearm' || !wDef.ammoItemId || !wDef.magSize) {
        feedback = 'Equipped weapon does not require reloading.';
        return prev;
      }
      const wEntry = c.inventory.find((i) => i.itemId === wId);
      const ammoEntry = c.inventory.find((i) => i.itemId === wDef.ammoItemId);
      if (!wEntry) return prev;
      const curMag = wEntry.ammoInMag ?? 0;
      const need = wDef.magSize - curMag;
      if (need <= 0) {
        feedback = 'Magazine is already full.';
        return prev;
      }
      if (!ammoEntry || ammoEntry.qty <= 0) {
        feedback = 'No spare ammunition in inventory.';
        return prev;
      }
      const take = Math.min(need, ammoEntry.qty);
      reloaded = true;
      const nextInv = c.inventory
        .map((it) => {
          if (it.itemId === wId) return { ...it, ammoInMag: curMag + take };
          if (it.itemId === wDef.ammoItemId) return { ...it, qty: it.qty - take };
          return it;
        })
        .filter((it) => it.qty > 0);
      return {
        ...prev,
        [activeId]: {
          ...c,
          inventory: nextInv,
          skills: { ...c.skills, shooting: Math.min(100, c.skills.shooting + 0.5) },
        },
      };
    });
    if (reloaded) showToast('Weapon reloaded');
    else if (feedback) showToast(feedback);
    return reloaded;
  }, [activeId, showToast]);

  const collectWorldAnchor = useCallback(
    (anchorId: string, category: string, label: string): boolean => {
      if (collectedAnchors.includes(anchorId)) return false;
      const hash = anchorId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const rewardMap: Record<string, string> = {
        loot_medical: hash % 2 === 0 ? 'bandage' : 'first_aid_kit',
        loot_supply: hash % 2 === 0 ? 'canned_ration' : 'water_bottle',
        loot_vehicle: hash % 2 === 0 ? 'battery' : 'crowbar',
        key_item: 'passkey_hosp',
        access_card: 'passkey_hosp',
        fuel: 'fuel_can',
        police_gear: 'ammo_9mm',
        document: 'doc_autopsy',
        clue: 'doc_evac',
      };
      const itemId = rewardMap[category] ?? 'bandage';
      const qty = itemId === 'ammo_9mm' ? 12 : 1;
      const def = ITEM_CATALOG[itemId];
      setCollectedAnchors((prev) => [...prev, anchorId]);
      setCharacters((prev) => {
        const c = prev[activeId];
        const exists = c.inventory.find((i) => i.itemId === itemId);
        const nextInv = exists
          ? c.inventory.map((i) => (i.itemId === itemId ? { ...i, qty: i.qty + qty } : i))
          : [...c.inventory, { itemId, qty, condition: 82 }];
        return { ...prev, [activeId]: { ...c, inventory: nextInv } };
      });
      showToast(`Collected ${def.name} (${label})`);
      return true;
    },
    [collectedAnchors, activeId, showToast]
  );

  const applyDamage = useCallback(
    (charId: string, amount: number, part: keyof CharacterRuntimeState['injuries'], infectionDelta = 0) => {
      setCharacters((prev) => {
        const c = prev[charId];
        if (!c) return prev;
        const inj = { ...c.injuries };
        const n = { ...c.needs };
        if (typeof inj[part] === 'number') {
          (inj[part] as number) = Math.max(0, (inj[part] as number) - amount);
        }
        if (amount >= 12) inj.bleeding = true;
        if (amount >= 25 && (part === 'leftLeg' || part === 'rightLeg')) inj.fracture = true;
        inj.pain = Math.min(100, inj.pain + amount * 0.9);
        if (infectionDelta > 0) n.infection = Math.min(100, n.infection + infectionDelta);
        const hp = Math.max(0, c.health - amount * 0.85);
        if (hp <= 0) {
          inj.dead = true;
          inj.unconscious = true;
        }
        return { ...prev, [charId]: { ...c, health: hp, injuries: inj, needs: n } };
      });
    },
    []
  );

  const setCompanionCommand = useCallback(
    (id: string | 'all', cmd: CompanionCommand, target?: [number, number, number]) => {
      setCharacters((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((cid) => {
          if (cid === activeId || !next[cid].isRecruited) return;
          if (id === 'all' || id === cid) {
            next[cid] = { ...next[cid], command: cmd, moveTarget: target ?? null };
          }
        });
        return next;
      });
      showToast(`Command issued: ${cmd.toUpperCase()} (${id === 'all' ? 'GROUP' : id.toUpperCase()})`);
    },
    [activeId, showToast]
  );

  const setCompanionRole = useCallback((id: string, role: GroupRole) => {
    setCharacters((prev) => {
      const c = prev[id];
      if (!c) return prev;
      return { ...prev, [id]: { ...c, role } };
    });
  }, []);

  const setCompanionPos = useCallback((id: string, pos: [number, number, number], yaw: number) => {
    setCharacters((prev) => {
      const c = prev[id];
      if (!c) return prev;
      return { ...prev, [id]: { ...c, pos, yaw } };
    });
  }, []);

  const chooseDialogueOption = useCallback(
    (charId: string, choice: DialogueChoice) => {
      setCharacters((prev) => {
        const c = prev[charId];
        if (!c) return prev;
        const rel = { ...c.relationship };
        rel.trust = Math.max(0, Math.min(100, rel.trust + (choice.trustDelta ?? 0)));
        rel.loyalty = Math.max(0, Math.min(100, rel.loyalty + (choice.loyaltyDelta ?? 0)));
        rel.fear = Math.max(0, Math.min(100, rel.fear + (choice.fearDelta ?? 0)));
        rel.stress = Math.max(0, Math.min(100, rel.stress + (choice.stressDelta ?? 0)));
        rel.opinion =
          rel.trust >= 75
            ? 'Deeply trusts you'
            : rel.trust >= 55
            ? 'Reliable ally'
            : rel.trust >= 35
            ? 'Guarded'
            : 'Distrustful';
        return {
          ...prev,
          [charId]: {
            ...c,
            isRecruited: choice.recruit ? true : c.isRecruited,
            command: choice.recruit ? 'follow' : c.command,
            relationship: rel,
          },
        };
      });
      if (choice.decisionFlag) {
        setStoryFlags((prev) => (prev.includes(choice.decisionFlag!) ? prev : [...prev, choice.decisionFlag!]));
      }
      if (choice.recruit) {
        const prof = profiles.find((p) => p.id === charId);
        showToast(`${prof?.name ?? charId} joined your group!`);
      }
    },
    [profiles, showToast]
  );

  const saveGame = useCallback(
    (isCheckpoint = false): boolean => {
      const live = liveTransformRef.current;
      const updatedChars = {
        ...characters,
        [activeId]: {
          ...characters[activeId],
          pos: [live.x, live.fy, live.z] as [number, number, number],
          yaw: live.yaw,
          pitch: live.pitch,
        },
      };
      const cpPos: [number, number, number] = isCheckpoint ? [live.x, live.fy, live.z] : checkpointPos;
      const cpYaw = isCheckpoint ? live.yaw : checkpointYaw;
      if (isCheckpoint) {
        setCheckpointPos(cpPos);
        setCheckpointYaw(cpYaw);
      }
      const savedAt = new Date().toLocaleTimeString();
      const ok = writeSaveSnapshot({
        version: 2,
        savedAt,
        characterSelected,
        activeCharacterId: activeId,
        checkpointPos: cpPos,
        checkpointYaw: cpYaw,
        collectedAnchorIds: collectedAnchors,
        storyFlags,
        characters: updatedChars,
      });
      if (ok) {
        setLastSaveTime(savedAt);
        showToast(isCheckpoint ? 'Checkpoint saved.' : 'Progress saved.');
      }
      return ok;
    },
    [characters, activeId, characterSelected, checkpointPos, checkpointYaw, collectedAnchors, storyFlags, showToast]
  );

  const loadGame = useCallback((): { pos: [number, number, number]; yaw: number; pitch: number } | null => {
    const snap = readSaveSnapshot();
    if (!snap) {
      showToast('No save file found.');
      return null;
    }
    setCharacters(snap.characters);
    setActiveId(snap.activeCharacterId);
    setCharacterSelected(snap.characterSelected !== false);
    setCollectedAnchors(snap.collectedAnchorIds);
    setStoryFlags(snap.storyFlags);
    setCheckpointPos(snap.checkpointPos);
    setCheckpointYaw(snap.checkpointYaw);
    setLastSaveTime(snap.savedAt);
    const ac = snap.characters[snap.activeCharacterId];
    const pose: { pos: [number, number, number]; yaw: number; pitch: number } | null = ac
      ? { pos: [...ac.pos] as [number, number, number], yaw: ac.yaw, pitch: ac.pitch }
      : null;
    if (pose) {
      liveTransformRef.current = { x: pose.pos[0], fy: pose.pos[1], z: pose.pos[2], yaw: pose.yaw, pitch: pose.pitch };
    }
    setSyncRevision((r) => r + 1);
    showToast(`Loaded save from ${snap.savedAt}`);
    return pose;
  }, [showToast]);

  const resetSave = useCallback(() => {
    clearSaveSnapshot();
    setCharacters(buildInitialCharacters());
    setCharacterSelected(false);
    setCollectedAnchors([]);
    setStoryFlags([]);
    setCheckpointPos([0, 0, 42]);
    setCheckpointYaw(0);
    setLastSaveTime(null);
    showToast('Save data cleared.');
  }, [showToast]);

  const respawnActiveAtCheckpoint = useCallback(() => {
    setCharacters((prev) => {
      const c = prev[activeId];
      return {
        ...prev,
        [activeId]: {
          ...c,
          pos: [...checkpointPos] as [number, number, number],
          yaw: checkpointYaw,
          health: 75,
          injuries: {
            head: 100,
            torso: 85,
            leftArm: 90,
            rightArm: 90,
            leftLeg: 90,
            rightLeg: 90,
            bleeding: false,
            fracture: false,
            pain: 10,
            unconscious: false,
            dead: false,
          },
        },
      };
    });
    liveTransformRef.current = { x: checkpointPos[0], fy: checkpointPos[1], z: checkpointPos[2], yaw: checkpointYaw, pitch: 0.06 };
    setSyncRevision((r) => r + 1);
    showToast('Respawned at last checkpoint.');
    return { pos: [...checkpointPos] as [number, number, number], yaw: checkpointYaw, pitch: 0.06 };
  }, [activeId, checkpointPos, checkpointYaw, showToast]);

  const getHasSave = useCallback(() => Boolean(readSaveSnapshot()), []);

  const value = useMemo<CharacterContextValue>(
    () => ({
      profiles,
      characters,
      activeId,
      activeProfile,
      activeState,
      collectedAnchors,
      storyFlags,
      lastSaveTime,
      checkpointPos,
      toast,
      characterSelected,
      selectInitialCharacter,
      updateCustomization,
      switchCharacter,
      syncActiveTransform,
      setActiveMovementSnapshot,
      useItem,
      dropItem,
      equipItem,
      transferItem,
      reloadActiveWeapon,
      fireActiveWeapon,
      quickSwitchWeapon,
      grantItemToActive,
      repairActiveWeapon,
      collectWorldAnchor,
      applyDamage,
      setCompanionCommand,
      setCompanionRole,
      setCompanionPos,
      chooseDialogueOption,
      saveGame,
      loadGame,
      resetSave,
      respawnActiveAtCheckpoint,
      gainSkillXp,
      getHasSave,
      showToast,
      setSimulationPaused,
      syncRevision,
    }),
    [
      profiles,
      characters,
      activeId,
      activeProfile,
      activeState,
      collectedAnchors,
      storyFlags,
      lastSaveTime,
      checkpointPos,
      toast,
      characterSelected,
      selectInitialCharacter,
      updateCustomization,
      switchCharacter,
      syncActiveTransform,
      setActiveMovementSnapshot,
      useItem,
      dropItem,
      equipItem,
      transferItem,
      reloadActiveWeapon,
      fireActiveWeapon,
      quickSwitchWeapon,
      grantItemToActive,
      repairActiveWeapon,
      collectWorldAnchor,
      applyDamage,
      setCompanionCommand,
      setCompanionRole,
      setCompanionPos,
      chooseDialogueOption,
      saveGame,
      loadGame,
      resetSave,
      respawnActiveAtCheckpoint,
      gainSkillXp,
      getHasSave,
      showToast,
      setSimulationPaused,
      syncRevision,
    ]
  );

  return <CharacterContext.Provider value={value}>{children}</CharacterContext.Provider>;
}

export function useCharacters(): CharacterContextValue {
  const ctx = useContext(CharacterContext);
  if (!ctx) throw new Error('useCharacters must be used within CharacterProvider');
  return ctx;
}
