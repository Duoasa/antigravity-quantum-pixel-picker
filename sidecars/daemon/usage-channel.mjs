// The fixed CLI operation is signalled only by a trusted click in the main
// desktop document. No shell, CLI arguments or executable paths cross from the UI.
const world = 'quantum-picker-manual-usage';
const binding = '__quantumPickerRequestUsage';

function connectButton(expectedOrigin) {
  if (window !== top || location.origin !== expectedOrigin || !document.documentElement) return null;
  globalThis.previousUsageListener?.abort();
  const listeners = new AbortController();
  globalThis.previousUsageListener = listeners;
  let button;
  function notify(target, detail) {
    target.dispatchEvent(new CustomEvent('ag-cli-usage', { detail: JSON.stringify(detail) }));
  }
  document.addEventListener('click', event => {
    const target = event.target.closest?.('#ag-codex-picker-root button.acp-usage-refresh');
    if (!event.isTrusted || !target || target.disabled || !document.querySelector('[data-testid="model-selector-trigger"]')) return;
    button = target;
    notify(button, { loading: true });
    globalThis.__quantumPickerRequestUsage('');
  }, { capture: true, signal: listeners.signal });
  document.documentElement.setAttribute('data-ag-cli-usage', 'ready');
  document.dispatchEvent(new Event('ag-cli-usage-ready'));
  return function finish(result) {
    if (button?.isConnected) notify(button, result);
    button = null;
  };
}

export function createUsageChannel(session, readUsage) {
  let endpoint;
  let generation = 0;
  let bindingInstalled = false;
  session.on('Page.frameNavigated', ({ frame }) => {
    if (!frame.parentId) { generation++; endpoint = null; }
  });
  session.on('Runtime.bindingCalled', ({ name, executionContextId, payload }) => {
    const destination = endpoint;
    if (name !== binding || payload !== '' || destination?.context !== executionContextId || destination.busy) return;
    destination.busy = true;
    void (async () => {
      try {
        const result = await readUsage().catch(() => ({ error: 'cli-failed' }));
        if (endpoint === destination && !session.closed) {
          await session.send('Runtime.callFunctionOn', {
            objectId: destination.id, functionDeclaration: 'function(result) { this(result); }',
            arguments: [{ value: result }],
          });
        }
      } finally { destination.busy = false; }
    })().catch(() => {});
  });
  return async function ensure() {
    if (endpoint) return;
    const navigation = generation;
    const { frameTree } = await session.send('Page.getFrameTree');
    const frame = frameTree.frame;
    const url = new URL(frame.url);
    if (url.protocol !== 'https:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) return;
    if (!bindingInstalled) {
      await session.send('Runtime.enable');
      await session.send('Runtime.addBinding', { name: binding, executionContextName: world });
      bindingInstalled = true;
    }
    const { executionContextId } = await session.send('Page.createIsolatedWorld', { frameId: frame.id, worldName: world });
    const { result } = await session.send('Runtime.evaluate', {
      contextId: executionContextId,
      expression: '(' + connectButton.toString() + ')(' + JSON.stringify(url.origin) + ')',
    });
    if (navigation === generation && result?.type === 'function') endpoint = { context: executionContextId, id: result.objectId, busy: false };
  };
}
