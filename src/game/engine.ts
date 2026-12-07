import {
  CLASS_SPECS,
  Difficulty,
  FLAG_CARRIER_SPEED_MULT,
  FLAG_DROP_RETURN_TIME,
  MATCH_DURATION,
  MapId,
  MatchState,
  Team,
  UNIT_RESPAWN_TIME,
  UnitClass,
  UnitState,
} from './types';
import { MAP_CATALOG, checkLineOfSight, findPath, getSurfaceHeight, isWalkable } from './maps';
import { EnemyCommanderAI } from './ai';
import { SoundEngine } from './audio';

const SQUAD_ORDER: UnitClass[] = ['heavy', 'sniper', 'scout'];

export class GameEngine {
  public state: MatchState;
  private ai = new EnemyCommanderAI();
  private nextId = 1;
  private sound: SoundEngine;

  constructor(sound: SoundEngine) {
    this.sound = sound;
    this.state = this.createFreshState('neon-bridges', 'normal', 'menu');
  }

  public createFreshState(mapId: MapId, difficulty: Difficulty, phase: 'menu' | 'playing'): MatchState {
    const map = MAP_CATALOG[mapId];
    const units: UnitState[] = [];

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
          kills: 0,
          captures: 0,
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
      particles: [],
      banner: phase === 'playing' ? { text: 'CAPTURE THE ENEMY FLAG!', color: '#00f6ff', timer: 2.6 } : null,
      elapsed: 0,
    };
  }

  public startMatch(mapId: MapId, difficulty: Difficulty): void {
    this.ai.reset();
    this.state = this.createFreshState(mapId, difficulty, 'playing');
    this.sound.unlock();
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

  public selectUnitsByIds(ids: Set<string>): void {
    if (ids.size === 0) return;
    this.getPlayerUnits().forEach((u) => {
      u.selected = ids.has(u.id);
    });
    this.sound.playSelect();
  }

  public commandSelectedMove(worldX: number, worldZ: number): void {
    const selected = this.getPlayerUnits().filter((u) => u.selected && u.alive);
    if (selected.length === 0) return;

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
      this.commandUnitMove(unit, worldX + off.dx, worldZ + off.dz);
    });

    this.spawnRing(worldX, getSurfaceHeight(this.state.map, worldX, worldZ) + 0.06, worldZ, 0.85, 0x00f6ff, 0.35);
    this.sound.playOrder();
  }

  public commandSelectedAttack(targetUnit: UnitState): void {
    const selected = this.getPlayerUnits().filter((u) => u.selected && u.alive);
    if (selected.length === 0) return;
    selected.forEach((u) => this.commandUnitAttack(u, targetUnit));
    this.spawnRing(targetUnit.x, targetUnit.y + 0.08, targetUnit.z, 1.0, 0xff4433, 0.4);
    this.sound.playOrder();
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
    unit.abilityCooldown = spec.abilityCooldown;
    const teamColor = unit.team === 'cyan' ? 0x00f6ff : 0xff7b00;

    if (unit.unitClass === 'heavy') {
      // Aegis Bash: energy shield + radial shockwave knockback & stun
      unit.shield = 85;
      unit.shieldTimer = 3.5;
      this.spawnRing(unit.x, unit.y + 0.25, unit.z, 2.8, teamColor, 0.42);
      this.spawnBurst(unit.x, unit.y + 0.4, unit.z, teamColor, 14, 4.5);

      for (const enemy of this.state.units) {
        if (!enemy.alive || enemy.team === unit.team) continue;
        const dx = enemy.x - unit.x;
        const dz = enemy.z - unit.z;
        const d = Math.hypot(dx, dz);
        if (d <= 2.85) {
          this.applyDamage(enemy, 30, unit);
          enemy.stunTimer = Math.max(enemy.stunTimer, 1.25);
          // Knockback nudge if walkable
          if (d > 0.05) {
            const nx = enemy.x + (dx / d) * 0.9;
            const nz = enemy.z + (dz / d) * 0.9;
            if (isWalkable(this.state.map, nx, nz)) {
              enemy.x = nx;
              enemy.z = nz;
            }
          }
        }
      }
      this.sound.playAbility('heavy');
      return true;
    }

    if (unit.unitClass === 'sniper') {
      // Rail Snipe: instant piercing hyper-beam aimed at best enemy in range or facing direction
      const target = this.pickBestCombatTarget(unit, 13.0, true);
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

      // Stop beam only at solid tall walls (pierces barriers!)
      const steps = 40;
      for (let i = 1; i <= steps; i++) {
        const t = (i / steps) * maxLen;
        const px = unit.x + dirX * t;
        const pz = unit.z + dirZ * t;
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
      const beamY = unit.y + 0.55;
      this.state.beams.push({
        id: this.nextId++,
        x1: unit.x,
        y1: beamY,
        z1: unit.z,
        x2: endX,
        y2: getSurfaceHeight(this.state.map, endX, endZ) + 0.55,
        z2: endZ,
        color: unit.team === 'cyan' ? 0x66ffff : 0xffaa33,
        life: 0.34,
        maxLife: 0.34,
        width: 0.14,
      });

      // Hit every enemy along the rail line
      for (const enemy of this.state.units) {
        if (!enemy.alive || enemy.team === unit.team) continue;
        const ex = enemy.x - unit.x;
        const ez = enemy.z - unit.z;
        const proj = ex * dirX + ez * dirZ;
        if (proj < 0 || proj > actualLen) continue;
        const perp = Math.abs(ex * -dirZ + ez * dirX);
        if (perp <= 0.72) {
          this.applyDamage(enemy, 70, unit);
          this.spawnBurst(enemy.x, enemy.y + 0.5, enemy.z, 0xffffff, 10, 5.0);
        }
      }
      unit.muzzleFlash = 0.2;
      this.sound.playAbility('sniper');
      return true;
    }

    // Jet-Scout: Jet Dash surge along current path / facing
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
    unit.dashTimer = 0.65;
    unit.dashDirX = dx;
    unit.dashDirZ = dz;
    unit.facing = Math.atan2(dz, dx);
    this.spawnRing(unit.x, unit.y + 0.2, unit.z, 1.35, teamColor, 0.28);
    this.spawnBurst(unit.x, unit.y + 0.35, unit.z, teamColor, 10, 3.8);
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

    if (this.state.phase !== 'playing') {
      // Gentle idle animation in menu/gameover
      for (const u of this.state.units) {
        u.animTime += clampedDt;
      }
      this.updateTransientFx(clampedDt);
      return;
    }

    // Match timer & Sudden Death
    if (!this.state.suddenDeath) {
      this.state.timeRemaining -= clampedDt;
      if (this.state.timeRemaining <= 0) {
        this.state.timeRemaining = 0;
        if (this.state.scores.cyan !== this.state.scores.orange) {
          this.finishMatch(this.state.scores.cyan > this.state.scores.orange ? 'cyan' : 'orange');
          return;
        } else {
          this.state.suddenDeath = true;
          this.showBanner('SUDDEN DEATH! NEXT FLAG WINS!', '#ffdd33', 3.5);
          this.sound.playFlagPickup();
        }
      }
    }

    // Update enemy tactical AI
    this.ai.update(this.state, clampedDt, {
      commandMove: (u, x, z) => this.commandUnitMove(u, x, z),
      commandAttack: (u, t) => this.commandUnitAttack(u, t),
      triggerAbility: (u) => this.triggerUnitAbility(u),
    });

    // Update all units
    for (const unit of this.state.units) {
      this.updateUnit(unit, clampedDt);
    }

    // Soft separation between alive units so squads stay crisp and readable
    this.resolveUnitSeparation(clampedDt);

    // Update flags & scoring
    this.updateFlags(clampedDt);

    // Update projectiles & FX
    this.updateProjectiles(clampedDt);
    this.updateTransientFx(clampedDt);
  }

  private updateUnit(unit: UnitState, dt: number): void {
    if (!unit.alive) {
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
        unit.invulnTimer = 1.4;
        unit.x = sp.x;
        unit.z = sp.z;
        unit.y = getSurfaceHeight(this.state.map, sp.x, sp.z);
        unit.order = { type: 'idle', targetX: sp.x, targetZ: sp.z };
        unit.path = [];
        const col = unit.team === 'cyan' ? 0x00f6ff : 0xff7b00;
        this.spawnRing(unit.x, unit.y + 0.1, unit.z, 1.2, col, 0.45);
      }
      return;
    }

    unit.animTime += dt;
    if (unit.hitFlash > 0) unit.hitFlash = Math.max(0, unit.hitFlash - dt);
    if (unit.muzzleFlash > 0) unit.muzzleFlash = Math.max(0, unit.muzzleFlash - dt);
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

    // Refresh attack-order tracking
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

    // Movement
    let speed = spec.speed;
    if (unit.carryingFlag) speed *= FLAG_CARRIER_SPEED_MULT;

    let moveX = 0;
    let moveZ = 0;

    if (unit.dashTimer > 0) {
      unit.dashTimer -= dt;
      speed *= 2.25;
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
        }
      }
      moveX = unit.dashDirX;
      moveZ = unit.dashDirZ;
      // Thruster trail particles
      if (Math.random() < 0.7) {
        this.state.particles.push({
          x: unit.x,
          y: unit.y + 0.35,
          z: unit.z,
          vx: -moveX * 1.4 + (Math.random() - 0.5),
          vy: 0.6 + Math.random() * 0.5,
          vz: -moveZ * 1.4 + (Math.random() - 0.5),
          color: unit.team === 'cyan' ? 0x00f6ff : 0xff8800,
          life: 0.25,
          maxLife: 0.25,
          size: 0.12,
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
      if (isWalkable(this.state.map, nextX, nextZ)) {
        unit.x = nextX;
        unit.z = nextZ;
      } else if (isWalkable(this.state.map, nextX, unit.z)) {
        unit.x = nextX;
      } else if (isWalkable(this.state.map, unit.x, nextZ)) {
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

    // Auto-fire combat (even while moving or idle!)
    if (unit.fireCooldown <= 0) {
      const target = this.pickBestCombatTarget(unit, spec.range, false);
      if (target) {
        this.firePrimaryWeapon(unit, target);
      }
    }
  }

  private pickBestCombatTarget(unit: UnitState, range: number, ignoreCover: boolean): UnitState | null {
    // Prefer focus-fire order target if valid & in range
    if (unit.order.type === 'attack' && unit.order.targetUnitId) {
      const forced = this.state.units.find((u) => u.id === unit.order.targetUnitId && u.alive);
      if (forced) {
        const d = Math.hypot(forced.x - unit.x, forced.z - unit.z);
        if (d <= range) {
          const los = checkLineOfSight(this.state.map, unit.x, unit.z, forced.x, forced.z);
          if (los.clear || ignoreCover) return forced;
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
      // Prioritize flag carrier strongly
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
    unit.fireCooldown = spec.fireRate;
    unit.muzzleFlash = 0.1;

    const dx = target.x - unit.x;
    const dz = target.z - unit.z;
    const dist = Math.hypot(dx, dz) || 1;
    unit.facing = Math.atan2(dz, dx);

    const los = checkLineOfSight(this.state.map, unit.x, unit.z, target.x, target.z);
    // High ground shoots clean over low cover barriers!
    const hasHighGround = unit.y > target.y + 0.18;
    let dmg = spec.damage;
    if (los.hasCover && !hasHighGround) {
      dmg = Math.round(dmg * 0.7);
    } else if (hasHighGround) {
      dmg = Math.round(dmg * 1.12);
    }

    const startY = unit.y + 0.52;
    const endY = target.y + 0.5;
    const color = unit.team === 'cyan' ? 0x00f6ff : 0xff7b00;

    if (unit.unitClass === 'sniper') {
      // Crisp tracer beam + fast bolt
      this.state.beams.push({
        id: this.nextId++,
        x1: unit.x,
        y1: startY,
        z1: unit.z,
        x2: target.x,
        y2: endY,
        z2: target.z,
        color,
        life: 0.14,
        maxLife: 0.14,
        width: 0.055,
      });
      this.applyDamage(target, dmg, unit);
      this.spawnBurst(target.x, endY, target.z, color, 5, 3.0);
    } else {
      const timeToHit = dist / spec.projectileSpeed;
      this.state.projectiles.push({
        id: this.nextId++,
        team: unit.team,
        ownerId: unit.id,
        x: unit.x + (dx / dist) * 0.35,
        y: startY,
        z: unit.z + (dz / dist) * 0.35,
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

  private applyDamage(target: UnitState, rawDamage: number, attacker: UnitState): void {
    if (!target.alive || target.invulnTimer > 0) return;

    let dmg = rawDamage;
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
    }

    target.hp -= dmg;
    target.hitFlash = 0.12;
    this.sound.playHit();

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.respawnTimer = UNIT_RESPAWN_TIME;
      target.path = [];
      attacker.kills += 1;

      const burstColor = target.team === 'cyan' ? 0x00f6ff : 0xff7b00;
      this.spawnBurst(target.x, target.y + 0.5, target.z, burstColor, 18, 5.5);
      this.spawnRing(target.x, target.y + 0.15, target.z, 1.5, burstColor, 0.45);
      this.sound.playKO();

      // Drop carried flag if this unit was holding it
      if (target.carryingFlag) {
        target.carryingFlag = false;
        const enemyTeam: Team = target.team === 'cyan' ? 'orange' : 'cyan';
        const flag = this.state.flags[enemyTeam];
        if (flag.carrierId === target.id) {
          flag.status = 'dropped';
          flag.carrierId = null;
          flag.x = target.x;
          flag.z = target.z;
          flag.y = getSurfaceHeight(this.state.map, flag.x, flag.z);
          flag.dropTimer = FLAG_DROP_RETURN_TIME;
          this.showBanner(
            `${enemyTeam === 'orange' ? 'ORANGE' : 'CYAN'} FLAG DROPPED!`,
            enemyTeam === 'orange' ? '#ff9944' : '#66f6ff',
            2.0
          );
        }
      }
    }
  }

  private resolveUnitSeparation(dt: number): void {
    const alive = this.state.units.filter((u) => u.alive);
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minDist = 0.72;
        if (dist > 0.001 && dist < minDist) {
          const push = ((minDist - dist) / minDist) * 2.8 * dt;
          const nx = (dx / dist) * push;
          const nz = (dz / dist) * push;
          if (isWalkable(this.state.map, a.x - nx, a.z - nz)) {
            a.x -= nx;
            a.z -= nz;
          }
          if (isWalkable(this.state.map, b.x + nx, b.z + nz)) {
            b.x += nx;
            b.z += nz;
          }
        }
      }
    }
  }

  private updateFlags(dt: number): void {
    const teams: Team[] = ['cyan', 'orange'];

    for (const flagTeam of teams) {
      const flag = this.state.flags[flagTeam];
      const oppTeam: Team = flagTeam === 'cyan' ? 'orange' : 'cyan';

      if (flag.status === 'carried') {
        const carrier = this.state.units.find((u) => u.id === flag.carrierId && u.alive);
        if (!carrier) {
          flag.status = 'dropped';
          flag.carrierId = null;
          flag.dropTimer = FLAG_DROP_RETURN_TIME;
          continue;
        }
        flag.x = carrier.x;
        flag.y = carrier.y + 0.55;
        flag.z = carrier.z;

        // Check capture at carrier's home base (score anytime!)
        const homePos = oppTeam === 'cyan' ? this.state.map.cyanFlagPos : this.state.map.orangeFlagPos;
        const distHome = Math.hypot(carrier.x - homePos.x, carrier.z - homePos.z);
        if (distHome <= 1.35) {
          carrier.carryingFlag = false;
          carrier.captures += 1;
          this.state.scores[oppTeam] += 1;
          this.returnFlagToBase(flag);

          const isPlayer = oppTeam === 'cyan';
          const colHex = isPlayer ? 0x00f6ff : 0xff7b00;
          this.spawnRing(homePos.x, getSurfaceHeight(this.state.map, homePos.x, homePos.z) + 0.2, homePos.z, 3.6, colHex, 0.75);
          this.spawnBurst(homePos.x, 1.0, homePos.z, colHex, 28, 7.0);
          this.sound.playFlagCapture(isPlayer);
          this.showBanner(
            isPlayer ? 'CYAN SCORES A FLAG CAPTURE!' : 'ORANGE SCORES A FLAG CAPTURE!',
            isPlayer ? '#00f6ff' : '#ff8426',
            2.6
          );

          if (this.state.suddenDeath) {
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
            this.showBanner(
              `${flagTeam === 'cyan' ? 'CYAN' : 'ORANGE'} FLAG AUTO-RETURNED`,
              flagTeam === 'cyan' ? '#66f6ff' : '#ffaa55',
              1.8
            );
            continue;
          }
        }

        // Check pickup by enemy or instant return by owner
        for (const unit of this.state.units) {
          if (!unit.alive) continue;
          const d = Math.hypot(unit.x - flag.x, unit.z - flag.z);
          if (d > 0.88) continue;

          if (unit.team === flagTeam && flag.status === 'dropped') {
            // Instant return on touch!
            this.returnFlagToBase(flag);
            const col = flagTeam === 'cyan' ? 0x00f6ff : 0xff7b00;
            this.spawnRing(flag.x, flag.y + 0.15, flag.z, 1.8, col, 0.45);
            this.sound.playFlagReturn();
            this.showBanner(
              `${flagTeam === 'cyan' ? 'CYAN' : 'ORANGE'} FLAG RETURNED!`,
              flagTeam === 'cyan' ? '#00f6ff' : '#ff9944',
              1.9
            );
            break;
          }

          if (unit.team === oppTeam && !unit.carryingFlag) {
            // Pick up enemy flag!
            flag.status = 'carried';
            flag.carrierId = unit.id;
            flag.dropTimer = 0;
            unit.carryingFlag = true;
            const col = oppTeam === 'cyan' ? 0x00f6ff : 0xff7b00;
            this.spawnRing(unit.x, unit.y + 0.2, unit.z, 1.9, col, 0.45);
            this.sound.playFlagPickup();
            this.showBanner(
              oppTeam === 'cyan'
                ? `${CLASS_SPECS[unit.unitClass].shortName} GRABBED THE ORANGE FLAG!`
                : `ALERT: ENEMY TOOK YOUR FLAG!`,
              oppTeam === 'cyan' ? '#00f6ff' : '#ff5533',
              2.2
            );
            break;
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

      if (this.state.map.cells[gz][gx].blocksLos) {
        this.spawnBurst(p.x, p.y, p.z, p.color, 4, 2.5);
        this.state.projectiles.splice(i, 1);
        continue;
      }

      let consumed = false;
      for (const u of this.state.units) {
        if (!u.alive || u.team === p.team || p.hitIds.has(u.id)) continue;
        const d = Math.hypot(u.x - p.x, u.z - p.z);
        if (d <= CLASS_SPECS[u.unitClass].radius + 0.25) {
          p.hitIds.add(u.id);
          const owner = this.state.units.find((o) => o.id === p.ownerId) ?? u;
          this.applyDamage(u, p.damage, owner);
          this.spawnBurst(p.x, p.y, p.z, p.color, 5, 3.0);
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

  private finishMatch(winner: Team): void {
    this.state.phase = 'gameover';
    this.state.winner = winner;
    this.sound.playVictory(winner === 'cyan');
  }

  private showBanner(text: string, color: string, duration: number): void {
    this.state.banner = { text, color, timer: duration };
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
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      this.state.particles.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * spd,
        vy: 1.5 + Math.random() * speed * 0.7,
        vz: Math.sin(angle) * spd,
        color,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5,
        size: 0.08 + Math.random() * 0.08,
      });
    }
  }
}
