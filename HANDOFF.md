# FLAG // WAR — 项目交接文档（HANDOFF）

> 本文档面向新开启的开发对话，用于快速同步项目架构、近期已完成改动、已确认的设计/工程约定、当前分支状态以及推荐的后续迭代方向。

---

## 1. 项目速览

- **项目名称**：`FLAG // WAR`（仓库：`bochi-z/flag-war`）
- **定位**：3v3 HD-2D 即时战术指挥夺旗游戏（100% 程序化 24×24 像素精灵 + Three.js 立体赛博战场 + 程序化 Web Audio 音效与动态 BGM + 中英双语 + VEX 指挥官 6 步新手训练营）
- **核心技术栈**：
  - 语言与构建：TypeScript `5.8.2`（`strict: true`、`noUnusedLocals: true`、`noUnusedParameters: true`）+ Vite `^6.3.5`
  - 3D 渲染：Three.js `^0.174.0`
  - 单元测试：Node 22 原生 `node:test` + `node:assert/strict`（零外部测试依赖，通过 `tests/ts-loader.mjs` 直接运行 TS）
  - CI/CD：GitHub Actions（自动测试、类型检查、构建、GitHub Pages 部署与 Release 打包）

---

## 2. 架构与关键文件入口

| 路径 | 职责与核心内容 |
| --- | --- |
| `index.html` | 页面骨架、CSP `<meta>` 安全策略、HUD/训练营/结算弹窗与独立的 `#skill-tooltip` |
| `src/style.css` | 赛博战术 HUD 样式、响应式布局、未裁切的浮动技能提示样式 |
| `src/main.ts` | 应用入口、主循环（非负 `dt`）、RTS 键鼠/框选输入、`resetInputState`、零 `innerHTML` 安全 DOM 渲染 |
| `src/game/types.ts` | 核心状态类型与共享常量（`CLASS_SPECS`、`HEAVY_SHIELD_MAX`、`MAX_PARTICLES`、`UNIT_RESPAWN_TIME` 等） |
| `src/game/maps.ts` | 3 张对称竞技地图 + 1 张训练场、`canStepBetween` 高度差校验、统一斜坡轴 `getRampAxis`、A\* 寻路与视线判定 |
| `src/game/engine.ts` | 实时模拟核心：移动/冲刺、普攻/技能、线段碰撞防子弹穿透、单位分离、公平触旗与得分逻辑 |
| `src/game/ai.ts` | 敌方指挥官 AI（`EnemyCommanderAI`）：分难度统一事件响应时间、防重置保护、职责分工与技能触发 |
| `src/game/tutorial.ts` | Commander VEX 6 步互动训练营状态机 |
| `src/game/renderer.ts` | HD-2D Three.js 渲染器、`disposeObject3D` GPU 资源回收、立体地块射线拾取（`screenToGround`）、相机控制 |
| `src/game/sprites.ts` | 24×24 5 状态像素单位、旗帜、技能图标、指挥官头像与 3D 地块纹理的程序化生成 |
| `src/game/audio.ts` | Web Audio 拟声特效与动态多轨 BGM（切后台静音暂停、参数边界防护） |
| `src/game/i18n.ts` | EN / 简体中文完整词库与 `localStorage` 语言持久化 |
| `tests/ts-loader.mjs` | Node 22 原生 TS 扩展名解析钩子与最小浏览器全局桩 |
| `tests/ai.test.ts` | AI 难度响应时间、统一指挥、事件触发、防重置与非对战阶段隔离单测 |
| `tests/core.test.ts` | 地图连通性、斜坡轴向、防悬崖穿模、技能边界、训练营状态与 200 帧 3v3 仿真回归测试 |
| `.github/workflows/deploy.yml` | PR / `main` 自动执行 `npm test` + `npm run build` 并部署至 GitHub Pages（最小权限拆分） |
| `.github/workflows/release.yml` | 打 `v*` 标签或手动触发时执行测试、构建、打包 `.zip`/`.tar.gz` + `SHA256SUMS.txt` 并上传 Release |

---

## 3. 近期已完成工作

