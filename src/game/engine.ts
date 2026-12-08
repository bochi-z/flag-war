import {
  CLASS_SPECS,
  type Difficulty,
  FLAG_CARRIER_SPEED_MULT,
  FLAG_DROP_RETURN_TIME,
  HEAVY_SHIELD_MAX,
  MATCH_DURATION,
  MAX_PARTICLES,
  type MapId,
  type MatchState,
  type Team,
  UNIT_RESPAWN_TIME,
  type UnitClass,
  type UnitState,
} from './types';
import {
  MAP_CATALOG,
  canStepBetween,
  checkLineOfSight,
  findNearestWalkable,
  findPath,
  getSurfaceHeight,
} from './maps';
import { EnemyCommanderAI } from './ai';
import { SoundEngine } from './audio';
import { TutorialDirector } from './tutorial';
import { i18n } from './i18n';

const SQUAD_ORDER: UnitClass[] = ['heavy', 'sniper', 'scout'];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function distPointToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-8) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

export class GameEngine {
  public state: MatchState;
  private ai = new EnemyCommanderAI();
  private tutorialDirector: TutorialDirector;
  private nextId = 1;
  private sound: SoundEngine;
  private dashAfterimageAccum = new Map<string, number>();

  constructor(sound: SoundEngine) {
    this.sound = sound;
    this.tutorialDirector = new TutorialDirector(sound);
    this.state = this.createFreshState('neon-bridges', 'normal', 'menu');
  }

  public refreshTutorialLanguage(): void {
    this.tutorialDirector.refreshLanguage(this.state);
  }

  public createFreshState(
    mapId: MapId,
    difficulty: Difficulty,
    phase: 'menu' | 'playing' | 'tutorial'
  ): MatchState {
    const map = MAP_CATALOG[mapId];
    const units: UnitState[] = [];
    const t = i18n.t();

    const spawnTeam = (team: Team) => {
      const spawns = team === 'cyan' ? map.cyanSpawns : map.orangeSpawns;
      SQUAD_ORDER.forEach((unitClass, idx) => {
        const spec = CLASS_SPECS[unitClass];
        const sp = spawns[idx];
        units.push({
          id: `${team}-${unitClass}`,
          team,
          unitClass,
          slotIndex: idx,
          x: sp.x,
          y: getSurfaceHeight(map, sp.x, sp.z),
          z: sp.z,
          vx: 0,
          vz: 0,
          facing: team === 'cyan' ? 0 : Math.PI,
          hp: spec.maxHp,
          maxHp: spec.maxHp,
          shield: 0,
          shieldTimer: 0,
          alive: true,
          respawnTimer: 0,
          invulnTimer: 1.0,
          stunTimer: 0,
          dashTimer: 0,
          dashDirX: 0,
          dashDirZ: 0,
          fireCooldown: 0.2,
          abilityCooldown: 0,
          abilityMaxCooldown: spec.abilityCooldown,
          selected: team === 'cyan',
          carryingFlag: false,
          order: { type: 'idle', targetX: sp.x, targetZ: sp.z },
          path: [],
          repathTimer: 0,
          animTime: idx * 0.7,
          hitFlash: 0,
          muzzleFlash: 0,
          attackAnimTimer: 0,
          skillAnimTimer: 0,
          stats: {
            kills: 0,
            deaths: 0,
            captures: 0,
            flagReturns: 0,
            damageDealt: 0,
            damageBlocked: 0,
            abilitiesUsed: 0,
          },
        });
      });
    };

    spawnTeam('cyan');
    spawnTeam('orange');

    return {
      map,
      difficulty,
      phase,
      timeRemaining: MATCH_DURATION,
      suddenDeath: false,
      scores: { cyan: 0, orange: 0 },
      winner: null,
      units,
      flags: {
        cyan: {
          team: 'cyan',
          status: 'home',
          x: map.cyanFlagPos.x,
          y: getSurfaceHeight(map, map.cyanFlagPos.x, map.cyanFlagPos.z),
          z: map.cyanFlagPos.z,
          homeX: map.cyanFlagPos.x,
          homeZ: map.cyanFlagPos.z,
          carrierId: null,
          dropTimer: 0,
        },
        orange: {
          team: 'orange',
          status: 'home',
          x: map.orangeFlagPos.x,
          y: getSurfaceHeight(map, map.orangeFlagPos.x, map.orangeFlagPos.z),
          z: map.orangeFlagPos.z,
          homeX: map.orangeFlagPos.x,
          homeZ: map.orangeFlagPos.z,
          carrierId: null,
          dropTimer: 0,
        },
      },
      projectiles: [],
      beams: [],
      rings: [],
      orderMarkers: [],
      afterimages: [],
      particles: [],
      popups: [],
      timeline: [],
      banner:
        phase === 'playing'
          ? { text: t.banners.startTitle, subtext: t.banners.startSub, color: '#00f6ff', timer: 3.0 }
          : null,
      tutorial: null,
      elapsed: 0,
    };
  }

  public startMatch(mapId: MapId, difficulty: Difficulty): void {
    this.ai.reset();
    this.dashAfterimageAccum.clear();
    this.state = this.createFreshState(mapId, difficulty, 'playing');
    this.sound.unlock();
    this.sound.setIntensity(false);
    this.sound.startMusic();
  }

  public startTutorial(): void {
    this.ai.reset();
    this.dashAfterimageAccum.clear();
    this.state = this.createFreshState('boot-camp', 'easy', 'tutorial');
    this.state.tutorial = this.tutorialDirector.initState(this.state);
    this.sound.unlock();
    this.sound.setIntensity(false);
    this.sound.startMusic();
  }

  public setPreviewMap(mapId: MapId): void {
    if (this.state.phase !== 'menu') return;
    this.state = this.createFreshState(mapId, this.state.difficulty, 'menu');
  }

  public getPlayerUnits(): UnitState[] {
    return this.state.units.filter((u) => u.team === 'cyan');
  }

