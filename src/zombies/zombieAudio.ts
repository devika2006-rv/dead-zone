import type { ZombieArchetype } from './types';
import { audioManager } from '../audio/AudioManager';

const CHASE_SCREAMS = [
  '/audio/zombies/scream_chase_1.wav',
  '/audio/zombies/scream_chase_2.wav',
  '/audio/zombies/roar_aggressive_1.wav',
  '/audio/zombies/roar_aggressive_2.wav',
];

const HEAVY_ROARS = [
  '/audio/zombies/roar_aggressive_1.wav',
  '/audio/zombies/roar_aggressive_2.wav',
  '/audio/zombies/growl_heavy.wav',
];

/**
 * High-Impact Spatial 3D Zombie Vocal Manager powered by 14 distinct 44.1 kHz
 * multi-formant infected WAV recordings routed through the compressed HRTF AudioManager.
 */
export class ZombieAudioManager {
  private lastUrl = '';

  public setMuted(m: boolean): void {
    audioManager.updateSettings({ muted: m });
  }

  public updateListener(x: number, y: number, z: number, yaw: number): void {
    audioManager.updateListener(x, y, z, yaw);
  }

  private pickNonRepeat(list: string[]): string {
    const filtered = list.filter((u) => u !== this.lastUrl);
    const pool = filtered.length > 0 ? filtered : list;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    this.lastUrl = picked;
    return picked;
  }

  private pickFile(
    arch: ZombieArchetype,
    mode: 'idle' | 'alert' | 'scream' | 'hit' | 'death' | 'attack' | 'crawl'
  ): string {
    if (mode === 'death') return '/audio/zombies/zombie_death.wav';
    if (mode === 'hit') return '/audio/zombies/zombie_hit.wav';
    if (mode === 'attack') return '/audio/zombies/zombie_attack.wav';
    if (mode === 'scream') return '/audio/zombies/shriek_screamer.wav';
    if (mode === 'crawl' || arch.isCrawler) return '/audio/zombies/crawler_drag.wav';
    if (arch.id === 'chief_surgeon') return '/audio/zombies/boss_surgeon_roar.wav';
    if (arch.id === 'warden_brute') return '/audio/zombies/boss_warden_roar.wav';
    if (arch.voiceKind === 'shriek') return '/audio/zombies/shriek_screamer.wav';
    if (mode === 'alert') {
      if (arch.voiceKind === 'snarl' || arch.id === 'runner' || arch.id === 'feral') {
        return this.pickNonRepeat(CHASE_SCREAMS);
      }
      if (arch.voiceKind === 'deep_roar' || arch.id === 'heavy' || arch.id === 'security') {
        return this.pickNonRepeat(HEAVY_ROARS);
      }
      return this.pickNonRepeat(['/audio/zombies/scream_chase_1.wav', '/audio/zombies/roar_aggressive_1.wav', '/audio/zombies/snarl_feral.wav']);
    }
    if (arch.voiceKind === 'snarl') return '/audio/zombies/snarl_feral.wav';
    if (arch.voiceKind === 'deep_roar') return '/audio/zombies/growl_heavy.wav';
    if (arch.voiceKind === 'rasp') return '/audio/zombies/rasp_nurse.wav';
    return '/audio/zombies/groan_slow.wav';
  }

  public playVocal(
    arch: ZombieArchetype,
    pos: [number, number, number],
    mode: 'idle' | 'alert' | 'scream' | 'hit' | 'death' | 'attack' | 'crawl'
  ): void {
    const url = this.pickFile(arch, mode);
    const rateJitter = 0.88 + Math.random() * 0.24;
    const rate = Math.max(0.72, Math.min(1.38, arch.voicePitch * rateJitter));
    const vol =
      mode === 'scream' ? 1.0 :
      mode === 'attack' ? 0.96 :
      mode === 'alert' ? 0.94 :
      mode === 'death' ? 0.88 :
      mode === 'hit' ? 0.86 :
      0.68;

    audioManager.playFile(url, {
      bus: 'zombies',
      volume: vol,
      rate,
      pos,
      refDistance: 6.5,
      maxDistance: mode === 'scream' || arch.tier === 'boss' ? 98 : 72,
      reverb: true,
    });

    if (mode === 'scream') {
      audioManager.pushSubtitle(arch.name, 'Piercing infected shriek', 'zombie', 2800, pos);
    } else if (arch.tier === 'boss' && (mode === 'alert' || mode === 'attack')) {
      audioManager.pushSubtitle(arch.name, 'Deafening guttural roar', 'zombie', 2400, pos);
    } else if (mode === 'alert') {
      audioManager.pushSubtitle(arch.name, 'Aggressive roar / snarl', 'zombie', 1800, pos);
    }
  }

  public dispose(): void {
    // Managed by centralized audioManager
  }
}
