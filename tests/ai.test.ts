import test from 'node:test';
import assert from 'node:assert/strict';
import { AI_CONFIGS, EnemyCommanderAI, type AiCallbacks } from '../src/game/ai';
import { GameEngine } from '../src/game/engine';
import { SoundEngine } from '../src/game/audio';
import type { Difficulty, MatchState } from '../src/game/types';

interface RecordedCall {
  kind: 'move' | 'attack' | 'ability';
  unitId: string;
  x?: number;
  z?: number;
  targetId?: string;
}

function makeHarness(difficulty: Difficulty, rng: () => number = () => 0.5): {
  state: MatchState;
  ai: EnemyCommanderAI;
  calls: RecordedCall[];
  callbacks: AiCallbacks;
} {
  const sound = new SoundEngine();
  const engine = new GameEngine(sound);
  engine.startMatch('neon-bridges', difficulty);
  const ai = new EnemyCommanderAI(rng);
  ai.reset();

  const calls: RecordedCall[] = [];
  const callbacks: AiCallbacks = {
    commandMove: (u, x, z) => {
      calls.push({ kind: 'move', unitId: u.id, x, z });
      engine.commandUnitMove(u, x, z);
    },
    commandAttack: (u, tgt) => {
      calls.push({ kind: 'attack', unitId: u.id, targetId: tgt.id });
      engine.commandUnitAttack(u, tgt);
    },
    triggerAbility: (u) => {
      calls.push({ kind: 'ability', unitId: u.id });
      engine.triggerUnitAbility(u);
    },
  };

  return { state: engine.state, ai, calls, callbacks };
}

function stepAi(
  ai: EnemyCommanderAI,
  state: MatchState,
  callbacks: AiCallbacks,
  totalSec: number,
  stepDt = 0.05
): void {
  const ticks = Math.round(totalSec / stepDt);
  for (let i = 0; i < ticks; i++) {
    ai.update(state, stepDt, callbacks);
  }
}

test('AI_CONFIGS defines expected balanced response windows ordered hard < normal < easy', () => {
  assert.equal(AI_CONFIGS.easy.responseMin, 0.75);
  assert.equal(AI_CONFIGS.easy.responseMax, 1.25);
  assert.equal(AI_CONFIGS.normal.responseMin, 0.35);
  assert.equal(AI_CONFIGS.normal.responseMax, 0.6);
  assert.equal(AI_CONFIGS.hard.responseMin, 0.12);
  assert.equal(AI_CONFIGS.hard.responseMax, 0.22);

  assert.ok(AI_CONFIGS.hard.responseMax < AI_CONFIGS.normal.responseMin);
  assert.ok(AI_CONFIGS.normal.responseMax < AI_CONFIGS.easy.responseMin);
});

test('Opening commander response time respects [responseMin, responseMax] for each difficulty', () => {
  const difficulties: Difficulty[] = ['easy', 'normal', 'hard'];

  for (const diff of difficulties) {
    const cfg = AI_CONFIGS[diff];

    // Minimum bound (rng = 0)
    const minH = makeHarness(diff, () => 0);
    minH.ai.update(minH.state, 0.01, minH.callbacks);
    const minPending = minH.ai.getPendingReactionTime();
    assert.ok(minPending !== null, `${diff} should enter opening reaction window`);
    assert.ok(Math.abs(minPending - (cfg.responseMin - 0.01)) < 1e-6);
    assert.equal(minH.calls.length, 0, `${diff} must not act before responseMin`);

    // Advance just past responseMin -> unified squad orders issued for all 3 orange units
    minH.ai.update(minH.state, cfg.responseMin, minH.callbacks);
    assert.equal(minH.ai.getPendingReactionTime(), null);
    const actedUnits = new Set(minH.calls.filter((c) => c.kind !== 'ability').map((c) => c.unitId));
    assert.equal(actedUnits.size, 3, `${diff} unified commander should command all 3 orange units together`);

    // Maximum bound (rng = 1)
    const maxH = makeHarness(diff, () => 1);
    maxH.ai.update(maxH.state, 0.01, maxH.callbacks);
    const maxPending = maxH.ai.getPendingReactionTime();
    assert.ok(maxPending !== null);
    assert.ok(Math.abs(maxPending - (cfg.responseMax - 0.01)) < 1e-6);

    // Must still be waiting before responseMax elapses
    maxH.ai.update(maxH.state, cfg.responseMax - 0.05, maxH.callbacks);
    assert.equal(maxH.calls.length, 0, `${diff} must wait full responseMax when rng=1`);

    // Cross threshold -> issues orders
    maxH.ai.update(maxH.state, 0.05, maxH.callbacks);
    assert.ok(maxH.calls.length >= 3, `${diff} should issue orders once responseMax expires`);
  }
});

test('Randomized sampling stays strictly within configured difficulty bounds', () => {
  const difficulties: Difficulty[] = ['easy', 'normal', 'hard'];
  for (const diff of difficulties) {
    const cfg = AI_CONFIGS[diff];
    for (let i = 0; i < 40; i++) {
      const h = makeHarness(diff, Math.random);
      h.ai.update(h.state, 0, h.callbacks);
      const sampled = h.ai.getPendingReactionTime();
      assert.ok(sampled !== null);
      assert.ok(
        sampled >= cfg.responseMin && sampled <= cfg.responseMax,
        `${diff} sampled ${sampled} outside [${cfg.responseMin}, ${cfg.responseMax}]`
      );
    }
  }
});