  public selectUnitBySlot(slotIndex: number, additive = false): void {
    const cyan = this.getPlayerUnits();
    cyan.forEach((u) => {
      if (u.slotIndex === slotIndex) {
        u.selected = true;
      } else if (!additive) {
        u.selected = false;
      }
    });
    this.sound.playSelect();
  }

  public selectUnitById(id: string, additive = false): void {
    const cyan = this.getPlayerUnits();
    let found = false;
    cyan.forEach((u) => {
      if (u.id === id) {
        u.selected = true;
        found = true;
      } else if (!additive) {
        u.selected = false;
      }
    });
    if (found) this.sound.playSelect();
  }

  public selectAllPlayerUnits(): void {
    this.getPlayerUnits().forEach((u) => {
      u.selected = true;
    });
    this.sound.playSelect();
  }

  public selectUnitsByIds(ids: Set<string>, additive = false): void {
    if (ids.size === 0) return;
    this.getPlayerUnits().forEach((u) => {
      if (ids.has(u.id)) {
        u.selected = true;
      } else if (!additive) {
        u.selected = false;
      }
    });
    this.sound.playSelect();
  }

  public commandSelectedMove(worldX: number, worldZ: number): void {
    const selected = this.getPlayerUnits().filter((u) => u.selected && u.alive);
    if (selected.length === 0) return;

    const anchor = findNearestWalkable(this.state.map, worldX, worldZ);

    const offsets =
      selected.length === 1
        ? [{ dx: 0, dz: 0 }]
        : selected.length === 2
          ? [
              { dx: 0, dz: -0.55 },
              { dx: 0, dz: 0.55 },
            ]
          : [
              { dx: 0.5, dz: 0 },
              { dx: -0.45, dz: -0.6 },
              { dx: -0.45, dz: 0.6 },
            ];

    selected.forEach((unit, i) => {
      const off = offsets[i] ?? { dx: 0, dz: 0 };
      this.commandUnitMove(unit, anchor.x + off.dx, anchor.z + off.dz);
    });

    const h = getSurfaceHeight(this.state.map, anchor.x, anchor.z);
    this.spawnRing(anchor.x, h + 0.06, anchor.z, 0.9, 0x00f6ff, 0.36);
    this.state.orderMarkers.push({
      id: this.nextId++,
      kind: 'move',
      x: anchor.x,
      y: h + 0.14,
      z: anchor.z,
      color: 0x00f6ff,
      life: 0.55,
      maxLife: 0.55,
    });
    this.sound.playOrder(false);
  }

  public commandSelectedAttack(targetUnit: UnitState): void {
    const selected = this.getPlayerUnits().filter((u) => u.selected && u.alive);
    if (selected.length === 0) return;
    selected.forEach((u) => this.commandUnitAttack(u, targetUnit));
    this.spawnRing(targetUnit.x, targetUnit.y + 0.08, targetUnit.z, 1.15, 0xff4433, 0.42);
    this.state.orderMarkers.push({
      id: this.nextId++,
      kind: 'attack',
      x: targetUnit.x,
      y: targetUnit.y + 0.12,
      z: targetUnit.z,
      color: 0xff4433,
      life: 0.65,
      maxLife: 0.65,
    });
    this.sound.playOrder(true);
  }

  /** Quick Command: send selected units to steal enemy flag (or bring it home if carrying) */
  public commandSelectedRaidFlag(): void {
    const selected = this.getPlayerUnits().filter((u) => u.selected && u.alive);
    if (selected.length === 0) return;
    const orangeFlag = this.state.flags.orange;
    const anyCarrying = selected.some((u) => u.carryingFlag);
    if (anyCarrying) {
      this.commandSelectedMove(this.state.map.cyanFlagPos.x, this.state.map.cyanFlagPos.z);
    } else {
      this.commandSelectedMove(orangeFlag.x, orangeFlag.z);
    }
  }

  /** Quick Command: rally selected units to defend Cyan base / intercept enemy carrier / recover dropped Cyan flag */
  public commandSelectedDefendBase(): void {
    const selected = this.getPlayerUnits().filter((u) => u.selected && u.alive);
    if (selected.length === 0) return;
    const cyanFlag = this.state.flags.cyan;
    if (cyanFlag.status === 'carried' && cyanFlag.carrierId) {
      const carrier = this.state.units.find((u) => u.id === cyanFlag.carrierId && u.alive);
      if (carrier) {
        this.commandSelectedAttack(carrier);
        return;
      }
    }
    this.commandSelectedMove(cyanFlag.x, cyanFlag.z);
  }

  /** Quick Command [H]: halt movement and hold ground immediately */
  public commandSelectedHold(): void {
    const selected = this.getPlayerUnits().filter((u) => u.selected && u.alive);
    if (selected.length === 0) return;
    selected.forEach((u) => {
      u.path = [];
      u.order = { type: 'hold', targetX: u.x, targetZ: u.z };
      this.spawnRing(u.x, u.y + 0.08, u.z, 0.72, 0x7cf8ff, 0.3);
    });
    this.sound.playSelect();
  }

  public commandUnitMove(unit: UnitState, x: number, z: number): void {
    const path = findPath(this.state.map, unit.x, unit.z, x, z);
    const finalPt = path[path.length - 1] ?? { x, z };
    unit.order = { type: 'move', targetX: finalPt.x, targetZ: finalPt.z };
    unit.path = path;
    unit.repathTimer = 0.5;
  }

  public commandUnitAttack(unit: UnitState, target: UnitState): void {
    unit.order = {
      type: 'attack',
      targetX: target.x,
      targetZ: target.z,
      targetUnitId: target.id,
    };
    unit.path = findPath(this.state.map, unit.x, unit.z, target.x, target.z);
    unit.repathTimer = 0.35;
  }

  public triggerSelectedAbilities(): void {
    const selected = this.getPlayerUnits().filter((u) => u.selected && u.alive);
    for (const unit of selected) {
      this.triggerUnitAbility(unit);
    }
  }

  public triggerSlotAbility(slotIndex: number): void {
    const unit = this.getPlayerUnits().find((u) => u.slotIndex === slotIndex && u.alive);
    if (unit) this.triggerUnitAbility(unit);
  }

