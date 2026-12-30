import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'C:\\Users\\devika r\\.gemini\\antigravity\\scratch\\dead-zone\\public\\audio';
const SR = 22050; // Crisp, compact browser-friendly sample rate

for (const sub of ['ambience', 'weather', 'zombies', 'weapons', 'footsteps', 'music', 'events', 'ui', 'characters', 'companions']) {
  mkdirSync(join(BASE, sub), { recursive: true });
}

function writeWav(relPath, samples) {
  const numSamples = samples.length;
  const buf = Buffer.alloc(44 + numSamples * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + numSamples * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(numSamples * 2, 40);
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  writeFileSync(join(BASE, relPath), buf);
}

function makeBuf(sec) {
  return new Float32Array(Math.floor(SR * sec));
}

function normalize(buf, peak = 0.88) {
  let max = 0.0001;
  for (let i = 0; i < buf.length; i++) max = Math.max(max, Math.abs(buf[i]));
  const scale = peak / max;
  for (let i = 0; i < buf.length; i++) buf[i] *= scale;
  return buf;
}

function lowpass(buf, cutoffHz) {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / SR;
  const alpha = dt / (rc + dt);
  let y = 0;
  for (let i = 0; i < buf.length; i++) {
    y += alpha * (buf[i] - y);
    buf[i] = y;
  }
  return buf;
}

function highpass(buf, cutoffHz) {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / SR;
  const alpha = rc / (rc + dt);
  let y = 0;
  let prev = 0;
  for (let i = 0; i < buf.length; i++) {
    y = alpha * (y + buf[i] - prev);
    prev = buf[i];
    buf[i] = y;
  }
  return buf;
}

function bandpass(buf, centerHz, bwHz) {
  lowpass(buf, centerHz + bwHz * 0.5);
  highpass(buf, Math.max(30, centerHz - bwHz * 0.5));
  return buf;
}

function addReverb(buf, delayMs = 85, feedback = 0.42, wet = 0.35) {
  const d = Math.floor((delayMs / 1000) * SR);
  const out = new Float32Array(buf.length);
  for (let i = 0; i < buf.length; i++) {
    const delayed = i >= d ? out[i - d] : 0;
    const delayed2 = i >= d * 2 ? out[i - d * 2] * 0.5 : 0;
    out[i] = buf[i] + (delayed + delayed2) * feedback * wet;
  }
  return normalize(out, 0.9);
}

let seed = 1337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646 * 2 - 1;
};

// ── 1. AMBIENCE ──
{
  // Hospital hollow corridor drone + faint vent wind
  const b = makeBuf(6.0);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const drone = Math.sin(2 * Math.PI * 48 * t) * 0.28 + Math.sin(2 * Math.PI * 72.5 * t) * 0.14;
    const lfo = 0.65 + 0.35 * Math.sin(2 * Math.PI * 0.18 * t);
    b[i] = drone * lfo + rand() * 0.18;
  }
  lowpass(b, 260);
  writeWav('ambience/hospital_corridor.wav', normalize(b, 0.65));

  // Ward unsettling bed
  const w = makeBuf(5.5);
  for (let i = 0; i < w.length; i++) {
    const t = i / SR;
    w[i] = (Math.sin(2 * Math.PI * 55 * t) * 0.2 + rand() * 0.22) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 0.25 * t));
  }
  bandpass(w, 220, 260);
  writeWav('ambience/hospital_ward.wav', normalize(w, 0.58));

  // Residual 60Hz electrical buzz
  const e = makeBuf(3.0);
  for (let i = 0; i < e.length; i++) {
    const t = i / SR;
    const flick = Math.sin(2 * Math.PI * 3.1 * t) > 0.72 ? 1.45 : 1.0;
    e[i] = (Math.sin(2 * Math.PI * 60 * t) * 0.5 + Math.sin(2 * Math.PI * 120 * t) * 0.28 + Math.sin(2 * Math.PI * 180 * t) * 0.12 + rand() * 0.06) * flick;
  }
  lowpass(e, 480);
  writeWav('ambience/hospital_elec_hum.wav', normalize(e, 0.5));

  // Forest wind through leaves
  const f = makeBuf(6.0);
  for (let i = 0; i < f.length; i++) {
    const t = i / SR;
    const gust = 0.55 + 0.45 * Math.sin(2 * Math.PI * 0.22 * t) * Math.sin(2 * Math.PI * 0.07 * t);
    f[i] = rand() * gust;
  }
  bandpass(f, 520, 620);
  writeWav('ambience/forest_night.wav', normalize(f, 0.62));

  // Abandoned town wind howl
  const tw = makeBuf(6.0);
  for (let i = 0; i < tw.length; i++) {
    const t = i / SR;
    const gust = 0.5 + 0.5 * Math.sin(2 * Math.PI * 0.16 * t);
    tw[i] = rand() * (0.6 + 0.4 * gust) + Math.sin(2 * Math.PI * (190 + gust * 110) * t) * 0.07;
  }
  bandpass(tw, 360, 420);
  writeWav('ambience/town_wind.wav', normalize(tw, 0.62));

  // Quiet interior room tone
  const ir = makeBuf(4.0);
  for (let i = 0; i < ir.length; i++) ir[i] = rand() * 0.4;
  lowpass(ir, 180);
  writeWav('ambience/interior_room.wav', normalize(ir, 0.42));
}

