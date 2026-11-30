#!/usr/bin/env node
/**
 * Deploy from this PC to cPanel over FTPS — same result as the GitHub
 * "Build & deploy" workflow, for when GitHub Actions is unavailable.
 *
 *   npm run deploy            build, then upload changed files
 *   npm run deploy -- --dry   list what would be uploaded
 *   npm run deploy -- --all   re-upload everything
 *
 * Credentials come from .env (gitignored): FTP_HOST, FTP_USER, FTP_PASSWORD,
 * optional FTP_DIR (default /public_html), FTP_SECURE (default true).
 * Uploads git-tracked files plus the build output, minus the same excludes as
 * the workflow. Never deletes anything on the server.
 */
import { Client } from 'basic-ftp';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATE_FILE = path.join(ROOT, '.deploy-state.json');
const args = new Set(process.argv.slice(2));
const DRY = args.has('--dry');
const ALL = args.has('--all');

const EXCLUDE = [
    /^\.git/, /(^|\/)node_modules\//, /^dev\//, /^logs\//, /(^|\/)\.env/, /^demo\//, /^src\//, /^scripts\//,
    /^css\/bundles\//, /^css\/generated\//, /\.md$/, /^package(-lock)?\.json$/, /^tailwind.*\.config\.js$/,
    /^\.(github|vscode|claude|copilot)\//, /\.sql$/, /^router\.php$/,
];

function loadEnv() {
    const env = {};
    const file = path.join(ROOT, '.env');
    if (!fs.existsSync(file)) return env;
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
    return env;
}

const env = { ...loadEnv(), ...process.env };
const host = env.FTP_HOST || 'omegateksolutions.co.za';
const user = env.FTP_USER || env.FTP_USERNAME;
const password = env.FTP_PASSWORD;
const remoteRoot = (env.FTP_DIR || '/public_html').replace(/\/$/, '');
const secure = (env.FTP_SECURE ?? 'true') !== 'false';

if (!DRY && (!user || !password)) {
    console.error('Missing FTP_USER / FTP_PASSWORD in .env — add them and run again.');
    process.exit(1);
}

console.log('· building…');
execFileSync(process.execPath, [path.join(ROOT, 'scripts/build.mjs')], { cwd: ROOT, stdio: 'inherit' });

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n').filter(Boolean)
    .filter((f) => !EXCLUDE.some((re) => re.test(f)))
    .filter((f) => fs.existsSync(path.join(ROOT, f)));

const state = !ALL && fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : {};
const hashOf = (f) => createHash('sha1').update(fs.readFileSync(path.join(ROOT, f))).digest('hex');
const changed = files.map((f) => [f, hashOf(f)]).filter(([f, h]) => state[f] !== h);
const bytes = changed.reduce((sum, [f]) => sum + fs.statSync(path.join(ROOT, f)).size, 0);
console.log(`· ${changed.length} of ${files.length} files to upload (${(bytes / 1048576).toFixed(1)} MB)`);

if (DRY) {
    changed.slice(0, 60).forEach(([f]) => console.log('  ', f));
    if (changed.length > 60) console.log(`   …and ${changed.length - 60} more`);
    process.exit(0);
}
if (!changed.length) {
    console.log('· nothing to deploy');
    process.exit(0);
}

const client = new Client(60000);
try {
    await client.access({ host, user, password, secure, secureOptions: { servername: host } });
    console.log(`· connected to ${host}${secure ? ' (FTPS)' : ''}`);
    // Upload in an order that keeps the live site consistent: assets first, HTML last.
    const rank = (f) => (f.startsWith('assets/') ? 0 : f.endsWith('.html') ? 2 : 1);
    changed.sort(([a], [b]) => rank(a) - rank(b));
    let done = 0;
    for (const [file, hash] of changed) {
        const remote = `${remoteRoot}/${file}`;
        await client.ensureDir(path.posix.dirname(remote));
        await client.uploadFrom(path.join(ROOT, file), path.posix.basename(remote));
        state[file] = hash;
        done += 1;
        if (done % 25 === 0 || done === changed.length) {
            fs.writeFileSync(STATE_FILE, JSON.stringify(state));
            console.log(`  ${done}/${changed.length}`);
        }
    }
    console.log('· deploy complete');
} catch (error) {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state));
    console.error(`· deploy failed: ${error.message}`);
    process.exitCode = 1;
} finally {
    client.close();
}
