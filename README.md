# FLAG WAR

A **3v3 HD-2D Tactical Commander Capture-the-Flag** game written entirely in TypeScript + Three.js, with 100% code-generated pixel sprites, 3D pixel-textured sci-fi arenas, dynamic lighting, and Web Audio API synthesized sound effects and chiptune music.

## Gameplay

- **3v3 Tactical Commander (Real-Time RTS-lite)**: Command your Cyan squad (**Heavy**, **Sniper**, **Scout**) against an adaptive Orange AI commander.
- **Capture-the-Flag Rules**:
  - **3-minute match** — most captures wins (ties enter **Sudden Death**, next capture wins).
  - Score anytime by bringing the enemy flag back to your home base pad.
  - Flag carriers move **15% slower** and project a tall glowing vertical beacon.
  - Dropped flags stay on the field — teammates can pick them up, defenders return them on touch, or they auto-return after **12 seconds**.
- **3 Selectable Symmetric 3D Arenas**:
  - **Neon Bridges** — Twin plasma chasms with 3 elevated energy crossings.
  - **Reactor Core** — Multi-tier central citadel with 4 assault ramps.
  - **Canyon Deck** — Sunken mid-trench flanked by high sniper catwalks.

## Controls

| Input | Action |
| --- | --- |
| `Left Click` / `Box Drag` / `1` `2` `3` / `Tab` | Select unit(s) (`Shift` to add) |
| `Right Click` | Move, focus-fire enemy, or grab/return flag |
| `Space` or `F` (or `Z` / `X` / `C`) | Trigger active tactical ability |
| `W A S D` / `Arrow Keys` / `Middle Drag` | Pan camera |
| `Mouse Wheel` / `Q` `E` / `R` | Zoom / Orbit / Reset camera |

## Architecture

Everything (pixel art sprites, 3D tile textures, arenas, pathfinding, AI, audio) is generated cleanly in code:

```
src/
├── main.ts             # Entry point, RTS input, HUD & overlays
├── style.css           # Retro sci-fi tactical UI
└── game/
    ├── types.ts        # Core types, class stats, match constants
    ├── maps.ts         # 3 symmetric 3D arenas, elevation, LOS & A* pathing
    ├── sprites.ts      # Procedural pixel-art sprite sheets & 3D tile textures
    ├── audio.ts        # Procedural Web Audio SFX & chiptune synth soundtrack
    ├── ai.ts           # Adaptive enemy commander AI (Easy / Normal / Hard)
    ├── engine.ts       # Real-time CTF simulation, combat & active abilities
    └── renderer.ts     # HD-2D Three.js WebGL renderer, lighting & picking
```

## Development

```bash
npm install
npm run dev
npm run build
```