// ── 2. WEATHER ──
{
  const rl = makeBuf(5.0);
  for (let i = 0; i < rl.length; i++) rl[i] = rand() * (0.85 + 0.15 * Math.sin(i / 4000));
  bandpass(rl, 1400, 1800);
  writeWav('weather/rain_light.wav', normalize(rl, 0.46));

  const rh = makeBuf(5.0);
  for (let i = 0; i < rh.length; i++) rh[i] = rand();
  bandpass(rh, 1800, 2600);
  writeWav('weather/rain_heavy.wav', normalize(rh, 0.72));

  const td = makeBuf(4.5);
  for (let i = 0; i < td.length; i++) {
    const t = i / SR;
    const env = Math.pow(Math.min(1, t / 0.25), 1.5) * Math.exp(-t * 0.68);
    td[i] = (rand() * 0.8 + Math.sin(2 * Math.PI * 38 * t) * 0.35) * env;
  }
  lowpass(td, 165);
  writeWav('weather/thunder_distant.wav', normalize(td, 0.85));

  const tc = makeBuf(3.8);
  for (let i = 0; i < tc.length; i++) {
    const t = i / SR;
    const crack = t < 0.14 ? Math.exp(-t * 22) * rand() * 1.4 : 0;
    const rumble = Math.exp(-t * 0.95) * (rand() * 0.9 + Math.sin(2 * Math.PI * 44 * t) * 0.3);
    tc[i] = crack + rumble;
  }
  lowpass(tc, 680);
  writeWav('weather/thunder_close.wav', normalize(tc, 0.94));

  const rd = makeBuf(3.2);
  for (const dt of [0.25, 0.92, 1.78, 2.55]) {
    const start = Math.floor(dt * SR);
    for (let i = 0; i < 1400 && start + i < rd.length; i++) {
      const t = i / SR;
      const f = 920 + 780 * Math.exp(-t * 28);
      rd[start + i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 24);
    }
  }
  writeWav('weather/roof_drips.wav', normalize(addReverb(rd, 95, 0.45, 0.4), 0.72));
}

// ── 3. ZOMBIES (distinct multi-formant infected vocal models) ──
function makeZombieVocal(sec, baseFreq, endFreq, raspAmt, screech = false) {
  const b = makeBuf(sec);
  let phase = 0;
  for (let i = 0; i < b.length; i++) {
    const u = i / b.length;
    const env = Math.sin(Math.pow(u, 0.65) * Math.PI);
    const freq = baseFreq + (endFreq - baseFreq) * u + Math.sin(u * Math.PI * 7) * (screech ? 38 : 6);
    phase += (2 * Math.PI * freq) / SR;
    const saw = 2 * ((phase / (2 * Math.PI)) % 1) - 1;
    const guttural = Math.sin(phase * 0.5) * 0.4;
    b[i] = (saw * 0.55 + guttural * 0.45 + rand() * raspAmt) * env;
  }
  if (screech) bandpass(b, 1450, 980);
  else bandpass(b, Math.max(180, baseFreq * 3.4), 340);
  return normalize(addReverb(b, 65, 0.3, 0.25), 0.9);
}

