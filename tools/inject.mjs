#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  buildInjectBundle,
  CdpSession,
  listEligiblePages,
  PORT_FILE,
  readDebugPort,
  REMOVE_EXPRESSION,
  ROOT_DIR,
} from '../src/cdp-core.mjs';

const args = new Set(process.argv.slice(2));
const IS_REMOVE = args.has('--remove');
const IS_WATCH = args.has('--watch');

async function runOnce() {
  const port = readDebugPort(PORT_FILE);
  if (!port) {
    console.error(
      `[quantum-pixel-picker] 未找到调试端口文件：${PORT_FILE}\n` +
        `请使用远程调试参数启动 Antigravity：\n` +
        `  macOS: open -a "/Applications/Antigravity.app" --args --remote-debugging-port=0`
    );
    return false;
  }

  const pages = await listEligiblePages(port);
  if (pages.length === 0) {
    console.error(`[quantum-pixel-picker] 端口 ${port} 上未发现可注入的 Antigravity 主窗口。`);
    return false;
  }

  const bundle = IS_REMOVE ? null : buildInjectBundle(ROOT_DIR);
  for (const page of pages) {
    const session = await CdpSession.connect(page.webSocketDebuggerUrl, 3000);
    try {
      if (IS_REMOVE) {
        const res = await session.evaluate(REMOVE_EXPRESSION);
        console.log(`[quantum-pixel-picker] Removed from "${page.title || page.url}":`, res);
      } else {
        const res = await session.evaluate(bundle.expression);
        console.log(`[quantum-pixel-picker] Injected into "${page.title || page.url}":`, res);
      }
    } finally {
      session.close();
    }
  }
  return true;
}

if (IS_WATCH && !IS_REMOVE) {
  console.log('[quantum-pixel-picker] Watch mode enabled — editing src/* will hot-reinject into Antigravity.');
  await runOnce().catch((err) => console.error(err.message));

  let debounce = null;
  const srcDir = path.join(ROOT_DIR, 'src');
  fs.watch(srcDir, { persistent: true }, () => {
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(() => {
      runOnce().catch((err) => console.error('[quantum-pixel-picker] Re-inject error:', err.message));
    }, 150);
  });
} else {
  const ok = await runOnce().catch((err) => {
    console.error('[quantum-pixel-picker] Error:', err.message);
    return false;
  });
  process.exit(ok ? 0 : 1);
}
