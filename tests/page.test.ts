import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { pageSnapshot } from './helpers/snapshot.ts';

const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

test('built page matches the baseline snapshot', () => {
  assert.ok(existsSync('dist/index.html'), 'run npm run build first');
  assert.equal(pageSnapshot(read('dist/index.html')), read('tests/fixtures/page-snapshot.txt').trimEnd());
});
