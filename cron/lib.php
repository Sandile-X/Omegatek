<?php
/**
 * Shared helpers for the scheduled jobs in /cron (run by cPanel cron, never over the web).
 *
 *   weekly-blog-draft.php  writes one blog post a week as a DRAFT and emails the owner
 *   email-new-posts.php    emails newly published posts to newsletter subscribers
 */
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../config/secure-config.php';
require_once __DIR__ . '/../config/email-template.php';

const SITE_URL    = 'https://omegateksolutions.co.za';
const OWNER_EMAIL = 'sales@omegateksolutions.co.za';
const BROWSER_UA  = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

function out(string $msg): void
{
    echo '[' . date('Y-m-d H:i:s') . '] ' . $msg . PHP_EOL;
}

/** Supabase REST call with the service key. Returns [httpCode, decodedBody]. */
function sb(string $method, string $table, array $query = [], ?array $body = null): array
{
    $url = SUPABASE_URL . '/rest/v1/' . $table . ($query ? '?' . http_build_query($query) : '');
    $ch = curl_init($url);
    $headers = [
        'apikey: ' . SUPABASE_SERVICE_KEY,
        'Authorization: Bearer ' . SUPABASE_SERVICE_KEY,
        'Content-Type: application/json',
        'Prefer: return=representation',
    ];
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_TIMEOUT        => 30,
    ]);
    if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    $raw  = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return [$code, json_decode((string) $raw, true)];
}

function send_mail(string $to, string $subject, string $html): bool
{
    $headers  = "From: Omegatek Solutions <noreply@omegateksolutions.co.za>\r\n";
    $headers .= "Reply-To: " . OWNER_EMAIL . "\r\n";
    $headers .= "MIME-Version: 1.0\r\n";
    $headers .= "Content-Type: text/html; charset=UTF-8\r\n";
    $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    return @mail($to, $encodedSubject, $html, $headers);
}

/** Ask the OpenRouter model for a reply. Returns the text or throws. */
function ai_complete(string $system, string $user, int $maxTokens = 6000): string
{
    if (!OPENROUTER_API_KEY) throw new RuntimeException('OPENROUTER_API_KEY is not set in the server .env');
    $model = env('BLOG_MODEL', OPENROUTER_DEFAULT_MODEL);
    $ch = curl_init(OPENROUTER_API_URL);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_TIMEOUT        => 180,
        CURLOPT_HTTPHEADER     => [
            'Authorization: Bearer ' . OPENROUTER_API_KEY,
            'Content-Type: application/json',
            'HTTP-Referer: ' . SITE_URL,
            'X-Title: Omegatek weekly blog',
        ],
        CURLOPT_POSTFIELDS => json_encode([
            'model'       => $model,
            'temperature' => 0.6,
            'max_tokens'  => $maxTokens,
            'messages'    => [
                ['role' => 'system', 'content' => $system],
                ['role' => 'user', 'content' => $user],
            ],
        ]),
    ]);
    $raw  = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $data = json_decode((string) $raw, true);
    $text = $data['choices'][0]['message']['content'] ?? '';
    if ($code >= 300 || $text === '') {
        throw new RuntimeException("AI request failed (HTTP $code, model $model): " . substr((string) $raw, 0, 300));
    }
    return $text;
}

/** Same rule as postUrlSlug() in scripts/build.mjs. */
function post_url(string $slug): string
{
    return SITE_URL . '/blog/' . preg_replace(['/^blog-post-/', '/-\d{13}$/'], '', $slug);
}

function url_is_live(string $url): bool
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_NOBODY => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_USERAGENT => BROWSER_UA, CURLOPT_FOLLOWLOCATION => true]);
    curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return $code === 200;
}

function u_len(string $s): int
{
    return function_exists('mb_strlen') ? mb_strlen($s) : (int) preg_match_all('/./us', $s);
}

function u_upper(string $s): string
{
    return function_exists('mb_strtoupper') ? mb_strtoupper($s) : strtoupper($s);
}

function xml(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_XML1, 'UTF-8');
}

/** Split a title into lines of about $width characters. */
function wrap_lines(string $text, int $width, int $maxLines): array
{
    $lines = [];
    $line = '';
    foreach (preg_split('/\s+/', trim($text)) as $word) {
        $try = $line === '' ? $word : "$line $word";
        if (u_len($try) > $width && $line !== '') {
            $lines[] = $line;
            $line = $word;
        } else {
            $line = $try;
        }
    }
    if ($line !== '') $lines[] = $line;
    if (count($lines) > $maxLines) {
        $lines = array_slice($lines, 0, $maxLines);
        $lines[$maxLines - 1] = rtrim($lines[$maxLines - 1], ' ,.:;') . '…';
    }
    return $lines;
}

