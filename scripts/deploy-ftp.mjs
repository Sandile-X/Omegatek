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
 * optional FTP_DIR (default: the FTP account's home, which is public_html), FTP_SECURE (default true).
 * Uploads git-tracked files plus the build output, minus the same excludes as
 * the workflow. Never deletes anything on the server.
 */
import dns from 'node:dns';
import { Client } from 'basic-ftp';
import { Readable, Writable } from 'node:stream';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// GitHub runners have no IPv6 route; the host's AAAA record made some connects fail with ENETUNREACH.
dns.setDefaultResultOrder('ipv4first');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATE_FILE = path.join(ROOT, '.deploy-state.json');
const args = new Set(process.argv.slice(2));
const DRY = args.has('--dry');
const ALL = args.has('--all');
const SKIP_BUILD = args.has('--no-build');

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
const host = env.FTP_HOST || 'cp78.domains.co.za';
const user = env.FTP_USER || env.FTP_USERNAME;
const password = env.FTP_PASSWORD;
const remoteRoot = (env.FTP_DIR ?? '').replace(/\/$/, '');
const secure = (env.FTP_SECURE ?? 'true') !== 'false';

if (!DRY && (!user || !password)) {
    console.error('Missing FTP_USER / FTP_PASSWORD in .env — add them and run again.');
    process.exit(1);
}

if (!SKIP_BUILD) {
    console.log('· building…');
    execFileSync(process.execPath, [path.join(ROOT, 'scripts/build.mjs')], { cwd: ROOT, stdio: 'inherit' });
}

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n').filter(Boolean)
    .filter((f) => !EXCLUDE.some((re) => re.test(f)))
    .filter((f) => fs.existsSync(path.join(ROOT, f)));

// Shared hosts drop long FTPS sessions, so reconnect and resume instead of stopping.
const MAX_RETRIES = 8;
const REMOTE_STATE = `${remoteRoot}/.deploy-state.json`;
let client = null;
let currentDir = null;
async function connect() {
    if (client) client.close();
    client = new Client(60000);
    await client.access({ host, user, password, secure, secureOptions: { servername: host } });
    currentDir = null;
}
// The upload record lives on the server too, so GitHub Actions and this PC
// both upload only what changed since the last deploy from either place.
async function readRemoteState() {
    const chunks = [];
    const sink = new Writable({ write(chunk, _enc, cb) { chunks.push(chunk); cb(); } });
    try {
        await client.downloadTo(sink, REMOTE_STATE);
        return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
        return null;
    }
}
async function saveState(remoteToo) {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state));
    if (!remoteToo || !client || client.closed) return;
    try {
        await client.uploadFrom(Readable.from([JSON.stringify(state)]), REMOTE_STATE);
    } catch (error) {
        console.log(`  (could not save upload record on server: ${error.message})`);
    }
}

if (!DRY) {
    // The host sometimes refuses a CI runner's address for a while: retry the first
    // connection with backoff, but never retry a rejected login (cPanel locks those out).
    for (let attempt = 1; ; attempt += 1) {
        try {
            await connect();
            break;
        } catch (error) {
            if (/^5\d\d/.test(String(error.code)) || attempt >= 5) throw error;
            console.log(`  could not connect (${error.code || error.message}) — retrying in ${attempt * 20}s…`);
            await new Promise((r) => setTimeout(r, attempt * 20000));
        }
    }
    console.log(`· connected to ${host}${secure ? ' (FTPS)' : ''}`);
}
const localState = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : {};
const remoteState = DRY || ALL ? null : await readRemoteState();
const state = ALL ? {} : remoteState || localState;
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
    client.close();
    process.exit(0);
}

// Upload in an order that keeps the live site consistent: assets first, HTML last.
const rank = (f) => (f.startsWith('assets/') ? 0 : f.endsWith('.html') ? 2 : 1);
changed.sort(([a], [b]) => rank(a) - rank(b));

let done = 0;
let retries = 0;
try {
    for (let i = 0; i < changed.length; ) {
        const [file, hash] = changed[i];
        const remote = `${remoteRoot}/${file}`;
        const dir = path.posix.dirname(remote);
        try {
            if (dir !== currentDir) {
                await client.ensureDir(dir);
                currentDir = dir;
            }
            await client.uploadFrom(path.join(ROOT, file), path.posix.basename(remote));
        } catch (error) {
            if (/^5\d\d/.test(String(error.code)) || retries >= MAX_RETRIES) throw error;
            retries += 1;
            console.log(`  connection lost (${error.message}) — reconnecting ${retries}/${MAX_RETRIES}…`);
            await new Promise((r) => setTimeout(r, 3000 * retries));
            await connect();
            continue; // retry the same file
        }
        state[file] = hash;
        done += 1;
        retries = 0;
        i += 1;
        if (done % 25 === 0 || done === changed.length) {
            console.log(`  ${done}/${changed.length}`);
            await saveState(true);
            currentDir = null; // saving the record may change the working directory
        } else {
            fs.writeFileSync(STATE_FILE, JSON.stringify(state));
        }
    }
    console.log('· deploy complete');
} catch (error) {
    await saveState(true);
    console.error(`· deploy failed after ${done}/${changed.length}: ${error.message}`);
    console.error('  run it again to resume where it stopped');
    process.exitCode = 1;
} finally {
    if (client) client.close();
}