  public triggerUnitAbility(unit: UnitState): boolean {
    if (!unit.alive || unit.abilityCooldown > 0 || unit.stunTimer > 0) return false;
    const spec = CLASS_SPECS[unit.unitClass];
    const t = i18n.t();
    unit.abilityCooldown = spec.abilityCooldown;
    unit.stats.abilitiesUsed += 1;
    const teamColor = unit.team === 'cyan' ? 0x00f6ff : 0xff7b00;

    if (unit.unitClass === 'heavy') {
      unit.shield = HEAVY_SHIELD_MAX;
      unit.shieldTimer = 3.5;
      unit.skillAnimTimer = 0.55;
      // Double shockwave rings + heavy spark debris
      this.spawnRing(unit.x, unit.y + 0.22, unit.z, 3.05, teamColor, 0.48);
      this.spawnRing(unit.x, unit.y + 0.34, unit.z, 2.0, 0xffffff, 0.3);
      this.spawnBurst(unit.x, unit.y + 0.45, unit.z, teamColor, 22, 5.8);
      this.spawnPopup(unit.x, unit.y + 1.4, unit.z, t.popups.aegis, '#8cffff', 1.05);

      for (const enemy of this.state.units) {
        if (!enemy.alive || enemy.team === unit.team) continue;
        const dx = enemy.x - unit.x;
        const dz = enemy.z - unit.z;
        const d = Math.hypot(dx, dz);
        if (d <= 2.95) {
          const hit = this.applyDamage(enemy, 30, unit);
          if (!hit || !enemy.alive) continue;
          enemy.stunTimer = Math.max(enemy.stunTimer, 1.3);
          this.spawnPopup(enemy.x, enemy.y + 1.6, enemy.z, t.popups.stunned, '#ffdd44', 1.08);
          if (d > 0.05) {
            const kbSteps = 4;
            const stepLen = 0.95 / kbSteps;
            const dirX = dx / d;
            const dirZ = dz / d;
            let moved = false;
            for (let s = 0; s < kbSteps; s++) {
              const nx = enemy.x + dirX * stepLen;
              const nz = enemy.z + dirZ * stepLen;
              if (canStepBetween(this.state.map, enemy.x, enemy.z, nx, nz)) {
                enemy.x = nx;
                enemy.z = nz;
                moved = true;
              } else {
                break;
              }
            }
            if (moved) {
              enemy.y = getSurfaceHeight(this.state.map, enemy.x, enemy.z);
              enemy.path = [];
              enemy.repathTimer = 0;
            }
          }
        }
      }
      this.sound.playAbility('heavy');
      return true;
    }

    if (unit.unitClass === 'sniper') {
      unit.skillAnimTimer = 0.48;
      // checkLineOfSight already allows firing through low cover barriers while rejecting solid walls
      const target = this.pickBestCombatTarget(unit, 13.0);
      let dirX = Math.cos(unit.facing);
      let dirZ = Math.sin(unit.facing);
      if (target) {
        const dx = target.x - unit.x;
        const dz = target.z - unit.z;
        const len = Math.hypot(dx, dz) || 1;
        dirX = dx / len;
        dirZ = dz / len;
        unit.facing = Math.atan2(dirZ, dirX);
      }

      const maxLen = 12.5;
      let endX = unit.x + dirX * maxLen;
      let endZ = unit.z + dirZ * maxLen;

      const steps = 64;
      for (let i = 1; i <= steps; i++) {
        const distStep = (i / steps) * maxLen;
        const px = unit.x + dirX * distStep;
        const pz = unit.z + dirZ * distStep;
        const gx = Math.floor(px);
        const gz = Math.floor(pz);
        if (gx < 0 || gz < 0 || gx >= this.state.map.width || gz >= this.state.map.height) {
          endX = px;
          endZ = pz;
          break;
        }
        if (this.state.map.cells[gz][gx].blocksLos) {
          endX = px;
          endZ = pz;
          break;
        }
      }

      const actualLen = Math.hypot(endX - unit.x, endZ - unit.z);
      const beamY = unit.y + 0.56;
      const endY = getSurfaceHeight(this.state.map, endX, endZ) + 0.56;

      // Twin-layer piercing hyper-rail beam (glowing plasma sheath + white inner core)
      this.state.beams.push({
        id: this.nextId++,
        x1: unit.x,
        y1: beamY,
        z1: unit.z,
        x2: endX,
        y2: endY,
        z2: endZ,
        color: unit.team === 'cyan' ? 0x00f6ff : 0xff8800,
        life: 0.42,
        maxLife: 0.42,
        width: 0.2,
      });
      this.state.beams.push({
        id: this.nextId++,
        x1: unit.x,
        y1: beamY,
        z1: unit.z,
        x2: endX,
        y2: endY,
        z2: endZ,
        color: 0xffffff,
        life: 0.26,
        maxLife: 0.26,
        width: 0.075,
      });
      this.spawnRing(unit.x + dirX * 0.45, unit.y + 0.2, unit.z + dirZ * 0.45, 1.25, teamColor, 0.28);

      for (const enemy of this.state.units) {
        if (!enemy.alive || enemy.team === unit.team) continue;
        const ex = enemy.x - unit.x;
        const ez = enemy.z - unit.z;
        const proj = ex * dirX + ez * dirZ;
        if (proj < 0 || proj > actualLen) continue;
        const perp = Math.abs(ex * -dirZ + ez * dirX);
        if (perp <= 0.75) {
          if (this.applyDamage(enemy, 70, unit, t.popups.rail)) {
            this.spawnBurst(enemy.x, enemy.y + 0.55, enemy.z, 0xffffff, 16, 6.0);
            this.spawnRing(enemy.x, enemy.y + 0.2, enemy.z, 1.35, 0xffdd44, 0.34);
          }
        }
      }
      unit.muzzleFlash = 0.26;
      this.sound.playAbility('sniper');
      return true;
    }

    // Jet-Scout: Jet Dash with holographic pixel afterimages
    let dx = Math.cos(unit.facing);
    let dz = Math.sin(unit.facing);
    if (unit.path.length > 0) {
      const next = unit.path[0];
      const pdx = next.x - unit.x;
      const pdz = next.z - unit.z;
      const len = Math.hypot(pdx, pdz);
      if (len > 0.1) {
        dx = pdx / len;
        dz = pdz / len;
      }
    }
    unit.dashTimer = 0.68;
    unit.skillAnimTimer = 0.72;
    unit.dashDirX = dx;
    unit.dashDirZ = dz;
    unit.facing = Math.atan2(dz, dx);
    this.dashAfterimageAccum.set(unit.id, 0);
    this.spawnAfterimage(unit);
    this.spawnRing(unit.x, unit.y + 0.2, unit.z, 1.55, teamColor, 0.32);
    this.spawnBurst(unit.x, unit.y + 0.35, unit.z, teamColor, 16, 4.6);
    this.spawnPopup(unit.x, unit.y + 1.3, unit.z, t.popups.jetDash, '#78ffff', 0.95);
    this.sound.playAbility('scout');
    return true;
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.state.elapsed += clampedDt;

    if (this.state.banner) {
      this.state.banner.timer -= clampedDt;
      if (this.state.banner.timer <= 0) this.state.banner = null;
    }

    if (this.state.phase === 'menu' || this.state.phase === 'gameover') {
      for (const u of this.state.units) {
        u.animTime += clampedDt;
      }
      this.updateTransientFx(clampedDt);
      return;
    }

    const isTutorial = this.state.phase === 'tutorial';
    const urgent =
      this.state.suddenDeath ||
      this.state.flags.cyan.status !== 'home' ||
      this.state.flags.orange.status !== 'home';
    this.sound.setIntensity(urgent);

    if (!isTutorial) {
      if (!this.state.suddenDeath) {
        this.state.timeRemaining -= clampedDt;
        if (this.state.timeRemaining <= 0) {
          this.state.timeRemaining = 0;
          if (this.state.scores.cyan !== this.state.scores.orange) {
            this.finishMatch(this.state.scores.cyan > this.state.scores.orange ? 'cyan' : 'orange');
            return;
          } else {
            const t = i18n.t();
            this.state.suddenDeath = true;
            this.showBanner(t.banners.suddenTitle, t.banners.suddenSub, '#ffdd33', 3.6);
            this.sound.playFlagPickup();
          }
        }
      }

      this.ai.update(this.state, clampedDt, {
        commandMove: (u, x, z) => this.commandUnitMove(u, x, z),
        commandAttack: (u, tgt) => this.commandUnitAttack(u, tgt),
        triggerAbility: (u) => this.triggerUnitAbility(u),
      });
    } else {
      this.tutorialDirector.update(this.state, clampedDt);
    }

    for (const unit of this.state.units) {
      this.updateUnit(unit, clampedDt);
    }

    this.resolveUnitSeparation(clampedDt);
    this.updateFlags(clampedDt);
    this.updateProjectiles(clampedDt);
    this.updateTransientFx(clampedDt);
  }

