import type { MatchState, TutorialState } from './types';
import { getSurfaceHeight } from './maps';
import type { SoundEngine } from './audio';
import { i18n } from './i18n';

const STEP_BEACONS: (TutorialState['beacon'])[] = [
  null,
  { x: 10.5, z: 4.5, radius: 1.5, color: 0x00f6ff, label: '' },
  { x: 15.5, z: 8.0, radius: 1.3, color: 0xff5533, label: '' },
  null,
  { x: 22.5, z: 8.0, radius: 1.4, color: 0xff9d24, label: '' },
  { x: 12.5, z: 8.0, radius: 1.4, color: 0x00f6ff, label: '' },
];

export class TutorialDirector {
  private sound: SoundEngine;
  private charAccum = 0;
  private abilityCountStart = 0;
  private captureCountStart = 0;
  private returnCountStart = 0;

  constructor(sound: SoundEngine) {
    this.sound = sound;
  }

  public initState(state: MatchState): TutorialState {
    state.units.forEach((u) => {
      if (u.team === 'cyan') {
        u.selected = u.slotIndex === 0;
      } else {
        u.alive = false;
        u.respawnTimer = 9999;
      }
    });

    this.charAccum = 0;
    this.abilityCountStart = 0;
    this.captureCountStart = 0;
    this.returnCountStart = 0;

    return this.buildStep(0);
  }

  public refreshLanguage(state: MatchState): void {
    const tut = state.tutorial;
    if (!tut || !tut.active) return;
    const t = i18n.t();
    if (tut.completed) {
      tut.title = t.tutorialComplete.title;
      tut.fullText = t.tutorialComplete.text;
      tut.objectiveHint = t.tutorialComplete.hint;
      tut.speaker = t.cmdrName;
      tut.revealedChars = tut.fullText.length;
      return;
    }
    const copy = t.tutorialSteps[tut.stepIndex];
    if (copy) {
      tut.title = copy.title;
      tut.fullText = copy.text;
      tut.objectiveHint = copy.hint;
      tut.speaker = t.cmdrName;
      tut.revealedChars = Math.min(tut.fullText.length, tut.revealedChars);
      if (tut.beacon && copy.beaconLabel) {
        tut.beacon.label = copy.beaconLabel;
      }
    }
  }

  private buildStep(idx: number): TutorialState {
    const t = i18n.t();
    const total = t.tutorialSteps.length;

    if (idx >= total) {
      return {
        active: true,
        stepIndex: total,
        totalSteps: total,
        title: t.tutorialComplete.title,
        speaker: t.cmdrName,
        fullText: t.tutorialComplete.text,
        revealedChars: 0,
        objectiveHint: t.tutorialComplete.hint,
        completed: true,
        beacon: null,
      };
    }

    const copy = t.tutorialSteps[idx];
    const baseBeacon = STEP_BEACONS[idx];
    return {
      active: true,
      stepIndex: idx,
      totalSteps: total,
      title: copy.title,
      speaker: t.cmdrName,
      fullText: copy.text,
      revealedChars: 0,
      objectiveHint: copy.hint,
      completed: false,
      beacon: baseBeacon ? { ...baseBeacon, label: copy.beaconLabel ?? '' } : null,
    };
  }

