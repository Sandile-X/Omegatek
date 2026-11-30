/**
 * api.js — data access for the public site.
 *
 * Talks to Supabase's REST endpoint with plain fetch() instead of loading the
 * ~50 KB supabase-js SDK on every page. The anon key is a public identifier by
 * design; all access control is enforced by Row Level Security in Supabase.
 */
const SUPABASE_URL = 'https://pefjkiijqratjixskmdx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBlZmpraWlqcXJhdGppeHNrbWR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI0MzkwNDQsImV4cCI6MjA4ODAxNTA0NH0.x6s38k7avvoszJATabbUcp2zv9kjUVYRjKPT7n-pQJA';

async function rest(path) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
    });
    if (!response.ok) {
        throw new Error(`Supabase request failed (${response.status})`);
    }
    return response.json();
}

export function getPhpBase() {
    const isLocalFile = location.protocol === 'file:';
    const isAltLocalhost =
        (location.hostname === '127.0.0.1' || location.hostname === 'localhost') &&
        location.port !== '8000';
    return isLocalFile || isAltLocalhost ? 'http://127.0.0.1:8000' : '';
}

export async function subscribeNewsletter({ email, name = '' }) {
    const response = await fetch(getPhpBase() + '/admin/newsletter-api.php?action=subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name })
    });
    return response.json();
}

export async function fetchPublishedBlogPosts() {
    return rest('blog_posts?select=id,title,slug,excerpt,category,cover_image,created_at&published=eq.true&order=created_at.desc');
}

export async function fetchBlogPostBySlug(slug) {
    const rows = await rest(`blog_posts?select=*&slug=eq.${encodeURIComponent(slug)}&published=eq.true&limit=1`);
    return rows[0] || null;
}
