import * as THREE from 'three';

export interface ProceduralTextures {
  asphalt: THREE.CanvasTexture;
  facade: THREE.CanvasTexture;
  facadeWarm: THREE.CanvasTexture;
  facadeHeritage: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  runway: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  waterNormal: THREE.DataTexture;
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSignageTexture(
  title: string,
  bgHex: string,
  fgHex = '#ffffff',
  accentHex?: string,
  subText?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle architectural metallic bevel border
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 120);

  if (accentHex) {
    // Crisp HDFC-style architectural emblem box on the left
    ctx.fillStyle = accentHex;
    ctx.fillRect(18, 22, 84, 84);
    ctx.fillStyle = bgHex;
    ctx.fillRect(36, 40, 48, 48);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(48, 52, 24, 24);
  }

  const textStartX = accentHex ? 120 : 256;
  ctx.textAlign = accentHex ? 'left' : 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fgHex;
  ctx.font = subText
    ? '900 48px "Inter", "Segoe UI", Arial, sans-serif'
    : '900 58px "Inter", "Segoe UI", Arial, sans-serif';
  ctx.fillText(title, textStartX, subText ? 52 : 65, accentHex ? 372 : 468);

  if (subText) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '700 22px "Inter", "Segoe UI", Arial, sans-serif';
    ctx.fillText(subText, textStartX, 96, accentHex ? 372 : 468);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createHsrpPlateTexture(
  plateNumber: string,
  commercialYellow = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  // White or Commercial Yellow HSRP background
  ctx.fillStyle = commercialYellow ? '#facc15' : '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);

  // Outer black border
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);

  // Authentic IND blue strip on left (white plates) or dark strip
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(4, 4, 28, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IND', 18, 48);
  ctx.fillStyle = '#93c5fd';
  ctx.beginPath();
  ctx.arc(18, 22, 6, 0, Math.PI * 2);
  ctx.fill();

  // Embossed Indian Registration Number
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 30px "JetBrains Mono", "Consolas", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateNumber, 144, 34, 212);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

  // 1. Realistic Multi-Lane Indian Asphalt Road Texture (512x512)
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#242830';
  rCtx.fillRect(0, 0, 512, 512);

  // Subtle dual tire-wear track shading in both lanes
  const laneGradL = rCtx.createLinearGradient(70, 0, 220, 0);
  laneGradL.addColorStop(0, 'rgba(15,18,24,0)');
  laneGradL.addColorStop(0.5, 'rgba(12,14,18,0.28)');
  laneGradL.addColorStop(1, 'rgba(15,18,24,0)');
  rCtx.fillStyle = laneGradL;
  rCtx.fillRect(60, 0, 170, 512);

  const laneGradR = rCtx.createLinearGradient(290, 0, 440, 0);
  laneGradR.addColorStop(0, 'rgba(15,18,24,0)');
  laneGradR.addColorStop(0.5, 'rgba(12,14,18,0.28)');
  laneGradR.addColorStop(1, 'rgba(15,18,24,0)');
  rCtx.fillStyle = laneGradR;
  rCtx.fillRect(280, 0, 170, 512);

  // Fine stone aggregate tarmac grain
  for (let i = 0; i < 6500; i++) {
    const shade = 28 + Math.floor(Math.random() * 26);
    rCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    rCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Crisp concrete road shoulders + white outer edge lines
  rCtx.fillStyle = '#475569';
  rCtx.fillRect(0, 0, 14, 512);
  rCtx.fillRect(498, 0, 14, 512);
  rCtx.fillStyle = '#e2e8f0';
  rCtx.fillRect(16, 0, 7, 512);
  rCtx.fillRect(489, 0, 7, 512);

  // Dashed lane lines inside each carriageway
  rCtx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  for (let y = 16; y < 512; y += 72) {
    rCtx.fillRect(136, y, 5, 34);
    rCtx.fillRect(371, y, 5, 34);
  }

  // Double amber-yellow Indian center divider lines
  rCtx.fillStyle = '#eab308';
  rCtx.fillRect(249, 0, 5, 512);
  rCtx.fillRect(258, 0, 5, 512);

  const asphalt = finalizeColorTex(roadCanvas, maxAniso, 1, 1);

  // 2. Photorealistic Blue Reflective Glass Curtain-Wall Facade (512x512)
  const facCanvas = document.createElement('canvas');
  facCanvas.width = 512;
  facCanvas.height = 512;
  const fCtx = facCanvas.getContext('2d')!;
  fCtx.fillStyle = '#cbd5e1'; // concrete/aluminum spandrel frame
  fCtx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 10; row++) {
    const y = row * 51 + 6;
    // Horizontal aluminum spandrel ledge
    fCtx.fillStyle = '#334155';
    fCtx.fillRect(0, row * 51, 512, 6);
    for (let col = 0; col < 10; col++) {
      const x = col * 51 + 4;
      const g = fCtx.createLinearGradient(x, y, x + 44, y + 40);
      const r = Math.random();
      if (r > 0.72) {
        // Warm interior lit office window
        g.addColorStop(0, '#60a5fa');
        g.addColorStop(0.5, '#93c5fd');
        g.addColorStop(1, '#fde68a');
      } else if (r > 0.35) {
        // Reflective sky-blue curtain glass
        g.addColorStop(0, '#0c4a6e');
        g.addColorStop(0.55, '#0284c7');
        g.addColorStop(1, '#38bdf8');
      } else {
        // Deep tinted architectural glass
        g.addColorStop(0, '#0f172a');
        g.addColorStop(0.6, '#1e3a5f');
        g.addColorStop(1, '#0284c7');
      }
      fCtx.fillStyle = g;
      fCtx.fillRect(x, y, 44, 41);

      // Subtle window mullion highlight
      fCtx.fillStyle = 'rgba(255,255,255,0.16)';
      fCtx.fillRect(x, y, 44, 2);
    }
  }
  const facade = finalizeColorTex(facCanvas, maxAniso, 1, 2);

