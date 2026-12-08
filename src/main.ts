import './style.css';
import {
  type Difficulty,
  HEAVY_SHIELD_MAX,
  type MapId,
  type Team,
  UNIT_RESPAWN_TIME,
  type UnitClass,
} from './game/types';
import { MAP_LIST } from './game/maps';
import {
  renderCommanderPortraitDataUrl,
  renderSkillIconDataUrl,
  renderUnitPortraitDataUrl,
} from './game/sprites';
import { i18n } from './game/i18n';
import { SoundEngine } from './game/audio';
import { GameEngine } from './game/engine';
import { ArenaRenderer } from './game/renderer';

const viewport = document.getElementById('viewport')!;
const popupLayer = document.getElementById('popup-layer')!;
const selBox = document.getElementById('selection-box')!;
const hudTop = document.getElementById('hud-top')!;
const hudRoster = document.getElementById('hud-roster')!;
const hudCommandBar = document.getElementById('hud-command-bar')!;
const skillTooltip = document.getElementById('skill-tooltip')!;
const helpPopover = document.getElementById('help-popover')!;
const helpRowsEl = document.getElementById('help-rows')!;
const eventBanner = document.getElementById('event-banner')!;
const bannerMain = document.getElementById('banner-main')!;
const bannerSub = document.getElementById('banner-sub')!;

const overlayMenu = document.getElementById('overlay-menu')!;
const overlayStats = document.getElementById('overlay-stats')!;
const overlayGameover = document.getElementById('overlay-gameover')!;

const tutorialPanel = document.getElementById('tutorial-panel')!;
const tutStepTitle = document.getElementById('tut-step-title')!;
const tutPips = document.getElementById('tut-pips')!;
const cmdrAvatar = document.getElementById('cmdr-avatar') as HTMLImageElement;
const cmdrWave = document.getElementById('cmdr-wave')!;
const tutText = document.getElementById('tut-text')!;
const tutObjective = document.getElementById('tut-objective')!;
const btnTutDeploy = document.getElementById('btn-tut-deploy')!;
const btnTutSkip = document.getElementById('btn-tut-skip')!;

const rosterListEl = document.getElementById('squad-roster-list')!;
const skillSlotsEl = document.getElementById('skill-slots')!;
const mapPickerEl = document.getElementById('map-picker')!;
const diffPickerEl = document.getElementById('diff-picker')!;
const previewSectorName = document.getElementById('preview-sector-name')!;
const previewSectorTag = document.getElementById('preview-sector-tag')!;
const menuCmdrIcon = document.getElementById('menu-cmdr-icon') as HTMLImageElement;

const scoreCyanEl = document.getElementById('score-cyan')!;
const scoreOrangeEl = document.getElementById('score-orange')!;
const flagCyanEl = document.getElementById('flag-cyan')!;
const flagOrangeEl = document.getElementById('flag-orange')!;
const timerEl = document.getElementById('match-timer')!;
const hudMapNameEl = document.getElementById('hud-map-name')!;

const statsHeadline = document.getElementById('stats-headline')!;
const statsMapBadge = document.getElementById('stats-map-badge')!;
const statsClockBadge = document.getElementById('stats-clock-badge')!;
const statsTheadRow = document.getElementById('stats-thead-row')!;
const statsTbody = document.getElementById('stats-tbody')!;
const statsTimeline = document.getElementById('stats-timeline')!;

const gameoverTheadRow = document.getElementById('gameover-thead-row')!;
const gameoverTbody = document.getElementById('gameover-tbody')!;
const gameoverTimeline = document.getElementById('gameover-timeline')!;
const resultTitleEl = document.getElementById('result-title')!;
const resultScoreEl = document.getElementById('result-score')!;

const btnLangMenu = document.getElementById('btn-lang-menu')!;
const btnLangHud = document.getElementById('btn-lang-hud')!;
const btnSfx = document.getElementById('btn-sfx')!;
const btnBgm = document.getElementById('btn-bgm')!;
const btnHelp = document.getElementById('btn-help')!;
const btnHelpClose = document.getElementById('btn-help-close')!;
const btnMenu = document.getElementById('btn-menu')!;
const btnStart = document.getElementById('btn-start')!;
const btnTutorial = document.getElementById('btn-tutorial')!;
const btnSelectAll = document.getElementById('btn-select-all')!;
const btnOrderRaid = document.getElementById('btn-order-raid')!;
const btnOrderDefend = document.getElementById('btn-order-defend')!;
const btnOrderHold = document.getElementById('btn-order-hold')!;
const btnRematch = document.getElementById('btn-rematch')!;
const btnBackMenu = document.getElementById('btn-back-menu')!;

const sound = new SoundEngine();
const engine = new GameEngine(sound);
const renderer = new ArenaRenderer(viewport);

