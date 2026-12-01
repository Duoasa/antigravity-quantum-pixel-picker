import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { createUsageChannel } from '../sidecars/daemon/usage-channel.mjs';
import { buildInjectBundle, CdpSession, ensurePickerInTarget, listEligiblePages, readDebugPort } from '../src/cdp-core.mjs';

async function waitFor(read) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    try {
      const value = await read();
      if (value) return value;
    } catch (err) {
      // The old execution context can disappear between polls during reload.
      if (!/context.*(destroyed|not found)|Cannot find context/i.test(err.message)) throw err;
    }
    await delay(50);
  }
  throw new Error('Timed out waiting for browser fixture');
}

test('a real Chromium reload restores the picker and routes input to the current document', {
  skip: !process.env.PICKER_CHROME_BINARY && 'Set PICKER_CHROME_BINARY to run the browser regression',
  timeout: 30000,
}, async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'picker-browser-'));
  const profile = path.join(dir, 'profile');
  const fixture = path.join(dir, 'antigravity.html');
  await fs.writeFile(fixture, `<!doctype html><html lang="en"><title>Antigravity test</title>
    <button data-testid="model-selector-trigger" onclick="nativeClicks++">Model</button>
    <script>
      let nativeClicks = 0;
      const options = [{label:'First'},{label:'Second'}];
      window.__agCodexMockHost = {
        modelOptions: options, selectedModel: options[0],
        unwrappedSetSelectedModel(option) { setTimeout(() => { this.selectedModel = option; }, 25); }
      };
    </script>`);
  const url = pathToFileURL(fixture).href;
  const chrome = spawn(process.env.PICKER_CHROME_BINARY, [
    '--headless', '--disable-gpu', '--disable-extensions', '--no-first-run',
    '--disable-background-networking', '--remote-debugging-port=0', '--user-data-dir=' + profile, url,
  ], { stdio: 'ignore' });
  const exited = once(chrome, 'exit');
  let session;
  t.after(async () => {
    session?.close();
    chrome.kill();
    await exited;
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
  });

  const port = await waitFor(() => readDebugPort(path.join(profile, 'DevToolsActivePort')));
  const target = await waitFor(async () => (await listEligiblePages(port)).find(page => page.url === url));
  session = await CdpSession.connect(target.webSocketDebuggerUrl);
  await session.send('Page.enable');
  const entry = { session };
  const bundle = buildInjectBundle();
  await ensurePickerInTarget(entry, bundle);
  const isMounted = () => session.evaluate('Boolean(window.__agCodexModelPicker && document.readyState === "complete")');
  await waitFor(isMounted);
  const origin = await session.evaluate('performance.timeOrigin');
  await session.send('Page.reload');
  await waitFor(() => session.evaluate('performance.timeOrigin !== ' + origin));
  // No reconciliation call here. The registered script alone must cover this reload.
  await waitFor(isMounted);
  assert.equal(await session.evaluate('window.__agCodexModelPickerHash'), bundle.hash);
  const button = 'document.querySelector("[data-testid=model-selector-trigger]")';
  const pos = await session.evaluate('(() => { const r = ' + button + '.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()');
  for (const type of ['mousePressed', 'mouseReleased']) {
    await session.send('Input.dispatchMouseEvent', { type, ...pos, button: 'left', clickCount: 1 });
  }
  assert.equal(await session.evaluate('window.__agCodexModelPicker.isOpen()'), true);
  assert.equal(await session.evaluate('nativeClicks'), 0);
  await session.evaluate('document.querySelectorAll(".acp-row")[1].click()');
  await waitFor(() => session.evaluate('!window.__agCodexModelPicker.isOpen()'));
  assert.equal(await session.evaluate('window.__agCodexMockHost.selectedModel.label'), 'Second');
  await session.evaluate(button + '.click()');
  assert.equal(await session.evaluate('window.__agCodexModelPicker.isOpen()'), true);
  await session.evaluate('window.__agCodexModelPicker.destroy()');
  await ensurePickerInTarget(entry, bundle);
  await waitFor(isMounted);
  await t.test('manual refresh uses a trusted click and delivers quota only to the requesting document', async () => {
    const localPage = 'https://127.0.0.1/quantum-picker-test';
    const html = await fs.readFile(fixture, 'base64');
    await session.send('Fetch.enable', { patterns: [{ urlPattern: localPage }] });
    session.on('Fetch.requestPaused', ({ requestId }) => {
      void session.send('Fetch.fulfillRequest', { requestId, responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'text/html' }], body: html });
    });
    await session.send('Page.navigate', { url: localPage });
    await waitFor(isMounted);
    let reads = 0;
    let complete;
    const ensureUsage = createUsageChannel(session, () => {
      reads++;
      return new Promise(resolve => { complete = resolve; });
    });
    await ensureUsage();
    await session.evaluate(button + '.click()');
    await session.evaluate("document.querySelector('[data-tab=usage]').click()");
    const refresh = 'document.querySelector(".acp-usage-refresh")';
    assert.equal(await session.evaluate(refresh + '.hidden'), false);
    await session.evaluate(refresh + '.click()');
    assert.equal(reads, 0);
    async function clickRefresh() {
      await delay(120);
      const xy = await session.evaluate('(() => { const r = ' + refresh + '.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()');
      for (const type of ['mousePressed', 'mouseReleased']) {
        await session.send('Input.dispatchMouseEvent', { type, ...xy, button: 'left', clickCount: 1 });
      }
    }
    await clickRefresh();
    await waitFor(() => reads === 1);
    assert.equal(await session.evaluate(refresh + '.disabled'), true);
    await clickRefresh();
    assert.equal(reads, 1);
    complete({ data: { groups: [{ displayName: 'CLI example', buckets: [{ displayName: 'Weekly', remainingFraction: 0.42 }] }] } });
    await waitFor(() => session.evaluate('document.querySelector(".acp-usage-bucket-pct")?.textContent === "42%"'));
    assert.equal(await session.evaluate(refresh + '.disabled'), false);
    assert.match(await session.evaluate('document.querySelector(".acp-usage-tier-wrap").textContent'), /CLI/);
    await clickRefresh();
    await waitFor(() => reads === 2);
    complete({ error: 'missing-cli' });
    await waitFor(() => session.evaluate('document.querySelector(".acp-usage-tier-wrap").textContent.includes("Install")'));
    assert.equal(await session.evaluate('document.querySelector(".acp-usage-bucket-pct").textContent'), '42%');
    await clickRefresh();
    await waitFor(() => reads === 3);
    await session.send('Page.reload');
    await waitFor(isMounted);
    complete({ data: { groups: [{ displayName: 'Stale document', buckets: [] }] } });
    await ensureUsage();
    await session.evaluate(button + '.click()');
    await session.evaluate("document.querySelector('[data-tab=usage]').click()");
    assert.equal(await session.evaluate('document.querySelector(".acp-usage-bucket-pct")?.textContent || null'), null);
    assert.equal(reads, 3);
  });
});
