# Админка Sveltia CMS: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Весь видимый контент лендинга редактируется в админке Sveltia CMS по адресу `/admin`, а страница после переноса выглядит так же, как сейчас.

**Architecture:** Контент переезжает из `src/data/site.ts` и компонентов в JSON-файлы `src/content/<раздел>.json`, по одному на секцию страницы. `site.ts` становится загрузчиком: импортирует JSON, валидирует его Zod-схемами из `src/data/schema.ts`, превращает пути к картинкам в `ImageMetadata` и отдаёт компонентам данные почти в прежней форме. Sveltia (`public/admin/`) редактирует эти JSON через одну файловую коллекцию «Розділи сайту», а тесты на `node:test` следят, чтобы конфиг админки, схемы и контент не разъехались, и чтобы отрендеренная страница совпадала с эталоном.

**Tech Stack:** Astro 7.4.2 (static), Zod 4 (`astro/zod`), Sveltia CMS (beta, unpkg), Node 24 `node:test` со встроенным снятием типов, `yaml` (devDependency, только для тестов).

**Spec:** [docs/superpowers/specs/2026-11-10-sveltia-cms-design.md](../specs/2026-11-10-sveltia-cms-design.md)

## Global Constraints

- Ветка `feature/sveltia-cms`. Коммиты — короткое английское предложение в повелительном наклонении, как в истории репозитория. Строки атрибуции (`Co-Authored-By` и подобные) в коммиты не добавляются.
- Astro остаётся `output: 'static'`, без адаптеров. Новых runtime-зависимостей нет. Единственная новая devDependency — `yaml` (версия 2.x).
- Тексты фонда переносятся **дословно**. Тест-снимок страницы (Task 1) после каждой задачи должен проходить. Единственное разрешённое изменение снимка — скрытый пункт «Політика конфіденційності» (Task 4).
- Картинки лежат в `src/assets/media/`, в контенте хранятся как `/src/assets/media/<файл>`. PDF лежат в `public/docs/`, в контенте хранятся как `/docs/<файл>.pdf`.
- В rich-полях разрешён только **жирный** (`**…**`). Всё остальное экранируется, HTML из контента на страницу не попадает.
- Все подписи и подсказки в админке на украинском, без технических слов (`slug`, `accent`, `href`, `mailto`, названия иконок по-английски).
- Sveltia подключается так: `<script src="https://unpkg.com/@sveltia/cms/dist/sveltia-cms.js"></script>` — без версии, без `type="module"`, без `<link>` на стили. Админка — статические файлы в `public/admin/`, не Astro-страница.
- При загрузке через админку: конвертация в WebP, качество 85, большая сторона не больше 2400 px. Лимит размера: 10 МБ на картинку, 20 МБ на PDF.
- Комментарии в коде на английском (как в репозитории), документация для разработчиков на русском, инструкция для фонда на украинском.
- Тесты запускаются так: `npm run build` (нужен для теста-снимка), затем `npm test`.

## Review Focus

1. **Редактор загружает фото с кириллицей, пробелами или расширением в верхнем регистре** (`Фото 1.JPG`). Ожидание: сборка находит файл. Тест: `imagePath accepts editor-style file names` в Task 4, плюс в глобе Task 3 есть варианты расширений в верхнем регистре.
2. **Редактор оставляет необязательное поле пустым** (новость без фото, соцсеть без ссылки, реквизит без значения, проект без ссылок, политика без документа). Ожидание: этот кусок скрыт, ничего не ломается. Тест: `optional fields can be omitted` в Task 4 и в Task 6/7.
3. **Редактор вводит в rich-поле `<b>`, `&`, `*`, `_` или `1.`** (Sveltia экранирует markdown обратным слешем). Ожидание: символы видны как текст, без HTML-инъекции и без лишних `\`. Тесты в Task 2.
4. **Редактор пытается добавить седьмую цифру или пятую роль.** Ожидание: в админке у списков фиксированной длины нет кнопок «Додати» и «Видалити». Тест: `fixed-count lists cannot grow or shrink in the admin` в Task 8.
5. **Редактор удаляет Instagram из соцсетей.** Ожидание: кнопки, которые вели в Instagram («Дізнатися про фонд», «Усі новини та можливості», роль «Учасник»), скрываются, а не ведут на `undefined`. Тест: `links.test.ts` в Task 4.

## Отступления от спеки (решения плана)

- Формат JSON вместо YAML: Vite импортирует JSON без плагинов, загрузчик остаётся синхронным, а компоненты почти не меняются. Вместо синглтонов используется одна файловая коллекция `sections`: в интерфейсе это тот же список разделов, только в заданном порядке.
- Поля, которые ни на что не влияют на странице, в админку не попадают: `org.founded`, `org.legalName`, `annualReports[].presentationUrl`.
- «Висновок аудитора» по-прежнему ведёт к блоку документов (`#documents`), редактируется только подпись. Спека говорила о выборе PDF, но это изменило бы поведение страницы.
- У кнопки «Підтримати» два текста: короткий для шапки («Підтримати») и полный для hero, мобильного меню и футера («Підтримати фонд»). Так страница остаётся идентичной.
- Подписи типа медиа («Відео · YouTube», «Стаття») по-прежнему определяются по ссылке автоматически.

---

### Task 1: Тест-снимок страницы

**Files:**
- Modify: `package.json` (scripts `test`, `snapshot:update`)
- Create: `tests/helpers/snapshot.ts`, `tests/helpers/write-snapshot.ts`, `tests/snapshot.test.ts`, `tests/page.test.ts`, `tests/fixtures/page-snapshot.txt`

**Interfaces:**
- Produces: `pageSnapshot(html: string): string` в `tests/helpers/snapshot.ts`; команды `npm test` (`node --test "tests/**/*.test.ts"`) и `npm run snapshot:update` (`node tests/helpers/write-snapshot.ts`, пишет фикстуру из `dist/index.html`).

