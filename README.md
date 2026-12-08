# FLAG // WAR

A **3v3 HD-2D Tactical Commander Capture-the-Flag** game written entirely in TypeScript + Three.js, featuring 100% code-generated pixel sprites, sculpted 3D sci-fi arenas with signature landmarks, crisp tactical VFX, an interactive **Commander VEX Boot Camp** tutorial, live **Round Statistics**, and layered Web Audio API SFX & adaptive synth music.

## Highlights

- **Bilingual English & 简体中文 Support**: Auto-detects browser language with a one-click `EN / 中文` toggle across the entire game, HUD, Round Statistics, and Commander VEX Boot Camp.
- **Split MOBA/RTS Control HUD**: Compact bottom-left Squad Roster (`[Q] ALL` + `[1/2/3]`), bottom-center Active Ability Bar (cooldown sweep tiles + hover tooltips) with Quick Tactical Orders (`RAID FLAG`, `DEFEND`, `HOLD [H]`), and a collapsible `[?]` Controls Cheatsheet.
- **24×24 5-State Pixel Units & Skill VFX**: Handcrafted procedural 24×24 sprites with `idle`, 4-frame `run`, `attack`, `skill`, and `stun` animations, hexagonal Aegis shield dome, twin-layer piercing Rail Snipe beam, and Jet-Scout holographic dash afterimages.
- **Terrain-Hugging 3D Path Visualizer**: Animated flowing glowing cyan Move chevrons & destination rings plus pulsing red Attack lock-on trajectories.
- **Commander VEX Boot Camp Tutorial**: Dedicated interactive 6-step training range where animated pixel Commander VEX teaches squad selection, high-ground deployment, focus-fire, class abilities, flag capture, and dropped-flag recovery.
- **3 Signature Symmetric 3D Arenas** (+ Boot Camp Deck) with reactive stolen-flag alarm lighting.
- **Live Round Statistics (`Hold TAB`)**: Full 6-unit combat telemetry (Captures, Returns, KOs, Deaths, Damage Dealt, Damage Shielded, Abilities Used), MVP badge, and chronological Flag Event Log.

## Controls

| Input | Action |
| --- | --- |
| `Q` | Select all 3 squad units |
| `Left Click` / `Box Drag` / `1` `2` `3` | Select individual unit(s) (`Shift` to add) |
| `Right Click` | Move, focus-fire enemy, or grab/return flag |
| `Space` or `F` (or `Z` / `X` / `C`) | Trigger active tactical ability |
| `H` | Hold current position |
| `Hold TAB` | View live Round Statistics & Flag Event Log |
| `W A S D` / `Arrow Keys` / `Middle Drag` | Pan camera |
| `<` / `>` (`,` / `.`) · `Scroll` · `R` | Orbit · Zoom · Reset camera |

## Architecture

```
src/
├── main.ts             # Entry point, RTS input, HUD, Hold-TAB stats & popups
├── style.css           # Tactical Cyber-Command UI styling
└── game/
    ├── types.ts        # Core types, constants, stats, popups & tutorial state
    ├── i18n.ts         # Bilingual EN / 简体中文 dictionary & persistence
    ├── maps.ts         # 3 competitive arenas + Boot Camp deck & A* pathing
    ├── sprites.ts      # Procedural pixel sprites, portraits & 3D tile textures
    ├── audio.ts        # Layered noise/synth SFX, radio blips & adaptive BGM
    ├── tutorial.ts     # 6-step Commander VEX interactive Boot Camp director
    ├── ai.ts           # Enemy commander AI with difficulty-based response timing
    ├── engine.ts       # Real-time CTF simulation, combat, stats & abilities
    └── renderer.ts     # HD-2D Three.js renderer, landmarks, beacons & VFX
tests/
├── ts-loader.mjs       # Node 22 native TS resolver & headless stubs
├── ai.test.ts          # AI difficulty response-time & event-reaction tests
└── core.test.ts        # Maps, elevation physics, abilities & simulation tests
HANDOFF.md              # Project architecture, conventions & handoff notes
```

## Development

```bash
npm install
npm run dev
npm test
npm run build
```