const portraitUrls: Record<Team, Record<UnitClass, string>> = {
  cyan: {
    heavy: renderUnitPortraitDataUrl('cyan', 'heavy'),
    sniper: renderUnitPortraitDataUrl('cyan', 'sniper'),
    scout: renderUnitPortraitDataUrl('cyan', 'scout'),
  },
  orange: {
    heavy: renderUnitPortraitDataUrl('orange', 'heavy'),
    sniper: renderUnitPortraitDataUrl('orange', 'sniper'),
    scout: renderUnitPortraitDataUrl('orange', 'scout'),
  },
};
const skillIconUrls: Record<UnitClass, string> = {
  heavy: renderSkillIconDataUrl('heavy'),
  sniper: renderSkillIconDataUrl('sniper'),
  scout: renderSkillIconDataUrl('scout'),
};
const cmdrIdleUrl = renderCommanderPortraitDataUrl(false);
const cmdrTalkUrl = renderCommanderPortraitDataUrl(true);
menuCmdrIcon.src = cmdrIdleUrl;
cmdrAvatar.src = cmdrIdleUrl;

let selectedMapId: MapId = 'neon-bridges';
let selectedDifficulty: Difficulty = 'normal';
let shownGameover = false;
let tabHeld = false;
let lastStatsRenderMs = 0;
let lastTutPipKey = '';
let lastCmdrAvatarTalk = false;

const ABILITY_HOTKEYS = ['Z', 'X', 'C'];

function isDifficulty(val: string | undefined): val is Difficulty {
  return val === 'easy' || val === 'normal' || val === 'hard';
}

function hideSkillTooltip(): void {
  skillTooltip.classList.add('hidden');
}

function showSkillTooltip(text: string): void {
  skillTooltip.textContent = text;
  skillTooltip.classList.remove('hidden');
}

function makeEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

