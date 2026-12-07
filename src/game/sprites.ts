import * as THREE from 'three';
import type { Team, UnitClass } from './types';

export type UnitAnimState = 'idle' | 'run' | 'attack' | 'skill' | 'stun';

interface Palette {
  outline: string;
  dark: string;
  mid: string;
  light: string;
  steel: string;
  team: string;
  glow: string;
  core: string;
  accent: string;
}

function getPalette(team: Team, hitFlash: boolean): Palette {
  if (hitFlash) {
    return {
      outline: '#ffffff',
      dark: '#ffffff',
      mid: '#ffffff',
      light: '#ffffff',
      steel: '#ffffff',
      team: '#ffffff',
      glow: '#ffffff',
      core: '#ffffff',
      accent: '#ffffff',
    };
  }
  if (team === 'cyan') {
    return {
      outline: '#060a12',
      dark: '#162033',
      mid: '#2c4160',
      light: '#5a7ba3',
      steel: '#8faecc',
      team: '#009fc4',
      glow: '#00f6ff',
      core: '#dcffff',
      accent: '#42e8ff',
    };
  }
  return {
    outline: '#120807',
    dark: '#301a1c',
    mid: '#59302c',
    light: '#915c50',
    steel: '#ba9284',
    team: '#de5200',
    glow: '#ff851b',
    core: '#fff0ad',
    accent: '#ffad33',
  };
}

function makePixelCanvas(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  return canvas;
}

function toNearestTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makePixelTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.CanvasTexture {
  return toNearestTexture(makePixelCanvas(width, height, draw));
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * Adds a crisp 1px pixel-art silhouette outline around all drawn opaque pixels.
 */
function applyPixelOutline(ctx: CanvasRenderingContext2D, width: number, height: number, outlineColor: string): void {
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const toOutline: [number, number][] = [];

  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return d[(y * width + x) * 4 + 3] > 20;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isOpaque(x, y)) continue;
      if (isOpaque(x - 1, y) || isOpaque(x + 1, y) || isOpaque(x, y - 1) || isOpaque(x, y + 1)) {
        toOutline.push([x, y]);
      }
    }
  }

  ctx.fillStyle = outlineColor;
  for (const [x, y] of toOutline) {
    ctx.fillRect(x, y, 1, 1);
  }
}

/**
 * 24x24 Vanguard Heavy (armored exo-juggernaut with glowing tower shield + twin rotary plasma cannon)
 */