  public update(state: MatchState, dt: number): void {
    const tut = state.tutorial;
    if (!tut || !tut.active) return;

    for (const u of state.units) {
      if (u.team === 'orange' && !u.alive) {
        u.respawnTimer = 9999;
      }
    }

    if (tut.revealedChars < tut.fullText.length) {
      this.charAccum += dt * 44;
      const prev = tut.revealedChars;
      const add = Math.floor(this.charAccum);
      if (add > 0) {
        this.charAccum -= add;
        tut.revealedChars = Math.min(tut.fullText.length, tut.revealedChars + add);
        if (Math.floor(tut.revealedChars / 3) > Math.floor(prev / 3)) {
          this.sound.playCommanderBlip();
        }
      }
    }

    if (tut.completed) return;

    const cyan = state.units.filter((u) => u.team === 'cyan' && u.alive);

    switch (tut.stepIndex) {
      case 0: {
        if (cyan.length === 3 && cyan.every((u) => u.selected)) {
          this.advance(state, 1);
        }
        break;
      }
      case 1: {
        const reached = cyan.some((u) => Math.hypot(u.x - 10.5, u.z - 4.5) <= 2.1);
        if (reached) {
          this.advance(state, 2);
        }
        break;
      }
      case 2: {
        const drone = state.units.find((u) => u.id === 'orange-scout');
        if (!drone || !drone.alive) {
          this.advance(state, 3);
        } else if (tut.beacon) {
          tut.beacon.x = drone.x;
          tut.beacon.z = drone.z;
        }
        break;
      }
      case 3: {
        const totalAbilities = cyan.reduce((acc, u) => acc + u.stats.abilitiesUsed, 0);
        if (totalAbilities > this.abilityCountStart) {
          this.advance(state, 4);
        }
        break;
      }
      case 4: {
        const flagCarried = state.flags.orange.status === 'carried';
        if (tut.beacon) {
          if (flagCarried) {
            tut.beacon.x = state.map.cyanFlagPos.x;
            tut.beacon.z = state.map.cyanFlagPos.z;
            tut.beacon.color = 0x00f6ff;
          } else {
            tut.beacon.x = state.flags.orange.x;
            tut.beacon.z = state.flags.orange.z;
            tut.beacon.color = 0xff9d24;
          }
        }
        if (state.scores.cyan > this.captureCountStart) {
          this.advance(state, 5);
        }
        break;
      }
      case 5: {
        const totalReturns = cyan.reduce((acc, u) => acc + u.stats.flagReturns, 0);
        if (totalReturns > this.returnCountStart) {
          this.advance(state, 6);
        } else if (state.flags.cyan.status === 'home') {
          state.flags.cyan.status = 'dropped';
          state.flags.cyan.x = 12.5;
          state.flags.cyan.z = 8.0;
          state.flags.cyan.y = getSurfaceHeight(state.map, 12.5, 8.0);
          state.flags.cyan.dropTimer = 12;
        }
        break;
      }
    }
  }

  private advance(state: MatchState, nextIdx: number): void {
    this.sound.playStepComplete();
    this.charAccum = 0;

    const cyan = state.units.filter((u) => u.team === 'cyan');

    if (nextIdx === 2) {
      const drone = state.units.find((u) => u.id === 'orange-scout');
      if (drone) {
        drone.alive = true;
        drone.hp = 95;
        drone.maxHp = 95;
        drone.x = 15.5;
        drone.z = 8.0;
        drone.y = getSurfaceHeight(state.map, 15.5, 8.0);
        drone.invulnTimer = 0;
        drone.stunTimer = 0;
        drone.path = [];
        drone.order = { type: 'idle', targetX: 15.5, targetZ: 8.0 };
      }
    } else if (nextIdx === 3) {
      this.abilityCountStart = cyan.reduce((acc, u) => acc + u.stats.abilitiesUsed, 0);
      cyan.forEach((u) => {
        u.abilityCooldown = 0;
      });
    } else if (nextIdx === 4) {
      this.captureCountStart = state.scores.cyan;
      state.units.forEach((u) => {
        u.carryingFlag = false;
      });
      state.flags.orange.status = 'home';
      state.flags.orange.carrierId = null;
      state.flags.orange.dropTimer = 0;
      state.flags.orange.x = state.map.orangeFlagPos.x;
      state.flags.orange.z = state.map.orangeFlagPos.z;
      state.flags.orange.y = getSurfaceHeight(state.map, state.flags.orange.x, state.flags.orange.z);
    } else if (nextIdx === 5) {
      this.returnCountStart = cyan.reduce((acc, u) => acc + u.stats.flagReturns, 0);
      state.flags.cyan.status = 'dropped';
      state.flags.cyan.carrierId = null;
      state.flags.cyan.x = 12.5;
      state.flags.cyan.z = 8.0;
      state.flags.cyan.y = getSurfaceHeight(state.map, 12.5, 8.0);
      state.flags.cyan.dropTimer = 12;
    }

    state.tutorial = this.buildStep(nextIdx);
  }
}