// ---- Apply Translations Across All Static & Dynamic Chrome ----
function setText(id: string, value: string): void {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function buildTableHeader(rowEl: HTMLElement, cols: string[]): void {
  const frag = document.createDocumentFragment();
  for (const col of cols) {
    frag.appendChild(makeEl('th', undefined, col));
  }
  rowEl.replaceChildren(frag);
}

function renderGameoverOverlay(): void {
  const st = engine.state;
  const t = i18n.t();
  const won = st.winner === 'cyan';
  resultTitleEl.textContent = won ? t.victory : t.defeat;
  resultTitleEl.className = `result-title ${won ? 'win' : 'lose'}`;
  resultScoreEl.textContent = `${t.cyanSquad} ${st.scores.cyan} — ${st.scores.orange} ${t.orangeCorp}`;
  renderStatsTable(gameoverTbody, gameoverTimeline);
}

function applyTranslations(): void {
  const t = i18n.t();
  document.documentElement.lang = i18n.getLang() === 'zh' ? 'zh-CN' : 'en';

  btnLangMenu.textContent = t.langLabel;
  btnLangHud.textContent = t.langLabel;

  setText('lbl-menu-eyebrow', t.eyebrow);
  setText('lbl-brand-copy', t.brandCopy);
  setText('lbl-select-arena', t.selectArena);
  setText('lbl-rival-ai', t.rivalAi);
  btnStart.textContent = t.deployMatch;
  setText('lbl-bootcamp-title', t.bootCampTitle);
  setText('lbl-bootcamp-sub', t.bootCampSub);
  setText('lbl-live-preview', t.livePreview);

  const curMapMeta = t.maps[selectedMapId];
  previewSectorName.textContent = curMapMeta.name;
  previewSectorTag.textContent = curMapMeta.biome;

  setText('lbl-unit01', t.unit01);
  setText('lbl-cyan-squad', t.cyanSquad);
  setText('lbl-hostile-ai', t.hostileAi);
  setText('lbl-orange-corp', t.orangeCorp);
  setText('lbl-hold-tab', t.holdTabStats);

  btnSfx.textContent = sound.isSfxMuted() ? t.sfxOff : t.sfxOn;
  btnBgm.textContent = sound.isMusicEnabled() ? t.bgmOn : t.bgmOff;
  btnHelp.textContent = t.helpBtn;
  btnMenu.textContent = t.exitBtn;

  setText('lbl-roster-title', t.squadRoster);
  setText('lbl-all-squad', t.allSquad);
  setText('lbl-active-skills', t.activeSkills);
  setText('lbl-quick-orders', t.quickOrders);
  setText('lbl-order-raid', t.orderRaid);
  setText('lbl-order-defend', t.orderDefend);
  setText('lbl-order-hold', t.orderHold);

  setText('lbl-stats-eyebrow', t.statsEyebrow);
  setText('lbl-flag-event-log', t.flagEventLog);
  setText('lbl-match-flag-log', t.matchFlagLog);
  setText('result-eyebrow', t.opComplete);
  btnRematch.textContent = t.rematch;
  btnBackMenu.textContent = t.arenaSelect;

  setText('lbl-cmdr-name', t.cmdrName);
  btnTutDeploy.textContent = t.deployToMatch;

  // Table headers (DOM-safe)
  const cols = [
    t.colOperative,
    t.colCap,
    t.colRet,
    t.colKo,
    t.colDeaths,
    t.colDmg,
    t.colShielded,
    t.colSkills,
  ];
  buildTableHeader(statsTheadRow, cols);
  buildTableHeader(gameoverTheadRow, cols);

  // Difficulty buttons
  diffPickerEl.querySelectorAll<HTMLButtonElement>('.diff-btn').forEach((btn) => {
    const d = btn.dataset.diff;
    if (isDifficulty(d)) {
      btn.textContent = t.diffNames[d];
    }
  });

  // Controls Cheatsheet popover (DOM-safe)
  setText('lbl-help-title', t.helpTitle);
  const helpFrag = document.createDocumentFragment();
  for (const [k, d] of t.helpRows) {
    const row = makeEl('div', 'help-row');
    row.appendChild(makeEl('span', 'help-key', k));
    row.appendChild(makeEl('span', 'help-desc', d));
    helpFrag.appendChild(row);
  }
  helpRowsEl.replaceChildren(helpFrag);

  renderMapPicker();
  if (engine.state.phase !== 'menu') {
    hudMapNameEl.textContent = t.maps[engine.state.map.id].name;
    buildControlHud();
  }
  if (engine.state.phase === 'gameover' && shownGameover) {
    renderGameoverOverlay();
  }
  lastStatsRenderMs = 0;
  engine.refreshTutorialLanguage();
}

// ---- Map Picker ----
function renderMapPicker(): void {
  const t = i18n.t();
  const frag = document.createDocumentFragment();
  for (const map of MAP_LIST) {
    const active = map.id === selectedMapId;
    const meta = t.maps[map.id];
    const btn = makeEl('button', `arena-card ${active ? 'active' : ''}`);
    const top = makeEl('div', 'arena-top');
    top.appendChild(makeEl('span', 'arena-name', meta.name));
    top.appendChild(makeEl('span', 'arena-biome', meta.biome));
    btn.appendChild(top);
    btn.appendChild(makeEl('div', 'arena-desc', meta.tagline));
    btn.addEventListener('click', () => {
      selectedMapId = map.id;
      engine.setPreviewMap(map.id);
      const m = i18n.t().maps[map.id];
      previewSectorName.textContent = m.name;
      previewSectorTag.textContent = m.biome;
      renderMapPicker();
      sound.playSelect();
    });
    frag.appendChild(btn);
  }
  mapPickerEl.replaceChildren(frag);
}

diffPickerEl.querySelectorAll<HTMLButtonElement>('.diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const d = btn.dataset.diff;
    if (!isDifficulty(d)) return;
    selectedDifficulty = d;
    diffPickerEl.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    sound.playSelect();
  });
});