function drawHeavy24(ctx: CanvasRenderingContext2D, state: UnitAnimState, frame: number, p: Palette): void {
  const bob = state === 'idle' ? (frame % 2 === 1 ? 1 : 0) : state === 'run' ? (frame % 2 === 1 ? -1 : 0) : 0;
  const lean = state === 'skill' ? 1 : state === 'stun' ? -1 : 0;
  const legOffsets = [
    [0, 0],
    [-2, 2],
    [0, -1],
    [2, -2],
  ];
  const [lShift, rShift] = state === 'run' ? legOffsets[frame % 4] : [0, 0];

  // Heavy hydraulic boots & legs
  px(ctx, 7 + lShift * 0.5, 17, 4, 4, p.dark);
  px(ctx, 7 + lShift * 0.5, 20, 4, 2, p.team);
  px(ctx, 13 + rShift * 0.5, 17, 4, 4, p.dark);
  px(ctx, 13 + rShift * 0.5, 20, 4, 2, p.team);

  // Armored chest chassis
  px(ctx, 6 + lean, 9 + bob, 12, 8, p.mid);
  px(ctx, 7 + lean, 10 + bob, 10, 6, p.dark);
  px(ctx, 9 + lean, 11 + bob, 6, 3, p.team);
  // Reactor chest core
  px(ctx, 11 + lean, 12 + bob, 2, 2, state === 'skill' ? p.core : p.glow);

  // Broad shoulder pauldrons
  px(ctx, 4 + lean, 8 + bob, 4, 4, p.light);
  px(ctx, 5 + lean, 9 + bob, 2, 2, p.team);
  px(ctx, 16 + lean, 8 + bob, 4, 4, p.light);
  px(ctx, 17 + lean, 9 + bob, 2, 2, p.team);

  // Armored dome helmet + luminous visor slit
  px(ctx, 8 + lean, 3 + bob, 8, 6, p.mid);
  px(ctx, 9 + lean, 3 + bob, 6, 2, p.light);
  px(ctx, 9 + lean, 5 + bob, 7, 2, p.dark);
  px(ctx, 10 + lean, 5 + bob, 6, 2, state === 'stun' ? '#ffdd44' : p.glow);
  px(ctx, 11 + lean, 5 + bob, 4, 1, p.core);

  // Left-side Energy Aegis Riot Shield (expands brightly during skill cast!)
  if (state === 'skill') {
    px(ctx, 1, 5, 5, 14, p.glow);
    px(ctx, 2, 6, 3, 12, p.core);
    px(ctx, 2, 9, 2, 6, p.team);
  } else {
    px(ctx, 2, 9 + bob, 4, 9, p.team);
    px(ctx, 3, 10 + bob, 2, 7, p.glow);
    px(ctx, 3, 11 + bob, 1, 5, p.core);
  }

  // Right-side Dual Plasma Repeater Cannon
  const recoil = state === 'attack' ? -1 : 0;
  px(ctx, 17 + recoil, 11 + bob, 5, 4, p.steel);
  px(ctx, 18 + recoil, 12 + bob, 4, 2, p.dark);
  px(ctx, 20 + recoil, 11 + bob, 2, 1, p.glow);
  px(ctx, 20 + recoil, 14 + bob, 2, 1, p.glow);
  if (state === 'attack') {
    px(ctx, 21, 10 + bob, 2, 6, p.glow);
    px(ctx, 22, 12 + bob, 1, 2, p.core);
  }

  if (state === 'stun') {
    px(ctx, 6, 2, 2, 1, '#ffdd44');
    px(ctx, 16, 2, 2, 1, '#ffdd44');
    px(ctx, 11, 1, 2, 1, '#ffffff');
  }
}

/**
 * 24x24 Rail Sniper (sleek hooded cyber-marksman, tactical cloak, long illuminated railgun)
 */
