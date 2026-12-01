<div align="center">

<img src="assets/logo.svg" width="96" height="96" alt="Antigravity Quantum Pixel Model Picker Logo" />

# Antigravity Quantum Pixel Model Picker · 反重力量子像素模型选择器

**Google Antigravity 模型选择器 UI 美化插件 — 单浮层模型切换、WebGL2 量子像素思考滑块与内置用量面板**

原生 UI 零违和 · 顶部模型 / 用量切换 · WebGL2 量子像素滑块 · 丝滑拖动与干脆磁吸 · 零改包常驻插件

[**English**](./README.md) · [**简体中文**](./README.zh-CN.md) · [**快速安装指南**](#快速安装指南-quick-start) · [**界面预览**](#界面预览) · [**快捷键与操作**](#快捷键与操作) · [**问题反馈 (Issues)**](https://github.com/Duoasa/antigravity-quantum-pixel-picker/issues)

<p>
  <img src="https://img.shields.io/badge/Version-0.1.0-0f172a?style=flat-square" alt="Version 0.1.0" />
  <img src="https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%20%7C%20Linux-1e293b?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/Runtime-Node%2022%2B%20Zero--Deps-166534?style=flat-square" alt="Zero Dependencies" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563eb?style=flat-square" alt="License: MIT" /></a>
</p>

<p align="center">
  <img src="assets/screenshots/hero-dark.png" width="320" alt="Antigravity Quantum Pixel Model Picker 模型选择页预览" />
  &nbsp;&nbsp;
  <img src="assets/screenshots/usage-dark.png" width="320" alt="Antigravity Quantum Pixel Model Picker 顶部 Tab 用量页预览" />
</p>

</div>

> [!NOTE]
> **非官方插件与使用提示**
>
> 本项目为独立开源社区的界面美化插件，与 Google LLC 无隶属或官方背书关系。插件仅通过本机 `127.0.0.1` CDP 注入前端样式与交互脚本以美化模型选择器，不修改 `app.asar`、不触碰 OAuth 凭证，也不会发起额外的模型调用。由于运行时 UI 注入并非 Antigravity 官方支持的扩展方式，客户端更新后可能失效，且在服务条款层面存在一定灰色地带，请按需自行评估使用；随时可执行 `npm run remove` 与 `npm run uninstall:plugin` 一键恢复原生界面。

---

## 亮点

- **与 Antigravity 原生界面完全统一**：直接继承宿主 `--popover`、`--card`、`--border`、`--foreground`、`--primary` 等实时 CSS 变量，圆角、间距、深浅主题与宿主原生浮层浑然一体，固定等高浮层在「模型 / 用量」间无缝切换零跳动。
- **顶部 Tab 原生用量面板**：内建 **模型 / 用量** 顶部分段切换（支持 `Tab` 键快切），直接读取宿主原生 `retrieveUserQuotaSummary` 额度分组（每周额度与 5 小时额度剩余百分比、重置倒计时、套餐与积分），`0.5px` 细线排版，默认纯白进度条、Claude 分组自动匹配品牌陶土色（`#d97757`），切至用量页自动销毁 WebGL 上下文零 GPU 占用。
- **QuotaView 同款 WebGL2 量子像素思考滑块**：移植自 [QuotaView](https://github.com/Duoasa/QuotaView) 的 `2.35px` 量子星尘晶格与 4-octave FBM 云雾着色器，按可见光能量顺序递增呈现 **白 → 青 → 蓝 → 紫** 四档独立物理流速、粒子形态与色彩语言。
- **丝滑拖动 + 干脆磁吸点击手感**：圆角正方形滑块（`22×22px`）拖动时 1:1 零延迟跟手，点击轨道或按方向键切档时触发克制紧致的磁吸落位；已达档位的刻度点自动隐去，低/中/高档量子拖尾严格保持一致的超前长度。
- **零硬编码、零改包、零依赖**：基于 Node 22+ 原生能力（无任何第三方 npm 包），通过 CDP 注入与 React Fiber 实时读写宿主模型列表与推理档位，不修改 `app.asar` 与本地数据库，按模型自动记忆上次使用的思考档位。
- **Orchestrator 双核与原生兜底**：选中 `Orchestrator` 时浮层内直接切换主规划核并调节其思考档位；日常按住 `Option/Alt`（或 `Shift`）点击模型按钮即可随时透传打开 Antigravity 原生菜单。

---

## 界面预览

### 1. 整体外观：顶部 Tab 等高切换（模型 / 用量）

直接接管左下角模型触发按钮，浮层固定等高（`418px`），顶部原生分段 Tab 在 **模型列表** 与 **用量配额** 间无缝切换零位移：
- **Models 页**：上方筛选与滚动模型列表、底部固定量子像素思考滑块，无需钻进二级子菜单。
- **Usage 页**：无卡片 `0.5px` 细线分割排版，展示宿主原生分组额度（每周 / 5 小时剩余百分比与重置倒计时），默认纯白进度条、Claude 分组自动采用品牌陶土橙（`#d97757`）。

<p align="center">
  <img src="assets/screenshots/hero-dark.png" width="44%" alt="Models 标签页：滚动模型列表与底部量子像素思考滑块" />
  &nbsp;&nbsp;
  <img src="assets/screenshots/usage-dark.png" width="44%" alt="Usage 标签页：0.5px 细线排版与分组额度进度条" />
</p>

### 2. 四档量子像素思考滑块

不同思考档位实时驱动量子噪点着色器的漂移速度、云雾浓度、量子脉冲与星闪强度，切换时同一批粒子种子经 120Hz 连续积分平滑加减速与变色，绝无跳帧闪烁：

| 思考档位 | 视觉形态与配色 | 动力学参数 | 说明 |
| :--- | :--- | :--- | :--- |
| **Low** | 纯白 / 银白 + 压缩上下文云雾 | 漂移 `-0.85 px/s` · 速率 `1.0` | QuotaView `compactingContext` 同款 FBM 漂移云雾与局部聚合量子微粒 |
| **Medium** | 量子青碧 (`#2dd4bf` / `#0d9488`) | 漂移 `-11.5 px/s` · 速率 `1.18` | 均衡相干量子场，温和传输脉冲（~485nm） |
| **High** | 电光钴蓝 (`#60a5fa` / `#2563eb`) | 漂移 `-34.0 px/s` · 速率 `1.95` | 高速线性传输流，无蛇形摆动（~455nm） |
| **Extra / Ultra / Max** | 紫光谱色带（靛蓝 → 电蓝紫 → 量子紫 → 兰花紫 → 玫紫） | 漂移 `-40~-48 px/s` · 速率 `2.25~2.55` | 双前沿线性量子脉冲 + 强化高阶星闪（~400nm） |

<p align="center">
  <img src="assets/screenshots/tiers-showcase.png" width="100%" alt="Low / Medium / High / Extra High 四档量子像素思考滑块实机截图" />
</p>

### 3. Orchestrator 双核规划与运行中锁定保护

选中 `Orchestrator` 时自动展开主规划核选择芯片，并与下方量子像素滑块联动调节规划核思考档位；当 Agent 正在生成（运行中锁定）时自动禁点防误触。

<details>
<summary><strong>技术细节：WebGL2 量子着色器、React Fiber 桥接与零改包边界（点击展开）</strong></summary>

- **WebGL2 量子像素引擎（`src/quantum-noise.js`）**：
  - 采用 GLSL ES 3.00 单遍全屏三角形渲染（自动降级至 Canvas 2D），内置 `2.35px` 晶格间距、`4096` 周期取模环绕与整数雪崩哈希，杜绝长时运行浮点坐标退化；
  - 滑块前沿以滑块中心实际归一化坐标驱动固定像素羽化拖尾（`60px`），确保 `Low / Medium / High` 三档拖尾超出滑块的距离严格一致；
  - 浮层关闭时立即销毁 WebGL 上下文并停止 `requestAnimationFrame`（常驻 `0fps` 零 GPU 占用），同时尊重系统 `prefers-reduced-motion` 自动切为静帧渲染。
- **React Fiber 实时桥接（`src/host-bridge.js`）**：
  - 在 `document` 捕获阶段 `0ms` 拦截 `[data-testid="model-selector-trigger"]` 的左键 `pointerdown / mousedown / click`，阻止 Radix/Base UI 弹出原生下拉；
  - 沿触发节点的 `__reactFiber$`（自动对齐 `stateNode.current` 避免读到过期 alternate）向上读取 `modelOptions`、`selectedModel`、`effortIndex`、`orchestratorPlanners`、`orchestratorPick` 与 `conversationId`；
  - 写回优先调用宿主 `setModelConfigByLabelForConversation`，依次降级至 `unwrappedSetSelectedModel`（带编辑器防抢焦点保护）与 `setCurrentModelConfigByLabel`；
  - 独立 `localStorage` 键（`ag.codexModelPicker.effortMemory.v1`）分别记忆普通模型与 Orchestrator 规划核的上次思考档位。
- **零改包安全边界（`src/cdp-core.mjs` & `sidecars/daemon/main.mjs`）**：
  - 桌面集成使用本机回环 CDP。点击用量页的刷新按钮时，守护进程运行官方 CLI 的只读 `/usage` 命令。由 CLI 向 Google 查询该账号的每周与 5 小时额度。[官方 CLI 用量文档](https://antigravity.google/docs/cli/commands/usage)

</details>

---

## 快速安装指南 (Quick Start)

### 前置要求

- **Node.js `>= 22.0.0`**（仅使用内置 `WebSocket`、`fetch` 与 `node:test`，**零外部 npm 依赖**，无需执行 `npm install`）
- **Antigravity 桌面端**（`v2.33.0+` 需带 `--remote-debugging-port=0` 启动以开启本机回环调试端口）
- **手动刷新用量**需要安装并登录官方 Antigravity CLI 1.1.11 或更高版本。常驻守护进程连接到本机 HTTPS 桌面窗口后，按钮会出现在「用量」页。打开页面时优先使用 5 分钟缓存，点击刷新后显示「CLI 账户」，桌面端和 CLI 可以登录不同账号。

### 方式一：部署为 Antigravity 原生常驻插件（推荐）

```bash
git clone https://github.com/Duoasa/antigravity-quantum-pixel-picker.git
cd antigravity-quantum-pixel-picker

# 部署至 ~/.gemini/config/plugins/antigravity-quantum-pixel-picker
# 并自动写入本机 Node 绝对路径到 sidecar.json，同时在 config.json 启用 Sidecar
npm run install:plugin
```

随后完全退出当前 Antigravity，并按你的操作系统使用 `--remote-debugging-port=0` 重新打开：

- **macOS**：
  ```bash
  open -a "/Applications/Antigravity.app" --args --remote-debugging-port=0
  ```
  > 建议写入 `~/.zshrc` 方便日常一键启动：
  > ```bash
  > echo 'alias agy-open="open -a \"/Applications/Antigravity.app\" --args --remote-debugging-port=0"' >> ~/.zshrc
  > ```
- **Windows**：
  - **推荐**：右键桌面或开始菜单的 `Antigravity` 快捷方式 → **属性** → 在 **目标 (Target)** 末尾追加一个空格与 `--remote-debugging-port=0` → 确定后通过快捷方式重开。
  - **PowerShell 临时启动**：
    ```powershell
    & "$env:LOCALAPPDATA\Programs\Antigravity\Antigravity.exe" --remote-debugging-port=0
    ```
- **Linux**：
  ```bash
  antigravity --remote-debugging-port=0
  ```

打开后 Antigravity 会自动拉起插件自带的 Sidecar 守护进程并在 2~3 秒内完成注入，刷新或新开窗口也会自动保持生效。

### 方式二：免安装单次体验 / 本地热重载开发

不想安装常驻 Sidecar 时，可在源码目录直接注入当前已打开的 Antigravity 窗口（随时一键还原）：

```bash
npm run inject   # 单次实时注入当前 Antigravity 窗口
npm run watch    # 监听 src/ 改动自动热重载到 Antigravity
npm run remove   # 立即移除注入，100% 恢复原生模型菜单
```

也可以直接用浏览器打开 [preview/index.html](./preview/index.html) 离线预览并调校参数，无需连接 Antigravity。

### AI 助手代装标准流程 & 排查清单

如果你让 AI 助手（Antigravity / Claude Code / Codex）代为安装，请按以下标准步骤执行与验收：

```bash
git clone https://github.com/Duoasa/antigravity-quantum-pixel-picker.git
cd antigravity-quantum-pixel-picker

# 1. 部署常驻插件（同步源码、锁定 Node 路径并在 config.json 启用 Sidecar）
npm run install:plugin

# 2. 自检安装状态与本地调试端口
npm run status
```

- **核对 `--status` 输出**：确认返回 JSON 中 `installed: true` 且 `sidecarEnabled: true`；
  - `debugEndpointReachable` 显示调试端口能否连接。`windows` 列出每个匹配窗口的选择器状态和代码哈希。`mounted` 表示已经挂载，`waiting-for-dom` 表示正在等待页面加载。
  - 覆盖升级后，可检查 `windows[].manualRefreshReady` 和 `cliPath`。窗口已挂载但缺少按钮时，重启选择器的守护进程，或带调试参数重新打开 Antigravity。再次运行安装脚本可更新 CLI 路径，并保留其他插件配置。
  - 若 `debugPort: null`，说明当前运行中的 Antigravity 未带 `--remote-debugging-port=0` 启动（常见于客户端在线自动更新后裸启），完全退出（macOS `⌘Q`）后按上面带参命令重开即可。
- **一键干净卸载**：
  ```bash
  npm run remove && npm run uninstall:plugin
  ```

### 快捷键与操作

| 操作 | 效果 |
| :--- | :--- |
| **左键点击模型按钮** | 打开 / 关闭量子像素模型选择器 |
| **`Option/Alt` + 点击模型按钮**（或 `Shift` + 点击） | 绕过拦截，直接呼出 Antigravity 原生菜单 |
| **`↑` / `↓`** | 切换模型 |
| **`←` / `→`** | 切换思考档位（紧致磁吸落位） |
| **`Tab`** | 在「模型」与「用量」顶部标签页之间切换 |
| **点击轨道 / 拖拽滑块** | 点击紧致磁吸切档；拖拽超过 `3px` 丝滑 1:1 跟手，松手吸附 |
| **`Enter` / `Esc`** | 确认选中 / 关闭浮层 |

### 常见问题与 `Antigravity v2.33.0+` 兼容说明 (FAQ)

- **为什么客户端在线更新后界面暂时回到原生菜单？**
  Antigravity 在线自动更新重启时默认不携带命令行参数，导致 `DevToolsActivePort` 未生成。完全退出客户端后，通过带 `--remote-debugging-port=0` 的命令或快捷方式重开一次即可自动恢复。
- **会修改 Antigravity 安装包或影响官方功能吗？**
  不会。全部逻辑均在运行时通过本机回环 CDP 注入前端页面，不改动 `app.asar` 或数据库；执行 `npm run remove` 可在 1 秒内无痕还原。

<details>
<summary><strong>命令行维护工具与仓库目录结构（点击展开）</strong></summary>

#### 常用开发与维护命令

```bash
npm run inject           # 单次实时注入当前已打开的 Antigravity 窗口
npm run watch            # 监听 src/ 改动自动热重载
npm run remove           # 移除全部注入样式与组件，恢复宿主原生界面
npm run install:plugin   # 部署至 ~/.gemini/config/plugins/antigravity-quantum-pixel-picker
npm run uninstall:plugin # 卸载本地插件目录并清理 Sidecar 配置
npm run status           # 查看插件安装、Sidecar 与 DevToolsActivePort 状态
npm test                 # 运行 Node 内置单元测试套件
```

运行 `npm test` 时，将 `PICKER_CHROME_BINARY` 设为本机 Chrome 或 Chromium 的可执行文件路径，即可一并运行真实浏览器的重载回归测试。

#### 仓库目录结构

```text
antigravity-quantum-pixel-picker/
├── plugin.json                 # Antigravity 原生插件清单
├── LICENSE                     # MIT 开源许可证
├── README.md                   # 英文文档（默认）
├── README.zh-CN.md             # 简体中文文档
├── assets/
│   ├── logo.svg                # 插件与 README 矢量图标
│   └── screenshots/            # 实机预览截图
├── sidecars/daemon/
│   ├── sidecar.json            # Sidecar 守护进程配置（自动跟随宿主启动）
│   └── main.mjs                # 监听 DevToolsActivePort 并通过 CDP 注入与重载保活
├── src/
│   ├── host-bridge.js          # React Fiber 读写、锁态检测、按模型记忆思考档位
│   ├── quantum-noise.js        # QuotaView 同款 WebGL2 量子噪点 & 云雾 & 脉冲着色器
│   ├── codex-picker.css        # Antigravity 原生变量对齐深浅双主题样式
│   ├── codex-picker.js         # 0ms 事件拦截、圆角方形滑块与弹窗控制器
│   └── cdp-core.mjs            # 零依赖 CDP WebSocket 客户端与单包组装器
├── tools/
│   ├── inject.mjs              # 单次注入 / --watch 热重载 / --remove 卸载脚本
│   └── install-plugin.mjs      # 安装、状态自检与卸载工具
├── preview/
│   └── index.html              # 离线交互预览页（含深浅主题与运行锁模拟）
└── test/
    ├── host-bridge.test.mjs    # React Fiber 桥接与档位记忆单测
    └── cdp-and-picker.test.mjs # CDP 打包、量子噪点预设与弹窗生命周期单测
```

</details>

---

## 开源协议与致谢 (License & Credits)

- 本项目采用 **[MIT License](./LICENSE)** 开源（`Copyright (c) 2026 Duoasa`）。
- 量子像素噪点晶格与压缩上下文云雾着色器改编自 [**Duoasa/QuotaView**](https://github.com/Duoasa/QuotaView)。
- 零改包 CDP 注入与 React Fiber 宿主桥接思路参考了 [**RMvdesi/obsidian-prism**](https://github.com/RMvdesi/obsidian-prism) 与 [**LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider**](https://github.com/LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider)。
