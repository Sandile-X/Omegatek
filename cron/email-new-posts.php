<?php
/**
 * Email newly published blog posts to newsletter subscribers (cPanel cron, daily after the 04:00 rebuild, e.g. 07:00):
 *   php /home/<cpanel-user>/public_html/cron/email-new-posts.php
 *
 * Remembers which posts were already sent in admin/newsletter_data/emailed_posts.json (web-blocked).
 * On its very first run it only records the existing posts, so old posts are never mass-mailed.
 * A post is only sent once its page is actually live on the site.
 * Flags: --dry (show what would be sent, send nothing)
 */
require __DIR__ . '/lib.php';

$dry       = in_array('--dry', $argv, true);
$stateFile = __DIR__ . '/../admin/newsletter_data/emailed_posts.json';

try {
    [$code, $posts] = sb('GET', 'blog_posts', [
        'select' => 'id,slug,title,excerpt,cover_image,created_at',
        'published' => 'eq.true',
        'order' => 'created_at.asc',
    ]);
    if ($code >= 300 || !is_array($posts)) throw new RuntimeException("Could not read blog_posts (HTTP $code)");

    if (!file_exists($stateFile)) {
        $ids = array_column($posts, 'id');
        if (!$dry) {
            if (!is_dir(dirname($stateFile))) mkdir(dirname($stateFile), 0755, true);
            file_put_contents($stateFile, json_encode($ids));
        }
        out('First run: recorded ' . count($ids) . ' existing posts as already sent. Future posts will be emailed.');
        exit(0);
    }
    $sent = json_decode((string) file_get_contents($stateFile), true) ?: [];

    $new = array_values(array_filter($posts, fn($p) => !in_array($p['id'], $sent, true)));
    if (!$new) { out('No new posts to email.'); exit(0); }

    [$code, $subs] = sb('GET', 'newsletter_subscribers', ['select' => 'email,name,unsubscribe_token', 'status' => 'eq.active']);
    if ($code >= 300 || !is_array($subs)) throw new RuntimeException("Could not read subscribers (HTTP $code)");

    foreach ($new as $p) {
        $url = post_url($p['slug']);
        if (!url_is_live($url)) { out("Not live yet, will retry next run: $url"); continue; }

        $cover = (string) ($p['cover_image'] ?? '');
        $coverUrl = $cover === '' ? '' : (preg_match('#^https?://#', $cover) ? $cover : SITE_URL . '/' . ltrim(str_replace(' ', '%20', $cover), './'));
        $title = htmlspecialchars($p['title']);
        $excerpt = htmlspecialchars((string) ($p['excerpt'] ?? ''));

        $count = 0;
        $seen = [];
        foreach ($subs as $s) {
            $key = strtolower(trim((string) $s['email']));
            if ($key === '' || isset($seen[$key])) continue;   // one email per address, even if stored twice
            $seen[$key] = true;
            $name  = htmlspecialchars(trim((string) $s['name']) ?: 'there');
            $unsub = SITE_URL . '/api/unsubscribe.php?token=' . urlencode((string) $s['unsubscribe_token']);
            $body = "
              <p style='margin:0 0 4px;color:#b30ce6;font-weight:bold;font-size:14px;letter-spacing:.5px'>FRESH OFF THE BLOG 🔥</p>
              <p style='margin:0 0 16px'>Howzit $name, this week's one is a goodie. Grab a coffee (or a Stoney), it's a quick read.</p>
              " . ($coverUrl ? "<a href='$url'><img src='" . htmlspecialchars($coverUrl) . "' alt='' width='544' style='display:block;width:100%;max-width:544px;height:auto;border-radius:12px;border:0'></a>" : '') . "
              <h2 style='margin:18px 0 8px;font-size:22px;line-height:1.3'><a href='$url' style='color:#14091f;text-decoration:none'>$title</a></h2>
              <p style='margin:0 0 20px;color:#4a3f5c'>$excerpt</p>
              <p style='margin:0 0 22px'>" . email_button('Read it now', $url) . email_button('Free tools', SITE_URL . '/tools/', false) . "</p>
              <p style='margin:0 0 4px'>Sharp,</p>
              <p style='margin:0 0 12px'><strong>Sandile</strong><br><span style='color:#6b5f80'>Omegatek Solutions &middot; Midrand</span></p>
              <p style='margin:0;font-size:14px;color:#6b5f80'>Know someone who needs this? Forward it. They'll owe you one.</p>";
            $html = omegatek_email(['preheader' => (string) ($p['excerpt'] ?? $p['title']), 'body' => $body, 'unsubscribe' => $unsub]);
            if ($dry || send_mail($s['email'], $p['title'], $html)) $count++;
        }
        out(($dry ? '[dry] would email ' : 'Emailed ') . "\"{$p['title']}\" to $count subscriber(s)");
        if (!$dry) {
            $sent[] = $p['id'];
            file_put_contents($stateFile, json_encode($sent));
        }
    }
} catch (Throwable $e) {
    out('FAILED: ' . $e->getMessage());
    exit(1);
}