writeWav('zombies/groan_slow.wav', makeZombieVocal(1.8, 92, 62, 0.35));
writeWav('zombies/rasp_nurse.wav', makeZombieVocal(1.3, 165, 118, 0.55));
writeWav('zombies/growl_heavy.wav', makeZombieVocal(1.4, 68, 48, 0.48));
writeWav('zombies/snarl_feral.wav', makeZombieVocal(0.95, 195, 132, 0.7));
writeWav('zombies/shriek_screamer.wav', makeZombieVocal(1.5, 440, 890, 0.58, true));
writeWav('zombies/boss_surgeon_roar.wav', makeZombieVocal(1.9, 62, 42, 0.62));
writeWav('zombies/boss_warden_roar.wav', makeZombieVocal(2.0, 52, 34, 0.65));
writeWav('zombies/zombie_hit.wav', makeZombieVocal(0.35, 185, 88, 0.68));
writeWav('zombies/zombie_death.wav', makeZombieVocal(1.25, 128, 42, 0.52));
writeWav('zombies/zombie_attack.wav', makeZombieVocal(0.55, 210, 120, 0.85));
{
  const cd = makeBuf(1.1);
  for (let i = 0; i < cd.length; i++) {
    const u = i / cd.length;
    cd[i] = rand() * Math.sin(u * Math.PI);
  }
  bandpass(cd, 520, 440);
  writeWav('zombies/crawler_drag.wav', normalize(cd, 0.65));
}

// ── 4. WEAPONS & COMBAT ──
{
  // Exterior crisp pistol crack
  const pe = makeBuf(0.75);
  for (let i = 0; i < pe.length; i++) {
    const t = i / SR;
    pe[i] = rand() * Math.exp(-t * 16) * 1.2 + Math.sin(2 * Math.PI * (180 * Math.exp(-t * 28)) * t) * Math.exp(-t * 18) * 0.9;
  }
  lowpass(pe, 3600);
  writeWav('weapons/pistol_fire_ext.wav', normalize(pe, 0.95));

  // Interior echoing corridor pistol crack
  const pi = makeBuf(1.65);
  for (let i = 0; i < pi.length; i++) {
    const t = i / SR;
    pi[i] = rand() * Math.exp(-t * 14) * 1.25 + Math.sin(2 * Math.PI * (165 * Math.exp(-t * 24)) * t) * Math.exp(-t * 16) * 0.95;
  }
  lowpass(pi, 3200);
  writeWav('weapons/pistol_fire_int.wav', normalize(addReverb(pi, 115, 0.58, 0.65), 0.95));

  // Empty dry-fire click
  const em = makeBuf(0.09);
  for (let i = 0; i < em.length; i++) {
    const t = i / SR;
    em[i] = Math.sin(2 * Math.PI * 1120 * t) * Math.exp(-t * 95) + rand() * Math.exp(-t * 120) * 0.4;
  }
  writeWav('weapons/pistol_empty.wav', normalize(em, 0.72));

  // Mag out / in / slide rack
  const mo = makeBuf(0.22);
  for (let i = 0; i < mo.length; i++) {
    const t = i / SR;
    mo[i] = (rand() * 0.5 + Math.sin(2 * Math.PI * 640 * t) * 0.4) * Math.exp(-t * 22);
  }
  writeWav('weapons/mag_out.wav', normalize(mo, 0.75));

  const mi = makeBuf(0.22);
  for (let i = 0; i < mi.length; i++) {
    const t = i / SR;
    mi[i] = (rand() * 0.55 + Math.sin(2 * Math.PI * 980 * t) * 0.55) * Math.exp(-t * 26);
  }
  writeWav('weapons/mag_in.wav', normalize(mi, 0.8));

  const sr = makeBuf(0.32);
  for (let i = 0; i < sr.length; i++) {
    const t = i / SR;
    const hit1 = Math.exp(-Math.pow((t - 0.04) * 32, 2));
    const hit2 = Math.exp(-Math.pow((t - 0.16) * 28, 2));
    sr[i] = (rand() * 0.6 + Math.sin(2 * Math.PI * 1450 * t) * 0.4) * (hit1 + hit2 * 1.2);
  }
  writeWav('weapons/slide_rack.wav', normalize(sr, 0.82));

  // Melee swing whoosh
  const ms = makeBuf(0.34);
  for (let i = 0; i < ms.length; i++) {
    const u = i / ms.length;
    ms[i] = rand() * Math.sin(u * Math.PI);
  }
  bandpass(ms, 760, 620);
  writeWav('weapons/melee_swing.wav', normalize(ms, 0.75));

  // Melee impact thud
  const mim = makeBuf(0.24);
  for (let i = 0; i < mim.length; i++) {
    const t = i / SR;
    mim[i] = Math.sin(2 * Math.PI * 115 * Math.exp(-t * 14) * t) * Math.exp(-t * 18) + rand() * Math.exp(-t * 28) * 0.5;
  }
  writeWav('weapons/melee_impact.wav', normalize(mim, 0.88));

  // Bullet ricochet zing
  const ric = makeBuf(0.42);
  for (let i = 0; i < ric.length; i++) {
    const t = i / SR;
    ric[i] = Math.sin(2 * Math.PI * (2600 - t * 3400) * t) * Math.exp(-t * 8.5);
  }
  writeWav('weapons/bullet_ricochet.wav', normalize(ric, 0.7));

  // Weapon switch rustle/click
  const ws = makeBuf(0.18);
  for (let i = 0; i < ws.length; i++) {
    const t = i / SR;
    ws[i] = rand() * Math.exp(-t * 18) * 0.6 + Math.sin(2 * Math.PI * 520 * t) * Math.exp(-t * 36) * 0.4;
  }
  writeWav('weapons/weapon_switch.wav', normalize(ws, 0.55));
}

