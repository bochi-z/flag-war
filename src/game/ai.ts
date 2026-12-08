import { CLASS_SPECS, type Difficulty, type MatchState, type UnitState } from './types';
import { checkLineOfSight } from './maps';

interface AiConfig {
  thinkInterval: number;
  abilityChance: number;
  laneJitter: number;
}

const AI_CONFIGS: Record<Difficulty, AiConfig> = {
  easy: { thinkInterval: 0.95, abilityChance: 0.35, laneJitter: 2.2 },
  normal: { thinkInterval: 0.48, abilityChance: 0.72, laneJitter: 1.0 },
  hard: { thinkInterval: 0.24, abilityChance: 0.96, laneJitter: 0.45 },
};

export interface AiCallbacks {
  commandMove: (unit: UnitState, x: number, z: number) => void;
  commandAttack: (unit: UnitState, target: UnitState) => void;
  triggerAbility: (unit: UnitState) => void;
}

export class EnemyCommanderAI {
  private thinkTimer = 0.4;
  private preferredFlank = 1; // 1 = bottom, -1 = top
  private flankSwapTimer = 14;
  private heavyLaneOffset = 0;

  public reset(): void {
    this.thinkTimer = 0.35;
    this.preferredFlank = Math.random() < 0.5 ? 1 : -1;
    this.flankSwapTimer = 12 + Math.random() * 8;
    this.heavyLaneOffset = Math.random() - 0.5;
  }

  private moveIfNeeded(unit: UnitState, x: number, z: number, cb: AiCallbacks): void {
    if (
      unit.order.type === 'move' &&
      unit.path.length > 0 &&
      Math.hypot(unit.order.targetX - x, unit.order.targetZ - z) < 0.85
    ) {
      return;
    }
    cb.commandMove(unit, x, z);
  }

