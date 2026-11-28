import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildInjectBundle,
  CdpSession,
  listEligiblePages,
  PORT_FILE,
  readDebugPort,
} from '../../src/cdp-core.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..', '..');

const POLL_INTERVAL_MS = 2500;
const attached = new Map();
let running = true;
let pollTimer = null;

function log(msg) {
  console.log(`[quantum-pixel-picker] ${new Date().toISOString()} ${msg}`);
}

async function attachTarget(target, bundle) {
  const id = target.id || target.webSocketDebuggerUrl;
  const existing = attached.get(id);
  if (existing && !existing.session.closed && existing.hash === bundle.hash) {
    return;
  }

  if (existing && !existing.session.closed) {
    try {
      if (existing.scriptId) {
        await existing.session
          .send('Page.removeScriptToEvaluateOnNewDocument', { identifier: existing.scriptId })
          .catch(() => {});
      }
      await existing.session.evaluate(bundle.expression);
      const added = await existing.session.send('Page.addScriptToEvaluateOnNewDocument', {
        source: bundle.expression,
      });
      existing.scriptId = added?.identifier || null;
      existing.hash = bundle.hash;
      log(`Updated target ${target.title || target.url} (${bundle.hash})`);
    } catch {
      existing.session.close();
      attached.delete(id);
    }
    return;
  }

  try {
    const session = await CdpSession.connect(target.webSocketDebuggerUrl, 3000);
    await session.send('Page.enable').catch(() => {});
    await session.evaluate(bundle.expression);
    const added = await session.send('Page.addScriptToEvaluateOnNewDocument', {
      source: bundle.expression,
    });
    const entry = { session, scriptId: added?.identifier || null, hash: bundle.hash };
    session.onClose = () => {
      if (attached.get(id) === entry) attached.delete(id);
    };
    attached.set(id, entry);
    log(`Injected target "${target.title || target.url}" (${bundle.hash})`);
  } catch (err) {
    log(`Attach skipped for ${id}: ${err.message}`);
  }
}

async function tick() {
  if (!running) return;
  const port = readDebugPort(PORT_FILE);
  if (!port) return;

  let pages = [];
  try {
    pages = await listEligiblePages(port);
  } catch {
    return;
  }

  const bundle = buildInjectBundle(PLUGIN_ROOT);
  const liveIds = new Set(pages.map((p) => p.id || p.webSocketDebuggerUrl));

  for (const [id, entry] of attached.entries()) {
    if (!liveIds.has(id) || entry.session.closed) {
      entry.session.close();
      attached.delete(id);
    }
  }

  for (const page of pages) {
    await attachTarget(page, bundle);
  }
}

function scheduleNext() {
  if (!running) return;
  // Keep pollTimer ref'd so the daemon stays alive while waiting for DevToolsActivePort or new windows.
  pollTimer = setTimeout(async () => {
    try {
      await tick();
    } catch (err) {
      log(`Tick error: ${err?.message || err}`);
    }
    scheduleNext();
  }, POLL_INTERVAL_MS);
}

function shutdown() {
  running = false;
  if (pollTimer) clearTimeout(pollTimer);
  for (const entry of attached.values()) {
    entry.session.close();
  }
  attached.clear();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

log(`Daemon started (port file: ${PORT_FILE})`);
await tick();
scheduleNext();
