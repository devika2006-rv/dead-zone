import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

function seeded(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface ZombieTextureSet {
  skinAlbedo: THREE.CanvasTexture;
  skinBump: THREE.CanvasTexture;
  faceAlbedo: THREE.CanvasTexture;
  clothAlbedo: THREE.CanvasTexture;
  clothBump: THREE.CanvasTexture;
  bloodPool: THREE.CanvasTexture;
  dispose: () => void;
}

let cached: ZombieTextureSet | null = null;

/**
 * Shared procedural PBR textures for severely infected human skin, sunken damaged faces,
 * grime-caked torn clothing, and dark dried blood pools (zero cartoon/plastic appearance).
 */
export function getSharedZombieTextures(): ZombieTextureSet {
  if (cached) return cached;

  // 1. Severely infected mottled pale-grey/olive-bruised flesh albedo
  const [skC, sCtx] = makeCanvas(256);
  const rS = seeded(17);
  sCtx.fillStyle = '#9aa092';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = rS() * 256;
    const y = rS() * 256;
    const rad = 8 + rS() * 34;
    const g = sCtx.createRadialGradient(x, y, 1, x, y, rad);
    const kind = rS();
    if (kind < 0.35) {
      g.addColorStop(0, 'rgba(64, 48, 46, 0.42)'); // necrotic bruise
    } else if (kind < 0.65) {
      g.addColorStop(0, 'rgba(84, 34, 30, 0.48)'); // dried blood/infection patch
    } else {
      g.addColorStop(0, 'rgba(130, 134, 114, 0.35)'); // jaundiced pallor
    }
    g.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = g;
    sCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // Dark branching subcutaneous infection veins
  sCtx.strokeStyle = 'rgba(42, 34, 36, 0.45)';
  for (let v = 0; v < 28; v++) {
    let vx = rS() * 256;
    let vy = rS() * 256;
    sCtx.lineWidth = 0.8 + rS() * 1.4;
    sCtx.beginPath();
    sCtx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += (rS() - 0.5) * 32;
      vy += (rS() - 0.5) * 32;
      sCtx.lineTo(vx, vy);
    }
    sCtx.stroke();
  }
  const skinAlbedo = new THREE.CanvasTexture(skC);
  skinAlbedo.colorSpace = THREE.SRGBColorSpace;
  skinAlbedo.wrapS = skinAlbedo.wrapT = THREE.RepeatWrapping;

  // 2. Pitted wound & scarred skin bump
  const [sbC, sbCtx] = makeCanvas(256);
  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const v = Math.floor(88 + rS() * 78);
    sbCtx.fillStyle = `rgb(${v},${v},${v})`;
    sbCtx.fillRect(rS() * 256, rS() * 256, 2 + rS() * 5, 2 + rS() * 5);
  }
  for (let i = 0; i < 24; i++) {
    sbCtx.strokeStyle = 'rgba(35,35,35,0.6)';
    sbCtx.lineWidth = 1.5;
    const x = rS() * 220;
    const y = rS() * 220;
    sbCtx.beginPath();
    sbCtx.moveTo(x, y);
    sbCtx.lineTo(x + (rS() - 0.5) * 40, y + (rS() - 0.5) * 28);
    sbCtx.stroke();
  }
  const skinBump = new THREE.CanvasTexture(sbC);
  skinBump.wrapS = skinBump.wrapT = THREE.RepeatWrapping;

  // 3. Dedicated frightening infected face texture (sunken sockets, dark veins, dried blood mouth)
  const [fC, fCtx] = makeCanvas(256);
  fCtx.drawImage(skC, 0, 0);
  // Deep sunken eye hollows (UV front centers)
  for (const ex of [98, 158]) {
    const eg = fCtx.createRadialGradient(ex, 108, 4, ex, 108, 30);
    eg.addColorStop(0, 'rgba(18, 14, 15, 0.92)');
    eg.addColorStop(0.55, 'rgba(46, 28, 28, 0.65)');
    eg.addColorStop(1, 'rgba(0,0,0,0)');
    fCtx.fillStyle = eg;
    fCtx.fillRect(ex - 30, 78, 60, 60);
  }
  // Hollow cheek shadows
  for (const cx of [78, 178]) {
    const cg = fCtx.createRadialGradient(cx, 152, 4, cx, 152, 28);
    cg.addColorStop(0, 'rgba(34, 28, 28, 0.6)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    fCtx.fillStyle = cg;
    fCtx.fillRect(cx - 28, 124, 56, 56);
  }
  // Torn bloodstained mouth & chin drips
  const mg = fCtx.createRadialGradient(128, 182, 4, 128, 182, 42);
  mg.addColorStop(0, 'rgba(66, 12, 12, 0.9)');
  mg.addColorStop(0.5, 'rgba(82, 18, 16, 0.6)');
  mg.addColorStop(1, 'rgba(0,0,0,0)');
  fCtx.fillStyle = mg;
  fCtx.fillRect(86, 142, 84, 84);
  const faceAlbedo = new THREE.CanvasTexture(fC);
  faceAlbedo.colorSpace = THREE.SRGBColorSpace;

  // 4. Stained, torn, grime-caked clothing texture
  const [clC, cCtx] = makeCanvas(256);
  const rC = seeded(93);
  cCtx.fillStyle = '#a8a8a2';
  cCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 3) {
      const n = Math.floor(148 + ((x + y) % 6 === 0 ? 12 : -12) + (rC() - 0.5) * 24);
      cCtx.fillStyle = `rgb(${n},${n},${n - 4})`;
      cCtx.fillRect(x, y, 2, 2);
    }
  }
  // Dirt, mold & bloodstains
  for (let i = 0; i < 65; i++) {
    const x = rC() * 256;
    const y = rC() * 256;
    const rad = 10 + rC() * 44;
    const g = cCtx.createRadialGradient(x, y, 2, x, y, rad);
    if (rC() < 0.42) g.addColorStop(0, 'rgba(78, 18, 14, 0.55)');
    else g.addColorStop(0, 'rgba(38, 36, 30, 0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // Torn rip slashes
  for (let i = 0; i < 10; i++) {
    cCtx.strokeStyle = 'rgba(20, 16, 15, 0.72)';
    cCtx.lineWidth = 2 + rC() * 3;
    const x = rC() * 240;
    const y = rC() * 240;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + (rC() - 0.5) * 52, y + 6 + rC() * 14);
    cCtx.stroke();
  }
  const clothAlbedo = new THREE.CanvasTexture(clC);
  clothAlbedo.colorSpace = THREE.SRGBColorSpace;
  clothAlbedo.wrapS = clothAlbedo.wrapT = THREE.RepeatWrapping;

  const [cbC, cbCtx] = makeCanvas(256);
  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    cbCtx.fillStyle = y % 6 === 0 ? '#969696' : '#6c6c6c';
    cbCtx.fillRect(0, y, 256, 1);
  }
  const clothBump = new THREE.CanvasTexture(cbC);
  clothBump.wrapS = clothBump.wrapT = THREE.RepeatWrapping;

  // 5. Dried dark bloodstain floor decal texture
  const [bpC, bCtx] = makeCanvas(128);
  bCtx.clearRect(0, 0, 128, 128);
  const bg = bCtx.createRadialGradient(64, 64, 6, 64, 64, 58);
  bg.addColorStop(0, 'rgba(64, 10, 10, 0.88)');
  bg.addColorStop(0.55, 'rgba(48, 8, 8, 0.62)');
  bg.addColorStop(1, 'rgba(30, 5, 5, 0)');
  bCtx.fillStyle = bg;
  bCtx.beginPath();
  bCtx.arc(64, 64, 58, 0, Math.PI * 2);
  bCtx.fill();
  for (let i = 0; i < 16; i++) {
    const a = rC() * Math.PI * 2;
    const d = 24 + rC() * 34;
    bCtx.fillStyle = 'rgba(58, 8, 8, 0.72)';
    bCtx.beginPath();
    bCtx.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 3 + rC() * 7, 0, Math.PI * 2);
    bCtx.fill();
  }
  const bloodPool = new THREE.CanvasTexture(bpC);
  bloodPool.colorSpace = THREE.SRGBColorSpace;

  cached = {
    skinAlbedo,
    skinBump,
    faceAlbedo,
    clothAlbedo,
    clothBump,
    bloodPool,
    dispose: () => {
      skinAlbedo.dispose();
      skinBump.dispose();
      faceAlbedo.dispose();
      clothAlbedo.dispose();
      clothBump.dispose();
      bloodPool.dispose();
      cached = null;
    },
  };
  return cached;
}
