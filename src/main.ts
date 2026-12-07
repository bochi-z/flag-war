import './style.css';
import { CLASS_SPECS, Difficulty, MapId } from './game/types';
import { MAP_LIST } from './game/maps';
import { SoundEngine } from './game/audio';
import { GameEngine } from './game/engine';
import { ArenaRenderer } from './game/renderer';

const viewport = document.getElementById('viewport')!;
const selBox = document.getElementById('selection-box')!;
const hudTop = document.getElementById('hud-top')!;
const hudBottom = document.getElementById('hud-bottom')!;
const eventBanner = document.getElementById('event-banner')!;
const overlayMenu = document.getElementById('overlay-menu')!;
const overlayGameover = document.getElementById('overlay-gameover')!;
const squadCardsEl = document.getElementById('squad-cards')!;
const mapPickerEl = document.getElementById('map-picker')!;
const diffPickerEl = document.getElementById('diff-picker')!;

const scoreCyanEl = document.getElementById('score-cyan')!;
const scoreOrangeEl = document.getElementById('score-orange')!;
const flagCyanEl = document.getElementById('flag-cyan')!;
const flagOrangeEl = document.getElementById('flag-orange')!;
const timerEl = document.getElementById('match-timer')!;
const hudMapNameEl = document.getElementById('hud-map-name')!;

const btnSfx = document.getElementById('btn-sfx')!;
const btnBgm = document.getElementById('btn-bgm')!;
const btnCam = document.getElementById('btn-cam')!;
const btnMenu = document.getElementById('btn-menu')!;
const btnStart = document.getElementById('btn-start')!;
const btnRematch = document.getElementById('btn-rematch')!;
const btnBackMenu = document.getElementById('btn-back-menu')!;

const resultTitleEl = document.getElementById('result-title')!;
const resultScoreEl = document.getElementById('result-score')!;
const resultStatsEl = document.getElementById('result-stats')!;

const sound = new SoundEngine();
const engine = new GameEngine(sound);
const renderer = new ArenaRenderer(viewport);

let selectedMapId: MapId = 'neon-bridges';
let selectedDifficulty: Difficulty = 'normal';
let shownGameover = false;

// ---- Build Map Picker Cards ----
function renderMapPicker(): void {
  mapPickerEl.innerHTML = '';
  for (const map of MAP_LIST) {
    const btn = document.createElement('button');
    btn.className = `map-option ${map.id === selectedMapId ? 'active' : ''}`;
    btn.innerHTML = `
      <div class="map-option-title">${map.name}</div>
      <div class="map-option-desc">${map.tagline}</div>
    `;
    btn.addEventListener('click', () => {
      selectedMapId = map.id;
      engine.setPreviewMap(map.id);
      renderMapPicker();
      sound.playSelect();
    });
    mapPickerEl.appendChild(btn);
  }
}
renderMapPicker();

// ---- Difficulty Buttons ----
diffPickerEl.querySelectorAll<HTMLButtonElement>('.diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const diff = btn.dataset.diff as Difficulty;
    selectedDifficulty = diff;
    diffPickerEl.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    sound.playSelect();
  });
});

// ---- Squad Command Cards (Bottom HUD) ----
const ABILITY_HOTKEYS = ['Z', 'X', 'C'];

function buildSquadCards(): void {
  squadCardsEl.innerHTML = '';
  const units = engine.getPlayerUnits();
  units.forEach((u, idx) => {
    const spec = CLASS_SPECS[u.unitClass];
    const card = document.createElement('div');
    card.className = 'unit-card';
    card.dataset.unitId = u.id;
    card.innerHTML = `
      <div class="unit-card-top">
        <div class="unit-name"><span class="unit-hotkey">[${idx + 1}]</span>${spec.shortName}</div>
        <div class="unit-tag" data-role="tag">${spec.roleTag}</div>
      </div>
      <div class="hp-track"><div class="hp-fill" data-role="hp"></div></div>
      <button class="ability-btn" data-role="ability" title="${spec.abilityDesc}">
        <span>[${ABILITY_HOTKEYS[idx]}] ${spec.abilityName}</span>
        <span data-role="cd">READY</span>
      </button>
    `;

    card.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-role="ability"]')) {
        engine.triggerSlotAbility(idx);
        return;
      }
      engine.selectUnitBySlot(idx, e.shiftKey);
    });

    squadCardsEl.appendChild(card);
  });
}

