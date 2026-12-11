# Спільно з тобою — лендинг

Статический сайт на [Astro](https://astro.build) с админкой [Sveltia CMS](https://sveltiacms.app) на `/admin`. На выходе чистый HTML/CSS/JS в `dist/`, который можно залить на любой хостинг.

```bash
npm install
npm run dev               # http://localhost:4321, админка — http://localhost:4321/admin/index.html
npm run build             # сборка в dist/
npm test                  # схемы контента, конфиг админки, хелперы — проверка перед выкладкой
npm run test:snapshot     # текст собранной страницы против снимка (после build); для рефакторинга кода
npm run snapshot:update   # переснять снимок, если текст на сайте поменялся намеренно
```

## Где что лежит

| Что | Где |
|---|---|
| Тексты и контент по разделам (то, что правит фонд) | `src/content/*.json` |
| Схемы контента: какие поля обязательны, лимиты длины | `src/data/schema.ts` |
| Варианты для выпадающих списков (иконки, цвета, действия кнопок) | `src/data/options.ts` |
| Чтение контента, картинки, вычисляемые поля | `src/data/site.ts` |
| Фото, логотипы партнёров, превью документов | `src/assets/media/` |
| PDF документов и отчётов | `public/docs/` |
| Админка (Sveltia CMS) | `public/admin/index.html`, `public/admin/config.yml` |
| Иконки (Phosphor) | `src/data/icons.ts` |
| Блоки страницы | `src/components/*.astro` |
| Цвета, шрифты, общие стили | `src/styles/global.css` |
| Интерактив (меню, фильтры, табы, просмотр PDF) | `src/scripts/main.ts` |
| Лого (вектор, перерисовано 1:1) | `src/assets/logo/` |
| Инструкция для сотрудника фонда (укр.) | `docs/admin-guide.md` |

Сборка проверяет каждый JSON по схеме: если в контенте ошибка, `npm run build` падает с сообщением, какое поле не так.

## Админка локально

1. `npm run dev`.
2. В Chrome или Edge открыть `http://localhost:4321/admin/index.html` → «Work with Local Repository» → выбрать папку проекта.
3. Правки пишутся прямо в файлы `src/content/`, фото — в `src/assets/media/` (Sveltia сама переводит их в WebP, до 2400 px), PDF — в `public/docs/`. Страница в соседней вкладке обновляется сама.

Поля админки должны совпадать со схемами. Если добавляете поле в `schema.ts`, добавьте его и в `config.yml`: `tests/admin-config.test.ts` проверяет имена, обязательность, виджеты и лимиты длины.

## Хостинг

Хостинг Cityhost (Apache за nginx). Заголовки кэша — в `public/.htaccess` и `public/admin/.htaccess`. Статику nginx может отдавать сам, мимо `.htaccess`. В этом случае время кэша задаётся в панели хостинга, и `.html` в списке кэшируемых расширений быть не должно, иначе правки фонда появятся на сайте с задержкой. Выкладка описана в `docs/deploy.md`.
