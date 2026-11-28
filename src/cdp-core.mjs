import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');

function resolveAppDataDir() {
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support');
  }
  if (process.platform === 'win32') {
    return process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  }
  return process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
}

export const PORT_FILE = path.join(resolveAppDataDir(), 'Antigravity', 'DevToolsActivePort');

export function readDebugPort(portFile = PORT_FILE) {
  try {
    const raw = fs.readFileSync(portFile, 'utf8').trim();
    if (!raw) return null;
    const firstLine = raw.split(/\r?\n/)[0].trim();
    const port = Number.parseInt(firstLine, 10);
    return Number.isInteger(port) && port > 0 && port < 65536 ? port : null;
  } catch {
    return null;
  }
}

export function isEligibleTarget(target) {
  if (!target || target.type !== 'page' || !target.webSocketDebuggerUrl) return false;
  const url = String(target.url || '').trim();
  const title = String(target.title || '').trim();
  if (!url) return false;
  const low = url.toLowerCase();

  if (
    low.startsWith('devtools://') ||
    low.startsWith('data:') ||
    low.startsWith('about:') ||
    low.startsWith('chrome:') ||
    low.startsWith('chrome-extension:') ||
    low.startsWith('edge:') ||
    low.startsWith('blob:') ||
    low.startsWith('plugin:')
  ) {
    return false;
  }
  if (/^(?:untitled|launchpad)$/i.test(title) || /\/launchpad(?:\.html)?(?:[?#]|$)/i.test(low)) {
    return false;
  }
  if (low.startsWith('vscode-file://') || low.startsWith('app://')) return true;
  if (low.startsWith('file://')) {
    return /workbench|antigravity/i.test(low) || /\bantigravity\b/i.test(title);
  }
  const m = /^(https?):\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(\/[^?#]*)?(?:[?#]|$)/i.exec(url);
  if (!m) return false;
  if (/\bantigravity\b/i.test(title)) return true;
  return m[1].toLowerCase() === 'https' && (!title || /^127\.0\.0\.1(?::\d+)?/.test(title));
}

export async function listEligiblePages(port) {
  const res = await fetch(`http://127.0.0.1:${port}/json/list`, {
    signal: AbortSignal.timeout(2500),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} listing CDP targets`);
  const targets = await res.json();
  return Array.isArray(targets) ? targets.filter(isEligibleTarget) : [];
}

export class CdpSession {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.closed = false;
    this.onClose = null;

    ws.addEventListener('message', (evt) => {
      let msg;
      try {
        msg = JSON.parse(evt.data);
      } catch {
        return;
      }
      if (msg.method) {
        for (const cb of this.listeners.get(msg.method) || []) {
          try {
            cb(msg.params);
          } catch {}
        }
        return;
      }
      const p = msg.id && this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else p.resolve(msg.result);
    });

    const handleClose = (reason) => {
      if (this.closed) return;
      this.closed = true;
      for (const p of this.pending.values()) {
        clearTimeout(p.timer);
        p.reject(new Error(reason));
      }
      this.pending.clear();
      this.onClose?.();
    };
    ws.addEventListener('close', () => handleClose('CDP socket closed'));
    ws.addEventListener('error', () => handleClose('CDP socket error'));
  }

  static connect(wsUrl, timeoutMs = 3000) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        try {
          ws.close();
        } catch {}
        reject(new Error('CDP connect timeout'));
      }, timeoutMs);
      timer.unref?.();

      ws.addEventListener(
        'open',
        () => {
          clearTimeout(timer);
          resolve(new CdpSession(ws));
        },
        { once: true }
      );
      ws.addEventListener(
        'error',
        () => {
          clearTimeout(timer);
          reject(new Error('CDP connect failed'));
        },
        { once: true }
      );
    });
  }

  send(method, params = {}, timeoutMs = 5000) {
    if (this.closed) return Promise.reject(new Error('CDP session closed'));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP ${method} timeout`));
      }, timeoutMs);
      timer.unref?.();
      this.pending.set(id, { resolve, reject, timer });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err);
      }
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: false,
    });
    if (res?.exceptionDetails) {
      const text = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Evaluation error';
      throw new Error(text);
    }
    return res?.result?.value;
  }

  on(method, cb) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(cb);
  }

  close() {
    if (this.closed) return;
    try {
      this.ws.close();
    } catch {}
  }
}

export const PICKER_STATE_EXPRESSION = `(() => {
  if (window.__agCodexModelPicker) {
    return { status: 'mounted', hash: window.__agCodexModelPickerHash };
  }
  if (document.readyState === 'loading' && window.__agCodexPickerPending) {
    return { status: 'waiting-for-dom', hash: window.__agCodexPickerPending.hash };
  }
  if (window.__agCodexPickerRemovedHash) {
    return { status: 'removed', hash: window.__agCodexPickerRemovedHash };
  }
  return { status: 'missing', hash: null };
})()`;

