// Keeps the admin (public/admin/config.yml) in step with the content schemas (src/data/schema.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { fixedCounts, httpsUrl, imagePath, pdfPath, schemas } from '../src/data/schema.ts';
import { accents, cardIcons, projectLinkKinds, roleActions, socialIcons } from '../src/data/options.ts';

type CmsField = {
  name: string;
  label?: string;
  widget?: string;
  required?: boolean;
  fields?: CmsField[];
  field?: CmsField;
  options?: { label: string; value: string }[];
  pattern?: [string, string];
  [key: string]: unknown;
};
type CmsFile = { name: string; label: string; file: string; fields: CmsField[] };
// Zod 4 internals used here: def.type, shape, element, unwrap(), options, maxLength
type Zod = { def: { type: string }; shape?: Record<string, Zod>; element?: Zod; unwrap?: () => Zod; maxLength?: number | null; format?: string };

const cfg = parse(readFileSync('public/admin/config.yml', 'utf8'));
const files: CmsFile[] = cfg.collections.find((c: { name: string }) => c.name === 'sections').files;

function* allFields(list: CmsFile[] | CmsField[], path = ''): Iterable<{ field: CmsField; path: string }> {
  for (const item of list) {
    const p = path ? `${path}.${item.name}` : item.name;
    const children = (item as CmsField).fields;
    const single = (item as CmsField).field;
    if (path) yield { field: item as CmsField, path: p };
    if (children) yield* allFields(children, p);
    if (single) yield { field: single, path: p };
  }
}

function fieldAt(list: CmsFile[], path: string): CmsField {
  const found = [...allFields(list)].find((f) => f.path === path);
  assert.ok(found, `no admin field at ${path}`);
  return found.field;
}

const textWidgets = ['string', 'text', 'richtext'];

function diffField(f: CmsField, schema: Zod, path: string, inList = false): string[] {
  const errors: string[] = [];
  const optional = schema.def.type === 'optional';
  const s = optional ? schema.unwrap!() : schema;
  // A list item's own field is always required; elsewhere `required: false` mirrors .optional()
  if (!inList && (f.required === false) !== optional) errors.push(`${path}: required should be ${!optional}`);
  const want = (ok: boolean, what: string) => ok || errors.push(`${path}: expected ${what}, got ${f.widget}`);
  switch (s.def.type) {
    case 'object':
      want(f.widget === 'object', 'object');
      errors.push(...diffFields(f.fields ?? [], s, path));
      break;
    case 'array': {
      want(f.widget === 'list', 'list');
      const el = s.element!;
      if (el.def.type === 'object') errors.push(...(f.fields ? diffFields(f.fields, el, path) : [`${path}: list needs fields`]));
      else if (f.field) errors.push(...diffField(f.field, el, `${path}[]`, true));
      else errors.push(`${path}: list needs field`);
      break;
    }
    case 'enum':
      want(f.widget === 'select', 'select');
      break;
    case 'number':
      want(f.widget === 'number' && f.value_type === 'int', 'number with value_type int');
      break;
    case 'boolean':
      want(f.widget === 'boolean', 'boolean');
      break;
    case 'string':
      if (s === imagePath) want(f.widget === 'image', 'image');
      else if (s === pdfPath) want(f.widget === 'file', 'file');
      else want(textWidgets.includes(f.widget ?? ''), textWidgets.join('/'));
      if (s === httpsUrl) {
        const ok = f.pattern?.[0] === '^https://\\S+$' && f.pattern?.[1] === 'Посилання має починатися з https://';
        if (!ok) errors.push(`${path}: https pattern missing`);
      } else if (s.maxLength != null) {
        const n = s.maxLength;
        const ok = f.pattern?.[0] === `^[\\s\\S]{0,${n}}$` && f.pattern?.[1] === `Не більше ${n} символів`;
        if (!ok) errors.push(`${path}: pattern for max ${n} missing`);
      } else if (s.format === 'email') {
        if (!f.pattern) errors.push(`${path}: email pattern missing`);
      } else if (f.pattern) errors.push(`${path}: unexpected pattern`);
      break;
    default:
      errors.push(`${path}: unknown schema type ${s.def.type}`);
  }
  return errors;
}

function diffFields(cfgFields: CmsField[], zodObject: Zod, path: string): string[] {
  const shape = zodObject.shape ?? {};
  const errors = Object.keys(shape)
    .filter((k) => !cfgFields.some((f) => f.name === k))
    .map((k) => `${path}.${k}: missing in admin`);
  for (const f of cfgFields) {
    if (!(f.name in shape)) errors.push(`${path}.${f.name}: not in schema`);
    else errors.push(...diffField(f, shape[f.name], `${path}.${f.name}`));
  }
  return errors;
}

