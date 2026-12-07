import * as THREE from 'three';
import type { Team, UnitClass } from './types';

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

function makePixelTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.CanvasTexture {
  const canvas = makePixelCanvas(width, height, draw);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  palette: Record<string, string>
): void {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function getTeamPalette(team: Team, hitFlash: boolean): Record<string, string> {
  if (hitFlash) {
    return {
      k: '#ffffff',
      d: '#ffffff',
      m: '#ffffff',
      l: '#ffffff',
      t: '#ffffff',
      g: '#ffffff',
      v: '#ffffff',
      w: '#ffffff',
      s: '#ffffff',
    };
  }
  if (team === 'cyan') {
    return {
      k: '#070b14',
      d: '#192438',
      m: '#2f4566',
      l: '#6485ad',
      t: '#00a8cc',
      g: '#00f6ff',
      v: '#d4ffff',
      w: '#96b3d4',
      s: '#00e5ff',
    };
  }
  return {
    k: '#140908',
    d: '#331d1f',
    m: '#5a332f',
    l: '#946154',
    t: '#e05600',
    g: '#ff851b',
    v: '#ffeba3',
    w: '#ab8d82',
    s: '#ff9d24',
  };
}

const HEAVY_FRAMES: string[][] = [
  [
    '.....kkkkkk.....',
    '....kmmttmmk....',
    '...kmtvvvvtm....',
    '...kmdggggdmk...',
    '..kttmddddmttk..',
    '.ksskmttttmkwwk.',
    '.ksgkmddddmkwgk.',
    '.ksgkmtggtmkwgk.',
    '.ksgkmddddmkwwk.',
    '.ksskmllllmk..k.',
    '..kkkmddddmk....',
    '....kmmkkmmk....',
    '....kddkkddk....',
    '...ktttkktttk...',
    '...kkkk..kkkk...',
    '................',
  ],
  [
    '................',
    '.....kkkkkk.....',
    '....kmmttmmk....',
    '...kmtvvvvtm....',
    '...kmdggggdmk...',
    '..kttmddddmttk..',
    '.ksskmttttmkwwk.',
    '.ksgkmddddmkwgk.',
    '.ksgkmtggtmkwgk.',
    '.ksgkmddddmkwwk.',
    '.ksskmllllmk..k.',
    '..kkkmddddmk....',
    '...kddk..kddk...',
    '..ktttk..ktttk..',
    '..kkkk....kkkk..',
    '................',
  ],
];

const SNIPER_FRAMES: string[][] = [
  [
    '......kkkk......',
    '.....kttttk.....',
    '....ktddddtk....',
    '....kdgvvgdk....',
    '.....kddddk.....',
    '....kttmmttk....',
    '...ktmddddmtk...',
    '..kkwwmmmmwwgggg',
    '..kwwwttttwwvvvv',
    '...ktmddddmtkk..',
    '....kmmttmmk....',
    '....kddkkddk....',
    '....kddkkddk....',
    '...kttkk..kttk..',
    '...kkkk....kkk..',
    '................',
  ],
  [
    '................',
    '......kkkk......',
    '.....kttttk.....',
    '....ktddddtk....',
    '....kdgvvgdk....',
    '.....kddddk.....',
    '....kttmmttk....',
    '...ktmddddmtk...',
    '..kkwwmmmmwwgggg',
    '..kwwwttttwwvvvv',
    '...ktmddddmtkk..',
    '....kmmttmmk....',
    '...kddk..kddk...',
    '..ktttk..ktttk..',
    '..kkkk....kkkk..',
    '................',
  ],
];

const SCOUT_FRAMES: string[][] = [
  [
    '.....kkkkkk.....',
    '....kttttttk....',
    '...ktdggggdtk...',
    '...ktdvvvvdtk...',
    '..kgkkddddkkgk..',
    '.kggkmttttmkggk.',
    '.kvgkmddddmkgvk.',
    '..k.kmttttmkwwk.',
    '....kmdggdmkvgk.',
    '.....kmddmk.kk..',
    '....kddkkddk....',
    '...kddk..kddk...',
    '..kttk....kttk..',
    '..kkk......kkk..',
    '................',
    '................',
  ],
  [
    '................',
    '.....kkkkkk.....',
    '....kttttttk....',
    '...ktdggggdtk...',
    '...ktdvvvvdtk...',
    '..kgkkddddkkgk..',
    '.kvgkmttttmkvgk.',
    '.kggkmddddmkggk.',
    '..k.kmttttmkwwk.',
    '....kmdggdmkvgk.',
    '.....kmddmk.kk..',
    '.....kdkkdk.....',
    '....kddkkddk....',
    '....kttkkttk....',
    '....kkk..kkk....',
    '................',
  ],
];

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

// Procedural pixel portrait for Commander VEX (idle & talking mouth/comms glow)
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

export interface SpriteBank {
  units: Record<Team, Record<UnitClass, { frames: THREE.CanvasTexture[]; flash: THREE.CanvasTexture }>>;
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
  const src =
    unitClass === 'heavy' ? HEAVY_FRAMES[0] : unitClass === 'sniper' ? SNIPER_FRAMES[0] : SCOUT_FRAMES[0];
  const palette = getTeamPalette(team, false);
  const canvas = makePixelCanvas(16, 16, (ctx) => {
    drawGrid(ctx, src, palette);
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
    // Subtle dark comms backdrop with grid lines
    ctx.fillStyle = '#091524';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#0d2238';
    for (let y = 0; y < 16; y += 2) ctx.fillRect(0, y, 16, 1);
    drawGrid(ctx, grid, palette);
  });
  return canvas.toDataURL();
}

function buildUnitSet(team: Team, unitClass: UnitClass): { frames: THREE.CanvasTexture[]; flash: THREE.CanvasTexture } {
  const src =
    unitClass === 'heavy' ? HEAVY_FRAMES : unitClass === 'sniper' ? SNIPER_FRAMES : SCOUT_FRAMES;
  const palette = getTeamPalette(team, false);
  const flashPalette = getTeamPalette(team, true);

  const frames = src.map((grid) =>
    makePixelTexture(16, 16, (ctx) => {
      drawGrid(ctx, grid, palette);
    })
  );
  const flash = makePixelTexture(16, 16, (ctx) => {
    drawGrid(ctx, src[0], flashPalette);
  });

  return { frames, flash };
}

function buildFlagSet(team: Team): THREE.CanvasTexture[] {
  const palette = getTeamPalette(team, false);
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
    // Crisp beveled plate seams
    ctx.fillStyle = '#0e1420';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillStyle = '#293852';
    ctx.fillRect(1, 1, 14, 1);
    ctx.fillRect(1, 1, 1, 14);
    // Corner bolts + recessed center circuit tile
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
    // Bright tactical rim highlight
    ctx.fillStyle = '#527099';
    ctx.fillRect(1, 1, 14, 1);
    ctx.fillRect(1, 1, 1, 14);
    // Subtle corner hazard dots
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
    // Center guidance stripe
    ctx.fillStyle = '#7cf8ff';
    ctx.fillRect(0, 7, 16, 2);
    // Bright energy edge rails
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
    // Glowing vertical conduit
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