function startNewMatch(): void {
  shownGameover = false;
  engine.startMatch(selectedMapId, selectedDifficulty);
  renderer.resetCamera();
  hudMapNameEl.textContent = engine.state.map.name;
  buildSquadCards();
  overlayMenu.classList.add('hidden');
  overlayGameover.classList.add('hidden');
  hudTop.classList.remove('hidden');
  hudBottom.classList.remove('hidden');
}

function returnToMenu(): void {
  shownGameover = false;
  sound.stopMusic();
  engine.state = engine.createFreshState(selectedMapId, selectedDifficulty, 'menu');
  renderer.resetCamera();
  hudTop.classList.add('hidden');
  hudBottom.classList.add('hidden');
  eventBanner.classList.add('hidden');
  overlayGameover.classList.add('hidden');
  overlayMenu.classList.remove('hidden');
}

btnStart.addEventListener('click', startNewMatch);
btnRematch.addEventListener('click', startNewMatch);
btnBackMenu.addEventListener('click', returnToMenu);
btnMenu.addEventListener('click', returnToMenu);
btnCam.addEventListener('click', () => renderer.resetCamera());

btnSfx.addEventListener('click', () => {
  const on = sound.toggleSfx();
  btnSfx.textContent = on ? 'SFX ON' : 'SFX OFF';
  btnSfx.classList.toggle('active', on);
});

btnBgm.addEventListener('click', () => {
  const on = sound.toggleMusic();
  btnBgm.textContent = on ? 'BGM ON' : 'BGM OFF';
  btnBgm.classList.toggle('active', on);
});

// ---- RTS Mouse & Box-Select Controls ----
let dragSelecting = false;
let dragStartX = 0;
let dragStartY = 0;
let middlePanning = false;
let lastPanX = 0;
let lastPanY = 0;

viewport.addEventListener('contextmenu', (e) => e.preventDefault());

viewport.addEventListener('mousedown', (e) => {
  if (engine.state.phase !== 'playing') return;
  sound.unlock();

  if (e.button === 1) {
    middlePanning = true;
    lastPanX = e.clientX;
    lastPanY = e.clientY;
    return;
  }

  if (e.button === 0) {
    dragSelecting = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    selBox.style.left = `${dragStartX}px`;
    selBox.style.top = `${dragStartY}px`;
    selBox.style.width = '0px';
    selBox.style.height = '0px';
    return;
  }

  if (e.button === 2) {
    // Right-click: Focus-fire enemy unit if clicked, else move / flag order on ground
    const enemyHit = renderer.pickUnitAtScreen(engine.state, e.clientX, e.clientY, 'orange');
    if (enemyHit) {
      engine.commandSelectedAttack(enemyHit);
      return;
    }
    const ground = renderer.screenToGround(e.clientX, e.clientY);
    if (ground) {
      engine.commandSelectedMove(ground.x, ground.z);
    }
  }
});