function drawSniper24(ctx: CanvasRenderingContext2D, state: UnitAnimState, frame: number, p: Palette): void {
  const bob = state === 'idle' ? (frame % 2 === 1 ? 1 : 0) : state === 'run' ? (frame % 2 === 1 ? -1 : 0) : 0;
  const stride = [
    [-1, 1],
    [-3, 2],
    [1, -1],
    [2, -3],
  ];
  const [lS, rS] = state === 'run' ? stride[frame % 4] : [0, 0];

  // Agile combat legs
  px(ctx, 8 + lS * 0.5, 16, 3, 5, p.dark);
  px(ctx, 8 + lS * 0.5, 20, 3, 2, p.team);
  px(ctx, 12 + rS * 0.5, 16, 3, 5, p.dark);
  px(ctx, 12 + rS * 0.5, 20, 3, 2, p.team);

  // Flowing tactical recon cape/cloak
  const capeSway = state === 'run' ? (frame % 2 === 0 ? -1 : 0) : 0;
  px(ctx, 4 + capeSway, 10 + bob, 4, 8, p.team);
  px(ctx, 5 + capeSway, 11 + bob, 3, 6, p.dark);

  // Slim armored torso
  px(ctx, 8, 9 + bob, 7, 7, p.mid);
  px(ctx, 9, 10 + bob, 5, 5, p.dark);
  px(ctx, 10, 10 + bob, 3, 2, p.team);

  // Hooded optic helmet + glowing targeting lens
  px(ctx, 8, 3 + bob, 7, 6, p.team);
  px(ctx, 9, 4 + bob, 6, 4, p.dark);
  px(ctx, 11, 5 + bob, 4, 2, state === 'stun' ? '#ffdd44' : p.glow);
  px(ctx, 13, 5 + bob, 2, 1, p.core);
  // Antenna comms fin
  px(ctx, 8, 1 + bob, 1, 3, p.steel);
  px(ctx, 8, 1 + bob, 1, 1, p.glow);

  // Long Signature Railgun spanning horizontally across frame
  const recoil = state === 'attack' ? -2 : 0;
  px(ctx, 5 + recoil, 11 + bob, 16, 2, p.steel);
  px(ctx, 7 + recoil, 13 + bob, 11, 2, p.dark);
  // Illuminated magnetic rail coils
  px(ctx, 13 + recoil, 11 + bob, 8, 1, state === 'skill' ? p.core : p.glow);
  px(ctx, 15 + recoil, 12 + bob, 7, 1, p.glow);
  // Optic scope
  px(ctx, 11 + recoil, 9 + bob, 4, 2, p.light);
  px(ctx, 14 + recoil, 9 + bob, 1, 1, p.core);

  if (state === 'attack' || state === 'skill') {
    const flareH = state === 'skill' ? 6 : 4;
    px(ctx, 20, 12 - flareH / 2 + bob, 3, flareH, p.glow);
    px(ctx, 21, 11 + bob, 2, 2, p.core);
  }

  if (state === 'stun') {
    px(ctx, 7, 1, 2, 1, '#ffdd44');
    px(ctx, 14, 2, 2, 1, '#ffdd44');
  }
}

/**
 * 24x24 Jet-Scout (nimble thruster-winged raider with twin energy vents & rapid pulse carbine)
 */
function drawScout24(ctx: CanvasRenderingContext2D, state: UnitAnimState, frame: number, p: Palette): void {
  const hover = state === 'skill' ? -2 : state === 'run' ? (frame % 2 === 1 ? -1 : 0) : frame % 2 === 1 ? 1 : 0;
  const dashLean = state === 'skill' ? 2 : state === 'run' ? 1 : 0;
  const stride = [
    [-2, 2],
    [-3, 1],
    [2, -2],
    [1, -3],
  ];
  const [lS, rS] = state === 'run' ? stride[frame % 4] : state === 'skill' ? [-3, -1] : [0, 0];

  // Twin Back-Mounted Jetpack Thruster Wings
  px(ctx, 3, 7 + hover, 5, 7, p.mid);
  px(ctx, 4, 8 + hover, 3, 5, p.team);
  // Thruster glow plumes (massive during Jet Dash!)
  if (state === 'skill') {
    px(ctx, 1, 12 + hover, 5, 5, p.glow);
    px(ctx, 2, 13 + hover, 3, 3, p.core);
    px(ctx, 1, 7 + hover, 3, 3, p.glow);
  } else {
    px(ctx, 2, 13 + hover, 3, frame % 2 === 0 ? 3 : 2, p.glow);
    px(ctx, 3, 13 + hover, 1, 2, p.core);
  }

  // Agile sprint legs
  px(ctx, 8 + lS * 0.5, 16 + hover, 3, 5, p.dark);
  px(ctx, 8 + lS * 0.5, 20 + hover, 3, 2, p.glow);
  px(ctx, 12 + rS * 0.5, 16 + hover, 3, 5, p.dark);
  px(ctx, 12 + rS * 0.5, 20 + hover, 3, 2, p.glow);

  // Streamlined scout torso
  px(ctx, 8 + dashLean, 9 + hover, 7, 7, p.team);
  px(ctx, 9 + dashLean, 10 + hover, 5, 5, p.dark);
  px(ctx, 10 + dashLean, 11 + hover, 3, 2, p.glow);

  // Aerodynamic full-face visor helmet
  px(ctx, 8 + dashLean, 3 + hover, 8, 6, p.light);
  px(ctx, 9 + dashLean, 4 + hover, 6, 4, p.dark);
  px(ctx, 10 + dashLean, 5 + hover, 6, 2, state === 'stun' ? '#ffdd44' : p.glow);
  px(ctx, 12 + dashLean, 5 + hover, 4, 1, p.core);

  // Rapid Pulse Carbine
  const recoil = state === 'attack' ? -1 : 0;
  px(ctx, 14 + dashLean + recoil, 11 + hover, 6, 3, p.steel);
  px(ctx, 17 + dashLean + recoil, 11 + hover, 3, 2, p.glow);
  if (state === 'attack') {
    px(ctx, 20 + dashLean, 10 + hover, 2, 5, p.glow);
    px(ctx, 21 + dashLean, 11 + hover, 1, 2, p.core);
  }

  if (state === 'stun') {
    px(ctx, 7, 1, 2, 1, '#ffdd44');
    px(ctx, 15, 1, 2, 1, '#ffdd44');
  }
}