test('backend and media folders', () => {
  assert.equal(cfg.backend.name, 'github');
  assert.equal(cfg.backend.branch, 'main');
  assert.equal(cfg.media_folder, 'src/assets/media');
  assert.equal(cfg.public_folder, '/src/assets/media');
});

test('sign-in goes to the password page on the site', () => {
  assert.equal(cfg.backend.base_url, 'https://spilnoztobou.com');
  assert.equal(cfg.backend.auth_endpoint, 'cms-auth.php');
  assert.ok(existsSync(`public/${cfg.backend.auth_endpoint}`));
});

test('sections cover every content file in page order', () => {
  assert.deepEqual(
    files.map((f) => f.name),
    ['general', 'hero', 'about', 'audiences', 'directions', 'stats', 'projects', 'gallery', 'growth', 'partners', 'support', 'news', 'join', 'footer'],
  );
  for (const f of files) assert.equal(f.file, `src/content/${f.name}.json`);
});

test('admin fields match content schemas', () => {
  for (const f of files) {
    const schema = (schemas as unknown as Record<string, Zod>)[f.name];
    assert.ok(schema, `no schema for ${f.name}`);
    assert.deepEqual(diffFields(f.fields, schema, f.name), [], f.name);
  }
});

test('select options match options.ts', () => {
  const byName: Record<string, readonly string[]> = { icon: cardIcons, accent: accents, action: roleActions, kind: projectLinkKinds };
  for (const { field, path } of allFields(files)) {
    if (field.widget !== 'select') continue;
    const want = path === 'general.socials.icon' ? socialIcons : byName[field.name];
    assert.ok(want, `unexpected select at ${path}`);
    assert.deepEqual(field.options!.map((o) => o.value), [...want], path);
  }
});

test('fixed-count lists cannot grow or shrink in the admin', () => {
  for (const [path, n] of Object.entries(fixedCounts)) {
    const list = fieldAt(files, path);
    assert.equal(list.allow_add, false, path);
    assert.equal(list.allow_remove, false, path);
    assert.equal(list.min, n, path);
    assert.equal(list.max, n, path);
  }
});

test('media fields never accept external urls', () => {
  for (const { field, path } of allFields(files)) {
    if (field.widget === 'image' || field.widget === 'file') assert.equal(field.choose_url, false, path);
    if (field.widget === 'file') {
      assert.equal(field.media_folder, '/public/docs', path);
      assert.equal(field.public_folder, '/docs', path);
    }
  }
});

test('every field has a Ukrainian label', () => {
  for (const { field, path } of allFields(files)) assert.match(field.label ?? '', /[А-Яа-яІіЇїЄєҐґ]/, path);
});

// A comma inside an unquoted label in `{ … }` silently splits it into a stray key
test('fields use only known options', () => {
  const known = new Set([
    'name', 'label', 'label_singular', 'hint', 'widget', 'required', 'fields', 'field', 'options', 'pattern',
    'min', 'max', 'allow_add', 'allow_remove', 'add_to_top', 'collapsed', 'summary', 'value_type', 'default',
    'choose_url', 'accept', 'media_folder', 'public_folder', 'media_libraries',
    'buttons', 'modes', 'editor_components', 'minimal',
  ]);
  for (const { field, path } of allFields(files)) {
    for (const [key, value] of Object.entries(field)) {
      assert.ok(known.has(key) && value !== null, `${path}: unexpected "${key}"`);
    }
  }
});

// Whatever the admin lets the editor save must also pass the build
test('image fields accept only formats the build can use', () => {
  for (const { field, path } of allFields(files)) {
    if (field.widget === 'image') assert.equal(field.accept, 'image/jpeg,image/png,image/webp,image/avif', path);
  }
});

test('email field checks the address format like the schema', () => {
  const email = fieldAt(files, 'general.org.email');
  assert.ok(email.pattern, 'no pattern on email');
  const re = new RegExp(email.pattern[0]);
  for (const ok of ['spilnoztobou@gmail.com', 'a.b-c@fund.org.ua']) {
    assert.ok(re.test(ok), ok);
    assert.ok(schemas.general.shape.org.shape.email.safeParse(ok).success, ok);
  }
  for (const bad of ['info@fund', 'a b@c.ua', 'a@b.ua ']) {
    assert.equal(re.test(bad), false, bad);
    assert.equal(schemas.general.shape.org.shape.email.safeParse(bad).success, false, bad);
  }
});