/**
 * Branded 1200x630 cover as SVG (no image library needed on the server).
 * Saved to images2/blog/auto/<slug>.svg; returns the path stored in Supabase.
 */
function make_cover(string $slug, string $title, string $category, string $iconName): string
{
    static $icons = null;
    $icons ??= json_decode((string) file_get_contents(__DIR__ . '/icons.json'), true) ?: [];
    $icon = $icons[$iconName] ?? $icons['bolt'] ?? null;

    $lines = wrap_lines($title, 20, 99);
    $size  = 62;
    if (count($lines) > 3) {
        $lines = wrap_lines($title, 25, 4);
        $size  = 50;
    }
    $lineH = (int) round($size * 1.12);
    $y0    = 315 - (int) ((count($lines) - 1) * $lineH / 2) + 10;
    $text  = '';
    foreach ($lines as $i => $l) {
        $text .= '<text x="80" y="' . ($y0 + $i * $lineH) . '" class="t">' . xml($l) . '</text>';
    }

    $iconSvg = '';
    if ($icon) {
        [, , $vw, $vh] = array_map('floatval', explode(' ', $icon['viewBox']));
        $scale = 110 / max($vw, $vh);
        $tx = 1030 - ($vw * $scale) / 2;
        $ty = 315 - ($vh * $scale) / 2;
        $iconSvg = '<circle cx="1030" cy="315" r="112" fill="url(#ring)" opacity="0.95"/>'
            . '<circle cx="1030" cy="315" r="112" fill="none" stroke="#e7b6ff" stroke-opacity="0.35" stroke-width="2"/>'
            . '<g transform="translate(' . round($tx, 1) . ' ' . round($ty, 1) . ') scale(' . round($scale, 4) . ')"><path fill="#ffffff" d="' . xml($icon['d']) . '"/></g>';
    }

    $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">'
        . '<defs>'
        . '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14091f"/><stop offset="0.55" stop-color="#2a0b45"/><stop offset="1" stop-color="#5b0a86"/></linearGradient>'
        . '<radialGradient id="glow" cx="0.82" cy="0.3" r="0.6"><stop offset="0" stop-color="#b30ce6" stop-opacity="0.55"/><stop offset="1" stop-color="#b30ce6" stop-opacity="0"/></radialGradient>'
        . '<linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c13cf0"/><stop offset="1" stop-color="#6d0fa8"/></linearGradient>'
        . '<style>.t{font:800 ' . $size . 'px "Montserrat","Segoe UI","Helvetica Neue",Arial,sans-serif;fill:#fff;letter-spacing:-0.5px}'
        . '.p{font:700 22px "Montserrat","Segoe UI",Arial,sans-serif;fill:#14091f;letter-spacing:1.5px}'
        . '.b{font:700 24px "Montserrat","Segoe UI",Arial,sans-serif;fill:#fff;letter-spacing:2px}'
        . '.u{font:500 22px "Montserrat","Segoe UI",Arial,sans-serif;fill:#e7b6ff}</style>'
        . '</defs>'
        . '<rect width="1200" height="630" fill="url(#bg)"/><rect width="1200" height="630" fill="url(#glow)"/>'
        . '<rect x="80" y="70" rx="22" ry="22" width="' . (40 + 15 * u_len($category)) . '" height="44" fill="#ffa502"/>'
        . '<text x="100" y="100" class="p">' . xml(u_upper($category)) . '</text>'
        . $text
        . '<rect x="80" y="530" width="64" height="5" rx="2" fill="#b30ce6"/>'
        . '<text x="80" y="575" class="b">OMEGATEK SOLUTIONS</text>'
        . '<text x="420" y="575" class="u">omegateksolutions.co.za</text>'
        . $iconSvg
        . '</svg>';

    $dir = __DIR__ . '/../images2/blog/auto';
    if (!is_dir($dir)) mkdir($dir, 0755, true);
    $safe = preg_replace('/[^a-z0-9-]/', '', strtolower($slug));
    file_put_contents("$dir/$safe.svg", $svg);
    return "images2/blog/auto/$safe.svg";
}
