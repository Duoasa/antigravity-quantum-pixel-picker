/**
 * Antigravity Native-Aligned Model Picker Controller
 * Intercepts [data-testid="model-selector-trigger"] and renders a native-styled
 * Antigravity popover with QuotaView's quantum noise reasoning effort track.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module && typeof module.exports === 'object') {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.__agCodexPickerFactory = api;
  }
  if (typeof globalThis === 'object' && globalThis) {
    globalThis.__agCodexPickerFactory = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  const STYLE_ID = 'ag-codex-picker-styles';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function resolveBridge(rt) {
    if (rt && rt.__agCodexHostBridge) return rt.__agCodexHostBridge;
    if (typeof globalThis !== 'undefined' && globalThis.__agCodexHostBridge) return globalThis.__agCodexHostBridge;
    if (typeof require === 'function') {
      try {
        return require('./host-bridge.js');
      } catch {}
    }
    return null;
  }

  function resolveQuantumNoise(rt) {
    if (rt && rt.__agQuantumNoise) return rt.__agQuantumNoise;
    if (typeof globalThis !== 'undefined' && globalThis.__agQuantumNoise) return globalThis.__agQuantumNoise;
    if (typeof require === 'function') {
      try {
        return require('./quantum-noise.js');
      } catch {}
    }
    return null;
  }

  function resolveLocale(doc, win) {
    const lang = String(
      doc?.documentElement?.lang ||
        doc?.documentElement?.getAttribute?.('data-ag-cs-lang') ||
        win?.navigator?.language ||
        'en'
    ).toLowerCase();
    if (lang.startsWith('zh')) {
      return {
        isZh: true,
        selectModel: '选择模型',
        filterPlaceholder: '筛选模型...',
        noMatch: '没有匹配的模型',
        selectionUnconfirmed: '未确认切换，请重试。',
        reasoning: '思考档位',
        planner: '编排主规划核',
        fixed: '固定档位',
        nativeMenu: '原生菜单',
        kbdHint: '↑↓ 模型 · ←→ 档位',
        noContext: '未读取到宿主模型上下文',
        tabModels: '模型',
        tabUsage: '用量',
        refreshUsage: '用官方 CLI 刷新用量',
        cliSource: 'CLI 账户',
        cliAccountHint: '显示 CLI 登录账户的额度，桌面端可能使用其他账户。',
        cliOld: '请将 Antigravity CLI 升级至 1.1.11 或更高版本。',
        cliMissing: '未找到 agy。安装 Antigravity CLI 后重试。',
        cliFailed: '刷新失败，请确认 CLI 已登录后重试。',
        usageUnavailable: '暂无可用用量数据',
        openNativeMenu: '打开原生菜单查看',
        weeklyLimit: '每周额度',
        fiveHourLimit: '5 小时额度',
        quotaLimit: '剩余额度',
        fullQuota: '已满额',
        unavailable: '暂不可用',
        creditsLabel: 'AI 积分',
        resetsSoon: '即将重置',
      };
    }
    return {
      isZh: false,
      selectModel: 'Select model',
      filterPlaceholder: 'Filter models...',
      noMatch: 'No matching models',
      selectionUnconfirmed: 'Switch unconfirmed. Try again.',
      reasoning: 'Thinking level',
      planner: 'Orchestrator planner',
      fixed: 'Fixed level',
      nativeMenu: 'Native menu',
      kbdHint: '↑↓ Model · ←→ Level',
      noContext: 'Model context unavailable',
      tabModels: 'Models',
      tabUsage: 'Usage',
      refreshUsage: 'Refresh usage with the official CLI',
      cliSource: 'CLI account',
      cliAccountHint: 'Quotas are from the CLI sign-in, which may differ from the desktop account.',
      cliOld: 'Update Antigravity CLI to 1.1.11 or later.',
      cliMissing: 'Install the Antigravity CLI to refresh.',
      cliFailed: 'Refresh failed. Check your CLI sign-in and try again.',
      usageUnavailable: 'Usage data unavailable',
      openNativeMenu: 'Open native menu',
      weeklyLimit: 'Weekly Limit',
      fiveHourLimit: '5-Hour Limit',
      quotaLimit: 'Quota Remaining',
      fullQuota: 'Full quota',
      unavailable: 'Unavailable',
      creditsLabel: 'Credits',
      resetsSoon: 'Resets soon',
    };
  }

  function createSvgRefresh(doc) {
    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const p1 = doc.createElementNS(SVG_NS, 'path');
    p1.setAttribute('d', 'M13.25 8a5.25 5.25 0 1 1-1.35-3.52');
    p1.setAttribute('stroke', 'currentColor');
    p1.setAttribute('stroke-width', '1.5');
    p1.setAttribute('stroke-linecap', 'round');
    const p2 = doc.createElementNS(SVG_NS, 'path');
    p2.setAttribute('d', 'M13.25 2.75v2.75H10.5');
    p2.setAttribute('stroke', 'currentColor');
    p2.setAttribute('stroke-width', '1.5');
    p2.setAttribute('stroke-linecap', 'round');
    p2.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(p1);
    svg.appendChild(p2);
    return svg;
  }

  function localizeGroupName(name, t) {
    const clean = String(name || '').trim();
    if (!clean) return t.isZh ? '模型配额' : 'Model Quota';
    if (!t.isZh) return clean;
    if (/^gemini models$/i.test(clean)) return 'Gemini 模型';
    if (/^claude and gpt models$/i.test(clean)) return 'Claude 与 GPT 模型';
    return clean;
  }

  function localizeBucketLabel(bucket, t) {
    const winKey = String(bucket?.window || '').toLowerCase();
    if (winKey === 'weekly' || /weekly/i.test(bucket?.bucketId || '')) return t.weeklyLimit;
    if (winKey === '5h' || /5h|five\s*hour/i.test(bucket?.bucketId || bucket?.displayName || '')) return t.fiveHourLimit;
    return String(bucket?.displayName || '').trim() || t.quotaLimit;
  }

  function formatResetCountdown(resetTimeMs, t) {
    if (!resetTimeMs || !Number.isFinite(resetTimeMs)) return '';
    const diffMs = resetTimeMs - Date.now();
    if (diffMs <= 60 * 1000) return t.resetsSoon;
    const totalMin = Math.ceil(diffMs / 60000);
    const days = Math.floor(totalMin / (60 * 24));
    const hours = Math.floor((totalMin % (60 * 24)) / 60);
    const mins = totalMin % 60;
    if (t.isZh) {
      if (days > 0) return hours > 0 ? `${days}天 ${hours}小时后重置` : `${days}天后重置`;
      if (hours > 0) return mins > 0 ? `${hours}小时 ${mins}分钟后重置` : `${hours}小时后重置`;
      return `${mins}分钟后重置`;
    }
    if (days > 0) return hours > 0 ? `Resets in ${days}d ${hours}h` : `Resets in ${days}d`;
    if (hours > 0) return mins > 0 ? `Resets in ${hours}h ${mins}m` : `Resets in ${hours}h`;
    return `Resets in ${mins}m`;
  }

  function resolveQuotaBrand(group) {
    const text = `${group?.displayName || ''} ${group?.modelsSummary || ''}`;
    if (/claude|anthropic/i.test(text)) return 'claude';
    return 'default';
  }

  function createSvgCheck(doc) {
    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'acp-check');
    const path = doc.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M3.5 8.5L6.5 11.5L12.5 4.5');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.75');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }

  function markNoTranslate(el) {
    if (!el || typeof el.setAttribute !== 'function') return el;
    el.setAttribute('translate', 'no');
    el.setAttribute('data-ag-i18n-skip', '1');
    el.setAttribute('data-ag-no-tr', '1');
    el.setAttribute('data-ag-owned', '1');
    return el;
  }

  function mountCodexModelPicker(options) {
    const opts = options && typeof options === 'object' ? options : {};
    const win = opts.window || (typeof window !== 'undefined' ? window : globalThis);
    const doc = opts.document || win?.document || (typeof document !== 'undefined' ? document : null);
    const bridge = opts.bridge || resolveBridge(win);
    const quantumMod = opts.quantumNoise || resolveQuantumNoise(win);
    const cssText = typeof opts.cssText === 'string' ? opts.cssText : '';

    if (!doc || !bridge) return null;

    if (win.__agCodexModelPicker && typeof win.__agCodexModelPicker.destroy === 'function') {
      try {
        win.__agCodexModelPicker.destroy();
      } catch {}
    }

    let styleEl = null;
    if (cssText && (doc.head || doc.documentElement)) {
      const existing = doc.getElementById?.(STYLE_ID);
      if (existing) existing.remove();
      styleEl = doc.createElement('style');
      styleEl.id = STYLE_ID;
      styleEl.textContent = cssText;
      (doc.head || doc.documentElement).appendChild(styleEl);
    }

    let isDestroyed = false;
    let isOpen = false;
    let isReplayingNative = false;
    let triggerGesture = null;
    let pendingSelection = null;
    let queuedSelection = null;
    let selectionStatusEl = null;

    let anchorBtn = null;
    let liveCtx = null;
    let groups = [];
    let plannerGroups = [];
    let activeBaseName = '';
    let activeEffort = '';
    let activePlannerBase = '';
    let activePlannerEffort = '';
    let searchQuery = '';
    let focusedIndex = -1;
    let activeTab = 'models';
    let cachedQuota = null;
    let isQuotaLoading = false;
    let quotaReqSeq = 0;

    let rootEl = null;
    let popoverEl = null;
    let tabModelsBtnEl = null;
    let tabUsageBtnEl = null;
    let modelsPaneEl = null;
    let usagePaneEl = null;
    let usageHeadEl = null;
    let usageRefreshBtnEl = null;
    let cliStatus = '';
    let cliPending = false;
    let cliTimer;
    let usageTierWrapEl = null;
    let usageBodyEl = null;
    let searchWrapEl = null;
    let searchInputEl = null;
    let listEl = null;
    let orchSectionEl = null;
    let effortSectionEl = null;
    let effortValueEl = null;
    let quantumTrackEl = null;
    let quantumCanvasEl = null;
    let quantumOverlayEl = null;
    let quantumSurface = null;
    let sliderKnobEl = null;
    let sliderTickEls = [];
    let isDraggingEffort = false;
    let renderedLevelsSig = '';
    const KNOB_INSET_PX = 14;
    const QUOTA_CACHE_TTL_MS = 5 * 60 * 1000;

    function getVisibleGroups() {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return groups;
      return groups.filter((g) => g.baseName.toLowerCase().includes(q) || g.vendor.includes(q));
    }

    function getSelectedGroup() {
      return groups.find((g) => g.baseName === activeBaseName) || groups[0] || null;
    }

    function getSelectedPlannerGroup() {
      return plannerGroups.find((g) => g.baseName === activePlannerBase) || plannerGroups[0] || null;
    }

    function getActiveEffortSource() {
      const sel = getSelectedGroup();
      if (!sel) return { group: null, effort: '', isOrch: false };
      if (sel.isOrchestrator && plannerGroups.length > 0) {
        return { group: getSelectedPlannerGroup(), effort: activePlannerEffort, isOrch: true };
      }
      return { group: sel, effort: activeEffort, isOrch: false };
    }

    function syncStateFromHost(ctx) {
      liveCtx = ctx;
      if (!liveCtx) {
        groups = [];
        plannerGroups = [];
        activeBaseName = '';
        activeEffort = '';
        return false;
      }

      groups = bridge.buildOptionGroups(liveCtx.modelOptions, liveCtx.effortIndex);
      plannerGroups = bridge.buildOptionGroups(
        liveCtx.orchestratorPlanners,
        liveCtx.orchestratorPlannerIndex || liveCtx.effortIndex
      );

      const selOpt = liveCtx.selectedModel;
      if (selOpt && bridge.isOrchestratorOption(selOpt)) {
        const orchGrp = groups.find((g) => g.isOrchestrator);
        activeBaseName = orchGrp ? orchGrp.baseName : selOpt.label;
        activeEffort = '';
      } else if (selOpt && typeof selOpt.label === 'string') {
        const parsed = bridge.parseModelLabel(selOpt.label);
        activeBaseName = parsed ? parsed.baseName : selOpt.label;
        activeEffort = parsed ? parsed.effort : '';
      } else {
        activeBaseName = '';
        activeEffort = '';
      }

      const activePlan = bridge.resolveActivePlanner(liveCtx);
      if (activePlan && typeof activePlan.label === 'string') {
        const pp = bridge.parseModelLabel(activePlan.label);
        activePlannerBase = pp ? pp.baseName : activePlan.label;
        activePlannerEffort = pp ? pp.effort : '';
      } else {
        activePlannerBase = '';
        activePlannerEffort = '';
      }

      return groups.length > 0;
    }

    function sameOption(selected, requested) {
      if (!selected || selected.label !== requested.label) return false;
      const value = requested.value;
      // Some host versions expose the stable label alone on the selected option.
      if (selected.value == null || (typeof value !== 'string' && typeof value !== 'number')) return true;
      return selected.value === value;
    }

    // React setters can return before the next committed tree is readable.
    // Serialize writes and keep only the latest input queued during a commit.
    async function submitSelection(request) {
      if (!request.option || !isOpen) return;
      if (pendingSelection) {
        queuedSelection = sameOption(pendingSelection.option, request.option) &&
          Boolean(pendingSelection.planner) === Boolean(request.planner) ? null : request;
        return;
      }
      pendingSelection = request;
      const { option, group, level, planner, closeAfter } = request;
      const conversationId = liveCtx?.conversationId;
      function readCurrent() {
        if (anchorBtn.isConnected === false || bridge.isModelTriggerLocked(anchorBtn, doc)) return null;
        const ctx = bridge.readHostModelContext(anchorBtn, win);
        return ctx?.conversationId === conversationId ? ctx : null;
      }

      try {
        const ctx = readCurrent();
        if (!ctx || (planner && !bridge.isOrchestratorOption(ctx.selectedModel))) {
          close();
          return;
        }
        if (request.effortOnly) {
          const selected = planner ? bridge.resolveActivePlanner(ctx) : ctx.selectedModel;
          if (bridge.parseModelLabel(selected?.label)?.baseName !== group.baseName) return;
        }
        selectionStatusEl.textContent = '';
        const result = planner
          ? bridge.commitOrchestratorPlanner(ctx, option)
          : bridge.commitModelOption(ctx, option, doc, anchorBtn);
        let accepted = result;
        if (typeof result?.then === 'function') {
          accepted = undefined;
          result.then((ok) => { accepted = ok; });
        }
        for (const delay of [0, 32, 64, 128, 256, 512, 1024]) {
          if (delay) await new Promise((resolve) => win.setTimeout(resolve, delay));
          if (pendingSelection !== request) return;
          const current = readCurrent();
          if (!current) {
            close();
            return;
          }
          if (accepted === false) break;
          const selected = planner ? bridge.resolveActivePlanner(current, false) : current.selectedModel;
          if (accepted && sameOption(selected, option)) {
            syncStateFromHost(current);
            if (level) bridge.saveEffortMemory(win, group.baseName, level.effort, Boolean(planner));
            if (closeAfter && !queuedSelection) close();
            else {
              renderDynamicSections();
              positionPopover();
              if (group.isOrchestrator && !planner && !queuedSelection) {
                const currentPlanner = getSelectedPlannerGroup();
                if (currentPlanner) selectPlannerGroup(currentPlanner, activePlannerEffort);
              }
            }
            return;
          }
        }
        syncStateFromHost(readCurrent());
        renderDynamicSections();
        selectionStatusEl.textContent = resolveLocale(doc, win).selectionUnconfirmed;
      } catch (err) {
        if (isOpen && selectionStatusEl) selectionStatusEl.textContent = resolveLocale(doc, win).selectionUnconfirmed;
        win.console?.warn?.('[quantum-pixel-picker] Could not confirm model selection', err);
      } finally {
        if (pendingSelection === request) {
          pendingSelection = null;
          const next = queuedSelection;
          queuedSelection = null;
          if (next) void submitSelection(next);
        }
      }
    }

    function selectModelGroup(group, closeAfter) {
      if (!group || group.disabled) return;
      const remembered = bridge.getRememberedEffort(win, group.baseName, false);
      const level = bridge.pickPreferredLevel(group, '', remembered);
      void submitSelection({ group, level, option: level?.option || group.fallbackOption, closeAfter });
    }

    function selectPlannerGroup(group, preferredEffort = '') {
      if (!group || group.disabled) return;
      const remembered = bridge.getRememberedEffort(win, group.baseName, true);
      const level = bridge.pickPreferredLevel(group, preferredEffort, remembered);
      void submitSelection({ group, level, option: level?.option || group.fallbackOption, planner: true });
    }

    function selectEffortLevel(level, planner) {
      const group = planner ? getSelectedPlannerGroup() : getSelectedGroup();
      if (group && level) void submitSelection({ group, level, option: level.option, planner, effortOnly: true });
    }

    function knobOffsetCss(pct) {
      const clamped = Math.max(0, Math.min(1, Number(pct) || 0));
      return `calc(${KNOB_INSET_PX}px + (100% - ${KNOB_INSET_PX * 2}px) * ${clamped})`;
    }

    function updateSliderVisual(pct, activeIdx, count, labelText) {
      if (sliderKnobEl) {
        sliderKnobEl.style.left = knobOffsetCss(pct);
      }
      for (let i = 0; i < sliderTickEls.length; i += 1) {
        sliderTickEls[i].setAttribute('data-reached', i <= activeIdx ? '1' : '0');
      }
      if (quantumTrackEl && count > 1) {
        quantumTrackEl.setAttribute('aria-valuemin', '0');
        quantumTrackEl.setAttribute('aria-valuemax', String(count - 1));
        quantumTrackEl.setAttribute('aria-valuenow', String(activeIdx));
        if (labelText) quantumTrackEl.setAttribute('aria-valuetext', labelText);
      }
    }

    function renderModelList() {
      if (!listEl) return;
      const t = resolveLocale(doc, win);
      listEl.textContent = '';

      const visible = getVisibleGroups();
      if (!liveCtx) {
        const empty = doc.createElement('div');
        empty.className = 'acp-empty';
        empty.textContent = t.noContext;
        listEl.appendChild(empty);
        return;
      }
      if (visible.length === 0) {
        const empty = doc.createElement('div');
        empty.className = 'acp-empty';
        empty.textContent = t.noMatch;
        listEl.appendChild(empty);
        return;
      }

      visible.forEach((grp, idx) => {
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'acp-row';
        btn.setAttribute('role', 'option');
        const isSelected = grp.baseName === activeBaseName;
        btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        btn.setAttribute('data-selected', isSelected ? '1' : '0');
        btn.setAttribute('data-focused', idx === focusedIndex ? '1' : '0');
        if (grp.disabled) btn.disabled = true;

        const left = doc.createElement('span');
        left.className = 'acp-row-left';

        const name = doc.createElement('span');
        name.className = 'acp-row-name';
        name.textContent = grp.baseName;
        left.appendChild(name);

        const right = doc.createElement('span');
        right.className = 'acp-row-right';

        if (grp.isOrchestrator) {
          const pill = doc.createElement('span');
          pill.className = 'acp-pill';
          pill.textContent = 'Orch';
          right.appendChild(pill);
        } else if (grp.levels.length >= 2) {
          const shownEff = isSelected
            ? activeEffort
            : bridge.getRememberedEffort(win, grp.baseName, false) || grp.levels[grp.levels.length - 1]?.effort;
          const lv = grp.levels.find((l) => l.effort === shownEff) || grp.levels[0];
          if (lv) {
            const meta = doc.createElement('span');
            meta.className = 'acp-row-meta';
            meta.textContent = lv.shortLabel;
            right.appendChild(meta);
          }
        } else if (grp.badge) {
          const pill = doc.createElement('span');
          pill.className = 'acp-pill';
          pill.textContent = grp.badge;
          right.appendChild(pill);
        }

        right.appendChild(createSvgCheck(doc));
        btn.appendChild(left);
        btn.appendChild(right);

        btn.addEventListener('mouseenter', () => {
          focusedIndex = idx;
          const rows = listEl.querySelectorAll('.acp-row');
          for (let i = 0; i < rows.length; i += 1) {
            rows[i].setAttribute('data-focused', i === idx ? '1' : '0');
          }
        });

        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const alreadySelected = grp.baseName === activeBaseName;
          if (alreadySelected && !pendingSelection) {
            close();
          } else {
            selectModelGroup(grp, grp.levels.length < 2 && !grp.isOrchestrator);
          }
        });

        listEl.appendChild(btn);
      });
    }

    function renderOrchestratorSection() {
      if (!orchSectionEl) return;
      const sel = getSelectedGroup();
      if (!sel || !sel.isOrchestrator || plannerGroups.length === 0) {
        orchSectionEl.style.display = 'none';
        orchSectionEl.textContent = '';
        return;
      }

      const t = resolveLocale(doc, win);
      orchSectionEl.style.display = '';
      orchSectionEl.textContent = '';

      const head = doc.createElement('div');
      head.className = 'acp-orch-head';
      head.textContent = t.planner;
      orchSectionEl.appendChild(head);

      const chips = doc.createElement('div');
      chips.className = 'acp-orch-chips';

      for (const pGrp of plannerGroups) {
        const chip = doc.createElement('button');
        chip.type = 'button';
        chip.className = 'acp-orch-chip';
        chip.setAttribute('data-selected', pGrp.baseName === activePlannerBase ? '1' : '0');
        chip.textContent = pGrp.baseName;
        chip.addEventListener('click', (ev) => {
          ev.stopPropagation();
          selectPlannerGroup(pGrp);
        });
        chips.appendChild(chip);
      }
      orchSectionEl.appendChild(chips);
    }

    function getTrackWidth() {
      const rect = quantumTrackEl?.getBoundingClientRect?.();
      return (rect && rect.width) || quantumTrackEl?.clientWidth || 272;
    }

    function triggerKnobDetentPulse() {
      if (!sliderKnobEl) return;
      sliderKnobEl.removeAttribute?.('data-snapped');
      void sliderKnobEl.offsetWidth;
      sliderKnobEl.setAttribute?.('data-snapped', '1');
    }

    function syncQuantumTrack(effortKey, activeIdx, count, locked, customFront) {
      const isDark = bridge.detectDarkTheme(doc, win);
      const accent = quantumMod?.getEffortAccentColor?.(effortKey, isDark) || '';
      if (effortValueEl && accent) {
        effortValueEl.style.setProperty?.('--acp-effort-accent', accent);
        effortValueEl.style.color = accent;
      }
      if (quantumTrackEl) {
        quantumTrackEl.setAttribute('data-locked', locked ? '1' : '0');
        quantumTrackEl.setAttribute('data-effort', effortKey || 'off');
        if (accent) quantumTrackEl.style.setProperty?.('--acp-effort-accent', accent);
      }

      const trackW = getTrackWidth();
      const front =
        typeof customFront === 'number' && Number.isFinite(customFront)
          ? customFront
          : quantumMod?.computeFrontFraction
            ? quantumMod.computeFrontFraction(activeIdx, count, effortKey, trackW, KNOB_INSET_PX)
            : 0.5;

      const trackBg =
        quantumTrackEl && typeof win?.getComputedStyle === 'function'
          ? win.getComputedStyle(quantumTrackEl).backgroundColor || ''
          : '';

      if (!quantumSurface && quantumCanvasEl && quantumMod?.createQuantumNoiseSurface) {
        quantumSurface = quantumMod.createQuantumNoiseSurface({
          canvas: quantumCanvasEl,
          window: win,
          effort: effortKey,
          front,
          isLight: !isDark,
          backgroundColor: trackBg,
        });
      } else if (quantumSurface) {
        quantumSurface.setState({
          effort: effortKey,
          front,
          isLight: !isDark,
          backgroundColor: trackBg,
        });
      }
    }

    function renderEffortSection() {
      if (!effortSectionEl || !effortValueEl || !quantumOverlayEl) return;
      const t = resolveLocale(doc, win);
      const src = getActiveEffortSource();
      const levels = src.group?.levels || [];

      if (levels.length < 2) {
        const single = levels[0];
        const effKey = single ? single.effort : 'off';
        effortValueEl.textContent = single ? single.label : t.fixed;
        syncQuantumTrack(effKey, 0, 1, true);

        const sig = `fixed:${effKey}`;
        if (renderedLevelsSig !== sig) {
          renderedLevelsSig = sig;
          quantumOverlayEl.textContent = '';
          sliderKnobEl = null;
          sliderTickEls = [];
          quantumTrackEl?.removeAttribute?.('role');
          const fixed = doc.createElement('div');
          fixed.className = 'acp-effort-fixed-overlay';
          fixed.textContent = single ? `${single.label} · ${t.fixed}` : t.fixed;
          quantumOverlayEl.appendChild(fixed);
        }
        return;
      }

      let activeIdx = levels.findIndex((lv) => lv.effort === src.effort);
      if (activeIdx < 0) activeIdx = levels.length - 1;
      const currentLv = levels[activeIdx];
      const stopPct = activeIdx / Math.max(1, levels.length - 1);

      effortValueEl.textContent = currentLv.label;
      syncQuantumTrack(currentLv.effort, activeIdx, levels.length, false);

      // Keep the same DOM knob & ticks when only the active tier changes
      const sig = JSON.stringify([src.isOrch, src.group.baseName, levels.map((lv) => lv.effort)]);
      if (renderedLevelsSig === sig && sliderKnobEl) {
        if (!isDraggingEffort) {
          updateSliderVisual(stopPct, activeIdx, levels.length, currentLv.label);
        }
        return;
      }

      renderedLevelsSig = sig;
      quantumOverlayEl.textContent = '';
      sliderTickEls = [];

      const sliderLayer = doc.createElement('div');
      sliderLayer.className = 'acp-slider-layer';
      quantumTrackEl?.setAttribute?.('role', 'slider');
      quantumTrackEl?.setAttribute?.('aria-label', t.reasoning);

      const ticksWrap = doc.createElement('div');
      ticksWrap.className = 'acp-slider-ticks';
      for (let i = 0; i < levels.length; i += 1) {
        const tick = doc.createElement('span');
        tick.className = 'acp-slider-tick';
        tick.style.left = knobOffsetCss(i / Math.max(1, levels.length - 1));
        tick.setAttribute('data-reached', i <= activeIdx ? '1' : '0');
        ticksWrap.appendChild(tick);
        sliderTickEls.push(tick);
      }
      sliderLayer.appendChild(ticksWrap);

      const knob = doc.createElement('div');
      knob.className = 'acp-slider-knob';
      knob.setAttribute('aria-hidden', 'true');
      sliderLayer.appendChild(knob);
      sliderKnobEl = knob;

      const pctFromClientX = (clientX) => {
        const rect = sliderLayer.getBoundingClientRect();
        if (!rect || rect.width <= KNOB_INSET_PX * 2) return 0;
        return Math.max(0, Math.min(1, (clientX - rect.left - KNOB_INSET_PX) / (rect.width - KNOB_INSET_PX * 2)));
      };

      let pointerActive = false;
      let downClientX = 0;

      const applyScrubAt = (clientX) => {
        const rawPct = pctFromClientX(clientX);
        const idx = Math.max(0, Math.min(levels.length - 1, Math.round(rawPct * (levels.length - 1))));
        const targetLv = levels[idx];
        // Silky 1:1 smooth tracking while dragging
        updateSliderVisual(rawPct, idx, levels.length, targetLv?.label || '');
        if (targetLv) {
          const liveFront = quantumMod?.computeFrontFromPct
            ? quantumMod.computeFrontFromPct(rawPct, getTrackWidth(), KNOB_INSET_PX)
            : rawPct;
          syncQuantumTrack(targetLv.effort, idx, levels.length, false, liveFront);
          if (pendingSelection || targetLv.effort !== getActiveEffortSource().effort) {
            selectEffortLevel(targetLv, src.isOrch);
          }
        }
      };

      const snapClickToStop = (clientX) => {
        const rawPct = pctFromClientX(clientX);
        const idx = Math.max(0, Math.min(levels.length - 1, Math.round(rawPct * (levels.length - 1))));
        const stopPct = idx / Math.max(1, levels.length - 1);
        const targetLv = levels[idx];
        // Strong magnetic spring snap on click/tap
        updateSliderVisual(stopPct, idx, levels.length, targetLv?.label || '');
        triggerKnobDetentPulse();
        if (targetLv) {
          syncQuantumTrack(targetLv.effort, idx, levels.length, false);
          if (pendingSelection || targetLv.effort !== getActiveEffortSource().effort) {
            selectEffortLevel(targetLv, src.isOrch);
          }
        }
      };

      sliderLayer.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return;
        ev.stopPropagation();
        pointerActive = true;
        isDraggingEffort = false;
        downClientX = ev.clientX;
        quantumTrackEl?.removeAttribute?.('data-dragging');
        try {
          sliderLayer.setPointerCapture?.(ev.pointerId);
        } catch {}
        snapClickToStop(ev.clientX);
      });
      sliderLayer.addEventListener('pointermove', (ev) => {
        if (!pointerActive) return;
        ev.stopPropagation();
        if (!isDraggingEffort) {
          if (Math.abs(ev.clientX - downClientX) < 3) return;
          isDraggingEffort = true;
          quantumTrackEl?.setAttribute?.('data-dragging', '1');
        }
        applyScrubAt(ev.clientX);
      });
      const stopDrag = (ev) => {
        if (!pointerActive) return;
        const wasScrubbing = isDraggingEffort;
        pointerActive = false;
        isDraggingEffort = false;
        quantumTrackEl?.removeAttribute?.('data-dragging');
        try {
          sliderLayer.releasePointerCapture?.(ev.pointerId);
        } catch {}
        if (wasScrubbing) {
          const curSrc = getActiveEffortSource();
          const curIdx = Math.max(0, levels.findIndex((l) => l.effort === curSrc.effort));
          const snapPct = curIdx / Math.max(1, levels.length - 1);
          updateSliderVisual(snapPct, curIdx, levels.length, levels[curIdx]?.label || '');
          triggerKnobDetentPulse();
          syncQuantumTrack(levels[curIdx]?.effort || 'low', curIdx, levels.length, false);
        }
      };
      sliderLayer.addEventListener('pointerup', stopDrag);
      sliderLayer.addEventListener('pointercancel', stopDrag);

      quantumOverlayEl.appendChild(sliderLayer);
      updateSliderVisual(stopPct, activeIdx, levels.length, currentLv.label);
    }

    function destroyQuantumSurface() {
      if (quantumSurface) {
        try {
          quantumSurface.destroy();
        } catch {}
        quantumSurface = null;
      }
    }

    function renderUsagePane() {
      if (!usagePaneEl || !usageTierWrapEl || !usageBodyEl) return;
      const t = resolveLocale(doc, win);
      const data = cachedQuota;

      usageTierWrapEl.textContent = '';
      const fromCli = data?.source === 'cli';
      const tier = fromCli ? null : data?.tier || bridge.extractTierSummary?.(liveCtx?.userStatus);
      if (fromCli || cliStatus) {
        const source = doc.createElement('span');
        source.className = 'acp-cli-status';
        source.setAttribute('role', 'status');
        source.textContent = [fromCli && t.cliSource, cliStatus].filter(Boolean).join(' · ');
        if (fromCli) source.title = t.cliAccountHint;
        usageTierWrapEl.appendChild(source);
      }
      let hasTierInfo = false;
      if (tier?.tierName) {
        const pill = doc.createElement('span');
        pill.className = 'acp-usage-tier-pill';
        pill.textContent = tier.tierName;
        usageTierWrapEl.appendChild(pill);
        hasTierInfo = true;
      }
      if (tier && typeof tier.credits === 'number' && Number.isFinite(tier.credits)) {
        const cred = doc.createElement('span');
        cred.className = 'acp-usage-credits';
        cred.textContent = `${t.creditsLabel}: ${tier.credits}`;
        usageTierWrapEl.appendChild(cred);
        hasTierInfo = true;
      }
      if (usageHeadEl) {
        const ready = doc.documentElement?.getAttribute('data-ag-cli-usage') === 'ready';
        usageRefreshBtnEl.hidden = !ready;
        usageRefreshBtnEl.disabled = cliPending;
        usageRefreshBtnEl.setAttribute('data-loading', cliPending ? '1' : '0');
        usageHeadEl.style.display = hasTierInfo || ready || fromCli || cliStatus ? '' : 'none';
      }

      usageBodyEl.textContent = '';

      if (isQuotaLoading && (!data || !Array.isArray(data.groups) || data.groups.length === 0)) {
        for (let i = 0; i < 2; i += 1) {
          const sk = doc.createElement('div');
          sk.className = 'acp-usage-skeleton';
          usageBodyEl.appendChild(sk);
        }
        return;
      }

      const quotaGroups = Array.isArray(data?.groups) ? data.groups : [];
      if (quotaGroups.length === 0) {
        const empty = doc.createElement('div');
        empty.className = 'acp-usage-empty';
        const msg = doc.createElement('div');
        msg.textContent = t.usageUnavailable;
        empty.appendChild(msg);
        const fallbackBtn = doc.createElement('button');
        fallbackBtn.type = 'button';
        fallbackBtn.className = 'acp-usage-fallback-btn';
        fallbackBtn.textContent = t.openNativeMenu;
        fallbackBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          openNativeMenuFallback();
        });
        empty.appendChild(fallbackBtn);
        usageBodyEl.appendChild(empty);
        return;
      }

      for (const group of quotaGroups) {
        const brand = resolveQuotaBrand(group);
        const card = doc.createElement('div');
        card.className = 'acp-usage-card';
        card.setAttribute('data-brand', brand);

        const cardHead = doc.createElement('div');
        cardHead.className = 'acp-usage-card-head';

        const title = doc.createElement('div');
        title.className = 'acp-usage-group-title';
        title.textContent = localizeGroupName(group.displayName, t);
        cardHead.appendChild(title);

        if (group.modelsSummary) {
          const modelsEl = doc.createElement('div');
          modelsEl.className = 'acp-usage-group-models';
          modelsEl.textContent = group.modelsSummary;
          modelsEl.setAttribute('title', group.modelsSummary);
          cardHead.appendChild(modelsEl);
        }
        card.appendChild(cardHead);

        const bucketsWrap = doc.createElement('div');
        bucketsWrap.className = 'acp-usage-buckets';

        for (const bucket of group.buckets || []) {
          const frac = typeof bucket.remainingFraction === 'number' ? bucket.remainingFraction : null;
          const pctInt = frac !== null ? Math.round(frac * 100) : null;

          const row = doc.createElement('div');
          row.className = 'acp-usage-bucket';

          const top = doc.createElement('div');
          top.className = 'acp-usage-bucket-top';

          const labelEl = doc.createElement('span');
          labelEl.className = 'acp-usage-bucket-label';
          labelEl.textContent = localizeBucketLabel(bucket, t);

          const pctEl = doc.createElement('span');
          pctEl.className = 'acp-usage-bucket-pct';
          pctEl.setAttribute('data-brand', brand);
          pctEl.textContent = pctInt !== null ? `${pctInt}%` : '—';

          top.appendChild(labelEl);
          top.appendChild(pctEl);
          row.appendChild(top);

          const track = doc.createElement('div');
          track.className = 'acp-usage-bar-track';
          const fill = doc.createElement('div');
          fill.className = 'acp-usage-bar-fill';
          fill.setAttribute('data-brand', brand);
          fill.style.width = `${pctInt !== null ? Math.max(0, Math.min(100, pctInt)) : 0}%`;
          track.appendChild(fill);
          row.appendChild(track);

          let metaText = '';
          if (bucket.disabled) {
            metaText = t.unavailable;
          } else if (bucket.resetTimeMs) {
            metaText = formatResetCountdown(bucket.resetTimeMs, t);
          } else if (frac !== null && frac >= 0.999) {
            metaText = t.fullQuota;
          }
          if (metaText) {
            const metaEl = doc.createElement('div');
            metaEl.className = 'acp-usage-bucket-meta';
            metaEl.textContent = metaText;
            row.appendChild(metaEl);
          }

          bucketsWrap.appendChild(row);
        }

        card.appendChild(bucketsWrap);
        usageBodyEl.appendChild(card);
      }
    }

    function onCliUsage(event) {
      if (!isOpen || event.target !== usageRefreshBtnEl) return;
      let update;
      try { update = JSON.parse(event.detail); } catch { return; }
      if (!update || typeof update !== 'object') return;
      const t = resolveLocale(doc, win);
      win.clearTimeout?.(cliTimer);
      if (update.loading) {
        // An earlier passive read must not replace the result of this click.
        quotaReqSeq++;
        isQuotaLoading = false;
        cliStatus = '';
        cliPending = true;
        cliTimer = win.setTimeout(() => {
          cliPending = false;
          cliStatus = t.cliFailed;
          renderUsagePane();
        }, 25000);
      } else {
        cliPending = false;
        if (update.data?.groups?.length) {
          cachedQuota = { ...bridge.normalizeQuotaSummary(update.data, null), source: 'cli' };
          cliStatus = '';
        } else {
          const messages = { 'missing-cli': t.cliMissing, 'old-cli': t.cliOld };
          cliStatus = messages[update.error] || t.cliFailed;
        }
      }
      renderUsagePane();
    }

    function loadUsageQuota() {
      if (!liveCtx || typeof bridge.fetchHostQuotaSummary !== 'function') {
        renderUsagePane();
        return;
      }

      const now = Date.now();
      const cacheFresh =
        cachedQuota &&
        ['rpc', 'cache', 'cli'].includes(cachedQuota.source) &&
        now - (cachedQuota.fetchedAt || 0) < QUOTA_CACHE_TTL_MS;
      if (cacheFresh || isQuotaLoading || cliPending) {
        renderUsagePane();
        return;
      }

      if (liveCtx.cachedQuotaSummary && typeof bridge.normalizeQuotaSummary === 'function') {
        const hostCached = bridge.normalizeQuotaSummary(liveCtx.cachedQuotaSummary, liveCtx);
        if (hostCached && hostCached.groups && hostCached.groups.length > 0) {
          cachedQuota = { ...hostCached, source: 'cache' };
          renderUsagePane();
          return;
        }
      }

      if (!cachedQuota && typeof bridge.normalizeQuotaSummary === 'function') {
        const instant = bridge.normalizeQuotaSummary(null, liveCtx);
        if (instant && instant.groups && instant.groups.length > 0) {
          cachedQuota = instant;
        }
      }

      isQuotaLoading = true;
      quotaReqSeq += 1;
      const mySeq = quotaReqSeq;
      renderUsagePane();

      Promise.resolve(bridge.fetchHostQuotaSummary(liveCtx))
        .then((summary) => {
          if (isDestroyed || mySeq !== quotaReqSeq) return;
          isQuotaLoading = false;
          if (summary && (summary.groups.length > 0 || !cachedQuota)) {
            cachedQuota = summary;
          }
          if (isOpen && activeTab === 'usage') {
            renderUsagePane();
            positionPopover();
          }
        })
        .catch(() => {
          if (isDestroyed || mySeq !== quotaReqSeq) return;
          isQuotaLoading = false;
          if (isOpen && activeTab === 'usage') {
            renderUsagePane();
            positionPopover();
          }
        });
    }

    function setActiveTab(nextTab) {
      const normalized = nextTab === 'usage' ? 'usage' : 'models';
      activeTab = normalized;

      if (tabModelsBtnEl) {
        tabModelsBtnEl.setAttribute('data-active', activeTab === 'models' ? '1' : '0');
        tabModelsBtnEl.setAttribute('aria-selected', activeTab === 'models' ? 'true' : 'false');
      }
      if (tabUsageBtnEl) {
        tabUsageBtnEl.setAttribute('data-active', activeTab === 'usage' ? '1' : '0');
        tabUsageBtnEl.setAttribute('aria-selected', activeTab === 'usage' ? 'true' : 'false');
      }

      if (modelsPaneEl) modelsPaneEl.style.display = activeTab === 'models' ? '' : 'none';
      if (usagePaneEl) usagePaneEl.style.display = activeTab === 'usage' ? '' : 'none';

      if (activeTab === 'usage') {
        destroyQuantumSurface();
        renderUsagePane();
        loadUsageQuota();
      } else {
        renderedLevelsSig = '';
        renderDynamicSections();
      }
      positionPopover();
    }

    function renderDynamicSections() {
      if (searchWrapEl) {
        searchWrapEl.style.display = groups.length >= 7 ? '' : 'none';
      }
      renderModelList();
      renderOrchestratorSection();
      if (activeTab === 'models') {
        renderEffortSection();
      }
    }

    function positionPopover() {
      if (!popoverEl || !anchorBtn) return;
      const margin = 12;
      const gap = 6;
      const vw = win.innerWidth || doc.documentElement?.clientWidth || 1280;
      const vh = win.innerHeight || doc.documentElement?.clientHeight || 800;

      const anchorRect = anchorBtn.getBoundingClientRect();
      // Use offsetWidth/offsetHeight (untransformed layout size) so open scale(0.975) never causes an 11px jump later
      const popRect = popoverEl.getBoundingClientRect();
      const popW = popoverEl.offsetWidth || popRect.width || 292;
      const popH = popoverEl.offsetHeight || popRect.height || 418;

      let left = anchorRect.left;
      if (left + popW > vw - margin) left = vw - popW - margin;
      if (left < margin) left = margin;

      let top = anchorRect.top - popH - gap;
      let originY = 'bottom';
      if (top < margin) {
        top = Math.min(vh - popH - margin, anchorRect.bottom + gap);
        originY = 'top';
      }
      if (top < margin) top = margin;

      popoverEl.style.left = `${Math.round(left)}px`;
      popoverEl.style.top = `${Math.round(top)}px`;
      popoverEl.style.transformOrigin = `${originY} left`;
    }

    function openNativeMenuFallback() {
      const target = anchorBtn;
      close();
      if (!target) return;
      isReplayingNative = true;
      try {
        const rect = target.getBoundingClientRect?.() || { left: 0, top: 0, width: 0, height: 0 };
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        if (typeof win.PointerEvent === 'function') {
          target.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: cx, clientY: cy }));
          target.dispatchEvent(new win.PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, clientX: cx, clientY: cy }));
        }
        target.click?.();
      } finally {
        win.setTimeout?.(() => {
          isReplayingNative = false;
        }, 50);
      }
    }

    function buildDom() {
      const t = resolveLocale(doc, win);
      const existing = doc.getElementById?.(bridge.ROOT_ID);
      if (existing) existing.remove();

      renderedLevelsSig = '';
      rootEl = markNoTranslate(doc.createElement('div'));
      rootEl.id = bridge.ROOT_ID;
      rootEl.setAttribute('data-theme', bridge.detectDarkTheme(doc, win) ? 'dark' : 'light');

      popoverEl = doc.createElement('div');
      popoverEl.className = 'acp-popover';
      popoverEl.setAttribute('role', 'dialog');
      popoverEl.setAttribute('aria-label', t.selectModel);

      // Top segmented tab bar: Models / Usage
      const tabsHeader = doc.createElement('div');
      tabsHeader.className = 'acp-tabs-header';
      const tabsBar = doc.createElement('div');
      tabsBar.className = 'acp-tabs';
      tabsBar.setAttribute('role', 'tablist');

      tabModelsBtnEl = doc.createElement('button');
      tabModelsBtnEl.type = 'button';
      tabModelsBtnEl.className = 'acp-tab';
      tabModelsBtnEl.setAttribute('role', 'tab');
      tabModelsBtnEl.setAttribute('data-tab', 'models');
      tabModelsBtnEl.setAttribute('data-active', activeTab === 'models' ? '1' : '0');
      tabModelsBtnEl.setAttribute('aria-selected', activeTab === 'models' ? 'true' : 'false');
      tabModelsBtnEl.textContent = t.tabModels;
      tabModelsBtnEl.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (activeTab !== 'models') setActiveTab('models');
      });

      tabUsageBtnEl = doc.createElement('button');
      tabUsageBtnEl.type = 'button';
      tabUsageBtnEl.className = 'acp-tab';
      tabUsageBtnEl.setAttribute('role', 'tab');
      tabUsageBtnEl.setAttribute('data-tab', 'usage');
      tabUsageBtnEl.setAttribute('data-active', activeTab === 'usage' ? '1' : '0');
      tabUsageBtnEl.setAttribute('aria-selected', activeTab === 'usage' ? 'true' : 'false');
      tabUsageBtnEl.textContent = t.tabUsage;
      tabUsageBtnEl.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (activeTab !== 'usage') setActiveTab('usage');
      });

      tabsBar.appendChild(tabModelsBtnEl);
      tabsBar.appendChild(tabUsageBtnEl);
      tabsHeader.appendChild(tabsBar);
      popoverEl.appendChild(tabsHeader);

      // Models pane
      modelsPaneEl = doc.createElement('div');
      modelsPaneEl.className = 'acp-models-pane';
      modelsPaneEl.style.display = activeTab === 'models' ? '' : 'none';

      searchWrapEl = doc.createElement('div');
      searchWrapEl.className = 'acp-search-wrap';
      searchInputEl = doc.createElement('input');
      searchInputEl.type = 'text';
      searchInputEl.className = 'acp-search';
      searchInputEl.placeholder = t.filterPlaceholder;
      searchInputEl.autocomplete = 'off';
      searchInputEl.spellcheck = false;
      searchInputEl.addEventListener('input', () => {
        searchQuery = searchInputEl.value || '';
        focusedIndex = 0;
        renderModelList();
        positionPopover();
      });
      searchWrapEl.appendChild(searchInputEl);
      modelsPaneEl.appendChild(searchWrapEl);

      listEl = doc.createElement('div');
      listEl.className = 'acp-list';
      listEl.setAttribute('role', 'listbox');
      listEl.addEventListener('mouseleave', () => {
        focusedIndex = -1;
        const rows = listEl?.querySelectorAll?.('.acp-row') || [];
        for (let i = 0; i < rows.length; i += 1) {
          rows[i].setAttribute('data-focused', '0');
        }
      });
      modelsPaneEl.appendChild(listEl);
      selectionStatusEl = doc.createElement('div');
      selectionStatusEl.className = 'acp-selection-status';
      selectionStatusEl.setAttribute('role', 'status');
      modelsPaneEl.appendChild(selectionStatusEl);

      orchSectionEl = doc.createElement('div');
      orchSectionEl.className = 'acp-orch-section';
      orchSectionEl.style.display = 'none';
      modelsPaneEl.appendChild(orchSectionEl);

      effortSectionEl = doc.createElement('div');
      effortSectionEl.className = 'acp-effort-section';
      const effHead = doc.createElement('div');
      effHead.className = 'acp-effort-head';
      const effTitle = doc.createElement('span');
      effTitle.className = 'acp-effort-title';
      effTitle.textContent = t.reasoning;
      effortValueEl = doc.createElement('span');
      effortValueEl.className = 'acp-effort-value';
      effHead.appendChild(effTitle);
      effHead.appendChild(effortValueEl);
      effortSectionEl.appendChild(effHead);

      quantumTrackEl = doc.createElement('div');
      quantumTrackEl.className = 'acp-quantum-track';
      quantumCanvasEl = doc.createElement('canvas');
      quantumCanvasEl.className = 'acp-quantum-canvas';
      quantumCanvasEl.setAttribute('aria-hidden', 'true');
      quantumOverlayEl = doc.createElement('div');
      quantumOverlayEl.style.height = '100%';
      quantumTrackEl.appendChild(quantumCanvasEl);
      quantumTrackEl.appendChild(quantumOverlayEl);
      effortSectionEl.appendChild(quantumTrackEl);
      modelsPaneEl.appendChild(effortSectionEl);
      popoverEl.appendChild(modelsPaneEl);

      // Usage pane
      usagePaneEl = doc.createElement('div');
      usagePaneEl.className = 'acp-usage-pane';
      usagePaneEl.style.display = activeTab === 'usage' ? '' : 'none';

      usageHeadEl = doc.createElement('div');
      usageHeadEl.className = 'acp-usage-head';
      usageTierWrapEl = doc.createElement('div');
      usageTierWrapEl.className = 'acp-usage-tier-wrap';

      usageRefreshBtnEl = doc.createElement('button');
      usageRefreshBtnEl.type = 'button';
      usageRefreshBtnEl.className = 'acp-usage-refresh';
      usageRefreshBtnEl.hidden = true;
      usageRefreshBtnEl.title = t.refreshUsage;
      usageRefreshBtnEl.setAttribute('aria-label', t.refreshUsage);
      usageRefreshBtnEl.appendChild(createSvgRefresh(doc));
      usageRefreshBtnEl.addEventListener('ag-cli-usage', onCliUsage);
      usageHeadEl.appendChild(usageTierWrapEl);
      usageHeadEl.appendChild(usageRefreshBtnEl);
      usagePaneEl.appendChild(usageHeadEl);

      usageBodyEl = doc.createElement('div');
      usageBodyEl.className = 'acp-usage-body';
      usagePaneEl.appendChild(usageBodyEl);
      popoverEl.appendChild(usagePaneEl);

      rootEl.appendChild(popoverEl);
      (doc.body || doc.documentElement).appendChild(rootEl);
    }

    function open(trigger) {
      if (isDestroyed || !trigger) return false;
      if (bridge.isModelTriggerLocked(trigger, doc)) return false;
      if (isOpen) close();
      const ctx = bridge.readHostModelContext(trigger, win);
      if (!ctx) return false;
      const setters = [ctx.unwrappedSetSelectedModel, ctx.setModelConfigByLabelForConversation, ctx.setCurrentModelConfigByLabel];
      if (!setters.some((setter) => typeof setter === 'function')) return false;
      if (!syncStateFromHost(ctx)) return false;

      anchorBtn = trigger;
      searchQuery = '';
      activeTab = 'models';

      buildDom();
      focusedIndex = -1;
      renderDynamicSections();
      listEl?.querySelector?.('[data-selected="1"]')?.scrollIntoView?.({ block: 'nearest' });

      isOpen = true;
      positionPopover();
      if (typeof win.requestAnimationFrame === 'function') {
        win.requestAnimationFrame(() => {
          if (popoverEl) {
            positionPopover();
            popoverEl.setAttribute('data-open', '1');
          }
        });
      } else if (popoverEl) {
        popoverEl.setAttribute('data-open', '1');
      }

      bridge.dismissNativeMenu(liveCtx, doc);
      return true;
    }

    function close() {
      pendingSelection = null;
      queuedSelection = null;
      selectionStatusEl = null;
      isOpen = false;
      isDraggingEffort = false;
      renderedLevelsSig = '';
      quotaReqSeq += 1;
      isQuotaLoading = false;
      destroyQuantumSurface();
      if (rootEl && rootEl.parentNode) {
        rootEl.parentNode.removeChild(rootEl);
      }
      rootEl = null;
      popoverEl = null;
      tabModelsBtnEl = null;
      tabUsageBtnEl = null;
      modelsPaneEl = null;
      usagePaneEl = null;
      win.clearTimeout?.(cliTimer);
      cliPending = false;
      cliStatus = '';
      usageRefreshBtnEl = null;
      usageHeadEl = null;
      usageTierWrapEl = null;
      usageBodyEl = null;
      searchWrapEl = null;
      searchInputEl = null;
      listEl = null;
      orchSectionEl = null;
      effortSectionEl = null;
      effortValueEl = null;
      quantumTrackEl = null;
      quantumCanvasEl = null;
      quantumOverlayEl = null;
      sliderKnobEl = null;
      sliderTickEls = [];
    }

    /* ── Global Capture Event Interception ──────────────────────────────── */

    function stopEvent(ev) {
      ev.preventDefault?.();
      ev.stopPropagation?.();
      ev.stopImmediatePropagation?.();
    }

    function isInsidePicker(node) {
      return Boolean(rootEl && node && typeof rootEl.contains === 'function' && rootEl.contains(node));
    }

    function toggleTrigger(trig) {
      if (isOpen && anchorBtn === trig) {
        close();
        return true;
      }
      try {
        return open(trig);
      } catch (err) {
        close();
        win.console?.warn?.('[quantum-pixel-picker] Could not open picker', err);
        return false;
      }
    }

    function onTriggerEvent(ev) {
      if (isDestroyed || isReplayingNative || ev.button !== 0) return;
      if (ev.type === 'pointerdown') triggerGesture = null;
      if (isInsidePicker(ev.target)) return;
      const trig = bridge.matchModelTriggerButton(ev.target);
      if (!trig) {
        if (ev.type === 'pointerdown' && isOpen) close();
        return;
      }

      // Preserve the handling decision for the entire physical gesture, including
      // a native fallback whose model context becomes available before click.
      const standaloneClick = ev.type === 'click' && ev.detail === 0 && !ev.pointerType;
      if (triggerGesture?.trigger === trig && !standaloneClick) {
        if (triggerGesture.handled) stopEvent(ev);
        if (ev.type === 'click') triggerGesture = null;
        return;
      }
      const bypass = ev.altKey || ev.shiftKey || ev.ctrlKey || ev.metaKey || bridge.isModelTriggerLocked(trig, doc);
      if (bypass && isOpen) close();
      const handled = !bypass && toggleTrigger(trig);
      triggerGesture = ev.type === 'click' ? null : { trigger: trig, handled };
      if (handled) stopEvent(ev);
    }

    function onPointerCancel() {
      triggerGesture = null;
    }

    function onDocKeyDown(ev) {
      if (isDestroyed || !ev) return;
      if (!isOpen) {
        if (ev.repeat || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
        if (ev.key !== 'Enter' && ev.key !== ' ' && ev.key !== 'ArrowDown') return;
        const trigger = bridge.matchModelTriggerButton(ev.target);
        if (trigger && toggleTrigger(trigger)) stopEvent(ev);
        return;
      }
      if (ev.key === 'Escape') {
        stopEvent(ev);
        close();
        return;
      }

      if (ev.key === 'Tab') {
        stopEvent(ev);
        setActiveTab(activeTab === 'models' ? 'usage' : 'models');
        return;
      }

      if (activeTab !== 'models') return;

      const visible = getVisibleGroups();
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        if (visible.length === 0) return;
        stopEvent(ev);
        const delta = ev.key === 'ArrowDown' ? 1 : -1;
        if (focusedIndex < 0) {
          const selIdx = visible.findIndex((g) => g.baseName === activeBaseName);
          focusedIndex = selIdx >= 0 ? (selIdx + delta + visible.length) % visible.length : delta > 0 ? 0 : visible.length - 1;
        } else {
          focusedIndex = (focusedIndex + delta + visible.length) % visible.length;
        }
        renderModelList();
        const focusedRow = listEl?.querySelector?.('[data-focused="1"]');
        focusedRow?.scrollIntoView?.({ block: 'nearest' });
        return;
      }

      if (ev.key === 'Enter') {
        if (visible.length === 0) return;
        stopEvent(ev);
        const target = visible[Math.max(0, Math.min(visible.length - 1, focusedIndex))];
        if (target) {
          if (target.baseName === activeBaseName && !pendingSelection) close();
          else selectModelGroup(target, false);
        }
        return;
      }

      if ((ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && doc.activeElement !== searchInputEl) {
        const src = getActiveEffortSource();
        const levels = src.group?.levels || [];
        if (levels.length < 2) return;
        stopEvent(ev);
        const curIdx = Math.max(0, levels.findIndex((l) => l.effort === src.effort));
        const nextIdx = Math.max(0, Math.min(levels.length - 1, curIdx + (ev.key === 'ArrowRight' ? 1 : -1)));
        if (nextIdx !== curIdx) {
          selectEffortLevel(levels[nextIdx], src.isOrch);
          triggerKnobDetentPulse();
        }
      }
    }

    function onWinResize() {
      if (isOpen) {
        positionPopover();
        quantumSurface?.drawFrame?.();
      }
    }

    doc.addEventListener('ag-cli-usage-ready', renderUsagePane);
    doc.addEventListener('pointerdown', onTriggerEvent, true);
    doc.addEventListener('pointercancel', onPointerCancel, true);
    doc.addEventListener('mousedown', onTriggerEvent, true);
    doc.addEventListener('click', onTriggerEvent, true);
    doc.addEventListener('keydown', onDocKeyDown, true);
    win.addEventListener?.('resize', onWinResize);
    win.addEventListener?.('blur', close);

    const controller = {
      open,
      close,
      setActiveTab,
      isOpen: () => isOpen,
      getState: () => ({
        isOpen,
        activeTab,
        activeBaseName,
        activeEffort,
        activePlannerBase,
        activePlannerEffort,
        groupCount: groups.length,
        plannerCount: plannerGroups.length,
        usageGroupCount: Array.isArray(cachedQuota?.groups) ? cachedQuota.groups.length : 0,
        quantumRenderer: quantumSurface?.rendererKind || null,
      }),
      destroy: () => {
        if (isDestroyed) return;
        isDestroyed = true;
        close();
        doc.removeEventListener('ag-cli-usage-ready', renderUsagePane);
        doc.removeEventListener('pointerdown', onTriggerEvent, true);
        doc.removeEventListener('pointercancel', onPointerCancel, true);
        doc.removeEventListener('mousedown', onTriggerEvent, true);
        doc.removeEventListener('click', onTriggerEvent, true);
        doc.removeEventListener('keydown', onDocKeyDown, true);
        win.removeEventListener?.('resize', onWinResize);
        win.removeEventListener?.('blur', close);
        if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
        if (win.__agCodexModelPicker === controller) delete win.__agCodexModelPicker;
      },
    };

    win.__agCodexModelPicker = controller;
    return controller;
  }

  return {
    STYLE_ID,
    mountCodexModelPicker,
  };
});
