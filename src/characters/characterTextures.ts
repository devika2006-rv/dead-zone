import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface CharacterTextureSet {
  fabricBump: THREE.CanvasTexture;
  fabricRough: THREE.CanvasTexture;
  gunmetalAlbedo: THREE.CanvasTexture;
  gunmetalRough: THREE.CanvasTexture;
  polymerGrip: THREE.CanvasTexture;
  wornWood: THREE.CanvasTexture;
  skinMicro: THREE.CanvasTexture;
  dispose: () => void;
}

let cachedSet: CharacterTextureSet | null = null;

/** Shared cached procedural PBR textures for realistic worn clothing, skin & firearms */
export function getSharedCharacterTextures(): CharacterTextureSet {
  if (cachedSet) return cachedSet;

  // 1. Worn woven fabric bump & roughness map with faint dirt wear
  const [fabC, fCtx] = makeCanvas(256);
  const randF = seededRand(41);
  fCtx.fillStyle = '#808080';
  fCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 3) {
      const n = Math.floor(110 + ((x + y) % 6 === 0 ? 18 : -12) + (randF() - 0.5) * 26);
      fCtx.fillStyle = `rgb(${n},${n},${n})`;
      fCtx.fillRect(x, y, 2, 2);
    }
  }
  // Faint seam folds & dust streaks
  for (let i = 0; i < 16; i++) {
    const g = fCtx.createLinearGradient(0, i * 16, 256, i * 16 + 14);
    g.addColorStop(0, 'rgba(30,30,30,0.0)');
    g.addColorStop(0.5, 'rgba(20,20,20,0.22)');
    g.addColorStop(1, 'rgba(30,30,30,0.0)');
    fCtx.fillStyle = g;
    fCtx.fillRect(0, i * 16, 256, 12);
  }
  const fabricBump = new THREE.CanvasTexture(fabC);
  fabricBump.wrapS = fabricBump.wrapT = THREE.RepeatWrapping;
  fabricBump.repeat.set(2, 2);

  const [fabRC, frCtx] = makeCanvas(256);
  const gr = frCtx.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#cfcfcf');
  gr.addColorStop(0.75, '#e2e2e2');
  gr.addColorStop(1, '#f4f4f4'); // dustier lower hem
  frCtx.fillStyle = gr;
  frCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 80; i++) {
    frCtx.fillStyle = `rgba(255,255,255,${0.04 + randF() * 0.08})`;
    frCtx.fillRect(randF() * 256, randF() * 256, 12 + randF() * 26, 4 + randF() * 8);
  }
  const fabricRough = new THREE.CanvasTexture(fabRC);
  fabricRough.wrapS = fabricRough.wrapT = THREE.RepeatWrapping;

  // 2. Brushed scratched gunmetal steel
  const [gmC, gCtx] = makeCanvas(256);
  const randG = seededRand(87);
  gCtx.fillStyle = '#383d42';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const v = Math.floor(42 + randG() * 44);
    gCtx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    gCtx.fillRect(0, randG() * 256, 256, 1 + randG() * 2);
  }
  // Fine edge scratches
  for (let i = 0; i < 42; i++) {
    gCtx.strokeStyle = `rgba(175,182,190,${0.18 + randG() * 0.28})`;
    gCtx.lineWidth = 0.7 + randG() * 0.9;
    const x = randG() * 240;
    const y = randG() * 240;
    gCtx.beginPath();
    gCtx.moveTo(x, y);
    gCtx.lineTo(x + (randG() - 0.5) * 44, y + (randG() - 0.5) * 14);
    gCtx.stroke();
  }
  const gunmetalAlbedo = new THREE.CanvasTexture(gmC);
  gunmetalAlbedo.colorSpace = THREE.SRGBColorSpace;
  gunmetalAlbedo.wrapS = gunmetalAlbedo.wrapT = THREE.RepeatWrapping;

  const [gmRC, grCtx] = makeCanvas(256);
  grCtx.fillStyle = '#686868';
  grCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    grCtx.fillStyle = randG() > 0.5 ? 'rgba(200,200,200,0.22)' : 'rgba(40,40,40,0.22)';
    grCtx.fillRect(0, randG() * 256, 256, 2);
  }
  const gunmetalRough = new THREE.CanvasTexture(gmRC);
  gunmetalRough.wrapS = gunmetalRough.wrapT = THREE.RepeatWrapping;

  // 3. Textured matte polymer / rubber grip stippling
  const [pgC, pCtx] = makeCanvas(128);
  const randP = seededRand(123);
  pCtx.fillStyle = '#252627';
  pCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const b = Math.floor(24 + randP() * 28);
      pCtx.fillStyle = `rgb(${b},${b},${b})`;
      pCtx.fillRect(x, y, 2, 2);
    }
  }
  const polymerGrip = new THREE.CanvasTexture(pgC);
  polymerGrip.wrapS = polymerGrip.wrapT = THREE.RepeatWrapping;
  polymerGrip.repeat.set(3, 3);

  // 4. Worn wood / stacked leather grip grain
  const [wC, wCtx] = makeCanvas(256);
  const randW = seededRand(211);
  wCtx.fillStyle = '#4a3324';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    wCtx.fillStyle = `rgba(${32 + randW() * 44},${20 + randW() * 28},${12 + randW() * 18},0.36)`;
    wCtx.fillRect(0, randW() * 256, 256, 2 + randW() * 5);
  }
  const wornWood = new THREE.CanvasTexture(wC);
  wornWood.colorSpace = THREE.SRGBColorSpace;
  wornWood.wrapS = wornWood.wrapT = THREE.RepeatWrapping;

  // 5. Subtle skin micro-grain bump
  const [skC, sCtx] = makeCanvas(128);
  const randS = seededRand(307);
  sCtx.fillStyle = '#808080';
  sCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const v = Math.floor(114 + randS() * 28);
    sCtx.fillStyle = `rgb(${v},${v},${v})`;
    sCtx.fillRect(randS() * 128, randS() * 128, 2, 2);
  }
  const skinMicro = new THREE.CanvasTexture(skC);
  skinMicro.wrapS = skinMicro.wrapT = THREE.RepeatWrapping;
  skinMicro.repeat.set(2, 2);

  cachedSet = {
    fabricBump,
    fabricRough,
    gunmetalAlbedo,
    gunmetalRough,
    polymerGrip,
    wornWood,
    skinMicro,
    dispose: () => {
      fabricBump.dispose();
      fabricRough.dispose();
      gunmetalAlbedo.dispose();
      gunmetalRough.dispose();
      polymerGrip.dispose();
      wornWood.dispose();
      skinMicro.dispose();
      cachedSet = null;
    },
  };
  return cachedSet;
}