  // 3. Realistic Indian Concrete & Balcony Apartment Facade (512x512)
  const warmCanvas = document.createElement('canvas');
  warmCanvas.width = 512;
  warmCanvas.height = 512;
  const wCtx = warmCanvas.getContext('2d')!;
  wCtx.fillStyle = '#e7dfd3';
  wCtx.fillRect(0, 0, 512, 512);
  // Concrete grain
  for (let i = 0; i < 2500; i++) {
    const v = 212 + Math.floor(Math.random() * 24);
    wCtx.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
    wCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    // Floor slab + recessed shadow
    wCtx.fillStyle = '#b6aa99';
    wCtx.fillRect(0, y + 50, 512, 10);
    wCtx.fillStyle = 'rgba(30, 41, 59, 0.22)';
    wCtx.fillRect(0, y + 60, 512, 4);
    for (let col = 0; col < 6; col++) {
      const x = col * 85 + 12;
      // Dark window frame + balcony glass
      wCtx.fillStyle = '#1e293b';
      wCtx.fillRect(x, y + 10, 58, 38);
      const lit = Math.random() > 0.65;
      wCtx.fillStyle = lit ? '#fde68a' : '#334155';
      wCtx.fillRect(x + 4, y + 14, 24, 30);
      wCtx.fillStyle = lit ? '#fef3c7' : '#475569';
      wCtx.fillRect(x + 30, y + 14, 24, 30);
      // Balcony railing bar
      wCtx.fillStyle = '#475569';
      wCtx.fillRect(x - 4, y + 38, 66, 3);
    }
  }
  const facadeWarm = finalizeColorTex(warmCanvas, maxAniso, 1, 2);

  // 4. Heritage Mumbai Sandstone & Arched Colonnade Facade (512x512)
  const herCanvas = document.createElement('canvas');
  herCanvas.width = 512;
  herCanvas.height = 512;
  const hCtx = herCanvas.getContext('2d')!;
  hCtx.fillStyle = '#d9b991';
  hCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 6; row++) {
    const y = row * 85;
    hCtx.fillStyle = '#a88156';
    hCtx.fillRect(0, y + 76, 512, 9);
    for (let col = 0; col < 6; col++) {
      const x = col * 85 + 16;
      // Arched heritage window
      hCtx.fillStyle = '#4a3520';
      hCtx.beginPath();
      hCtx.arc(x + 26, y + 32, 22, Math.PI, 0);
      hCtx.lineTo(x + 48, y + 68);
      hCtx.lineTo(x + 4, y + 68);
      hCtx.closePath();
      hCtx.fill();
      hCtx.fillStyle = '#bae6fd';
      hCtx.fillRect(x + 10, y + 34, 32, 30);
    }
  }
  const facadeHeritage = finalizeColorTex(herCanvas, maxAniso, 1, 1);

  // 5. Lush Natural Grass / Parks Texture
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 256;
  grassCanvas.height = 256;
  const gCtx = grassCanvas.getContext('2d')!;
  gCtx.fillStyle = '#3b6836';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const g = 82 + Math.floor(Math.random() * 48);
    gCtx.fillStyle = `rgb(${Math.floor(g * 0.56)},${g},${Math.floor(g * 0.48)})`;
    gCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const grass = finalizeColorTex(grassCanvas, maxAniso, 18, 18);

  // 6. Golden Coastal Sand
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = 256;
  sandCanvas.height = 256;
  const sCtx = sandCanvas.getContext('2d')!;
  sCtx.fillStyle = '#dec089';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const b = 192 + Math.floor(Math.random() * 38);
    sCtx.fillStyle = `rgb(${b},${b - 25},${b - 78})`;
    sCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const sand = finalizeColorTex(sandCanvas, maxAniso, 8, 8);

  // 7. Airport Runway
  const runCanvas = document.createElement('canvas');
  runCanvas.width = 256;
  runCanvas.height = 256;
  const rnCtx = runCanvas.getContext('2d')!;
  rnCtx.fillStyle = '#20242c';
  rnCtx.fillRect(0, 0, 256, 256);
  rnCtx.fillStyle = '#ffffff';
  rnCtx.fillRect(16, 0, 6, 256);
  rnCtx.fillRect(234, 0, 6, 256);
  for (let y = 12; y < 256; y += 52) {
    rnCtx.fillRect(122, y, 12, 28);
  }
  const runway = finalizeColorTex(runCanvas, maxAniso, 1, 6);

  // 8. Radial Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.24)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.needsUpdate = true;

  // 9. Water bump/normal data texture
  const wSize = 128;
  const wData = new Uint8Array(wSize * wSize * 4);
  for (let y = 0; y < wSize; y++) {
    for (let x = 0; x < wSize; x++) {
      const idx = (y * wSize + x) * 4;
      const nx = Math.sin(x * 0.25) * 0.5 + 0.5;
      const ny = Math.cos(y * 0.25) * 0.5 + 0.5;
      wData[idx] = Math.floor(nx * 255);
      wData[idx + 1] = Math.floor(ny * 255);
      wData[idx + 2] = 240;
      wData[idx + 3] = 255;
    }
  }
  const waterNormal = new THREE.DataTexture(wData, wSize, wSize);
  waterNormal.wrapS = THREE.RepeatWrapping;
  waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.repeat.set(16, 16);
  waterNormal.needsUpdate = true;

  return {
    asphalt,
    facade,
    facadeWarm,
    facadeHeritage,
    grass,
    sand,
    runway,
    contactShadow,
    waterNormal,
  };
}
