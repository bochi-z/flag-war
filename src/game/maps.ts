import type { MapDef, MapId, TileCell, TileKind, Vec2 } from './types';

export const MAP_WIDTH = 26;
export const MAP_HEIGHT = 16;

function parseCell(ch: string): TileCell {
  switch (ch) {
    case ' ':
    case '.':
      return { kind: 'void', elevation: -1, walkable: false, blocksLos: false, partialCover: false };
    case '_':
      return { kind: 'deck', elevation: 0, walkable: true, blocksLos: false, partialCover: false };
    case '1':
      return { kind: 'deck', elevation: 1, walkable: true, blocksLos: false, partialCover: false };
    case '2':
      return { kind: 'deck', elevation: 2, walkable: true, blocksLos: false, partialCover: false };
    case '=':
      return { kind: 'bridge', elevation: 0, walkable: true, blocksLos: false, partialCover: false };
    case '+':
      return { kind: 'bridge', elevation: 1, walkable: true, blocksLos: false, partialCover: false };
    case '/':
      return { kind: 'ramp', elevation: 0.5, walkable: true, blocksLos: false, partialCover: false };
    case '^':
      return { kind: 'ramp', elevation: 1.5, walkable: true, blocksLos: false, partialCover: false };
    case 'b':
      return { kind: 'barrier', elevation: 0, walkable: false, blocksLos: false, partialCover: true };
    case 'B':
      return { kind: 'barrier', elevation: 1, walkable: false, blocksLos: false, partialCover: true };
    case '#':
      return { kind: 'wall', elevation: 0, walkable: false, blocksLos: true, partialCover: false };
    case 'H':
      return { kind: 'wall', elevation: 1, walkable: false, blocksLos: true, partialCover: false };
    case 'C':
      return { kind: 'base-cyan', elevation: 0, walkable: true, blocksLos: false, partialCover: false };
    case 'O':
      return { kind: 'base-orange', elevation: 0, walkable: true, blocksLos: false, partialCover: false };
    default:
      return { kind: 'deck', elevation: 0, walkable: true, blocksLos: false, partialCover: false };
  }
}

function buildSymmetricGrid(leftHalfRows: string[]): TileCell[][] {
  const cells: TileCell[][] = [];
  for (let z = 0; z < MAP_HEIGHT; z++) {
    const left = leftHalfRows[z];
    if (left.length !== MAP_WIDTH / 2) {
      throw new Error(`Map row ${z} expected length ${MAP_WIDTH / 2}, got ${left.length}`);
    }
    const right = left
      .split('')
      .reverse()
      .map((ch) => (ch === 'C' ? 'O' : ch))
      .join('');
    const fullRow = left + right;
    cells.push(fullRow.split('').map(parseCell));
  }
  return cells;
}

const NEON_BRIDGES_LEFT: string[] = [
  '.............',
  '._____=======',
  '.__b__=======',
  '._____../1111',
  '.____#_..1B11',
  '.CCC___..1111',
  '.CCC_b_..1111',
  '.CCC___/+1111',
  '.CCC___/+1111',
  '.CCC_b_..1111',
  '.CCC___..1111',
  '.____#_..1B11',
  '._____../1111',
  '.__b__=======',
  '._____=======',
  '.............',
];

const REACTOR_CORE_LEFT: string[] = [
  '.............',
  '.____________',
  '.__#____b____',
  '._______/1111',
  '.____b__/1B11',
  '.CCC____11111',
  '.CCC___/111^2',
  '.CCC_b_/11^22',
  '.CCC_b_/11^22',
  '.CCC___/111^2',
  '.CCC____11111',
  '.____b__/1B11',
  '._______/1111',
  '.__#____b____',
  '.____________',
  '.............',
];

const CANYON_DECK_LEFT: string[] = [
  '.............',
  '.111111111111',
  '.1111B1111111',
  '.__//1111//11',
  '.____b__b____',
  '.CCC___#_____',
  '.CCC________=',
  '.CCC__b____==',
  '.CCC__b____==',
  '.CCC________=',
  '.CCC___#_____',
  '.____b__b____',
  '.__//1111//11',
  '.1111B1111111',
  '.111111111111',
  '.............',
];

// Clean open tactical training arena with high-ground ramp deck & glowing central bridge
const BOOT_CAMP_LEFT: string[] = [
  '.............',
  '.............',
  '..___________',
  '..____/111111',
  '..____/11B111',
  '..CCC_/111111',
  '..CCC___b____',
  '..CCC_______=',
  '..CCC_______=',
  '..CCC___b____',
  '..CCC_/111111',
  '..____/11B111',
  '..____/111111',
  '..___________',
  '.............',
  '.............',
];

