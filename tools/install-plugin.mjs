#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT_DIR, PORT_FILE, readDebugPort, listEligiblePages, CdpSession, PICKER_STATE_EXPRESSION } from '../src/cdp-core.mjs';

const PLUGIN_NAME = 'antigravity-quantum-pixel-picker';
const SIDECAR_ID = `${PLUGIN_NAME}/daemon`;
const CONFIG_ROOT = path.join(os.homedir(), '.gemini', 'config');
const CONFIG_JSON_PATH = path.join(CONFIG_ROOT, 'config.json');
const PLUGINS_ROOT = path.join(CONFIG_ROOT, 'plugins');
const TARGET_DIR = path.join(PLUGINS_ROOT, PLUGIN_NAME);

const COPY_ITEMS = ['plugin.json', 'package.json', 'assets', 'src', 'sidecars', 'tools'];

function readGlobalConfig() {
  try {
    if (!fs.existsSync(CONFIG_JSON_PATH)) return {};
    const parsed = JSON.parse(fs.readFileSync(CONFIG_JSON_PATH, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return null;
  }
}

function setSidecarEnabledInConfig(enabled) {
  const cfg = readGlobalConfig();
  if (cfg === null) {
    console.warn(`[quantum-pixel-picker] Warning: could not parse ${CONFIG_JSON_PATH}; skipping sidecar auto-enable.`);
    return false;
  }
  if (!cfg.sidecars || typeof cfg.sidecars !== 'object' || Array.isArray(cfg.sidecars)) {
    cfg.sidecars = {};
  }
  if (enabled) {
    cfg.sidecars[SIDECAR_ID] = { ...(cfg.sidecars[SIDECAR_ID] || {}), enabled: true };
    delete cfg.sidecars['codex-model-picker/daemon'];
  } else {
    delete cfg.sidecars[SIDECAR_ID];
  }
  fs.mkdirSync(CONFIG_ROOT, { recursive: true });
  const tmpPath = `${CONFIG_JSON_PATH}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpPath, CONFIG_JSON_PATH);
  return true;
}

const args = new Set(process.argv.slice(2));

async function inspectLiveWindows(port) {
  let pages;
  try {
    pages = port ? await listEligiblePages(port) : null;
  } catch {
    pages = null;
  }
  const windows = await Promise.all((pages || []).map(async (page) => {
    let session;
    try {
      session = await CdpSession.connect(page.webSocketDebuggerUrl);
      return await session.evaluate(PICKER_STATE_EXPRESSION);
    } catch {
      return { status: 'unreachable' };
    } finally {
      session?.close();
    }
  }));
  return { debugEndpointReachable: pages !== null, windows };
}

if (args.has('--status')) {
  const installed = fs.existsSync(path.join(TARGET_DIR, 'plugin.json'));
  const cfg = readGlobalConfig();
  const sidecarEnabled = Boolean(cfg?.sidecars?.[SIDECAR_ID]?.enabled);
  const debugPort = readDebugPort(PORT_FILE);
  console.log(
    JSON.stringify(
      {
        pluginName: PLUGIN_NAME,
        sidecarId: SIDECAR_ID,
        targetDir: TARGET_DIR,
        installed,
        sidecarEnabled,
        portFile: PORT_FILE,
        debugPort,
        ...await inspectLiveWindows(debugPort),
      },
      null,
      2
    )
  );
  process.exit(0);
}

if (args.has('--uninstall')) {
  if (fs.existsSync(TARGET_DIR)) {
    fs.rmSync(TARGET_DIR, { recursive: true, force: true });
    console.log(`[quantum-pixel-picker] Uninstalled plugin from ${TARGET_DIR}`);
  } else {
    console.log(`[quantum-pixel-picker] Plugin not installed at ${TARGET_DIR}`);
  }
  setSidecarEnabledInConfig(false);
  process.exit(0);
}

fs.mkdirSync(TARGET_DIR, { recursive: true });
for (const item of COPY_ITEMS) {
  const src = path.join(ROOT_DIR, item);
  const dst = path.join(TARGET_DIR, item);
  fs.cpSync(src, dst, { recursive: true, force: true });
}

// Pin absolute Node binary path in installed sidecar.json so macOS GUI launches always resolve node
const installedSidecarPath = path.join(TARGET_DIR, 'sidecars', 'daemon', 'sidecar.json');
if (fs.existsSync(installedSidecarPath)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(installedSidecarPath, 'utf8'));
    manifest.command = process.execPath;
    fs.writeFileSync(installedSidecarPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  } catch {}
}

// Enable plugin sidecar in ~/.gemini/config/config.json (Antigravity disables sidecars by default)
const enabledSidecar = setSidecarEnabledInConfig(true);

console.log(`[quantum-pixel-picker] Installed Antigravity plugin to:\n  ${TARGET_DIR}`);
console.log(`[quantum-pixel-picker] Sidecar "${SIDECAR_ID}" enabled in ${CONFIG_JSON_PATH}: ${enabledSidecar}`);
console.log(
  `\n下一步：\n` +
    `1. 确保 Antigravity 带 --remote-debugging-port=0 启动：\n` +
    `   open -a "/Applications/Antigravity.app" --args --remote-debugging-port=0\n` +
    `2. Antigravity 会自动拉起 Sidecar 守护进程并持续保活；也可运行 npm run inject 立即注入当前窗口。`
);
