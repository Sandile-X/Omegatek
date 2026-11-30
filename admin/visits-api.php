<?php
/**
 * Admin-only report over the first-party visit log (api/track.php).
 * GET ?days=30  →  totals, daily series, top pages/referrers/tools, devices.
 */
declare(strict_types=1);

header('Content-Type: application/json');
header('Cache-Control: no-store');

require_once __DIR__ . '/../config/admin-auth.php';
requireAdminAuth();

$days = max(1, min(365, (int)($_GET['days'] ?? 30)));
$dataDir = __DIR__ . '/visit_data';

$daily = [];
$pages = $refs = $tools = $devices = $browsers = $countries = $campaigns = [];
$allVisitors = [];
$totalViews = 0;

$top = static function (array $counts, int $n = 10): array {
    arsort($counts);
    $out = [];
    foreach (array_slice($counts, 0, $n, true) as $key => $count) {
        $out[] = ['name' => (string)$key, 'count' => $count];
    }
    return $out;
};

for ($i = $days - 1; $i >= 0; $i--) {
    $day = gmdate('Y-m-d', time() - $i * 86400);
    $views = 0;
    $visitors = [];
    $file = $dataDir . '/' . $day . '.jsonl';
    if (is_file($file)) {
        $fh = fopen($file, 'rb');
        while ($fh && ($line = fgets($fh)) !== false) {
            $e = json_decode($line, true);
            if (!is_array($e)) {
                continue;
            }
            if (($e['t'] ?? 'pv') === 'tool') {
                $name = $e['x'] ?: 'unknown';
                $tools[$name] = ($tools[$name] ?? 0) + 1;
                continue;
            }
            $views++;
            $visitors[$e['v']] = true;
            $allVisitors[$day . $e['v']] = true;
            $pages[$e['p']] = ($pages[$e['p']] ?? 0) + 1;
            $ref = $e['r'] !== '' ? $e['r'] : '(direct)';
            $refs[$ref] = ($refs[$ref] ?? 0) + 1;
            $devices[$e['d']] = ($devices[$e['d']] ?? 0) + 1;
            $browsers[$e['b']] = ($browsers[$e['b']] ?? 0) + 1;
            if (!empty($e['c'])) {
                $countries[$e['c']] = ($countries[$e['c']] ?? 0) + 1;
            }
            if (!empty($e['u'])) {
                $campaigns[$e['u']] = ($campaigns[$e['u']] ?? 0) + 1;
            }
        }
        if ($fh) {
            fclose($fh);
        }
    }
    $totalViews += $views;
    $daily[] = ['date' => $day, 'views' => $views, 'visitors' => count($visitors)];
}

echo json_encode([
    'success' => true,
    'days' => $days,
    'totals' => [
        'views' => $totalViews,
        'visitors' => count($allVisitors), // sum of daily uniques (hashes rotate daily by design)
        'toolUses' => array_sum($tools),
    ],
    'daily' => $daily,
    'pages' => $top($pages, 15),
    'referrers' => $top($refs, 10),
    'tools' => $top($tools, 15),
    'devices' => $top($devices, 5),
    'browsers' => $top($browsers, 6),
    'countries' => $top($countries, 8),
    'campaigns' => $top($campaigns, 8),
], JSON_UNESCAPED_SLASHES);