// ── 5. FOOTSTEPS (8 distinct surfaces + landing + cloth) ──
function makeStep(freq, bw, dur, thump = 0.4) {
  const b = makeBuf(dur);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] = rand() * Math.exp(-t * (12 / dur)) + Math.sin(2 * Math.PI * 95 * t) * Math.exp(-t * 32) * thump;
  }
  bandpass(b, freq, bw);
  return normalize(b, 0.82);
}

writeWav('footsteps/step_concrete.wav', makeStep(560, 420, 0.14, 0.55));
writeWav('footsteps/step_tile.wav', makeStep(1250, 720, 0.11, 0.45));
writeWav('footsteps/step_metal.wav', makeStep(1850, 620, 0.22, 0.6));
writeWav('footsteps/step_wood.wav', makeStep(340, 260, 0.16, 0.68));
writeWav('footsteps/step_grass.wav', makeStep(1650, 1400, 0.19, 0.15));
writeWav('footsteps/step_mud.wav', makeStep(420, 320, 0.2, 0.3));
writeWav('footsteps/step_gravel.wav', makeStep(2200, 1600, 0.18, 0.22));
writeWav('footsteps/step_wet.wav', makeStep(1950, 1200, 0.21, 0.32));
writeWav('footsteps/land_heavy.wav', makeStep(240, 280, 0.3, 0.95));
writeWav('footsteps/cloth_rustle.wav', makeStep(1550, 900, 0.28, 0.05));

// ── 6. ADAPTIVE CINEMATIC HORROR MUSIC STEMS ──
function makeMusicStem(sec, freqs, pulseHz, grit = 0.06) {
  const b = makeBuf(sec);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    let s = 0;
    freqs.forEach((f, idx) => {
      s += Math.sin(2 * Math.PI * (f + Math.sin(t * (0.2 + idx * 0.07)) * 0.8) * t) * (1 / (idx + 1.2));
    });
    const pulse = pulseHz > 0 ? 0.6 + 0.4 * Math.pow(Math.max(0, Math.sin(2 * Math.PI * pulseHz * t)), 3) : 1;
    b[i] = s * pulse + rand() * grit;
  }
  lowpass(b, pulseHz > 1 ? 680 : 380);
  return normalize(b, 0.62);
}

writeWav('music/music_exploration.wav', makeMusicStem(8.0, [55, 82.4, 116.5], 0, 0.04));
writeWav('music/music_tension.wav', makeMusicStem(8.0, [49, 73.4, 103.8], 0.45, 0.06));
writeWav('music/music_chase.wav', makeMusicStem(6.0, [46.2, 69.3, 138.6], 1.85, 0.14));
writeWav('music/music_boss.wav', makeMusicStem(6.0, [36.7, 55, 110, 116.5], 2.2, 0.16));
writeWav('music/music_story.wav', makeMusicStem(8.0, [110, 164.8, 220, 261.6], 0.12, 0.02));

