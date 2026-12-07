import type { Difficulty, MapId, Team, UnitClass } from './types';

export type Lang = 'en' | 'zh';

const STORAGE_KEY = 'flag-war-lang';

export interface TutorialStepCopy {
  title: string;
  text: string;
  hint: string;
  beaconLabel?: string;
}

export interface TranslationPack {
  langLabel: string;
  eyebrow: string;
  brandCopy: string;
  selectArena: string;
  rivalAi: string;
  deployMatch: string;
  bootCampTitle: string;
  bootCampSub: string;
  livePreview: string;
  unit01: string;
  cyanSquad: string;
  hostileAi: string;
  orangeCorp: string;
  flagSecure: string;
  flagStolen: string;
  flagTransit: string;
  flagDropped: (sec: number) => string;
  holdTabStats: string;
  suddenDeath: string;
  bootCampBadge: string;
  sfxOn: string;
  sfxOff: string;
  bgmOn: string;
  bgmOff: string;
  helpBtn: string;
  exitBtn: string;
  allSquad: string;
  squadRoster: string;
  activeSkills: string;
  quickOrders: string;
  orderRaid: string;
  orderDefend: string;
  orderHold: string;
  ready: string;
  offline: string;
  carrier: string;
  stunned: string;
  engaging: string;
  holding: string;
  koSec: (sec: string) => string;
  statsEyebrow: string;
  colOperative: string;
  colCap: string;
  colRet: string;
  colKo: string;
  colDeaths: string;
  colDmg: string;
  colShielded: string;
  colSkills: string;
  cyanTotal: string;
  orangeTotal: string;
  flagEventLog: string;
  matchFlagLog: string;
  noFlagEvents: string;
  opComplete: string;
  victory: string;
  defeat: string;
  rematch: string;
  arenaSelect: string;
  cmdrName: string;
  deployToMatch: string;
  skipBootCamp: string;
  mainMenu: string;
  helpTitle: string;
  helpRows: [string, string][];
  diffNames: Record<Difficulty, string>;
  maps: Record<MapId, { name: string; tagline: string; biome: string }>;
  classes: Record<UnitClass, { name: string; short: string; role: string; ability: string; desc: string }>;
  banners: {
    startTitle: string;
    startSub: string;
    suddenTitle: string;
    suddenSub: string;
    flagDropped: (team: Team) => string;
    flagDroppedSub: string;
    captureTitle: (scorer: Team) => string;
    captureSub: (unitName: string) => string;
    autoReturnTitle: (team: Team) => string;
    autoReturnSub: string;
    returnTitle: (team: Team) => string;
    returnSub: (unitShort: string) => string;
    stolenByCyan: string;
    stolenByCyanSub: (unitShort: string) => string;
    stolenByOrange: string;
    stolenByOrangeSub: string;
  };
  popups: {
    aegis: string;
    stunned: string;
    rail: string;
    jetDash: string;
    hiGnd: string;
    shield: string;
    ko: string;
    capture: string;
    returned: string;
    flagTaken: string;
  };
  timeline: {
    dropped: (attackerTeam: Team, attackerShort: string, flagTeam: Team) => string;
    captured: (scorerTeam: Team, scorerShort: string, flagTeam: Team) => string;
    autoReturned: (flagTeam: Team) => string;
    returned: (team: Team, unitShort: string) => string;
    pickedUp: (pickerTeam: Team, pickerShort: string, flagTeam: Team) => string;
  };
  tutorialSteps: TutorialStepCopy[];
  tutorialComplete: TutorialStepCopy;
}

