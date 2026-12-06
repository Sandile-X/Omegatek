<?php
/**
 * Branded HTML email shell for every email the site sends
 * (welcome, newsletters, new-post emails, owner notifications).
 * Table layout + inline styles so it renders in Gmail, Outlook and phone mail apps.
 */

if (!defined('EMAIL_SITE_URL')) define('EMAIL_SITE_URL', 'https://omegateksolutions.co.za');

function email_button(string $label, string $url, bool $primary = true): string
{
    $bg = $primary ? '#b30ce6' : '#ffffff';
    $fg = $primary ? '#ffffff' : '#b30ce6';
    $border = '#b30ce6';
    return '<a href="' . htmlspecialchars($url, ENT_QUOTES) . '" style="display:inline-block;background:' . $bg . ';color:' . $fg
        . ';border:2px solid ' . $border . ';padding:12px 24px;border-radius:999px;font-weight:bold;font-size:15px;text-decoration:none;margin:4px 8px 4px 0">'
        . htmlspecialchars($label) . '</a>';
}

/**
 * @param array $o  body (HTML), preheader (inbox preview text), unsubscribe (URL or null for owner-only mail)
 */
function omegatek_email(array $o): string
{
    $site = EMAIL_SITE_URL;
    $pre  = htmlspecialchars($o['preheader'] ?? '', ENT_QUOTES);
    $body = $o['body'] ?? '';
    $unsub = !empty($o['unsubscribe'])
        ? '<p style="margin:14px 0 0;font-size:12px;color:#9a8fb0">Not feeling it anymore? <a href="' . htmlspecialchars($o['unsubscribe'], ENT_QUOTES)
          . '" style="color:#d68cff">Unsubscribe in one tap</a>. No hard feelings.</p>'
        : '';

    return <<<HTML
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Omegatek Solutions</title></head>
<body style="margin:0;padding:0;background:#f3eff8;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">{$pre}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3eff8"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 6px 24px rgba(60,10,90,0.08)">
    <tr><td style="padding:22px 28px 16px;background:#ffffff">
      <a href="{$site}"><img src="{$site}/images2/email/omegatek-logo.png" width="200" alt="Omegatek Solutions" style="display:block;width:200px;max-width:60%;height:auto;border:0"></a>
    </td></tr>
    <tr><td style="height:5px;line-height:5px;font-size:0;background:#b30ce6;background-image:linear-gradient(90deg,#00c2ff,#b30ce6,#ff3fb4)">&nbsp;</td></tr>
    <tr><td style="padding:28px 28px 8px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:#241b35">
      {$body}
    </td></tr>
    <tr><td style="padding:20px 28px 26px;background:#14091f;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#cfc3e6">
      <p style="margin:0 0 6px;color:#ffffff;font-weight:bold">Omegatek Solutions</p>
      <p style="margin:0">66 Snapdragon St, Allandale View, Midrand &middot; <a href="https://wa.me/27736538207" style="color:#d68cff">WhatsApp 073 653 8207</a></p>
      <p style="margin:6px 0 0"><a href="{$site}/tools/" style="color:#d68cff">Free tools</a> &middot; <a href="{$site}/blog/" style="color:#d68cff">Blog</a> &middot; <a href="{$site}/services" style="color:#d68cff">Repairs</a> &middot; <a href="{$site}/software" style="color:#d68cff">Software</a></p>
      {$unsub}
    </td></tr>
  </table>
</td></tr></table>
</body></html>
HTML;
}
