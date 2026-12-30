import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'C:\\Users\\devika r\\.gemini\\antigravity\\scratch\\dead-zone\\public\\audio';
const SR = 44100; // Full studio sample rate for visceral cracks, screams & low-end weight!

for (const sub of ['ambience', 'weather', 'zombies', 'weapons', 'footsteps', 'music', 'events', 'ui']) {
  mkdirSync(join(BASE, sub), { recursive: true });
}

function writeWav(relPath, samples) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  writeFileSync(join(BASE, relPath), buf);
}

const makeBuf = (sec) => new Float32Array(Math.floor(SR * sec));
let seed = 9001;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return ((seed - 1) / 2147483646) * 2 - 1;
};

const softClip = (buf, drive = 1.6) => {
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(buf[i] * drive);
  return buf;
};

const normalize = (buf, peak = 0.95) => {
  let max = 0.0001;
  for (let i = 0; i < buf.length; i++) max = Math.max(max, Math.abs(buf[i]));
  const g = peak / max;
  for (let i = 0; i < buf.length; i++) buf[i] *= g;
  return buf;
};

// State-variable resonant filter (crisp formants, real vocal tract resonance!)
function applyBiquadBandpass(input, centerFn, q = 3.5) {
  const out = new Float32Array(input.length);
  let y1 = 0, y2 = 0, x1 = 0, x2 = 0;
  for (let i = 0; i < input.length; i++) {
    if (i % 16 === 0) {
      // update coeffs smoothly every 16 samples
    }
    const f0 = Math.max(40, Math.min(SR * 0.44, centerFn(i / input.length)));
    const w0 = (2 * Math.PI * f0) / SR;
    const alpha = Math.sin(w0) / (2 * q);
    const cosw = Math.cos(w0);
    const a0 = 1 + alpha;
    const b0 = alpha / a0;
    const b2 = -alpha / a0;
    const a1 = (-2 * cosw) / a0;
    const a2 = (1 - alpha) / a0;
    const x0 = input[i];
    const y0 = b0 * x0 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
    out[i] = y0;
  }
  return out;
}

function applyLowpass(buf, cutoffHz) {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / SR;
  const a = dt / (rc + dt);
  let y = 0;
  for (let i = 0; i < buf.length; i++) {
    y += a * (buf[i] - y);
    buf[i] = y;
  }
  return buf;
}

// Rich multi-tap concrete corridor reverb (early reflections + dark dense tail)
function addHallReverb(buf, decay = 0.56, wet = 0.48, longTail = false) {
  const taps = longTail
    ? [0.028, 0.061, 0.104, 0.163, 0.241, 0.34, 0.46, 0.61, 0.8]
    : [0.019, 0.043, 0.078, 0.125, 0.19, 0.28];
  const tailLen = longTail ? Math.floor(SR * 1.1) : Math.floor(SR * 0.55);
  const out = new Float32Array(buf.length + tailLen);
  for (let i = 0; i < buf.length; i++) out[i] = buf[i];
  const tapBuf = new Float32Array(out.length);
  for (let tIdx = 0; tIdx < taps.length; tIdx++) {
    const d = Math.floor(taps[tIdx] * SR);
    const amp = wet * Math.pow(decay, tIdx * 0.72) * (tIdx % 2 === 0 ? 1 : -0.88);
    for (let i = 0; i < buf.length; i++) {
      tapBuf[i + d] += buf[i] * amp;
    }
  }
  applyLowpass(tapBuf, longTail ? 2400 : 3100);
  for (let i = 0; i < out.length; i++) out[i] += tapBuf[i];
  return normalize(out, 0.96);
}

/**
 * Multi-formant horrifying infected vocal tract model:
 * Combines glottal pulse sawtooth + sub-octave vocal fry + ring-modulated harsh rasp +
 * breath/mucus turbulence noise routed through 3 moving human vocal formants (F1, F2, F3).
 */