const EN: TranslationPack = {
  langLabel: '中文',
  eyebrow: 'SECTOR CTF // 3v3 TACTICAL COMMANDER',
  brandCopy:
    'Real-time HD-2D squad tactics. Outmaneuver rival AI across elevated sci-fi arenas, trigger class abilities, and capture the most flags in 3 minutes.',
  selectArena: '01 // SELECT BATTLE ARENA',
  rivalAi: '02 // RIVAL AI COMMANDER',
  deployMatch: 'DEPLOY 3v3 MATCH',
  bootCampTitle: 'BOOT CAMP TUTORIAL',
  bootCampSub: 'Guided by CMDR. VEX',
  livePreview: 'LIVE 3D ARENA PREVIEW',
  unit01: 'UNIT-01',
  cyanSquad: 'CYAN SQUAD',
  hostileAi: 'HOSTILE AI',
  orangeCorp: 'ORANGE CORP',
  flagSecure: 'FLAG SECURE',
  flagStolen: 'FLAG STOLEN!',
  flagTransit: 'IN TRANSIT',
  flagDropped: (sec) => `DROPPED ${sec}s`,
  holdTabStats: 'HOLD [TAB] STATS',
  suddenDeath: 'SUDDEN DEATH',
  bootCampBadge: 'BOOT CAMP',
  sfxOn: 'SFX',
  sfxOff: 'MUTE',
  bgmOn: 'BGM',
  bgmOff: 'OFF',
  helpBtn: '?',
  exitBtn: 'EXIT',
  allSquad: 'ALL',
  squadRoster: 'SQUAD',
  activeSkills: 'ACTIVE ABILITIES',
  quickOrders: 'TACTICAL ORDERS',
  orderRaid: 'RAID FLAG',
  orderDefend: 'DEFEND',
  orderHold: 'HOLD [H]',
  ready: 'READY',
  offline: 'OFFLINE',
  carrier: 'CARRIER',
  stunned: 'STUNNED',
  engaging: 'ENGAGING',
  holding: 'HOLD',
  koSec: (s) => `KO ${s}s`,
  statsEyebrow: 'TACTICAL TELEMETRY // ROUND STATISTICS',
  colOperative: 'OPERATIVE',
  colCap: 'CAP',
  colRet: 'RET',
  colKo: 'KO',
  colDeaths: 'DEATHS',
  colDmg: 'DMG',
  colShielded: 'SHIELDED',
  colSkills: 'SKILLS',
  cyanTotal: 'CYAN SQUAD TOTAL',
  orangeTotal: 'ORANGE CORP TOTAL',
  flagEventLog: 'FLAG EVENT LOG',
  matchFlagLog: 'MATCH FLAG LOG',
  noFlagEvents: 'No flag events recorded yet.',
  opComplete: 'OPERATION COMPLETE',
  victory: 'VICTORY',
  defeat: 'DEFEAT',
  rematch: 'REDEPLOY REMATCH',
  arenaSelect: 'ARENA SELECT',
  cmdrName: 'CMDR. VEX',
  deployToMatch: 'DEPLOY TO 3v3 MATCH',
  skipBootCamp: 'SKIP BOOT CAMP',
  mainMenu: 'MAIN MENU',
  helpTitle: 'TACTICAL CONTROLS',
  helpRows: [
    ['Q', 'Select all 3 squad units'],
    ['1 / 2 / 3 · Click · Drag', 'Select unit(s) (Shift to add)'],
    ['Right Click (Ground)', 'Move squad in formation'],
    ['Right Click (Enemy)', 'Focus-fire target enemy'],
    ['Space / F · Z / X / C', 'Trigger active class abilities'],
    ['H', 'Hold current position'],
    ['Hold TAB', 'Live Round Statistics & Flag Log'],
    ['WASD / Arrows / Mid-Drag', 'Pan tactical camera'],
    ['< / > (, / .) · Scroll · R', 'Orbit · Zoom · Reset camera'],
  ],
  diffNames: {
    easy: 'RECRUIT',
    normal: 'VETERAN',
    hard: 'APEX AI',
  },
  maps: {
    'neon-bridges': {
      name: 'NEON BRIDGES',
      tagline: 'Twin plasma chasms with 3 elevated energy crossings',
      biome: 'ORBITAL SPAN',
    },
    'reactor-core': {
      name: 'REACTOR CORE',
      tagline: 'Multi-tier central citadel with 4 assault ramps',
      biome: 'FUSION CITADEL',
    },
    'canyon-deck': {
      name: 'CANYON DECK',
      tagline: 'Sunken mid-trench flanked by high sniper catwalks',
      biome: 'INDUSTRIAL RIFT',
    },
    'boot-camp': {
      name: 'BOOT CAMP DECK',
      tagline: 'Interactive Commander VEX tactical simulation range',
      biome: 'SIMULATION 01',
    },
  },
  classes: {
    heavy: {
      name: 'Vanguard Heavy',
      short: 'HEAVY',
      role: 'TANK',
      ability: 'AEGIS BASH',
      desc: 'Projects an energy dome shield (+85) and blasts nearby enemies back with a stun shockwave.',
    },
    sniper: {
      name: 'Rail Sniper',
      short: 'SNIPER',
      role: 'RANGE',
      ability: 'RAIL SNIPE',
      desc: 'Fires a piercing high-voltage rail beam straight through cover barriers for heavy damage.',
    },
    scout: {
      name: 'Jet-Scout',
      short: 'SCOUT',
      role: 'FAST',
      ability: 'JET DASH',
      desc: 'Ignites twin thrusters for a high-speed dash with holo-afterimages — ideal for flag raids & escapes.',
    },
  },
  banners: {
    startTitle: 'CAPTURE THE ENEMY FLAG',
    startSub: 'HOLD [TAB] FOR STATS · [Q] SELECT ALL',
    suddenTitle: 'SUDDEN DEATH',
    suddenSub: 'NEXT CAPTURE WINS THE MATCH!',
    flagDropped: (t) => `${t === 'orange' ? 'ORANGE' : 'CYAN'} FLAG DROPPED`,
    flagDroppedSub: 'TOUCH TO RETURN OR RECOVER',
    captureTitle: (s) => (s === 'cyan' ? 'CYAN SCORES CAPTURE!' : 'ORANGE SCORES CAPTURE!'),
    captureSub: (u) => `${u.toUpperCase()} DELIVERED THE FLAG`,
    autoReturnTitle: (t) => `${t === 'cyan' ? 'CYAN' : 'ORANGE'} FLAG RETURNED`,
    autoReturnSub: 'AUTO-RECOVERY COMPLETE',
    returnTitle: (t) => `${t === 'cyan' ? 'CYAN' : 'ORANGE'} FLAG RETURNED!`,
    returnSub: (u) => `RECOVERED BY ${u}`,
    stolenByCyan: 'ORANGE FLAG STOLEN!',
    stolenByCyanSub: (u) => `ESCORT ${u} BACK TO BASE`,
    stolenByOrange: 'ALERT: CYAN FLAG TAKEN!',
    stolenByOrangeSub: 'INTERCEPT THE ENEMY CARRIER!',
  },
  popups: {
    aegis: 'AEGIS SHIELD',
    stunned: 'STUNNED!',
    rail: 'RAIL!',
    jetDash: 'JET DASH',
    hiGnd: 'HI-GND',
    shield: 'SHIELD',
    ko: 'KO!',
    capture: '+1 CAPTURE!',
    returned: 'RETURNED!',
    flagTaken: 'FLAG TAKEN!',
  },
  timeline: {
    dropped: (at, as, ft) => `${at.toUpperCase()} ${as} dropped the ${ft.toUpperCase()} flag`,
    captured: (st, ss, ft) => `${st.toUpperCase()} ${ss} CAPTURED the ${ft.toUpperCase()} flag!`,
    autoReturned: (ft) => `${ft.toUpperCase()} flag auto-returned to base`,
    returned: (t, us) => `${t.toUpperCase()} ${us} returned own flag`,
    pickedUp: (pt, ps, ft) => `${pt.toUpperCase()} ${ps} picked up the ${ft.toUpperCase()} flag`,
  },
  tutorialSteps: [
    {
      title: 'STEP 01 // SQUAD LINK',
      text: 'Welcome to FLAG WAR, Commander! I am CMDR. VEX. First, link up your entire 3-unit fireteam — press [Q] to select all units at once, or drag a selection box over them.',
      hint: 'Press [Q] (or drag-box) to select all 3 Cyan units',
    },
    {
      title: 'STEP 02 // HIGH GROUND',
      text: 'Good! Elevation wins firefights — high ground ignores low cover and adds +12% damage. Right-click the glowing cyan beacon atop the northern ramp platform to deploy your squad.',
      hint: 'Right-click the glowing platform beacon to move your squad',
      beaconLabel: 'DEPLOY HERE',
    },
    {
      title: 'STEP 03 // FOCUS FIRE',
      text: 'Hostile training drone detected in midfield! Your units auto-fire nearby threats, but Right-Clicking an enemy focuses the entire squad on them. Eliminate the Orange drone!',
      hint: 'Right-click the Orange Training Drone to focus-fire and KO it',
      beaconLabel: 'TARGET DRONE',
    },
    {
      title: 'STEP 04 // TACTICAL ABILITIES',
      text: 'Clean takedown! Every class packs an active skill: Heavy [Z] Aegis Bash, Sniper [X] Rail Snipe, and Scout [C] Jet Dash. Press [SPACE] or [F] (or click the bottom skill bar) to trigger one!',
      hint: 'Trigger any unit ability using [Space], [F], or [Z / X / C]',
    },
    {
      title: 'STEP 05 // CAPTURE THE FLAG',
      text: 'Time for the main objective! Right-click the Orange Flag across the bridge (or click RAID FLAG) to grab it. Carriers move 15% slower, so escort them back to the Cyan Base Portal!',
      hint: 'Grab the Orange Flag and bring it back to your Cyan Base Portal',
      beaconLabel: 'ORANGE FLAG',
    },
    {
      title: 'STEP 06 // FLAG RECOVERY',
      text: 'Alert! Simulated raid dropped our Cyan Flag in midfield! Dropped flags auto-return in 12s, or touch it with any Cyan unit to return it INSTANTLY. Move a unit onto our dropped flag!',
      hint: 'Move any Cyan unit onto the dropped Cyan Flag to instant-return it',
      beaconLabel: 'RETURN FLAG',
    },
  ],
  tutorialComplete: {
    title: 'BOOT CAMP COMPLETE // CERTIFIED',
    text: 'Outstanding work, Commander! Hold [TAB] anytime for live Round Statistics, press [Q] to rally your squad, and use [< / >] to orbit the camera. Ready for live 3v3 combat!',
    hint: 'Training complete — deploy into a live 3v3 match!',
  },
};