  public update(state: MatchState, dt: number, cb: AiCallbacks): void {
    if (state.phase !== 'playing') return;

    this.flankSwapTimer -= dt;
    if (this.flankSwapTimer <= 0) {
      this.preferredFlank *= -1;
      this.flankSwapTimer = 12 + Math.random() * 10;
      this.heavyLaneOffset = Math.random() - 0.5;
    }

    const cfg = AI_CONFIGS[state.difficulty];
    this.thinkTimer -= dt;
    if (this.thinkTimer > 0) return;
    this.thinkTimer = cfg.thinkInterval;

    const orangeUnits = state.units.filter((u) => u.team === 'orange' && u.alive);
    const cyanUnits = state.units.filter((u) => u.team === 'cyan' && u.alive);
    if (orangeUnits.length === 0) return;

    const cyanFlag = state.flags.cyan;
    const orangeFlag = state.flags.orange;
    const cyanCarrier =
      orangeFlag.status === 'carried'
        ? cyanUnits.find((u) => u.id === orangeFlag.carrierId) ?? null
        : null;
    const orangeCarrier =
      cyanFlag.status === 'carried'
        ? orangeUnits.find((u) => u.id === cyanFlag.carrierId) ?? null
        : null;

    for (const unit of orangeUnits) {
      // 1. If carrying the enemy flag, sprint straight home!
      if (unit.carryingFlag) {
        this.moveIfNeeded(unit, orangeFlag.homeX, orangeFlag.homeZ, cb);
        this.considerAbility(state, unit, cyanUnits, cfg, cb);
        continue;
      }

      // 2. Own flag dropped nearby -> high priority return
      if (orangeFlag.status === 'dropped') {
        const dOwnDrop = Math.hypot(unit.x - orangeFlag.x, unit.z - orangeFlag.z);
        if (dOwnDrop < 11 || unit.unitClass === 'scout' || unit.unitClass === 'heavy') {
          this.moveIfNeeded(unit, orangeFlag.x, orangeFlag.z, cb);
          this.considerAbility(state, unit, cyanUnits, cfg, cb);
          continue;
        }
      }

      // 3. Enemy flag dropped -> grab it to continue the capture!
      if (cyanFlag.status === 'dropped' && (unit.unitClass === 'scout' || unit.unitClass === 'heavy')) {
        this.moveIfNeeded(unit, cyanFlag.x, cyanFlag.z, cb);
        this.considerAbility(state, unit, cyanUnits, cfg, cb);
        continue;
      }

      // 4. Role-specific tactical behavior
      if (unit.unitClass === 'scout') {
        // Scout focuses on raiding Cyan's flag via flanking lane, or chasing Cyan carrier if near Orange base
        if (cyanCarrier && cyanCarrier.x > state.map.width * 0.55) {
          cb.commandAttack(unit, cyanCarrier);
        } else if (cyanFlag.status !== 'carried') {
          const distToFlag = Math.hypot(unit.x - cyanFlag.x, unit.z - cyanFlag.z);
          if (unit.x > 13 && distToFlag > 9) {
            // Take a flank lane across midfield first
            const flankZ = this.preferredFlank > 0 ? state.map.height - 2.5 : 2.5;
            this.moveIfNeeded(unit, 10.5, flankZ, cb);
          } else {
            this.moveIfNeeded(unit, cyanFlag.x, cyanFlag.z, cb);
          }
        } else if (orangeCarrier) {
          // Escort friendly carrier
          this.moveIfNeeded(unit, orangeCarrier.x - 1.5, orangeCarrier.z, cb);
        } else {
          this.moveIfNeeded(unit, cyanFlag.homeX, cyanFlag.homeZ, cb);
        }
      } else if (unit.unitClass === 'heavy') {
        if (orangeCarrier) {
          // Bodyguard the friendly carrier from behind/front
          this.moveIfNeeded(unit, orangeCarrier.x - 1.6, orangeCarrier.z, cb);
        } else if (cyanCarrier) {
          // Intercept the enemy flag carrier
          cb.commandAttack(unit, cyanCarrier);
        } else if (cyanFlag.status === 'home') {
          // Push mid or raid flag
          const nearestEnemy = this.findNearest(unit, cyanUnits);
          if (nearestEnemy && Math.hypot(nearestEnemy.x - unit.x, nearestEnemy.z - unit.z) < 6.5) {
            cb.commandAttack(unit, nearestEnemy);
          } else {
            const jz = this.heavyLaneOffset * cfg.laneJitter;
            this.moveIfNeeded(unit, cyanFlag.x + 1.2, cyanFlag.z + jz, cb);
          }
        }
      } else {
        // Sniper: anchor mid/defense, prioritize enemy carrier or overwatch center
        if (cyanCarrier) {
          const d = Math.hypot(cyanCarrier.x - unit.x, cyanCarrier.z - unit.z);
          if (d <= CLASS_SPECS.sniper.range * 0.9) {
            cb.commandAttack(unit, cyanCarrier);
          } else {
            this.moveIfNeeded(unit, (cyanCarrier.x + orangeFlag.homeX) * 0.5, cyanCarrier.z, cb);
          }
        } else if (orangeCarrier) {
          // Cover the carrier's escape route from midrange
          this.moveIfNeeded(unit, Math.min(21, orangeCarrier.x + 3.5), orangeCarrier.z, cb);
        } else {
          // Hold tactical high-ground / mid overwatch
          const overwatchX = state.difficulty === 'easy' ? 18.5 : 16.0;
          const overwatchZ = this.preferredFlank > 0 ? 11.5 : 4.5;
          const nearestEnemy = this.findNearest(unit, cyanUnits);
          if (nearestEnemy && Math.hypot(nearestEnemy.x - unit.x, nearestEnemy.z - unit.z) < 5.5) {
            // Kite slightly back toward Orange side
            this.moveIfNeeded(unit, Math.min(22.5, unit.x + 2.5), unit.z, cb);
          } else {
            this.moveIfNeeded(unit, overwatchX, overwatchZ, cb);
          }
        }
      }

      this.considerAbility(state, unit, cyanUnits, cfg, cb);
    }
  }

  private considerAbility(
    state: MatchState,
    unit: UnitState,
    enemies: UnitState[],
    cfg: AiConfig,
    cb: AiCallbacks
  ): void {
    if (unit.abilityCooldown > 0 || unit.stunTimer > 0) return;
    if (Math.random() > cfg.abilityChance) return;

    const nearest = this.findNearest(unit, enemies);
    const dist = nearest ? Math.hypot(nearest.x - unit.x, nearest.z - unit.z) : Infinity;

    if (unit.unitClass === 'heavy') {
      if (dist < 2.8 || (unit.carryingFlag && unit.hp < unit.maxHp * 0.7)) {
        cb.triggerAbility(unit);
      }
    } else if (unit.unitClass === 'sniper') {
      if (nearest && dist < 11.5 && dist > 2.2) {
        const los = checkLineOfSight(state.map, unit.x, unit.z, nearest.x, nearest.z);
        if (los.clear) {
          unit.facing = Math.atan2(nearest.z - unit.z, nearest.x - unit.x);
          cb.triggerAbility(unit);
        }
      }
    } else if (unit.unitClass === 'scout') {
      if (unit.carryingFlag || (dist < 6.0 && dist > 1.8) || unit.path.length > 5) {
        cb.triggerAbility(unit);
      }
    }
  }

  private findNearest(unit: UnitState, candidates: UnitState[]): UnitState | null {
    let best: UnitState | null = null;
    let bestDist = Infinity;
    for (const c of candidates) {
      const d = Math.hypot(c.x - unit.x, c.z - unit.z);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }
}
