<?php
/**
 * Weekly blog draft (cPanel cron, e.g. Mondays 06:00):
 *   php /home/<cpanel-user>/public_html/cron/weekly-blog-draft.php
 *
 * 1. Picks the next unused topic from cron/blog-topics.json.
 * 2. Has the AI write the post (South African angle, links to our tools).
 * 3. Draws a branded SVG cover.
 * 4. Saves it to Supabase as a DRAFT (published = false) and emails the owner.
 *    Nothing goes live until it is published in the admin dashboard (Blog tab);
 *    the nightly rebuild then puts it on the site and email-new-posts.php mails subscribers.
 *
 * Also replaces any published post's cover that is hot-linked from another website.
 * Flags: --dry (write nothing, print the post), --topic=<slug> (force a topic)
 */
require __DIR__ . '/lib.php';

$args  = implode(' ', array_slice($argv, 1));
$dry   = str_contains($args, '--dry');
$force = preg_match('/--topic=([a-z0-9-]+)/', $args, $m) ? $m[1] : null;

try {
    [$code, $posts] = sb('GET', 'blog_posts', ['select' => 'id,slug,title,cover_image,category,published', 'order' => 'created_at.desc']);
    if ($code >= 300 || !is_array($posts)) throw new RuntimeException("Could not read blog_posts (HTTP $code)");

    $topics = json_decode((string) file_get_contents(__DIR__ . '/blog-topics.json'), true);

    // ── 0. Own the covers: replace hot-linked images on published posts ──────
    if (!$dry) {
        foreach ($posts as $p) {
            $cover = (string) ($p['cover_image'] ?? '');
            if ($cover !== '' && preg_match('#^https?://#', $cover) && !str_contains($cover, 'omegateksolutions.co.za')) {
                $path = make_cover($p['slug'], $p['title'], $p['category'] ?: 'Tech', 'screwdriver-wrench');
                sb('PATCH', 'blog_posts', ['id' => 'eq.' . $p['id']], ['cover_image' => $path]);
                out("Replaced hot-linked cover on \"{$p['title']}\" with $path");
            }
        }
    }

    // ── 1. Pick a topic ─────────────────────────────────────────────────────
    $used = array_map(fn($p) => preg_replace('/-\d{13}$/', '', (string) $p['slug']), $posts);
    $topic = null;
    foreach ($topics as $t) {
        if ($force ? $t['slug'] === $force : !in_array($t['slug'], $used, true)) { $topic = $t; break; }
    }
    if (!$topic) {
        out('All topics in blog-topics.json are used. Add new ones to keep the weekly posts going.');
        send_mail(OWNER_EMAIL, 'Weekly blog: topic list used up', '<p>Every topic in <code>cron/blog-topics.json</code> has been written. Ask Claude to add a fresh batch.</p>');
        exit(0);
    }
    out("Topic: {$topic['slug']}");

    // ── 2. Write it ─────────────────────────────────────────────────────────
    $existingTitles = implode("\n", array_map(fn($p) => '- ' . $p['title'], $posts));
    $links = implode("\n", array_map(fn($l) => '- ' . SITE_URL . $l, $topic['links']));
    $year  = date('Y');

    $system = <<<TXT
You write practical, accurate tech articles for Omegatek Solutions, a small tech studio and repair shop in Midrand, Gauteng, South Africa.
Readers are everyday South Africans and small-business owners. Use South African English, rand (R), local context (load-shedding, Eskom and municipal tariffs, Vodacom/MTN/Telkom/Cell C, SARS, RICA, POPIA) only where relevant.
Rules:
- Be factually careful. Never invent statistics, prices, tariffs or product specs. Where numbers change often, explain how to work them out and tell readers to check current figures, or give clearly labelled example numbers ("for example, a R99 bundle").
- No hype, no filler intros, no "In today's digital age". Lead with the answer, then the detail.
- Write 900–1300 words. Use <h2> sections (and <h3> where useful), short paragraphs, lists, and one <table> if it genuinely helps.
- Link naturally (with <a href="...">) to 2–4 of the given Omegatek pages where they help the reader. No other external links.
- End with an <h2>Frequently asked questions</h2> section with 3 questions as <h3> and short answers.
- Output HTML only using: h2 h3 p ul ol li strong em a table thead tbody tr th td blockquote. No <h1>, no images, no inline styles, no markdown.
TXT;

    $user = <<<TXT
Write the article for this brief.
Working title: {$topic['title']}
Angle: {$topic['angle']}
Category: {$topic['category']}
Omegatek pages you may link to:
{$links}
Existing articles (do not repeat them):
{$existingTitles}
Current year: {$year}

Reply with ONLY a JSON object, no code fences:
{"title": "final headline, under 70 characters", "excerpt": "meta description, 140-160 characters, plain text", "html": "the article HTML"}
TXT;

    $raw = ai_complete($system, $user);
    if (!preg_match('/\{.*\}/s', $raw, $jm)) throw new RuntimeException('AI reply had no JSON: ' . substr($raw, 0, 200));
    $post = json_decode($jm[0], true);
    if (!is_array($post) || empty($post['title']) || empty($post['html'])) {
        throw new RuntimeException('AI reply JSON was incomplete: ' . substr($raw, 0, 200));
    }

    // Keep only safe tags; keep only href on links, and only to our own site or https.
    $html = strip_tags($post['html'], '<h2><h3><p><ul><ol><li><strong><em><a><table><thead><tbody><tr><th><td><blockquote><br>');
    $html = preg_replace_callback('/<(\w+)(\s[^>]*)?>/', function ($m) {
        $tag = strtolower($m[1]);
        if ($tag === 'a' && preg_match('/href\s*=\s*"(https?:\/\/[^"]+|\/[^"]*)"/i', $m[2] ?? '', $h)) {
            $href = $h[1][0] === '/' ? SITE_URL . $h[1] : $h[1];
            return '<a href="' . htmlspecialchars($href, ENT_QUOTES) . '">';
        }
        return "<$tag>";
    }, $html);

    $title   = trim(strip_tags($post['title']));
    $excerpt = trim(strip_tags($post['excerpt'] ?? ''));
    $words   = str_word_count(strip_tags($html));
    out("Written: \"$title\" ($words words)");

    if ($dry) {
        echo "\n$excerpt\n\n$html\n";
        exit(0);
    }

    // ── 3. Cover + 4. save as draft ─────────────────────────────────────────
    $cover = make_cover($topic['slug'], $title, $topic['category'], $topic['icon']);
    [$code, $saved] = sb('POST', 'blog_posts', [], [
        'title'       => $title,
        'slug'        => $topic['slug'],
        'content'     => $html,
        'excerpt'     => $excerpt,
        'category'    => $topic['category'],
        'cover_image' => $cover,
        'published'   => false,
    ]);
    if ($code >= 300) throw new RuntimeException("Saving the draft failed (HTTP $code): " . json_encode($saved));
    out("Draft saved with cover $cover");

    $admin = SITE_URL . '/admin/admin-dashboard.php#blog';
    $coverUrl = SITE_URL . '/' . $cover;
    $body = "
      <p style='margin:0 0 4px;color:#b30ce6;font-weight:bold;font-size:14px;letter-spacing:.5px'>THIS WEEK'S DRAFT IS READY</p>
      <h1 style='margin:0 0 10px;font-size:24px;line-height:1.3;color:#14091f'>" . htmlspecialchars($title) . "</h1>
      <p style='margin:0 0 16px;color:#4a3f5c'>" . htmlspecialchars($excerpt) . "</p>
      <img src='" . htmlspecialchars($coverUrl) . "' alt='' width='544' style='display:block;width:100%;max-width:544px;height:auto;border-radius:12px;margin:0 0 14px'>
      <p style='margin:0 0 14px'><strong>$words words</strong> &middot; " . htmlspecialchars($topic['category']) . "</p>
      <p style='margin:0 0 18px'>Give it a read, fix anything that's off (prices and facts especially), then press <strong>Publish</strong>. It goes live with the 04:00 rebuild and your subscribers get it that morning.</p>
      <p style='margin:0 0 24px'>" . email_button('Open the Blog tab', $admin) . "</p>
      <hr style='border:0;border-top:1px solid #e6dff0;margin:0 0 18px'>
      <div style='font-size:15px'>$html</div>";
    send_mail(OWNER_EMAIL, "📝 New blog draft ready: $title", omegatek_email(['preheader' => $excerpt, 'body' => $body]));
    out('Owner notified');
} catch (Throwable $e) {
    out('FAILED: ' . $e->getMessage());
    if (!$dry) send_mail(OWNER_EMAIL, 'Weekly blog draft failed', '<p>The weekly blog job could not finish:</p><pre>' . htmlspecialchars($e->getMessage()) . '</pre>');
    exit(1);
}