export const MAP_CATALOG: Record<MapId, MapDef> = {
  'neon-bridges': {
    id: 'neon-bridges',
    name: 'NEON BRIDGES',
    tagline: 'Twin plasma chasms with 3 elevated energy crossings',
    biomeTag: 'ORBITAL SPAN',
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    ambientTint: 0x07101f,
    chasmColor: 0x072642,
    accentColor: 0x00f0ff,
    cells: buildSymmetricGrid(NEON_BRIDGES_LEFT),
    cyanFlagPos: { x: 2.5, z: 8.0 },
    orangeFlagPos: { x: 23.5, z: 8.0 },
    cyanSpawns: [
      { x: 3.5, z: 6.2 },
      { x: 2.2, z: 8.0 },
      { x: 3.5, z: 9.8 },
    ],
    orangeSpawns: [
      { x: 22.5, z: 6.2 },
      { x: 23.8, z: 8.0 },
      { x: 22.5, z: 9.8 },
    ],
  },
  'reactor-core': {
    id: 'reactor-core',
    name: 'REACTOR CORE',
    tagline: 'Multi-tier central citadel with 4 assault ramps',
    biomeTag: 'FUSION CITADEL',
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    ambientTint: 0x0f0b1e,
    chasmColor: 0x200d38,
    accentColor: 0xb967ff,
    cells: buildSymmetricGrid(REACTOR_CORE_LEFT),
    cyanFlagPos: { x: 2.5, z: 8.0 },
    orangeFlagPos: { x: 23.5, z: 8.0 },
    cyanSpawns: [
      { x: 3.5, z: 6.2 },
      { x: 2.2, z: 8.0 },
      { x: 3.5, z: 9.8 },
    ],
    orangeSpawns: [
      { x: 22.5, z: 6.2 },
      { x: 23.8, z: 8.0 },
      { x: 22.5, z: 9.8 },
    ],
  },
  'canyon-deck': {
    id: 'canyon-deck',
    name: 'CANYON DECK',
    tagline: 'Sunken mid-trench flanked by high sniper catwalks',
    biomeTag: 'INDUSTRIAL RIFT',
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    ambientTint: 0x0e1419,
    chasmColor: 0x24160c,
    accentColor: 0xffaa00,
    cells: buildSymmetricGrid(CANYON_DECK_LEFT),
    cyanFlagPos: { x: 2.5, z: 8.0 },
    orangeFlagPos: { x: 23.5, z: 8.0 },
    cyanSpawns: [
      { x: 3.5, z: 6.2 },
      { x: 2.2, z: 8.0 },
      { x: 3.5, z: 9.8 },
    ],
    orangeSpawns: [
      { x: 22.5, z: 6.2 },
      { x: 23.8, z: 8.0 },
      { x: 22.5, z: 9.8 },
    ],
  },
  'boot-camp': {
    id: 'boot-camp',
    name: 'BOOT CAMP DECK',
    tagline: 'Interactive Commander VEX tactical simulation range',
    biomeTag: 'SIMULATION 01',
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    ambientTint: 0x08131d,
    chasmColor: 0x062938,
    accentColor: 0x00f6ff,
    cells: buildSymmetricGrid(BOOT_CAMP_LEFT),
    cyanFlagPos: { x: 3.5, z: 8.0 },
    orangeFlagPos: { x: 22.5, z: 8.0 },
    cyanSpawns: [
      { x: 4.5, z: 6.5 },
      { x: 3.5, z: 8.0 },
      { x: 4.5, z: 9.5 },
    ],
    orangeSpawns: [
      { x: 21.5, z: 6.5 },
      { x: 22.5, z: 8.0 },
      { x: 21.5, z: 9.5 },
    ],
  },
};

export const MAP_LIST: MapDef[] = [
  MAP_CATALOG['neon-bridges'],
  MAP_CATALOG['reactor-core'],
  MAP_CATALOG['canyon-deck'],
];

export function getCell(map: MapDef, gx: number, gz: number): TileCell | null {
  if (gx < 0 || gz < 0 || gx >= map.width || gz >= map.height) return null;
  return map.cells[gz][gx];
}

export function isWalkable(map: MapDef, x: number, z: number): boolean {
  const gx = Math.floor(x);
  const gz = Math.floor(z);
  const cell = getCell(map, gx, gz);
  return cell !== null && cell.walkable;
}