window.addEventListener('mousemove', (e) => {
  if (middlePanning) {
    const dx = (e.clientX - lastPanX) * -0.032;
    const dz = (e.clientY - lastPanY) * -0.032;
    renderer.panCamera(dx, dz);
    lastPanX = e.clientX;
    lastPanY = e.clientY;
    return;
  }

  if (!dragSelecting) return;
  const dist = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
  if (dist > 6) {
    selBox.style.display = 'block';
    const left = Math.min(dragStartX, e.clientX);
    const top = Math.min(dragStartY, e.clientY);
    const width = Math.abs(e.clientX - dragStartX);
    const height = Math.abs(e.clientY - dragStartY);
    selBox.style.left = `${left}px`;
    selBox.style.top = `${top}px`;
    selBox.style.width = `${width}px`;
    selBox.style.height = `${height}px`;
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 1) {
    middlePanning = false;
    return;
  }

  if (e.button === 0 && dragSelecting) {
    dragSelecting = false;
    selBox.style.display = 'none';
    if (engine.state.phase !== 'playing') return;

    const dist = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
    if (dist > 8) {
      const ids = renderer.getFriendlyUnitsInBox(
        engine.state,
        dragStartX,
        dragStartY,
        e.clientX,
        e.clientY
      );
      if (ids.size > 0) {
        engine.selectUnitsByIds(ids);
      }
    } else {
      const picked = renderer.pickUnitAtScreen(engine.state, e.clientX, e.clientY, 'cyan');
      if (picked) {
        engine.selectUnitById(picked.id, e.shiftKey);
      }
    }
  }
});

viewport.addEventListener(
  'wheel',
  (e) => {
    if (engine.state.phase !== 'playing') return;
    e.preventDefault();
    renderer.zoomCamera(e.deltaY * 0.012);
  },
  { passive: false }
);

// ---- Keyboard Controls ----
const keysDown = new Set<string>();

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keysDown.add(k);

  if (engine.state.phase !== 'playing') return;

  if (k === '1') engine.selectUnitBySlot(0, e.shiftKey);
  else if (k === '2') engine.selectUnitBySlot(1, e.shiftKey);
  else if (k === '3') engine.selectUnitBySlot(2, e.shiftKey);
  else if (k === '4' || k === 'tab') {
    e.preventDefault();
    engine.selectAllPlayerUnits();
  } else if (k === ' ' || k === 'f') {
    e.preventDefault();
    engine.triggerSelectedAbilities();
  } else if (k === 'z') {
    engine.triggerSlotAbility(0);
  } else if (k === 'x') {
    engine.triggerSlotAbility(1);
  } else if (k === 'c') {
    engine.triggerSlotAbility(2);
  } else if (k === 'r') {
    renderer.resetCamera();
  }
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.key.toLowerCase());
});

