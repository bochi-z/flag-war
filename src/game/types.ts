export type Team = 'cyan' | 'orange';
export type UnitClass = 'heavy' | 'sniper' | 'scout';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type MapId = 'neon-bridges' | 'reactor-core' | 'canyon-deck';

export type TileKind =
  | 'void'
  | 'deck'
  | 'bridge'
  | 'ramp'
  | 'barrier'
  | 'wall'
  | 'base-cyan'
  | 'base-orange';

export interface TileCell {
  kind: TileKind;
  elevation: number; // 0 = base level, 1 = raised deck, 2 = high platform
  walkable: boolean;
  blocksLos: boolean; // tall wall blocks projectiles
  partialCover: boolean; // barrier grants cover / blocks movement
}

export interface MapDef {
  id: MapId;
  name: string;
  tagline: string;
  width: number;
  height: number;
  ambientTint: number;
  chasmColor: number;
  accentColor: number;
  cells: TileCell[][]; // [z][x]
  cyanFlagPos: { x: number; z: number };
  orangeFlagPos: { x: number; z: number };
  cyanSpawns: { x: number; z: number }[];
  orangeSpawns: { x: number; z: number }[];
}

export interface ClassSpec {
  unitClass: UnitClass;
  name: string;
  shortName: string;
  roleTag: string;
  maxHp: number;
  speed: number;
  range: number;
  damage: number;
  fireRate: number;
  projectileSpeed: number;
  abilityName: string;
  abilityDesc: string;
  abilityCooldown: number;
  radius: number;
}

export const CLASS_SPECS: Record<UnitClass, ClassSpec> = {
  heavy: {
    unitClass: 'heavy',
    name: 'Vanguard Heavy',
    shortName: 'HEAVY',
    roleTag: 'TANK',
    maxHp: 220,
    speed: 3.15,
    range: 4.8,
    damage: 16,
    fireRate: 0.42,
    projectileSpeed: 16,
    abilityName: 'AEGIS BASH',
    abilityDesc: 'Energy shield + shockwave stun around unit',
    abilityCooldown: 9.0,
    radius: 0.42,
  },
  sniper: {
    unitClass: 'sniper',
    name: 'Rail Sniper',
    shortName: 'SNIPER',
    roleTag: 'RANGE',
    maxHp: 115,
    speed: 3.6,
    range: 9.4,
    damage: 34,
    fireRate: 1.12,
    projectileSpeed: 28,
    abilityName: 'RAIL SNIPE',
    abilityDesc: 'Piercing hyper-rail beam through cover',
    abilityCooldown: 8.0,
    radius: 0.34,
  },
  scout: {
    unitClass: 'scout',
    name: 'Jet-Scout',
    shortName: 'SCOUT',
    roleTag: 'FAST',
    maxHp: 135,
    speed: 4.75,
    range: 5.5,
    damage: 12,
    fireRate: 0.28,
    projectileSpeed: 20,
    abilityName: 'JET DASH',
    abilityDesc: 'Thruster speed surge for flag raids & escapes',
    abilityCooldown: 6.5,
    radius: 0.32,
  },
};

export interface Vec2 {
  x: number;
  z: number;
}

export interface UnitOrder {
  type: 'idle' | 'move' | 'attack' | 'flag';
  targetX: number;
  targetZ: number;
  targetUnitId?: string;
}

export interface UnitState {
  id: string;
  team: Team;
  unitClass: UnitClass;
  slotIndex: number; // 0, 1, 2
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  hp: number;
  maxHp: number;
  shield: number;
  shieldTimer: number;
  alive: boolean;
  respawnTimer: number;
  invulnTimer: number;
  stunTimer: number;
  dashTimer: number;
  dashDirX: number;
  dashDirZ: number;
  fireCooldown: number;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  selected: boolean;
  carryingFlag: boolean;
  order: UnitOrder;
  path: Vec2[];
  repathTimer: number;
  animTime: number;
  hitFlash: number;
  muzzleFlash: number;
  kills: number;
  captures: number;
}

export interface FlagState {
  team: Team; // owner of the flag
  status: 'home' | 'carried' | 'dropped';
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  carrierId: string | null;
  dropTimer: number; // counts down from 12.0s when dropped
}

export interface Projectile {
  id: number;
  team: Team;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
  maxLife: number;
  color: number;
  size: number;
  piercing: boolean;
  hitIds: Set<string>;
}

export interface BeamFX {
  id: number;
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
  color: number;
  life: number;
  maxLife: number;
  width: number;
}

export interface RingFX {
  id: number;
  x: number;
  y: number;
  z: number;
  maxRadius: number;
  color: number;
  life: number;
  maxLife: number;
}

export interface ParticleFX {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: number;
  life: number;
  maxLife: number;
  size: number;
}

export interface FloatingBanner {
  text: string;
  color: string;
  timer: number;
}

export interface MatchState {
  map: MapDef;
  difficulty: Difficulty;
  phase: 'menu' | 'playing' | 'gameover';
  timeRemaining: number; // starts at 180s
  suddenDeath: boolean;
  scores: Record<Team, number>;
  winner: Team | null;
  units: UnitState[];
  flags: Record<Team, FlagState>;
  projectiles: Projectile[];
  beams: BeamFX[];
  rings: RingFX[];
  particles: ParticleFX[];
  banner: FloatingBanner | null;
  elapsed: number;
}

export const MATCH_DURATION = 180; // 3 minutes
export const FLAG_DROP_RETURN_TIME = 12; // 12 seconds auto-return
export const FLAG_CARRIER_SPEED_MULT = 0.85; // 15% slower
export const UNIT_RESPAWN_TIME = 5.0;
