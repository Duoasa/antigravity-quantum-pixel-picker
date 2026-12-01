<div align="center">

<img src="assets/logo.svg" width="96" height="96" alt="Antigravity Quantum Pixel Model Picker Logo" />

# Antigravity Quantum Pixel Model Picker

**A UI enhancement plugin for Google Antigravity's model selector — single-popover model list, WebGL2 thinking-level slider, and built-in usage view**

Native UI Parity · Top Models / Usage Tabs · WebGL2 Quantum Pixel Slider · Silky Drag & Crisp Magnetic Snap · Zero-ASAR Sidecar Plugin

[**English**](./README.md) · [**简体中文**](./README.zh-CN.md) · [**Quick Start**](#quick-start) · [**Preview**](#preview) · [**Shortcuts**](#shortcuts--controls) · [**Issues**](https://github.com/Duoasa/antigravity-quantum-pixel-picker/issues)

<p>
  <img src="https://img.shields.io/badge/Version-0.1.0-0f172a?style=flat-square" alt="Version 0.1.0" />
  <img src="https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%20%7C%20Linux-1e293b?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/Runtime-Node%2022%2B%20Zero--Deps-166534?style=flat-square" alt="Zero Dependencies" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563eb?style=flat-square" alt="License: MIT" /></a>
</p>

<p align="center">
  <img src="assets/screenshots/hero-dark.png" width="320" alt="Antigravity Quantum Pixel Model Picker — Models tab" />
  &nbsp;&nbsp;
  <img src="assets/screenshots/usage-dark.png" width="320" alt="Antigravity Quantum Pixel Model Picker — Usage tab" />
</p>

</div>

> [!NOTE]
> **Unofficial UI Plugin & Usage Notice**
>
> This is an independent community UI customization plugin and is not affiliated with or endorsed by Google LLC. It injects local frontend CSS/JS via loopback CDP (`127.0.0.1`) to restyle the model selector—without modifying `app.asar`, touching OAuth credentials, or sending model requests. Because runtime UI injection is not an officially supported Antigravity extension path, it may stop working after client updates and sits in a grey area under Google's Terms of Service; please use at your own discretion, and run `npm run remove` / `npm run uninstall:plugin` anytime to restore the native UI.

---

## Highlights

- **100% Native Antigravity Look & Feel**: Directly inherits live host CSS variables (`--popover`, `--card`, `--border`, `--foreground`, `--primary`, `--radius-*`) so dark/light themes, spacing, and borders blend seamlessly with Antigravity. Fixed-height popover (`418px`) switches between **Models** and **Usage** with zero layout jump.
- **Built-in Top-Tab Native Usage Panel**: Segmented **Models / Usage** tabs (quick-switch with `Tab`) read Antigravity's native `retrieveUserQuotaSummary` quota groups directly—showing weekly & 5-hour remaining percentages, reset countdowns, plan tier, and credits in a clean `0.5px` hairline layout (crisp white bars by default, Claude terracotta `#d97757` for Claude groups). Switching to Usage immediately tears down the WebGL context for `0fps` GPU usage.
- **QuotaView-Inspired WebGL2 Quantum Pixel Slider**: Faithfully adapts [QuotaView](https://github.com/Duoasa/QuotaView)'s `2.35px` quantum starlight lattice and 4-octave FBM mist shader, progressing across visible-spectrum energy tiers (**White → Cyan → Cobalt Blue → Violet-Purple**) with distinct drift velocities, particle morphology, and color palettes.
- **Silky 1:1 Drag + Crisp Magnetic Click**: Rounded-square knob (`22×22px`, `border-radius: 6px`) tracks the pointer 1:1 with zero lag when dragging, and snaps cleanly into place on track clicks or arrow keys. Reached tick dots hide automatically, and the quantum dissolve tail maintains an identical pixel lead (`60px`) across Low, Medium, and High.
- **Zero Hardcoding, Zero ASAR Patching, Zero Dependencies**: Runs on Node.js 22+ built-ins (`WebSocket`, `fetch`, `node:test`) with zero third-party npm packages. Bridges live model options, thinking levels, and per-model effort memory via CDP + React Fiber without touching `app.asar` or host SQLite databases.
- **Orchestrator Planner & Native Fallback**: Selecting `Orchestrator` reveals inline planner chips synced with the quantum thinking-level slider. Hold `Option/Alt` (or `Shift`) while clicking the model button anytime to open Antigravity's native menu.

---

## Preview

### 1. Fixed-Height Popover: Models & Usage Tabs

Replaces the bottom-left model trigger with a unified, fixed-height (`418px`) popover:
- **Models Tab**: Filterable model list on top + fixed quantum pixel thinking-level slider at the bottom—no nested submenus required.
- **Usage Tab**: Cardless `0.5px` hairline layout displaying native host quota pools (weekly & 5-hour remaining percentages and reset countdowns), with pure white progress bars and brand terracotta (`#d97757`) for Claude pools.

<p align="center">
  <img src="assets/screenshots/hero-dark.png" width="44%" alt="Models tab: model list and quantum pixel thinking-level slider" />
  &nbsp;&nbsp;
  <img src="assets/screenshots/usage-dark.png" width="44%" alt="Usage tab: 0.5px hairline layout and grouped quota progress bars" />
</p>

### 2. Four-Tier Quantum Pixel Thinking Slider

Each thinking level drives its own drift velocity, FBM mist density, linear quantum pulse fronts, and star-flash intensity. Switching tiers smoothly interpolates the same particle seeds at 120Hz fixed substeps—zero jumps or flicker:

| Thinking Level | Visual Style & Palette | Motion Parameters | Description |
| :--- | :--- | :--- | :--- |
| **Low** | Pure White / Silver + Compression Mist | Drift `-0.85 px/s` · Rate `1.0` | QuotaView `compactingContext`-style 4-octave FBM drifting cloud with locally coherent grains |
| **Medium** | Quantum Cyan-Teal (`#2dd4bf` / `#0d9488`) | Drift `-11.5 px/s` · Rate `1.18` | Balanced coherent quantum field with gentle transport pulses (~485nm) |
| **High** | Electric Cobalt Blue (`#60a5fa` / `#2563eb`) | Drift `-34.0 px/s` · Rate `1.95` | High-speed linear transport stream with zero snake-wave distortion (~455nm) |
| **Extra / Ultra / Max** | Adjacent Purple Spectrum (Indigo → Blue-Violet → Violet → Orchid → Magenta) | Drift `-40~-48 px/s` · Rate `2.25~2.55` | Dual-front linear quantum pulses + enhanced high-order star-flashes (~400nm) |

<p align="center">
  <img src="assets/screenshots/tiers-showcase.png" width="100%" alt="Low, Medium, High, and Extra High quantum pixel slider showcase" />
</p>

### 3. Orchestrator Dual-Core Planner & Lock Guard

When `Orchestrator` is selected, planner chips appear inline and stay synced with the quantum thinking-level slider. When the host trigger is genuinely locked, clicks are safely ignored.

<details>
<summary><strong>Technical Details: WebGL2 Quantum Shader, React Fiber Bridge & Safety Boundaries (Click to expand)</strong></summary>

- **WebGL2 Quantum Pixel Engine (`src/quantum-noise.js`)**:
  - Single-pass GLSL ES 3.00 full-screen triangle shader (with automatic Canvas 2D fallback), `2.35px` grain lattice, `4096`-cell periodic wrap, and integer avalanche hashing to prevent floating-point drift over long sessions.
  - Frontier dissolve is anchored directly to the normalized knob center with a constant `60px` organic feather tail across Low, Medium, and High.
  - Closing the popover or switching to the Usage tab destroys the WebGL context and cancels `requestAnimationFrame` (`0fps` idle cost). Respects `prefers-reduced-motion` with a clean static frame.
- **React Fiber Live Bridge (`src/host-bridge.js`)**:
  - Intercepts left-button `pointerdown / mousedown / click` on `[data-testid="model-selector-trigger"]` in the `document` capture phase (`0ms`) to prevent Radix/Base UI from opening the native dropdown.
  - Walks `__reactFiber$` (aligned to `stateNode.current`) to read `modelOptions`, `selectedModel`, `effortIndex`, `orchestratorPlanners`, `orchestratorPick`, and `conversationId`.
  - Commits via `setModelConfigByLabelForConversation`, falling back to `unwrappedSetSelectedModel` (with composer focus-steal protection) and `setCurrentModelConfigByLabel`.
  - Persists per-model and Orchestrator effort preferences in `localStorage` (`ag.codexModelPicker.effortMemory.v1`).
- **Zero-ASAR Safety Boundaries (`src/cdp-core.mjs` & `sidecars/daemon/main.mjs`)**:
  - The desktop integration connects over loopback CDP. A manual refresh in a desktop Usage tab runs the signed-in Antigravity CLI’s read-only `/usage` command. The CLI contacts Google and returns the CLI account's weekly and five-hour quota groups. [Official CLI usage documentation](https://antigravity.google/docs/cli/commands/usage)

</details>

---

## Quick Start

### Prerequisites

- **Node.js `>= 22.0.0`** (uses built-in `WebSocket`, `fetch`, and `node:test` — **zero external npm dependencies**, no `npm install` needed)
- **Antigravity Desktop** (`v2.33.0+` launched with `--remote-debugging-port=0` for loopback CDP)
- **Optional for manual refresh** — sign in once with the official Antigravity CLI (1.1.11 or later). The refresh button is available with the persistent sidecar in the loopback HTTPS desktop window. Opening Usage reuses the desktop quota cache for five minutes. Clicking refresh shows **CLI account** because the CLI and desktop sign-ins can differ.

### Option 1: Install as a Persistent Antigravity Sidecar Plugin (Recommended)

```bash
git clone https://github.com/Duoasa/antigravity-quantum-pixel-picker.git
cd antigravity-quantum-pixel-picker

# Deploys to ~/.gemini/config/plugins/antigravity-quantum-pixel-picker,
# pins the absolute Node binary path, and enables the sidecar in config.json
npm run install:plugin
```

Quit Antigravity completely and relaunch with `--remote-debugging-port=0`:

- **macOS**:
  ```bash
  open -a "/Applications/Antigravity.app" --args --remote-debugging-port=0
  ```
  > Optional shell alias in `~/.zshrc`:
  > ```bash
  > echo 'alias agy-open="open -a \"/Applications/Antigravity.app\" --args --remote-debugging-port=0"' >> ~/.zshrc
  > ```
- **Windows**:
  - **Recommended**: Right-click your `Antigravity` desktop/Start Menu shortcut → **Properties** → append ` --remote-debugging-port=0` to **Target** → click OK and relaunch via the shortcut.
  - **PowerShell (one-off)**:
    ```powershell
    & "$env:LOCALAPPDATA\Programs\Antigravity\Antigravity.exe" --remote-debugging-port=0
    ```
- **Linux**:
  ```bash
  antigravity --remote-debugging-port=0
  ```

Antigravity automatically starts the plugin Sidecar daemon and injects the picker within 2–3 seconds, persisting across reloads and new windows.

### Option 2: One-Off Injection / Hot-Reload Development

Try it without installing a persistent sidecar (instantly reversible):

```bash
npm run inject   # Inject once into currently open Antigravity windows
npm run watch    # Watch src/ and hot-reinject on every save
npm run remove   # Immediately remove and restore the native model menu
```

You can also open [preview/index.html](./preview/index.html) directly in any browser to preview and tweak the UI & quantum shader offline.

### Standard AI-Agent Install & Verification Flow

```bash
git clone https://github.com/Duoasa/antigravity-quantum-pixel-picker.git
cd antigravity-quantum-pixel-picker

# 1. Install plugin and enable sidecar in ~/.gemini/config/config.json
npm run install:plugin

# 2. Verify installation & active CDP port
npm run status
```

- Check `--status` JSON: confirm `installed: true` and `sidecarEnabled: true`.
  - `debugEndpointReachable` checks the live connection. Each eligible window in `windows` reports its picker status and bundle hash. A healthy window reports `mounted`; `waiting-for-dom` means the page is still loading.
  - After an upgrade, check `windows[].manualRefreshReady` and `cliPath`. If the window is mounted but the button is missing, restart the picker sidecar or relaunch Antigravity with the debug flag. Re-running the installer updates the pinned CLI path and preserves other plugin settings.
  - If `debugPort` is `null`, quit Antigravity (`⌘Q` on macOS) and relaunch with `--remote-debugging-port=0`.
- **Clean uninstall**:
  ```bash
  npm run remove && npm run uninstall:plugin
  ```

### Shortcuts & Controls

| Action | Behavior |
| :--- | :--- |
| **Left-click model trigger** | Toggle the Quantum Pixel Model Picker |
| **`Option/Alt` + click** (or `Shift` + click) | Bypass and open Antigravity's native menu |
| **`↑` / `↓`** | Navigate models |
| **`←` / `→`** | Adjust thinking level (magnetic snap) |
| **`Tab`** | Switch between **Models** and **Usage** tabs |
| **Click track / Drag knob** | Click snaps directly to stop; dragging > `3px` scrubs 1:1 and snaps on release |
| **`Enter` / `Esc`** | Select / Close popover |

### FAQ (`Antigravity v2.33.0+`)

- **Why did the picker revert to the native menu after an Antigravity auto-update?**
  Antigravity's built-in updater relaunches without CLI flags, so `DevToolsActivePort` is not created on that launch. Quit Antigravity and reopen it with `--remote-debugging-port=0` (or via your updated shortcut) to restore automatically.
- **Does this modify Antigravity binaries or break official features?**
  No. Everything runs via loopback CDP injection without touching `app.asar` or host databases. Run `npm run remove` to restore the native UI in under a second.

<details>
<summary><strong>CLI Commands & Repository Structure (Click to expand)</strong></summary>

#### Maintenance Commands

```bash
npm run inject           # One-shot inject into open Antigravity windows
npm run watch            # Watch src/ for live hot-reload
npm run remove           # Remove injected styles & controller
npm run install:plugin   # Install to ~/.gemini/config/plugins/antigravity-quantum-pixel-picker
npm run uninstall:plugin # Remove plugin directory & sidecar config entry
npm run status           # Inspect install state, sidecar flag, and DevToolsActivePort
npm test                 # Run Node built-in unit tests
```

Set `PICKER_CHROME_BINARY` to a local Chrome or Chromium executable when running `npm test` to include the browser reload regression.

#### Directory Structure

```text
antigravity-quantum-pixel-picker/
├── plugin.json                 # Antigravity native plugin manifest
├── LICENSE                     # MIT License
├── README.md                   # English documentation (default)
├── README.zh-CN.md             # Simplified Chinese documentation
├── assets/
│   ├── logo.svg                # Plugin & README vector logo
│   └── screenshots/            # Real-host preview screenshots
├── sidecars/daemon/
│   ├── sidecar.json            # Sidecar manifest
│   └── main.mjs                # Loopback CDP daemon & reload persistence
├── src/
│   ├── host-bridge.js          # React Fiber bridge, lock guard & effort memory
│   ├── quantum-noise.js        # QuotaView-inspired WebGL2 quantum noise & FBM cloud shader
│   ├── codex-picker.css        # Native-aligned Antigravity dark/light styles
│   ├── codex-picker.js         # 0ms trigger interception, tabs & slider controller
│   └── cdp-core.mjs            # Zero-dep CDP WebSocket client & bundle builder
├── tools/
│   ├── inject.mjs              # One-shot / --watch / --remove CLI
│   └── install-plugin.mjs      # Plugin installer, status check & uninstaller
├── preview/
│   └── index.html              # Offline interactive browser preview
└── test/
    ├── host-bridge.test.mjs    # React Fiber bridge & lock-state tests
    └── cdp-and-picker.test.mjs # CDP bundler, quantum presets & UI lifecycle tests
```

</details>

---

## License & Credits

- Licensed under the **[MIT License](./LICENSE)** (`Copyright (c) 2026 Duoasa`).
- Quantum pixel lattice and compression-context mist shaders adapted from [**Duoasa/QuotaView**](https://github.com/Duoasa/QuotaView).
- Zero-ASAR CDP injection and React Fiber host-bridging patterns inspired by [**RMvdesi/obsidian-prism**](https://github.com/RMvdesi/obsidian-prism) and [**LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider**](https://github.com/LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider).