test('Flag stolen event triggers difficulty reaction window and pauses patrol timer from bypassing it', () => {
  // Easy with rng = 0.5 -> response delay = 1.0s, patrolInterval = 1.2s
  const { state, ai, calls, callbacks } = makeHarness('easy', () => 0.5);

  // Complete opening move (1.0s)
  stepAi(ai, state, callbacks, 1.05, 0.05);
  assert.ok(calls.length >= 3, 'opening orders issued');
  calls.length = 0;

  // Advance patrolTimer almost to zero (1.10s out of 1.20s -> only 0.10s left on patrol)
  stepAi(ai, state, callbacks, 1.1, 0.05);
  assert.equal(calls.length, 0);

  // Player scout steals Orange flag right before patrol tick would fire!
  const cyanScout = state.units.find((u) => u.id === 'cyan-scout')!;
  cyanScout.carryingFlag = true;
  cyanScout.x = 20;
  cyanScout.z = 8;
  state.flags.orange.status = 'carried';
  state.flags.orange.carrierId = cyanScout.id;

  // Step 0.50s -> even though patrolTimer had only 0.10s left, the event reaction window (1.0s) must NOT be bypassed!
  stepAi(ai, state, callbacks, 0.5, 0.05);
  assert.equal(calls.length, 0, 'patrol timer must not preempt active event reaction window');
  const rem = ai.getPendingReactionTime();
  assert.ok(rem !== null && rem > 0.4 && rem < 0.6, `expected ~0.5s remaining, got ${rem}`);

  // Step remaining 0.55s -> commander reacts and orders interception of Cyan carrier
  stepAi(ai, state, callbacks, 0.55, 0.05);
  const interceptAttack = calls.find((c) => c.kind === 'attack' && c.targetId === cyanScout.id);
  assert.ok(interceptAttack, 'AI should intercept the Cyan flag carrier after reaction delay expires');
});

test('Anti-reset protection: back-to-back events during active reaction window do not reset countdown', () => {
  // Easy with rng = 0.5 -> response delay = 1.0s
  const { state, ai, calls, callbacks } = makeHarness('easy', () => 0.5);

  // Finish opening move
  stepAi(ai, state, callbacks, 1.05, 0.05);
  calls.length = 0;

  // Event 1: Orange flag stolen -> starts 1.0s countdown
  const cyanScout = state.units.find((u) => u.id === 'cyan-scout')!;
  cyanScout.carryingFlag = true;
  state.flags.orange.status = 'carried';
  state.flags.orange.carrierId = cyanScout.id;
  ai.update(state, 0.4, callbacks); // 0.6s remaining
  const remAfterFirst = ai.getPendingReactionTime();
  assert.ok(remAfterFirst !== null && Math.abs(remAfterFirst - 0.6) < 1e-6);

  // Event 2: Sudden Death + flag dropped + enemy KO while countdown is already at 0.6s
  state.suddenDeath = true;
  cyanScout.carryingFlag = false;
  cyanScout.alive = false;
  state.flags.orange.status = 'dropped';
  state.flags.orange.carrierId = null;
  state.flags.orange.x = 18;
  state.flags.orange.z = 8;

  ai.update(state, 0.2, callbacks); // Must drop to 0.4s, NOT reset back to 1.0s!
  const remAfterSpam = ai.getPendingReactionTime();
  assert.ok(remAfterSpam !== null && Math.abs(remAfterSpam - 0.4) < 1e-6, `timer must not reset (got ${remAfterSpam})`);
  assert.equal(calls.length, 0);

  // Finish remaining 0.45s -> executes against LATEST state (dropped Orange flag at x=18, z=8), not dead carrier!
  stepAi(ai, state, callbacks, 0.45, 0.05);
  assert.equal(ai.getPendingReactionTime(), null);
  const recoveryMove = calls.find((c) => c.kind === 'move' && c.x === 18 && c.z === 8);
  assert.ok(recoveryMove, 'AI must act on latest dropped-flag state when reaction window expires');
  const staleAttack = calls.find((c) => c.kind === 'attack' && c.targetId === cyanScout.id);
  assert.equal(staleAttack, undefined, 'AI must not attack dead carrier from superseded event');
});

test('Close-range threat entry triggers reaction window while threat exit does not', () => {
  // Normal with rng = 0.5 -> response delay = 0.475s
  const { state, ai, calls, callbacks } = makeHarness('normal', () => 0.5);

  // Finish opening move
  stepAi(ai, state, callbacks, 0.5, 0.05);
  calls.length = 0;

  // Move Cyan Heavy right next to Orange Heavy (within 3.2 threat radius)
  const orangeHeavy = state.units.find((u) => u.id === 'orange-heavy')!;
  const cyanHeavy = state.units.find((u) => u.id === 'cyan-heavy')!;
  cyanHeavy.x = orangeHeavy.x - 2.0;
  cyanHeavy.z = orangeHeavy.z;

  ai.update(state, 0.05, callbacks);
  const rem = ai.getPendingReactionTime();
  assert.ok(rem !== null && rem > 0.35 && rem < 0.5, 'entering threat radius should start reaction window');

  // Finish reaction window
  stepAi(ai, state, callbacks, 0.45, 0.05);
  assert.equal(ai.getPendingReactionTime(), null);

  // Move Cyan Heavy back away -> threat exit should NOT re-trigger an event reaction window
  cyanHeavy.x = 3.0;
  cyanHeavy.z = 8.0;
  ai.update(state, 0.05, callbacks);
  assert.equal(ai.getPendingReactionTime(), null, 'leaving threat radius should not trigger chatter event');
});

test('AI remains completely inactive outside playing phase (tutorial/menu/gameover)', () => {
  for (const phase of ['menu', 'tutorial', 'gameover'] as const) {
    const { state, ai, calls, callbacks } = makeHarness('hard', () => 0);
    state.phase = phase;
    stepAi(ai, state, callbacks, 2.0, 0.05);
    assert.equal(calls.length, 0, `AI must not issue commands in ${phase} phase`);
  }
});
