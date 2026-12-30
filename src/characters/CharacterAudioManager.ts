import type { VoiceProfile } from './types';
import { audioManager } from '../audio/AudioManager';

const INTRO_WAVS: Record<string, string> = {
  gladson: '/audio/characters/gladson_intro.wav',
  emmanuel: '/audio/characters/emmanuel_intro.wav',
  jagan: '/audio/characters/jagan_intro.wav',
  ashley: '/audio/characters/ashley_intro.wav',
  archana: '/audio/characters/archana_intro.wav',
  karthik: '/audio/characters/karthik_intro.wav',
};

/**
 * Character Voice, Companion Callouts & Realistic Weapon/Combat Audio Manager.
 * Plays REAL recorded/synthesized WAV files from /audio/characters/, /audio/companions/,
 * /audio/weapons/, and /audio/ui/ through the centralized AudioManager, with Web Speech
 * fallback for dynamic branching dialogue lines.
 */
export class CharacterAudioManager {
  private lastSpeakAt = 0;

  public setMuted(m: boolean): void {
    audioManager.updateSettings({ muted: m });
    if (m && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  /** Play real English character intro WAV file when selecting a character */
  public playCharacterIntro(charId: string, speakerName: string, subtitleText: string, profile: VoiceProfile): void {
    const url = INTRO_WAVS[charId];
    if (url) {
      audioManager.unlock();
      audioManager.playFile(url, { bus: 'voices', volume: 0.95 });
      audioManager.pushSubtitle(speakerName, subtitleText, 'dialogue', 5200);
      return;
    }
    this.speak(subtitleText, profile, true, speakerName);
  }

  /** Play real English companion callout WAV */
  public playCompanionCallout(kind: 'warn_zombie' | 'warn_boss' | 'ack_follow' | 'ack_stay' | 'need_medkit', speaker: string, text: string): void {
    audioManager.playFile(`/audio/companions/${kind}.wav`, { bus: 'voices', volume: 0.85, reverb: true });
    audioManager.pushSubtitle(speaker, text, 'dialogue', 3200);
  }

  /** Dynamic dialogue fallback via browser Web Speech synthesis + timed subtitle */
  public speak(text: string, profile: VoiceProfile, force = false, speaker = 'Survivor'): void {
    const s = audioManager.getSettings();
    if (s.muted || typeof window === 'undefined') return;
    const now = Date.now();
    if (!force && now - this.lastSpeakAt < 1800) return;
    this.lastSpeakAt = now;

    audioManager.pushSubtitle(speaker, text, 'dialogue', Math.min(5500, Math.max(2600, text.length * 55)));

    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.pitch = profile.pitch;
      utter.rate = profile.rate;
      utter.volume = Math.max(0.1, Math.min(1, s.voices * s.master));
      const voices = window.speechSynthesis.getVoices();
      const match = voices.find((v) => {
        const n = v.name.toLowerCase();
        return profile.preferredGender === 'female'
          ? n.includes('female') || n.includes('zira') || n.includes('samantha') || n.includes('aria')
          : n.includes('male') || n.includes('david') || n.includes('mark') || n.includes('daniel');
      });
      if (match) utter.voice = match;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore restricted speech APIs
    }
  }

  public playBreath(intensity: 'normal' | 'heavy' | 'injured'): void {
    audioManager.playFile('/audio/footsteps/cloth_rustle.wav', {
      bus: 'movement',
      volume: intensity === 'injured' ? 0.42 : intensity === 'heavy' ? 0.3 : 0.14,
      rate: intensity === 'injured' ? 0.7 : 0.9,
    });
  }

  public playPain(): void {
    audioManager.playFile('/audio/zombies/zombie_hit.wav', {
      bus: 'voices',
      volume: 0.45,
      rate: 1.35,
    });
  }

  private shotAlt = false;

  /** Context-aware gunshot crack (loud 44.1 kHz alternating WAVs + instant zero-latency backup!) */
  public playGunshot(indoors = false): void {
    this.shotAlt = !this.shotAlt;
    const file = indoors
      ? this.shotAlt ? '/audio/weapons/pistol_fire_int.wav' : '/audio/weapons/pistol_fire_int_v2.wav'
      : this.shotAlt ? '/audio/weapons/pistol_fire_ext.wav' : '/audio/weapons/pistol_fire_ext_v2.wav';

    audioManager.unlock();
    if (!audioManager.hasBuffer(file)) {
      // Zero-latency emergency transient punch if WAV is still decoding
      const ctx = audioManager.getContext();
      const dest = audioManager.getBus('weapons');
      if (ctx && dest) {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(185, now);
        osc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.65, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + 0.24);
      }
    }

    audioManager.playFile(file, {
      bus: 'weapons',
      volume: 1.0,
      rate: 0.94 + Math.random() * 0.12,
      reverb: indoors,
    });
    if (Math.random() < 0.3) {
      window.setTimeout(() => {
        audioManager.playFile('/audio/weapons/bullet_ricochet.wav', {
          bus: 'weapons',
          volume: 0.35,
          rate: 0.88 + Math.random() * 0.24,
        });
      }, 110);
    }
  }

  public playEmptyClick(): void {
    audioManager.playFile('/audio/weapons/pistol_empty.wav', { bus: 'weapons', volume: 0.8 });
  }

  public playWeaponReload(): void {
    audioManager.playFile('/audio/weapons/mag_out.wav', { bus: 'weapons', volume: 0.78 });
    window.setTimeout(() => {
      audioManager.playFile('/audio/weapons/mag_in.wav', { bus: 'weapons', volume: 0.85 });
    }, 260);
    window.setTimeout(() => {
      audioManager.playFile('/audio/weapons/slide_rack.wav', { bus: 'weapons', volume: 0.82 });
    }, 520);
  }

  public playMeleeSwing(): void {
    audioManager.playFile('/audio/weapons/melee_swing.wav', {
      bus: 'weapons',
      volume: 0.82,
      rate: 0.92 + Math.random() * 0.16,
    });
  }

  public playMeleeImpact(): void {
    audioManager.playFile('/audio/weapons/melee_impact.wav', { bus: 'weapons', volume: 0.9 });
  }

  public playWeaponSwitch(): void {
    audioManager.playFile('/audio/weapons/weapon_switch.wav', { bus: 'weapons', volume: 0.65 });
  }

  public playPickup(): void {
    audioManager.playFile('/audio/ui/item_pickup.wav', { bus: 'ui', volume: 0.72 });
  }

  public playUiClick(): void {
    audioManager.playFile('/audio/ui/ui_click.wav', { bus: 'ui', volume: 0.55 });
  }

  public playUiOpen(): void {
    audioManager.playFile('/audio/ui/ui_open.wav', { bus: 'ui', volume: 0.55 });
  }

  public dispose(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}
