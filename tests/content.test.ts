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

const loadProjects = () => structuredClone(load('projects.json'));

test('project links: other needs a label', () => {
  const data = loadProjects();
  data.items[0].links = [{ kind: 'other', url: 'https://x' }];
  assert.equal(schemas.projects.safeParse(data).success, false);
  data.items[0].links = [{ kind: 'other', label: 'Сайт', url: 'https://x' }];
  schemas.projects.parse(data);
});

test('capacity item with pdf needs a title', () => {
  const data = structuredClone(load('growth.json'));
  data.capacity[0].items = [{ text: 'a', pdf: '/docs/a.pdf' }];
  assert.equal(schemas.growth.safeParse(data).success, false);
});

test('optional fields of projects, gallery and reports can be omitted', () => {
  const projects = loadProjects();
  projects.items[0].links = [];
  schemas.projects.parse(projects);
  const gallery = structuredClone(load('gallery.json'));
  gallery.photos = [{ image: gallery.photos[0].image }];
  schemas.gallery.parse(gallery);
  const growth = structuredClone(load('growth.json'));
  delete growth.reports[0].folderUrl;
  schemas.growth.parse(growth);
});

test('role with link action needs a url', () => {
  const data = structuredClone(load('join.json'));
  data.roles[0] = { ...data.roles[0], action: 'link' };
  assert.equal(schemas.join.safeParse(data).success, false);
  data.roles[0].url = 'https://x';
  schemas.join.parse(data);
});

test('optional fields of news, requisites and partners can be omitted', () => {
  const news = structuredClone(load('news.json'));
  news.posts = [{ tag: 'Тег', title: 'Заголовок', text: 'Текст', url: 'https://x' }];
  schemas.news.parse(news);
  const support = structuredClone(load('support.json'));
  support.requisites.items = [{ label: 'IBAN' }];
  schemas.support.parse(support);
  const partners = structuredClone(load('partners.json'));
  partners.items = [{ name: 'Партнер', logo: partners.items[0].logo }];
  schemas.partners.parse(partners);
});

// The admin can't save an empty required list, so lists that may be empty are optional
// (and an emptied optional field is left out of the JSON altogether).
test('lists that may be empty can be left out', () => {
  const general = structuredClone(load('general.json'));
  delete general.socials;
  schemas.general.parse(general);
  const projects = loadProjects();
  delete projects.items[0].links;
  schemas.projects.parse(projects);
  const growth = structuredClone(load('growth.json'));
  delete growth.capacity[0].items;
  schemas.growth.parse(growth);
});
