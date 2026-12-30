import * as THREE from 'three';

/** Deterministic PRNG for repeatable procedural surface weathering */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Weathered 1970s concrete/plaster facade (faded white / old cream / grey concrete) */
export function createExteriorPlasterTexture(
  baseHex: string,
  stainHex: string,
  seed: number,
  showBricks = true
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural panel seams (1970s precast concrete)
  ctx.strokeStyle = 'rgba(20, 24, 28, 0.22)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 0; x < 512; x += 256) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Mottled peeling & grit patches
  for (let i = 0; i < 650; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 4 + rand() * 34;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,250,238,${0.03 + rand() * 0.05})` : `rgba(28,32,30,${0.04 + rand() * 0.08})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Exposed brick patches beneath peeling plaster
  if (showBricks) {
    for (let p = 0; p < 5; p++) {
      const px = rand() * 440;
      const py = rand() * 440;
      const pw = 36 + rand() * 52;
      const ph = 24 + rand() * 40;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(px + pw / 2, py + ph / 2, pw / 2, ph / 2, rand() * 0.5, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#4e352b';
      ctx.fillRect(px, py, pw, ph);
      for (let by = py; by < py + ph; by += 8) {
        const off = ((by / 8) % 2) * 10;
        for (let bx = px - off; bx < px + pw; bx += 20) {
          ctx.fillStyle = rand() > 0.4 ? '#6e3f30' : '#583328';
          ctx.fillRect(bx + 1, by + 1, 18, 6);
        }
      }
      ctx.restore();
    }
  }

  // Vertical rain & rust runoff streaks (subtle weathered concrete staining)
  for (let i = 0; i < 24; i++) {
    const x = rand() * 512;
    const w = 10 + rand() * 28;
    const h = 90 + rand() * 260;
    const y0 = rand() * 180;
    const g = ctx.createLinearGradient(x, y0, x, y0 + h);
    g.addColorStop(0, stainHex);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.08 + rand() * 0.11;
    ctx.fillStyle = g;
    ctx.fillRect(x, y0, w, h);
  }
  ctx.globalAlpha = 1;

  // Fine plaster cracks
  ctx.strokeStyle = 'rgba(18, 20, 18, 0.28)';
  for (let i = 0; i < 16; i++) {
    ctx.lineWidth = 0.8 + rand() * 1.1;
    ctx.beginPath();
    let cx = rand() * 512;
    let cy = rand() * 512;
    ctx.moveTo(cx, cy);
    const segs = 4 + Math.floor(rand() * 5);
    for (let s = 0; s < segs; s++) {
      cx += (rand() - 0.5) * 32;
      cy += rand() * 28;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Bottom damp moss gradient
  const moss = ctx.createLinearGradient(0, 410, 0, 512);
  moss.addColorStop(0, 'rgba(30, 44, 24, 0)');
  moss.addColorStop(1, 'rgba(26, 40, 22, 0.36)');
  ctx.fillStyle = moss;
  ctx.fillRect(0, 410, 512, 102);

  return finishTexture(c, 1, 1);
}

/** Aged interior hospital wall with dado band, peeling paint & mould */
export function createInteriorWallTexture(seed: number, tint = '#8d9286', dado = '#4a5a52'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(seed);

  // Upper wall faded cream/sage
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 512, 512);

  // Lower dado paint (1970s government hospital green/grey lower half)
  ctx.fillStyle = dado;
  ctx.fillRect(0, 315, 512, 197);

  // Dado trim strip
  ctx.fillStyle = '#2d3632';
  ctx.fillRect(0, 312, 512, 6);
  ctx.fillRect(0, 496, 512, 16);

  // Peeling patches & grime
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 6 + rand() * 28;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(24, 28, 22, 0.08)' : 'rgba(185, 180, 160, 0.06)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mould/water stains near ceiling & floor
  for (let i = 0; i < 24; i++) {
    const x = rand() * 512;
    const y = rand() > 0.45 ? rand() * 110 : 390 + rand() * 110;
    const r = 16 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(22, 26, 18, 0.45)');
    g.addColorStop(1, 'rgba(22, 26, 18, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cracks
  ctx.strokeStyle = 'rgba(20, 22, 20, 0.35)';
  for (let i = 0; i < 14; i++) {
    ctx.lineWidth = 1;
    let cx = rand() * 512;
    let cy = rand() * 512;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 26;
      cy += rand() * 24;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  return finishTexture(c, 1, 1);
}

/** Cracked dusty hospital terrazzo / checkerboard tile floor */
export function createHospitalTileTexture(seed: number, c1 = '#73766d', c2 = '#50554f', repeat = 3): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(seed);
  const tiles = 8;
  const s = 512 / tiles;

  for (let row = 0; row < tiles; row++) {
    for (let col = 0; col < tiles; col++) {
      const alt = (row + col) % 2 === 0;
      const missing = rand() < 0.06;
      ctx.fillStyle = missing ? '#343632' : alt ? c1 : c2;
      ctx.fillRect(col * s, row * s, s, s);
      // Slight per-tile shade jitter
      ctx.fillStyle = `rgba(0,0,0,${rand() * 0.14})`;
      ctx.fillRect(col * s, row * s, s, s);
      // Grout line
      ctx.strokeStyle = 'rgba(20, 22, 20, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col * s, row * s, s, s);
      // Occasional crack across tile
      if (rand() < 0.25) {
        ctx.strokeStyle = 'rgba(15, 16, 14, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(col * s + rand() * s, row * s);
        ctx.lineTo(col * s + rand() * s, row * s + s);
        ctx.stroke();
      }
    }
  }

  // Dust & grime film
  for (let i = 0; i < 450; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 4 + rand() * 24;
    ctx.fillStyle = `rgba(38, 35, 28, ${0.04 + rand() * 0.08})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finishTexture(c, repeat, repeat);
}

/** Cracked weathered asphalt road with grit & oil patches */
export function createAsphaltTexture(seed = 404, repeatX = 8, repeatY = 2): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(seed);

  ctx.fillStyle = '#232629';
  ctx.fillRect(0, 0, 512, 512);

  // Aggregate speckles
  for (let i = 0; i < 4500; i++) {
    const v = 26 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  // Oil stains / wet grime puddles
  for (let i = 0; i < 22; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 18 + rand() * 58;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(10, 12, 14, 0.42)');
    g.addColorStop(1, 'rgba(10, 12, 14, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep tar cracks + faint moss tufts
  for (let i = 0; i < 24; i++) {
    let cx = rand() * 512;
    let cy = rand() * 512;
    ctx.strokeStyle = rand() > 0.3 ? 'rgba(8, 9, 10, 0.7)' : 'rgba(35, 48, 28, 0.45)';
    ctx.lineWidth = 1.2 + rand() * 1.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rand() - 0.5) * 44;
      cy += (rand() - 0.5) * 44;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  return finishTexture(c, repeatX, repeatY);
}

/** Forest floor / dead grass / dirt ground */
export function createGroundTexture(seed = 808): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(seed);

  ctx.fillStyle = '#242b1e';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 4 + rand() * 20;
    const pick = rand();
    ctx.fillStyle =
      pick < 0.35
        ? 'rgba(30, 38, 22, 0.25)'
        : pick < 0.7
        ? 'rgba(46, 40, 28, 0.22)'
        : 'rgba(18, 24, 15, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fallen dead leaf speckles & pebbles
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = rand() > 0.4 ? 'rgba(72, 54, 34, 0.45)' : 'rgba(54, 62, 38, 0.45)';
    ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 3, 2);
  }

  return finishTexture(c, 26, 26);
}

/** Rusted corrugated metal / abandoned roof / shutters */
export function createRustedMetalTexture(seed = 505, base = '#464d52'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(seed);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  // Corrugation ribs
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x + 6, 0, 4, 256);
  }

  // Rust blotches & streaks
  for (let i = 0; i < 120; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 4 + rand() * 26;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(105, 48, 22, 0.36)' : 'rgba(72, 30, 14, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finishTexture(c, 1, 1);
}

/** Damaged brick masonry for town buildings & compound wall */
export function createBrickTexture(seed = 606, base = '#5c4138'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(seed);

  ctx.fillStyle = '#33312d';
  ctx.fillRect(0, 0, 256, 256);

  const bh = 16;
  const bw = 32;
  for (let row = 0; row < 256 / bh; row++) {
    const off = (row % 2) * (bw / 2);
    for (let col = -1; col < 256 / bw + 1; col++) {
      ctx.fillStyle = base;
      ctx.fillRect(col * bw + off + 1.5, row * bh + 1.5, bw - 3, bh - 3);
      ctx.fillStyle = `rgba(${rand() > 0.5 ? 255 : 0},${rand() > 0.5 ? 220 : 0},0,${rand() * 0.12})`;
      ctx.fillRect(col * bw + off + 1.5, row * bh + 1.5, bw - 3, bh - 3);
    }
  }
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = 'rgba(20, 28, 18, 0.14)';
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 6 + rand() * 18, 0, Math.PI * 2);
    ctx.fill();
  }

  return finishTexture(c, 2, 1);
}

/** High-contrast weathered sign canvas generator */
export function createSignTexture(
  lines: string[],
  opts: {
    bg?: string;
    fg?: string;
    border?: string;
    rust?: number;
    width?: number;
    height?: number;
    fontSize?: number;
    subFontSize?: number;
    accentStripe?: string;
    seed?: number;
  } = {}
): THREE.CanvasTexture {
  const w = opts.width ?? 1024;
  const h = opts.height ?? 256;
  const [c, ctx] = makeCanvas(w, h);
  const rand = mulberry32(opts.seed ?? 991);

  ctx.fillStyle = opts.bg ?? '#24292b';
  ctx.fillRect(0, 0, w, h);

  if (opts.accentStripe) {
    ctx.fillStyle = opts.accentStripe;
    ctx.fillRect(0, 0, w, 18);
    ctx.fillRect(0, h - 18, w, 18);
  }

  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, w - 24, h - 24);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.fg ?? '#cfd6d2';

  const mainSize = opts.fontSize ?? Math.floor(h * 0.34);
  const subSize = opts.subFontSize ?? Math.floor(h * 0.18);

  if (lines.length === 1) {
    ctx.font = `700 ${mainSize}px Oswald, Impact, Arial, sans-serif`;
    ctx.fillText(lines[0], w / 2, h / 2 + 4);
  } else {
    ctx.font = `700 ${mainSize}px Oswald, Impact, Arial, sans-serif`;
    ctx.fillText(lines[0], w / 2, h * 0.39);
    ctx.font = `600 ${subSize}px "IBM Plex Mono", Arial, sans-serif`;
    ctx.fillStyle = opts.fg ?? '#b4beb8';
    ctx.globalAlpha = 0.88;
    ctx.fillText(lines[1], w / 2, h * 0.72);
    ctx.globalAlpha = 1;
  }

  // Heavy 50-year rust, flaking paint & grime overlay
  const rustAmount = opts.rust ?? 0.5;
  const count = Math.floor(140 * rustAmount);
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 4 + rand() * 34;
    ctx.fillStyle =
      rand() > 0.35
        ? `rgba(82, 36, 16, ${0.22 + rand() * 0.42})`
        : `rgba(18, 22, 20, ${0.25 + rand() * 0.45})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Peeling/missing streaks
  for (let i = 0; i < Math.floor(24 * rustAmount); i++) {
    ctx.fillStyle = 'rgba(58, 26, 12, 0.45)';
    ctx.fillRect(rand() * w, rand() * h, 4 + rand() * 14, 18 + rand() * 70);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Cracked/grimy window glass alpha map texture */
export function createBrokenGlassTexture(seed = 333): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(seed);
  ctx.fillStyle = 'rgba(95, 118, 132, 0.42)';
  ctx.fillRect(0, 0, 256, 256);

  // Grime around edges
  const g = ctx.createRadialGradient(128, 128, 40, 128, 128, 160);
  g.addColorStop(0, 'rgba(60, 74, 82, 0.08)');
  g.addColorStop(1, 'rgba(28, 34, 30, 0.65)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Fracture lines
  ctx.strokeStyle = 'rgba(210, 228, 240, 0.7)';
  ctx.lineWidth = 1.6;
  const hx = 90 + rand() * 80;
  const hy = 90 + rand() * 80;
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + (rand() - 0.5) * 0.3;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(ang) * (40 + rand() * 120), hy + Math.sin(ang) * (40 + rand() * 120));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
