// public/deploy-hook.php runs on the hosting and swaps a new build into the live site.
// These tests run it in PHP's built-in server against a throwaway "site" folder.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const TOKEN = 'test-token-0123456789';
const SHA_A = 'a'.repeat(40);
const SHA_NO_INDEX = 'b'.repeat(40);
const SHA_MISSING = 'c'.repeat(40);

/** PHP command with zip and curl loaded, or null when PHP is not installed. */
function findPhp(): string[] | null {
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

const php = findPhp();
const skip = php ? false : 'PHP with zip and curl is not installed';

let base = '';
let root = '';
let archives = '';
let server: ChildProcess | undefined;
let url = '';

const read = (p: string) => readFileSync(join(root, p), 'utf8');

/** Builds a GitHub-style archive: everything sits under one top folder. */
function makeArchive(sha: string, files: Record<string, string>) {
  const src = join(base, `src-${sha.slice(0, 4)}`);
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(dirname(join(src, 'together-with-you-' + sha, name)), { recursive: true });
    writeFileSync(join(src, 'together-with-you-' + sha, name), body);
  }
  const script = `
    $z = new ZipArchive(); $z->open($argv[2], ZipArchive::CREATE);
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($argv[1], FilesystemIterator::SKIP_DOTS));
    foreach ($it as $f) $z->addFile($f->getPathname(), str_replace('\\\\', '/', substr($f->getPathname(), strlen($argv[1]) + 1)));
    $z->close();`;
  const r = spawnSync(php![0], [...php!.slice(1), '-r', script, src, join(archives, `${sha}.zip`)], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
}

async function hook(init: { method?: string; token?: string; sha?: string } = {}) {
  const res = await fetch(url, {
    method: init.method ?? 'POST',
    headers: init.token === undefined ? {} : { 'X-Deploy-Token': init.token },
    body: init.method === 'GET' ? undefined : new URLSearchParams(init.sha === undefined ? {} : { sha: init.sha }),
  });
  const text = await res.text();
  let body: any = null;
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  return { status: res.status, body };
}

before(async () => {
  if (!php) return;
  base = mkdtempSync(join(tmpdir(), 'deploy-hook-'));
  root = join(base, 'site');
  archives = join(base, 'archives');
  mkdirSync(join(root, '.deploy'), { recursive: true });
  mkdirSync(archives);

  // The live site before the deploy
  copyFileSync('public/deploy-hook.php', join(root, 'deploy-hook.php'));
  writeFileSync(join(root, 'index.html'), 'old page');
  writeFileSync(join(root, '.htaccess'), 'old rules');
  writeFileSync(join(root, 'stale.txt'), 'removed by the deploy');
  mkdirSync(join(root, '_astro'));
  writeFileSync(join(root, '_astro', 'old.css'), 'old');
  mkdirSync(join(root, '.well-known', 'acme-challenge'), { recursive: true });
  writeFileSync(join(root, '.well-known', 'acme-challenge', 'x'), 'certificate check');
  const archiveUrl = pathToFileURL(archives).href + '/%s.zip';
  writeFileSync(join(root, '.deploy', 'config.php'), `<?php return ['token' => '${TOKEN}', 'archive' => '${archiveUrl}'];\n`);

  const hookSource = readFileSync('public/deploy-hook.php', 'utf8');
  makeArchive(SHA_A, {
    'index.html': 'new page',
    '.htaccess': 'new rules',
    '_astro/new.css': 'new',
    'admin/index.html': 'admin',
    'deploy-hook.php': hookSource,
  });
  makeArchive(SHA_NO_INDEX, { 'readme.txt': 'not a site', 'deploy-hook.php': hookSource });

  const port = 18000 + Math.floor(Math.random() * 2000);
  url = `http://127.0.0.1:${port}/deploy-hook.php`;
  server = spawn(php[0], [...php.slice(1), '-S', `127.0.0.1:${port}`, '-t', root], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { await fetch(url); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error('PHP server did not start');
});

after(() => {
  server?.kill();
  if (base) rmSync(base, { recursive: true, force: true });
});

test('rejects anything but POST', { skip }, async () => {
  assert.equal((await hook({ method: 'GET' })).status, 405);
});

test('rejects a missing or wrong token and leaves the site alone', { skip }, async () => {
  assert.equal((await hook({ sha: SHA_A })).status, 403);
  assert.equal((await hook({ token: 'nope', sha: SHA_A })).status, 403);
  assert.equal(read('index.html'), 'old page');
});

test('rejects a commit id that is not 40 hex characters', { skip }, async () => {
  for (const sha of [undefined, 'main', '../../etc/passwd', SHA_A.toUpperCase()]) {
    assert.equal((await hook({ token: TOKEN, sha })).status, 400, String(sha));
  }
});

test('reports a failed download and leaves the site alone', { skip }, async () => {
  const { status } = await hook({ token: TOKEN, sha: SHA_MISSING });
  assert.equal(status, 502);
  assert.equal(read('index.html'), 'old page');
});

test('refuses an archive without index.html', { skip }, async () => {
  const { status } = await hook({ token: TOKEN, sha: SHA_NO_INDEX });
  assert.equal(status, 422);
  assert.equal(read('index.html'), 'old page');
  assert.ok(!existsSync(join(root, 'readme.txt')));
});

test('swaps the new build in, drops stale files and keeps the protected folders', { skip }, async () => {
  const { status, body } = await hook({ token: TOKEN, sha: SHA_A });
  assert.equal(status, 200, JSON.stringify(body));
  assert.equal(body.sha, SHA_A, JSON.stringify(body));
  assert.equal(read('index.html'), 'new page');
  assert.equal(read('.htaccess'), 'new rules');
  assert.equal(read('_astro/new.css'), 'new');
  assert.equal(read('admin/index.html'), 'admin');
  assert.ok(existsSync(join(root, 'deploy-hook.php')), 'the hook itself survives');
  assert.ok(!existsSync(join(root, '_astro', 'old.css')), 'old build files are gone');
  assert.ok(!existsSync(join(root, 'stale.txt')), 'files missing from the build are gone');
  assert.equal(read('.well-known/acme-challenge/x'), 'certificate check');
  assert.ok(existsSync(join(root, '.deploy', 'config.php')), 'config survives');
  const work = readdirSync(join(root, '.deploy')).filter((f) => !['.htaccess', 'config.php', 'deployed.txt', 'lock'].includes(f));
  // Windows cannot delete the script that is running, so the old copy of the hook may stay behind
  // until the next run clears it; Linux hosting removes it at once
  const leftovers = work.filter((f) => !(process.platform === 'win32' && /-old$/.test(f) &&
    ['', 'deploy-hook.php'].includes(readdirSync(join(root, '.deploy', f)).join())));
  assert.deepEqual(leftovers, [], 'no temp files left');
});

test('a repeated call for the live commit does nothing', { skip }, async () => {
  writeFileSync(join(root, 'marker.txt'), 'would be removed by a real swap');
  const { status, body } = await hook({ token: TOKEN, sha: SHA_A });
  assert.equal(status, 200);
  assert.match(body.note, /already/);
  assert.ok(existsSync(join(root, 'marker.txt')));
  rmSync(join(root, 'marker.txt'));
});
