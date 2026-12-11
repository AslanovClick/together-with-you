# Деплой и вход в админку

Пошаговая инструкция для разработчика: как выложить сайт на Cityhost и включить вход в админку. Делается один раз. Ежедневная работа фонда описана в `docs/admin-guide.md`.

## Что как устроено

- Сайт статический: `npm run build` собирает `dist/`, его содержимое лежит в корне сайта на хостинге.
- Фонд правит контент в `/admin` (Sveltia CMS). Каждое сохранение — коммит в ветку `main` на GitHub от имени редактора.
- Вход в админку идёт через GitHub. Для OAuth нужен маленький сервер, это Cloudflare Worker `sveltia-cms-auth` (бесплатный тариф).
- После коммита сайт надо пересобрать и выложить. На Cityhost FTP и SSH открыты только для IP из белого списка, адреса GitHub Actions туда не внести. Поэтому хостинг сам забирает готовую сборку (раздел 6).

## 1. Аккаунты фонда

Всё регистрируется на почту фонда, агентство получает доступ.

1. GitHub: аккаунт или организация фонда. Перенести репозиторий `AslanovClick/together-with-you` к фонду: Settings → Danger Zone → Transfer. Агентству — доступ Admin.
2. Редактору фонда — свой GitHub-аккаунт с доступом Write к репозиторию. Ветку `main` не защищать от его пушей: админка коммитит прямо в неё.
3. Cloudflare: аккаунт фонда для Worker.
4. Cityhost: тариф Apartment уже куплен. Доступы FTP лежат в `.env` в корне проекта (`FTP`, `LOGIN`, `PASSWORD`). Файл в `.gitignore`, в репозиторий и в чаты его не класть.

## 2. Cloudflare Worker для входа

1. Открыть https://github.com/sveltia/sveltia-cms-auth и нажать «Deploy to Cloudflare Workers», войти в Cloudflare фонда.
2. Запомнить адрес Worker: `https://sveltia-cms-auth.<поддомен>.workers.dev`.

## 3. GitHub OAuth App

В аккаунте фонда: Settings → Developer settings → OAuth Apps → New OAuth App.

- Homepage URL: адрес сайта.
- Authorization callback URL: `<адрес Worker>/callback`.

Создать Client secret. В Cloudflare: Worker → Settings → Variables:

- `GITHUB_CLIENT_ID` — из OAuth App;
- `GITHUB_CLIENT_SECRET` — из OAuth App, тип Encrypt;
- `ALLOWED_DOMAINS` — домен сайта, например `spilnoztobou.org.ua, *.spilnoztobou.org.ua`. Пока домена нет — технический домен Cityhost.

## 4. Конфиг админки

В `public/admin/config.yml`:

```yaml
backend:
  name: github
  repo: <владелец>/together-with-you   # после переноса репозитория
  branch: main
  base_url: https://sveltia-cms-auth.<поддомен>.workers.dev
site_url: https://<домен>
```

В `astro.config.mjs` поправить `site` на настоящий домен. Закоммитить в `main`.

## 5. Cityhost: первая выкладка вручную

- FTP-сервер `kuga.cityhost.com.ua`, порт 21, только FTPS (явный TLS). SFTP/SSH — порт 22.
- В панели: Хостинг → Керування → FTP (и SSH) → Дозволені IP — добавить свой IP. Список нельзя отключить навсегда, можно добавить один адрес или подсеть до /16.
- Узнать корень сайта (Document root) в панели. Его можно поменять там же.
- Перед хостингом стоит nginx: статику он отдаёт сам и кэширует по списку расширений из панели (по умолчанию 7 дней). Убрать из этого списка `html`, `yml` и `json`, иначе правки фонда будут появляться с опозданием. `.htaccess` в проекте работает только для запросов, которые доходят до Apache.

Выкладка с разрешённого IP:

```bash
npm ci && npm run build && npm test
set -a; . ./.env; set +a
lftp -u "$LOGIN,$PASSWORD" -e "set ftp:ssl-force true; mirror -R --delete --verbose dist/ <корень сайта>/; quit" "$FTP"
```

`--delete` удаляет на сервере файлы, которых нет в `dist/`. Перед первым запуском посмотреть, что лежит в корне сайта, и ничего чужого там не держать.

## 6. Автопубликация после сохранения в админке

Схема «хостинг сам забирает сборку»:

1. GitHub Actions на каждый пуш в `main`: `npm ci`, `npm run build`, `npm test`. Затем содержимое `dist/` публикуется отдельным коммитом в ветку `deploy` (только сборка, без истории).
2. Тот же workflow делает `POST https://<домен>/deploy-hook.php` с заголовком `X-Deploy-Token` (секрет `DEPLOY_TOKEN` в репозитории). HTTPS к сайту белым списком не закрыт.
3. `deploy-hook.php` на хостинге сверяет токен через `hash_equals` с файлом вне корня сайта и скачивает `https://codeload.github.com/<владелец>/together-with-you/zip/refs/heads/deploy` (репозиторий публичный, токен не нужен). Затем распаковывает архив в новую папку рядом с корнем и подменяет корень. Сам скрипт лежит в `public/`, поэтому он есть в каждой сборке и переживает подмену.
4. Запасной путь: cron в панели Cityhost каждые 10 минут запускает тот же скрипт в режиме проверки. Скрипт сравнивает SHA ветки `deploy` (через `api.github.com`) с выложенным и при расхождении обновляет сайт.

Перед написанием скрипта проверить на хостинге (через временный PHP-файл): разрешены ли исходящие HTTPS-запросы (`curl` или `allow_url_fopen`), есть ли `ZipArchive`, хватает ли `max_execution_time` на распаковку ~30 МБ. Если исходящие запросы закрыты, остаётся выкладка вручную (раздел 5) или переезд на хостинг с git-деплоем.

Пока автопубликация не настроена, после правок фонда сайт выкладывает разработчик по разделу 5.

## 7. Домен

Когда фонд купит домен: подключить его в Cityhost, выпустить SSL (Let's Encrypt в панели), обновить `site` в `astro.config.mjs`, `site_url` в `config.yml`, `ALLOWED_DOMAINS` в Worker и Homepage URL в OAuth App.

## 8. Проверка на проде

- Вход в `/admin` с аккаунта редактора (Write, не Admin). Сохранение правки появляется на сайте за 1–2 минуты.
- `curl -I https://<домен>/admin/` отдаёт `X-Robots-Tag: noindex`. Если заголовка нет (страницу отдал nginx мимо `.htaccess`), остаётся `<meta name="robots" content="noindex">` в самой странице. Этого достаточно, но стоит отметить в списке доступов.
- `curl -I` на любой файл из `/_astro/` отдаёт `immutable` или долгий `max-age`.
- `curl -I https://<домен>/` не отдаёт кэш на дни (`Cache-Control: no-cache` или короткий `max-age`).
- Составлен список: что где лежит и у кого какой доступ (GitHub, Cloudflare, Cityhost, домен, почта).