`pageSnapshot` проходит по HTML токенами `<…>` и текстом, без зависимостей:
- вырезает `<script>…</script>`, `<style>…</style>` и комментарии;
- первой строкой пишет `TITLE <текст title>`, второй — `META description <content>`;
- для каждого тега по порядку пишет атрибуты `href`, `alt`, `aria-label`, `title`, `data-pdf`, `data-pdf-title`, `data-pdf-folder`, `data-copy`, `data-caption`, `data-filter`, `data-tags` как `@<имя> <значение>`, затем непустые текстовые узлы;
- декодирует сущности (`&amp; &lt; &gt; &quot; &#39; &nbsp;` и числовые), схлопывает пробелы, перед сравнением приводит `\r\n` к `\n`. `src`/`srcset` и прочие атрибуты не попадают.

- [ ] **Step 1: Write the failing test** `tests/snapshot.test.ts`

```ts
test('keeps visible text and content attributes, drops scripts and styles', () => {
  const html = '<html><head><title>Т</title><meta name="description" content="Опис"><style>.a{}</style></head>' +
    '<body><script>var x="ні"</script><a href="#support" aria-label="Підтримати">Підтримати&nbsp;фонд</a>' +
    '<img src="/_astro/a.123.webp" alt="Фото"><!-- коментар --></body></html>';
  assert.equal(pageSnapshot(html), ['TITLE Т', 'META description Опис', '@href #support', '@aria-label Підтримати', 'Підтримати фонд', '@alt Фото'].join('\n'));
});
test('decodes entities and collapses whitespace', () => {
  assert.equal(pageSnapshot('<p>  a &amp;\n  b &#8212; &quot;c&quot; </p>'), 'a & b — "c"');
});
```

- [ ] **Step 2: Run** `node --test tests/snapshot.test.ts`. Expected: FAIL (модуль `./helpers/snapshot.ts` не найден).
- [ ] **Step 3: Implement** `pageSnapshot` по правилам выше. Скрипты: `"test": "node --test \"tests/**/*.test.ts\""`, `"snapshot:update": "node tests/helpers/write-snapshot.ts"`.
- [ ] **Step 4: Run** `node --test tests/snapshot.test.ts`. Expected: PASS.
- [ ] **Step 5: Write** `tests/page.test.ts`: тест `built page matches the baseline snapshot`. Если `dist/index.html` нет, тест падает с сообщением `run npm run build first`. Иначе сравнивает `pageSnapshot(dist/index.html)` с `tests/fixtures/page-snapshot.txt` (оба с нормализованными переводами строк).
- [ ] **Step 6: Build the baseline on the untouched code:** `npm run build`, затем `npm run snapshot:update`. Проверьте глазами начало фикстуры: должны быть `TITLE Спільно з тобою — благодійний фонд у Лиманівці` и тексты hero.
- [ ] **Step 7: Run** `npm test`. Expected: всё PASS.
- [ ] **Step 8: Commit** `Add page snapshot test harness`.

---

### Task 2: Безопасный жирный текст и разбор миссии

**Files:**
- Create: `src/lib/text.ts`, `tests/text.test.ts`
- Modify: `src/components/Growth.astro:9-10` (локальный `rich` заменяется импортом)

