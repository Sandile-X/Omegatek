<?php
/**
 * Newsletter Management Backend
 * Phase 3: Newsletter Management System
 */

// Suppress error display for clean JSON responses
ini_set('display_errors', 0);
error_reporting(E_ALL);

// CORS — public actions open to all; admin actions restricted to known origins
$_earlyAction    = $_GET['action'] ?? '';
$_publicActions  = ['subscribe', 'unsubscribe', 'get_subscribers_count'];
$_allowedOrigins = [
    'http://127.0.0.1:8000',
    'http://localhost:8000',
    'https://omegateksolutions.co.za',
    'https://www.omegateksolutions.co.za',
];
$_reqOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($_earlyAction, $_publicActions, true)) {
    header('Access-Control-Allow-Origin: *');
} elseif (!empty($_reqOrigin)) {
    if (in_array($_reqOrigin, $_allowedOrigins, true)) {
        header('Access-Control-Allow-Origin: ' . $_reqOrigin);
        header('Vary: Origin');
    } else {
        http_response_code(403);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'Origin not permitted']);
        exit;
    }
}
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

// Handle OPTIONS preflight request (browser sends this before POST)
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

session_start();

// Security headers
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('X-XSS-Protection: 1; mode=block');
header('Referrer-Policy: strict-origin-when-cross-origin');
header("Content-Security-Policy: default-src 'self' https:; script-src 'self' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; img-src 'self' data: https:;");

// Configuration
require_once __DIR__ . '/../config/secure-config.php';
require_once __DIR__ . '/../config/email-template.php';

// ── Supabase REST helpers (use service key → bypasses RLS) ────────────────

function sbGet(string $table, array $queryParams = [], string $jwt = ''): array {
    $url    = SUPABASE_URL . '/rest/v1/' . $table;
    if ($queryParams) $url .= '?' . http_build_query($queryParams);
    $bearer  = $jwt ?: SUPABASE_ANON_KEY;
    $apikey  = $bearer; // apikey must match the bearer for RLS bypass
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => [
            'apikey: '              . $apikey,
            'Authorization: Bearer ' . $bearer,
            'Accept: application/json',
        ],
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_TIMEOUT        => 10,
    ]);
    $body = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['code' => $code, 'data' => @json_decode($body, true)];
}

function sbInsert(string $table, array $data, string $jwt = ''): array {
    $bearer = $jwt ?: SUPABASE_ANON_KEY;
    $apikey = $bearer;
    $ch = curl_init(SUPABASE_URL . '/rest/v1/' . $table);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => json_encode($data),
        CURLOPT_HTTPHEADER     => [
            'apikey: '              . $apikey,
            'Authorization: Bearer ' . $bearer,
            'Content-Type: application/json',
            'Prefer: return=representation',
        ],
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_TIMEOUT        => 10,
    ]);
    $body = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['code' => $code, 'data' => @json_decode($body, true)];
}

function sbPatch(string $table, string $column, string $value, array $data, string $jwt = ''): array {
    $bearer = $jwt ?: SUPABASE_ANON_KEY;
    $apikey = $bearer;
    $url    = SUPABASE_URL . '/rest/v1/' . $table . '?' . urlencode($column) . '=eq.' . urlencode($value);
    $ch     = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST  => 'PATCH',
        CURLOPT_POSTFIELDS     => json_encode($data),
        CURLOPT_HTTPHEADER     => [
            'apikey: '              . $apikey,
            'Authorization: Bearer ' . $bearer,
            'Content-Type: application/json',
            'Prefer: return=minimal',
        ],
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_TIMEOUT        => 10,
    ]);
    $body = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['code' => $code];
}

// ── Rate limiter (keeps local file on server) ─────────────────────────────

function checkRateLimit(string $key, int $maxReq = 5, int $windowSec = 300): bool {
    $rateDir = __DIR__ . '/newsletter_data/rate_limits';
    if (!file_exists($rateDir)) @mkdir($rateDir, 0700, true);
    $file = $rateDir . '/' . md5($key) . '.json';
    $now  = time();
    $hits = file_exists($file) ? (@json_decode(file_get_contents($file), true) ?: []) : [];
    $hits = array_values(array_filter($hits, fn($t) => $now - $t < $windowSec));
    if (count($hits) >= $maxReq) return false;
    $hits[] = $now;
    file_put_contents($file, json_encode($hits));
    return true;
}

