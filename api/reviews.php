<?php
/**
 * Customer reviews — public endpoint.
 *
 *   GET  /api/reviews.php            approved reviews (newest first) + summary
 *   POST /api/reviews.php  (JSON)    submit a review; it waits for approval in
 *                                    the admin dashboard before it is shown
 *
 * Storage: admin/review_data/reviews.json (web-blocked in .htaccess).
 * Privacy: the reviewer's email is optional, never shown publicly, and is only
 * kept so Omegatek can reply. No IP address is stored.
 */
declare(strict_types=1);

header('Content-Type: application/json');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

require_once __DIR__ . '/../config/rate-limit.php';

const REVIEW_FILE = __DIR__ . '/../admin/review_data/reviews.json';
const SERVICES = ['repair' => 'Device repair', 'software' => 'Business software', 'web' => 'Website / app', 'audio' => 'Audio plugin', 'tools' => 'Free tools', 'other' => 'Other'];

function reviews_load(): array
{
    if (!is_file(REVIEW_FILE)) return [];
    $data = json_decode((string)file_get_contents(REVIEW_FILE), true);
    return is_array($data) ? $data : [];
}

function reply(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $approved = array_values(array_filter(reviews_load(), static fn ($r) => ($r['status'] ?? '') === 'approved'));
    usort($approved, static fn ($a, $b) => strcmp($b['created'] ?? '', $a['created'] ?? ''));
    $public = array_map(static fn ($r) => [
        'id' => $r['id'],
        'name' => $r['name'],
        'location' => $r['location'] ?? '',
        'rating' => (int)$r['rating'],
        'service' => SERVICES[$r['service'] ?? 'other'] ?? 'Other',
        'text' => $r['text'],
        'reply' => $r['reply'] ?? '',
        'date' => substr($r['created'] ?? '', 0, 10),
    ], array_slice($approved, 0, 100));
    $count = count($approved);
    $avg = $count ? round(array_sum(array_map(static fn ($r) => (int)$r['rating'], $approved)) / $count, 1) : 0;
    header('Cache-Control: public, max-age=300');
    reply(200, ['success' => true, 'count' => $count, 'average' => $avg, 'reviews' => $public]);
}

if ($method !== 'POST') reply(405, ['success' => false, 'message' => 'Method not allowed']);

rate_limit('review_submit', 3, 3600);

$in = json_decode(file_get_contents('php://input', false, null, 0, 8192) ?: '', true);
if (!is_array($in)) reply(400, ['success' => false, 'message' => 'Invalid request']);

// Honeypot: real people never fill this hidden field.
if (!empty($in['website'])) reply(200, ['success' => true]);

$clean = static function ($value, int $max): string {
    $value = is_string($value) ? trim($value) : '';
    $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $value) ?? '';
    $value = preg_replace('/\s{3,}/u', "\n\n", $value) ?? '';
    return function_exists('mb_substr') ? mb_substr($value, 0, $max) : substr($value, 0, $max);
};

$name = $clean($in['name'] ?? '', 60);
$location = $clean($in['location'] ?? '', 60);
$text = $clean($in['text'] ?? '', 1500);
$email = $clean($in['email'] ?? '', 120);
$rating = (int)($in['rating'] ?? 0);
$service = is_string($in['service'] ?? null) && isset(SERVICES[$in['service']]) ? $in['service'] : 'other';

if (strlen($name) < 2) reply(422, ['success' => false, 'message' => 'Please add your name.']);
if ($rating < 1 || $rating > 5) reply(422, ['success' => false, 'message' => 'Please choose a star rating.']);
if (strlen($text) < 15) reply(422, ['success' => false, 'message' => 'Please write a little more about your experience.']);
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) reply(422, ['success' => false, 'message' => 'That email address does not look right.']);
if (preg_match_all('#https?://#i', $text) > 1) reply(422, ['success' => false, 'message' => 'Please leave out links.']);
if (empty($in['consent'])) reply(422, ['success' => false, 'message' => 'Please tick the box to allow us to publish your review.']);

$dir = dirname(REVIEW_FILE);
if (!is_dir($dir)) @mkdir($dir, 0750, true);

$fh = fopen(REVIEW_FILE, 'c+');
if (!$fh) reply(500, ['success' => false, 'message' => 'Could not save your review. Please try again later.']);
flock($fh, LOCK_EX);
$existing = json_decode(stream_get_contents($fh) ?: '[]', true);
$existing = is_array($existing) ? $existing : [];
$existing[] = [
    'id' => bin2hex(random_bytes(8)),
    'name' => $name,
    'location' => $location,
    'email' => $email,
    'rating' => $rating,
    'service' => $service,
    'text' => $text,
    'status' => 'pending',
    'created' => gmdate('c'),
];
ftruncate($fh, 0);
rewind($fh);
fwrite($fh, json_encode($existing, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_INVALID_UTF8_SUBSTITUTE));
fflush($fh);
flock($fh, LOCK_UN);
fclose($fh);

reply(201, ['success' => true, 'message' => 'Thank you! Your review will appear once we have checked it (usually within a day).']);
