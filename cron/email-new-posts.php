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
        foreach ($subs as $s) {
            $name = htmlspecialchars($s['name'] ?: 'there');
            $unsub = SITE_URL . '/api/unsubscribe.php?token=' . urlencode((string) $s['unsubscribe_token']);
            $html = "
            <div style='font-family:Arial,sans-serif;max-width:600px;margin:auto;line-height:1.6;color:#222'>
              <p style='color:#b30ce6;font-weight:bold;margin:0 0 6px'>New on the Omegatek blog</p>
              <p>Hi $name,</p>
              " . ($coverUrl ? "<a href='$url'><img src='" . htmlspecialchars($coverUrl) . "' alt='' width='600' style='max-width:100%;border-radius:10px'></a>" : '') . "
              <h2 style='margin:14px 0 8px'><a href='$url' style='color:#14091f;text-decoration:none'>$title</a></h2>
              <p style='color:#444'>$excerpt</p>
              <p><a href='$url' style='background:#b30ce6;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold'>Read the article</a></p>
              <p style='color:#666;font-size:14px'>Free tools for everyday tech questions: <a href='" . SITE_URL . "/tools/'>omegateksolutions.co.za/tools</a></p>
              <hr style='margin-top:28px'>
              <p style='font-size:12px;color:#888;text-align:center'>You're getting this because you subscribed at omegateksolutions.co.za.
              <a href='$unsub'>Unsubscribe</a></p>
            </div>";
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
