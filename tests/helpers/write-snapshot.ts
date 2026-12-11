// Rewrites tests/fixtures/page-snapshot.txt from the current build (run `npm run build` first).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pageSnapshot } from './snapshot.ts';

mkdirSync('tests/fixtures', { recursive: true });
writeFileSync('tests/fixtures/page-snapshot.txt', pageSnapshot(readFileSync('dist/index.html', 'utf8')) + '\n');
console.log('tests/fixtures/page-snapshot.txt updated');