// ---- Build Rewritten Split Control HUD (Bottom-Left Roster + Bottom-Center Active Skill Bar) ----
function buildControlHud(): void {
  const t = i18n.t();
  const units = engine.getPlayerUnits();
  hideSkillTooltip();

  // Bottom-Left Roster Strips (DOM-safe)
  const rosterFrag = document.createDocumentFragment();
  units.forEach((u, idx) => {
    const cls = t.classes[u.unitClass];
    const item = makeEl('div', 'roster-item');
    item.dataset.unitId = u.id;

    const img = makeEl('img', 'roster-avatar pixel-art');
    img.src = portraitUrls.cyan[u.unitClass];
    img.alt = cls.short;

    const meta = makeEl('div', 'roster-meta');
    const top = makeEl('div', 'roster-top');
    const nameSpan = document.createElement('span');
    nameSpan.appendChild(makeEl('span', 'roster-key', `[${idx + 1}]`));
    nameSpan.appendChild(document.createTextNode(cls.short));
    const tag = makeEl('span', 'roster-tag', cls.role);
    tag.dataset.role = 'tag';
    top.append(nameSpan, tag);

    const bars = makeEl('div', 'roster-bars');
    const hpTrack = makeEl('div', 'hp-track');
    const hpFill = makeEl('div', 'hp-fill');
    hpFill.dataset.role = 'hp';
    hpTrack.appendChild(hpFill);

    const shieldTrack = makeEl('div', 'shield-track');
    const shieldFill = makeEl('div', 'shield-fill');
    shieldFill.dataset.role = 'shield';
    shieldTrack.appendChild(shieldFill);

    bars.append(hpTrack, shieldTrack);
    meta.append(top, bars);
    item.append(img, meta);

    item.addEventListener('click', (e) => {
      engine.selectUnitBySlot(idx, e.shiftKey);
    });
    rosterFrag.appendChild(item);
  });
  rosterListEl.replaceChildren(rosterFrag);

  // Bottom-Center Active Skill Tiles with Cooldown Sweeps & Floating Tooltips (DOM-safe)
  const skillFrag = document.createDocumentFragment();
  units.forEach((u, idx) => {
    const cls = t.classes[u.unitClass];
    const tooltipText = `${cls.name} — ${cls.ability}: ${cls.desc}`;
    const btn = makeEl('button', 'skill-tile');
    btn.dataset.slot = String(idx);

    const sweep = makeEl('div', 'skill-cd-sweep');
    sweep.dataset.role = 'sweep';
    sweep.style.height = '0%';

    const topRow = makeEl('div', 'skill-top-row');
    const icon = makeEl('img', 'skill-icon pixel-art');
    icon.src = skillIconUrls[u.unitClass];
    icon.alt = '';
    const keyBadge = makeEl('span', 'skill-key', ABILITY_HOTKEYS[idx] ?? '');
    topRow.append(icon, keyBadge);

    const botRow = makeEl('div', 'skill-bottom-row');
    const nameEl = makeEl('span', 'skill-name', cls.ability);
    const cdEl = makeEl('span', 'skill-cd-txt', t.ready);
    cdEl.dataset.role = 'cd';
    botRow.append(nameEl, cdEl);

    btn.append(sweep, topRow, botRow);

    btn.addEventListener('mouseenter', () => showSkillTooltip(tooltipText));
    btn.addEventListener('mouseleave', hideSkillTooltip);
    btn.addEventListener('focus', () => showSkillTooltip(tooltipText));
    btn.addEventListener('blur', hideSkillTooltip);
    btn.addEventListener('click', () => {
      engine.triggerSlotAbility(idx);
      btn.blur();
    });
    skillFrag.appendChild(btn);
  });
  skillSlotsEl.replaceChildren(skillFrag);
}

function showInGameChrome(): void {
  const t = i18n.t();
  overlayMenu.classList.add('hidden');
  overlayGameover.classList.add('hidden');
  overlayStats.classList.add('hidden');
  helpPopover.classList.add('hidden');
  btnHelp.classList.remove('active');
  hideSkillTooltip();
  hudTop.classList.remove('hidden');
  hudRoster.classList.remove('hidden');
  hudCommandBar.classList.remove('hidden');
  hudMapNameEl.textContent = t.maps[engine.state.map.id].name;
  buildControlHud();
}

function startNewMatch(): void {
  shownGameover = false;
  lastTutPipKey = '';
  lastStatsRenderMs = 0;
  resetInputState();
  engine.startMatch(selectedMapId, selectedDifficulty);
  renderer.resetCamera();
  tutorialPanel.classList.add('hidden');
  showInGameChrome();
}

function startBootCamp(): void {
  shownGameover = false;
  lastTutPipKey = '';
  lastStatsRenderMs = 0;
  resetInputState();
  engine.startTutorial();
  renderer.resetCamera();
  tutorialPanel.classList.remove('hidden');
  showInGameChrome();
}

function returnToMenu(): void {
  shownGameover = false;
  lastTutPipKey = '';
  lastStatsRenderMs = 0;
  resetInputState();
  sound.stopMusic();
  sound.setIntensity(false);
  engine.state = engine.createFreshState(selectedMapId, selectedDifficulty, 'menu');
  renderer.resetCamera();
  hudTop.classList.add('hidden');
  hudRoster.classList.add('hidden');
  hudCommandBar.classList.add('hidden');
  helpPopover.classList.add('hidden');
  btnHelp.classList.remove('active');
  hideSkillTooltip();
  tutorialPanel.classList.add('hidden');
  eventBanner.classList.add('hidden');
  overlayStats.classList.add('hidden');
  overlayGameover.classList.add('hidden');
  overlayMenu.classList.remove('hidden');
}

btnStart.addEventListener('click', startNewMatch);
btnTutorial.addEventListener('click', startBootCamp);
btnTutDeploy.addEventListener('click', startNewMatch);
btnTutSkip.addEventListener('click', returnToMenu);
btnRematch.addEventListener('click', startNewMatch);
btnBackMenu.addEventListener('click', returnToMenu);
btnMenu.addEventListener('click', returnToMenu);

btnLangMenu.addEventListener('click', () => {
  i18n.toggle();
  sound.playSelect();
});
btnLangHud.addEventListener('click', () => {
  i18n.toggle();
  sound.playSelect();
  btnLangHud.blur();
});
i18n.onChange(applyTranslations);