  private updateUnit(unit: UnitState, dt: number): void {
    if (!unit.alive) {
      if (this.state.phase === 'tutorial' && unit.team === 'orange') return;
      unit.respawnTimer -= dt;
      if (unit.respawnTimer <= 0) {
        const spawns = unit.team === 'cyan' ? this.state.map.cyanSpawns : this.state.map.orangeSpawns;
        const sp = spawns[unit.slotIndex];
        unit.alive = true;
        unit.hp = unit.maxHp;
        unit.shield = 0;
        unit.shieldTimer = 0;
        unit.stunTimer = 0;
        unit.dashTimer = 0;
        unit.attackAnimTimer = 0;
        unit.skillAnimTimer = 0;
        unit.invulnTimer = 1.4;
        unit.x = sp.x;
        unit.z = sp.z;
        unit.y = getSurfaceHeight(this.state.map, sp.x, sp.z);
        unit.order = { type: 'idle', targetX: sp.x, targetZ: sp.z };
        unit.path = [];
        const col = unit.team === 'cyan' ? 0x00f6ff : 0xff7b00;
        this.spawnRing(unit.x, unit.y + 0.1, unit.z, 1.3, col, 0.45);
      }
      return;
    }

    unit.animTime += dt;
    if (unit.hitFlash > 0) unit.hitFlash = Math.max(0, unit.hitFlash - dt);
    if (unit.muzzleFlash > 0) unit.muzzleFlash = Math.max(0, unit.muzzleFlash - dt);
    if (unit.attackAnimTimer > 0) unit.attackAnimTimer = Math.max(0, unit.attackAnimTimer - dt);
    if (unit.skillAnimTimer > 0) unit.skillAnimTimer = Math.max(0, unit.skillAnimTimer - dt);
    if (unit.invulnTimer > 0) unit.invulnTimer = Math.max(0, unit.invulnTimer - dt);
    if (unit.fireCooldown > 0) unit.fireCooldown = Math.max(0, unit.fireCooldown - dt);
    if (unit.abilityCooldown > 0) unit.abilityCooldown = Math.max(0, unit.abilityCooldown - dt);
    if (unit.shieldTimer > 0) {
      unit.shieldTimer -= dt;
      if (unit.shieldTimer <= 0) unit.shield = 0;
    }

    if (unit.stunTimer > 0) {
      unit.stunTimer = Math.max(0, unit.stunTimer - dt);
      unit.vx = 0;
      unit.vz = 0;
      return;
    }

    const spec = CLASS_SPECS[unit.unitClass];

    if (unit.order.type === 'attack' && unit.order.targetUnitId) {
      const target = this.state.units.find((u) => u.id === unit.order.targetUnitId);
      if (!target || !target.alive) {
        unit.order = { type: 'idle', targetX: unit.x, targetZ: unit.z };
        unit.path = [];
      } else {
        const dist = Math.hypot(target.x - unit.x, target.z - unit.z);
        const los = checkLineOfSight(this.state.map, unit.x, unit.z, target.x, target.z);
        if (dist <= spec.range * 0.92 && los.clear) {
          unit.path = [];
        } else {
          unit.repathTimer -= dt;
          if (unit.repathTimer <= 0) {
            unit.path = findPath(this.state.map, unit.x, unit.z, target.x, target.z);
            unit.repathTimer = 0.35;
          }
        }
      }
    }

    let speed = spec.speed;
    if (unit.carryingFlag) speed *= FLAG_CARRIER_SPEED_MULT;

    let moveX = 0;
    let moveZ = 0;

    if (unit.dashTimer > 0) {
      unit.dashTimer -= dt;
      speed *= 2.3;
      if (unit.path.length > 0) {
        const wp = unit.path[0];
        const dx = wp.x - unit.x;
        const dz = wp.z - unit.z;
        const len = Math.hypot(dx, dz);
        if (len > 0.15) {
          unit.dashDirX = dx / len;
          unit.dashDirZ = dz / len;
        } else {
          unit.path.shift();
          if (unit.path.length === 0 && unit.order.type === 'move') {
            unit.order.type = 'idle';
          }
        }
      }
      moveX = unit.dashDirX;
      moveZ = unit.dashDirZ;

      // Spawn fading holographic afterimages along Scout dash
      const acc = (this.dashAfterimageAccum.get(unit.id) ?? 0) + dt;
      if (acc >= 0.11) {
        this.dashAfterimageAccum.set(unit.id, 0);
        this.spawnAfterimage(unit);
      } else {
        this.dashAfterimageAccum.set(unit.id, acc);
      }

      if (Math.random() < 0.9 && this.state.particles.length < MAX_PARTICLES) {
        this.state.particles.push({
          x: unit.x,
          y: unit.y + 0.38,
          z: unit.z,
          vx: -moveX * 2.0 + (Math.random() - 0.5),
          vy: 0.7 + Math.random() * 0.5,
          vz: -moveZ * 2.0 + (Math.random() - 0.5),
          color: unit.team === 'cyan' ? 0x00f6ff : 0xff8800,
          life: 0.3,
          maxLife: 0.3,
          size: 0.15,
        });
      }
    } else if (unit.path.length > 0) {
      const wp = unit.path[0];
      const dx = wp.x - unit.x;
      const dz = wp.z - unit.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.18) {
        unit.path.shift();
        if (unit.path.length === 0 && unit.order.type === 'move') {
          unit.order.type = 'idle';
        }
      } else {
        moveX = dx / dist;
        moveZ = dz / dist;
      }
    }

