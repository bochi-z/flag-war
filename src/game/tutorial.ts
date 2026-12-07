import type { MatchState, TutorialState } from './types';
import { getSurfaceHeight } from './maps';
import type { SoundEngine } from './audio';

interface StepDef {
  title: string;
  text: string;
  objectiveHint: string;
  beacon: TutorialState['beacon'];
}

const STEPS: StepDef[] = [
  {
    title: 'STEP 01 // SQUAD LINK',
    text: 'Welcome to FLAG WAR, Commander! I am CMDR. VEX. First, link up your entire 3-unit fireteam — press [Q] to select all units at once, or drag a selection box over them.',
    objectiveHint: 'Press [Q] (or drag-box) to select all 3 Cyan units',
    beacon: null,
  },
  {
    title: 'STEP 02 // HIGH GROUND',
    text: 'Good! Elevation wins firefights — high ground ignores low cover and adds +12% damage. Right-click the glowing cyan beacon atop the northern ramp platform to deploy your squad.',
    objectiveHint: 'Right-click the glowing platform beacon to move your squad',
    beacon: { x: 10.5, z: 4.5, radius: 1.5, color: 0x00f6ff, label: 'DEPLOY HERE' },
  },
  {
    title: 'STEP 03 // FOCUS FIRE',
    text: 'Hostile training drone detected in midfield! Your units auto-fire nearby threats, but Right-Clicking an enemy focuses the entire squad on them. Eliminate the Orange drone!',
    objectiveHint: 'Right-click the Orange Training Drone to focus-fire and KO it',
    beacon: { x: 15.5, z: 8.0, radius: 1.3, color: 0xff5533, label: 'TARGET DRONE' },
  },
  {
    title: 'STEP 04 // TACTICAL ABILITIES',
    text: 'Clean takedown! Every class packs an active skill: Heavy [Z] Aegis Bash, Sniper [X] Rail Snipe, and Scout [C] Jet Dash. Press [SPACE] or [F] (or Z/X/C) to fire a tactical ability!',
    objectiveHint: 'Trigger any unit ability using [Space], [F], or [Z / X / C]',
    beacon: null,
  },
  {
    title: 'STEP 05 // CAPTURE THE FLAG',
    text: 'Time for the main objective! Right-click the Orange Flag across the bridge to grab it. Watch the carrier beam — carriers move 15% slower, so escort them back to the Cyan Base Portal!',
    objectiveHint: 'Grab the Orange Flag and bring it back to your Cyan Base Portal',
    beacon: { x: 22.5, z: 8.0, radius: 1.4, color: 0xff9d24, label: 'ORANGE FLAG' },
  },
  {
    title: 'STEP 06 // FLAG RECOVERY',
    text: 'Alert! Simulated raid dropped our Cyan Flag in midfield! Dropped flags auto-return in 12s, or touch it with any Cyan unit to return it INSTANTLY. Move a unit onto our dropped flag!',
    objectiveHint: 'Move any Cyan unit onto the dropped Cyan Flag to instant-return it',
    beacon: { x: 12.5, z: 8.0, radius: 1.4, color: 0x00f6ff, label: 'RETURN FLAG' },
  },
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
    // Deselect all initially except Heavy so step 1 (press Q to select all) feels clear!
    state.units.forEach((u) => {
      if (u.team === 'cyan') {
        u.selected = u.slotIndex === 0;
      } else {
        // Hide orange units until training drone spawns in step 3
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

  private buildStep(idx: number): TutorialState {
    if (idx >= STEPS.length) {
      return {
        active: true,
        stepIndex: STEPS.length,
        totalSteps: STEPS.length,
        title: 'BOOT CAMP COMPLETE // CERTIFIED',
        speaker: 'CMDR. VEX',
        fullText:
          'Outstanding work, Commander! Remember: Hold [TAB] anytime for live Round Statistics, use [Q] to rally your squad, and [< / >] or [E] to angle the camera. Ready for a real 3v3 battle!',
        revealedChars: 0,
        objectiveHint: 'Training complete — deploy into a live 3v3 match!',
        completed: true,
        beacon: null,
      };
    }

    const s = STEPS[idx];
    return {
      active: true,
      stepIndex: idx,
      totalSteps: STEPS.length,
      title: s.title,
      speaker: 'CMDR. VEX',
      fullText: s.text,
      revealedChars: 0,
      objectiveHint: s.objectiveHint,
      completed: false,
      beacon: s.beacon ? { ...s.beacon } : null,
    };
  }

  public update(state: MatchState, dt: number): void {
    const tut = state.tutorial;
    if (!tut || !tut.active) return;

    // Keep training enemies suppressed from auto-respawning unless spawned by step 3
    for (const u of state.units) {
      if (u.team === 'orange' && !u.alive) {
        u.respawnTimer = 9999;
      }
    }

    // Typewriter reveal + Commander radio voice blips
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
        // All 3 cyan units selected
        if (cyan.length === 3 && cyan.every((u) => u.selected)) {
          this.advance(state, 1);
        }
        break;
      }
      case 1: {
        // Any cyan unit reached the high-ground platform beacon
        const reached = cyan.some((u) => Math.hypot(u.x - 10.5, u.z - 4.5) <= 2.1);
        if (reached) {
          this.advance(state, 2);
        }
        break;
      }
      case 2: {
        // Training drone neutralized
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
        // Triggered any active ability
        const totalAbilities = cyan.reduce((acc, u) => acc + u.stats.abilitiesUsed, 0);
        if (totalAbilities > this.abilityCountStart) {
          this.advance(state, 4);
        }
        break;
      }
      case 4: {
        // Captured Orange flag at Cyan base
        const carrier = cyan.find((u) => u.carryingFlag);
        if (carrier && tut.beacon) {
          tut.beacon.x = state.map.cyanFlagPos.x;
          tut.beacon.z = state.map.cyanFlagPos.z;
          tut.beacon.color = 0x00f6ff;
          tut.beacon.label = 'RETURN TO BASE';
        }
        if (state.scores.cyan > this.captureCountStart) {
          this.advance(state, 5);
        }
        break;
      }
      case 5: {
        // Touched and returned the dropped Cyan flag
        const totalReturns = cyan.reduce((acc, u) => acc + u.stats.flagReturns, 0);
        if (totalReturns > this.returnCountStart) {
          this.advance(state, 6);
        } else if (state.flags.cyan.status === 'home') {
          // If auto-timer returned it before player touched it, re-drop it cleanly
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
      // Spawn a single low-HP training drone in midfield (fires slow harmless shots)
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
      // Ensure orange flag is fresh at home
      state.flags.orange.status = 'home';
      state.flags.orange.carrierId = null;
      state.flags.orange.x = state.map.orangeFlagPos.x;
      state.flags.orange.z = state.map.orangeFlagPos.z;
      state.flags.orange.y = getSurfaceHeight(state.map, state.flags.orange.x, state.flags.orange.z);
    } else if (nextIdx === 5) {
      this.returnCountStart = cyan.reduce((acc, u) => acc + u.stats.flagReturns, 0);
      // Drop Cyan flag at midfield for recovery drill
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
