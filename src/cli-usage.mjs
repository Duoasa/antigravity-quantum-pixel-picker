import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const cliName = process.platform === 'win32' ? 'agy.exe' : 'agy';

export function findAgy(pinned) {
  const folders = [...(process.env.PATH || '').split(path.delimiter), path.join(os.homedir(), '.local', 'bin')];
  const candidates = [pinned, ...folders.filter(folder => path.isAbsolute(folder)).map(folder => path.join(folder, cliName))];
  for (const candidate of candidates) {
    if (!candidate || !path.isAbsolute(candidate)) continue;
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch {}
  }
  return null;
}

export function parseCliUsage(stdout) {
  const report = JSON.parse(stdout);
  if (report.command?.name !== 'usage' || report.num_turns !== 0 || report.status !== 'SUCCESS') {
    throw new Error('Invalid CLI usage report');
  }
  // Return only fields rendered by the picker. /usage does not identify the CLI account.
  const groups = (report.command.data?.groups || []).map(group => ({
    displayName: String(group.name || ''),
    description: String(group.description || ''),
    buckets: (group.buckets || []).filter(bucket =>
      Number.isFinite(bucket.remaining_fraction) && bucket.remaining_fraction >= 0 && bucket.remaining_fraction <= 1
    ).map(bucket => ({
      displayName: String(bucket.name || ''),
      window: String(bucket.window || ''),
      remainingFraction: bucket.remaining_fraction,
      resetTime: bucket.reset_time || null,
    })),
  })).filter(group => group.buckets.length);
  if (!groups.length) throw new Error('No quota groups');
  return { groups };
}

export function createUsageReader(pinned, run = exec) {
  let pending;
  async function read() {
    const binary = findAgy(pinned);
    if (!binary) return { error: 'missing-cli' };
    const cwd = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'agy-usage-'));
    try {
      const version = await run(binary, ['--version'], { cwd, timeout: 3000, maxBuffer: 8192, windowsHide: true });
      const match = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+][\w.-]+)?$/m.exec(version.stdout.trim());
      if (!match) return { error: 'old-cli' };
      const [major, minor, patch] = match.slice(1).map(Number);
      if (major < 1 || (major === 1 && (minor < 1 || (minor === 1 && patch < 11)))) return { error: 'old-cli' };
      const child = run(binary, ['-p', '/usage', '--output-format', 'json'], {
        cwd, timeout: 20000, killSignal: 'SIGKILL', maxBuffer: 512 * 1024, windowsHide: true,
      });
      child.child?.stdin?.end();
      const { stdout } = await child;
      return { data: parseCliUsage(stdout) };
    } catch {
      return { error: 'cli-failed' };
    } finally {
      await fs.promises.rm(cwd, { recursive: true, force: true });
    }
  }
  return () => {
    if (!pending) pending = read().finally(() => { pending = null; });
    return pending;
  };
}