btnHelp.addEventListener('click', () => {
  helpPopover.classList.toggle('hidden');
  btnHelp.classList.toggle('active', !helpPopover.classList.contains('hidden'));
  sound.playSelect();
  btnHelp.blur();
});
btnHelpClose.addEventListener('click', () => {
  helpPopover.classList.add('hidden');
  btnHelp.classList.remove('active');
});

btnSelectAll.addEventListener('click', () => {
  engine.selectAllPlayerUnits();
  btnSelectAll.blur();
});
btnOrderRaid.addEventListener('click', () => {
  engine.commandSelectedRaidFlag();
  btnOrderRaid.blur();
});
btnOrderDefend.addEventListener('click', () => {
  engine.commandSelectedDefendBase();
  btnOrderDefend.blur();
});
btnOrderHold.addEventListener('click', () => {
  engine.commandSelectedHold();
  btnOrderHold.blur();
});

btnSfx.addEventListener('click', () => {
  const on = sound.toggleSfx();
  const t = i18n.t();
  btnSfx.textContent = on ? t.sfxOn : t.sfxOff;
  btnSfx.classList.toggle('active', on);
  btnSfx.blur();
});

btnBgm.addEventListener('click', () => {
  const on = sound.toggleMusic();
  const t = i18n.t();
  btnBgm.textContent = on ? t.bgmOn : t.bgmOff;
  btnBgm.classList.toggle('active', on);
  btnBgm.blur();
});

// ---- RTS Mouse & Box Selection ----
let dragSelecting = false;
let dragStartX = 0;
let dragStartY = 0;
let middlePanning = false;
let lastPanX = 0;
let lastPanY = 0;
const keysDown = new Set<string>();

function resetInputState(): void {
  keysDown.clear();
  tabHeld = false;
  dragSelecting = false;
  middlePanning = false;
  selBox.style.display = 'none';
  hideSkillTooltip();
}

function isLivePlay(): boolean {
  return engine.state.phase === 'playing' || engine.state.phase === 'tutorial';
}

viewport.addEventListener('contextmenu', (e) => e.preventDefault());

viewport.addEventListener('mousedown', (e) => {
  if (!isLivePlay()) return;
  sound.unlock();

  if (e.button === 1) {
    e.preventDefault();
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
    selBox.style.left = `${Math.min(dragStartX, e.clientX)}px`;
    selBox.style.top = `${Math.min(dragStartY, e.clientY)}px`;
    selBox.style.width = `${Math.abs(e.clientX - dragStartX)}px`;
    selBox.style.height = `${Math.abs(e.clientY - dragStartY)}px`;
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
    if (!isLivePlay()) return;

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
        engine.selectUnitsByIds(ids, e.shiftKey);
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
    if (!isLivePlay()) return;
    e.preventDefault();
    renderer.zoomCamera(e.deltaY * 0.012);
  },
  { passive: false }
);

// ---- Keyboard Controls (Q = Select All, Hold TAB = Stats, H = Hold, < / > = Orbit, R = Reset; E Angle Removed!) ----
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();

  if (k === 'escape' && !helpPopover.classList.contains('hidden')) {
    helpPopover.classList.add('hidden');
    btnHelp.classList.remove('active');
    return;
  }

  keysDown.add(k);

  if (!isLivePlay()) return;

  if (k === 'tab') {
    e.preventDefault();
    if (!tabHeld) {
      tabHeld = true;
      lastStatsRenderMs = 0;
    }
    return;
  }

  if (k === ' ') {
    e.preventDefault();
  }

  if (e.repeat) return;

  if (k === '1') engine.selectUnitBySlot(0, e.shiftKey);
  else if (k === '2') engine.selectUnitBySlot(1, e.shiftKey);
  else if (k === '3') engine.selectUnitBySlot(2, e.shiftKey);
  else if (k === 'q') {
    engine.selectAllPlayerUnits();
  } else if (k === ' ' || k === 'f') {
    engine.triggerSelectedAbilities();
  } else if (k === 'z') {
    engine.triggerSlotAbility(0);
  } else if (k === 'x') {
    engine.triggerSlotAbility(1);
  } else if (k === 'c') {
    engine.triggerSlotAbility(2);
  } else if (k === 'h') {
    engine.commandSelectedHold();
  } else if (k === 'r') {
    renderer.resetCamera();
  }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keysDown.delete(k);
  if (k === 'tab') {
    tabHeld = false;
  }
});

window.addEventListener('blur', resetInputState);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) resetInputState();
});

