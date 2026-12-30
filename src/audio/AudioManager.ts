export type AudioBusName =
  | 'music'
  | 'ambience'
  | 'zombies'
  | 'voices'
  | 'weapons'
  | 'movement'
  | 'ui';

export type AudioPreset = 'cinematic' | 'immersive' | 'performance';
export type OutputMode = 'headphones' | 'speakers';
export type MusicMood = 'safe' | 'exploration' | 'tension' | 'chase' | 'boss' | 'story';
export type WeatherMode = 'fog' | 'rain_light' | 'rain_heavy';

export interface AudioSettings {
  master: number;
  music: number;
  ambience: number;
  zombies: number;
  voices: number;
  weapons: number;
  movement: number;
  ui: number;
  muted: boolean;
  spatialAudio: boolean;
  outputMode: OutputMode;
  preset: AudioPreset;
  subtitlesEnabled: boolean;
  subtitleSize: 'sm' | 'md' | 'lg';
  directionalIndicators: boolean;
}

export interface SubtitleEntry {
  id: number;
  speaker: string;
  text: string;
  kind: 'dialogue' | 'zombie' | 'env';
  angleDeg?: number; // relative to player forward (0 = ahead, 90 = right, -90 = left, 180 = behind)
  expiresAt: number;
}

const SETTINGS_KEY = 'dead_zone_audio_settings_v1';

const PRELOAD_URLS = [
  '/audio/weapons/pistol_fire_ext.wav',
  '/audio/weapons/pistol_fire_int.wav',
  '/audio/weapons/pistol_fire_ext_v2.wav',
  '/audio/weapons/pistol_fire_int_v2.wav',
  '/audio/weapons/pistol_empty.wav',
  '/audio/weapons/mag_out.wav',
  '/audio/weapons/mag_in.wav',
  '/audio/weapons/slide_rack.wav',
  '/audio/weapons/melee_swing.wav',
  '/audio/weapons/melee_impact.wav',
  '/audio/weapons/bullet_ricochet.wav',
  '/audio/weapons/weapon_switch.wav',
  '/audio/zombies/shriek_screamer.wav',
  '/audio/zombies/scream_chase_1.wav',
  '/audio/zombies/scream_chase_2.wav',
  '/audio/zombies/roar_aggressive_1.wav',
  '/audio/zombies/roar_aggressive_2.wav',
  '/audio/zombies/snarl_feral.wav',
  '/audio/zombies/growl_heavy.wav',
  '/audio/zombies/groan_slow.wav',
  '/audio/zombies/rasp_nurse.wav',
  '/audio/zombies/boss_surgeon_roar.wav',
  '/audio/zombies/boss_warden_roar.wav',
  '/audio/zombies/zombie_hit.wav',
  '/audio/zombies/zombie_attack.wav',
  '/audio/zombies/zombie_death.wav',
  '/audio/events/distant_scream.wav',
];

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  master: 0.92,
  music: 0.62,
  ambience: 0.72,
  zombies: 1.0,
  voices: 0.95,
  weapons: 1.0,
  movement: 0.78,
  ui: 0.65,
  muted: false,
  spatialAudio: true,
  outputMode: 'headphones',
  preset: 'cinematic',
  subtitlesEnabled: true,
  subtitleSize: 'md',
  directionalIndicators: true,
};

function loadAudioSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return { ...DEFAULT_AUDIO_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

export interface PlayOptions {
  bus: AudioBusName;
  volume?: number;
  rate?: number;
  pos?: [number, number, number];
  maxDistance?: number;
  refDistance?: number;
  occluded?: boolean;
  reverb?: boolean;
}

class DeadZoneAudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private busGains = new Map<AudioBusName, GainNode>();
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private inflightLoads = new Map<string, Promise<AudioBuffer | null>>();
  private settings: AudioSettings = loadAudioSettings();
  private listenerPos: [number, number, number] = [0, 1.65, 42];
  private listenerYaw = 0;
  private activeOneShots = 0;
  private maxOneShots = 22;
  private preloaded = false;

  // Looping stems
  private musicNodes = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
  private currentMood: MusicMood = 'safe';
  private ambienceNodes = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
  private currentWeather: WeatherMode = 'fog';
  private visListenerAttached = false;

  // Subtitles & listener notification
  private subtitles: SubtitleEntry[] = [];
  private nextSubId = 1;
  private subListeners = new Set<(subs: SubtitleEntry[]) => void>();
  private settingsListeners = new Set<(s: AudioSettings) => void>();

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public getCurrentMood(): MusicMood {
    return this.currentMood;
  }

  public getCurrentWeather(): WeatherMode {
    return this.currentWeather;
  }

  public subscribeSettings(cb: (s: AudioSettings) => void): () => void {
    this.settingsListeners.add(cb);
    cb(this.getSettings());
    return () => this.settingsListeners.delete(cb);
  }

  public subscribeSubtitles(cb: (subs: SubtitleEntry[]) => void): () => void {
    this.subListeners.add(cb);
    cb([...this.subtitles]);
    return () => this.subListeners.delete(cb);
  }

  public pushSubtitle(
    speaker: string,
    text: string,
    kind: SubtitleEntry['kind'],
    durationMs = 3600,
    sourcePos?: [number, number, number]
  ): void {
    if (!this.settings.subtitlesEnabled) return;
    let angleDeg: number | undefined;
    if (sourcePos && this.settings.directionalIndicators) {
      const dx = sourcePos[0] - this.listenerPos[0];
      const dz = sourcePos[2] - this.listenerPos[2];
      const worldAng = Math.atan2(dx, -dz);
      const rel = worldAng + this.listenerYaw;
      angleDeg = Math.round((((rel * 180) / Math.PI + 540) % 360) - 180);
    }
    const entry: SubtitleEntry = {
      id: this.nextSubId++,
      speaker,
      text,
      kind,
      angleDeg,
      expiresAt: Date.now() + durationMs,
    };
    this.subtitles = [...this.subtitles.slice(-2), entry];
    this.emitSubtitles();
    window.setTimeout(() => {
      const now = Date.now();
      this.subtitles = this.subtitles.filter((s) => s.expiresAt > now);
      this.emitSubtitles();
    }, durationMs + 50);
  }

  private emitSubtitles(): void {
    const snap = [...this.subtitles];
    this.subListeners.forEach((cb) => cb(snap));
  }

  public updateSettings(patch: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...patch };
    if (patch.preset) {
      this.maxOneShots = patch.preset === 'performance' ? 8 : 16;
      if (this.reverbSend && this.ctx) {
        const revLvl = patch.preset === 'performance' ? 0.08 : patch.preset === 'immersive' ? 0.28 : 0.22;
        this.reverbSend.gain.setTargetAtTime(revLvl, this.ctx.currentTime, 0.2);
      }
    }
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore storage quota errors
    }
    this.applyBusVolumes();
    const snap = this.getSettings();
    this.settingsListeners.forEach((cb) => cb(snap));
  }

  public applyPreset(preset: AudioPreset): void {
    if (preset === 'cinematic') {
      this.updateSettings({ preset, music: 0.65, ambience: 0.78, zombies: 0.88, voices: 1.0, weapons: 0.94, movement: 0.72 });
    } else if (preset === 'immersive') {
      this.updateSettings({ preset, music: 0.28, ambience: 0.92, zombies: 1.0, voices: 0.95, weapons: 0.92, movement: 0.85, spatialAudio: true });
    } else {
      this.updateSettings({ preset, music: 0.35, ambience: 0.55, zombies: 0.85, voices: 0.9, weapons: 0.85, movement: 0.65 });
    }
  }

  public unlock(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    }
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;

    const ctx = new AC();
    this.ctx = ctx;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 18;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    comp.connect(ctx.destination);

    const master = ctx.createGain();
    master.gain.value = this.settings.muted ? 0 : this.settings.master;
    master.connect(comp);
    this.masterGain = master;

    const buses: AudioBusName[] = ['music', 'ambience', 'zombies', 'voices', 'weapons', 'movement', 'ui'];
    for (const b of buses) {
      const g = ctx.createGain();
      g.gain.value = this.settings[b];
      g.connect(master);
      this.busGains.set(b, g);
    }

    // Shared procedural corridor impulse response for echoing hospital halls
    const sr = ctx.sampleRate;
    const irLen = Math.floor(sr * 1.9);
    const ir = ctx.createBuffer(2, irLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) {
        const env = Math.pow(1 - i / irLen, 2.7);
        d[i] = (Math.random() * 2 - 1) * env * 0.36;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    const revSend = ctx.createGain();
    revSend.gain.value = this.settings.preset === 'performance' ? 0.08 : 0.22;
    revSend.connect(conv);
    conv.connect(master);
    this.reverbNode = conv;
    this.reverbSend = revSend;

    if (!this.visListenerAttached) {
      this.visListenerAttached = true;
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden && this.ctx.state === 'running') {
          void this.ctx.suspend();
        } else if (!document.hidden && this.ctx.state === 'suspended') {
          void this.ctx.resume();
        }
      });
    }

    this.applyBusVolumes();
    if (!this.preloaded) {
      this.preloaded = true;
      for (const u of PRELOAD_URLS) void this.loadBuffer(u);
    }
    return ctx;
  }

  public hasBuffer(url: string): boolean {
    return this.bufferCache.has(url);
  }

  private applyBusVolumes(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.master, now, 0.05);
    this.busGains.forEach((g, name) => {
      g.gain.setTargetAtTime(this.settings[name], now, 0.05);
    });
  }

  public getContext(): AudioContext | null {
    return this.ctx;
  }

  public getBus(name: AudioBusName): AudioNode | null {
    return this.busGains.get(name) ?? this.masterGain;
  }

  public getReverbSend(): GainNode | null {
    return this.reverbSend;
  }

  public updateListener(x: number, y: number, z: number, yaw: number): void {
    this.listenerPos = [x, y, z];
    this.listenerYaw = yaw;
    if (!this.ctx || !this.ctx.listener) return;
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
  }

  public getListenerState(): { pos: [number, number, number]; yaw: number } {
    return { pos: this.listenerPos, yaw: this.listenerYaw };
  }

  public async loadBuffer(url: string): Promise<AudioBuffer | null> {
    if (this.bufferCache.has(url)) return this.bufferCache.get(url)!;
    if (this.inflightLoads.has(url)) return this.inflightLoads.get(url)!;
    const ctx = this.unlock();
    if (!ctx) return null;

    const resolvedUrl = url.startsWith('/')
      ? `${import.meta.env.BASE_URL}${url.slice(1)}`
      : url;
    const p = fetch(resolvedUrl)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((ab) => (ab ? ctx.decodeAudioData(ab) : null))
      .then((buf) => {
        if (buf) this.bufferCache.set(url, buf);
        this.inflightLoads.delete(url);
        return buf;
      })
      .catch(() => {
        this.inflightLoads.delete(url);
        return null;
      });
    this.inflightLoads.set(url, p);
    return p;
  }

  /** Play any real WAV asset routed through its bus with optional 3D HRTF + floor/wall occlusion */
  public playFile(url: string, opts: PlayOptions): void {
    if (this.settings.muted) return;
    const isPriority = opts.bus === 'weapons' || opts.bus === 'zombies' || opts.bus === 'voices';
    if (!isPriority && this.activeOneShots >= this.maxOneShots) return;

    const ctx = this.unlock();
    if (!ctx) return;

    const run = (buf: AudioBuffer) => {
      if (this.settings.muted) return;
      if (ctx.state === 'suspended') {
        void ctx.resume().then(() => {
          if (!this.settings.muted) this.startBuffer(ctx, buf, opts);
        });
      } else {
        this.startBuffer(ctx, buf, opts);
      }
    };

    const cached = this.bufferCache.get(url);
    if (cached) {
      run(cached);
      return;
    }
    void this.loadBuffer(url).then((buf) => {
      if (buf) run(buf);
    });
  }

  private startBuffer(ctx: AudioContext, buf: AudioBuffer, opts: PlayOptions): void {
    const dest = this.getBus(opts.bus);
    if (!dest) return;

    this.activeOneShots += 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    if (opts.rate) src.playbackRate.value = opts.rate;

    const gain = ctx.createGain();
    let vol = opts.volume ?? 0.85;
    let head: AudioNode = src;

    // Height & floor/wall occlusion muffling
    const floorDiff = opts.pos ? Math.abs(opts.pos[1] - this.listenerPos[1]) : 0;
    const isOccluded = Boolean(opts.occluded) || floorDiff > 3.2;
    if (isOccluded) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = floorDiff > 3.2 ? 520 : 880;
      head.connect(lp);
      head = lp;
      vol *= floorDiff > 3.2 ? 0.5 : 0.65;
    }

    gain.gain.value = vol;
    head.connect(gain);

    if (opts.pos && this.settings.spatialAudio) {
      const pan = ctx.createPanner();
      pan.panningModel = this.settings.outputMode === 'headphones' ? 'HRTF' : 'equalpower';
      pan.distanceModel = 'inverse';
      pan.refDistance = opts.refDistance ?? 6.5;
      pan.maxDistance = opts.maxDistance ?? 95;
      pan.rolloffFactor = 0.62;
      pan.positionX.value = opts.pos[0];
      pan.positionY.value = opts.pos[1];
      pan.positionZ.value = opts.pos[2];
      gain.connect(pan);
      pan.connect(dest);
      if (opts.reverb && this.reverbSend && this.settings.preset !== 'performance') {
        pan.connect(this.reverbSend);
      }
    } else {
      gain.connect(dest);
      if (opts.reverb && this.reverbSend && this.settings.preset !== 'performance') {
        gain.connect(this.reverbSend);
      }
    }

    src.onended = () => {
      this.activeOneShots = Math.max(0, this.activeOneShots - 1);
    };
    src.start();
  }

  /** Set adaptive cinematic horror music mood with smooth crossfades */
  public setMusicMood(mood: MusicMood): void {
    if (mood === this.currentMood) return;
    this.currentMood = mood;
    const ctx = this.ctx;
    const musicBus = this.getBus('music');
    if (!ctx || !musicBus) return;

    const stems: Record<Exclude<MusicMood, 'safe'>, string> = {
      exploration: '/audio/music/music_exploration.wav',
      tension: '/audio/music/music_tension.wav',
      chase: '/audio/music/music_chase.wav',
      boss: '/audio/music/music_boss.wav',
      story: '/audio/music/music_story.wav',
    };

    const now = ctx.currentTime;
    // Fade down non-matching stems (intense dynamic horror balance!)
    this.musicNodes.forEach((node, key) => {
      const target = key === mood ? (mood === 'boss' ? 0.68 : mood === 'chase' ? 0.58 : mood === 'tension' ? 0.44 : mood === 'story' ? 0.34 : 0.28) : 0;
      node.gain.gain.setTargetAtTime(target, now, 0.9);
    });

    if (mood === 'safe' || this.musicNodes.has(mood)) return;
    void this.loadBuffer(stems[mood]).then((buf) => {
      if (!buf || !this.ctx || !this.getBus('music')) return;
      if (this.musicNodes.has(mood)) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      src.connect(g);
      g.connect(this.getBus('music')!);
      src.start();
      this.musicNodes.set(mood, { src, gain: g });
      if (this.currentMood === mood) {
        const target = mood === 'boss' ? 0.68 : mood === 'chase' ? 0.58 : mood === 'tension' ? 0.44 : mood === 'story' ? 0.34 : 0.28;
        g.gain.setTargetAtTime(target, this.ctx.currentTime, 1.0);
      }
    });
  }

  /** Set dynamic weather bed (fog / rain_light / rain_heavy) with automatic indoor muffling */
  public setWeather(mode: WeatherMode, indoors: boolean): void {
    this.currentWeather = mode;
    const ctx = this.ctx;
    const bus = this.getBus('ambience');
    if (!ctx || !bus) return;

    const ensureLoop = (key: string, url: string, targetVol: number) => {
      const existing = this.ambienceNodes.get(key);
      if (existing) {
        existing.gain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.85);
        return;
      }
      if (targetVol <= 0.005) return;
      void this.loadBuffer(url).then((buf) => {
        if (!buf || !this.ctx || this.ambienceNodes.has(key)) return;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = this.ctx.createGain();
        g.gain.value = 0;
        src.connect(g);
        g.connect(this.getBus('ambience')!);
        src.start();
        this.ambienceNodes.set(key, { src, gain: g });
        g.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 1.1);
      });
    };

    const indoorScale = indoors ? 0.28 : 1.0;
    ensureLoop('rain_light', '/audio/weather/rain_light.wav', mode === 'rain_light' ? 0.36 * indoorScale : 0);
    ensureLoop('rain_heavy', '/audio/weather/rain_heavy.wav', mode === 'rain_heavy' ? 0.5 * indoorScale : 0);
  }

  public dispose(): void {
    this.musicNodes.forEach((n) => {
      try { n.src.stop(); } catch {}
    });
    this.musicNodes.clear();
    this.ambienceNodes.forEach((n) => {
      try { n.src.stop(); } catch {}
    });
    this.ambienceNodes.clear();
    if (this.reverbNode) this.reverbNode.disconnect();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioManager = new DeadZoneAudioManager();