// ── Email sender ──────────────────────────────────────────────────────────

function sendEmail(string $to, string $subject, string $htmlBody): bool {
    $headers  = "From: Omegatek Solutions <noreply@omegateksolutions.co.za>\r\n";
    $headers .= "Reply-To: sales@omegateksolutions.co.za\r\n";
    $headers .= "MIME-Version: 1.0\r\n";
    $headers .= "Content-Type: text/html; charset=UTF-8\r\n";
    $headers .= "X-Mailer: PHP/" . phpversion();
    return @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $htmlBody, $headers);
}

// ── Auth guard for admin actions ──────────────────────────────────────────

function requireSupabaseAuth(): string {
    $headers    = getallheaders() ?: [];
    $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? '';
    if (preg_match('/Bearer\s+(.+)$/i', $authHeader, $m)) {
        $jwt = trim($m[1]);
        if (!empty($jwt)) {
            $ch = curl_init(SUPABASE_URL . '/auth/v1/user');
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_HTTPHEADER     => [
                    'Authorization: Bearer ' . $jwt,
                    'apikey: ' . SUPABASE_ANON_KEY,
                ],
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2,
                CURLOPT_TIMEOUT        => 5,
            ]);
            $resp = curl_exec($ch);
            curl_close($ch);
            if ($resp) {
                $user = @json_decode($resp, true);
                if (!empty($user['id'])) return $jwt;
            }
        }
    }
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}


// ── Subscribe (one row and at most one welcome email per address) ────────

function welcomeEmailHtml(string $name, string $token): string {
    $site  = 'https://omegateksolutions.co.za';
    $hello = $name !== '' ? 'Howzit ' . htmlspecialchars($name, ENT_QUOTES) . '!' : 'Howzit!';
    $li = fn($icon, $text) => "<tr><td style='padding:6px 10px 6px 0;vertical-align:top;font-size:20px'>$icon</td><td style='padding:6px 0'>$text</td></tr>";
    $body = "
      <h1 style='margin:0 0 6px;font-size:26px;line-height:1.25;color:#14091f'>$hello Welcome to the crew. 🙌</h1>
      <p style='margin:0 0 18px;color:#6b5f80;font-size:15px'>Sharp sharp, you're officially on the list.</p>
      <p style='margin:0 0 14px'>Eish, another newsletter? Relax. We don't do spam, and we definitely don't do &ldquo;kindly do the needful.&rdquo;</p>
      <p style='margin:0 0 10px'>When we publish something worth your data, it lands right here:</p>
      <table role='presentation' cellpadding='0' cellspacing='0' style='margin:0 0 18px'>
        " . $li('⚡', '<strong>Load-shedding maths that makes sense:</strong> inverters, batteries and what your geyser is really costing you.') . "
        " . $li('🛡️', '<strong>Scam radar:</strong> the WhatsApp, eFiling and &ldquo;too good to be true&rdquo; Marketplace tricks doing the rounds.') . "
        " . $li('🛠️', '<strong>Fix-it-yourself tips</strong>, plus honest advice on when it&rsquo;s time to call a pro.') . "
        " . $li('🧰', '<strong>New free tools</strong> that work right in your browser. No sign-up, no nonsense.') . "
      </table>
      <p style='margin:0 0 16px'>No need to wait for the first email, though. Check an SA ID number, size an inverter, or see if that data bundle is actually a bargain:</p>
      <p style='margin:0 0 22px'>" . email_button('Try the free tools', "$site/tools/") . email_button('Read the blog', "$site/blog/", false) . "</p>
      <p style='margin:0 0 4px'>Speak soon,</p>
      <p style='margin:0 0 20px'><strong>Sandile</strong><br><span style='color:#6b5f80'>Omegatek Solutions &middot; Midrand</span></p>
      <p style='margin:0 0 8px;font-size:14px;color:#6b5f80'>P.S. Cracked screen or a laptop that sounds like a taxi revving? Just reply to this email or <a href='https://wa.me/27736538207' style='color:#b30ce6'>WhatsApp us</a>.</p>";
    return omegatek_email([
        'preheader'   => "No spam, no 'kindly do the needful'. Just tech that actually helps.",
        'body'        => $body,
        'unsubscribe' => "$site/api/unsubscribe.php?token=" . urlencode($token),
    ]);
}

