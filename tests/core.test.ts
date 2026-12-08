import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAP_CATALOG,
  canStepBetween,
  checkLineOfSight,
  findPath,
  getRampAxis,
  getSurfaceHeight,
} from '../src/game/maps';
import { GameEngine } from '../src/game/engine';
import { SoundEngine } from '../src/game/audio';
import { i18n } from '../src/game/i18n';
import { MAX_PARTICLES } from '../src/game/types';

test('All maps have valid dimensions, walkable spawns/flags, and connected cross-map A* paths', () => {
  for (const [id, map] of Object.entries(MAP_CATALOG)) {
    assert.equal(map.cells.length, 16, `${id} height`);
    assert.equal(map.cells[0].length, 26, `${id} width`);
    assert.ok(canStepBetween(map, map.cyanFlagPos.x, map.cyanFlagPos.z, map.cyanFlagPos.x, map.cyanFlagPos.z));
    assert.ok(canStepBetween(map, map.orangeFlagPos.x, map.orangeFlagPos.z, map.orangeFlagPos.x, map.orangeFlagPos.z));
    for (const sp of [...map.cyanSpawns, ...map.orangeSpawns]) {
      assert.ok(canStepBetween(map, sp.x, sp.z, sp.x, sp.z), `${id} spawn walkable`);
    }
    const path = findPath(map, map.cyanFlagPos.x, map.cyanFlagPos.z, map.orangeFlagPos.x, map.orangeFlagPos.z);
    assert.ok(path.length > 5, `${id} cross-map path exists`);
  }
});

test('CANYON DECK ramps orient along Z axis (elevation 1 -> 0)', () => {
  const canyon = MAP_CATALOG['canyon-deck'];
  const ramp = getRampAxis(canyon, 3, 3);
  assert.equal(ramp.axis, 'z');
  assert.equal(ramp.startElev, 1);
  assert.equal(ramp.endElev, 0);

  const hNorth = getSurfaceHeight(canyon, 3.5, 3.05);
  const hSouth = getSurfaceHeight(canyon, 3.5, 3.95);
  assert.ok(hNorth > hSouth + 0.4);
});

test('canStepBetween prevents direct elevation cliff clipping while allowing ramps', () => {
  const reactor = MAP_CATALOG['reactor-core'];
  // Row 5 (z=5): x=7 is elev 0, x=8 is elev 1 (sheer cliff)
  assert.equal(canStepBetween(reactor, 7.5, 5.5, 8.5, 5.5), false);
  // Row 6 (z=6): x=6 is elev 0 -> x=7 is ramp (0.5) -> x=8 is elev 1
  assert.equal(canStepBetween(reactor, 6.5, 6.5, 7.5, 6.5), true);
  assert.equal(canStepBetween(reactor, 7.5, 6.5, 8.5, 6.5), true);
});

test('Heavy Aegis Bash does not stun or knock back invulnerable or killed enemies', () => {
  const engine = new GameEngine(new SoundEngine());
  engine.startMatch('reactor-core', 'normal');
  const cyanHeavy = engine.state.units.find((u) => u.id === 'cyan-heavy')!;
  const orangeScout = engine.state.units.find((u) => u.id === 'orange-scout')!;

  cyanHeavy.x = 12.5;
  cyanHeavy.z = 8.0;
  cyanHeavy.y = getSurfaceHeight(engine.state.map, 12.5, 8.0);
  orangeScout.x = 13.5;
  orangeScout.z = 8.0;
  orangeScout.y = getSurfaceHeight(engine.state.map, 13.5, 8.0);

  // Invulnerable target
  orangeScout.invulnTimer = 1.0;
  cyanHeavy.abilityCooldown = 0;
  engine.triggerUnitAbility(cyanHeavy);
  assert.equal(orangeScout.stunTimer, 0);
  assert.equal(orangeScout.x, 13.5);

  // Lethal hit -> no corpse stun/knockback
  orangeScout.invulnTimer = 0;
  orangeScout.hp = 10;
  cyanHeavy.abilityCooldown = 0;
  engine.triggerUnitAbility(cyanHeavy);
  assert.equal(orangeScout.alive, false);
  assert.equal(orangeScout.stunTimer, 0);
  assert.equal(orangeScout.x, 13.5);
});

test('Sniper Rail Snipe respects solid walls (blocksLos) and does not lock targets behind walls', () => {
  const engine = new GameEngine(new SoundEngine());
  engine.startMatch('neon-bridges', 'normal');
  // Neon Bridges row 4 (z=4): x=5 is '#' (wall, blocksLos = true)
  const sniper = engine.state.units.find((u) => u.id === 'cyan-sniper')!;
  const enemy = engine.state.units.find((u) => u.id === 'orange-scout')!;
  sniper.x = 3.5;
  sniper.z = 4.5;
  sniper.facing = Math.PI / 2; // facing south, away from wall
  enemy.x = 6.5;
  enemy.z = 4.5;
  enemy.invulnTimer = 0;
  const los = checkLineOfSight(engine.state.map, sniper.x, sniper.z, enemy.x, enemy.z);
  assert.equal(los.clear, false);

  // Even with attack order on enemy behind wall, Rail Snipe must NOT auto-snap into the wall
  sniper.order = { type: 'attack', targetX: enemy.x, targetZ: enemy.z, targetUnitId: enemy.id };
  sniper.abilityCooldown = 0;
  const hpBefore = enemy.hp;
  engine.triggerUnitAbility(sniper);
  assert.equal(enemy.hp, hpBefore, 'Rail Snipe must not hit enemy behind solid wall');
  assert.ok(Math.abs(sniper.facing - Math.PI / 2) < 1e-6, 'Sniper must not snap-aim into solid wall');
});

test('Tutorial Step 4 clears stale carryingFlag state', () => {
  const engine = new GameEngine(new SoundEngine());
  engine.startTutorial();
  const cScout = engine.state.units.find((u) => u.id === 'cyan-scout')!;
  cScout.carryingFlag = true;
  engine.state.tutorial!.stepIndex = 3;
  cScout.stats.abilitiesUsed += 1;

  engine.update(0.02);
  assert.equal(engine.state.tutorial!.stepIndex, 4);
  assert.equal(cScout.carryingFlag, false);
});

test('Full 3v3 AI simulation runs stably with finite coordinates and capped particles', () => {
  const engine = new GameEngine(new SoundEngine());
  engine.startMatch('neon-bridges', 'hard');
  for (let i = 0; i < 200; i++) {
    engine.update(0.05);
  }
  for (const u of engine.state.units) {
    assert.ok(Number.isFinite(u.x) && Number.isFinite(u.y) && Number.isFinite(u.z));
  }
  assert.ok(engine.state.particles.length <= MAX_PARTICLES);
});

test('i18n toggles cleanly between EN and ZH packs', () => {
  const initial = i18n.getLang();
  const toggled = i18n.toggle();
  assert.notEqual(toggled, initial);
  assert.ok(i18n.t().victory.length > 0);
  // Restore
  i18n.toggle();
  assert.equal(i18n.getLang(), initial);
});