function synthTerrorVocal({
  sec,
  fStart,
  fPeak,
  fEnd,
  f1,
  f2,
  f3,
  rasp,
  fryMix,
  drive,
  vibratoHz = 11,
  vibratoAmt = 0.06,
  reverb = true,
  longTail = false,
}) {
  const dry = makeBuf(sec);
  let phase = 0;
  let subPhase = 0;
  let lfoPhase = 0;

  for (let i = 0; i < dry.length; i++) {
    const u = i / dry.length;
    // Explosive terrifying onset + natural ragged release
    const env = u < 0.07 ? Math.pow(u / 0.07, 0.55) : Math.pow(Math.max(0, 1 - (u - 0.07) / 0.93), 0.72);
    const envMod = env * (0.82 + 0.18 * Math.sin(u * Math.PI * 19 + rand() * 0.04));

    const pitchCurve = u < 0.25 ? fStart + (fPeak - fStart) * (u / 0.25) : fPeak + (fEnd - fPeak) * ((u - 0.25) / 0.75);
    lfoPhase += (2 * Math.PI * (vibratoHz + Math.sin(u * 9) * 3.5)) / SR;
    const jitter = 1 + Math.sin(lfoPhase) * vibratoAmt + rand() * 0.025;
    const f = Math.max(28, pitchCurve * jitter);

    phase += (2 * Math.PI * f) / SR;
    subPhase += (2 * Math.PI * f * 0.49) / SR;

    const p1 = (phase / (2 * Math.PI)) % 1;
    // Harsh glottal asymmetric pulse
    const glottis = p1 < 0.22 ? Math.sin((p1 / 0.22) * Math.PI) : -0.45 * Math.pow(1 - (p1 - 0.22) / 0.78, 1.3);
    const subFry = Math.sign(Math.sin(subPhase)) * (0.4 + 0.6 * Math.abs(Math.sin(subPhase * 0.5)));
    const ring = glottis * (1 + Math.sin(subPhase * 3.1) * 0.45);
    const mucusNoise = rand() * (0.55 + 0.45 * Math.abs(glottis));

    dry[i] = (ring * (1 - fryMix) + subFry * fryMix + mucusNoise * rasp) * envMod;
  }

  // 3 moving human vocal formants!
  const b1 = applyBiquadBandpass(dry, (u) => f1[0] + (f1[1] - f1[0]) * u, 3.8);
  const b2 = applyBiquadBandpass(dry, (u) => f2[0] + (f2[1] - f2[0]) * u, 4.6);
  const b3 = applyBiquadBandpass(dry, (u) => f3[0] + (f3[1] - f3[0]) * u, 5.2);

  const mix = makeBuf(sec);
  for (let i = 0; i < mix.length; i++) {
    mix[i] = b1[i] * 0.9 + b2[i] * 1.15 + b3[i] * 0.72 + dry[i] * 0.24;
  }
  softClip(mix, drive);
  normalize(mix, 0.94);
  return reverb ? addHallReverb(mix, 0.52, 0.38, longTail) : mix;
}

// ── 1. TERRIFYING ZOMBIE VOCALISATIONS (14 punchy distinct files!) ──
console.log('Synthesizing terrifying zombie screams, roars, snarls & boss vocals...');