### A. `v1.0.1` 静态安全审计、漏洞修复与 Release 发布（已合并至 `main`，PR #4）
- **安全加固**：清除 `src/main.ts` 全部 `innerHTML`；在 `index.html` 加入 CSP；将 Vite 升级至 `^6.3.5`；按 job 最小化 GitHub Actions 权限并增加 Release 标签正则校验。
- **性能与内存**：在 `renderer.ts` 实现 `disposeObject3D` 修复地图切换与子弹/光束/冲击波/标记的 WebGL GPU 内存泄漏；消除 60 FPS 战绩表与训练营 DOM 抖动；粒子上限收敛到 `MAX_PARTICLES (320)`。
- **游戏性与渲染修复**：修复高地悬崖穿模、重装击退/眩晕死尸或无敌目标、狙击穿墙锁敌空放、高速子弹穿透、`CANYON DECK` 斜坡横置、A\* 不可达直线撞墙、触旗蓝方优先偏差、训练营第 4 步遗留 `carryingFlag`、视角平移 `yaw` 反转、高台点击偏移、技能悬停提示被裁切、眩晕冷却显示 `0.0s`、失焦卡键/卡框选、BGM 军鼓死代码等。
- **已发布版本**：[`v1.0.1`](https://github.com/bochi-z/flag-war/releases/tag/v1.0.1)（含 `flag-war-v1.0.1-web.zip`、`flag-war-v1.0.1-web.tar.gz`、`SHA256SUMS.txt`）。

### B. AI 响应时间、单元测试与交接文档（已合并至 `main`，PR #5，**未发布新 Release**）
1. **分难度 AI 指挥官响应时间**（`src/game/ai.ts`）：
   - `easy`（新兵 AI）：`0.75s – 1.25s` 响应窗口，常规巡逻周期 `1.20s`
   - `normal`（老兵 AI）：`0.35s – 0.60s` 响应窗口，常规巡逻周期 `0.65s`
   - `hard`（巅峰 AI）：`0.12s – 0.22s` 响应窗口，常规巡逻周期 `0.30s`
   - 仅作用于指挥官战术指令层（单位自动普攻保持即时响应）；全队共享统一响应计时器；检测到旗帜变动/持旗手变化/突然死亡/单位阵亡复活/近身威胁突入时开启响应窗口，倒计时期间不重置（防卡死）且常规巡逻不抢跑，到期后按最新战况同步下发全队指令。
   - 支持构造函数注入 `rng` 便于确定性测试，UI 保持不变。
2. **零依赖 Node 22 单元测试套件 + CI 接入**：
   - 新增 `npm test`（`tests/ai.test.ts` + `tests/core.test.ts`，共 15 个测试用例，本地 <1s 完成）。
   - 已接入 `deploy.yml` 与 `release.yml`，所有 PR、推送和未来发版前都会自动执行 `npm test`。

---

## 4. 已确立的设计与开发约束（新对话请继续遵守）

1. **安全底线**：禁止重新引入 `innerHTML` / `outerHTML` / `eval`；保持 `index.html` 的 CSP 有效；新增 GitHub Actions 工作流需遵循 job 级最小权限与输入校验。
2. **TypeScript 导入规范**：纯类型导入必须带 `type` 修饰符（如 `import { CLASS_SPECS, type UnitState } from './types'`），保证 Node 22 原生类型剥离执行 `npm test` 时不会因导出缺失报错，且满足 `tsconfig.json` 全部严格检查。
3. **WebGL 资源回收**：新增临时 3D 特效或地图物体时，销毁阶段必须走 `disposeObject3D`，切勿释放共享的 `pathDashGeom` 或 `SpriteBank` 纹理。
4. **地形与位移一致性**：任何位移/击退/分离逻辑均需通过 `canStepBetween` 校验高度差；斜坡计算与渲染共用 `getRampAxis`。
5. **AI 响应模型约定**：除非用户明确要求改版，保持“仅指挥官战术层 + 全队统一响应计时器 + 事件触发防重置 + 不改 UI”的既定设计。

---

## 5. 当前状态与常用命令

- **分支与发布状态**：
  - `main`：已合并 PR #4（`v1.0.1` 审计修复）与 PR #5（分难度 AI 响应时间 + 15 项单元测试 + CI 接入 + 文档更新），并自动部署至 GitHub Pages；无残留特性分支。
  - **最新已发布 Release**：[`v1.0.1`](https://github.com/bochi-z/flag-war/releases/tag/v1.0.1)（PR #5 内容当前位于 `main`，尚未打新版本标签发布）。
- **常用命令**：
  ```bash
  npm test        # Node 22 原生运行 tests/*.test.ts（无需安装额外测试框架）
  npm run build   # tsc --noEmit && vite build
  npm run dev     # 启动 Vite 开发服务器
  ```
- **受限环境提示**：若新对话运行在无法访问 `registry.npmjs.org` 的沙箱 VM 中，可直接执行 `npm test` 验证纯 TS 游戏逻辑，再通过 Push + PR 触发 GitHub Actions CI 完成 `tsc --noEmit && vite build` 全量验证。

---

## 6. 推荐的后续迭代方向

新对话可直接基于以下方向继续演进：
1. **按需发布 `v1.1.0`**：当前 `main` 已包含 AI 响应时间与单测体系；如需对外发版，将 `package.json` 版本号更新为 `1.1.0` 并创建 `v1.1.0` Release，即可由 `release.yml` 自动测试并打包上传产物。
2. **扩充核心战斗与边界单测**：为 `engine.ts` 的 `updateProjectiles`（线段防穿透）、`updateFlags`（近距公平归旗/抢旗）、`resolveUnitSeparation`（完全重叠脱困）及 `audio.ts` 节拍逻辑补充更细粒度单测。
3. **锁定依赖版本**：在具备 npm 外网的环境中生成并提交 `package-lock.json`，将 CI 中的 `npm install` 切换为 `npm ci` 以实现完全可复现构建。
4. **游戏体验扩展**：例如加入战局回放/小地图、支持自定义 AI 难度参数或增加第 4 张对称地图与新职业技能。
