import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const bridge = require('../src/host-bridge.js');

test('parseModelLabel parses English and Chinese effort suffixes', () => {
  assert.deepEqual(bridge.parseModelLabel('Gemini 4 Neon (High)'), {
    baseName: 'Gemini 4 Neon',
    effort: 'high',
    effortLabel: 'High',
    rawLabel: 'Gemini 4 Neon (High)',
  });

  assert.deepEqual(bridge.parseModelLabel('GPT-5 Codex (Extra High)'), {
    baseName: 'GPT-5 Codex',
    effort: 'xhigh',
    effortLabel: 'Extra High',
    rawLabel: 'GPT-5 Codex (Extra High)',
  });

  assert.deepEqual(bridge.parseModelLabel('Claude Opus 4.5（超高）'), {
    baseName: 'Claude Opus 4.5',
    effort: 'xhigh',
    effortLabel: 'Extra High',
    rawLabel: 'Claude Opus 4.5（超高）',
  });

  assert.deepEqual(bridge.parseModelLabel('Gemini 4 Hydrogen'), {
    baseName: 'Gemini 4 Hydrogen',
    effort: '',
    effortLabel: '',
    rawLabel: 'Gemini 4 Hydrogen',
  });
});

test('readHostModelContext traverses React Fiber and respects current alternate', () => {
  const options = [
    { label: 'Gemini 4 Neon (Low)', value: 'n-low' },
    { label: 'Gemini 4 Neon (High)', value: 'n-high' },
  ];
  let committedLabel = null;
  let committedCid = null;

  const globalProvider = {
    memoizedProps: {
      value: {
        visibleModelConfigs: options,
        currentModelConfig: options[1],
        setModelConfigByLabelForConversation(lbl, cid) {
          committedLabel = lbl;
          committedCid = cid;
        },
      },
    },
    return: null,
  };
  const convFiber = {
    memoizedProps: { conversationId: 'conv-42', placement: 'top' },
    return: globalProvider,
  };
  const selectorFiber = {
    memoizedProps: {
      value: {
        effortIndex: new Map(),
        modelOptions: options,
        selectedModel: options[1],
      },
    },
    return: convFiber,
  };

  // Simulate stale fiber whose alternate is the committed current fiber
  const staleRoot = { stateNode: { current: globalProvider }, return: null };
  const staleFiber = {
    memoizedProps: {},
    return: staleRoot,
    alternate: { memoizedProps: {}, return: selectorFiber },
  };
  const domEl = { __reactFiber$abc123: staleFiber };

  const ctx = bridge.readHostModelContext(domEl, {});
  assert.ok(ctx);
  assert.equal(ctx.conversationId, 'conv-42');
  assert.equal(ctx.selectedModel.label, 'Gemini 4 Neon (High)');
  assert.equal(ctx.modelOptions.length, 2);

  const ok = bridge.commitModelOption(ctx, options[0], null, null);
  assert.equal(ok, true);
  assert.equal(committedLabel, 'Gemini 4 Neon (Low)');
  assert.equal(committedCid, 'conv-42');
});

test('buildOptionGroups merges effort variants in canonical order', () => {
  const options = [
    { label: 'Gemini 4 Neon (Extra High)', value: 'xh' },
    { label: 'Gemini 4 Neon (Low)', value: 'lo' },
    { label: 'Gemini 4 Neon (High)', value: 'hi' },
    { label: 'Gemini 4 Hydrogen', value: 'h' },
    { label: 'Orchestrator', value: 'orch' },
  ];
  const groups = bridge.buildOptionGroups(options, null);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].baseName, 'Gemini 4 Neon');
  assert.deepEqual(
    groups[0].levels.map((l) => l.effort),
    ['low', 'high', 'xhigh']
  );
  assert.equal(groups[1].baseName, 'Gemini 4 Hydrogen');
  assert.equal(groups[1].levels.length, 0);
  assert.equal(groups[2].isOrchestrator, true);
});

test('effort memory saves and restores per-model and orchestrator levels', () => {
  const store = new Map();
  const mockWin = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
  };

  assert.equal(bridge.saveEffortMemory(mockWin, 'Gemini 4 Neon', 'xhigh', false), true);
  assert.equal(bridge.saveEffortMemory(mockWin, 'Claude Opus 4.5', 'medium', true), true);
  assert.equal(bridge.getRememberedEffort(mockWin, 'Gemini 4 Neon', false), 'xhigh');
  assert.equal(bridge.getRememberedEffort(mockWin, 'Gemini 4 Neon', true), '');
  assert.equal(bridge.getRememberedEffort(mockWin, 'Claude Opus 4.5', true), 'medium');
});

test('isModelTriggerLocked allows mid-turn switching on Antigravity v2.35+ while respecting true locks', () => {
  const fakeCancelBtn = { hidden: false, style: {} };
  const fakeBox = { querySelector: (sel) => (sel.includes('input-cancel-button') ? fakeCancelBtn : null) };

  const unlockedMidTurnBtn = {
    disabled: false,
    className: 'flex cursor-pointer items-center',
    hasAttribute: () => false,
    getAttribute: (k) =>
      k === 'aria-label'
        ? 'Select model, current: Gemini 4 Neon Extra High. Applies to /btw and messages sent after this turn'
        : null,
    closest: () => fakeBox,
  };
  assert.equal(bridge.isModelTriggerLocked(unlockedMidTurnBtn, null), false);

  const trulyLockedBtn = {
    disabled: true,
    className: 'flex cursor-not-allowed',
    hasAttribute: (k) => k === 'disabled',
    getAttribute: () => null,
    closest: () => fakeBox,
  };
  assert.equal(bridge.isModelTriggerLocked(trulyLockedBtn, null), true);
});
