import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT_DIR } from '../src/cdp-core.mjs';
import { createUsageReader, parseCliUsage } from '../src/cli-usage.mjs';

const group = { name: 'Example', buckets: [{ name: 'Weekly', window: 'weekly', remaining_fraction: 0, reset_time: '2026-12-08T00:00:00Z' }] };
const report = { status: 'SUCCESS', num_turns: 0, command: { name: 'usage', data: { groups: [group] } } };

test('manual usage accepts only a successful, zero-turn quota report and keeps depleted buckets', () => {
  const { groups } = parseCliUsage(JSON.stringify(report));
  assert.equal(groups[0].buckets[0].remainingFraction, 0);
  for (const bad of [{}, { ...report, num_turns: 1 }, { ...report, status: 'ERROR' },
    { ...report, command: { name: 'usage', data: { groups: [{ buckets: [{}] }] } } }]) {
    assert.throws(() => parseCliUsage(JSON.stringify(bad)));
  }
});

test('two simultaneous manual refreshes use one fixed CLI command and can retry after failure', async () => {
  let invocations = 0;
  let complete;
  let workingDir;
  const read = createUsageReader(process.execPath, (exe, args, options) => {
    if (args[0] === '--version') return Promise.resolve({ stdout: '1.5.18' });
    invocations++;
    assert.equal(exe, process.execPath);
    assert.deepEqual(args, ['-p', '/usage', '--output-format', 'json']);
    workingDir = options.cwd;
    assert.deepEqual(fs.readdirSync(workingDir), []);
    if (invocations === 2) return Promise.resolve({ stdout: JSON.stringify(report) });
    return new Promise(resolve => { complete = resolve; });
  });
  const first = read();
  assert.equal(read(), first);
  while (!complete) await new Promise(resolve => setImmediate(resolve));
  complete({ stdout: 'not a report' });
  assert.deepEqual(await first, { error: 'cli-failed' });
  assert.equal(fs.existsSync(workingDir), false);
  assert.equal((await read()).data.groups.length, 1);
  assert.equal(invocations, 2);
});

test('older CLIs never receive a slash command as a prompt', async () => {
  const calls = [];
  const read = createUsageReader(process.execPath, async (_exe, args) => {
    calls.push(args);
    return { stdout: '1.1.10' };
  });
  assert.deepEqual(await read(), { error: 'old-cli' });
  assert.deepEqual(calls, [['--version']]);
});

test('installer preflights configuration, stages runtime assets, preserves settings and supports repeat installs', t => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'picker-install-test-'));
  t.after(() => fs.rmSync(profile, { recursive: true, force: true }));
  const override = path.join(profile, 'profile.mjs');
  fs.writeFileSync(override, "import os from 'node:os'; os.homedir = () => process.env.PICKER_TEST_PROFILE;");
  const configDir = path.join(profile, '.gemini', 'config');
  const configFile = path.join(configDir, 'config.json');
  const installed = path.join(configDir, 'plugins', 'antigravity-quantum-pixel-picker');
  const cliBin = path.join(profile, '.local', 'bin', process.platform === 'win32' ? 'agy.exe' : 'agy');
  fs.mkdirSync(path.dirname(cliBin), { recursive: true });
  fs.writeFileSync(cliBin, '', { mode: 0o755 });
  fs.mkdirSync(configDir, { recursive: true });
  function run(...args) {
    return spawnSync(process.execPath, ['--import', pathToFileURL(override).href, 'tools/install-plugin.mjs', ...args], {
      cwd: ROOT_DIR, encoding: 'utf8', env: { ...process.env, PICKER_TEST_PROFILE: profile, PATH: path.dirname(cliBin) + path.delimiter + process.env.PATH },
    });
  }
  fs.writeFileSync(configFile, '{');
  assert.notEqual(run().status, 0);
  assert.equal(fs.existsSync(installed), false);
  assert.equal(fs.readFileSync(configFile, 'utf8'), '{');

  const other = { enabled: true, projectId: 'existing-project' };
  fs.writeFileSync(configFile, JSON.stringify({ unrelated: 1, sidecars: { other } }), { mode: 0o600 });
  assert.equal(run().status, 0);
  assert.deepEqual(fs.readdirSync(path.join(installed, 'assets')), ['logo.svg']);
  const manifest = JSON.parse(fs.readFileSync(path.join(installed, 'sidecars/daemon/sidecar.json')));
  assert.equal(manifest.command, process.execPath);
  assert.deepEqual(manifest.args, ['main.mjs', cliBin]);
  assert.equal(JSON.parse(run('--status').stdout).cliPath, cliBin);
  fs.writeFileSync(path.join(installed, 'local-note'), 'keep');
  assert.equal(run().status, 0);
  assert.equal(fs.readFileSync(path.join(installed, 'local-note'), 'utf8'), 'keep');
  const saved = JSON.parse(fs.readFileSync(configFile));
  assert.deepEqual(saved.sidecars.other, other);
  assert.equal(saved.sidecars['antigravity-quantum-pixel-picker/daemon'].enabled, true);
  // Force a mid-install file failure after a previous file has been replaced.
  const license = path.join(installed, 'LICENSE');
  fs.writeFileSync(license, 'previous license');
  const blocked = path.join(installed, 'src/cli-usage.mjs');
  const previous = fs.readFileSync(blocked);
  fs.unlinkSync(blocked);
  fs.mkdirSync(blocked);
  assert.notEqual(run().status, 0);
  assert.equal(fs.readFileSync(license, 'utf8'), 'previous license');
  assert.deepEqual(JSON.parse(fs.readFileSync(configFile)), saved);
  fs.rmdirSync(blocked);
  fs.writeFileSync(blocked, previous);
  fs.writeFileSync(configFile, '[]');
  assert.notEqual(run('--uninstall').status, 0);
  assert.equal(fs.existsSync(installed), true);
  fs.writeFileSync(configFile, JSON.stringify(saved));
  assert.equal(run('--uninstall').status, 0);
  assert.equal(fs.existsSync(installed), false);
  assert.deepEqual(JSON.parse(fs.readFileSync(configFile)), { unrelated: 1, sidecars: { other } });
});