const ZH: TranslationPack = {
  langLabel: 'EN',
  eyebrow: '赛博夺旗 // 3v3 即时战术指挥',
  brandCopy:
    'HD-2D 即时小队战术对战。指挥你的三名科幻精英跨越立体地形，释放职业技能，在 3 分钟内夺取最多敌方旗帜赢得胜利。',
  selectArena: '01 // 选择 3D 战场',
  rivalAi: '02 // 敌方 AI 难度',
  deployMatch: '部署 3v3 对战',
  bootCampTitle: '新手指挥官训练营',
  bootCampSub: '指挥官 VEX 逐步教学',
  livePreview: '3D 战场实时预览',
  unit01: '蓝方小队',
  cyanSquad: '天青特遣队',
  hostileAi: '敌方 AI',
  orangeCorp: '烈焰军团',
  flagSecure: '旗帜安全',
  flagStolen: '旗帜被夺！',
  flagTransit: '运送中',
  flagDropped: (sec) => `掉落 ${sec}秒`,
  holdTabStats: '按住 [TAB] 战绩',
  suddenDeath: '突然死亡',
  bootCampBadge: '训练营',
  sfxOn: '音效',
  sfxOff: '静音',
  bgmOn: '音乐',
  bgmOff: '关闭',
  helpBtn: '?',
  exitBtn: '退出',
  allSquad: '全选',
  squadRoster: '小队编组',
  activeSkills: '战术技能栏',
  quickOrders: '快捷指令',
  orderRaid: '突袭敌旗',
  orderDefend: '回防基地',
  orderHold: '原地驻守 [H]',
  ready: '就绪',
  offline: '阵亡',
  carrier: '持旗手',
  stunned: '眩晕',
  engaging: '交战中',
  holding: '驻守',
  koSec: (s) => `复活 ${s}秒`,
  statsEyebrow: '战场遥测 // 本局实时统计',
  colOperative: '作战单位',
  colCap: '夺旗',
  colRet: '归旗',
  colKo: '击倒',
  colDeaths: '阵亡',
  colDmg: '伤害',
  colShielded: '护盾承伤',
  colSkills: '技能',
  cyanTotal: '天青特遣队 合计',
  orangeTotal: '烈焰军团 合计',
  flagEventLog: '夺旗事件日志',
  matchFlagLog: '本局夺旗记录',
  noFlagEvents: '暂无旗帜动态记录。',
  opComplete: '作战行动结束',
  victory: '行动胜利',
  defeat: '行动失败',
  rematch: '再来一局',
  arenaSelect: '返回主菜单',
  cmdrName: 'VEX 指挥官',
  deployToMatch: '进入 3v3 实战',
  skipBootCamp: '跳过训练营',
  mainMenu: '返回主菜单',
  helpTitle: '战术操作指南',
  helpRows: [
    ['Q', '一键全选 3 名小队成员'],
    ['1 / 2 / 3 · 左键 · 框选', '选择单位（按住 Shift 多选）'],
    ['右键点击地面', '阵型移动至目标点'],
    ['右键点击敌方单位', '集火锁定目标敌人'],
    ['Space / F · Z / X / C', '释放选中单位/对应职业技能'],
    ['H', '原地停步驻守'],
    ['按住 TAB', '查看实时回合统计与夺旗日志'],
    ['WASD / 方向键 / 中键拖动', '平移战术视角'],
    ['< / > (, / .) · 滚轮 · R', '旋转视角 · 缩放 · 重置视角'],
  ],
  diffNames: {
    easy: '新兵 AI',
    normal: '老兵 AI',
    hard: '巅峰 AI',
  },
  maps: {
    'neon-bridges': {
      name: '霓虹跨桥',
      tagline: '双能量裂谷与三条高空光桥交错的经典三线战场',
      biome: '轨道光桥',
    },
    'reactor-core': {
      name: '反应堆核心',
      tagline: '四向斜坡直通多层中央反应堆高台的立体要塞',
      biome: '聚变要塞',
    },
    'canyon-deck': {
      name: '峡谷甲板',
      tagline: '下沉中路壕沟搭配两侧高架狙击通道的纵深地形',
      biome: '工业裂谷',
    },
    'boot-camp': {
      name: '战术训练场',
      tagline: 'VEX 指挥官互动式实战模拟训练甲板',
      biome: '模拟区 01',
    },
  },
  classes: {
    heavy: {
      name: '重装先锋',
      short: '重装',
      role: '坦克',
      ability: '神盾震击',
      desc: '展开能量穹顶护盾 (+85)，同时释放双环震荡波击退并眩晕周围敌人。',
    },
    sniper: {
      name: '磁轨狙击手',
      short: '狙击',
      role: '远程',
      ability: '穿甲磁轨',
      desc: '发射穿透掩体的高能电磁射线，对直线上的所有敌人造成高额伤害。',
    },
    scout: {
      name: '喷射侦察兵',
      short: '侦察',
      role: '高速',
      ability: '喷射冲刺',
      desc: '点燃双喷射推进器高速突进并留下全息残影，适合奇袭夺旗与脱离追击。',
    },
  },
  banners: {
    startTitle: '夺取敌方旗帜！',
    startSub: '按住 [TAB] 查看统计 · [Q] 全选小队',
    suddenTitle: '突然死亡加时！',
    suddenSub: '下一面夺旗直接决定胜负！',
    flagDropped: (t) => `${t === 'orange' ? '橙方' : '蓝方'}旗帜掉落`,
    flagDroppedSub: '触碰即可归还或拾取',
    captureTitle: (s) => (s === 'cyan' ? '蓝方成功夺旗得分！' : '橙方夺旗得分！'),
    captureSub: (u) => `${u} 将敌旗护送回基地`,
    autoReturnTitle: (t) => `${t === 'cyan' ? '蓝方' : '橙方'}旗帜已自动归位`,
    autoReturnSub: '超时自动回收完成',
    returnTitle: (t) => `${t === 'cyan' ? '蓝方' : '橙方'}旗帜成功归位！`,
    returnSub: (u) => `由 ${u} 抢先回收`,
    stolenByCyan: '已夺取橙方旗帜！',
    stolenByCyanSub: (u) => `掩护 ${u} 撤回蓝方传送门`,
    stolenByOrange: '警报：我方旗帜被夺！',
    stolenByOrangeSub: '立刻拦截敌方持旗手！',
  },
  popups: {
    aegis: '神盾护体',
    stunned: '眩晕！',
    rail: '磁轨穿透！',
    jetDash: '喷射突进',
    hiGnd: '高地压制',
    shield: '护盾',
    ko: '击倒！',
    capture: '+1 夺旗！',
    returned: '归旗成功！',
    flagTaken: '拿到旗帜！',
  },
  timeline: {
    dropped: (at, as, ft) => `${at === 'cyan' ? '蓝方' : '橙方'}${as}击落了${ft === 'cyan' ? '蓝方' : '橙方'}旗帜`,
    captured: (st, ss, ft) => `${st === 'cyan' ? '蓝方' : '橙方'}${ss}成功将${ft === 'cyan' ? '蓝方' : '橙方'}旗帜带回得分！`,
    autoReturned: (ft) => `${ft === 'cyan' ? '蓝方' : '橙方'}旗帜超时自动归位`,
    returned: (t, us) => `${t === 'cyan' ? '蓝方' : '橙方'}${us}触碰归还了己方旗帜`,
    pickedUp: (pt, ps, ft) => `${pt === 'cyan' ? '蓝方' : '橙方'}${ps}拾取了${ft === 'cyan' ? '蓝方' : '橙方'}旗帜`,
  },
  tutorialSteps: [
    {
      title: '第 01 步 // 小队集结',
      text: '欢迎来到 FLAG WAR，指挥官！我是 VEX 指挥官。首先让我们集结全部 3 名队员——按下 [Q] 一键全选所有单位，或用鼠标左键框选他们。',
      hint: '按下 [Q]（或左键框选）选中全部 3 名蓝方单位',
    },
    {
      title: '第 02 步 // 占领高地',
      text: '干得好！立体高地能无视低矮掩体并获得 +12% 伤害加成。右键点击北方斜坡高台上发光的天青色信标，让小队登上高地。',
      hint: '右键点击高台上发光的天青色信标移动小队',
      beaconLabel: '部署至此',
    },
    {
      title: '第 03 步 // 集火打击',
      text: '中路侦测到敌方训练无人机！队员会自动攻击射程内的敌人，但右键点击指定敌人能让全队集火秒杀它。消灭这台橙色无人机！',
      hint: '右键点击橙色训练无人机并集火将其击毁',
      beaconLabel: '集火目标',
    },
    {
      title: '第 04 步 // 战术技能',
      text: '漂亮！每个职业都拥有强力主动技能：重装 [Z] 神盾震击、狙击 [X] 穿甲磁轨、侦察 [C] 喷射冲刺。按 [Space] / [F] 或点击下方技能栏释放一次技能！',
      hint: '使用 [Space]、[F] 或 [Z / X / C] 释放任意职业技能',
    },
    {
      title: '第 05 步 // 夺取敌旗',
      text: '现在执行核心任务！右键点击光桥对面的橙方旗帜（或点击底部“突袭敌旗”指令）将其夺取。持旗移动会减速 15%，请掩护持旗手返回蓝方基地传送门！',
      hint: '夺取橙方旗帜并将其带回蓝方基地传送门得分',
      beaconLabel: '橙方旗帜',
    },
    {
      title: '第 06 步 // 抢救落旗',
      text: '警报！模拟突袭使我方蓝旗掉落在中路！掉落旗帜会在 12 秒后自动归位，而己方单位直接触碰可瞬间归旗。快派队员去触碰掉落的蓝旗！',
      hint: '移动任意蓝方单位触碰中路掉落的蓝方旗帜瞬间归位',
      beaconLabel: '回收我方旗帜',
    },
  ],
  tutorialComplete: {
    title: '训练营结业 // 指挥官认证',
    text: '出色完成训练！实战中可随时按住 [TAB] 查看回合统计，按 [Q] 全选小队，用 [< / >] 旋转视角。现在你可以投入真正的 3v3 夺旗大战了！',
    hint: '全部训练已完成 — 点击下方按钮进入 3v3 实战！',
  },
};

export const PACKS: Record<Lang, TranslationPack> = { en: EN, zh: ZH };

class I18nStore {
  private lang: Lang;
  private listeners: (() => void)[] = [];

  constructor() {
    let initial: Lang = 'en';
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'zh') {
        initial = saved;
      } else if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('zh')) {
        initial = 'zh';
      }
    } catch {
      // ignore storage errors
    }
    this.lang = initial;
  }

  public getLang(): Lang {
    return this.lang;
  }

  public t(): TranslationPack {
    return PACKS[this.lang];
  }

  public toggle(): Lang {
    this.lang = this.lang === 'en' ? 'zh' : 'en';
    try {
      localStorage.setItem(STORAGE_KEY, this.lang);
    } catch {
      // ignore
    }
    this.listeners.forEach((fn) => fn());
    return this.lang;
  }

  public onChange(fn: () => void): void {
    this.listeners.push(fn);
  }
}

export const i18n = new I18nStore();
