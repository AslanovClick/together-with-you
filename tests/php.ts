// Runs the PHP scripts from public/ in PHP's built-in server, for tests that need the hosting side.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { dirname, join } from 'node:path';

/** PHP command with zip and curl loaded, or null when PHP is not installed. */
export function findPhp(): string[] | null {
  const probe = spawnSync('php -r "echo PHP_BINARY;"', { shell: true, encoding: 'utf8' });
  const bin = probe.stdout?.trim();
  if (probe.status !== 0 || !bin) return null;
  const has = (args: string[]) => {
    const m = spawnSync(bin, [...args, '-m'], { encoding: 'utf8' }).stdout ?? '';
    return /^zip$/m.test(m) && /^curl$/m.test(m);
  };
  if (has([])) return [bin];
  // Windows builds ship the DLLs but php.ini points at a relative ext folder
  const extra = ['-d', `extension_dir=${join(dirname(bin), 'ext')}`, '-d', 'extension=zip', '-d', 'extension=curl'];
  return has(extra) ? [bin, ...extra] : null;
}

export const php = findPhp();
export const skip = php ? false : 'PHP with zip and curl is not installed';

/** Serves `root` on a random local port; resolves once `probePath` answers. */
export async function startServer(root: string, probePath: string): Promise<{ origin: string; stop: () => void }> {
  const port = 18000 + Math.floor(Math.random() * 4000);
  const origin = `http://127.0.0.1:${port}`;
  const server: ChildProcess = spawn(php![0], [...php!.slice(1), '-S', `127.0.0.1:${port}`, '-t', root], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(origin + probePath);
      return { origin, stop: () => server.kill() };
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  server.kill();
  throw new Error('PHP server did not start');
}