// ---- Round Statistics Renderer (DOM-Safe) ----
function renderStatsTable(tbody: HTMLElement, timelineEl: HTMLElement): void {
  const st = engine.state;
  const t = i18n.t();

  let mvpId = '';
  let mvpScore = -1;
  for (const u of st.units) {
    const score =
      u.stats.captures * 150 +
      u.stats.flagReturns * 70 +
      u.stats.kills * 40 +
      u.stats.damageDealt * 0.15 +
      u.stats.damageBlocked * 0.12;
    if (score > mvpScore && score > 0) {
      mvpScore = score;
      mvpId = u.id;
    }
  }

  const tbodyFrag = document.createDocumentFragment();
  const appendTeamRows = (team: Team): void => {
    const list = st.units.filter((u) => u.team === team);
    const sum = { cap: 0, ret: 0, ko: 0, d: 0, dmg: 0, blk: 0, skl: 0 };

    for (const u of list) {
      sum.cap += u.stats.captures;
      sum.ret += u.stats.flagReturns;
      sum.ko += u.stats.kills;
      sum.d += u.stats.deaths;
      sum.dmg += u.stats.damageDealt;
      sum.blk += u.stats.damageBlocked;
      sum.skl += u.stats.abilitiesUsed;

      const tr = makeEl('tr', `row-${team}`);

      const opTd = document.createElement('td');
      const opCell = makeEl('div', 'op-cell');
      const avatar = makeEl('img', 'pixel-art');
      avatar.src = portraitUrls[team][u.unitClass];
      avatar.alt = '';
      const nameWrap = document.createElement('span');
      nameWrap.appendChild(makeEl('b', undefined, t.classes[u.unitClass].name));
      if (u.id === mvpId) {
        nameWrap.appendChild(makeEl('span', 'mvp-tag', 'MVP'));
      }
      opCell.append(avatar, nameWrap);
      opTd.appendChild(opCell);
      tr.appendChild(opTd);

      const capTd = document.createElement('td');
      capTd.appendChild(makeEl('b', undefined, String(u.stats.captures)));
      tr.appendChild(capTd);
      tr.appendChild(makeEl('td', undefined, String(u.stats.flagReturns)));
      tr.appendChild(makeEl('td', undefined, String(u.stats.kills)));
      tr.appendChild(makeEl('td', undefined, String(u.stats.deaths)));
      tr.appendChild(makeEl('td', undefined, String(u.stats.damageDealt)));
      tr.appendChild(makeEl('td', undefined, String(u.stats.damageBlocked)));
      tr.appendChild(makeEl('td', undefined, String(u.stats.abilitiesUsed)));

      tbodyFrag.appendChild(tr);
    }

    const totalTr = makeEl('tr', `row-total row-${team}`);
    totalTr.appendChild(makeEl('td', undefined, team === 'cyan' ? t.cyanTotal : t.orangeTotal));
    totalTr.appendChild(makeEl('td', undefined, String(sum.cap)));
    totalTr.appendChild(makeEl('td', undefined, String(sum.ret)));
    totalTr.appendChild(makeEl('td', undefined, String(sum.ko)));
    totalTr.appendChild(makeEl('td', undefined, String(sum.d)));
    totalTr.appendChild(makeEl('td', undefined, String(sum.dmg)));
    totalTr.appendChild(makeEl('td', undefined, String(sum.blk)));
    totalTr.appendChild(makeEl('td', undefined, String(sum.skl)));
    tbodyFrag.appendChild(totalTr);
  };

  appendTeamRows('cyan');
  appendTeamRows('orange');
  tbody.replaceChildren(tbodyFrag);

  const prevScroll = timelineEl.scrollTop;
  const tlFrag = document.createDocumentFragment();
  if (st.timeline.length === 0) {
    const empty = makeEl('div', 'tl-item');
    empty.appendChild(makeEl('span', 'tl-time', '--:--'));
    empty.appendChild(document.createTextNode(t.noFlagEvents));
    tlFrag.appendChild(empty);
  } else {
    for (const ev of st.timeline) {
      const item = makeEl('div', `tl-item ${ev.team}`);
      item.appendChild(makeEl('span', 'tl-time', ev.timeLabel));
      item.appendChild(document.createTextNode(ev.text));
      tlFrag.appendChild(item);
    }
  }
  timelineEl.replaceChildren(tlFrag);
  timelineEl.scrollTop = prevScroll;
}

// ---- Floating Combat Popups ----
const popupDomMap = new Map<number, HTMLElement>();