    if (moveX !== 0 || moveZ !== 0) {
      const nextX = unit.x + moveX * speed * dt;
      const nextZ = unit.z + moveZ * speed * dt;
      if (canStepBetween(this.state.map, unit.x, unit.z, nextX, nextZ)) {
        unit.x = nextX;
        unit.z = nextZ;
      } else if (canStepBetween(this.state.map, unit.x, unit.z, nextX, unit.z)) {
        unit.x = nextX;
      } else if (canStepBetween(this.state.map, unit.x, unit.z, unit.x, nextZ)) {
        unit.z = nextZ;
      } else {
        unit.dashTimer = 0;
      }
      unit.vx = moveX * speed;
      unit.vz = moveZ * speed;
      unit.facing = Math.atan2(moveZ, moveX);
    } else {
      unit.vx = 0;
      unit.vz = 0;
    }

    unit.y = getSurfaceHeight(this.state.map, unit.x, unit.z);

    if (unit.fireCooldown <= 0) {
      const target = this.pickBestCombatTarget(unit, spec.range);
      if (target) {
        this.firePrimaryWeapon(unit, target);
      }
    }
  }

  private pickBestCombatTarget(unit: UnitState, range: number): UnitState | null {
    if (unit.order.type === 'attack' && unit.order.targetUnitId) {
      const forced = this.state.units.find((u) => u.id === unit.order.targetUnitId && u.alive);
      if (forced) {
        const d = Math.hypot(forced.x - unit.x, forced.z - unit.z);
        if (d <= range) {
          const los = checkLineOfSight(this.state.map, unit.x, unit.z, forced.x, forced.z);
          if (los.clear) return forced;
        }
      }
    }

    let best: UnitState | null = null;
    let bestScore = Infinity;
    for (const enemy of this.state.units) {
      if (!enemy.alive || enemy.team === unit.team) continue;
      const d = Math.hypot(enemy.x - unit.x, enemy.z - unit.z);
      if (d > range) continue;
      const los = checkLineOfSight(this.state.map, unit.x, unit.z, enemy.x, enemy.z);
      if (!los.clear) continue;
      const priorityScore = d - (enemy.carryingFlag ? 4.0 : 0);
      if (priorityScore < bestScore) {
        bestScore = priorityScore;
        best = enemy;
      }
    }
    return best;
  }

  private firePrimaryWeapon(unit: UnitState, target: UnitState): void {
    const spec = CLASS_SPECS[unit.unitClass];
    const isTrainingDrone = this.state.phase === 'tutorial' && unit.team === 'orange';
    unit.fireCooldown = isTrainingDrone ? 1.4 : spec.fireRate;
    unit.muzzleFlash = 0.12;
    unit.attackAnimTimer = 0.18;

    const dx = target.x - unit.x;
    const dz = target.z - unit.z;
    const dist = Math.hypot(dx, dz) || 1;
    unit.facing = Math.atan2(dz, dx);

    const los = checkLineOfSight(this.state.map, unit.x, unit.z, target.x, target.z);
    const hasHighGround = unit.y > target.y + 0.18;
    let dmg = isTrainingDrone ? 3 : spec.damage;
    let tag: string | undefined;
    if (los.hasCover && !hasHighGround) {
      dmg = Math.round(dmg * 0.7);
    } else if (hasHighGround && !isTrainingDrone) {
      dmg = Math.round(dmg * 1.12);
      if (unit.unitClass === 'sniper') tag = i18n.t().popups.hiGnd;
    }

    const startY = unit.y + 0.56;
    const endY = target.y + 0.52;
    const color = unit.team === 'cyan' ? 0x00f6ff : 0xff7b00;

    if (unit.unitClass === 'sniper') {
      this.state.beams.push({
        id: this.nextId++,
        x1: unit.x,
        y1: startY,
        z1: unit.z,
        x2: target.x,
        y2: endY,
        z2: target.z,
        color,
        life: 0.16,
        maxLife: 0.16,
        width: 0.06,
      });
      this.applyDamage(target, dmg, unit, tag);
      this.spawnBurst(target.x, endY, target.z, color, 6, 3.4);
    } else {
      const timeToHit = dist / spec.projectileSpeed;
      const sx = unit.x + (dx / dist) * 0.35;
      const sz = unit.z + (dz / dist) * 0.35;
      this.state.projectiles.push({
        id: this.nextId++,
        team: unit.team,
        ownerId: unit.id,
        x: sx,
        y: startY,
        z: sz,
        prevX: sx,
        prevY: startY,
        prevZ: sz,
        vx: (dx / dist) * spec.projectileSpeed,
        vy: (endY - startY) / Math.max(0.05, timeToHit),
        vz: (dz / dist) * spec.projectileSpeed,
        damage: dmg,
        life: Math.min(0.85, timeToHit + 0.15),
        maxLife: Math.min(0.85, timeToHit + 0.15),
        color,
        size: unit.unitClass === 'heavy' ? 0.16 : 0.11,
        piercing: false,
        hitIds: new Set(),
      });
    }

    this.sound.playShoot(unit.unitClass);
  }

  private applyDamage(
    target: UnitState,
    rawDamage: number,
    attacker: UnitState | null,
    tag?: string
  ): boolean {
    if (!target.alive || target.invulnTimer > 0) return false;
    const t = i18n.t();

    let dmg = rawDamage;
    let absorbed = 0;
    if (target.shield > 0) {
      absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      target.stats.damageBlocked += Math.round(absorbed);
      dmg -= absorbed;
    }

    if (dmg > 0) {
      target.hp -= dmg;
      if (attacker) {
        attacker.stats.damageDealt += Math.round(dmg);
      }
    }

    target.hitFlash = 0.12;
    this.sound.playHit(absorbed > 0 && dmg === 0);

    if (absorbed > 0 && dmg === 0) {
      this.spawnPopup(target.x, target.y + 1.25, target.z, `${t.popups.shield} -${Math.round(absorbed)}`, '#8cffff', 0.88);
    } else if (dmg > 0) {
      const label = tag ? `-${Math.round(dmg)} ${tag}` : `-${Math.round(dmg)}`;
      const popColor =
        tag === t.popups.rail
          ? '#ffdd44'
          : attacker?.team === 'cyan'
            ? '#8cffff'
            : '#ff9955';
      this.spawnPopup(target.x, target.y + 1.25, target.z, label, popColor, tag ? 1.1 : 0.92);
    }

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.respawnTimer = this.state.phase === 'tutorial' && target.team === 'orange' ? 9999 : UNIT_RESPAWN_TIME;
      target.path = [];
      target.stats.deaths += 1;
      if (attacker) {
        attacker.stats.kills += 1;
      }

      const burstColor = target.team === 'cyan' ? 0x00f6ff : 0xff7b00;
      this.spawnBurst(target.x, target.y + 0.5, target.z, burstColor, 22, 6.0);
      this.spawnRing(target.x, target.y + 0.15, target.z, 1.7, burstColor, 0.48);
      this.spawnPopup(target.x, target.y + 1.5, target.z, t.popups.ko, '#ffffff', 1.25);
      this.sound.playKO();

      if (target.carryingFlag) {
        target.carryingFlag = false;
        const enemyTeam: Team = target.team === 'cyan' ? 'orange' : 'cyan';
        const flag = this.state.flags[enemyTeam];
        if (flag.carrierId === target.id) {
          const safeDrop = findNearestWalkable(this.state.map, target.x, target.z);
          flag.status = 'dropped';
          flag.carrierId = null;
          flag.x = safeDrop.x;
          flag.z = safeDrop.z;
          flag.y = getSurfaceHeight(this.state.map, flag.x, flag.z);
          flag.dropTimer = FLAG_DROP_RETURN_TIME;
          if (attacker) {
            this.logTimeline(
              attacker.team,
              t.timeline.dropped(attacker.team, t.classes[attacker.unitClass].short, enemyTeam)
            );
          }
          this.showBanner(
            t.banners.flagDropped(enemyTeam),
            t.banners.flagDroppedSub,
            enemyTeam === 'orange' ? '#ff9944' : '#66f6ff',
            2.1
          );
        }
      }
    }
    return true;
  }

  private resolveUnitSeparation(dt: number): void {
    const alive = this.state.units.filter((u) => u.alive);
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        let dist = Math.hypot(dx, dz);
        const minDist = 0.72;
        if (dist < minDist) {
          if (dist <= 0.001) {
            const angle = i * 2.1 + j * 1.3;
            dx = Math.cos(angle);
            dz = Math.sin(angle);
            dist = 1;
          }
          const push = ((minDist - Math.min(dist, minDist)) / minDist) * 2.8 * dt;
          const nx = (dx / dist) * push;
          const nz = (dz / dist) * push;
          if (canStepBetween(this.state.map, a.x, a.z, a.x - nx, a.z - nz)) {
            a.x -= nx;
            a.z -= nz;
            a.y = getSurfaceHeight(this.state.map, a.x, a.z);
          }
          if (canStepBetween(this.state.map, b.x, b.z, b.x + nx, b.z + nz)) {
            b.x += nx;
            b.z += nz;
            b.y = getSurfaceHeight(this.state.map, b.x, b.z);
          }
        }
      }
    }
  }

  private updateFlags(dt: number): void {
    const teams: Team[] = ['cyan', 'orange'];
    const t = i18n.t();

    for (const flagTeam of teams) {
      const flag = this.state.flags[flagTeam];
      const oppTeam: Team = flagTeam === 'cyan' ? 'orange' : 'cyan';

      if (flag.status === 'carried') {
        const carrier = this.state.units.find((u) => u.id === flag.carrierId && u.alive);
        if (!carrier) {
          const safeDrop = findNearestWalkable(this.state.map, flag.x, flag.z);
          flag.status = 'dropped';
          flag.carrierId = null;
          flag.x = safeDrop.x;
          flag.z = safeDrop.z;
          flag.y = getSurfaceHeight(this.state.map, flag.x, flag.z);
          flag.dropTimer = FLAG_DROP_RETURN_TIME;
          continue;
        }
        flag.x = carrier.x;
        flag.y = carrier.y + 0.58;
        flag.z = carrier.z;

        const homePos = oppTeam === 'cyan' ? this.state.map.cyanFlagPos : this.state.map.orangeFlagPos;
        const distHome = Math.hypot(carrier.x - homePos.x, carrier.z - homePos.z);
        if (distHome <= 1.4) {
          carrier.carryingFlag = false;
          carrier.stats.captures += 1;
          this.state.scores[oppTeam] += 1;
          this.returnFlagToBase(flag);

          const isPlayer = oppTeam === 'cyan';
          const colHex = isPlayer ? 0x00f6ff : 0xff7b00;
          const baseH = getSurfaceHeight(this.state.map, homePos.x, homePos.z);
          this.spawnRing(homePos.x, baseH + 0.2, homePos.z, 4.2, colHex, 0.8);
          this.spawnRing(homePos.x, baseH + 0.35, homePos.z, 2.4, 0xffffff, 0.55);
          this.spawnBurst(homePos.x, baseH + 1.0, homePos.z, colHex, 34, 7.5);
          this.spawnPopup(homePos.x, baseH + 1.85, homePos.z, t.popups.capture, isPlayer ? '#00f6ff' : '#ff851b', 1.45);
          this.sound.playFlagCapture(isPlayer);

          this.logTimeline(
            oppTeam,
            t.timeline.captured(oppTeam, t.classes[carrier.unitClass].short, flagTeam)
          );
          this.showBanner(
            t.banners.captureTitle(oppTeam),
            t.banners.captureSub(t.classes[carrier.unitClass].name),
            isPlayer ? '#00f6ff' : '#ff8426',
            2.8
          );

          if (this.state.suddenDeath && this.state.phase === 'playing') {
            this.finishMatch(oppTeam);
            return;
          }
        }
      } else {
        if (flag.status === 'dropped') {
          flag.dropTimer -= dt;
          if (flag.dropTimer <= 0) {
            this.returnFlagToBase(flag);
            this.sound.playFlagReturn();
            this.logTimeline(flagTeam, t.timeline.autoReturned(flagTeam));
            this.showBanner(
              t.banners.autoReturnTitle(flagTeam),
              t.banners.autoReturnSub,
              flagTeam === 'cyan' ? '#66f6ff' : '#ffaa55',
              1.9
            );
            continue;
          }
        }

        // Select the closest eligible unit touching the flag to avoid team-order bias
        let bestUnit: UnitState | null = null;
        let bestDist = 0.92;
        for (const unit of this.state.units) {
          if (!unit.alive) continue;
          const canReturn = unit.team === flagTeam && flag.status === 'dropped';
          const canPickup = unit.team === oppTeam && !unit.carryingFlag;
          if (!canReturn && !canPickup) continue;
          const d = Math.hypot(unit.x - flag.x, unit.z - flag.z);
          if (d <= bestDist) {
            if (!bestUnit || d < bestDist - 1e-4 || (canReturn && bestUnit.team !== flagTeam)) {
              bestDist = d;
              bestUnit = unit;
            }
          }
        }

        if (bestUnit) {
          if (bestUnit.team === flagTeam && flag.status === 'dropped') {
            bestUnit.stats.flagReturns += 1;
            const prevX = flag.x;
            const prevY = flag.y;
            const prevZ = flag.z;
            this.returnFlagToBase(flag);
            const col = flagTeam === 'cyan' ? 0x00f6ff : 0xff7b00;
            this.spawnRing(prevX, prevY + 0.15, prevZ, 2.0, col, 0.45);
            this.spawnPopup(prevX, prevY + 1.35, prevZ, t.popups.returned, flagTeam === 'cyan' ? '#00f6ff' : '#ff9944', 1.2);
            this.sound.playFlagReturn();
            this.logTimeline(flagTeam, t.timeline.returned(flagTeam, t.classes[bestUnit.unitClass].short));
            this.showBanner(
              t.banners.returnTitle(flagTeam),
              t.banners.returnSub(t.classes[bestUnit.unitClass].short),
              flagTeam === 'cyan' ? '#00f6ff' : '#ff9944',
              2.0
            );
          } else if (bestUnit.team === oppTeam && !bestUnit.carryingFlag) {
            flag.status = 'carried';
            flag.carrierId = bestUnit.id;
            flag.dropTimer = 0;
            bestUnit.carryingFlag = true;
            const col = oppTeam === 'cyan' ? 0x00f6ff : 0xff7b00;
            this.spawnRing(bestUnit.x, bestUnit.y + 0.2, bestUnit.z, 2.0, col, 0.45);
            this.spawnPopup(bestUnit.x, bestUnit.y + 1.45, bestUnit.z, t.popups.flagTaken, '#ffdd44', 1.2);
            this.sound.playFlagPickup();
            this.logTimeline(
              oppTeam,
              t.timeline.pickedUp(oppTeam, t.classes[bestUnit.unitClass].short, flagTeam)
            );
            this.showBanner(
              oppTeam === 'cyan' ? t.banners.stolenByCyan : t.banners.stolenByOrange,
              oppTeam === 'cyan'
                ? t.banners.stolenByCyanSub(t.classes[bestUnit.unitClass].short)
                : t.banners.stolenByOrangeSub,
              oppTeam === 'cyan' ? '#00f6ff' : '#ff5533',
              2.3
            );
          }
        }
      }
    }
  }

  private returnFlagToBase(flag: MatchState['flags'][Team]): void {
    flag.status = 'home';
    flag.carrierId = null;
    flag.dropTimer = 0;
    flag.x = flag.homeX;
    flag.z = flag.homeZ;
    flag.y = getSurfaceHeight(this.state.map, flag.homeX, flag.homeZ);
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.state.projectiles.length - 1; i >= 0; i--) {
      const p = this.state.projectiles[i];
      p.prevX = p.x;
      p.prevY = p.y;
      p.prevZ = p.z;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      if (p.life <= 0) {
        this.state.projectiles.splice(i, 1);
        continue;
      }

      const gx = Math.floor(p.x);
      const gz = Math.floor(p.z);
      if (gx < 0 || gz < 0 || gx >= this.state.map.width || gz >= this.state.map.height) {
        this.state.projectiles.splice(i, 1);
        continue;
      }

      const midX = (p.prevX + p.x) * 0.5;
      const midZ = (p.prevZ + p.z) * 0.5;
      const mgx = Math.floor(midX);
      const mgz = Math.floor(midZ);
      const hitWallMid =
        mgx >= 0 &&
        mgz >= 0 &&
        mgx < this.state.map.width &&
        mgz < this.state.map.height &&
        this.state.map.cells[mgz][mgx].blocksLos;

      if (hitWallMid || this.state.map.cells[gz][gx].blocksLos) {
        this.spawnBurst(hitWallMid ? midX : p.x, p.y, hitWallMid ? midZ : p.z, p.color, 5, 2.8);
        this.state.projectiles.splice(i, 1);
        continue;
      }

      let consumed = false;
      for (const u of this.state.units) {
        if (!u.alive || u.team === p.team || p.hitIds.has(u.id)) continue;
        const d = distPointToSegment2D(u.x, u.z, p.prevX, p.prevZ, p.x, p.z);
        if (d <= CLASS_SPECS[u.unitClass].radius + 0.25) {
          p.hitIds.add(u.id);
          const owner = this.state.units.find((o) => o.id === p.ownerId) ?? null;
          this.applyDamage(u, p.damage, owner);
          this.spawnBurst(p.x, p.y, p.z, p.color, 6, 3.2);
          if (!p.piercing) {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) {
        this.state.projectiles.splice(i, 1);
      }
    }
  }

  private updateTransientFx(dt: number): void {
    for (let i = this.state.beams.length - 1; i >= 0; i--) {
      this.state.beams[i].life -= dt;
      if (this.state.beams[i].life <= 0) this.state.beams.splice(i, 1);
    }
    for (let i = this.state.rings.length - 1; i >= 0; i--) {
      this.state.rings[i].life -= dt;
      if (this.state.rings[i].life <= 0) this.state.rings.splice(i, 1);
    }
    for (let i = this.state.orderMarkers.length - 1; i >= 0; i--) {
      this.state.orderMarkers[i].life -= dt;
      if (this.state.orderMarkers[i].life <= 0) this.state.orderMarkers.splice(i, 1);
    }
    for (let i = this.state.afterimages.length - 1; i >= 0; i--) {
      this.state.afterimages[i].life -= dt;
      if (this.state.afterimages[i].life <= 0) this.state.afterimages.splice(i, 1);
    }
    for (let i = this.state.popups.length - 1; i >= 0; i--) {
      const pop = this.state.popups[i];
      pop.life -= dt;
      pop.y += dt * 1.15;
      if (pop.life <= 0) this.state.popups.splice(i, 1);
    }
    for (let i = this.state.particles.length - 1; i >= 0; i--) {
      const pt = this.state.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vy -= 9.5 * dt;
      if (pt.life <= 0) this.state.particles.splice(i, 1);
    }
  }

  private logTimeline(team: Team, text: string): void {
    const timeLabel = this.state.suddenDeath ? 'SD' : formatClock(this.state.timeRemaining);
    this.state.timeline.unshift({ timeLabel, team, text });
    if (this.state.timeline.length > 14) {
      this.state.timeline.pop();
    }
  }

  private finishMatch(winner: Team): void {
    this.state.phase = 'gameover';
    this.state.winner = winner;
    this.sound.setIntensity(false);
    this.sound.playVictory(winner === 'cyan');
  }

  private showBanner(text: string, subtext: string, color: string, duration: number): void {
    this.state.banner = { text, subtext, color, timer: duration };
  }

  private spawnAfterimage(unit: UnitState): void {
    this.state.afterimages.push({
      id: this.nextId++,
      team: unit.team,
      unitClass: unit.unitClass,
      x: unit.x,
      y: unit.y,
      z: unit.z,
      facingLeft: Math.cos(unit.facing) < -0.1,
      life: 0.34,
      maxLife: 0.34,
    });
  }

  private spawnPopup(x: number, y: number, z: number, text: string, color: string, scale = 1): void {
    this.state.popups.push({
      id: this.nextId++,
      x: x + (Math.random() - 0.5) * 0.35,
      y,
      z: z + (Math.random() - 0.5) * 0.25,
      text,
      color,
      life: 0.92,
      maxLife: 0.92,
      scale,
    });
  }

  private spawnRing(x: number, y: number, z: number, maxRadius: number, color: number, duration: number): void {
    this.state.rings.push({
      id: this.nextId++,
      x,
      y,
      z,
      maxRadius,
      color,
      life: duration,
      maxLife: duration,
    });
  }

  private spawnBurst(x: number, y: number, z: number, color: number, count: number, speed: number): void {
    const remaining = Math.max(0, MAX_PARTICLES - this.state.particles.length);
    const actualCount = Math.min(count, remaining);
    for (let i = 0; i < actualCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      this.state.particles.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * spd,
        vy: 1.6 + Math.random() * speed * 0.75,
        vz: Math.sin(angle) * spd,
        color,
        life: 0.26 + Math.random() * 0.26,
        maxLife: 0.52,
        size: 0.09 + Math.random() * 0.08,
      });
    }
  }
}
