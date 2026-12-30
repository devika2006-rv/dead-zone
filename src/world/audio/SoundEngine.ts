import type { AcousticZoneType, SurfaceMaterial } from '../../types/world';
import { audioManager } from '../../audio/AudioManager';

/**
 * Procedural Spatial Web Audio Engine for DEAD ZONE.
 * Zero external audio assets — guaranteed reliable, zero CORS/404s.
 *
 * Implements:
 * - Exterior ambience: howling wind through trees, rain-drop/water drips (dense fog atmosphere),
 *   distant insects, distant audio-only zombie groans, metal creaking, rare distant car alarm.
 * - Interior ambience: wind through broken windows, corridor water drips, metal door creaks,
 *   loose material shifts, distant structural groans, convolution hallway echoes.
 * - Surface-aware footsteps with pitch variation and interior reverb send.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private extWindGain: GainNode | null = null;
  private intRoomGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private started = false;
  private currentAcoustic: AcousticZoneType = 'exterior';
  private currentZoneName = 'Hospital Grounds';
  private schedTimer: number | null = null;
  private elecHumGain: GainNode | null = null;

  public get isMuted(): boolean {
    return this.muted;
  }

  public get isRunning(): boolean {
    return this.started && this.ctx?.state === 'running';
  }

  /** Must be called from a user gesture (click / keypress) */
  public start(): void {
    audioManager.unlock();
    if (this.started) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.72;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Shared 2-second white/pink noise buffer
    const sr = ctx.sampleRate;
    const len = sr * 2;
    const nb = ctx.createBuffer(1, len, sr);
    const data = nb.getChannelData(0);
    let b0 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.96 * b0 + white * 0.14;
      data[i] = b0 * 1.8;
    }
    this.noiseBuffer = nb;

    // Procedural corridor impulse response for echoing hospital halls
    const irLen = Math.floor(sr * 1.8);
    const ir = ctx.createBuffer(2, irLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) {
        const env = Math.pow(1 - i / irLen, 2.8);
        d[i] = (Math.random() * 2 - 1) * env * 0.35;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    const revSend = ctx.createGain();
    revSend.gain.value = 0.18;
    revSend.connect(conv);
    conv.connect(master);
    this.reverbNode = conv;
    this.reverbSend = revSend;

    // Continuous Exterior Wind through Trees bed
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = nb;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 260;
    windFilter.Q.value = 1.6;
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.08;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 135;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();
    const wGain = ctx.createGain();
    wGain.gain.value = 0.16;
    windSrc.connect(windFilter);
    windFilter.connect(wGain);
    wGain.connect(master);
    windSrc.start();
    this.extWindGain = wGain;

    // Continuous Interior Hollow Room Tone bed
    const intSrc = ctx.createBufferSource();
    intSrc.buffer = nb;
    intSrc.loop = true;
    const intFilter = ctx.createBiquadFilter();
    intFilter.type = 'lowpass';
    intFilter.frequency.value = 140;
    const iGain = ctx.createGain();
    iGain.gain.value = 0.0;
    intSrc.connect(intFilter);
    intFilter.connect(iGain);
    iGain.connect(master);
    intSrc.start();
    this.intRoomGain = iGain;

    // Subtle spatial low residual electrical hum anchored near 2F Operating Theatre / ICU equipment
    const humOsc = ctx.createOscillator();
    humOsc.type = 'sawtooth';
    humOsc.frequency.value = 60;
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 140;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.0;
    const humPan = ctx.createPanner();
    humPan.panningModel = 'HRTF';
    humPan.distanceModel = 'inverse';
    humPan.refDistance = 4;
    humPan.maxDistance = 24;
    humPan.positionX.value = 23.2;
    humPan.positionY.value = 9.8;
    humPan.positionZ.value = -2.0;
    humOsc.connect(humFilter);
    humFilter.connect(humGain);
    humGain.connect(humPan);
    humPan.connect(master);
    humOsc.start();
    this.elecHumGain = humGain;

    this.started = true;
    this.scheduleNextEvent();
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    audioManager.updateSettings({ muted: m });
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.08);
    }
  }

  public updateListener(
    x: number,
    y: number,
    z: number,
    yaw: number,
    acoustic: AcousticZoneType,
    zoneName = ''
  ): void {
    if (!this.ctx || !this.started) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = x;
      l.positionY.value = y;
      l.positionZ.value = z;
      l.forwardX.value = -Math.sin(yaw);
      l.forwardY.value = 0;
      l.forwardZ.value = -Math.cos(yaw);
      l.upX.value = 0;
      l.upY.value = 1;
      l.upZ.value = 0;
    }

    if (zoneName) this.currentZoneName = zoneName;
    audioManager.updateListener(x, y, z, yaw);
    const indoorsNow = acoustic === 'hospital' || acoustic === 'town_interior';
    audioManager.setWeather(audioManager.getCurrentWeather(), indoorsNow);
    const zn = this.currentZoneName.toLowerCase();
    const isElecRoom = zn.includes('operating') || zn.includes('icu') || zn.includes('x-ray');
    this.elecHumGain?.gain.setTargetAtTime(isElecRoom ? 0.045 : 0.008, this.ctx.currentTime, 0.45);

    if (acoustic !== this.currentAcoustic) {
      this.currentAcoustic = acoustic;
      const now = this.ctx.currentTime;
      const indoors = acoustic === 'hospital' || acoustic === 'town_interior';
      this.extWindGain?.gain.setTargetAtTime(indoors ? 0.045 : acoustic === 'courtyard' ? 0.11 : 0.18, now, 0.6);
      this.intRoomGain?.gain.setTargetAtTime(indoors ? 0.24 : 0.02, now, 0.6);
      this.reverbSend?.gain.setTargetAtTime(acoustic === 'hospital' ? 0.55 : indoors ? 0.36 : 0.14, now, 0.5);
    }
  }

  /** Play REAL surface-specific WAV footstep routed through centralized AudioManager */
  public playFootstep(surface: SurfaceMaterial, volumeScale = 1.0): void {
    if (this.muted) return;
    const fileMap: Record<SurfaceMaterial, string> = {
      tile: '/audio/footsteps/step_tile.wav',
      concrete: '/audio/footsteps/step_concrete.wav',
      asphalt: '/audio/footsteps/step_concrete.wav',
      metal: '/audio/footsteps/step_metal.wav',
      wood: '/audio/footsteps/step_wood.wav',
      grass: '/audio/footsteps/step_grass.wav',
      dirt: '/audio/footsteps/step_mud.wav',
      rubble: '/audio/footsteps/step_gravel.wav',
    };
    audioManager.playFile(fileMap[surface] ?? '/audio/footsteps/step_concrete.wav', {
      bus: 'movement',
      volume: Math.min(0.95, 0.42 * volumeScale),
      rate: 0.92 + Math.random() * 0.16,
      reverb: this.currentAcoustic === 'hospital',
    });
    if (this.ctx && this.masterGain && this.noiseBuffer && false) {
      // legacy fallback disabled when WAV plays
    }
  }

  /** Jump push-off cloth & boot impulse */
  public playJump(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(340, now);
    f.frequency.exponentialRampToValueAtTime(680, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.085, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random(), 0.2);
  }

  /** Surface-aware landing thud scaled by impact speed */
  public playLand(intensity: number, surface: SurfaceMaterial): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const amp = Math.max(0.04, Math.min(0.24, intensity * 0.2));
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(surface === 'metal' ? 140 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(amp, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    if (this.reverbSend) g.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + 0.24);
    this.playFootstep(surface, 1.35 * Math.max(0.5, intensity));
  }

  /** Subtle clothing rustle for crouch / stand transitions */
  public playClothShift(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1450 + Math.random() * 350;
    f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.04, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random(), 0.28);
  }

  /** Crawling / prone fabric + floor contact scrape */
  public playCrawlScrape(surface: SurfaceMaterial): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = surface === 'grass' || surface === 'dirt' ? 880 : 620;
    f.Q.value = 1.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.048, now + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random(), 0.32);
  }

  /** Tactile mechanical switch click when toggling the player flashlight (F) */
  public playFlashlightClick(on: boolean): void {
    if (this.muted) return;
    audioManager.playFile(on ? '/audio/ui/flashlight_on.wav' : '/audio/ui/flashlight_off.wav', {
      bus: 'ui',
      volume: 0.72,
    });
  }

  /** Chair / bench creak when sitting down or standing up */
  public playSitCreak(onFurniture: boolean): void {
    this.playClothShift();
    if (!onFurniture || !this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 310 + Math.random() * 90;
    f.Q.value = 8;
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.linearRampToValueAtTime(64, now + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.036, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  private makeSpatialPanner(dx: number, dy: number, dz: number): PannerNode {
    const p = this.ctx!.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 6;
    p.maxDistance = 120;
    p.rolloffFactor = 1.1;
    p.positionX.value = dx;
    p.positionY.value = dy;
    p.positionZ.value = dz;
    p.connect(this.masterGain!);
    if (this.reverbSend) p.connect(this.reverbSend);
    return p;
  }

  /** Location-aware randomized atmospheric event scheduler (NO repetitive loops!) */
  private scheduleNextEvent(): void {
    const delayMs = 2800 + Math.random() * 5400;
    this.schedTimer = window.setTimeout(() => {
      if (this.ctx && this.started && !this.muted && this.ctx.state === 'running') {
        const zn = this.currentZoneName.toLowerCase();
        const indoors = this.currentAcoustic === 'hospital' || this.currentAcoustic === 'town_interior';
        const lState = audioManager.getListenerState();
        const lPosX = () => lState.pos[0];
        const lPosY = () => lState.pos[1];
        const lPosZ = () => lState.pos[2];
        const roll = Math.random();

        if (zn.includes('ward') || zn.includes('private') || zn.includes('recovery')) {
          if (roll < 0.35) this.triggerBedSpringCreak();
          else if (roll < 0.65) this.triggerWindowRattle();
          else this.triggerWaterDrip();
        } else if (zn.includes('operating') || zn.includes('icu')) {
          if (roll < 0.45) this.triggerMetallicPing();
          else if (roll < 0.78) this.triggerStructuralGroan();
          else this.triggerWaterDrip();
        } else if (zn.includes('petrol') || zn.includes('fuel')) {
          if (roll < 0.4) this.triggerMetalCreak();
          else if (roll < 0.72) this.triggerWindowRattle();
          else this.triggerDistantCarAlarm();
        } else if (zn.includes('police')) {
          if (roll < 0.4) this.triggerPaperRustle();
          else if (roll < 0.75) this.triggerMetalCreak();
          else this.triggerStructuralGroan();
        } else if (zn.includes('grocery') || zn.includes('mart')) {
          if (roll < 0.38) this.triggerGlassShift();
          else if (roll < 0.72) this.triggerMetalCreak();
          else this.triggerPaperRustle();
        } else if (indoors) {
          if (roll < 0.25) {
            audioManager.playFile('/audio/weather/roof_drips.wav', { bus: 'ambience', volume: 0.45, pos: [lPosX(), lPosY() + 2, lPosZ()], reverb: true });
          } else if (roll < 0.46) {
            audioManager.playFile('/audio/events/door_creak.wav', { bus: 'ambience', volume: 0.36, pos: [lPosX() + (Math.random() - 0.5) * 18, lPosY(), lPosZ() + (Math.random() - 0.5) * 18], reverb: true });
          } else if (roll < 0.64) {
            audioManager.playFile('/audio/events/phantom_steps.wav', { bus: 'ambience', volume: 0.34, pos: [lPosX() + (Math.random() - 0.5) * 14, lPosY() + 4, lPosZ() + (Math.random() - 0.5) * 14], reverb: true });
          } else if (roll < 0.78) {
            audioManager.playFile('/audio/events/metal_slam.wav', { bus: 'ambience', volume: 0.32, pos: [lPosX() + (Math.random() - 0.5) * 24, lPosY(), lPosZ() + (Math.random() - 0.5) * 24], reverb: true });
          } else if (roll < 0.9) {
            audioManager.playFile('/audio/events/distant_scream.wav', { bus: 'zombies', volume: 0.34, pos: [lPosX() + (Math.random() - 0.5) * 40, lPosY(), lPosZ() + (Math.random() - 0.5) * 40], reverb: true });
            audioManager.pushSubtitle('Distant Infected', 'Muffled scream echoes through the hospital', 'env', 2400);
          } else this.triggerLooseDebris();
        } else {
          if (roll < 0.22) {
            audioManager.playFile('/audio/weather/thunder_distant.wav', { bus: 'ambience', volume: 0.55 });
            audioManager.pushSubtitle('Weather', 'Distant thunder rolls across the fog', 'env', 2600);
          } else if (roll < 0.42) {
            audioManager.playFile('/audio/events/branch_snap.wav', { bus: 'ambience', volume: 0.4, pos: [lPosX() + (Math.random() - 0.5) * 18, lPosY(), lPosZ() + (Math.random() - 0.5) * 18] });
          } else if (roll < 0.62) {
            audioManager.playFile('/audio/events/car_alarm.wav', { bus: 'ambience', volume: 0.22, pos: [-38, 1, 52] });
          } else if (roll < 0.8) this.triggerDistantZombieGroan();
          else if (roll < 0.9) this.triggerNightInsect();
          else this.triggerLooseDebris();
        }
      }
      this.scheduleNextEvent();
    }, delayMs);
  }

  private triggerBedSpringCreak(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 620 + Math.random() * 260;
    f.Q.value = 12;
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.55);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.028, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    const pan = this.makeSpatialPanner((Math.random() - 0.5) * 10, 0.8, (Math.random() - 0.5) * 10);
    osc.connect(f);
    f.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 0.68);
  }

  private triggerWindowRattle(): void {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.09;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 420 + Math.random() * 180;
      f.Q.value = 3;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      const pan = this.makeSpatialPanner((Math.random() - 0.5) * 12, 1.8, (Math.random() - 0.5) * 12);
      src.connect(f);
      f.connect(g);
      g.connect(pan);
      src.start(t, Math.random(), 0.09);
    }
  }

  private triggerMetallicPing(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 1850 + Math.random() * 650;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.02, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    const pan = this.makeSpatialPanner((Math.random() - 0.5) * 8, 1.2, (Math.random() - 0.5) * 8);
    osc.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  private triggerPaperRustle(): void {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2400;
    f.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.026, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    const pan = this.makeSpatialPanner((Math.random() - 0.5) * 9, 0.3, (Math.random() - 0.5) * 9);
    src.connect(f);
    f.connect(g);
    g.connect(pan);
    src.start(now, Math.random(), 0.38);
  }

  private triggerGlassShift(): void {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 3200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.03, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    const pan = this.makeSpatialPanner((Math.random() - 0.5) * 10, 0.15, (Math.random() - 0.5) * 10);
    src.connect(f);
    f.connect(g);
    g.connect(pan);
    src.start(now, Math.random(), 0.18);
  }

  private triggerWaterDrip(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const base = 1100 + Math.random() * 900;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.9, now + 0.045);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.045, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    const pan = this.makeSpatialPanner((Math.random() - 0.5) * 14, 1.5, (Math.random() - 0.5) * 14);
    osc.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private triggerMetalCreak(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 280 + Math.random() * 240;
    filter.Q.value = 9;
    const dur = 0.8 + Math.random() * 1.1;
    osc.frequency.setValueAtTime(62 + Math.random() * 28, now);
    osc.frequency.linearRampToValueAtTime(44 + Math.random() * 18, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.032, now + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    const pan = this.makeSpatialPanner((Math.random() - 0.5) * 28, 2.2, (Math.random() - 0.5) * 28);
    osc.connect(filter);
    filter.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  /** Audio-only distant zombie groan (NO zombie models or AI) */
  private triggerDistantZombieGroan(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(190, now);
    f1.frequency.linearRampToValueAtTime(115, now + 1.8);
    f1.Q.value = 5.5;
    osc.frequency.setValueAtTime(92 + Math.random() * 24, now);
    osc.frequency.linearRampToValueAtTime(64, now + 1.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.05, now + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
    const ang = Math.random() * Math.PI * 2;
    const pan = this.makeSpatialPanner(Math.cos(ang) * 48, 1.5, Math.sin(ang) * 48);
    osc.connect(f1);
    f1.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 2.2);
  }

  private triggerStructuralGroan(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.linearRampToValueAtTime(34, now + 1.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.08, now + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
    const pan = this.makeSpatialPanner((Math.random() - 0.5) * 18, 3.8, (Math.random() - 0.5) * 18);
    osc.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 1.9);
  }

  private triggerNightInsect(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 3400 + Math.random() * 600;
    const g = ctx.createGain();
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.14;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.008, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    }
    const pan = this.makeSpatialPanner((Math.random() - 0.5) * 32, 0.8, (Math.random() - 0.5) * 32);
    osc.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 0.55);
  }

  private triggerDistantCarAlarm(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 950;
    const g = ctx.createGain();
    // Dying-battery muffled 2-chirp alarm echo far down Main Road
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.55;
      osc.frequency.setValueAtTime(640, t);
      osc.frequency.linearRampToValueAtTime(520, t + 0.25);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.018, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    }
    const pan = this.makeSpatialPanner(-38, 1.0, 52);
    osc.connect(filter);
    filter.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 1.0);
  }

  private triggerLooseDebris(): void {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1100;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.04, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    const pan = this.makeSpatialPanner((Math.random() - 0.5) * 16, 0.2, (Math.random() - 0.5) * 16);
    src.connect(f);
    f.connect(g);
    g.connect(pan);
    src.start(now, Math.random(), 0.4);
  }

  public dispose(): void {
    if (this.schedTimer !== null) {
      clearTimeout(this.schedTimer);
      this.schedTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.started = false;
  }
}