// Register first so a navigation between registration and evaluation is covered.
export async function ensurePickerInTarget(entry, bundle) {
  const { session } = entry;
  if (entry.hash !== bundle.hash) {
    const added = await session.send('Page.addScriptToEvaluateOnNewDocument', { source: bundle.expression });
    if (!added?.identifier) throw new Error('Missing new-document script identifier');
    if (entry.scriptId) {
      await session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.scriptId });
    }
    entry.scriptId = added.identifier;
    entry.hash = bundle.hash;
  }
  const current = await session.evaluate(PICKER_STATE_EXPRESSION);
  if (current?.hash === bundle.hash) {
    return;
  }
  const result = await session.evaluate(bundle.expression);
  if (!result?.ok) throw new Error('Picker did not mount');
  return result.status;
}

export function buildInjectBundle(rootDir = ROOT_DIR) {
  const bridgeSrc = fs.readFileSync(path.join(rootDir, 'src', 'host-bridge.js'), 'utf8');
  const quantumSrc = fs.readFileSync(path.join(rootDir, 'src', 'quantum-noise.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(rootDir, 'src', 'codex-picker.css'), 'utf8');
  const pickerSrc = fs.readFileSync(path.join(rootDir, 'src', 'codex-picker.js'), 'utf8');

  const hash = crypto
    .createHash('sha256')
    .update(bridgeSrc)
    .update('\0')
    .update(quantumSrc)
    .update('\0')
    .update(cssSrc)
    .update('\0')
    .update(pickerSrc)
    .digest('hex')
    .slice(0, 16);

  const expression = `(() => {
  const TARGET_HASH = ${JSON.stringify(hash)};
  if (window.__agCodexModelPicker && window.__agCodexModelPickerHash === TARGET_HASH) {
    return { ok: true, status: 'already-mounted', hash: TARGET_HASH };
  }
  const pending = window.__agCodexPickerPending;
  if (pending?.hash === TARGET_HASH && document.readyState === 'loading') {
    return { ok: true, status: 'waiting-for-dom', hash: TARGET_HASH };
  }
  if (pending) document.removeEventListener('DOMContentLoaded', pending.boot);
  delete window.__agCodexPickerPending;
  delete window.__agCodexPickerRemovedHash;
  try { window.__agCodexModelPicker?.destroy?.(); } catch {}
  ${bridgeSrc}
  ${quantumSrc}
  ${pickerSrc}
  const cssText = ${JSON.stringify(cssSrc)};
  const boot = () => {
    delete window.__agCodexPickerPending;
    const factory = window.__agCodexPickerFactory || globalThis.__agCodexPickerFactory;
    const bridge = window.__agCodexHostBridge || globalThis.__agCodexHostBridge;
    const quantumNoise = window.__agQuantumNoise || globalThis.__agQuantumNoise;
    const controller = factory?.mountCodexModelPicker({ window, document, bridge, quantumNoise, cssText });
    if (!controller) throw new Error('Picker controller unavailable');
    window.__agCodexModelPickerHash = TARGET_HASH;
  };
  if (document.readyState === 'loading') {
    window.__agCodexPickerPending = { hash: TARGET_HASH, boot };
    document.addEventListener('DOMContentLoaded', boot, { once: true });
    return { ok: true, status: 'waiting-for-dom', hash: TARGET_HASH };
  }
  boot();
  return { ok: true, status: 'mounted', hash: TARGET_HASH };
})()`;

  return { hash, expression };
}

export const REMOVE_EXPRESSION = `(() => {
  const pending = window.__agCodexPickerPending;
  window.__agCodexPickerRemovedHash = pending?.hash || window.__agCodexModelPickerHash || window.__agCodexPickerRemovedHash;
  if (pending) document.removeEventListener('DOMContentLoaded', pending.boot);
  delete window.__agCodexPickerPending;
  try { window.__agCodexModelPicker?.destroy?.(); } catch {}
  try { document.getElementById('ag-codex-picker-styles')?.remove(); } catch {}
  try { document.getElementById('ag-codex-picker-root')?.remove(); } catch {}
  try { delete window.__agCodexModelPicker; } catch {}
  try { delete window.__agCodexModelPickerHash; } catch {}
  try { delete window.__agCodexPickerFactory; } catch {}
  try { delete window.__agCodexHostBridge; } catch {}
  try { delete window.__agQuantumNoise; } catch {}
  return { ok: true, status: 'removed' };
})()`;