/** True (and remembered) if this address hasn't had a welcome email in the last 30 days. */
function claimWelcome(string $email): bool {
    $dir = __DIR__ . '/newsletter_data/welcomed';
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    $file = $dir . '/' . md5($email);
    if (file_exists($file) && time() - (int) @file_get_contents($file) < 30 * 86400) return false;
    file_put_contents($file, (string) time());
    return true;
}

function handleSubscribe(array $input): array {
    $email = filter_var(strtolower(trim((string) ($input['email'] ?? ''))), FILTER_VALIDATE_EMAIL);
    $name  = substr(trim(strip_tags((string) ($input['name'] ?? ''))), 0, 100);
    if (!$email) return ['success' => false, 'message' => 'That email address doesn\'t look right. Try again?'];

    $clientIp = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    if (!checkRateLimit($clientIp . ':subscribe', 5, 3600)) {
        http_response_code(429);
        return ['success' => false, 'message' => 'Too many signup attempts. Please try again in an hour.', 'error_code' => 'RATE_LIMIT'];
    }

    // Serialise sign-ups for the same address so double-clicks can't race each other.
    $lockDir = __DIR__ . '/newsletter_data/locks';
    if (!is_dir($lockDir)) @mkdir($lockDir, 0700, true);
    $lock = fopen($lockDir . '/' . md5($email) . '.lock', 'c');
    if ($lock) flock($lock, LOCK_EX);

    try {
        $found = sbGet('newsletter_subscribers', ['email' => 'eq.' . $email, 'select' => 'id,status,unsubscribe_token'], SUPABASE_SERVICE_KEY);
        $rows  = is_array($found['data'] ?? null) ? $found['data'] : [];

        if ($rows) {
            foreach ($rows as $r) {
                if (($r['status'] ?? '') === 'active') {
                    return ['success' => true, 'message' => "You're already on the list. Sharp!"];
                }
            }
            $patch = sbPatch('newsletter_subscribers', 'email', $email, ['status' => 'active', 'unsubscribed_at' => null], SUPABASE_SERVICE_KEY);
            if ($patch['code'] >= 300) return ['success' => false, 'message' => 'Subscription error. Please try again later.'];
            $token = (string) $rows[0]['unsubscribe_token'];
            $message = 'Welcome back! You\'re subscribed again.';
        } else {
            $token = bin2hex(random_bytes(32));
            $ins = sbInsert('newsletter_subscribers', [
                'email' => $email, 'name' => $name, 'status' => 'active', 'unsubscribe_token' => $token,
            ], SUPABASE_SERVICE_KEY);
            if ($ins['code'] >= 300) {
                // Lost a race with another request for the same address: it's already stored.
                return ['success' => true, 'message' => "You're already on the list. Sharp!"];
            }
            $message = "You're in! Check your inbox for a welcome email.";
        }

        if (claimWelcome($email)) {
            sendEmail($email, "Sharp sharp, you're in! 🙌", welcomeEmailHtml($name, $token));
        }
        return ['success' => true, 'message' => $message];
    } finally {
        if ($lock) { flock($lock, LOCK_UN); fclose($lock); }
    }
}

// Set headers
header('Content-Type: application/json');

// Get request data
$method = $_SERVER['REQUEST_METHOD'];
$input  = @json_decode(file_get_contents('php://input'), true) ?: [];
$action = $_GET['action'] ?? '';

$response = ['success' => false, 'message' => 'Invalid request'];

