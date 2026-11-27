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
        selectModel: '选择模型',
        filterPlaceholder: '筛选模型...',
        noMatch: '没有匹配的模型',
        reasoning: '思考档位',
        planner: '编排主规划核',
        fixed: '固定档位',
        nativeMenu: '原生菜单',
        kbdHint: '↑↓ 模型 · ←→ 档位',
        noContext: '未读取到宿主模型上下文',
      };
    }
    return {
      selectModel: 'Select model',
      filterPlaceholder: 'Filter models...',
      noMatch: 'No matching models',
      reasoning: 'Thinking level',
      planner: 'Orchestrator planner',
      fixed: 'Fixed level',
      nativeMenu: 'Native menu',
      kbdHint: '↑↓ Model · ←→ Level',
      noContext: 'Model context unavailable',
    };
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
    let suppressNextClickUntil = 0;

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

    let rootEl = null;
    let popoverEl = null;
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

    function syncStateFromHost(trigger) {
      liveCtx = bridge.readHostModelContext(trigger, win);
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
      } else if (groups[0]) {
        activeBaseName = groups[0].baseName;
        activeEffort = groups[0].levels[0]?.effort || '';
      }

      const activePlan = bridge.resolveActivePlanner(liveCtx);
      if (activePlan && typeof activePlan.label === 'string') {
        const pp = bridge.parseModelLabel(activePlan.label);
        activePlannerBase = pp ? pp.baseName : activePlan.label;
        activePlannerEffort = pp ? pp.effort : '';
      } else if (plannerGroups[0]) {
        activePlannerBase = plannerGroups[0].baseName;
        activePlannerEffort = plannerGroups[0].levels[0]?.effort || '';
      }

      return true;
    }

    function selectModelGroup(group, closeAfter) {
      if (!group || group.disabled || !liveCtx) return;
      if (anchorBtn && bridge.isModelTriggerLocked(anchorBtn, doc)) {
        close();
        return;
      }

      activeBaseName = group.baseName;

      if (group.isOrchestrator) {
        const orchOpt = group.fallbackOption;
        if (orchOpt) bridge.commitModelOption(liveCtx, orchOpt, doc, anchorBtn);
        if (plannerGroups.length > 0) {
          const pGrp = getSelectedPlannerGroup();
          if (pGrp) {
            const mem = bridge.getRememberedEffort(win, pGrp.baseName, true);
            const chosen = bridge.pickPreferredLevel(pGrp, activePlannerEffort, mem);
            if (chosen) {
              activePlannerEffort = chosen.effort;
              bridge.saveEffortMemory(win, pGrp.baseName, chosen.effort, true);
              bridge.commitOrchestratorPlanner(liveCtx, chosen.option);
            } else if (pGrp.fallbackOption) {
              bridge.commitOrchestratorPlanner(liveCtx, pGrp.fallbackOption);
            }
          }
        }
      } else if (group.levels.length > 0) {
        const remembered = bridge.getRememberedEffort(win, group.baseName, false);
        const chosen = bridge.pickPreferredLevel(group, '', remembered);
        if (chosen) {
          activeEffort = chosen.effort;
          bridge.saveEffortMemory(win, group.baseName, chosen.effort, false);
          bridge.commitModelOption(liveCtx, chosen.option, doc, anchorBtn);
        }
      } else if (group.fallbackOption) {
        activeEffort = '';
        bridge.commitModelOption(liveCtx, group.fallbackOption, doc, anchorBtn);
      }

      renderDynamicSections();
      positionPopover();
      if (closeAfter) close();
    }

    function selectPlannerGroup(plannerGrp) {
      if (!plannerGrp || !liveCtx) return;
      activePlannerBase = plannerGrp.baseName;
      const mem = bridge.getRememberedEffort(win, plannerGrp.baseName, true);
      const chosen = bridge.pickPreferredLevel(plannerGrp, '', mem);
      if (chosen) {
        activePlannerEffort = chosen.effort;
        bridge.saveEffortMemory(win, plannerGrp.baseName, chosen.effort, true);
        bridge.commitOrchestratorPlanner(liveCtx, chosen.option);
      } else if (plannerGrp.fallbackOption) {
        activePlannerEffort = '';
        bridge.commitOrchestratorPlanner(liveCtx, plannerGrp.fallbackOption);
      }
      renderDynamicSections();
    }

    function selectEffortLevel(levelObj, isOrch) {
      if (!levelObj || !liveCtx) return;
      if (anchorBtn && bridge.isModelTriggerLocked(anchorBtn, doc)) {
        close();
        return;
      }

      if (isOrch) {
        activePlannerEffort = levelObj.effort;
        bridge.saveEffortMemory(win, activePlannerBase, levelObj.effort, true);
        bridge.commitOrchestratorPlanner(liveCtx, levelObj.option);
      } else {
        activeEffort = levelObj.effort;
        bridge.saveEffortMemory(win, activeBaseName, levelObj.effort, false);
        bridge.commitModelOption(liveCtx, levelObj.option, doc, anchorBtn);
      }
      renderDynamicSections();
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
          if (alreadySelected) {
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
      const sig = `${src.isOrch ? 'o' : 'm'}:${levels.map((l) => l.effort).join(',')}`;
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
          if (targetLv.effort !== getActiveEffortSource().effort) {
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
          if (targetLv.effort !== getActiveEffortSource().effort) {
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

    function renderDynamicSections() {
      if (searchWrapEl) {
        searchWrapEl.style.display = groups.length >= 7 ? '' : 'none';
      }
      renderModelList();
      renderOrchestratorSection();
      renderEffortSection();
    }

    function positionPopover() {
      if (!popoverEl || !anchorBtn) return;
      const margin = 12;
      const gap = 6;
      const vw = win.innerWidth || doc.documentElement?.clientWidth || 1280;
      const vh = win.innerHeight || doc.documentElement?.clientHeight || 800;

      const anchorRect = anchorBtn.getBoundingClientRect();
      const popRect = popoverEl.getBoundingClientRect();
      const popW = popRect.width || 292;
      const popH = popRect.height || 340;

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
      popoverEl.appendChild(searchWrapEl);

      listEl = doc.createElement('div');
      listEl.className = 'acp-list';
      listEl.setAttribute('role', 'listbox');
      popoverEl.appendChild(listEl);

      orchSectionEl = doc.createElement('div');
      orchSectionEl.className = 'acp-orch-section';
      orchSectionEl.style.display = 'none';
      popoverEl.appendChild(orchSectionEl);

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
      popoverEl.appendChild(effortSectionEl);

      rootEl.appendChild(popoverEl);
      (doc.body || doc.documentElement).appendChild(rootEl);
    }

    function open(trigger) {
      if (isDestroyed || !trigger) return false;
      if (bridge.isModelTriggerLocked(trigger, doc)) return false;

      anchorBtn = trigger;
      searchQuery = '';
      syncStateFromHost(trigger);
      bridge.dismissNativeMenu(liveCtx, doc);

      buildDom();
      const visible = getVisibleGroups();
      focusedIndex = Math.max(0, visible.findIndex((g) => g.baseName === activeBaseName));
      renderDynamicSections();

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

      return true;
    }

    function close() {
      isOpen = false;
      isDraggingEffort = false;
      renderedLevelsSig = '';
      if (quantumSurface) {
        try {
          quantumSurface.destroy();
        } catch {}
        quantumSurface = null;
      }
      if (rootEl && rootEl.parentNode) {
        rootEl.parentNode.removeChild(rootEl);
      }
      rootEl = null;
      popoverEl = null;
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

    function onDocPointerDown(ev) {
      if (isDestroyed || isReplayingNative || !ev) return;
      if (ev.button !== 0) return;

      if (isOpen && isInsidePicker(ev.target)) return;

      const trig = bridge.matchModelTriggerButton(ev.target);
      if (trig) {
        if (ev.altKey || ev.shiftKey || ev.ctrlKey || ev.metaKey) {
          if (isOpen) close();
          return;
        }
        if (bridge.isModelTriggerLocked(trig, doc)) {
          if (isOpen) close();
          return;
        }
        stopEvent(ev);
        suppressNextClickUntil = Date.now() + 500;
        if (isOpen && anchorBtn === trig) {
          close();
        } else {
          open(trig);
        }
        return;
      }

      if (isOpen) {
        close();
      }
    }

    function onDocMouseDownOrClick(ev) {
      if (isDestroyed || isReplayingNative || !ev) return;
      if (ev.button !== 0 || ev.altKey || ev.shiftKey || ev.ctrlKey || ev.metaKey) return;
      if (isOpen && isInsidePicker(ev.target)) return;

      const trig = bridge.matchModelTriggerButton(ev.target);
      if (trig && !bridge.isModelTriggerLocked(trig, doc)) {
        stopEvent(ev);
        return;
      }
      if (Date.now() < suppressNextClickUntil && anchorBtn && anchorBtn.contains?.(ev.target)) {
        stopEvent(ev);
      }
    }

    function onDocKeyDown(ev) {
      if (!isOpen || isDestroyed || !ev) return;
      if (ev.key === 'Escape') {
        stopEvent(ev);
        close();
        return;
      }

      const visible = getVisibleGroups();
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        if (visible.length === 0) return;
        stopEvent(ev);
        const delta = ev.key === 'ArrowDown' ? 1 : -1;
        focusedIndex = (focusedIndex + delta + visible.length) % visible.length;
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
          if (target.baseName === activeBaseName) close();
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

    doc.addEventListener('pointerdown', onDocPointerDown, true);
    doc.addEventListener('mousedown', onDocMouseDownOrClick, true);
    doc.addEventListener('click', onDocMouseDownOrClick, true);
    doc.addEventListener('keydown', onDocKeyDown, true);
    win.addEventListener?.('resize', onWinResize);
    win.addEventListener?.('blur', close);

    const controller = {
      open,
      close,
      isOpen: () => isOpen,
      getState: () => ({
        isOpen,
        activeBaseName,
        activeEffort,
        activePlannerBase,
        activePlannerEffort,
        groupCount: groups.length,
        plannerCount: plannerGroups.length,
        quantumRenderer: quantumSurface?.rendererKind || null,
      }),
      destroy: () => {
        if (isDestroyed) return;
        isDestroyed = true;
        close();
        doc.removeEventListener('pointerdown', onDocPointerDown, true);
        doc.removeEventListener('mousedown', onDocMouseDownOrClick, true);
        doc.removeEventListener('click', onDocMouseDownOrClick, true);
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