/**
 * Verifies that moving from (fromX, fromZ) to (toX, toZ) lands on a walkable cell
 * without stepping across an elevation cliff (> 0.65 elevation delta).
 */
export function canStepBetween(
  map: MapDef,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number
): boolean {
  const nextCell = getCell(map, Math.floor(toX), Math.floor(toZ));
  if (!nextCell || !nextCell.walkable) return false;
  const curCell = getCell(map, Math.floor(fromX), Math.floor(fromZ));
  if (!curCell || !curCell.walkable) return true;
  return Math.abs(nextCell.elevation - curCell.elevation) <= 0.65;
}

export interface RampAxisInfo {
  axis: 'x' | 'z' | 'none';
  startElev: number;
  endElev: number;
}

/**
 * Determines the primary slope axis of a ramp cell by comparing valid X vs Z
 * neighbor elevation gradients and picking the steeper axis.
 */
export function getRampAxis(map: MapDef, gx: number, gz: number): RampAxisInfo {
  const cell = getCell(map, gx, gz);
  if (!cell || cell.kind !== 'ramp') {
    return { axis: 'none', startElev: cell?.elevation ?? 0, endElev: cell?.elevation ?? 0 };
  }
  const left = getCell(map, gx - 1, gz)?.elevation ?? -1;
  const right = getCell(map, gx + 1, gz)?.elevation ?? -1;
  const up = getCell(map, gx, gz - 1)?.elevation ?? -1;
  const down = getCell(map, gx, gz + 1)?.elevation ?? -1;

  const dxValid = left >= 0 && right >= 0;
  const dzValid = up >= 0 && down >= 0;
  const dxDiff = dxValid ? Math.abs(right - left) : 0;
  const dzDiff = dzValid ? Math.abs(down - up) : 0;

  if (dxDiff > 0.4 && dxDiff >= dzDiff) {
    return { axis: 'x', startElev: left, endElev: right };
  }
  if (dzDiff > 0.4) {
    return { axis: 'z', startElev: up, endElev: down };
  }
  return { axis: 'none', startElev: cell.elevation, endElev: cell.elevation };
}

export function getSurfaceHeight(map: MapDef, x: number, z: number): number {
  const gx = Math.max(0, Math.min(map.width - 1, Math.floor(x)));
  const gz = Math.max(0, Math.min(map.height - 1, Math.floor(z)));
  const cell = map.cells[gz][gx];
  const baseScale = 0.55;
  if (cell.kind === 'void') return -0.5;
  if (cell.kind !== 'ramp') {
    return Math.max(0, cell.elevation) * baseScale;
  }
  const fx = Math.max(0, Math.min(1, x - gx));
  const fz = Math.max(0, Math.min(1, z - gz));
  const ramp = getRampAxis(map, gx, gz);

  let h = cell.elevation;
  if (ramp.axis === 'x') {
    h = ramp.startElev + (ramp.endElev - ramp.startElev) * fx;
  } else if (ramp.axis === 'z') {
    h = ramp.startElev + (ramp.endElev - ramp.startElev) * fz;
  }
  return Math.max(0, h) * baseScale;
}

export function findNearestWalkable(map: MapDef, x: number, z: number): Vec2 {
  const sx = Math.max(0, Math.min(map.width - 1, Math.floor(x)));
  const sz = Math.max(0, Math.min(map.height - 1, Math.floor(z)));
  if (map.cells[sz][sx].walkable) {
    return {
      x: Math.max(0.4, Math.min(map.width - 0.4, x)),
      z: Math.max(0.4, Math.min(map.height - 0.4, z)),
    };
  }
  for (let r = 1; r <= 12; r++) {
    let best: Vec2 | null = null;
    let bestDist = Infinity;
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = sx + dx;
        const nz = sz + dz;
        const cell = getCell(map, nx, nz);
        if (cell && cell.walkable) {
          const cx = nx + 0.5;
          const cz = nz + 0.5;
          const d = (cx - x) ** 2 + (cz - z) ** 2;
          if (d < bestDist) {
            bestDist = d;
            best = { x: cx, z: cz };
          }
        }
      }
    }
    if (best) return best;
  }
  return { x: map.cyanFlagPos.x, z: map.cyanFlagPos.z };
}

