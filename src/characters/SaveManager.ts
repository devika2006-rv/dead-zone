import type { SaveSnapshot } from './types';

const SAVE_KEY = 'dead_zone_save_v1';

export function writeSaveSnapshot(snapshot: SaveSnapshot): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function readSaveSnapshot(): SaveSnapshot | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveSnapshot;
    if (!parsed || (parsed.version !== 1 && parsed.version !== 2) || !parsed.characters) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSaveSnapshot(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore storage errors
  }
}