**Interfaces:**
- Produces: `rich(text: string): string` — HTML-строка для `set:html`. `splitMission(text: string): { before: string; mark: string; after: string; last: string }`.
- `rich`: обрезает пробелы; переводы строк превращает в пробел; снимает markdown-экранирование `\` перед ASCII-пунктуацией; экранирует `& < > "`; заменяет пары `**…**` на `<strong>…</strong>`.
- `splitMission`: `before` — текст до первого `**` (без хвостовых пробелов), `mark` — текст внутри первой пары `**…**`, `last` — последнее слово текста после выделения, `after` — текст между выделением и последним словом (без хвостовых пробелов). Без выделения `mark` пустой, а `before` — всё, кроме последнего слова. Тоже снимает экранирование `\`.

- [ ] **Step 1: Write the failing test** `tests/text.test.ts`

```ts
test('rich bolds marked phrases', () => {
  assert.equal(rich('Курс **«Кейс-менеджмент»**, 100 годин'), 'Курс <strong>«Кейс-менеджмент»</strong>, 100 годин');
});
test('rich escapes html', () => {
  assert.equal(rich('<script>alert(1)</script> & "лапки"'), '&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;лапки&quot;');
  assert.equal(rich('**<b>жирний</b>**'), '<strong>&lt;b&gt;жирний&lt;/b&gt;</strong>');
});
test('rich drops markdown escapes and line breaks', () => {
  assert.equal(rich('Пункт 1\\. з \\*зірочкою\\* і \\_підкресленням\\_\nдалі '), 'Пункт 1. з *зірочкою* і _підкресленням_ далі');
});
test('splitMission keeps the highlighted phrase and the last word', () => {
  assert.deepEqual(splitMission('Активізуємо **спільноту небайдужих людей**, які втілюють зміни у громаді й країні.'),
    { before: 'Активізуємо', mark: 'спільноту небайдужих людей', after: ', які втілюють зміни у громаді й', last: 'країні.' });
});
test('splitMission without highlight', () => {
  assert.deepEqual(splitMission('Просто текст без виділення'), { before: 'Просто текст без', mark: '', after: '', last: 'виділення' });
});
test('splitMission with everything highlighted', () => {
  assert.deepEqual(splitMission('**Усе виділено**'), { before: '', mark: 'Усе виділено', after: '', last: '' });
});
```

- [ ] **Step 2: Run** `node --test tests/text.test.ts`. Expected: FAIL (модуля нет).
- [ ] **Step 3: Implement** обе функции в `src/lib/text.ts` (без импортов Vite, чтобы файл грузился в Node).
- [ ] **Step 4: Run** `node --test tests/text.test.ts`. Expected: PASS.
- [ ] **Step 5:** В `Growth.astro` импортируйте `rich` из `../lib/text.ts` вместо локальной функции. Run `npm run build && npm test`. Expected: PASS (снимок не изменился).
- [ ] **Step 6: Commit** `Escape rich text and add mission splitter`.

---

### Task 3: Все картинки в одной папке медиа

**Files:**
- Move (`git mv`) в `src/assets/media/`:
  - `photos/hero/hero-NN.jpg` → `hero-NN.jpg`
  - `photos/life2/life-NN.jpg` → `life-NN.jpg`
  - `photos/projects/<slug>.jpg` → `project-<slug>.jpg`
  - `partners/<slug>.png` → `partner-<slug>.png`
  - `docs/{audit-2024,certificate-capacity,certificate-philanthropy,annual-report-2024,annual-report-2025}.jpg` → `doc-<имя>.jpg`
  - `photos/team-project.jpg` → `team.jpg`
- Create: `src/data/media.ts`
- Modify: `src/data/site.ts` (глобы и `cover/logo/docThumb/heroSet` уходят, вместо них `img('/src/assets/media/…')`)
- Delete (`git rm`, только после проверки, что `grep` по `src/` их не находит): `src/assets/photos/*.jpg` в корне (кроме перенесённого), `src/assets/photos/life/`, `src/assets/docs/{audit,cert-philanthropy,cert-resource-center}.jpg`, `public/photos/`.

**Interfaces:**
- Produces: `img(path: string): ImageMetadata` в `src/data/media.ts`. Внутри — `import.meta.glob('/src/assets/media/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}', { eager: true, import: 'default' })`. Ключ глоба совпадает со строкой из контента. Если файла нет, бросает `Error(\`Image not found in src/assets/media: ${path}\`)`, и сборка падает.

- [ ] **Step 1:** Переместите файлы по правилам выше одним набором `git mv`.
- [ ] **Step 2:** Напишите `src/data/media.ts`. В `site.ts` замените все глобы и хелперы на явные пути. Порядок фото hero сохраняется по номерам: main `[14, 15, 7, 12, 3, 16]`, small `[1, 8, 10, 13, 11, 2]`, tiny `[4, 5, 6, 9, 17]`. Галерея — `life-01` … `life-34` по порядку.
- [ ] **Step 3: Run** `npm run build && npm test`. Expected: PASS. Если сборка падает с `Image not found`, путь в `site.ts` не совпадает с файлом.
- [ ] **Step 4:** Удалите неиспользуемые файлы из списка. Перед каждым `git rm` убедитесь, что `grep -rn "<имя файла>" src` ничего не находит. Run `npm run build && npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `Move content images into src/assets/media`.

---

### Task 4: Инфраструктура контента, «Загальне» и «Футер»

**Files:**
- Create: `src/data/options.ts`, `src/data/schema.ts`, `src/lib/links.ts`, `src/content/general.json`, `src/content/footer.json`, `tests/content.test.ts`, `tests/links.test.ts`
- Modify: `src/data/site.ts`, `src/components/{Header,Footer,About,News,Join}.astro`, `src/layouts/Base.astro`

**Interfaces:**
- `src/data/options.ts` (с `import type { IconName } from './icons'`, без runtime-импортов):
  - `accents = ['blue','yellow','coral','violet'] as const`, `type Accent`;
  - `cardIcons = ['balloon','rocketLaunch','usersThree','sunHorizon','handshake','confetti','lightbulb','park','scroll','handHeart','babyCarriage','graduationCap','sealCheck','chartLineUp','smiley','heartHalf','fileText','buildings'] as const satisfies readonly IconName[]`, `type CardIcon`;
  - `socialIcons = ['instagram','facebook','telegram','viber','youtube'] as const satisfies readonly IconName[]`;
  - `roleActions = ['instagram','email','support','link'] as const`, `type RoleAction`;
  - `projectLinkKinds = ['instagram','facebook','other'] as const`.
  - `type Accent` переезжает сюда из `site.ts`.
- `src/data/schema.ts` (импорт `z` из `astro/zod`, локальные импорты с расширением `.ts`; без `.transform()` и `.default()`, чтобы тест конфига мог разбирать схемы):
  - `imagePath = z.string().regex(/^\/src\/assets\/media\/[^/]+\.(jpe?g|png|webp|avif)$/i)`;
  - `pdfPath = z.string().regex(/^\/docs\/[^/]+\.pdf$/i)`;
  - `httpsUrl = z.string().regex(/^https:\/\/\S+$/)`;
  - `sectionHead = z.object({ eyebrow: z.string().min(1), title: z.string().min(1), lead: z.string().min(1).optional() })`;
  - `fixedCounts = { 'audiences.items': 5, 'stats.items': 6, 'growth.team': 3, 'growth.capacity': 4, 'join.roles': 4 } as const`;
  - `schemas` — объект «имя файла → схема», в этой задаче `general` и `footer`, дальше пополняется;
  - `type Content = { [K in keyof typeof schemas]: z.infer<(typeof schemas)[K]> }`.
  - Лимиты длины (`.max(n)`) ставятся только на заголовки карточек, подписи, кнопки и пункты меню: `n` = длина самого длинного текущего значения × 1.3, округлённая вверх до десятков.
- Формы файлов:
  - `general.json` = `{ seoTitle, org: { name, shortLegalName, description, edrpou, phone, email, address, addressShort, location, mapUrl: httpsUrl }, socials: { name, icon: socialIcons, url?: httpsUrl }[], nav: { about, directions, projects, news, contacts }, cta: { support, supportShort } }`. `seoTitle` = «Спільно з тобою — благодійний фонд у Лиманівці», `cta.support` = «Підтримати фонд», `cta.supportShort` = «Підтримати».
  - `footer.json` = `{ sectionsTitle, documentsLink, contactsTitle, privacy: { label, url?: httpsUrl, pdf?: pdfPath } }`.
- `src/lib/links.ts`: `phoneHref(phone: string): string`, `mailto(email: string, subject?: string): string`, `findInstagramUrl(socials: { icon: string; url?: string }[]): string | undefined`, `roleHref(role: { action: RoleAction; emailSubject?: string; url?: string }, ctx: { email: string; instagram?: string }): string | undefined` (`support` → `#support`, `link` → `url`, `email` → `mailto`, `instagram` → `ctx.instagram`).
- `site.ts` теперь экспортирует: `org` (`general.org` + `phoneHref`), `socials`, `nav` (`{ label, href }[]` с фиксированными якорями `#about #directions #projects #news #contacts` в этом порядке), `instagramUrl: string | undefined`, `cta`, `seoTitle`, `footer`. Разбор — `schemas.general.parse(json)`: невалидный контент роняет сборку с сообщением Zod.

- [ ] **Step 1: Write the failing test** `tests/links.test.ts`

```ts
test('phoneHref keeps digits and plus', () => assert.equal(phoneHref('+380 63 730 23 05'), 'tel:+380637302305'));
test('mailto encodes the subject', () => {
  assert.equal(mailto('a@b.ua', 'Хочу стати волонтером'), 'mailto:a@b.ua?subject=' + encodeURIComponent('Хочу стати волонтером'));
  assert.equal(mailto('a@b.ua'), 'mailto:a@b.ua');
});
test('findInstagramUrl is undefined without an instagram link', () => {
  assert.equal(findInstagramUrl([{ icon: 'facebook', url: 'https://f' }]), undefined);
  assert.equal(findInstagramUrl([{ icon: 'instagram' }]), undefined);
  assert.equal(findInstagramUrl([{ icon: 'instagram', url: 'https://i' }]), 'https://i');
});
test('roleHref', () => {
  const ctx = { email: 'a@b.ua', instagram: 'https://i' };
  assert.equal(roleHref({ action: 'support' }, ctx), '#support');
  assert.equal(roleHref({ action: 'instagram' }, { email: 'a@b.ua' }), undefined);
  assert.equal(roleHref({ action: 'link' }, ctx), undefined);
  assert.equal(roleHref({ action: 'link', url: 'https://x' }, ctx), 'https://x');
  assert.equal(roleHref({ action: 'email', emailSubject: 'Тема' }, ctx), mailto('a@b.ua', 'Тема'));
});
```

- [ ] **Step 2: Run** `node --test tests/links.test.ts`. Expected: FAIL. **Implement** `src/lib/links.ts`, run again. Expected: PASS.
- [ ] **Step 3: Write the failing test** `tests/content.test.ts`:
  - для каждого файла в `src/content/`: `<имя>.json` разбирается `schemas[<имя>]` (тест падает, если схемы нет);
  - `every referenced media file exists`: рекурсивно обходит все строки JSON; `/src/assets/media/…` должен существовать как `.` + путь, `/docs/….pdf` — как `public` + путь;
  - `imagePath accepts editor-style file names`: принимает `/src/assets/media/Фото 1.JPG` и `/src/assets/media/a.webp`; отвергает `/src/assets/photos/a.jpg`, `https://x/a.jpg` и `/src/assets/media/a.pdf`;
  - `optional fields can be omitted`: `schemas.general` принимает соцсеть без `url`, `schemas.footer` — `privacy` без `url` и `pdf`;
  - `option icons exist in icons.ts`: каждое имя из `cardIcons` и `socialIcons` встречается в `src/data/icons.ts` как ключ объекта `icons` (поиск по тексту файла регуляркой `^\s*<имя>,`).
- [ ] **Step 4:** Создайте `src/content/general.json` и `footer.json` из текущих данных. Run `node --test tests/content.test.ts`. Expected: FAIL (схем ещё нет).
- [ ] **Step 5: Implement** `options.ts` и `schema.ts` (`general`, `footer`). Run. Expected: PASS.
- [ ] **Step 6:** Подключите `general`/`footer` в `site.ts` и перепишите потребителей:
  - Header: `cta.supportShort`, мобильное меню — `cta.support`;
  - Footer: `cta.support`, подписи из `footer`, пункт `privacy` выводится, только если есть `url` или `pdf`;
  - Base: `seoTitle`;
  - About/News: кнопки в Instagram выводятся, только если есть `instagramUrl`.
  Run `npm run build && npm test`. Expected: FAIL только в `page.test.ts`, и только из-за пропавших строк `@href #` и `Політика конфіденційності`.
- [ ] **Step 7:** Убедитесь, что разница ровно в этом (сравните фикстуру с новым снимком), затем `npm run snapshot:update`, `npm test`. Expected: PASS.
- [ ] **Step 8: Commit** `Load general and footer content from JSON`.

---

### Task 5: Hero, «Про нас», «Для кого», «Що робимо», «Цифри»

**Files:**
- Create: `src/content/{hero,about,audiences,directions,stats}.json`
- Modify: `src/data/schema.ts`, `src/data/site.ts`, `src/components/{Hero,About,Audiences,Directions,Stats}.astro`

**Interfaces:**
- Consumes: `imagePath`, `sectionHead`, `fixedCounts`, `cardIcons`, `accents`, export `cta` из `site.ts` (Task 4); `rich`, `splitMission` (Task 2); `img` (Task 3).
- Формы:
  - `hero.json` = `{ titleLine1, titleLine2, lead, ctaJoin, note: { number, text }, photoAlt, photos: { main: imagePath[], small: imagePath[], tiny: imagePath[] } }`. Каждый массив фото `min(1)`. `note.number` — строка «831».
  - `about.json` = `{ eyebrow, title, lead, thesis, cta, moreTitle, more: string[], team: { photo: imagePath, alt, people: { name, role }[] }, missionLabel, mission }`. `thesis` и `mission` — rich-строки: `"Не просто «підтримуємо громаду», а **розвиваємо її разом**."` и `"Активізуємо **спільноту небайдужих людей**, … й країні."`.
  - `audiences.json` = `{ head: sectionHead, items: { title, text, icon: cardIcons, accent }[] }`, `items.length(fixedCounts['audiences.items'])`.
  - `directions.json` = `{ head: sectionHead, items: { title, text, icon: cardIcons, accent }[] }`, `min(1)`.
  - `stats.json` = `{ head: sectionHead, items: { value: int ≥ 0, suffix?, label, note?: boolean, accent }[], note }`, `items.length(fixedCounts['stats.items'])`.
- `site.ts` экспортирует `hero` (фото уже `{ src: ImageMetadata, alt }`), `about` (`team.photo` → `ImageMetadata`), `audiences`, `directions`, `stats`. Захардкоженные тексты этих компонентов переходят в поля: «Підтримати фонд» в hero → `cta.support`, «Як долучитися» → `hero.ctaJoin`, «Про нас» → `about.eyebrow`, тезис → `<p set:html={rich(about.thesis)} />`, «Наша місія» → `about.missionLabel`, миссия рендерится из `splitMission` с той же разметкой (`<mark>` и `mission__end` с флагом; пустой `mark` не выводится).

- [ ] **Step 1:** Создайте пять JSON из текущих данных и текстов компонентов. Run `node --test tests/content.test.ts`. Expected: FAIL (нет схем `hero` … `stats`).
- [ ] **Step 2: Implement** пять схем. Run. Expected: PASS.
- [ ] **Step 3:** Переведите `site.ts` и пять компонентов на новые данные, удалите из `site.ts` старые литералы этих секций. Run `npm run build && npm test`. Expected: PASS без изменения фикстуры.
- [ ] **Step 4: Commit** `Load hero, about, audiences, directions and stats from JSON`.

---

### Task 6: «Проєкти», «Життя спільноти», «Розвиток і звітність»

**Files:**
- Create: `src/content/{projects,gallery,growth}.json`
- Modify: `src/data/schema.ts`, `src/data/site.ts`, `src/components/{Projects,Gallery,Growth}.astro`

**Interfaces:**
- Формы:
  - `projects.json` = `{ head: sectionHead, items: { title, year: int 2000–2100, body: string[] min(1), links: { kind: projectLinkKinds, label?, url: httpsUrl }[], image: imagePath }[] }`. `superRefine`: при `kind: 'other'` нужен `label`. Проекты пишутся **в порядке показа** (новые сверху, то есть в обратном порядке относительно `site.ts`).
  - `gallery.json` = `{ head: sectionHead, photos: { image: imagePath, caption? }[] }`, `min(1)`.
  - `growth.json` = `{ head: sectionHead, teamTitle, team: { title, icon, accent, items: string[] (rich), shown?: int ≥ 1, chips?: boolean }[], capacityTitle, capacity: { title, icon, accent, items: { text (rich), pdf?: pdfPath, pdfTitle? }[], list?: { title, items: string[], note? } }[], docsTitle, docsLead, documents: { kind, title, meta, thumb: imagePath, pdf: pdfPath }[], reportsTitle, reportsLead, reports: { year, pdf: pdfPath, thumb: imagePath, folderUrl?: httpsUrl }[] }`. `team.length(fixedCounts['growth.team'])`, `capacity.length(fixedCounts['growth.capacity'])`. `superRefine`: при `pdf` нужен `pdfTitle`. Пункт `capacity` без PDF — объект только с `text`.
- `site.ts` экспортирует `projects` (`items` с `image: ImageMetadata` и вычисленной подписью ссылки: `instagram` → «Instagram», `facebook` → «Facebook», `other` → `label`), `gallery` (как сейчас: `{ src, alt, caption }`, alt по-прежнему вычисляется по номеру), `growth`.
- `Projects.astro` больше не разворачивает список: строка `[...projects].reverse()` удаляется.

- [ ] **Step 1: Write the failing test** в `tests/content.test.ts`:
  - `project links: other needs a label`: `schemas.projects` отвергает ссылку `{ kind: 'other', url: 'https://x' }` и принимает её же с `label: 'Сайт'`;
  - `capacity item with pdf needs a title`: отвергает `{ text: 'a', pdf: '/docs/a.pdf' }`;
  - `optional fields can be omitted`: принимает проект с `links: []`, фото галереи без `caption`, отчёт без `folderUrl`.
  Создайте три JSON. Run. Expected: FAIL.
- [ ] **Step 2: Implement** три схемы. Run `node --test tests/content.test.ts`. Expected: PASS.
- [ ] **Step 3:** Переведите `site.ts` и три компонента на новые данные. Тексты «Реалізовані проєкти», «Команда», «Організаційна спроможність», «Документи та звіти», вводная строка документов, «Річні звіти» и текст карточки отчётов переходят в поля. Run `npm run build && npm test`. Expected: PASS без изменения фикстуры.
- [ ] **Step 4:** Временно добавьте четвёртый документ (копию первого) в `growth.json`, соберите, посмотрите блок документов в `npm run preview` на ширине 1440 и 390 px. Карточка не должна наезжать на «Річні звіти». Если вёрстка ломается, поправьте CSS `.docs__layout` так, чтобы лишние документы переносились на новую строку. Уберите копию. Run `npm run build && npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `Load projects, gallery and growth from JSON`.

---

### Task 7: «Партнери», «Підтримати», «Актуальне», «Долучайтеся»

**Files:**
- Create: `src/content/{partners,support,news,join}.json`
- Modify: `src/data/schema.ts`, `src/data/site.ts`, `src/components/{Partners,Support,News,Join}.astro`

**Interfaces:**
- Формы:
  - `partners.json` = `{ head: sectionHead, items: { name, logo: imagePath, scale?: int 30–100 }[] }`. `scale` хранится в процентах (сейчас `0.7` → `70`, `0.78` → `78`), в CSS уходит `scale / 100`.
  - `support.json` = `{ head: sectionHead, online: { title, steps: string[] min(1), chooseLabel, privatUrl: httpsUrl, monoUrl: httpsUrl }, trust: { auditTitle, auditLink, reportsTitle, reportsLink }, requisites: { title, items: { label, value? }[], pending }, business: { title, text, button, emailSubject } }`.
  - `news.json` = `{ head: sectionHead, newsTab, mediaTab, allLink, posts: { tag, title, text, date?, image?: imagePath, url: httpsUrl }[], media: { source, title, url: httpsUrl }[] }`.
  - `join.json` = `{ head: sectionHead, roles: { title, text, cta, icon, accent, action: roleActions, emailSubject?, url?: httpsUrl }[], contacts: { title, lead, phoneLabel, emailLabel, addressLabel } }`. `roles.length(fixedCounts['join.roles'])`. `superRefine`: при `action: 'link'` нужен `url`.
- Consumes: `roleHref`, `findInstagramUrl`, `mailto` (Task 4).
- Текущие роли: «Учасник» → `instagram`; «Волонтер» → `email` с темой «Хочу стати волонтером»; «Партнер» → `email` с темой «Партнерство з фондом»; «Благодійник» → `support`. В `Join.astro` href берётся из `roleHref`; если он `undefined`, кнопка не выводится.
- После задачи в `site.ts` не остаётся литералов контента: только импорты JSON, разбор, `img()` и вычисляемые поля. Старые ручные типы (`Project`, `CapItem`, `Doc`, `Post`…) заменяются на `Content[...]` из `schema.ts`.

- [ ] **Step 1: Write the failing test** в `tests/content.test.ts`:
  - `role with link action needs a url`;
  - `optional fields can be omitted`: новость без `image` и `date`, реквизит без `value`, партнёр без `scale`.
  Создайте четыре JSON. Run. Expected: FAIL.
- [ ] **Step 2: Implement** четыре схемы. Run `node --test tests/content.test.ts`. Expected: PASS.
- [ ] **Step 3:** Переведите `site.ts` и четыре компонента на новые данные, удалите оставшиеся литералы. Run `npm run build && npm test`. Expected: PASS без изменения фикстуры.
- [ ] **Step 4: Visual check.** `main` не тронут, это и есть эталон.
  1. `git worktree add ../twy-baseline main`, в нём `npm ci && npm run build && npx astro preview --port 4322`.
  2. В текущей ветке `npm run build && npm run preview` (порт 4321).
  3. Playwright: полностраничные скриншоты обоих адресов при 1440×900 и 390×844. Визуальных отличий быть не должно (кроме скрытой «Політика конфіденційності»).
  4. `git worktree remove ../twy-baseline`.
- [ ] **Step 5: Commit** `Load partners, support, news and join from JSON`.

---

### Task 8: Админка Sveltia

**Files:**
- Create: `public/admin/index.html`, `public/admin/config.yml`, `tests/admin-config.test.ts`

**Interfaces:**
- Consumes: `schemas`, `fixedCounts` (`src/data/schema.ts`); `accents`, `cardIcons`, `socialIcons`, `roleActions`, `projectLinkKinds` (`src/data/options.ts`).
- `index.html` — ровно пример из Global Constraints, с `<meta name="robots" content="noindex">` и `<title>Адмінка · Спільно з тобою</title>`.
- `config.yml`, верхний уровень:

```yaml
# yaml-language-server: $schema=https://unpkg.com/@sveltia/cms/schema/sveltia-cms.json
backend:
  name: github
  repo: AslanovClick/together-with-you
  branch: main
media_folder: src/assets/media
public_folder: /src/assets/media
output:
  omit_empty_optional_fields: true
collections:
  - name: sections
    label: Розділи сайту
    files: [...]   # general, hero, about, audiences, directions, stats, projects, gallery, growth, partners, support, news, join, footer
```

- `media_libraries`: преобразования (`format: webp`, `quality: 85`, `width: 2400`, `height: 2400`) и лимиты 10 МБ / 20 МБ. Точное место ключей сверьте с https://sveltiacms.app/en/docs/media и страницей поля File.
- Подписи файлов: «Загальне та контакти», «Головний екран», «Про нас», «Для кого», «Що робимо», «Цифри», «Проєкти», «Життя спільноти», «Розвиток і звітність», «Партнери», «Підтримати», «Актуальне», «Долучайтеся», «Футер». `file: src/content/<name>.json`.
- Соответствие поля Zod ↔ виджет Sveltia:
  - строка → `string`, длинный текст → `text`;
  - rich-строка → `richtext` с `buttons: [bold]`, `modes: [rich_text]`, `editor_components: []`, `minimal: true`;
  - `imagePath` → `image` с `choose_url: false`;
  - `pdfPath` → `file` с `accept: application/pdf,.pdf`, `media_folder: /public/docs`, `public_folder: /docs`, `choose_url: false`;
  - enum → `select` с `{ label, value }`;
  - int → `number` с `value_type: int`;
  - boolean → `boolean` с `required: false`, `default: false`;
  - объект → `object`;
  - массив объектов → `list` с `fields`, массив строк/картинок → `list` с `field`;
  - необязательное поле → `required: false`;
  - `.max(n)` → `pattern: ['^[\s\S]{0,n}$', 'Не більше n символів']`.
- Списки:
  - фиксированной длины (`fixedCounts`) — `allow_add: false`, `allow_remove: false`, `min = max = n`;
  - `projects.items`, `news.posts`, `news.media` — `add_to_top: true`;
  - длинные списки (`projects.items`, `gallery.photos`, `partners.items`, `growth.documents`, `news.posts`, `news.media`) — `collapsed: true`;
  - у каждого списка объектов есть `summary` (например, проекты — `'{{title}} ({{year}})'`, медиа — `'{{source}}: {{title}}'`) и `label_singular`.
- Подписи вариантов:
  - иконки: balloon «Повітряна кулька», rocketLaunch «Ракета», usersThree «Троє людей», sunHorizon «Схід сонця», handshake «Рукостискання», confetti «Конфеті», lightbulb «Лампочка», park «Парк», scroll «Сувій», handHeart «Рука із серцем», babyCarriage «Дитячий візок», graduationCap «Випускна шапка», sealCheck «Печатка з галочкою», chartLineUp «Графік зростання», smiley «Усмішка», heartHalf «Половинка серця», fileText «Документ», buildings «Будівлі»;
  - цвета: «Синій», «Жовтий», «Кораловий», «Фіолетовий»;
  - соцсети: «Instagram», «Facebook», «Telegram», «Viber», «YouTube»;
  - действия ролей: instagram «Відкрити Instagram», email «Написати листа», support «Перейти до блоку «Підтримати»», link «Інше посилання»;
  - ссылки проектов: «Instagram», «Facebook», «Інше (вкажіть напис)».
- Словарь подписей полей, единый для всех разделов: eyebrow — «Надзаголовок (маленький напис над заголовком)», title — «Заголовок», lead — «Опис під заголовком», accent — «Колір», icon — «Іконка». У фото — подсказка с ориентацией и минимальной шириной (по текущему использованию: hero, проекты, новости — горизонтальне від 1200 px; логотипи — PNG із прозорим фоном; превью документа — перша сторінка, вертикальне).
- `tests/admin-config.test.ts` использует `yaml` (`npm i -D yaml@2` в этой задаче) и хелперы:
  - `allFields(files): Iterable<{ field: CmsField; path: string }>` — обходит `fields` и `field` рекурсивно, `path` вида `general.socials.icon`;
  - `fieldAt(files, path): CmsField`;
  - `diffFields(cfgFields, zodObject, path): string[]` сравнивает имена, обязательность и вложенность по таблице соответствия. Разбор Zod 4: `schema.def.type` ∈ `object` (`.shape`), `array` (`.element`), `optional` (`.unwrap()`), `enum` (`.options`), `string`, `number`, `boolean`.

- [ ] **Step 1: Write the failing test** `tests/admin-config.test.ts`

```ts
test('backend and media folders', () => {
  assert.equal(cfg.backend.name, 'github'); assert.equal(cfg.backend.branch, 'main');
  assert.equal(cfg.media_folder, 'src/assets/media'); assert.equal(cfg.public_folder, '/src/assets/media');
});
test('sections cover every content file in page order', () => {
  assert.deepEqual(files.map((f) => f.name), ['general','hero','about','audiences','directions','stats','projects','gallery','growth','partners','support','news','join','footer']);
  for (const f of files) assert.equal(f.file, `src/content/${f.name}.json`);
});
test('admin fields match content schemas', () => {
  for (const f of files) assert.deepEqual(diffFields(f.fields, schemas[f.name], f.name), [], f.name);
});
test('select options match options.ts', () => {
  const byName = { icon: cardIcons, accent: accents, action: roleActions, kind: projectLinkKinds };
  for (const { field, path } of allFields(files)) {
    if (field.widget !== 'select') continue;
    const want = path === 'general.socials.icon' ? socialIcons : byName[field.name];
    assert.deepEqual(field.options.map((o) => o.value), [...want], path);
  }
});
test('fixed-count lists cannot grow or shrink in the admin', () => {
  for (const [path, n] of Object.entries(fixedCounts)) {
    const list = fieldAt(files, path);
    assert.equal(list.allow_add, false); assert.equal(list.allow_remove, false); assert.equal(list.min, n); assert.equal(list.max, n);
  }
});
test('media fields never accept external urls', () => {
  for (const { field, path } of allFields(files)) {
    if (field.widget === 'image' || field.widget === 'file') assert.equal(field.choose_url, false, path);
    if (field.widget === 'file') { assert.equal(field.media_folder, '/public/docs', path); assert.equal(field.public_folder, '/docs', path); }
  }
});
test('every field has a Ukrainian label', () => {
  for (const { field, path } of allFields(files)) assert.match(field.label ?? '', /[А-Яа-яІіЇїЄєҐґ]/, path);
});
```

- [ ] **Step 2: Run** `node --test tests/admin-config.test.ts`. Expected: FAIL (`config.yml` нет).
- [ ] **Step 3:** Создайте `index.html` и `config.yml` с разделами `general` … `stats`. Run. Expected: всё ещё FAIL из-за остальных разделов. Сообщения `diffFields` для готовых разделов должны быть пустыми.
- [ ] **Step 4:** Допишите разделы `projects` … `footer`. Run `npm test`. Expected: PASS.
- [ ] **Step 5: Human check (локальный режим).** `npm run dev`, в Chrome или Edge откройте `http://localhost:4321/admin/index.html` → «Work with Local Repository» → выберите папку проекта. Пройдите сценарии и после каждого проверьте страницу на `http://localhost:4321/`:
  1. каждый раздел открывается, подписи на украинском;
  2. новый проект с фото встаёт первым в списке и на сайте, перетаскивание ниже меняет порядок на сайте, фильтр по годам работает;
  3. новый документ (PDF + превью) появляется в «Документи та звіти» и открывается в просмотрщике; PDF лёг в `public/docs/`, фото в `src/assets/media/` в формате `.webp`;
  4. партнёр удаляется, порядок партнёров меняется перетаскиванием;
  5. изменённый реквизит копируется кнопкой;
  6. замена фото в hero работает;
  7. пустое обязательное поле не даёт сохранить;
  8. в rich-поле `<b>тест</b>` отображается на странице как текст.
  После проверки откатите тестовые правки контента (`git checkout -- src/content public/docs src/assets/media`, новые файлы удалите). Run `npm run build && npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `Add Sveltia CMS admin`.

---

### Task 9: Подготовка к Hostinger и документация

**Files:**
- Create: `public/.htaccess`, `public/admin/.htaccess`, `docs/admin-guide.md`
- Delete: `public/_headers`
- Modify: `README.md`, `docs/structure.md`

**Interfaces:**
- `public/.htaccess`:
  - хэшированные файлы сборки (`<FilesMatch "\.[A-Za-z0-9_-]{8}\.(js|css|webp|avif|jpe?g|png|svg|woff2)$">`) получают `Cache-Control: public, max-age=31536000, immutable`;
  - `.html` — `Cache-Control: no-cache`;
  - всё внутри `<IfModule mod_headers.c>`.
- `public/admin/.htaccess`: `Header set X-Robots-Tag "noindex"` и `Cache-Control: no-cache` (чтобы `config.yml` обновлялся сразу).
- `docs/admin-guide.md` — инструкция для сотрудника фонда **на украинском**, без технических слов. Разделы: як увійти; як влаштована адмінка (розділи = блоки сайту); додати проєкт; замінити фото; додати документ або сертифікат; партнери; реквізити й контакти; «я зберегла, а на сайті нічого не змінилось» (зачекати 2 хвилини, оновити сторінку, далі — написати розробнику). Перед написанием загрузите скилл `humanize-text`.

- [ ] **Step 1:** Удалите `public/_headers`, создайте оба `.htaccess`. Run `npm run build`, затем `node -e "for (const f of ['dist/.htaccess','dist/admin/.htaccess','dist/admin/config.yml']) require('fs').accessSync(f)"`. Expected: без ошибки (Astro копирует dot-файлы из `public/`).
- [ ] **Step 2:** Обновите `README.md`: таблица «где что лежит» (контент — `src/content/*.json`, схемы — `src/data/schema.ts`, медиа — `src/assets/media`, PDF — `public/docs`, админка — `public/admin`), локальный вход в админку, команды `npm test` и `npm run snapshot:update`. Уберите раздел «Как заменить фото» в старом виде. В `docs/structure.md` замените «Статика (без CMS на старте)» на «Статика + Sveltia CMS (`/admin`)».
- [ ] **Step 3:** Напишите `docs/admin-guide.md`.
- [ ] **Step 4: Run** `npm run build && npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `Prepare Hostinger config and write admin docs`.

---

### Task 10: Ранбук деплоя и входа

**Files:**
- Create: `docs/deploy.md`

Это пошаговая инструкция для разработчика, по-русски. По ней настраивают прод, когда фонд купит хостинг. В этой задаче её только пишут.

Содержание:
1. **Аккаунты фонда.** GitHub (личный аккаунт или организация фонда), Cloudflare, Hostinger. Агентство получает доступ. Перенос репозитория `AslanovClick/together-with-you` к фонду (Settings → Transfer). Редактору — GitHub-аккаунт и доступ Write. Ветка `main` не защищена от его пушей.
2. **Cloudflare Worker.** Деплой https://github.com/sveltia/sveltia-cms-auth кнопкой «Deploy to Cloudflare Workers», запомнить URL `https://sveltia-cms-auth.<subdomain>.workers.dev`.
3. **GitHub OAuth App** в аккаунте фонда: callback `<WORKER_URL>/callback`. Переменные Worker:
   - `GITHUB_CLIENT_ID`;
   - `GITHUB_CLIENT_SECRET` (Encrypt);
   - `ALLOWED_DOMAINS` — временный домен Hostinger, позже добавить `spilnoztobou.org.ua, *.spilnoztobou.org.ua` или то, что купит фонд.
4. **Конфиг.** В `public/admin/config.yml`: `backend.repo` → новый владелец, `backend.base_url` → URL Worker'а, `site_url` → адрес сайта. Коммит в `main`.
5. **Hostinger Unlimited.** Websites → Add website → Node.js web app → Import Git repository → установить Hostinger GitHub App на репозиторий фонда → ветка `main`, Node 22+, build `npm run build`, папка вывода `dist`. Проверить, что push запускает пересборку.
   - Запасной вариант, если статическая сборка Astro так не публикуется: обычный сайт на Hostinger + GitHub Actions (`npm ci && npm run build`, загрузка `dist/` по FTP в `public_html`, секреты FTP в репозитории).
6. **Домен** (позже). Подключить в Hostinger, обновить `site` в `astro.config.mjs`, `site_url` в `config.yml` и `ALLOWED_DOMAINS`.
7. **Проверка на проде** (критерии 4 и 5 спеки):
   - вход в `/admin` с аккаунта редактора без прав администратора, сохранение публикует изменение за 1–2 минуты;
   - `curl -I <site>/admin/` отдаёт `X-Robots-Tag: noindex`;
   - `curl -I` на файл из `/_astro/` отдаёт `immutable`;
   - составлен список «что где лежит и у кого какой доступ».

- [ ] **Step 1:** Напишите `docs/deploy.md` по содержанию выше.
- [ ] **Step 2: Commit** `Add deploy and login runbook`.

> Выполнение `docs/deploy.md` — отдельная работа после покупки хостинга. Она не входит в эту ветку.