// ── 7. HORROR EVENTS & JUMP SCARES ──
writeWav('events/distant_scream.wav', makeZombieVocal(1.9, 520, 960, 0.5, true));
{
  const ms = makeBuf(1.1);
  for (let i = 0; i < ms.length; i++) {
    const t = i / SR;
    ms[i] = (rand() * 0.8 + Math.sin(2 * Math.PI * 140 * t) * 0.7 + Math.sin(2 * Math.PI * 310 * t) * 0.4) * Math.exp(-t * 3.8);
  }
  writeWav('events/metal_slam.wav', normalize(addReverb(ms, 120, 0.55, 0.6), 0.9));

  const dc = makeBuf(1.3);
  for (let i = 0; i < dc.length; i++) {
    const u = i / dc.length;
    const f = 145 + Math.sin(u * 14) * 28;
    dc[i] = Math.sin(2 * Math.PI * f * (i / SR)) * Math.sin(u * Math.PI);
  }
  bandpass(dc, 390, 220);
  writeWav('events/door_creak.wav', normalize(dc, 0.75));

  const ca = makeBuf(2.4);
  for (let i = 0; i < ca.length; i++) {
    const t = i / SR;
    const on = (t % 0.65) < 0.34 ? 1 : 0;
    ca[i] = (Math.sin(2 * Math.PI * 590 * t) + Math.sin(2 * Math.PI * 760 * t)) * 0.45 * on;
  }
  lowpass(ca, 1100);
  writeWav('events/car_alarm.wav', normalize(ca, 0.62));

  const gs = makeBuf(0.95);
  for (let i = 0; i < gs.length; i++) {
    const t = i / SR;
    gs[i] = rand() * Math.exp(-t * 5.2) + Math.sin(2 * Math.PI * (2400 + rand() * 900) * t) * Math.exp(-t * 10) * 0.35;
  }
  highpass(gs, 1600);
  writeWav('events/glass_shatter.wav', normalize(gs, 0.85));

  const bs = makeBuf(0.45);
  for (let i = 0; i < bs.length; i++) {
    const t = i / SR;
    bs[i] = rand() * Math.exp(-t * 18) + Math.sin(2 * Math.PI * 340 * t) * Math.exp(-t * 28) * 0.5;
  }
  writeWav('events/branch_snap.wav', normalize(bs, 0.8));

  const ps = makeBuf(2.2);
  for (const st of [0.15, 0.78, 1.48]) {
    const s = makeStep(620, 420, 0.14, 0.5);
    const idx = Math.floor(st * SR);
    for (let i = 0; i < s.length && idx + i < ps.length; i++) ps[idx + i] += s[i];
  }
  writeWav('events/phantom_steps.wav', normalize(addReverb(ps, 120, 0.5, 0.55), 0.78));
}

// ── 8. UI & INTERACTION ──
{
  const uc = makeBuf(0.06);
  for (let i = 0; i < uc.length; i++) uc[i] = Math.sin(2 * Math.PI * 840 * (i / SR)) * Math.exp(-(i / SR) * 65);
  writeWav('ui/ui_click.wav', normalize(uc, 0.6));

  const uh = makeBuf(0.04);
  for (let i = 0; i < uh.length; i++) uh[i] = Math.sin(2 * Math.PI * 620 * (i / SR)) * Math.exp(-(i / SR) * 90);
  writeWav('ui/ui_hover.wav', normalize(uh, 0.4));

  const uo = makeBuf(0.14);
  for (let i = 0; i < uo.length; i++) {
    const t = i / SR;
    uo[i] = Math.sin(2 * Math.PI * (340 + t * 1400) * t) * Math.exp(-t * 24);
  }
  writeWav('ui/ui_open.wav', normalize(uo, 0.52));

  const fo = makeBuf(0.08);
  for (let i = 0; i < fo.length; i++) {
    const t = i / SR;
    fo[i] = Math.sin(2 * Math.PI * (1550 - t * 6200) * t) * Math.exp(-t * 55);
  }
  writeWav('ui/flashlight_on.wav', normalize(fo, 0.72));

  const ff = makeBuf(0.08);
  for (let i = 0; i < ff.length; i++) {
    const t = i / SR;
    ff[i] = Math.sin(2 * Math.PI * (1080 - t * 5200) * t) * Math.exp(-t * 55);
  }
  writeWav('ui/flashlight_off.wav', normalize(ff, 0.72));

  const ip = makeBuf(0.18);
  for (let i = 0; i < ip.length; i++) ip[i] = rand() * Math.exp(-(i / SR) * 14);
  highpass(ip, 1800);
  writeWav('ui/item_pickup.wav', normalize(ip, 0.65));
}

console.log('Generated all real WAV audio assets successfully under', BASE);