function syncPopups(): void {
  const activeIds = new Set<number>();
  for (const pop of engine.state.popups) {
    activeIds.add(pop.id);
    let el = popupDomMap.get(pop.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'combat-popup';
      el.textContent = pop.text;
      el.style.color = pop.color;
      popupLayer.appendChild(el);
      popupDomMap.set(pop.id, el);
    }
    const sc = renderer.projectToScreen(pop.x, pop.y, pop.z);
    if (!sc.visible) {
      el.style.display = 'none';
      continue;
    }
    el.style.display = '';
    const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.6);
    el.style.left = `${sc.x}px`;
    el.style.top = `${sc.y}px`;
    el.style.opacity = String(alpha);
    el.style.transform = `translate(-50%, -50%) scale(${pop.scale})`;
  }
  for (const [id, el] of popupDomMap.entries()) {
    if (!activeIds.has(id)) {
      el.remove();
      popupDomMap.delete(id);
    }
  }
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function updateHud(nowMs: number): void {
  const st = engine.state;
  if (st.phase === 'menu') return;
  const t = i18n.t();

  scoreCyanEl.textContent = String(st.scores.cyan);
  scoreOrangeEl.textContent = String(st.scores.orange);

  if (st.phase === 'tutorial') {
    timerEl.textContent = t.bootCampBadge;
    timerEl.classList.remove('sudden');
  } else if (st.suddenDeath) {
    timerEl.textContent = t.suddenDeath;
    timerEl.classList.add('sudden');
  } else {
    timerEl.textContent = formatTime(st.timeRemaining);
    timerEl.classList.remove('sudden');
  }

  const cf = st.flags.cyan;
  if (cf.status === 'home') {
    flagCyanEl.textContent = t.flagSecure;
    flagCyanEl.className = 'flag-pill';
  } else if (cf.status === 'carried') {
    flagCyanEl.textContent = t.flagStolen;
    flagCyanEl.className = 'flag-pill warn';
  } else {
    flagCyanEl.textContent = t.flagDropped(Math.ceil(cf.dropTimer));
    flagCyanEl.className = 'flag-pill warn';
  }

  const of = st.flags.orange;
  if (of.status === 'home') {
    flagOrangeEl.textContent = t.flagSecure;
    flagOrangeEl.className = 'flag-pill';
  } else if (of.status === 'carried') {
    flagOrangeEl.textContent = t.flagTransit;
    flagOrangeEl.className = 'flag-pill good';
  } else {
    flagOrangeEl.textContent = t.flagDropped(Math.ceil(of.dropTimer));
    flagOrangeEl.className = 'flag-pill good';
  }

  if (st.banner) {
    bannerMain.textContent = st.banner.text;
    bannerSub.textContent = st.banner.subtext ?? '';
    eventBanner.style.borderColor = st.banner.color;
    bannerMain.style.color = st.banner.color;
    eventBanner.classList.remove('hidden');
  } else {
    eventBanner.classList.add('hidden');
  }

  if (st.phase === 'tutorial' && st.tutorial) {
    const tut = st.tutorial;
    tutStepTitle.textContent = tut.title;
    tutText.textContent = tut.fullText.slice(0, tut.revealedChars);
    tutObjective.textContent = `▶ ${tut.objectiveHint}`;

    const isTalking = tut.revealedChars < tut.fullText.length;
    cmdrWave.classList.toggle('talking', isTalking);
    const showTalkFrame = isTalking && Math.floor(st.elapsed * 10) % 2 === 0;
    if (showTalkFrame !== lastCmdrAvatarTalk) {
      lastCmdrAvatarTalk = showTalkFrame;
      cmdrAvatar.src = showTalkFrame ? cmdrTalkUrl : cmdrIdleUrl;
    }

    const pipKey = `${tut.stepIndex}/${tut.totalSteps}`;
    if (pipKey !== lastTutPipKey) {
      lastTutPipKey = pipKey;
      const pipFrag = document.createDocumentFragment();
      for (let i = 0; i < tut.totalSteps; i++) {
        const cls = i < tut.stepIndex ? 'done' : i === tut.stepIndex ? 'active' : '';
        pipFrag.appendChild(makeEl('span', cls ? `tut-pip ${cls}` : 'tut-pip'));
      }
      tutPips.replaceChildren(pipFrag);
    }

    btnTutDeploy.classList.toggle('hidden', !tut.completed);
    btnTutSkip.textContent = tut.completed ? t.mainMenu : t.skipBootCamp;
  }

  if (tabHeld && isLivePlay()) {
    overlayStats.classList.remove('hidden');
    statsHeadline.textContent = `${t.cyanSquad} ${st.scores.cyan} — ${st.scores.orange} ${t.orangeCorp}`;
    statsMapBadge.textContent = t.maps[st.map.id].name;
    statsClockBadge.textContent =
      st.phase === 'tutorial' ? t.bootCampBadge : st.suddenDeath ? t.suddenDeath : formatTime(st.timeRemaining);
    if (nowMs - lastStatsRenderMs >= 200) {
      lastStatsRenderMs = nowMs;
      renderStatsTable(statsTbody, statsTimeline);
    }
  } else {
    overlayStats.classList.add('hidden');
  }

  // Update Split Control HUD: Bottom-Left Roster & Bottom-Center Skill Tiles
  const cyanUnits = engine.getPlayerUnits();
  const rosterItems = rosterListEl.querySelectorAll<HTMLElement>('.roster-item');
  const skillTiles = skillSlotsEl.querySelectorAll<HTMLButtonElement>('.skill-tile');

  cyanUnits.forEach((u, idx) => {
    const item = rosterItems[idx];
    const tile = skillTiles[idx];

    if (item) {
      item.classList.toggle('selected', u.selected && u.alive);
      item.classList.toggle('dead', !u.alive);
      const hpBar = item.querySelector<HTMLElement>('[data-role="hp"]')!;
      const shBar = item.querySelector<HTMLElement>('[data-role="shield"]')!;
      const tag = item.querySelector<HTMLElement>('[data-role="tag"]')!;

      if (!u.alive) {
        hpBar.style.width = `${Math.max(0, 100 - (u.respawnTimer / UNIT_RESPAWN_TIME) * 100)}%`;
        shBar.style.width = '0%';
        tag.textContent = t.koSec(u.respawnTimer.toFixed(1));
        tag.className = 'roster-tag';
      } else {
        hpBar.style.width = `${Math.max(0, (u.hp / u.maxHp) * 100)}%`;
        shBar.style.width = `${Math.min(100, (u.shield / HEAVY_SHIELD_MAX) * 100)}%`;
        if (u.carryingFlag) {
          tag.textContent = t.carrier;
          tag.className = 'roster-tag flag';
        } else if (u.stunTimer > 0) {
          tag.textContent = t.stunned;
          tag.className = 'roster-tag';
        } else if (u.order.type === 'attack') {
          tag.textContent = t.engaging;
          tag.className = 'roster-tag';
        } else if (u.order.type === 'hold') {
          tag.textContent = t.holding;
          tag.className = 'roster-tag';
        } else {
          tag.textContent = t.classes[u.unitClass].role;
          tag.className = 'roster-tag';
        }
      }
    }

    if (tile) {
      const sweep = tile.querySelector<HTMLElement>('[data-role="sweep"]')!;
      const cdEl = tile.querySelector<HTMLElement>('[data-role="cd"]')!;
      tile.classList.toggle('active-unit', u.selected && u.alive);

      if (!u.alive) {
        tile.disabled = true;
        sweep.style.height = '100%';
        cdEl.textContent = t.offline;
      } else {
        const ready = u.abilityCooldown <= 0 && u.stunTimer <= 0;
        tile.disabled = !ready;
        const pct = Math.max(0, Math.min(100, (u.abilityCooldown / u.abilityMaxCooldown) * 100));
        sweep.style.height = `${pct}%`;
        if (u.abilityCooldown > 0) {
          cdEl.textContent = `${u.abilityCooldown.toFixed(1)}s`;
        } else if (u.stunTimer > 0) {
          cdEl.textContent = t.stunned;
        } else {
          cdEl.textContent = t.ready;
        }
      }
    }
  });

  if (st.phase === 'gameover' && !shownGameover) {
    shownGameover = true;
    resetInputState();
    overlayStats.classList.add('hidden');
    renderGameoverOverlay();
    overlayGameover.classList.remove('hidden');
  }
}

