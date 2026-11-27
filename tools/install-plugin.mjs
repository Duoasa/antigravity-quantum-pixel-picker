#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT_DIR, PORT_FILE, readDebugPort } from '../src/cdp-core.mjs';

const PLUGIN_NAME = 'antigravity-quantum-pixel-picker';
const PLUGINS_ROOT = path.join(os.homedir(), '.gemini', 'config', 'plugins');
const TARGET_DIR = path.join(PLUGINS_ROOT, PLUGIN_NAME);

const COPY_ITEMS = ['plugin.json', 'package.json', 'assets', 'src', 'sidecars', 'tools'];

const args = new Set(process.argv.slice(2));

if (args.has('--status')) {
  const installed = fs.existsSync(path.join(TARGET_DIR, 'plugin.json'));
  const debugPort = readDebugPort(PORT_FILE);
  console.log(
    JSON.stringify(
      {
        pluginName: PLUGIN_NAME,
        targetDir: TARGET_DIR,
        installed,
        portFile: PORT_FILE,
        debugPort,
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

console.log(`[quantum-pixel-picker] Installed Antigravity plugin to:\n  ${TARGET_DIR}`);
console.log(
  `\n下一步：\n` +
    `1. 确保 Antigravity 带 --remote-debugging-port=0 启动：\n` +
    `   open -a "/Applications/Antigravity.app" --args --remote-debugging-port=0\n` +
    `2. Antigravity 会自动发现该插件并启动 Sidecar 守护进程；也可以直接运行 npm run inject 立即生效。`
);
