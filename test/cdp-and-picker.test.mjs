import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { buildInjectBundle, isEligibleTarget, readDebugPort, REMOVE_EXPRESSION, ROOT_DIR } from '../src/cdp-core.mjs';

const require = createRequire(import.meta.url);
const bridge = require('../src/host-bridge.js');
const quantumNoise = require('../src/quantum-noise.js');
const pickerFactory = require('../src/codex-picker.js');

/* ── Minimal DOM shim for headless picker controller testing ───────────── */

function createFakeElement(tag, doc) {
  const attrs = new Map();
  const listeners = new Map();
  const el = {
    tagName: String(tag || 'DIV').toUpperCase(),
    nodeType: 1,
    ownerDocument: doc,
    parentNode: null,
    children: [],
    style: {},
    className: '',
    disabled: false,
    value: '',
    _text: '',
    get textContent() {
      if (this.children.length === 0) return this._text;
      return this._text + this.children.map((c) => c.textContent).join('');
    },
    set textContent(v) {
      this._text = String(v ?? '');
      this.children = [];
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === 'id') this.id = String(v);
      if (k === 'class') this.className = String(v);
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    hasAttribute(k) {
      return attrs.has(k);
    },
    removeAttribute(k) {
      attrs.delete(k);
    },
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    },
    remove() {
      this.parentNode?.removeChild(this);
    },
    contains(node) {
      if (node === this) return true;
      for (const ch of this.children) {
        if (ch.contains?.(node)) return true;
      }
      return false;
    },
    matches(sel) {
      return sel.split(',').some((part) => {
        const s = part.trim();
        if (s === 'button') return this.tagName === 'BUTTON';
        if (s === '[data-testid="model-selector-trigger"]') {
          return this.getAttribute('data-testid') === 'model-selector-trigger';
        }
        if (s.startsWith('.')) return this.className.split(/\s+/).includes(s.slice(1));
        if (s.startsWith('#')) return this.id === s.slice(1);
        return false;
      });
    },
    closest(sel) {
      let cur = this;
      while (cur) {
        if (cur.matches?.(sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const ch of n.children || []) {
          if (ch.matches?.(sel)) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
    addEventListener(type, fn, capture = false) {
      const key = `${type}:${Boolean(capture)}`;
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(fn);
    },
    removeEventListener(type, fn, capture = false) {
      const key = `${type}:${Boolean(capture)}`;
      listeners.get(key)?.delete(fn);
    },
    dispatch(type, ev = {}, capture = false) {
      const key = `${type}:${Boolean(capture)}`;
      for (const fn of [...(listeners.get(key) || [])]) fn(ev);
    },
    getBoundingClientRect() {
      return { left: 100, top: 650, right: 260, bottom: 682, width: 160, height: 32 };
    },
  };
  return el;
}

function createFakeEnv() {
  const doc = {
    documentElement: null,
    head: null,
    body: null,
    activeElement: null,
    _listeners: new Map(),
    createElement(tag) {
      return createFakeElement(tag, doc);
    },
    createElementNS(_ns, tag) {
      return createFakeElement(tag, doc);
    },
    getElementById(id) {
      const find = (node) => {
        if (!node) return null;
        if (node.id === id) return node;
        for (const ch of node.children || []) {
          const hit = find(ch);
          if (hit) return hit;
        }
        return null;
      };
      return find(doc.head) || find(doc.body);
    },
    querySelectorAll(sel) {
      return doc.body ? doc.body.querySelectorAll(sel) : [];
    },
    addEventListener(type, fn, capture = false) {
      const key = `${type}:${Boolean(capture)}`;
      if (!doc._listeners.has(key)) doc._listeners.set(key, new Set());
      doc._listeners.get(key).add(fn);
    },
    removeEventListener(type, fn, capture = false) {
      const key = `${type}:${Boolean(capture)}`;
      doc._listeners.get(key)?.delete(fn);
    },
    dispatch(type, ev, capture = true) {
      const key = `${type}:${Boolean(capture)}`;
      for (const fn of [...(doc._listeners.get(key) || [])]) fn(ev);
    },
  };
  doc.documentElement = createFakeElement('html', doc);
  doc.documentElement.lang = 'zh-CN';
  doc.head = createFakeElement('head', doc);
  doc.body = createFakeElement('body', doc);

  const storage = new Map();
  const win = {
    document: doc,
    innerWidth: 1280,
    innerHeight: 800,
    navigator: { language: 'zh-CN' },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
    addEventListener() {},
    removeEventListener() {},
    setTimeout: (fn) => {
      fn();
      return 0;
    },
  };
  return { win, doc };
}

test('cdp-core target filtering, port reading, and bundle compilation', () => {
  assert.equal(
    isEligibleTarget({
      type: 'page',
      url: 'vscode-file://vscode-app/workbench.html',
      title: 'Antigravity',
      webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/1',
    }),
    true
  );
  assert.equal(
    isEligibleTarget({
      type: 'page',
      url: 'devtools://devtools/bundled/inspector.html',
      title: 'DevTools',
      webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/2',
    }),
    false
  );

  const tmpPortFile = path.join(os.tmpdir(), `ag-port-test-${Date.now()}`);
  fs.writeFileSync(tmpPortFile, '54321\n/devtools/browser/abc\n', 'utf8');
  try {
    assert.equal(readDebugPort(tmpPortFile), 54321);
  } finally {
    fs.rmSync(tmpPortFile, { force: true });
  }

  const bundle = buildInjectBundle(ROOT_DIR);
  assert.equal(bundle.hash.length, 16);
  assert.ok(bundle.expression.includes('mountCodexModelPicker'));
  assert.ok(bundle.expression.includes('createQuantumNoiseSurface'));
  assert.ok(REMOVE_EXPRESSION.includes('__agCodexModelPicker'));
  assert.ok(REMOVE_EXPRESSION.includes('__agQuantumNoise'));
});

test('quantum-noise presets scale monotonically and Canvas2D fallback renders cleanly', () => {
  const tiers = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
  let prevRate = -1;
  for (const tier of tiers) {
    const p = quantumNoise.resolveEffortPreset(tier);
    assert.ok(p.rate > prevRate, `expected rate for ${tier} (${p.rate}) > ${prevRate}`);
    prevRate = p.rate;
    assert.match(quantumNoise.getEffortAccentColor(tier, true), /^#[0-9a-f]{6}$/i);
    assert.match(quantumNoise.getEffortAccentColor(tier, false), /^#[0-9a-f]{6}$/i);
  }

  // Front maps linearly to knob center X so the shader's fixed pixel tail past the knob is identical on Low/Med/High
  const f0 = quantumNoise.computeFrontFraction(0, 4, 'low', 272, 14);
  const f1 = quantumNoise.computeFrontFraction(1, 4, 'medium', 272, 14);
  const f2 = quantumNoise.computeFrontFraction(2, 4, 'high', 272, 14);
  const f3 = quantumNoise.computeFrontFraction(3, 4, 'xhigh', 272, 14);
  assert.ok(f0 < f1 && f1 < f2 && f2 < f3);
  assert.ok(Math.abs((f1 - f0) - (f2 - f1)) < 1e-6);
  assert.ok(Math.abs((f2 - f1) - (f3 - f2)) < 1e-6);
  // Low uses white compression cloud; High moves faster; Ultra/xhigh uses linear pulse + spectral spread + sparkle
  const lowPreset = quantumNoise.resolveEffortPreset('low');
  const highPreset = quantumNoise.resolveEffortPreset('high');
  const ultraPreset = quantumNoise.resolveEffortPreset('ultra');
  assert.ok(lowPreset.cloudAmount >= 0.8);
  assert.ok(Math.abs(highPreset.velocity[0]) >= 30);
  assert.equal(ultraPreset.weights[0], 0);
  assert.ok(ultraPreset.pulseStrength >= 0.8 && ultraPreset.sparkleBoost >= 0.8 && ultraPreset.spectralSpread >= 0.9);

  let fillRectCalls = 0;
  const fakeCanvas = {
    width: 0,
    height: 0,
    clientWidth: 260,
    clientHeight: 32,
    getBoundingClientRect: () => ({ width: 260, height: 32 }),
    getContext(kind) {
      if (kind === 'webgl2') return null;
      return {
        setTransform() {},
        fillRect() {
          fillRectCalls += 1;
        },
      };
    },
  };
  const surface = quantumNoise.createQuantumNoiseSurface({
    canvas: fakeCanvas,
    window: { devicePixelRatio: 2 },
    effort: 'high',
    front: 0.78,
    isLight: false,
  });
  assert.ok(surface);
  assert.equal(surface.rendererKind, '2d');
  assert.ok(fillRectCalls > 10);
  surface.setState({ effort: 'max', front: 1.0, isLight: true });
  surface.drawFrame();
  surface.destroy();
  assert.equal(fakeCanvas.width, 0);
});

test('codex picker intercepts trigger, switches model & effort, and cleans up on destroy', () => {
  const { win, doc } = createFakeEnv();
  const trigger = doc.createElement('button');
  trigger.setAttribute('data-testid', 'model-selector-trigger');
  doc.body.appendChild(trigger);

  const commits = [];
  const options = [
    { label: 'Gemini 4 Neon (Low)', value: 'neon-low' },
    { label: 'Gemini 4 Neon (High)', value: 'neon-high' },
    { label: 'GPT-5 Codex (Medium)', value: 'codex-med' },
    { label: 'GPT-5 Codex (Extra High)', value: 'codex-xhigh' },
  ];
  const mockCtx = {
    modelOptions: options,
    selectedModel: options[1],
    effortIndex: new Map(),
    orchestratorPlanners: [],
    conversationId: 'c-1',
    setModelConfigByLabelForConversation(label) {
      const hit = options.find((o) => o.label === label);
      if (hit) {
        mockCtx.selectedModel = hit;
        commits.push(label);
      }
    },
  };
  win.__agCodexMockHost = mockCtx;

  const ctrl = pickerFactory.mountCodexModelPicker({
    window: win,
    document: doc,
    bridge,
    cssText: '.acp-popover { color: red; }',
  });
  assert.ok(ctrl);
  assert.ok(doc.getElementById(pickerFactory.STYLE_ID));

  // Alt+click should NOT open picker (lets native menu pass through)
  let altPrevented = false;
  doc.dispatch('pointerdown', {
    button: 0,
    altKey: true,
    target: trigger,
    preventDefault: () => {
      altPrevented = true;
    },
    stopPropagation() {},
    stopImmediatePropagation() {},
  });
  assert.equal(altPrevented, false);
  assert.equal(ctrl.isOpen(), false);

  // Normal left pointerdown intercepts at 0ms and opens Codex popover
  let prevented = false;
  doc.dispatch('pointerdown', {
    button: 0,
    target: trigger,
    preventDefault: () => {
      prevented = true;
    },
    stopPropagation() {},
    stopImmediatePropagation() {},
  });
  assert.equal(prevented, true);
  assert.equal(ctrl.isOpen(), true);
  assert.equal(ctrl.getState().activeBaseName, 'Gemini 4 Neon');
  assert.equal(ctrl.getState().activeEffort, 'high');

  // Switch model to GPT-5 Codex by clicking the second row
  const rows = doc.body.querySelectorAll('.acp-row');
  assert.equal(rows.length, 2);
  rows[1].dispatch('click', { stopPropagation() {} }, false);
  assert.equal(ctrl.getState().activeBaseName, 'GPT-5 Codex');
  assert.equal(commits[commits.length - 1], 'GPT-5 Codex (Medium)');

  // Press ArrowRight to increase reasoning effort to Extra High
  doc.dispatch('keydown', {
    key: 'ArrowRight',
    preventDefault() {},
    stopPropagation() {},
    stopImmediatePropagation() {},
  });
  assert.equal(ctrl.getState().activeEffort, 'xhigh');
  assert.equal(commits[commits.length - 1], 'GPT-5 Codex (Extra High)');

  // Escape closes popover
  doc.dispatch('keydown', {
    key: 'Escape',
    preventDefault() {},
    stopPropagation() {},
    stopImmediatePropagation() {},
  });
  assert.equal(ctrl.isOpen(), false);

  // Destroy removes style and cleans globals
  ctrl.destroy();
  assert.equal(doc.getElementById(pickerFactory.STYLE_ID), null);
  assert.equal(win.__agCodexModelPicker, undefined);
});

test('sidecar daemon keeps its polling timer referenced so it does not exit when idle', () => {
  const daemonSrc = fs.readFileSync(path.join(ROOT_DIR, 'sidecars', 'daemon', 'main.mjs'), 'utf8');
  assert.doesNotMatch(daemonSrc, /pollTimer\.unref\b/);
});

test('top tab switcher toggles between Models and Usage views and renders quota cards', async () => {
  const { win, doc } = createFakeEnv();
  const trigger = doc.createElement('button');
  trigger.setAttribute('data-testid', 'model-selector-trigger');
  doc.body.appendChild(trigger);

  const options = [
    { label: 'Gemini 4 Neon (Low)', value: 'neon-low' },
    { label: 'Gemini 4 Neon (High)', value: 'neon-high' },
  ];
  const mockCtx = {
    modelOptions: options,
    selectedModel: options[1],
    effortIndex: new Map(),
    orchestratorPlanners: [],
    userStatus: {
      userTier: { name: 'Google AI Pro', availableCredits: [{ creditAmount: '0' }] },
    },
    async retrieveUserQuotaSummary() {
      return {
        response: {
          groups: [
            {
              displayName: 'Gemini Models',
              description: 'Models within this group: Gemini 4 Neon',
              buckets: [
                {
                  bucketId: 'gemini-weekly',
                  displayName: 'Weekly Limit Remaining',
                  window: 'weekly',
                  remaining: { case: 'remainingFraction', value: 0.76 },
                },
                {
                  bucketId: 'gemini-5h',
                  displayName: 'Five Hour Limit Remaining',
                  window: '5h',
                  remaining: { case: 'remainingFraction', value: 0.91 },
                },
              ],
            },
          ],
        },
      };
    },
  };
  win.__agCodexMockHost = mockCtx;

  const ctrl = pickerFactory.mountCodexModelPicker({
    window: win,
    document: doc,
    bridge,
    cssText: '.acp-popover {}',
  });
  ctrl.open(trigger);
  assert.equal(ctrl.getState().activeTab, 'models');

  const tabs = doc.body.querySelectorAll('.acp-tab');
  assert.equal(tabs.length, 2);
  tabs[1].dispatch('click', { stopPropagation() {} }, false);
  assert.equal(ctrl.getState().activeTab, 'usage');

  // Allow async retrieveUserQuotaSummary promise to flush
  await new Promise((r) => setTimeout(r, 10));

  assert.equal(ctrl.getState().usageGroupCount, 1);
  const cards = doc.body.querySelectorAll('.acp-usage-card');
  assert.equal(cards.length, 1);
  const pcts = doc.body.querySelectorAll('.acp-usage-bucket-pct').map((el) => el.textContent);
  assert.deepEqual(pcts, ['76%', '91%']);

  // Tab key switches back to Models
  doc.dispatch('keydown', {
    key: 'Tab',
    preventDefault() {},
    stopPropagation() {},
    stopImmediatePropagation() {},
  });
  assert.equal(ctrl.getState().activeTab, 'models');

  ctrl.destroy();
});