writeWav('zombies/shriek_screamer.wav', synthTerrorVocal({
  sec: 1.85, fStart: 390, fPeak: 780, fEnd: 460,
  f1: [680, 960], f2: [1480, 2650], f3: [2650, 3450],
  rasp: 0.95, fryMix: 0.26, drive: 2.9, vibratoHz: 18, vibratoAmt: 0.085, longTail: true,
}));
writeWav('zombies/scream_chase_1.wav', synthTerrorVocal({
  sec: 1.35, fStart: 220, fPeak: 480, fEnd: 175,
  f1: [520, 790], f2: [1220, 2100], f3: [2200, 2900],
  rasp: 0.88, fryMix: 0.38, drive: 2.7, vibratoHz: 14, vibratoAmt: 0.07,
}));
writeWav('zombies/scream_chase_2.wav', synthTerrorVocal({
  sec: 1.55, fStart: 310, fPeak: 610, fEnd: 230,
  f1: [600, 840], f2: [1350, 2280], f3: [2400, 3100],
  rasp: 0.92, fryMix: 0.32, drive: 2.8, vibratoHz: 16, vibratoAmt: 0.08,
}));
writeWav('zombies/roar_aggressive_1.wav', synthTerrorVocal({
  sec: 1.45, fStart: 108, fPeak: 172, fEnd: 74,
  f1: [340, 480], f2: [860, 1280], f3: [1750, 2250],
  rasp: 0.98, fryMix: 0.56, drive: 3.1, vibratoHz: 9, vibratoAmt: 0.06,
}));
writeWav('zombies/roar_aggressive_2.wav', synthTerrorVocal({
  sec: 1.6, fStart: 92, fPeak: 148, fEnd: 62,
  f1: [300, 430], f2: [780, 1180], f3: [1650, 2100],
  rasp: 1.05, fryMix: 0.6, drive: 3.2, vibratoHz: 8, vibratoAmt: 0.055,
}));
writeWav('zombies/snarl_feral.wav', synthTerrorVocal({
  sec: 0.95, fStart: 185, fPeak: 340, fEnd: 120,
  f1: [440, 680], f2: [1150, 1850], f3: [2200, 2900],
  rasp: 1.15, fryMix: 0.45, drive: 3.0, vibratoHz: 22, vibratoAmt: 0.09,
}));
writeWav('zombies/growl_heavy.wav', synthTerrorVocal({
  sec: 1.65, fStart: 76, fPeak: 112, fEnd: 52,
  f1: [260, 380], f2: [680, 960], f3: [1480, 1880],
  rasp: 0.92, fryMix: 0.62, drive: 3.1, vibratoHz: 7, vibratoAmt: 0.045,
}));
writeWav('zombies/groan_slow.wav', synthTerrorVocal({
  sec: 2.1, fStart: 96, fPeak: 124, fEnd: 64,
  f1: [310, 420], f2: [740, 980], f3: [1520, 1780],
  rasp: 0.68, fryMix: 0.5, drive: 2.3, vibratoHz: 5, vibratoAmt: 0.04,
}));
writeWav('zombies/rasp_nurse.wav', synthTerrorVocal({
  sec: 1.35, fStart: 210, fPeak: 340, fEnd: 145,
  f1: [480, 680], f2: [1220, 1750], f3: [2400, 2950],
  rasp: 1.05, fryMix: 0.36, drive: 2.5, vibratoHz: 13, vibratoAmt: 0.06,
}));
writeWav('zombies/boss_surgeon_roar.wav', synthTerrorVocal({
  sec: 2.25, fStart: 72, fPeak: 142, fEnd: 46,
  f1: [240, 440], f2: [680, 1180], f3: [1420, 2050],
  rasp: 1.15, fryMix: 0.66, drive: 3.6, vibratoHz: 10, vibratoAmt: 0.07, longTail: true,
}));
writeWav('zombies/boss_warden_roar.wav', synthTerrorVocal({
  sec: 2.35, fStart: 64, fPeak: 118, fEnd: 38,
  f1: [210, 380], f2: [590, 980], f3: [1280, 1850],
  rasp: 1.2, fryMix: 0.72, drive: 3.8, vibratoHz: 8, vibratoAmt: 0.065, longTail: true,
}));
writeWav('zombies/zombie_hit.wav', synthTerrorVocal({
  sec: 0.45, fStart: 240, fPeak: 460, fEnd: 105,
  f1: [520, 720], f2: [1250, 1850], f3: [2200, 2700],
  rasp: 1.1, fryMix: 0.42, drive: 2.9, vibratoHz: 16, vibratoAmt: 0.08, reverb: false,
}));
writeWav('zombies/zombie_attack.wav', synthTerrorVocal({
  sec: 0.72, fStart: 260, fPeak: 540, fEnd: 135,
  f1: [540, 820], f2: [1300, 2100], f3: [2300, 3000],
  rasp: 1.25, fryMix: 0.45, drive: 3.2, vibratoHz: 20, vibratoAmt: 0.09,
}));
writeWav('zombies/zombie_death.wav', synthTerrorVocal({
  sec: 1.65, fStart: 165, fPeak: 190, fEnd: 40,
  f1: [420, 260], f2: [980, 560], f3: [1950, 1200],
  rasp: 0.85, fryMix: 0.58, drive: 2.5, vibratoHz: 7, vibratoAmt: 0.05, longTail: true,
}));

// ── 2. VISCERAL HOLLYWOOD-GRADE WEAPON GUNSHOTS ──
console.log('Synthesizing loud realistic gunshots & echoes...');

function synthGunshot(sec, subStart, crackAmt, bodyHz, indoorEcho) {
  const b = makeBuf(sec);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    // Supersonic ballistic snap (0-12ms)
    const crack = rand() * Math.exp(-t * 140) * crackAmt;
    // Powder blast roar (0-120ms)
    const blast = rand() * Math.exp(-t * 22) * 1.45;
    // Chest-thumping sub punch
    const subF = subStart * Math.exp(-t * 26) + 34;
    const sub = Math.sin(2 * Math.PI * subF * t) * Math.exp(-t * 17) * 1.35;
    // Barrel/receiver metallic ring
    const ring = (Math.sin(2 * Math.PI * bodyHz * t) * 0.45 + Math.sin(2 * Math.PI * (bodyHz * 1.82) * t) * 0.25) * Math.exp(-t * 36);
    // Secondary muzzle wave tail
    const tail = rand() * Math.exp(-t * (indoorEcho ? 4.8 : 7.2)) * (indoorEcho ? 0.52 : 0.34);
    b[i] = crack + blast + sub + ring + tail;
  }
  applyLowpass(b, indoorEcho ? 4800 : 6200);
  softClip(b, 2.2);
  normalize(b, 0.96);
  return indoorEcho ? addHallReverb(b, 0.62, 0.68, true) : addHallReverb(b, 0.46, 0.35, true);
}

