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
          assert.equal(this.visibleModelConfigs, options);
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

test('normalizeQuotaSummary parses RPC quota groups and falls back to model quotaInfo', async () => {
  const rpcPayload = {
    response: {
      groups: [
        {
          displayName: 'Gemini Models',
          description: 'Models within this group: Gemini 4 Neon, Gemini 4 Carbon',
          buckets: [
            {
              bucketId: 'gemini-weekly',
              displayName: 'Weekly Limit Remaining',
              window: 'weekly',
              remaining: { case: 'remainingFraction', value: 0.76 },
              resetTime: { seconds: '1796305316', nanos: 0 },
            },
            {
              bucketId: 'gemini-5h',
              displayName: 'Five Hour Limit Remaining',
              window: '5h',
              remaining: { case: 'remainingFraction', value: 0.91 },
              resetTime: { seconds: 1795869131n, nanos: 0 },
            },
          ],
        },
      ],
    },
  };
  const mockCtx = {
    userStatus: {
      userTier: {
        name: 'Google AI Pro',
        availableCredits: [{ creditAmount: '120', minimumCreditAmountForUsage: '50' }],
      },
    },
    modelOptions: [
      {
        label: 'Gemini 4 Neon (High)',
        quotaInfo: { remainingFraction: 0.92, resetTime: { seconds: '1795869131', nanos: 0 } },
      },
      {
        label: 'Claude Opus 5.5 (High)',
        quotaInfo: { remainingFraction: 1, resetTime: { seconds: '1795870697', nanos: 0 } },
      },
    ],
    async retrieveUserQuotaSummary() {
      return rpcPayload;
    },
  };

  const rpcSummary = await bridge.fetchHostQuotaSummary(mockCtx);
  assert.equal(rpcSummary.source, 'rpc');
  assert.equal(rpcSummary.tier.tierName, 'Google AI Pro');
  assert.equal(rpcSummary.tier.credits, 120);
  assert.equal(rpcSummary.groups.length, 1);
  assert.equal(rpcSummary.groups[0].modelsSummary, 'Gemini 4 Neon, Gemini 4 Carbon');
  assert.equal(rpcSummary.groups[0].buckets.length, 2);
  assert.equal(rpcSummary.groups[0].buckets[0].remainingFraction, 0.76);
  assert.equal(rpcSummary.groups[0].buckets[1].resetTimeMs, 1795869131000);

  // Fallback to modelOptions[].quotaInfo when RPC is absent
  const fallbackSummary = await bridge.fetchHostQuotaSummary({
    userStatus: mockCtx.userStatus,
    modelOptions: mockCtx.modelOptions,
  });
  assert.equal(fallbackSummary.source, 'models');
  assert.equal(fallbackSummary.groups.length, 2);
  assert.equal(fallbackSummary.groups[0].buckets[0].remainingFraction, 0.92);
  assert.equal(fallbackSummary.groups[1].buckets[0].remainingFraction, 1);

  // Silent host cache avoids triggering retrieveUserQuotaSummary
  let rpcCalls = 0;
  const cachedSummary = await bridge.fetchHostQuotaSummary({
    userStatus: mockCtx.userStatus,
    modelOptions: mockCtx.modelOptions,
    cachedQuotaSummary: {
      response: {
        groups: [
          {
            displayName: 'Gemini Models',
            buckets: [{ bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.65 }],
          },
        ],
      },
    },
    async retrieveUserQuotaSummary() {
      rpcCalls += 1;
      return { response: { groups: [] } };
    },
  });
  assert.equal(cachedSummary.source, 'cache');
  assert.equal(rpcCalls, 0);
  assert.equal(cachedSummary.groups[0].buckets[0].remainingFraction, 0.65);
});
