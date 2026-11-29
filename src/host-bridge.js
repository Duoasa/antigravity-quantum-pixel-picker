/**
 * Antigravity Codex Model Picker — Host Bridge
 * Clean-room React Fiber & DOM bridge for reading/switching models, effort levels,
 * and Orchestrator planner options without modifying host binaries.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module && typeof module.exports === 'object') {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.__agCodexHostBridge = api;
  }
  if (typeof globalThis === 'object' && globalThis) {
    globalThis.__agCodexHostBridge = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  const ROOT_ID = 'ag-codex-picker-root';
  const EFFORT_MEMORY_KEY = 'ag.codexModelPicker.effortMemory.v1';
  const EFFORT_MEMORY_CAP = 64;

  const EFFORT_ORDER = Object.freeze(['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']);

  const EFFORT_LABELS = Object.freeze({
    off: 'Off',
    minimal: 'Minimal',
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    xhigh: 'Extra High',
    max: 'Max',
  });

  const EFFORT_SHORT_LABELS = Object.freeze({
    off: 'Off',
    minimal: 'Min',
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    xhigh: 'Extra',
    max: 'Max',
  });

  const EFFORT_ALIASES = Object.create(null);
  [
    ['off', ['off', 'none', 'disabled', '关闭', '关', '不推理', '无']],
    ['minimal', ['minimal', 'min', '极低', '最低', '最小', '极简']],
    ['low', ['low', '低', '低思考', '低推理']],
    ['medium', ['medium', 'med', '中', '中等', '中思考', '中等思考', '中推理']],
    ['high', ['high', '高', '高思考', '高推理', '高强度', '深度思考']],
    ['xhigh', ['xhigh', 'extra', 'extra high', 'extrahigh', 'ultra', '超高', '极高', '超深', '特高']],
    ['max', ['max', 'maximum', '最高', '最大', '极限']],
  ].forEach(([canonical, list]) => {
    for (const token of list) EFFORT_ALIASES[token] = canonical;
  });

  const TRIGGER_SELECTOR =
    '[data-testid="model-selector-trigger"], button[aria-label^="Select model"], button[aria-haspopup="listbox"][aria-label*="model" i]';
  const PANEL_SELECTOR = '[data-testid="model-selector-panel"]';
  const EXCLUDED_ZONE_SELECTOR = `#${ROOT_ID}, [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper]`;

  function normalizeEffortToken(raw) {
    const cleaned = String(raw || '')
      .trim()
      .replace(/^[(\uff08]+|[)\uff09]+$/g, '')
      .trim()
      .replace(/\s+thinking$/i, '')
      .toLowerCase();
    return EFFORT_ALIASES[cleaned] || '';
  }

  function parseModelLabel(rawLabel) {
    const clean = String(rawLabel || '')
      .trim()
      .replace(/^(?:Select model|Current|选择模型|選擇模型)\s*[:：]\s*/i, '')
      .trim();
    if (!clean) return null;

    const parenMatch = /^(.*?)\s*[\(\uff08]([^()\uff08\uff09]+)[\)\uff09]\s*$/.exec(clean);
    if (parenMatch) {
      const eff = normalizeEffortToken(parenMatch[2]);
      if (eff) {
        const baseName = parenMatch[1].trim();
        return {
          baseName: baseName || clean,
          effort: eff,
          effortLabel: EFFORT_LABELS[eff] || parenMatch[2].trim(),
          rawLabel: clean,
        };
      }
    }

    return {
      baseName: clean,
      effort: '',
      effortLabel: '',
      rawLabel: clean,
    };
  }

  function isOrchestratorOption(optOrLabel) {
    if (!optOrLabel) return false;
    if (typeof optOrLabel === 'string') {
      return /\borchestrator\b|编排|调度器/i.test(optOrLabel);
    }
    return (
      /\borchestrator\b|编排|调度器/i.test(String(optOrLabel.label || '')) ||
      /orchestrator/i.test(String(optOrLabel.modelId || optOrLabel.value || ''))
    );
  }

  function inferVendor(baseName) {
    const s = String(baseName || '').toLowerCase();
    if (isOrchestratorOption(s)) return 'orchestrator';
    if (/claude|opus|sonnet|haiku|anthropic/.test(s)) return 'anthropic';
    if (/gpt|codex|openai|\bo[134](?:\b|-)/.test(s)) return 'openai';
    if (/gemini|hydrogen|carbon|neon|argon|flash|pro|google/.test(s)) return 'google';
    if (/deepseek/.test(s)) return 'deepseek';
    if (/glm|zhipu|zcode/.test(s)) return 'zhipu';
    return 'other';
  }

  /* ── Effort Memory (localStorage) ──────────────────────────────────────── */

  function getStorage(rt) {
    try {
      if (rt && rt.localStorage && typeof rt.localStorage.getItem === 'function') return rt.localStorage;
    } catch {}
    try {
      if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
    } catch {}
    return null;
  }

  function readEffortMemory(rt) {
    const empty = { models: Object.create(null), orch: Object.create(null) };
    const storage = getStorage(rt);
    if (!storage) return empty;
    try {
      const parsed = JSON.parse(storage.getItem(EFFORT_MEMORY_KEY) || 'null');
      if (!parsed || typeof parsed !== 'object') return empty;
      for (const bucketName of ['models', 'orch']) {
        const src = parsed[bucketName];
        if (!src || typeof src !== 'object') continue;
        let count = 0;
        for (const [k, v] of Object.entries(src)) {
          if (count >= EFFORT_MEMORY_CAP) break;
          const norm = normalizeEffortToken(v);
          if (k.trim() && norm) {
            empty[bucketName][k.trim()] = norm;
            count += 1;
          }
        }
      }
    } catch {}
    return empty;
  }

  function saveEffortMemory(rt, baseName, effort, isOrch) {
    const key = String(baseName || '').trim();
    const norm = normalizeEffortToken(effort);
    if (!key || !norm) return false;
    const storage = getStorage(rt);
    if (!storage || typeof storage.setItem !== 'function') return false;
    const mem = readEffortMemory(rt);
    const bucket = isOrch ? mem.orch : mem.models;
    delete bucket[key];
    bucket[key] = norm;

    const trim = (obj) => {
      const entries = Object.entries(obj);
      const sliced = entries.slice(Math.max(0, entries.length - EFFORT_MEMORY_CAP));
      return Object.fromEntries(sliced);
    };

    try {
      storage.setItem(
        EFFORT_MEMORY_KEY,
        JSON.stringify({ v: 1, models: trim(mem.models), orch: trim(mem.orch) })
      );
      return true;
    } catch {
      return false;
    }
  }

  function getRememberedEffort(rt, baseName, isOrch) {
    const key = String(baseName || '').trim();
    if (!key) return '';
    const mem = readEffortMemory(rt);
    const bucket = isOrch ? mem.orch : mem.models;
    return bucket[key] || '';
  }

  /* ── Trigger Discovery & Lock State ────────────────────────────────────── */

  function isSubagentNode(el) {
    return Boolean(el && typeof el.closest === 'function' && el.closest('[data-testid="subagent-tab-conversation"]'));
  }

  function isInsideExcludedZone(el) {
    return Boolean(el && typeof el.closest === 'function' && el.closest(EXCLUDED_ZONE_SELECTOR));
  }

  function matchModelTriggerButton(target) {
    if (!target || typeof target.closest !== 'function') return null;
    const btn = target.closest('button, [role="button"]');
    if (!btn || isInsideExcludedZone(btn) || isSubagentNode(btn)) return null;
    if (typeof btn.matches === 'function' && btn.matches(TRIGGER_SELECTOR)) {
      return btn;
    }
    return null;
  }

  function isModelTriggerLocked(triggerBtn, doc) {
    if (triggerBtn) {
      if (triggerBtn.disabled === true) return true;
      if (typeof triggerBtn.hasAttribute === 'function' && triggerBtn.hasAttribute('disabled')) return true;
      let hint = '';
      if (typeof triggerBtn.getAttribute === 'function') {
        if (triggerBtn.getAttribute('aria-disabled') === 'true') return true;
        const dd = triggerBtn.getAttribute('data-disabled');
        if (dd !== null && dd !== undefined && dd !== 'false') return true;
        hint = `${triggerBtn.getAttribute('aria-label') || ''} ${triggerBtn.getAttribute('title') || ''}`;
        if (/cannot be changed while.*running|运行中.*无法切换/i.test(hint)) return true;
      }
      const cls = typeof triggerBtn.className === 'string' ? triggerBtn.className : '';
      if (cls.includes('cursor-not-allowed')) return true;
      // Antigravity v2.35+ allows model switching mid-turn (applies to /btw and next turn)
      if (/\/btw\b|messages sent after this turn|下一轮/i.test(hint)) return false;
      if (cls.includes('cursor-pointer')) return false;
    }

    const scope =
      triggerBtn && typeof triggerBtn.closest === 'function'
        ? triggerBtn.closest('[data-testid="agent-input-box"], [data-testid="conversation-view"]')
        : doc;
    if (scope && typeof scope.querySelector === 'function') {
      try {
        const cancelBtn = scope.querySelector('[data-testid="input-cancel-button"]');
        if (cancelBtn && cancelBtn.hidden !== true && !(cancelBtn.style && cancelBtn.style.display === 'none')) {
          return true;
        }
      } catch {}
    }
    return false;
  }

  /* ── React Fiber Reader ────────────────────────────────────────────────── */

  function getReactFiber(el) {
    if (!el || typeof el !== 'object') return null;
    let raw = null;
    const keys = Object.keys(el);
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      if (k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')) {
        raw = el[k];
        break;
      }
    }
    if (!raw) return null;
    if (raw.alternate) {
      let rootFiber = raw;
      let guard = 0;
      while (rootFiber.return && guard < 100) {
        rootFiber = rootFiber.return;
        guard += 1;
      }
      if (rootFiber?.stateNode?.current && rootFiber.stateNode.current !== rootFiber) {
        return raw.alternate;
      }
    }
    return raw;
  }

  function readHostModelContext(el, rt) {
    if (rt && rt.__agCodexMockHost) {
      const mock = rt.__agCodexMockHost;
      return typeof mock.getContext === 'function' ? mock.getContext(el) : mock;
    }

    const startFiber = getReactFiber(el);
    if (!startFiber) return null;

    let selectorCtx = null;
    let innerPopoverProps = null;
    let outerPopoverProps = null;
    let conversationId;
    let hasConversationSelector = false;
    let globalModelCtx = null;
    let rpcCtx = null;

    let cur = startFiber;
    for (let step = 0; cur && step < 500; step += 1, cur = cur.return) {
      const props = cur.memoizedProps;
      if (!props || typeof props !== 'object') continue;

      const val = props.value;
      if (!selectorCtx && val && typeof val === 'object' && val.effortIndex instanceof Map && Array.isArray(val.modelOptions)) {
        selectorCtx = val;
      }
      if (
        typeof props.setIsOpen === 'function' &&
        typeof props.setSelectedModel === 'function' &&
        Array.isArray(props.modelOptions)
      ) {
        if (!innerPopoverProps) innerPopoverProps = props;
        outerPopoverProps = props;
      }
      if (!hasConversationSelector && 'conversationId' in props && 'placement' in props) {
        hasConversationSelector = true;
        conversationId = props.conversationId;
      }
      if (!globalModelCtx && val && typeof val === 'object' && typeof val.setModelConfigByLabelForConversation === 'function') {
        globalModelCtx = val;
      }
      if (!rpcCtx && val && typeof val === 'object' && typeof val.retrieveUserQuotaSummary === 'function') {
        rpcCtx = val;
      }
      if (selectorCtx && outerPopoverProps && hasConversationSelector && globalModelCtx && rpcCtx) break;
    }

    if (!selectorCtx && !innerPopoverProps && !outerPopoverProps && !globalModelCtx) return null;

    const modelOptions =
      outerPopoverProps?.modelOptions ||
      innerPopoverProps?.modelOptions ||
      selectorCtx?.modelOptions ||
      globalModelCtx?.visibleModelConfigs ||
      [];

    const selectedModel =
      outerPopoverProps?.selectedModel ||
      innerPopoverProps?.selectedModel ||
      selectorCtx?.selectedModel ||
      (globalModelCtx
        ? hasConversationSelector && typeof globalModelCtx.getModelConfigForConversation === 'function'
          ? globalModelCtx.getModelConfigForConversation(conversationId)
          : globalModelCtx.currentModelConfig
        : null) ||
      null;

    const pickFn = (obj, name) => (typeof obj?.[name] === 'function' ? obj[name].bind(obj) : null);
    const userStatus = selectorCtx?.userStatus || outerPopoverProps?.userStatus || innerPopoverProps?.userStatus || null;
    const cachedQuotaSummary =
      selectorCtx?.quotaSummary ||
      selectorCtx?.userQuotaSummary ||
      outerPopoverProps?.quotaSummary ||
      outerPopoverProps?.userQuotaSummary ||
      innerPopoverProps?.quotaSummary ||
      innerPopoverProps?.userQuotaSummary ||
      globalModelCtx?.quotaSummary ||
      globalModelCtx?.userQuotaSummary ||
      rpcCtx?.quotaSummary ||
      rpcCtx?.userQuotaSummary ||
      null;
    const retrieveUserQuotaSummary = rpcCtx
      ? (req) => rpcCtx.retrieveUserQuotaSummary(req || {})
      : null;

    return {
      effortIndex: selectorCtx?.effortIndex instanceof Map ? selectorCtx.effortIndex : null,
      modelOptions: Array.isArray(modelOptions) ? modelOptions : [],
      selectedModel,
      userStatus,
      cachedQuotaSummary,
      retrieveUserQuotaSummary,
      orchestratorPlanners: Array.isArray(selectorCtx?.orchestratorPlanners) ? selectorCtx.orchestratorPlanners : [],
      orchestratorPlannerIndex:
        selectorCtx?.orchestratorPlannerIndex instanceof Map ? selectorCtx.orchestratorPlannerIndex : null,
      orchestratorDefaultPlanner: selectorCtx?.orchestratorDefaultPlanner || null,
      orchestratorPick:
        selectorCtx?.orchestratorPick && typeof selectorCtx.orchestratorPick === 'object'
          ? selectorCtx.orchestratorPick
          : null,
      conversationId,
      setModelConfigByLabelForConversation: pickFn(globalModelCtx, 'setModelConfigByLabelForConversation'),
      setCurrentModelConfigByLabel: pickFn(globalModelCtx, 'setCurrentModelConfigByLabel'),
      unwrappedSetSelectedModel:
        pickFn(outerPopoverProps, 'setSelectedModel') ||
        pickFn(innerPopoverProps, 'setSelectedModel') ||
        pickFn(selectorCtx, 'setSelectedModel'),
      setIsOpen:
        pickFn(outerPopoverProps, 'setIsOpen') ||
        pickFn(innerPopoverProps, 'setIsOpen') ||
        pickFn(selectorCtx, 'setIsOpen'),
    };
  }

  /* ── Catalog Grouping (Models + Effort Levels + Orchestrator Planners) ── */

  function buildOptionGroups(options, effortIndexMap) {
    const groupMap = new Map();
    const orderedKeys = [];

    const ensureGroup = (baseName, opt) => {
      let grp = groupMap.get(baseName);
      if (!grp) {
        grp = {
          baseName,
          vendor: inferVendor(baseName),
          isOrchestrator: isOrchestratorOption(opt || baseName),
          disabled: Boolean(opt?.disabled),
          description: typeof opt?.description === 'string' ? opt.description : '',
          badge: typeof opt?.badge === 'string' ? opt.badge : opt?.isNew ? 'New' : '',
          levelsMap: new Map(),
          fallbackOption: opt || null,
        };
        groupMap.set(baseName, grp);
        orderedKeys.push(baseName);
      } else {
        if (!opt?.disabled) grp.disabled = false;
        if (!grp.description && typeof opt?.description === 'string') grp.description = opt.description;
        if (!grp.fallbackOption && opt) grp.fallbackOption = opt;
      }
      return grp;
    };

    if (Array.isArray(options)) {
      for (const opt of options) {
        if (!opt || opt.isCustom || typeof opt.label !== 'string' || !opt.label.trim()) continue;
        if (isOrchestratorOption(opt)) {
          ensureGroup(opt.label.trim(), opt);
          continue;
        }
        const parsed = parseModelLabel(opt.label);
        if (!parsed) continue;
        const grp = ensureGroup(parsed.baseName, opt);
        if (parsed.effort && !grp.levelsMap.has(parsed.effort)) {
          grp.levelsMap.set(parsed.effort, {
            effort: parsed.effort,
            label: EFFORT_LABELS[parsed.effort] || parsed.effortLabel,
            shortLabel: EFFORT_SHORT_LABELS[parsed.effort] || parsed.effortLabel,
            option: opt,
          });
        }
      }
    }

    if (effortIndexMap instanceof Map) {
      effortIndexMap.forEach((inner, rawKey) => {
        if (!(inner instanceof Map) || inner.size === 0) return;
        let detectedBase = '';
        inner.forEach((opt) => {
          if (!detectedBase && opt && typeof opt.label === 'string') {
            const p = parseModelLabel(opt.label);
            if (p && p.baseName) detectedBase = p.baseName;
          }
        });
        const baseName = detectedBase || String(rawKey || '').trim();
        if (!baseName) return;
        let firstOpt = null;
        inner.forEach((opt) => {
          if (!firstOpt && opt) firstOpt = opt;
        });
        const grp = ensureGroup(baseName, firstOpt);
        inner.forEach((opt, effKey) => {
          const normEff = normalizeEffortToken(effKey);
          if (normEff && opt && !grp.levelsMap.has(normEff)) {
            grp.levelsMap.set(normEff, {
              effort: normEff,
              label: EFFORT_LABELS[normEff] || normEff,
              shortLabel: EFFORT_SHORT_LABELS[normEff] || normEff,
              option: opt,
            });
          }
        });
      });
    }

    return orderedKeys.map((key) => {
      const grp = groupMap.get(key);
      const levels = [];
      for (const eff of EFFORT_ORDER) {
        if (grp.levelsMap.has(eff)) levels.push(grp.levelsMap.get(eff));
      }
      return {
        baseName: grp.baseName,
        vendor: grp.vendor,
        isOrchestrator: grp.isOrchestrator,
        disabled: grp.disabled,
        description: grp.description,
        badge: grp.badge,
        levels,
        fallbackOption: grp.fallbackOption,
      };
    });
  }

  function resolveActivePlanner(ctx, allowFirstOption = true) {
    if (!ctx || !Array.isArray(ctx.orchestratorPlanners) || ctx.orchestratorPlanners.length === 0) return null;
    const match = (ref) => {
      if (!ref) return null;
      if (typeof ref === 'object' && typeof ref.label === 'string') return ref;
      return (
        ctx.orchestratorPlanners.find((p) => p && (p.value === ref || p.modelId === ref || p.label === ref)) || null
      );
    };
    return match(ctx.orchestratorPick?.model) || match(ctx.orchestratorDefaultPlanner) || (allowFirstOption ? ctx.orchestratorPlanners[0] : null);
  }

  function pickPreferredLevel(group, preferredEffort, rememberedEffort) {
    if (!group || !Array.isArray(group.levels) || group.levels.length === 0) return null;
    const candidates = [preferredEffort, rememberedEffort, 'high', 'medium'];
    for (const c of candidates) {
      const norm = normalizeEffortToken(c);
      if (!norm) continue;
      const found = group.levels.find((lv) => lv.effort === norm);
      if (found) return found;
    }
    return group.levels[group.levels.length - 1];
  }

  /* ── Host State Commit & Native Menu Control ───────────────────────────── */

  function dismissNativeMenu(ctx, doc) {
    try {
      if (ctx && typeof ctx.setIsOpen === 'function') ctx.setIsOpen(false);
    } catch {}
    if (!doc || typeof doc.querySelectorAll !== 'function') return;
    try {
      const panels = doc.querySelectorAll(
        `${PANEL_SELECTOR}, [data-radix-popper-content-wrapper] [role="menu"], [data-radix-popper-content-wrapper] [role="listbox"]`
      );
      for (const el of panels) {
        if (typeof el.dispatchEvent === 'function' && typeof KeyboardEvent === 'function') {
          el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
        }
      }
    } catch {}
  }

  function setterAccepted(result) {
    if (result && typeof result.then === 'function') {
      return Promise.resolve(result).then((value) => value !== false, () => false);
    }
    return result !== false;
  }

  function commitModelOption(ctx, targetOption, doc, anchorBtn) {
    if (!ctx || !targetOption || !targetOption.label) return false;
    try {
      if (typeof ctx.setModelConfigByLabelForConversation === 'function') {
        return setterAccepted(ctx.setModelConfigByLabelForConversation(targetOption.label, ctx.conversationId, false));
      }

      if (typeof ctx.unwrappedSetSelectedModel === 'function') {
        const pane =
          anchorBtn && typeof anchorBtn.closest === 'function'
            ? anchorBtn.closest('[data-testid="agent-input-box"], [data-testid="conversation-view"]')
            : null;
        const editor =
          pane?.querySelector?.('[contenteditable="true"]') || doc?.querySelector?.('[contenteditable="true"]') || null;
        const prevActive = doc?.activeElement || null;
        const preventSteal = (ev) => {
          ev?.stopPropagation?.();
          try {
            editor?.blur?.();
          } catch {}
        };
        editor?.addEventListener?.('focus', preventSteal, true);
        try {
          const accepted = setterAccepted(ctx.unwrappedSetSelectedModel(targetOption));
          if (editor && doc && doc.activeElement === editor) {
            try {
              editor.blur();
            } catch {}
            if (prevActive && prevActive !== editor && typeof prevActive.focus === 'function') {
              try {
                prevActive.focus();
              } catch {}
            }
          }
          return accepted;
        } finally {
          editor?.removeEventListener?.('focus', preventSteal, true);
        }
      }

      if (typeof ctx.setCurrentModelConfigByLabel === 'function') {
        return setterAccepted(ctx.setCurrentModelConfigByLabel(targetOption.label));
      }
    } catch {}
    return false;
  }

  function commitOrchestratorPlanner(ctx, plannerOption) {
    if (!ctx || !plannerOption || !ctx.orchestratorPick || typeof ctx.orchestratorPick.select !== 'function') {
      return false;
    }
    try {
      const def = ctx.orchestratorDefaultPlanner;
      const isDefault = def && def.value !== undefined && plannerOption.value !== undefined && def.value === plannerOption.value;
      const val = isDefault
        ? 0
        : plannerOption.value !== undefined && plannerOption.value !== null && plannerOption.value !== ''
          ? plannerOption.value
          : plannerOption.modelId || plannerOption.label;
      return setterAccepted(ctx.orchestratorPick.select(val, plannerOption));
    } catch {
      return false;
    }
  }

  /* ── Usage / Quota Summary Normalization ──────────────────────────────── */

  function parseResetTimeMs(resetTime) {
    if (!resetTime) return null;
    if (typeof resetTime === 'number' && Number.isFinite(resetTime)) {
      return resetTime > 1e12 ? resetTime : resetTime * 1000;
    }
    if (typeof resetTime === 'string') {
      const asNum = Number(resetTime);
      if (Number.isFinite(asNum) && asNum > 0) return asNum > 1e12 ? asNum : asNum * 1000;
      const parsed = Date.parse(resetTime);
      return Number.isFinite(parsed) ? parsed : null;
    }
    if (typeof resetTime === 'object') {
      const secRaw = resetTime.seconds;
      if (secRaw !== undefined && secRaw !== null) {
        const sec = Number(typeof secRaw === 'bigint' ? secRaw.toString() : secRaw);
        const nanos = Number(resetTime.nanos || 0);
        if (Number.isFinite(sec) && sec > 0) {
          return sec * 1000 + Math.floor((Number.isFinite(nanos) ? nanos : 0) / 1e6);
        }
      }
    }
    return null;
  }

  function extractBucketFraction(bucket) {
    if (!bucket || typeof bucket !== 'object') return null;
    let raw = null;
    if (bucket.remaining && typeof bucket.remaining === 'object') {
      if (bucket.remaining.case === 'remainingFraction' || typeof bucket.remaining.value === 'number') {
        raw = bucket.remaining.value;
      }
    } else if (typeof bucket.remainingFraction === 'number') {
      raw = bucket.remainingFraction;
    }
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
    return Math.max(0, Math.min(1, raw));
  }

  function extractModelsFromDescription(desc) {
    const text = String(desc || '').trim();
    if (!text) return '';
    const stripped = text.replace(/^Models within this group\s*[:：]\s*/i, '').trim();
    return stripped;
  }

  function extractTierSummary(userStatus) {
    if (!userStatus || typeof userStatus !== 'object') return null;
    const tierName =
      String(userStatus?.userTier?.name || userStatus?.planStatus?.planInfo?.planName || '').trim() ||
      (userStatus.pro ? 'Pro' : '');
    let credits = null;
    let minCreditsForUsage = null;
    const availList = userStatus?.userTier?.availableCredits;
    if (Array.isArray(availList) && availList.length > 0) {
      const first = availList[0];
      const amt = Number(typeof first?.creditAmount === 'bigint' ? first.creditAmount.toString() : first?.creditAmount);
      if (Number.isFinite(amt)) credits = amt;
      const minAmt = Number(
        typeof first?.minimumCreditAmountForUsage === 'bigint'
          ? first.minimumCreditAmountForUsage.toString()
          : first?.minimumCreditAmountForUsage
      );
      if (Number.isFinite(minAmt)) minCreditsForUsage = minAmt;
    }
    if (!tierName && credits === null) return null;
    return { tierName, credits, minCreditsForUsage };
  }

  function buildFallbackQuotaFromModels(modelOptions) {
    if (!Array.isArray(modelOptions) || modelOptions.length === 0) return [];
    const pools = new Map();
    const order = [];
    for (const opt of modelOptions) {
      if (!opt || typeof opt.label !== 'string' || !opt.quotaInfo) continue;
      const frac = extractBucketFraction(opt.quotaInfo);
      if (frac === null) continue;
      const resetMs = parseResetTimeMs(opt.quotaInfo.resetTime);
      const parsed = parseModelLabel(opt.label);
      const baseName = parsed ? parsed.baseName : opt.label.trim();
      const vendor = inferVendor(baseName);
      const poolKey = vendor === 'google' || vendor === 'orchestrator' ? 'gemini' : 'third-party';
      let pool = pools.get(poolKey);
      if (!pool) {
        pool = {
          displayName: poolKey === 'gemini' ? 'Gemini Models' : 'Claude and GPT models',
          models: new Set(),
          remainingFraction: frac,
          resetTimeMs: resetMs,
        };
        pools.set(poolKey, pool);
        order.push(poolKey);
      } else {
        if (frac < pool.remainingFraction) pool.remainingFraction = frac;
        if (!pool.resetTimeMs && resetMs) pool.resetTimeMs = resetMs;
      }
      pool.models.add(baseName);
    }

    return order.map((key) => {
      const pool = pools.get(key);
      return {
        displayName: pool.displayName,
        description: '',
        modelsSummary: [...pool.models].join(', '),
        buckets: [
          {
            bucketId: `${key}-quota`,
            displayName: 'Quota Remaining',
            description: '',
            window: '5h',
            remainingFraction: pool.remainingFraction,
            resetTimeMs: pool.resetTimeMs,
            disabled: false,
          },
        ],
      };
    });
  }

  function normalizeQuotaSummary(rpcResponse, ctx) {
    const payload = rpcResponse?.response || rpcResponse || null;
    const tier = extractTierSummary(ctx?.userStatus);
    const groups = [];
    let source = 'none';
    let note = '';

    if (payload && typeof payload === 'object') {
      if (typeof payload.description === 'string') note = payload.description.trim();
      if (Array.isArray(payload.groups) && payload.groups.length > 0) {
        source = 'rpc';
        for (const g of payload.groups) {
          if (!g || typeof g !== 'object') continue;
          const buckets = (Array.isArray(g.buckets) ? g.buckets : [])
            .map((b) => ({
              bucketId: String(b?.bucketId || ''),
              displayName: String(b?.displayName || ''),
              description: String(b?.description || ''),
              window: String(b?.window || ''),
              remainingFraction: extractBucketFraction(b),
              resetTimeMs: parseResetTimeMs(b?.resetTime),
              disabled: Boolean(b?.disabled),
            }))
            .filter((b) => b.remainingFraction !== null || b.displayName);
          groups.push({
            displayName: String(g.displayName || ''),
            description: String(g.description || ''),
            modelsSummary: extractModelsFromDescription(g.description),
            buckets,
          });
        }
      } else if (Array.isArray(payload.buckets) && payload.buckets.length > 0) {
        source = 'rpc';
        groups.push({
          displayName: '',
          description: '',
          modelsSummary: '',
          buckets: payload.buckets
            .map((b) => ({
              bucketId: String(b?.bucketId || ''),
              displayName: String(b?.displayName || ''),
              description: String(b?.description || ''),
              window: String(b?.window || ''),
              remainingFraction: extractBucketFraction(b),
              resetTimeMs: parseResetTimeMs(b?.resetTime),
              disabled: Boolean(b?.disabled),
            }))
            .filter((b) => b.remainingFraction !== null || b.displayName),
        });
      }
    }

    if (groups.length === 0 && ctx?.modelOptions) {
      const fallbackGroups = buildFallbackQuotaFromModels(ctx.modelOptions);
      if (fallbackGroups.length > 0) {
        source = 'models';
        groups.push(...fallbackGroups);
      }
    }

    return {
      source,
      tier,
      groups,
      note,
      fetchedAt: Date.now(),
    };
  }

  async function fetchHostQuotaSummary(ctx) {
    if (!ctx) return normalizeQuotaSummary(null, null);
    if (ctx.cachedQuotaSummary && typeof ctx.cachedQuotaSummary === 'object') {
      const cached = normalizeQuotaSummary(ctx.cachedQuotaSummary, ctx);
      if (cached.groups.length > 0) {
        return { ...cached, source: 'cache' };
      }
    }
    if (typeof ctx.retrieveUserQuotaSummary === 'function') {
      try {
        const res = await ctx.retrieveUserQuotaSummary({});
        const norm = normalizeQuotaSummary(res, ctx);
        if (norm.groups.length > 0) return norm;
      } catch {}
    }
    return normalizeQuotaSummary(null, ctx);
  }

  function detectDarkTheme(doc, win) {
    try {
      const rootEl = doc?.documentElement;
      const body = doc?.body;
      if (rootEl?.getAttribute?.('data-ag-cs-theme') === 'light') return false;
      if (rootEl?.getAttribute?.('data-ag-cs-theme') === 'dark') return true;
      if (rootEl?.classList?.contains?.('dark') || body?.classList?.contains?.('dark')) return true;
      const bg = win?.getComputedStyle?.(body)?.backgroundColor || '';
      const nums = bg.match(/[\d.]+/g);
      if (nums && nums.length >= 3) {
        if (nums.length > 3 && Number(nums[3]) < 0.2) return true;
        const luma = (0.2126 * Number(nums[0]) + 0.7152 * Number(nums[1]) + 0.0722 * Number(nums[2])) / 255;
        return luma < 0.5;
      }
    } catch {}
    return true;
  }

  return {
    ROOT_ID,
    EFFORT_MEMORY_KEY,
    EFFORT_ORDER,
    EFFORT_LABELS,
    EFFORT_SHORT_LABELS,
    TRIGGER_SELECTOR,
    PANEL_SELECTOR,
    normalizeEffortToken,
    parseModelLabel,
    isOrchestratorOption,
    inferVendor,
    readEffortMemory,
    saveEffortMemory,
    getRememberedEffort,
    matchModelTriggerButton,
    isModelTriggerLocked,
    getReactFiber,
    readHostModelContext,
    buildOptionGroups,
    resolveActivePlanner,
    pickPreferredLevel,
    dismissNativeMenu,
    commitModelOption,
    commitOrchestratorPlanner,
    parseResetTimeMs,
    extractTierSummary,
    normalizeQuotaSummary,
    fetchHostQuotaSummary,
    detectDarkTheme,
  };
});
