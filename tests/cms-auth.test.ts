// public/cms-auth.php is the admin's sign-in window: a password instead of a GitHub account.
// These tests run it in PHP's built-in server with a throwaway config.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { php, skip, startServer } from './php.ts';

const PASSWORD = 'correct horse 42';
// Real tokens are plain, but the page must survive anything in it
const TOKEN = 'github_pat_TEST"</script><b>';

let base = '';
let root = '';
let url = '';
let origin = '';
let stopServer: (() => void) | undefined;

const attempts = () => join(root, '.deploy', 'cms-attempts.json');
const resetAttempts = () => rmSync(attempts(), { force: true });

async function get() {
  const res = await fetch(url);
  return { status: res.status, headers: res.headers, body: await res.text() };
}

async function signIn(password: string) {
  const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ password }) });
  return { status: res.status, body: await res.text() };
}

before(async () => {
  if (!php) return;
  base = mkdtempSync(join(tmpdir(), 'cms-auth-'));
  root = join(base, 'site');
  mkdirSync(join(root, '.deploy'), { recursive: true });
  copyFileSync('public/cms-auth.php', join(root, 'cms-auth.php'));
  const hash = spawnSync(php[0], [...php.slice(1), '-r', 'echo password_hash($argv[1], PASSWORD_DEFAULT);', PASSWORD], { encoding: 'utf8' }).stdout;
  assert.match(hash, /^\$2y\$/);
  const config = `<?php return ['cms_password_hash' => ${JSON.stringify(hash).replace(/\$/g, '\\$')}, 'cms_token' => ${JSON.stringify(TOKEN)}];\n`;
  writeFileSync(join(root, '.deploy', 'config.php'), config);
  // A second copy whose config has no sign-in keys. Its own folder, so no cache can serve it
  // the other config (rewriting one config.php between requests failed on GitHub's runners).
  mkdirSync(join(root, 'unconfigured', '.deploy'), { recursive: true });
  copyFileSync('public/cms-auth.php', join(root, 'unconfigured', 'cms-auth.php'));
  writeFileSync(join(root, 'unconfigured', '.deploy', 'config.php'), `<?php return ['token' => 'deploy only'];\n`);
  const server = await startServer(root, '/cms-auth.php');
  stopServer = server.stop;
  origin = server.origin;
  url = `${origin}/cms-auth.php?provider=github&site_id=example&scope=repo`;
});

after(() => {
  stopServer?.();
  if (base) rmSync(base, { recursive: true, force: true });
});

test('shows a password form that is never cached or framed', { skip }, async () => {
  const { status, headers, body } = await get();
  assert.equal(status, 200);
  assert.match(body, /type="password"/);
  assert.match(headers.get('cache-control') ?? '', /no-store/);
  assert.equal(headers.get('x-frame-options'), 'DENY');
  assert.ok(!body.includes('github_pat_'), 'no token before sign-in');
});

test('a wrong password is refused without the token', { skip }, async () => {
  resetAttempts();
  const { status, body } = await signIn('nope');
  assert.equal(status, 401);
  assert.match(body, /Невірний пароль/);
  assert.ok(!body.includes('github_pat_'));
});

test('the right password hands the token to the admin window', { skip }, async () => {
  resetAttempts();
  const { status, body } = await signIn(PASSWORD);
  assert.equal(status, 200);
  assert.match(body, /authorizing:github/);
  assert.match(body, /authorization:github:success:/);
  assert.ok(body.includes('github_pat_TEST'), 'token is in the page');
  assert.ok(!body.includes(TOKEN), 'token is escaped inside the script');
  assert.ok(!/<script(?![^>]*nonce=)/.test(body), 'every script carries the nonce');
});

test('five wrong passwords lock the address out, even for the right one', { skip }, async () => {
  resetAttempts();
  for (let i = 0; i < 5; i++) assert.equal((await signIn('nope')).status, 401);
  const { status, body } = await signIn(PASSWORD);
  assert.equal(status, 429);
  assert.match(body, /Забагато спроб/);
  assert.ok(!body.includes('github_pat_'));
});

test('old failures expire after 15 minutes', { skip }, async () => {
  const old = Math.floor(Date.now() / 1000) - 16 * 60;
  writeFileSync(attempts(), JSON.stringify({ '127.0.0.1': [old, old, old, old, old] }));
  assert.equal((await signIn(PASSWORD)).status, 200);
});

test('a successful sign-in clears the failures', { skip }, async () => {
  resetAttempts();
  for (let i = 0; i < 4; i++) await signIn('nope');
  assert.equal((await signIn(PASSWORD)).status, 200);
  for (let i = 0; i < 4; i++) await signIn('nope');
  assert.equal((await signIn('nope')).status, 401, 'fifth failure after a success is not yet a lockout');
});

test('says so when the server is not configured', { skip }, async () => {
  const res = await fetch(`${origin}/unconfigured/cms-auth.php`, { method: 'POST', body: new URLSearchParams({ password: PASSWORD }) });
  assert.equal(res.status, 500);
  assert.match(await res.text(), /не налаштовано/);
});