try {
    switch ($action) {

        // ── Public: subscribe ────────────────────────────────────────────
        case 'subscribe':
            if ($method === 'POST') {
                $response = handleSubscribe($input);
            }
            break;

        // ── Public: unsubscribe ──────────────────────────────────────────
        case 'unsubscribe':
            if ($method === 'POST') {
                $token = preg_replace('/[^a-f0-9]/', '', $input['token'] ?? '');
                if (strlen($token) < 32) { $response = ['success' => false, 'message' => 'Invalid token']; break; }

                // PATCH with token as the WHERE — 0 rows affected if token is wrong (safe)
                sbPatch('newsletter_subscribers', 'unsubscribe_token', $token, [
                    'status'          => 'unsubscribed',
                    'unsubscribed_at' => date('c'),
                ], SUPABASE_SERVICE_KEY);
                // Always return success to prevent token enumeration
                $response = ['success' => true, 'message' => 'Successfully unsubscribed'];
            }
            break;

        // ── Public: subscriber count for homepage widget ─────────────────
        case 'get_subscribers_count':
            // Use a SECURITY DEFINER RPC so anon key can safely count without exposing emails
            $ch = curl_init(SUPABASE_URL . '/rest/v1/rpc/get_active_subscriber_count');
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POST           => true,
                CURLOPT_POSTFIELDS     => '{}',
                CURLOPT_HTTPHEADER     => [
                    'apikey: '        . SUPABASE_ANON_KEY,
                    'Authorization: Bearer ' . SUPABASE_ANON_KEY,
                    'Content-Type: application/json',
                ],
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2,
                CURLOPT_TIMEOUT        => 5,
            ]);
            $countBody = curl_exec($ch);
            curl_close($ch);
            $count    = (int)(@json_decode($countBody, true) ?? 0);
            $response = ['success' => true, 'count' => $count];
            break;

        // ── Admin: send newsletter (emails + update Supabase status) ─────
        case 'send_newsletter':
            $adminJwt = requireSupabaseAuth();  // returns the validated JWT
            if ($method === 'POST') {
                $id = preg_replace('/[^a-f0-9\-]/', '', $input['id'] ?? '');
                if (!$id) { $response = ['success' => false, 'message' => 'Newsletter ID required']; break; }

                // Load newsletter (authenticated as admin)
                $nlRes = sbGet('newsletters', ['id' => 'eq.' . $id, 'select' => 'id,subject,content'], SUPABASE_SERVICE_KEY);
                if (empty($nlRes['data'][0])) {
                    $response = ['success' => false, 'message' => 'Newsletter not found'];
                    break;
                }
                $newsletter = $nlRes['data'][0];

                // Load active subscribers (authenticated as admin)
                $subRes = sbGet('newsletter_subscribers', [
                    'status' => 'eq.active',
                    'select' => 'email,name,unsubscribe_token',
                ], SUPABASE_SERVICE_KEY);
                $subscribers = $subRes['data'] ?: [];

                $sentCount = 0;
                $seen = [];
                foreach ($subscribers as $sub) {
                    $key = strtolower(trim($sub['email']));
                    if (isset($seen[$key])) continue;   // never mail the same address twice
                    $seen[$key] = true;
                    $personalised = str_replace(
                        ['{{name}}',  '{{email}}'],
                        [htmlspecialchars($sub['name'] ?: 'Valued Customer', ENT_QUOTES), htmlspecialchars($sub['email'], ENT_QUOTES)],
                        $newsletter['content']
                    );
                    $personalised = omegatek_email([
                        'preheader'   => $newsletter['subject'],
                        'body'        => $personalised,
                        'unsubscribe' => 'https://omegateksolutions.co.za/api/unsubscribe.php?token=' . urlencode($sub['unsubscribe_token']),
                    ]);
                    if (sendEmail($sub['email'], $newsletter['subject'], $personalised)) {
                        $sentCount++;
                    }
                }

                // Update newsletter status in Supabase (authenticated as admin)
                sbPatch('newsletters', 'id', $id, [
                    'status'     => 'sent',
                    'sent_at'    => date('c'),
                    'sent_count' => $sentCount,
                ], SUPABASE_SERVICE_KEY);

                $response = ['success' => true, 'message' => "Newsletter sent to $sentCount subscriber" . ($sentCount !== 1 ? 's' : '')];
            }
            break;

        default:
            $response = ['success' => false, 'message' => 'Invalid action'];
    }
} catch (Exception $e) {
    error_log('newsletter-api error: ' . $e->getMessage());
    $response = ['success' => false, 'message' => 'Server error — check logs'];
}

echo json_encode($response);
?>
