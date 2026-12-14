# Деплой и вход в админку

Пошаговая инструкция для разработчика: как выложить сайт на Cityhost и включить вход в админку. Делается один раз. Ежедневная работа фонда описана в `docs/admin-guide.md`.

## Что как устроено

- Сайт статический: `npm run build` собирает `dist/`, его содержимое лежит в корне сайта на хостинге.
- Фонд правит контент в `/admin` (Sveltia CMS). Каждое сохранение — коммит в ветку `main` на GitHub от имени редактора.
- Вход в админку идёт через GitHub. Для OAuth нужен маленький сервер, это Cloudflare Worker `sveltia-cms-auth` (бесплатный тариф).
- После коммита GitHub Actions собирает сайт, а хостинг сам забирает готовую сборку (раздел 6): FTP и SSH на Cityhost открыты только для IP из белого списка.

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
- `ALLOWED_DOMAINS` — домен сайта, `spilnoztobou.com, *.spilnoztobou.com`.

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

## 5. Cityhost: выкладка вручную

- FTP-сервер `kuga.cityhost.com.ua`, порт 21, только FTPS (явный TLS). SFTP/SSH — порт 22. Логин сразу попадает в корень сайта (`/var/www/<аккаунт>/www/spilnoztobou.com`).
- В панели: Хостинг → Керування → FTP (и SSH) → Дозволені IP — добавить свой IP. Список нельзя отключить навсегда, можно добавить один адрес или подсеть до /16.
- Перед хостингом стоит nginx. Статику (css, js, картинки, pdf, svg) он отдаёт сам с `max-age` 30 дней, мимо `.htaccess`. Главная страница идёт через Apache и отдаётся с `no-cache`, поэтому правки видны сразу. Файлам сборки в `/_astro/` долгий кэш не мешает: в их именах есть хэш. А PDF, заменённый файлом с тем же именем, посетители могут видеть старым до месяца.

Обычно вручную выкладывать не нужно, это делает автопубликация (раздел 6). Если нужно (например, хук сломан), выкладка с разрешённого IP одним `curl`:

```bash
npm ci && npm test && npm run build
set -a; . ./.env; set +a
(cd dist && find . -type f | sed 's|^\./||') | while read -r f; do
  printf 'upload-file = "dist/%s"\nurl = "ftp://%s/%s"\n' "$f" "$FTP" "$f"
done > upload.curl
curl -sS --ssl-reqd --ftp-create-dirs -u "$LOGIN:$PASSWORD" -K upload.curl -o /dev/null
```

Ошибки `426` и `close_notify` в конце передачи — особенность Cityhost, файлы при этом загружаются целиком. Этот способ не удаляет старые файлы, их убирает следующая автопубликация.

## 6. Автопубликация

GitHub не может выкладывать по FTP: адреса GitHub Actions не внести в белый список. Поэтому хостинг сам забирает сборку.

1. Workflow `.github/workflows/publish.yml` запускается на каждый пуш в `main` (каждое сохранение в админке — такой пуш) и вручную: Actions → Publish → Run workflow. Он ставит зависимости, гоняет тесты, собирает сайт и кладёт `dist/` коммитом в ветку `deploy` поверх прошлой сборки, так что уходят только изменённые файлы. Если сборка не изменилась, нового коммита нет.
2. Затем workflow делает `POST https://spilnoztobou.com/deploy-hook.php` с заголовком `X-Deploy-Token` и полем `sha` (коммит в `deploy`).
3. `public/deploy-hook.php` есть в каждой сборке, поэтому лежит в корне сайта и обновляется вместе с ним. Он проверяет токен, скачивает архив этого коммита с `codeload.github.com` (репозиторий публичный), проверяет, что в архиве есть `index.html` и сам хук, и подменяет файлы по одному. Если перенос сорвался, всё возвращается обратно. Папки `.deploy` и `.well-known` (проверка SSL-сертификата) не трогаются.

На хостинге подмена занимает 1–2 секунды, весь workflow — около двух минут.

### Настройка (один раз)

- На хостинге файл `/.deploy/config.php` (загружается по FTP, в git его нет):
  ```php
  <?php return ['token' => '<DEPLOY_TOKEN>', 'archive' => 'https://codeload.github.com/<владелец>/together-with-you/zip/%s'];
  ```
  Токен лежит в `.env` как `DEPLOY_TOKEN`. Новый токен: `openssl rand -hex 32`, затем обновить и `config.php`, и секрет на GitHub.
- На GitHub: Settings → Secrets and variables → Actions → New repository secret, имя `DEPLOY_TOKEN`, то же значение.
- После переноса репозитория к фонду поправить `archive` в `config.php`. При смене домена — `HOOK_URL` в workflow.

### Если что-то пошло не так

- Упавший запуск виден во вкладке Actions, GitHub шлёт письмо. Повторить: открыть запуск → Re-run jobs.
- Ответы хука: 200 `ok` или `already live`; 403 — неверный токен; 400 — неверный `sha`; 502 — не скачался архив; 422 — архив не похож на сайт; 500 — нет `config.php` или не удалось перенести файлы (прежний сайт восстановлен).
- Вызвать хук вручную: `curl -X POST -H "X-Deploy-Token: $DEPLOY_TOKEN" --data "sha=<коммит в deploy>" https://spilnoztobou.com/deploy-hook.php`.
- Cityhost закрывает часть адресов (например `/admin/`) капчей от ботов. Если хук начнёт отвечать на запросы GitHub страницей с капчей (код 423), отключить для него защиту в панели.

## 7. Домен

Домен `spilnoztobou.com` подключён к Cityhost, сертификат Let's Encrypt выпущен в панели (Хостинг → Керування → SSL), `http` перенаправляется на `https`. При смене домена: SSL в панели, `site` в `astro.config.mjs`, `site_url` в `config.yml`, `ALLOWED_DOMAINS` в Worker, Homepage URL в OAuth App, `HOOK_URL` в workflow.

## 8. Проверка на проде

- Вход в `/admin` с аккаунта редактора (Write, не Admin). Сохранение правки появляется на сайте за 1–2 минуты.
- `curl -I https://<домен>/admin/` отдаёт `X-Robots-Tag: noindex`. Если заголовка нет (страницу отдал nginx мимо `.htaccess`), остаётся `<meta name="robots" content="noindex">` в самой странице. Этого достаточно, но стоит отметить в списке доступов.
- `curl -I` на любой файл из `/_astro/` отдаёт `immutable` или долгий `max-age`.
- `curl -I https://<домен>/` не отдаёт кэш на дни (`Cache-Control: no-cache` или короткий `max-age`).
- Составлен список: что где лежит и у кого какой доступ (GitHub, Cloudflare, Cityhost, домен, почта).