// Initialize localized text
applyTranslations();

// ---- Main Loop ----
let lastTime = performance.now();

function handleResize(): void {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', handleResize);
handleResize();

function loop(now: number): void {
  const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
  lastTime = now;

  if (isLivePlay()) {
    const panSpd = 12 * dt;
    let panX = 0;
    let panZ = 0;
    if (keysDown.has('w') || keysDown.has('arrowup')) panZ -= panSpd;
    if (keysDown.has('s') || keysDown.has('arrowdown')) panZ += panSpd;
    if (keysDown.has('a') || keysDown.has('arrowleft')) panX -= panSpd;
    if (keysDown.has('d') || keysDown.has('arrowright')) panX += panSpd;
    if (panX !== 0 || panZ !== 0) renderer.panCamera(panX, panZ);

    if (keysDown.has(',') || keysDown.has('<')) renderer.orbitCamera(-1.15 * dt);
    if (keysDown.has('.') || keysDown.has('>')) renderer.orbitCamera(1.15 * dt);
  } else if (engine.state.phase === 'menu') {
    renderer.orbitCamera(Math.sin(engine.state.elapsed * 0.35) * 0.08 * dt);
  }

  engine.update(dt);
  renderer.syncAndRender(engine.state, dt);
  syncPopups();
  updateHud(now);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
