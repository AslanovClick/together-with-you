<?php
// Autopublish hook. GitHub Actions (.github/workflows/publish.yml) builds the site, commits the build
// to the `deploy` branch and POSTs here with that commit id. This script downloads the commit's
// archive from GitHub and swaps it into the site folder.
//
// Secrets live in .deploy/config.php next to this file. It is uploaded once by FTP and never
// committed (docs/deploy.md):
//   <?php return ['token' => '...', 'archive' => 'https://codeload.github.com/OWNER/REPO/zip/%s'];
//
// Runs on the hosting's PHP 8.0, so nothing newer than 8.0 is used here.
declare(strict_types=1);

// Folders a swap never touches: our own work folder and the certificate checks of the hosting
const KEEP = ['.deploy', '.well-known'];

$root = __DIR__;
$work = $root . '/.deploy';

function reply(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), "\n";
    exit;
}

// Best effort: whatever cannot be removed now is cleared by the next run
function remove_tree(string $path): void
{
    if (is_link($path) || is_file($path)) {
        @unlink($path);
        return;
    }
    if (!is_dir($path)) {
        return;
    }
    foreach (array_diff(scandir($path), ['.', '..']) as $name) {
        remove_tree("$path/$name");
    }
    @rmdir($path);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    reply(405, ['error' => 'POST only']);
}

$config = is_file("$work/config.php") ? require "$work/config.php" : null;
if (!is_array($config) || empty($config['token']) || empty($config['archive'])) {
    reply(500, ['error' => 'The hook is not configured']);
}

$token = $_SERVER['HTTP_X_DEPLOY_TOKEN'] ?? '';
if (!is_string($token) || !hash_equals((string) $config['token'], $token)) {
    reply(403, ['error' => 'Wrong token']);
}

$sha = $_POST['sha'] ?? '';
if (!is_string($sha) || !preg_match('/^[0-9a-f]{40}$/', $sha)) {
    reply(400, ['error' => 'sha must be a 40-character commit id']);
}

@set_time_limit(300);
ignore_user_abort(true); // a dropped connection must not stop a swap halfway

if (!is_file("$work/.htaccess")) {
    file_put_contents("$work/.htaccess", "Require all denied\n");
}
$lock = fopen("$work/lock", 'c');
if ($lock === false || !flock($lock, LOCK_EX)) {
    reply(500, ['error' => 'Cannot take the deploy lock']);
}

$deployed = "$work/deployed.txt";
if (is_file($deployed) && trim((string) file_get_contents($deployed)) === $sha) {
    reply(200, ['ok' => true, 'sha' => $sha, 'note' => 'already live']);
}

// Leftovers of a run that died midway. Only our own temp names: other server files live here too.
foreach (scandir($work) as $name) {
    if (preg_match('/^\d{8}-\d{6}-[0-9a-f]{7}/', $name)) {
        remove_tree("$work/$name");
    }
}

$stamp = date('Ymd-His') . '-' . substr($sha, 0, 7);
$zipPath = "$work/$stamp.zip";
$unpacked = "$work/$stamp";
$old = "$work/$stamp-old";

// 1. Download the build
$out = fopen($zipPath, 'wb');
$ch = curl_init(sprintf((string) $config['archive'], $sha));
curl_setopt_array($ch, [
    CURLOPT_FILE => $out,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_FAILONERROR => true,
    CURLOPT_CONNECTTIMEOUT => 20,
    CURLOPT_TIMEOUT => 180,
]);
$downloaded = curl_exec($ch);
$error = curl_error($ch);
unset($ch);
fclose($out);
if ($downloaded !== true) {
    remove_tree($zipPath);
    reply(502, ['error' => "Download failed: $error"]);
}

// 2. Unpack and check that it is the site. GitHub puts everything under one top folder.
$zip = new ZipArchive();
$opened = $zip->open($zipPath) === true;
$extracted = $opened && $zip->extractTo($unpacked);
if ($opened) {
    $zip->close();
}
remove_tree($zipPath);
if (!$extracted) {
    remove_tree($unpacked);
    reply(422, ['error' => 'The archive is broken']);
}
$top = array_values(array_diff(scandir($unpacked), ['.', '..']));
$site = count($top) === 1 && is_dir("$unpacked/{$top[0]}") ? "$unpacked/{$top[0]}" : $unpacked;
foreach (['index.html', 'deploy-hook.php'] as $required) {
    if (!is_file("$site/$required")) {
        remove_tree($unpacked);
        reply(422, ['error' => "The archive has no $required"]);
    }
}

// 3. Swap entry by entry, so the live site is never missing more than one entry at a time.
//    Anything that fails is moved back.
mkdir($old);
$moves = [];
$move = function (string $from, string $to) use (&$moves): void {
    if (!rename($from, $to)) {
        throw new RuntimeException("Cannot move $from");
    }
    $moves[] = [$from, $to];
};
$incoming = array_values(array_diff(scandir($site), ['.', '..'], KEEP));
try {
    foreach ($incoming as $name) {
        if (file_exists("$root/$name") || is_link("$root/$name")) {
            $move("$root/$name", "$old/$name");
        }
        $move("$site/$name", "$root/$name");
    }
    foreach (array_diff(scandir($root), ['.', '..'], $incoming, KEEP) as $name) {
        $move("$root/$name", "$old/$name");
    }
} catch (RuntimeException $e) {
    foreach (array_reverse($moves) as [$from, $to]) {
        @rename($to, $from);
    }
    reply(500, ['error' => $e->getMessage() . '; the previous site was restored']);
}

file_put_contents($deployed, $sha);
remove_tree($old);
remove_tree($unpacked);
reply(200, ['ok' => true, 'sha' => $sha, 'entries' => count($incoming)]);
