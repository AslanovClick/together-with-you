import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { schemas, imagePath } from '../src/data/schema.ts';
import { cardIcons, socialIcons } from '../src/data/options.ts';

const dir = 'src/content';
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const load = (file: string) => JSON.parse(readFileSync(`${dir}/${file}`, 'utf8'));

for (const file of files) {
  const name = file.replace(/\.json$/, '');
  test(`${file} matches its schema`, () => {
    const schema = (schemas as Record<string, { parse(v: unknown): unknown }>)[name];
    assert.ok(schema, `no schema for ${name}`);
    schema.parse(load(file));
  });
}

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => strings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => strings(v, out));
  return out;
}

test('every referenced media file exists', () => {
  const missing: string[] = [];
  for (const file of files) {
    for (const s of strings(load(file))) {
      if (s.startsWith('/src/assets/media/') && !existsSync(`.${s}`)) missing.push(`${file}: ${s}`);
      if (/^\/docs\/.+\.pdf$/i.test(s) && !existsSync(`public${s}`)) missing.push(`${file}: ${s}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('imagePath accepts editor-style file names', () => {
  assert.ok(imagePath.safeParse('/src/assets/media/Фото 1.JPG').success);
  assert.ok(imagePath.safeParse('/src/assets/media/a.webp').success);
  for (const bad of ['/src/assets/photos/a.jpg', 'https://x/a.jpg', '/src/assets/media/a.pdf']) {
    assert.equal(imagePath.safeParse(bad).success, false, bad);
  }
});

test('optional fields can be omitted', () => {
  const general = structuredClone(load('general.json'));
  general.socials = [{ name: 'Instagram', icon: 'instagram' }];
  schemas.general.parse(general);
  const footer = structuredClone(load('footer.json'));
  footer.privacy = { label: footer.privacy.label };
  schemas.footer.parse(footer);
});

test('option icons exist in icons.ts', () => {
  const source = readFileSync('src/data/icons.ts', 'utf8');
  const missing = [...cardIcons, ...socialIcons].filter((name) => !new RegExp(`^\\s*${name},`, 'm').test(source));
  assert.deepEqual(missing, []);
});
