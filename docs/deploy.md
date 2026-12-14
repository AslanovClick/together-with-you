# Деплой и вход в админку

Пошаговая инструкция для разработчика: как выложить сайт на Cityhost и включить вход в админку. Делается один раз. Ежедневная работа фонда описана в `docs/admin-guide.md`.

## Что как устроено

- Сайт статический: `npm run build` собирает `dist/`, его содержимое лежит в корне сайта на хостинге.
- Фонд правит контент в `/admin` (Sveltia CMS). Каждое сохранение — коммит в ветку `main` на GitHub от имени владельца токена (раздел 2).
- Фонд входит по паролю, без своего аккаунта GitHub: кнопка «Войти через GitHub» открывает нашу страницу `/cms-auth.php` вместо GitHub. Разработчик может входить своим токеном («Войти с помощью токена доступа»).
- После коммита GitHub Actions собирает сайт, а хостинг сам забирает готовую сборку (раздел 6): FTP и SSH на Cityhost открыты только для IP из белого списка.

## 1. Аккаунты и доступы

- Репозиторий `AslanovClick/together-with-you` остаётся у агентства и должен быть публичным: хостинг скачивает сборку без токена (раздел 6).
- Cityhost: доступы FTP лежат в `.env` в корне проекта (`FTP`, `LOGIN`, `PASSWORD`). Там же секреты сервера: `DEPLOY_TOKEN`, `CMS_PASSWORD`, `CMS_GITHUB_TOKEN`. Файл в `.gitignore`, в репозиторий и в чаты его не класть.
- Фонд получает только адрес `https://spilnoztobou.com/admin` и пароль.

## 2. Вход в админку по паролю

`public/cms-auth.php` — окно входа. Sveltia открывает его по кнопке «Войти через GitHub», потому что в `public/admin/config.yml` указаны `base_url: https://spilnoztobou.com` и `auth_endpoint: cms-auth.php`. После верного пароля страница передаёт админке GitHub-токен тем же сообщением, что и обычный OAuth-сервер.

- Токен для фонда (`CMS_GITHUB_TOKEN`): fine-grained token на аккаунте `AslanovClick`, Only select repositories → `together-with-you`, Repository permissions → Contents: Read and write, максимальный срок. После входа токен лежит в браузере редактора, поэтому прав у него не больше, чем нужно админке.
- Пароль (`CMS_PASSWORD`) хранится на сервере только хэшем.
- Пять неверных паролей за 15 минут с одного IP блокируют вход с него до конца этих 15 минут. Снять блокировку досрочно: удалить `/.deploy/cms-attempts.json` по FTP.
- Сменить пароль или истёкший токен: поправить `.env` и заново загрузить `config.php` (раздел 3). Фонду остаётся войти с новым паролем.
- Все правки фонда — коммиты от имени владельца токена. Видно время правки, но не человека.

## 3. Файл настроек сервера

Секреты хука публикации и окна входа лежат в одном файле `/.deploy/config.php` на хостинге. В git его нет, публикация его не трогает. Собрать из `.env` и загрузить:

```bash
set -a; . ./.env; set +a
HASH=$(php -r 'echo password_hash(getenv("CMS_PASSWORD"), PASSWORD_DEFAULT);')
printf "<?php return [\n  'token' => '%s',\n  'archive' => 'https://codeload.github.com/AslanovClick/together-with-you/zip/%%s',\n  'cms_password_hash' => '%s',\n  'cms_token' => '%s',\n];\n" \
  "$DEPLOY_TOKEN" "$HASH" "$CMS_GITHUB_TOKEN" > config.php
curl -sS --ssl-reqd -u "$LOGIN:$PASSWORD" -T config.php "ftp://$FTP/.deploy/config.php"; rm config.php
```

## 4. Конфиг админки

`public/admin/config.yml`: `repo` — репозиторий, `branch: main`, `base_url` и `auth_endpoint` — окно входа (раздел 2). Тест `tests/admin-config.test.ts` проверяет эти значения.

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

- На хостинге ключи `token` (`DEPLOY_TOKEN` из `.env`) и `archive` в `/.deploy/config.php` (раздел 3). Новый токен: `openssl rand -hex 32`, затем обновить и `config.php`, и секрет на GitHub.
- На GitHub: Settings → Secrets and variables → Actions → New repository secret, имя `DEPLOY_TOKEN`, то же значение.
- При переносе репозитория поправить `archive` в `config.php`. При смене домена — `HOOK_URL` в workflow.

### Если что-то пошло не так

- Упавший запуск виден во вкладке Actions, GitHub шлёт письмо. Повторить: открыть запуск → Re-run jobs.
- Ответы хука: 200 `ok` или `already live`; 403 — неверный токен; 400 — неверный `sha`; 502 — не скачался архив; 422 — архив не похож на сайт; 500 — нет `config.php` или не удалось перенести файлы (прежний сайт восстановлен).
- Вызвать хук вручную: `curl -X POST -H "X-Deploy-Token: $DEPLOY_TOKEN" --data "sha=<коммит в deploy>" https://spilnoztobou.com/deploy-hook.php`.
- Cityhost закрывает часть адресов (например `/admin/`) капчей от ботов. Если хук начнёт отвечать на запросы GitHub страницей с капчей (код 423), отключить для него защиту в панели.

## 7. Домен

Домен `spilnoztobou.com` подключён к Cityhost, сертификат Let's Encrypt выпущен в панели (Хостинг → Керування → SSL), `http` перенаправляется на `https`. При смене домена: SSL в панели, `site` в `astro.config.mjs`, `base_url` в `public/admin/config.yml`, `HOOK_URL` в workflow.

## 8. Проверка на проде

- Вход в `/admin` по паролю фонда. Сохранение правки появляется на сайте за 1–2 минуты.
- `curl -I https://<домен>/admin/` отдаёт `X-Robots-Tag: noindex`. Если заголовка нет (страницу отдал nginx мимо `.htaccess`), остаётся `<meta name="robots" content="noindex">` в самой странице. Этого достаточно, но стоит отметить в списке доступов.
- `curl -I` на любой файл из `/_astro/` отдаёт `immutable` или долгий `max-age`.
- `curl -I https://<домен>/` не отдаёт кэш на дни (`Cache-Control: no-cache` или короткий `max-age`).
- Составлен список: что где лежит и у кого какой доступ (GitHub, Cloudflare, Cityhost, домен, почта).