writeWav('weapons/pistol_fire_ext.wav', synthGunshot(1.15, 195, 2.8, 720, false));
writeWav('weapons/pistol_fire_int.wav', synthGunshot(1.65, 185, 3.0, 680, true));
writeWav('weapons/pistol_fire_ext_v2.wav', synthGunshot(1.18, 210, 2.9, 760, false));
writeWav('weapons/pistol_fire_int_v2.wav', synthGunshot(1.7, 175, 3.1, 640, true));

// ── 3. INTENSE CINEMATIC HORROR MUSIC STEMS ──
console.log('Synthesizing intense cinematic survival-horror music stems...');

function synthHorrorDrone(sec, notes, braamEverySec, pulseBpm, grit) {
  const b = makeBuf(sec);
  const pulseHz = pulseBpm > 0 ? pulseBpm / 60 : 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    let s = 0;
    // Detuned dark cello/synth bass chord (dissonant horror intervals)
    notes.forEach((f, idx) => {
      const detune = Math.sin(t * (0.28 + idx * 0.13)) * 1.4;
      s += (Math.sin(2 * Math.PI * (f + detune) * t) + 0.45 * Math.sin(2 * Math.PI * (f * 2.003) * t)) * (0.8 / (idx + 1.1));
    });
    // Sub-bass brass BRAAM swells
    if (braamEverySec > 0) {
      const bt = t % braamEverySec;
      const bEnv = bt < 0.12 ? bt / 0.12 : Math.exp(-(bt - 0.12) * 1.4);
      const braam = Math.tanh((Math.sin(2 * Math.PI * notes[0] * t) + 0.7 * Math.sin(2 * Math.PI * notes[0] * 1.505 * t)) * 2.2);
      s += braam * bEnv * 0.9;
    }
    // Heartbeat / industrial taiko war-drum chase pulse
    if (pulseHz > 0) {
      const pt = (t * pulseHz) % 1;
      const beatEnv = Math.exp(-pt * 10);
      const drum = Math.sin(2 * Math.PI * (82 * Math.exp(-pt * 12) + 34) * t) * beatEnv;
      s += drum * 1.25;
      // Sharp industrial off-beat metal hit
      const ht = ((t * pulseHz) + 0.5) % 1;
      if (pulseBpm > 120) {
        s += rand() * Math.exp(-ht * 24) * 0.35;
      }
    }
    b[i] = s + rand() * grit;
  }
  applyLowpass(b, pulseBpm > 100 ? 1150 : 520);
  softClip(b, 1.45);
  return normalize(b, 0.85);
}

writeWav('music/music_exploration.wav', synthHorrorDrone(10.0, [41.2, 43.65, 61.7, 116.5], 5.0, 0, 0.08));
writeWav('music/music_tension.wav', synthHorrorDrone(8.0, [38.9, 41.2, 58.3, 110.0], 4.0, 68, 0.12));
writeWav('music/music_chase.wav', synthHorrorDrone(8.0, [36.7, 51.9, 73.4, 155.6], 2.0, 128, 0.18));
writeWav('music/music_boss.wav', synthHorrorDrone(8.0, [32.7, 34.65, 49.0, 92.5, 138.6], 2.0, 140, 0.22));
writeWav('music/music_story.wav', synthHorrorDrone(10.0, [65.4, 77.8, 98.0, 130.8], 5.0, 0, 0.04));

// ── 4. DISTANT HORROR SCREAM EVENT ──
writeWav('events/distant_scream.wav', synthTerrorVocal({
  sec: 2.25, fStart: 420, fPeak: 820, fEnd: 340,
  f1: [650, 920], f2: [1480, 2600], f3: [2600, 3300],
  rasp: 0.9, fryMix: 0.22, drive: 2.6, vibratoHz: 17, vibratoAmt: 0.08, longTail: true,
}));

console.log('DONE: Regenerated visceral high-impact horror audio assets at 44.1 kHz!');
