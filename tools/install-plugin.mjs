#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT_DIR, PORT_FILE, readDebugPort, listEligiblePages, CdpSession, PICKER_STATE_EXPRESSION } from '../src/cdp-core.mjs';
import { findAgy } from '../src/cli-usage.mjs';

const PLUGIN_NAME = 'antigravity-quantum-pixel-picker';
const SIDECAR_ID = PLUGIN_NAME + '/daemon';
const CONFIG_ROOT = path.join(os.homedir(), '.gemini', 'config');
const CONFIG_JSON_PATH = path.join(CONFIG_ROOT, 'config.json');
const TARGET_DIR = path.join(CONFIG_ROOT, 'plugins', PLUGIN_NAME);
const SIDECAR = 'sidecars/daemon/sidecar.json';
const RUNTIME = ['LICENSE', 'plugin.json', 'package.json', 'assets/logo.svg', 'src', 'sidecars', 'tools'];

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readConfig() {
  let raw;
  try { raw = fs.readFileSync(CONFIG_JSON_PATH, 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return {}; throw error; }
  let cfg;
  try { cfg = JSON.parse(raw); }
  catch { throw new Error('Could not parse ' + CONFIG_JSON_PATH); }
  if (!object(cfg) || (cfg.sidecars !== undefined && !object(cfg.sidecars)) ||
      (cfg.sidecars?.[SIDECAR_ID] !== undefined && !object(cfg.sidecars[SIDECAR_ID]))) {
    throw new Error('Invalid sidecar configuration in ' + CONFIG_JSON_PATH);
  }
  return cfg;
}

function writeEnabled(enabled, staging) {
  // Re-read after staging to preserve other settings updated during the copy.
  const cfg = readConfig();
  const original = JSON.stringify(cfg);
  if (enabled) {
    cfg.sidecars ??= {};
    cfg.sidecars[SIDECAR_ID] = { ...cfg.sidecars[SIDECAR_ID], enabled: true };
    delete cfg.sidecars['codex-model-picker/daemon'];
  } else if (cfg.sidecars) {
    delete cfg.sidecars[SIDECAR_ID];
  }
  if (JSON.stringify(cfg) === original) return;
  const temp = path.join(staging, 'config.json');
  const destination = fs.existsSync(CONFIG_JSON_PATH) ? fs.realpathSync(CONFIG_JSON_PATH) : CONFIG_JSON_PATH;
  fs.writeFileSync(temp, JSON.stringify(cfg, null, 2) + '\n', { mode: 0o600 });
  if (fs.existsSync(destination)) fs.chmodSync(temp, fs.statSync(destination).mode & 0o777);
  fs.renameSync(temp, destination);
}

async function inspectLiveWindows(port) {
  let pages;
  try { pages = port ? await listEligiblePages(port) : null; }
  catch { pages = null; }
  const windows = await Promise.all((pages || []).map(async page => {
    let session;
    try {
      session = await CdpSession.connect(page.webSocketDebuggerUrl);
      const state = await session.evaluate(PICKER_STATE_EXPRESSION);
      const manualRefreshReady = await session.evaluate("document.documentElement?.getAttribute('data-ag-cli-usage') === 'ready'");
      return { ...state, manualRefreshReady };
    } catch {
      return { status: 'unreachable' };
    } finally { session?.close(); }
  }));
  return { debugEndpointReachable: pages !== null, windows };
}

function install(staging) {
  const next = path.join(staging, 'next');
  fs.mkdirSync(next);
  const agy = findAgy();
  // Stage the entire runtime before publishing even one file. Leave unrelated
  // files in existing checkouts and installations alone.
  for (const item of RUNTIME) {
    const source = path.join(ROOT_DIR, item);
    if (item === 'LICENSE' && !fs.existsSync(source)) continue; // older installed copies
    fs.cpSync(source, path.join(next, item), { recursive: true });
  }
  const manifestPath = path.join(next, SIDECAR);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.command = process.execPath;
  manifest.args = agy ? ['main.mjs', agy] : ['main.mjs'];
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

  const wasInstalled = fs.existsSync(path.join(TARGET_DIR, 'plugin.json'));
  let daemonChanged = false;
  const changes = [];
  try {
    for (const rel of fs.readdirSync(next, { recursive: true })) {
      const source = path.join(next, rel);
      if (!fs.statSync(source).isFile()) continue;
      const dest = path.join(TARGET_DIR, rel);
      if (fs.existsSync(dest) && fs.readFileSync(source).equals(fs.readFileSync(dest))) continue;
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      let backup;
      if (fs.existsSync(dest)) {
        backup = path.join(staging, 'backup-' + changes.length);
        fs.copyFileSync(dest, backup);
      }
      fs.renameSync(source, dest);
      changes.push({ dest, backup });
      if (rel.startsWith('sidecars' + path.sep) || ['cli-usage.mjs', 'cdp-core.mjs'].includes(path.basename(rel))) daemonChanged = true;
    }
    writeEnabled(true, staging);
  } catch (error) {
    for (const { dest, backup } of changes.reverse()) {
      if (backup) fs.renameSync(backup, dest);
      else fs.rmSync(dest, { force: true });
    }
    throw error;
  }
  console.log('Installed and enabled ' + SIDECAR_ID + ' in ' + TARGET_DIR);
  console.log(agy ? 'Manual refresh CLI: ' + agy : 'Manual refresh needs the official agy CLI. The model picker can run without it.');
  if (wasInstalled && daemonChanged) console.log('Restart the picker sidecar to load the updated daemon, or relaunch Antigravity with --remote-debugging-port=0.');

}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has('--status')) {
    const installed = fs.existsSync(path.join(TARGET_DIR, 'plugin.json'));
    let configError;
    let sidecarEnabled = false;
    try { sidecarEnabled = readConfig().sidecars?.[SIDECAR_ID]?.enabled === true; }
    catch (error) { configError = error.message; }
    let pinned;
    try { pinned = JSON.parse(fs.readFileSync(path.join(TARGET_DIR, SIDECAR), 'utf8')).args?.[1]; } catch {}
    const debugPort = readDebugPort();
    console.log(JSON.stringify({
      pluginName: PLUGIN_NAME, sidecarId: SIDECAR_ID, targetDir: TARGET_DIR, installed, sidecarEnabled,
      configError, cliPath: findAgy(pinned), portFile: PORT_FILE, debugPort, ...await inspectLiveWindows(debugPort),
    }, null, 2));
    return;
  }
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Node.js 22 or later is required');
  readConfig();
  fs.mkdirSync(CONFIG_ROOT, { recursive: true });
  const staging = fs.mkdtempSync(path.join(CONFIG_ROOT, '.picker-install-'));
  try {
    if (args.has('--uninstall')) {
      writeEnabled(false, staging);
      fs.rmSync(TARGET_DIR, { recursive: true, force: true });
      console.log('Uninstalled ' + PLUGIN_NAME);
    } else {
      install(staging);
      const live = await inspectLiveWindows(readDebugPort());
      if (!live.debugEndpointReachable) {
        console.log('Desktop connection unavailable. Launch Antigravity with --remote-debugging-port=0.');
      } else {
        const ready = live.windows.filter(w => w.status === 'mounted' && w.manualRefreshReady).length;
        console.log('Desktop windows ready for manual refresh: ' + ready + '/' + live.windows.length + '. Run npm run status for details.');
      }
    }
  } finally { fs.rmSync(staging, { recursive: true, force: true }); }
}

main().catch(error => {
  console.error('[quantum-pixel-picker] ' + error.message);
  process.exitCode = 1;
});
