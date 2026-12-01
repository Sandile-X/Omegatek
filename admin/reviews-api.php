<?php
/**
 * Admin-only review moderation (api/reviews.php stores them).
 *   GET                         all reviews, newest first
 *   POST {id, action}           action: approve | reject | delete | reply (with "reply" text)
 */
declare(strict_types=1);

header('Content-Type: application/json');
header('Cache-Control: no-store');

require_once __DIR__ . '/../config/admin-auth.php';
requireAdminAuth();

$file = __DIR__ . '/review_data/reviews.json';

function out(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET') {
    $all = is_file($file) ? (json_decode((string)file_get_contents($file), true) ?: []) : [];
    usort($all, static fn ($a, $b) => strcmp($b['created'] ?? '', $a['created'] ?? ''));
    $pending = count(array_filter($all, static fn ($r) => ($r['status'] ?? '') === 'pending'));
    out(200, ['success' => true, 'pending' => $pending, 'reviews' => $all]);
}

$in = json_decode(file_get_contents('php://input') ?: '', true);
$id = is_array($in) ? (string)($in['id'] ?? '') : '';
$action = is_array($in) ? (string)($in['action'] ?? '') : '';
if (!preg_match('/^[a-f0-9]{16}$/', $id) || !in_array($action, ['approve', 'reject', 'delete', 'reply'], true)) {
    out(400, ['success' => false, 'message' => 'Invalid request']);
}
if (!is_file($file)) out(404, ['success' => false, 'message' => 'No reviews yet']);

$fh = fopen($file, 'c+');
flock($fh, LOCK_EX);
$all = json_decode(stream_get_contents($fh) ?: '[]', true) ?: [];
$found = false;
foreach ($all as $i => $review) {
    if (($review['id'] ?? '') !== $id) continue;
    $found = true;
    if ($action === 'delete') {
        unset($all[$i]);
    } elseif ($action === 'reply') {
        $all[$i]['reply'] = substr(trim((string)($in['reply'] ?? '')), 0, 1000);
    } else {
        $all[$i]['status'] = $action === 'approve' ? 'approved' : 'rejected';
        $all[$i]['moderated'] = gmdate('c');
    }
}
if ($found) {
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode(array_values($all), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
    fflush($fh);
}
flock($fh, LOCK_UN);
fclose($fh);

out($found ? 200 : 404, ['success' => $found]);