function renderUnitCanvas(
  team: Team,
  unitClass: UnitClass,
  state: UnitAnimState,
  frame: number,
  hitFlash = false
): HTMLCanvasElement {
  const p = getPalette(team, hitFlash);
  return makePixelCanvas(24, 24, (ctx) => {
    if (unitClass === 'heavy') drawHeavy24(ctx, state, frame, p);
    else if (unitClass === 'sniper') drawSniper24(ctx, state, frame, p);
    else drawScout24(ctx, state, frame, p);
    applyPixelOutline(ctx, 24, 24, p.outline);
  });
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  palette: Record<string, string>
): void {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

const FLAG_FRAMES: string[][] = [
  [
    '....kk..........',
    '...kvvk.........',
    '...kggkkkkkkkk..',
    '...kggttttgggtk.',
    '...kggttvvgggttk',
    '...kggtvvvvggttk',
    '...kggttvvgggttk',
    '...kggttttgggtk.',
    '...kggkkkkkkkk..',
    '...kllk.........',
    '...kllk.........',
    '...kllk.........',
    '...kllk.........',
    '...kllk.........',
    '...kllk.........',
    '..kllllk........',
    '..kkkkkk........',
    '................',
  ],
  [
    '....kk..........',
    '...kvvk.........',
    '...kggkkkkkk....',
    '...kggttttggkkk.',
    '...kggttvvggtttk',
    '...kggtvvvggtttk',
    '...kggttvvggtttk',
    '...kggttttggkkk.',
    '...kggkkkkkk....',
    '...kllk.........',
    '...kllk.........',
    '...kllk.........',
    '...kllk.........',
    '...kllk.........',
    '...kllk.........',
    '..kllllk........',
    '..kkkkkk........',
    '................',
  ],
];

const COMMANDER_PORTRAIT_IDLE: string[] = [
  '....kkkkkkkk....',
  '...kddddddddk...',
  '..kddmmmmmmddk..',
  '..kdmmttttmmdk..',
  '.kdkkggggggkkdk.',
  '.kdkgvvvvvvgkdk.',
  '.kdkgvvvvvvgkdk.',
  '.kdkkggggggkkdk.',
  '..kdkssllsskdk..',
  '..kdksssssskdk..',
  '..k.ksmmmmsk.k..',
  '...kdksssskdk...',
  '..kttddddddttk..',
  '.kttmmggggmmttk.',
  '.kddmmddddmmddk.',
  '.kkkkkkkkkkkkkk.',
];

const COMMANDER_PORTRAIT_TALK: string[] = [
  '....kkkkkkkk....',
  '...kddddddddk...',
  '..kddmmmmmmddk..',
  '..kdmmttttmmdk..',
  '.kgkkggggggkkgk.',
  '.kvkgvvvvvvgkvk.',
  '.kgkgvvvvvvgkgk.',
  '.kdkkggggggkkdk.',
  '..kdkssllsskdk..',
  '..kdksgvvgskdk..',
  '..k.ksmkkmsk.k..',
  '...kdksssskdk...',
  '..kttddddddttk..',
  '.kttmmvvvvmmttk.',
  '.kddmmddddmmddk.',
  '.kkkkkkkkkkkkkk.',
];

export interface UnitSpriteSet {
  idle: THREE.CanvasTexture[];
  run: THREE.CanvasTexture[];
  attack: THREE.CanvasTexture;
  skill: THREE.CanvasTexture;
  stun: THREE.CanvasTexture;
  flash: THREE.CanvasTexture;
}

export interface SpriteBank {
  units: Record<Team, Record<UnitClass, UnitSpriteSet>>;
  flags: Record<Team, THREE.CanvasTexture[]>;
  tiles: {
    deck: THREE.CanvasTexture;
    deckHigh: THREE.CanvasTexture;
    bridge: THREE.CanvasTexture;
    ramp: THREE.CanvasTexture;
    wall: THREE.CanvasTexture;
    barrier: THREE.CanvasTexture;
    baseCyan: THREE.CanvasTexture;
    baseOrange: THREE.CanvasTexture;
    chasm: THREE.CanvasTexture;
  };
}

export function renderUnitPortraitDataUrl(team: Team, unitClass: UnitClass): string {
  return renderUnitCanvas(team, unitClass, 'idle', 0, false).toDataURL();
}

export function renderSkillIconDataUrl(unitClass: UnitClass): string {
  const canvas = makePixelCanvas(16, 16, (ctx) => {
    ctx.fillStyle = '#071424';
    ctx.fillRect(0, 0, 16, 16);
    if (unitClass === 'heavy') {
      // Glowing hexagonal Aegis Shield icon
      px(ctx, 4, 2, 8, 2, '#00f6ff');
      px(ctx, 3, 4, 10, 6, '#009fc4');
      px(ctx, 4, 5, 8, 5, '#00f6ff');
      px(ctx, 5, 10, 6, 2, '#00f6ff');
      px(ctx, 6, 12, 4, 2, '#009fc4');
      px(ctx, 7, 5, 2, 6, '#dcffff');
      px(ctx, 5, 7, 6, 2, '#dcffff');
    } else if (unitClass === 'sniper') {
      // Piercing Hyper-Rail crossbeam icon
      px(ctx, 1, 7, 14, 2, '#00f6ff');
      px(ctx, 2, 7, 12, 1, '#ffffff');
      px(ctx, 6, 3, 4, 10, '#009fc4');
      px(ctx, 7, 2, 2, 12, '#00f6ff');
      px(ctx, 7, 6, 2, 4, '#ffdd44');
    } else {
      // Twin Jet Thruster chevron icon
      px(ctx, 2, 4, 5, 2, '#009fc4');
      px(ctx, 4, 6, 5, 2, '#00f6ff');
      px(ctx, 6, 8, 5, 2, '#00f6ff');
      px(ctx, 4, 10, 5, 2, '#009fc4');
      px(ctx, 9, 4, 5, 2, '#00f6ff');
      px(ctx, 11, 6, 4, 4, '#dcffff');
      px(ctx, 9, 10, 5, 2, '#00f6ff');
    }
  });
  return canvas.toDataURL();
}

export function renderCommanderPortraitDataUrl(talking: boolean): string {
  const palette: Record<string, string> = {
    k: '#060a12',
    d: '#182436',
    m: '#2f4566',
    l: '#ffd5a8',
    s: '#e2ab82',
    t: '#009fc4',
    g: '#00f6ff',
    v: '#d6ffff',
  };
  const grid = talking ? COMMANDER_PORTRAIT_TALK : COMMANDER_PORTRAIT_IDLE;
  const canvas = makePixelCanvas(16, 16, (ctx) => {
    ctx.fillStyle = '#091524';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#0d2238';
    for (let y = 0; y < 16; y += 2) ctx.fillRect(0, y, 16, 1);
    drawGrid(ctx, grid, palette);
  });
  return canvas.toDataURL();
}

function buildUnitSet(team: Team, unitClass: UnitClass): UnitSpriteSet {
  return {
    idle: [
      toNearestTexture(renderUnitCanvas(team, unitClass, 'idle', 0)),
      toNearestTexture(renderUnitCanvas(team, unitClass, 'idle', 1)),
    ],
    run: [
      toNearestTexture(renderUnitCanvas(team, unitClass, 'run', 0)),
      toNearestTexture(renderUnitCanvas(team, unitClass, 'run', 1)),
      toNearestTexture(renderUnitCanvas(team, unitClass, 'run', 2)),
      toNearestTexture(renderUnitCanvas(team, unitClass, 'run', 3)),
    ],
    attack: toNearestTexture(renderUnitCanvas(team, unitClass, 'attack', 0)),
    skill: toNearestTexture(renderUnitCanvas(team, unitClass, 'skill', 0)),
    stun: toNearestTexture(renderUnitCanvas(team, unitClass, 'stun', 0)),
    flash: toNearestTexture(renderUnitCanvas(team, unitClass, 'idle', 0, true)),
  };
}

function buildFlagSet(team: Team): THREE.CanvasTexture[] {
  const palette: Record<string, string> =
    team === 'cyan'
      ? { k: '#070b14', l: '#6485ad', t: '#00a8cc', g: '#00f6ff', v: '#d4ffff' }
      : { k: '#140908', l: '#946154', t: '#e05600', g: '#ff851b', v: '#ffeba3' };
  return FLAG_FRAMES.map((grid) =>
    makePixelTexture(16, 18, (ctx) => {
      drawGrid(ctx, grid, palette);
    })
  );
}

export function createSpriteBank(): SpriteBank {
  const deck = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#141c2b';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#1c273b';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#0e1420';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillStyle = '#293852';
    ctx.fillRect(1, 1, 14, 1);
    ctx.fillRect(1, 1, 1, 14);
    ctx.fillStyle = '#3a4f73';
    ctx.fillRect(2, 2, 1, 1);
    ctx.fillRect(13, 2, 1, 1);
    ctx.fillRect(2, 13, 1, 1);
    ctx.fillRect(13, 13, 1, 1);
    ctx.fillStyle = '#162030';
    ctx.fillRect(4, 4, 8, 8);
    ctx.fillStyle = '#223047';
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = '#0f3c54';
    ctx.fillRect(7, 7, 2, 2);
  });

  const deckHigh = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#212e42';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#2b3c57';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#162030';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillStyle = '#527099';
    ctx.fillRect(1, 1, 14, 1);
    ctx.fillRect(1, 1, 1, 14);
    ctx.fillStyle = '#00c8e8';
    ctx.fillRect(2, 2, 1, 1);
    ctx.fillRect(13, 13, 1, 1);
    ctx.fillStyle = '#223047';
    ctx.fillRect(4, 4, 8, 8);
    ctx.fillStyle = '#354a6b';
    ctx.fillRect(5, 7, 6, 2);
  });

  const bridge = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#061a2b';
    ctx.fillRect(0, 0, 16, 16);
    for (let x = 1; x < 15; x += 3) {
      ctx.fillStyle = '#0c4e73';
      ctx.fillRect(x, 2, 2, 12);
      ctx.fillStyle = '#19b8e8';
      ctx.fillRect(x, 3, 1, 10);
    }
    ctx.fillStyle = '#7cf8ff';
    ctx.fillRect(0, 7, 16, 2);
    ctx.fillStyle = '#00f6ff';
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(0, 14, 16, 2);
    ctx.fillStyle = '#d4ffff';
    ctx.fillRect(0, 0, 16, 1);
  });

  const ramp = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#1c2638';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 1; y < 15; y += 4) {
      ctx.fillStyle = '#344766';
      ctx.fillRect(1, y, 14, 2);
      ctx.fillStyle = '#00d4ff';
      ctx.fillRect(4, y, 8, 1);
      ctx.fillStyle = '#8ef8ff';
      ctx.fillRect(6, y, 4, 1);
    }
    ctx.fillStyle = '#0f1624';
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
  });

  const wall = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#141a26';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#253042';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#111722';
    ctx.fillRect(3, 2, 2, 12);
    ctx.fillRect(11, 2, 2, 12);
    ctx.fillStyle = '#455c7d';
    ctx.fillRect(6, 1, 4, 14);
    ctx.fillStyle = '#00e1ff';
    ctx.fillRect(7, 2, 2, 12);
    ctx.fillStyle = '#c4ffff';
    ctx.fillRect(7, 4, 1, 8);
  });

  const barrier = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#092a3d';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#105575';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#2fe4ff';
    for (let i = -16; i < 32; i += 4) {
      for (let p = 0; p < 16; p++) {
        const x = i + p;
        if (x >= 1 && x < 15 && p >= 2 && p < 11) {
          ctx.fillRect(x, p, 1, 1);
        }
      }
    }
    ctx.fillStyle = '#222d40';
    ctx.fillRect(0, 12, 16, 4);
    ctx.fillStyle = '#536c91';
    ctx.fillRect(1, 12, 14, 1);
    ctx.fillStyle = '#c2ffff';
    ctx.fillRect(0, 1, 16, 1);
  });

  const makeBaseTex = (primary: string, bright: string, dark: string) =>
    makePixelTexture(16, 16, (ctx) => {
      ctx.fillStyle = dark;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = primary;
      ctx.fillRect(1, 1, 14, 14);
      ctx.fillStyle = dark;
      ctx.fillRect(3, 3, 10, 10);
      ctx.fillStyle = bright;
      ctx.fillRect(1, 1, 4, 1);
      ctx.fillRect(1, 1, 1, 4);
      ctx.fillRect(11, 1, 4, 1);
      ctx.fillRect(14, 1, 1, 4);
      ctx.fillRect(1, 14, 4, 1);
      ctx.fillRect(1, 11, 1, 4);
      ctx.fillRect(11, 14, 4, 1);
      ctx.fillRect(14, 11, 1, 4);
      ctx.fillStyle = primary;
      ctx.fillRect(5, 5, 6, 6);
      ctx.fillStyle = bright;
      ctx.fillRect(7, 7, 2, 2);
    });

  const baseCyan = makeBaseTex('#009fc4', '#8cffff', '#081f2e');
  const baseOrange = makeBaseTex('#cf5200', '#ffca78', '#2e1408');

  const chasm = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#040914';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#0a1e38';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillStyle = '#113b69';
    ctx.fillRect(7, 7, 2, 2);
  });
  chasm.wrapS = THREE.RepeatWrapping;
  chasm.wrapT = THREE.RepeatWrapping;
  chasm.repeat.set(34, 24);

  return {
    units: {
      cyan: {
        heavy: buildUnitSet('cyan', 'heavy'),
        sniper: buildUnitSet('cyan', 'sniper'),
        scout: buildUnitSet('cyan', 'scout'),
      },
      orange: {
        heavy: buildUnitSet('orange', 'heavy'),
        sniper: buildUnitSet('orange', 'sniper'),
        scout: buildUnitSet('orange', 'scout'),
      },
    },
    flags: {
      cyan: buildFlagSet('cyan'),
      orange: buildFlagSet('orange'),
    },
    tiles: {
      deck,
      deckHigh,
      bridge,
      ramp,
      wall,
      barrier,
      baseCyan,
      baseOrange,
      chasm,
    },
  };
}
