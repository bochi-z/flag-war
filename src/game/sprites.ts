import * as THREE from 'three';
import { Team, UnitClass } from './types';

function makePixelTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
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
      k: '#090d16', // crisp dark outline
      d: '#1b2638', // dark armor
      m: '#314461', // mid armor
      l: '#5d7a9e', // light steel
      t: '#00a8c6', // team primary
      g: '#00f6ff', // neon glow
      v: '#b8ffff', // bright core/visor
      w: '#8aa4c2', // weapon steel
      s: '#00e5ff', // shield / accent
    };
  }
  return {
    k: '#120a09',
    d: '#2f1f21',
    m: '#523432',
    l: '#8a5d52',
    t: '#d95300',
    g: '#ff7b00',
    v: '#ffe08a',
    w: '#9e847b',
    s: '#ff9500',
  };
}

// 16x16 pixel art matrices (2 animation frames each)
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
    ctx.fillStyle = '#1b2434';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#232f44';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#141b28';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillStyle = '#2c3c56';
    ctx.fillRect(2, 2, 1, 1);
    ctx.fillRect(13, 2, 1, 1);
    ctx.fillRect(2, 13, 1, 1);
    ctx.fillRect(13, 13, 1, 1);
    ctx.fillStyle = '#1d2738';
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = '#28364e';
    ctx.fillRect(6, 6, 4, 4);
  });

  const deckHigh = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#27344a';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#32425e';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#1b2436';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillStyle = '#476085';
    ctx.fillRect(1, 1, 14, 1);
    ctx.fillRect(2, 2, 1, 1);
    ctx.fillRect(13, 2, 1, 1);
    ctx.fillRect(2, 13, 1, 1);
    ctx.fillRect(13, 13, 1, 1);
    ctx.fillStyle = '#28364d';
    ctx.fillRect(4, 7, 8, 2);
  });

  const bridge = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#072236';
    ctx.fillRect(0, 0, 16, 16);
    // Neon glowing slats
    for (let x = 1; x < 15; x += 3) {
      ctx.fillStyle = '#0c4e73';
      ctx.fillRect(x, 2, 2, 12);
      ctx.fillStyle = '#16a8d6';
      ctx.fillRect(x, 3, 1, 10);
    }
    // Bright energy edge rails
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(0, 14, 16, 2);
    ctx.fillStyle = '#b4ffff';
    ctx.fillRect(0, 0, 16, 1);
  });

  const ramp = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#222e42';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 2; y < 15; y += 4) {
      ctx.fillStyle = '#384c6b';
      ctx.fillRect(1, y, 14, 2);
      ctx.fillStyle = '#4fa4c7';
      ctx.fillRect(5, y, 6, 1);
    }
    ctx.fillStyle = '#121926';
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
  });

  const wall = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#1b2230';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#2b364a';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#151b26';
    ctx.fillRect(3, 2, 2, 12);
    ctx.fillRect(11, 2, 2, 12);
    ctx.fillStyle = '#496182';
    ctx.fillRect(6, 1, 4, 14);
    ctx.fillStyle = '#00d2ff';
    ctx.fillRect(7, 3, 2, 10);
  });

  const barrier = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#0b2f45';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#125c7d';
    ctx.fillRect(1, 1, 14, 14);
    // Holographic diagonal stripes
    ctx.fillStyle = '#27d9ff';
    for (let i = -16; i < 32; i += 4) {
      for (let p = 0; p < 16; p++) {
        const x = i + p;
        if (x >= 1 && x < 15 && p >= 2 && p < 12) {
          ctx.fillRect(x, p, 1, 1);
        }
      }
    }
    ctx.fillStyle = '#263245';
    ctx.fillRect(0, 12, 16, 4);
    ctx.fillStyle = '#92f8ff';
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
      ctx.fillRect(1, 1, 3, 1);
      ctx.fillRect(1, 1, 1, 3);
      ctx.fillRect(12, 1, 3, 1);
      ctx.fillRect(14, 1, 1, 3);
      ctx.fillRect(1, 14, 3, 1);
      ctx.fillRect(1, 12, 1, 3);
      ctx.fillRect(12, 14, 3, 1);
      ctx.fillRect(14, 12, 1, 3);
      ctx.fillStyle = primary;
      ctx.fillRect(6, 6, 4, 4);
      ctx.fillStyle = bright;
      ctx.fillRect(7, 7, 2, 2);
    });

  const baseCyan = makeBaseTex('#0098b8', '#78ffff', '#0a2536');
  const baseOrange = makeBaseTex('#c44d00', '#ffbe66', '#36180a');

  const chasm = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#050b16';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#091b33';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillStyle = '#0f3057';
    ctx.fillRect(7, 7, 2, 2);
  });
  chasm.wrapS = THREE.RepeatWrapping;
  chasm.wrapT = THREE.RepeatWrapping;
  chasm.repeat.set(32, 22);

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
