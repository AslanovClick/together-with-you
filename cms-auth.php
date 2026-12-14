<?php
// Sign-in window of the admin: the fund's editor types a password instead of using a GitHub account.
// Sveltia CMS opens this page in a popup (backend.base_url + auth_endpoint in admin/config.yml).
// After the right password the page hands the admin a GitHub token, using the same messages
// as Netlify-style OAuth servers: "authorizing:github", then "authorization:github:success:{...}".
//
// Settings live in .deploy/config.php next to this file (uploaded by FTP, never committed):
//   'cms_password_hash' => password_hash('<password>', PASSWORD_DEFAULT),
//   'cms_token'         => '<GitHub token: this repository only, Contents read and write>',
//
// Five wrong passwords within 15 minutes lock the visitor's address out for the rest of that window.
// Runs on the hosting's PHP 8.0.
declare(strict_types=1);

const MAX_FAILURES = 5;
const WINDOW = 15 * 60;

$work = __DIR__ . '/.deploy';
$nonce = base64_encode(random_bytes(16));

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex');
header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-$nonce'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");

function e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
}

function page(int $status, string $body, string $script = ''): void
{
    global $nonce;
    http_response_code($status);
    $js = $script === '' ? '' : '<script nonce="' . e($nonce) . "\">\n$script\n</script>";
    echo <<<HTML
<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Вхід в адмінку · Спільно з тобою</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;
    background: #f8f7f4; color: #1c2650; font: 17px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif; }
  main { width: 100%; max-width: 380px; padding: 32px; border-radius: 24px; background: #fff;
    box-shadow: 0 2px 4px rgb(13 47 156 / .03), 0 16px 32px -12px rgb(13 47 156 / .08), 0 40px 80px -32px rgb(13 47 156 / .16); }
  h1 { margin: 0 0 4px; font-size: 1.375rem; color: #0d2f9c; }
  p { margin: 0 0 20px; color: #5b6488; }
  label { display: block; margin-bottom: 8px; font-weight: 700; }
  input { width: 100%; padding: 14px 16px; border: 1.5px solid rgb(13 47 156 / .2); border-radius: 14px; font: inherit; }
  input:focus-visible { outline: 3px solid #4263f5; outline-offset: 2px; border-color: transparent; }
  button { width: 100%; margin-top: 16px; padding: 14px; border: 0; border-radius: 999px; background: #4263f5; color: #fff;
    font: inherit; font-weight: 800; cursor: pointer; transition: transform .25s, box-shadow .25s; }
  button:is(:hover, :focus-visible) { transform: translateY(-2px); box-shadow: 0 10px 24px -10px rgb(66 99 245 / .45); }
  button:focus-visible { outline: 3px solid #4263f5; outline-offset: 3px; }
  .error { margin: 0 0 16px; padding: 12px 14px; border-radius: 12px; background: #fff0f0; color: #b3261e; font-weight: 600; }
</style>
</head>
<body>
<main>
$body
</main>
$js
</body>
</html>
HTML;
    exit;
}

function form(int $status = 200, string $error = ''): void
{
    $message = $error === '' ? '' : '<p class="error" role="alert">' . e($error) . '</p>';
    page($status, <<<HTML
<h1>Вхід в адмінку</h1>
<p>Спільно з тобою</p>
$message
<form method="post">
  <label for="password">Пароль</label>
  <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
  <button type="submit">Увійти</button>
</form>
HTML);
}

/** Runs $change on the failure log under a lock and returns what it returns. */
function with_failures(callable $change)
{
    global $work;
    $handle = fopen("$work/cms-attempts.json", 'c+');
    if ($handle === false) {
        page(500, '<h1>Помилка сервера</h1><p>Не вдалося перевірити спроби входу. Напишіть розробнику.</p>');
    }
    flock($handle, LOCK_EX);
    $log = json_decode((string) stream_get_contents($handle), true);
    $log = is_array($log) ? $log : [];
    $now = time();
    foreach ($log as $ip => $times) { // forget what is older than the window
        $log[$ip] = array_values(array_filter((array) $times, fn ($t) => is_int($t) && $t > $now - WINDOW));
        if ($log[$ip] === []) {
            unset($log[$ip]);
        }
    }
    $result = $change($log, $now);
    ftruncate($handle, 0);
    rewind($handle);
    fwrite($handle, json_encode($log));
    flock($handle, LOCK_UN);
    fclose($handle);
    return $result;
}

$config = is_file("$work/config.php") ? require "$work/config.php" : null;
if (!is_array($config) || empty($config['cms_password_hash']) || empty($config['cms_token'])) {
    page(500, '<h1>Вхід не налаштовано</h1><p>Напишіть розробнику.</p>');
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    form();
}

$ip = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
$password = $_POST['password'] ?? '';
$password = is_string($password) ? $password : '';

$outcome = with_failures(function (array &$log, int $now) use ($ip, $password, $config) {
    $failures = $log[$ip] ?? [];
    if (count($failures) >= MAX_FAILURES) {
        return ['locked', (int) ceil((min($failures) + WINDOW - $now) / 60)];
    }
    if (password_verify($password, (string) $config['cms_password_hash'])) {
        unset($log[$ip]);
        return ['ok', 0];
    }
    $log[$ip] = [...$failures, $now];
    return ['wrong', MAX_FAILURES - count($log[$ip])];
});

if ($outcome[0] === 'locked') {
    form(429, "Забагато спроб. Спробуйте ще раз через {$outcome[1]} хв.");
}
if ($outcome[0] === 'wrong') {
    form(401, $outcome[1] > 0 ? "Невірний пароль. Залишилось спроб: {$outcome[1]}." : 'Невірний пароль. Вхід тимчасово заблоковано на 15 хвилин.');
}

// Signed in: hand the token to the admin window that opened this popup, and only to it
$message = 'authorization:github:success:' . json_encode(['provider' => 'github', 'token' => (string) $config['cms_token']]);
$messageJs = json_encode($message, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE);
page(200, '<h1>Вхід виконано</h1><p id="status">Повертаємось до адмінки…</p>', <<<JS
(() => {
  const origin = location.origin;
  const status = document.getElementById('status');
  if (!window.opener) {
    status.textContent = 'Це вікно треба відкривати з адмінки: кнопка «Войти через GitHub» на сторінці /admin/.';
    return;
  }
  window.addEventListener('message', (event) => {
    if (event.origin === origin && event.source === window.opener && event.data === 'authorizing:github') {
      window.opener.postMessage($messageJs, origin);
    }
  });
  window.opener.postMessage('authorizing:github', origin);
})();
JS);
