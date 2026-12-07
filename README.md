# FLAG // WAR

A **3v3 HD-2D Tactical Commander Capture-the-Flag** game written entirely in TypeScript + Three.js, featuring 100% code-generated pixel sprites, sculpted 3D sci-fi arenas with signature landmarks, crisp tactical VFX, an interactive **Commander VEX Boot Camp** tutorial, live **Round Statistics**, and layered Web Audio API SFX & adaptive synth music.

## Highlights

- **Tactical Cyber-Command UI**: Asymmetric slanted obsidian HUD over a live 3D arena preview, procedural pixel unit portraits, and crisp 3D-projected floating combat popups (`-34`, `HI-GND`, `SHIELD`, `STUNNED!`, `KO!`).
- **Commander VEX Boot Camp Tutorial**: Dedicated interactive 6-step training range where animated pixel Commander VEX teaches squad selection, high-ground deployment, focus-fire, class abilities, flag capture, and dropped-flag recovery.
- **3 Signature Symmetric 3D Arenas** (+ Boot Camp Deck):
  - **Neon Bridges** — Twin plasma chasms, under-bridge energy conduits, floating chasm buoys, and floodlight pylons.
  - **Reactor Core** — Multi-tier fusion citadel with a rotating holographic energy core and containment rings.
  - **Canyon Deck** — Sunken central trench under twin overhead industrial crane gantries and rotating radar towers.
  - **Reactive Atmosphere** — Corner alarm pylons and arena accent lighting dynamically pulse when a flag is stolen or in Sudden Death.
- **Live Round Statistics (`Hold TAB`)**: Full 6-unit combat telemetry (Captures, Returns, KOs, Deaths, Damage Dealt, Damage Shielded, Abilities Used), auto-calculated MVP badge, and chronological Flag Event Log.

## Controls

| Input | Action |
| --- | --- |
| `Q` | Select all 3 squad units |
| `Left Click` / `Box Drag` / `1` `2` `3` | Select individual unit(s) (`Shift` to add) |
| `Right Click` | Move, focus-fire enemy, or grab/return flag |
| `Space` or `F` (or `Z` / `X` / `C`) | Trigger active tactical ability |
| `Hold TAB` | View live Round Statistics & Flag Event Log |
| `W A S D` / `Arrow Keys` / `Middle Drag` | Pan camera |
| `<` / `>` (`,` / `.`) · `E` · `R` · `Scroll` | Orbit · Cycle Preset Angle · Reset · Zoom |

## Architecture

```
src/
├── main.ts             # Entry point, RTS input, HUD, Hold-TAB stats & popups
├── style.css           # Tactical Cyber-Command UI styling
└── game/
    ├── types.ts        # Core types, stats, popups, markers & tutorial state
    ├── maps.ts         # 3 competitive arenas + Boot Camp deck & A* pathing
    ├── sprites.ts      # Procedural pixel sprites, portraits & 3D tile textures
    ├── audio.ts        # Layered noise/synth SFX, radio blips & adaptive BGM
    ├── tutorial.ts     # 6-step Commander VEX interactive Boot Camp director
    ├── ai.ts           # Adaptive enemy commander AI (Recruit / Veteran / Apex)
    ├── engine.ts       # Real-time CTF simulation, combat, stats & abilities
    └── renderer.ts     # HD-2D Three.js renderer, landmarks, beacons & VFX
```

## Development

```bash
npm install
npm run dev
npm run build
```