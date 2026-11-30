<?php
/**
 * First-party, cookieless visit log.
 *
 * Receives a small beacon from js/lib/visits.js and appends one line per page
 * view / tool use to admin/visit_data/YYYY-MM-DD.jsonl (directory is blocked
 * from the web in .htaccess).
 *
 * Privacy (POPIA): no cookies, no IP addresses stored. A visitor is counted
 * with a one-way hash of (daily secret salt + IP + user agent) that changes
 * every day, so visits cannot be linked across days or back to a person.
 */
declare(strict_types=1);

header('Content-Type: application/json');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit;
}

$ua = substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 400);
if ($ua === '' || preg_match('/bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|curl|wget|python|monitor/i', $ua)) {
    http_response_code(204);
    exit;
}

$raw = file_get_contents('php://input', false, null, 0, 2048) ?: '';
$in = json_decode($raw, true);
if (!is_array($in)) {
    http_response_code(400);
    exit;
}

$clean = static function ($value, int $max): string {
    $value = is_string($value) ? $value : '';
    $value = preg_replace('/[\x00-\x1F\x7F]/u', '', $value) ?? '';
    return substr($value, 0, $max);
};

$type = in_array($in['t'] ?? 'pv', ['pv', 'tool'], true) ? $in['t'] : 'pv';
$path = $clean($in['p'] ?? '', 200);
if ($path === '' || $path[0] !== '/' || str_starts_with($path, '/admin')) {
    http_response_code(204);
    exit;
}

// Referrer: keep only the host, and drop our own domain
$refHost = '';
if (!empty($in['r'])) {
    $refHost = strtolower((string)parse_url($clean($in['r'], 300), PHP_URL_HOST));
    $refHost = preg_replace('/^www\./', '', $refHost) ?? '';
    if (str_ends_with($refHost, 'omegateksolutions.co.za') || $refHost === 'localhost') {
        $refHost = '';
    }
}

$device = preg_match('/iPad|Tablet/i', $ua) ? 'tablet' : (preg_match('/Mobi|Android|iPhone/i', $ua) ? 'mobile' : 'desktop');
$browser = match (true) {
    (bool)preg_match('/Edg\//', $ua) => 'Edge',
    (bool)preg_match('/OPR\/|Opera/', $ua) => 'Opera',
    (bool)preg_match('/SamsungBrowser/', $ua) => 'Samsung',
    (bool)preg_match('/Chrome\//', $ua) => 'Chrome',
    (bool)preg_match('/Firefox\//', $ua) => 'Firefox',
    (bool)preg_match('/Safari\//', $ua) => 'Safari',
    default => 'Other',
};

$dataDir = __DIR__ . '/../admin/visit_data';
if (!is_dir($dataDir) && !mkdir($dataDir, 0750, true) && !is_dir($dataDir)) {
    http_response_code(500);
    exit;
}

// Daily rotating salt, never exposed
$day = gmdate('Y-m-d');
$saltFile = $dataDir . '/.salt-' . $day;
if (!is_file($saltFile)) {
    @file_put_contents($saltFile, bin2hex(random_bytes(16)), LOCK_EX);
    foreach (glob($dataDir . '/.salt-*') ?: [] as $old) {
        if ($old !== $saltFile) {
            @unlink($old);
        }
    }
}
$salt = (string)@file_get_contents($saltFile);
$ip = (string)($_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? '');
$visitor = substr(hash('sha256', $salt . '|' . $ip . '|' . $ua), 0, 16);

$entry = [
    'ts' => time(),
    't' => $type,
    'p' => $path,
    'v' => $visitor,
    'r' => $refHost,
    'd' => $device,
    'b' => $browser,
    'c' => preg_match('/^[A-Z]{2}$/', (string)($_SERVER['HTTP_CF_IPCOUNTRY'] ?? '')) ? $_SERVER['HTTP_CF_IPCOUNTRY'] : '',
    'u' => $clean($in['u'] ?? '', 60),   // utm_source / campaign tag, if any
    'x' => $type === 'tool' ? $clean($in['x'] ?? '', 40) : '',
];

$fh = @fopen($dataDir . '/' . $day . '.jsonl', 'ab');
if ($fh) {
    if (flock($fh, LOCK_EX)) {
        fwrite($fh, json_encode($entry, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) . "\n");
        flock($fh, LOCK_UN);
    }
    fclose($fh);
}

http_response_code(204);