export function checkLineOfSight(
  map: MapDef,
  x1: number,
  z1: number,
  x2: number,
  z2: number
): { clear: boolean; hasCover: boolean } {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(2, Math.ceil(dist * 4));
  let hasCover = false;

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + dx * t;
    const pz = z1 + dz * t;
    const cell = getCell(map, Math.floor(px), Math.floor(pz));
    if (!cell) return { clear: false, hasCover };
    if (cell.blocksLos) return { clear: false, hasCover };
    if (cell.partialCover) hasCover = true;
  }
  return { clear: true, hasCover };
}

export function findPath(map: MapDef, startX: number, startZ: number, goalX: number, goalZ: number): Vec2[] {
  const startSafe = isWalkable(map, startX, startZ) ? { x: startX, z: startZ } : findNearestWalkable(map, startX, startZ);
  const target = findNearestWalkable(map, goalX, goalZ);
  const sx = Math.max(0, Math.min(map.width - 1, Math.floor(startSafe.x)));
  const sz = Math.max(0, Math.min(map.height - 1, Math.floor(startSafe.z)));
  const gx = Math.max(0, Math.min(map.width - 1, Math.floor(target.x)));
  const gz = Math.max(0, Math.min(map.height - 1, Math.floor(target.z)));

  if (sx === gx && sz === gz) {
    return [{ x: target.x, z: target.z }];
  }

  const W = map.width;
  const H = map.height;
  const total = W * H;
  const startIdx = sz * W + sx;
  const goalIdx = gz * W + gx;

  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const inOpen = new Uint8Array(total);

  gScore[startIdx] = 0;
  const startH = Math.hypot(gx - sx, gz - sz);
  fScore[startIdx] = startH;

  let bestFallbackIdx = startIdx;
  let bestFallbackH = startH;

  const open: number[] = [startIdx];
  inOpen[startIdx] = 1;

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  const reconstruct = (endIdx: number, snapExactTarget: boolean): Vec2[] => {
    const raw: Vec2[] = [];
    let cur = endIdx;
    while (cur !== -1 && cur !== startIdx) {
      const cx = cur % W;
      const cz = Math.floor(cur / W);
      raw.push({ x: cx + 0.5, z: cz + 0.5 });
      cur = cameFrom[cur];
    }
    raw.reverse();
    if (snapExactTarget && raw.length > 0) {
      raw[raw.length - 1] = { x: target.x, z: target.z };
    }
    return raw;
  };

  while (open.length > 0) {
    let bestPos = 0;
    let current = open[0];
    let bestF = fScore[current];
    for (let i = 1; i < open.length; i++) {
      const idx = open[i];
      if (fScore[idx] < bestF) {
        bestF = fScore[idx];
        current = idx;
        bestPos = i;
      }
    }

    if (current === goalIdx) {
      return reconstruct(goalIdx, true);
    }

    open[bestPos] = open[open.length - 1];
    open.pop();
    inOpen[current] = 0;
    closed[current] = 1;

    const cx = current % W;
    const cz = Math.floor(current / W);
    const curH = Math.hypot(gx - cx, gz - cz);
    if (curH < bestFallbackH) {
      bestFallbackH = curH;
      bestFallbackIdx = current;
    }
    const curCell = map.cells[cz][cx];

    for (const [dx, dz, cost] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const nIdx = nz * W + nx;
      if (closed[nIdx]) continue;

      const nextCell = map.cells[nz][nx];
      if (!nextCell.walkable) continue;
      if (Math.abs(nextCell.elevation - curCell.elevation) > 0.65) continue;

      if (dx !== 0 && dz !== 0) {
        const adj1 = map.cells[cz][nx];
        const adj2 = map.cells[nz][cx];
        if (!adj1.walkable || !adj2.walkable) continue;
        if (
          Math.abs(adj1.elevation - curCell.elevation) > 0.65 ||
          Math.abs(adj2.elevation - curCell.elevation) > 0.65
        ) {
          continue;
        }
      }

      const tentativeG = gScore[current] + cost;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(gx - nx, gz - nz);
        if (!inOpen[nIdx]) {
          open.push(nIdx);
          inOpen[nIdx] = 1;
        }
      }
    }
  }

  return bestFallbackIdx === startIdx ? [] : reconstruct(bestFallbackIdx, false);
}

export function getTileColorHex(kind: TileKind): number {
  switch (kind) {
    case 'bridge':
      return 0x164463;
    case 'ramp':
      return 0x2f3b52;
    case 'barrier':
      return 0x1f5f7a;
    case 'wall':
      return 0x262e3d;
    case 'base-cyan':
      return 0x0e4459;
    case 'base-orange':
      return 0x59290e;
    default:
      return 0x1f2736;
  }
}