// ---- HUD Sync ----
function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function updateHud(): void {
  const st = engine.state;
  if (st.phase === 'menu') return;

  scoreCyanEl.textContent = String(st.scores.cyan);
  scoreOrangeEl.textContent = String(st.scores.orange);

  if (st.suddenDeath) {
    timerEl.textContent = 'SUDDEN DEATH';
    timerEl.classList.add('sudden');
  } else {
    timerEl.textContent = formatTime(st.timeRemaining);
    timerEl.classList.remove('sudden');
  }

  // Flag status indicators
  const cf = st.flags.cyan;
  if (cf.status === 'home') {
    flagCyanEl.textContent = 'FLAG: HOME';
    flagCyanEl.className = 'flag-badge';
  } else if (cf.status === 'carried') {
    flagCyanEl.textContent = 'FLAG: STOLEN!';
    flagCyanEl.className = 'flag-badge warn';
  } else {
    flagCyanEl.textContent = `DROP: ${Math.ceil(cf.dropTimer)}s`;
    flagCyanEl.className = 'flag-badge warn';
  }

  const of = st.flags.orange;
  if (of.status === 'home') {
    flagOrangeEl.textContent = 'FLAG: HOME';
    flagOrangeEl.className = 'flag-badge';
  } else if (of.status === 'carried') {
    flagOrangeEl.textContent = 'CAPTURED!';
    flagOrangeEl.className = 'flag-badge good';
  } else {
    flagOrangeEl.textContent = `DROP: ${Math.ceil(of.dropTimer)}s`;
    flagOrangeEl.className = 'flag-badge good';
  }

  // Event banner
  if (st.banner) {
    eventBanner.textContent = st.banner.text;
    eventBanner.style.borderColor = st.banner.color;
    eventBanner.style.color = st.banner.color;
    eventBanner.classList.remove('hidden');
  } else {
    eventBanner.classList.add('hidden');
  }

  // Squad cards
  const cyanUnits = engine.getPlayerUnits();
  const cards = squadCardsEl.querySelectorAll<HTMLElement>('.unit-card');
  cyanUnits.forEach((u, idx) => {
    const card = cards[idx];
    if (!card) return;
    card.classList.toggle('selected', u.selected && u.alive);
    card.classList.toggle('dead', !u.alive);

    const hpBar = card.querySelector<HTMLElement>('[data-role="hp"]')!;
    const tag = card.querySelector<HTMLElement>('[data-role="tag"]')!;
    const abBtn = card.querySelector<HTMLButtonElement>('[data-role="ability"]')!;
    const cdEl = card.querySelector<HTMLElement>('[data-role="cd"]')!;

    if (!u.alive) {
      hpBar.style.width = `${Math.max(0, 100 - (u.respawnTimer / 5) * 100)}%`;
      tag.textContent = `RESPAWN ${u.respawnTimer.toFixed(1)}s`;
      tag.className = 'unit-tag';
      abBtn.disabled = true;
      cdEl.textContent = 'KO';
    } else {
      hpBar.style.width = `${Math.max(0, (u.hp / u.maxHp) * 100)}%`;
      if (u.carryingFlag) {
        tag.textContent = 'CARRIER';
        tag.className = 'unit-tag flag';
      } else if (u.stunTimer > 0) {
        tag.textContent = 'STUNNED';
        tag.className = 'unit-tag';
      } else {
        tag.textContent = CLASS_SPECS[u.unitClass].roleTag;
        tag.className = 'unit-tag';
      }

      const ready = u.abilityCooldown <= 0 && u.stunTimer <= 0;
      abBtn.disabled = !ready;
      cdEl.textContent = ready ? 'READY' : `${u.abilityCooldown.toFixed(1)}s`;
    }
  });

  // Game Over modal
  if (st.phase === 'gameover' && !shownGameover) {
    shownGameover = true;
    const won = st.winner === 'cyan';
    resultTitleEl.textContent = won ? 'VICTORY' : 'DEFEAT';
    resultTitleEl.className = `result-title ${won ? 'win' : 'lose'}`;
    resultScoreEl.textContent = `CYAN ${st.scores.cyan} — ${st.scores.orange} ORANGE`;
    resultStatsEl.innerHTML = st.units
      .map(
        (u) => `
      <div class="stat-row ${u.team}">
        <span><b>${u.team.toUpperCase()}</b> ${CLASS_SPECS[u.unitClass].name}</span>
        <span>CAPTURES: <b>${u.captures}</b> · KOs: <b>${u.kills}</b></span>
      </div>`
      )
      .join('');
    overlayGameover.classList.remove('hidden');
  }
}

// ---- Main Animation Loop ----
let lastTime = performance.now();

function handleResize(): void {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', handleResize);
handleResize();

function loop(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Smooth camera controls while playing
  if (engine.state.phase === 'playing') {
    const panSpd = 12 * dt;
    let panX = 0;
    let panZ = 0;
    if (keysDown.has('w') || keysDown.has('arrowup')) panZ -= panSpd;
    if (keysDown.has('s') || keysDown.has('arrowdown')) panZ += panSpd;
    if (keysDown.has('a') || keysDown.has('arrowleft')) panX -= panSpd;
    if (keysDown.has('d') || keysDown.has('arrowright')) panX += panSpd;
    if (panX !== 0 || panZ !== 0) renderer.panCamera(panX, panZ);

    if (keysDown.has('q')) renderer.orbitCamera(-1.1 * dt);
    if (keysDown.has('e')) renderer.orbitCamera(1.1 * dt);
  } else if (engine.state.phase === 'menu') {
    // Subtle scenic orbit on the start menu
    renderer.orbitCamera(Math.sin(engine.state.elapsed * 0.35) * 0.08 * dt);
  }

  engine.update(dt);
  renderer.syncAndRender(engine.state);
  updateHud();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
