import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const BASE_URL = (process.env.PREVIEW_BASE_URL || 'https://skolace.my.id').replace(/\/+$/, '');
const ts = Date.now();

const LOCAL_VERSION_PATH = path.join(ROOT_DIR, 'public', 'preview', '_version.json');
const LOCAL_INDEX_PATH = path.join(ROOT_DIR, 'public', 'preview', 'index.html');

function decodeBasicEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function getLocalIndexMarkers() {
  const html = fs.readFileSync(LOCAL_INDEX_PATH, 'utf8');
  const markers = ['name="robots" content="noindex, nofollow"'];

  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  if (titleMatch?.[1]?.trim()) {
    markers.push(titleMatch[1].trim());
  }

  const h1Match = html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
  if (h1Match?.[1]?.trim()) {
    markers.push(h1Match[1].trim());
  }

  // Fallback check if any entity-encoded text differs only in raw HTML
  return [...new Set(markers)].map((m) => ({
    raw: m,
    decoded: decodeBasicEntities(m),
  }));
}

async function fetchNoCache(url, options = {}) {
  return fetch(url, {
    ...options,
    headers: {
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
      ...(options.headers || {}),
    },
  });
}

function logResponseMeta(res, label, errors) {
  const cfCache = res.headers.get('cf-cache-status') || '-';
  const cacheControl = res.headers.get('cache-control') || '-';
  const xRobots = res.headers.get('x-robots-tag') || '-';
  const location = res.headers.get('location') || '';

  console.log(`\n[${errors.length === 0 ? 'PASS' : 'FAIL'}] ${label}`);
  console.log(`  URL: ${res.url}`);
  console.log(`  HTTP: ${res.status} | cf-cache-status: ${cfCache}`);
  console.log(`  cache-control: ${cacheControl}`);
  console.log(`  x-robots-tag: ${xRobots}`);
  if (location) {
    console.log(`  location: ${location}`);
  }
  for (const err of errors) {
    console.error(`  ❌ ${err}`);
  }
  return errors.length === 0;
}

async function verifyVersionJson(localVersion) {
  const url = `${BASE_URL}/preview/_version.json?t=${ts}`;
  const res = await fetchNoCache(url, { redirect: 'follow' });
  const text = await res.text();
  const cacheControl = res.headers.get('cache-control') || '';
  const errors = [];

  if (res.status !== 200) {
    errors.push(`Expected HTTP 200, got ${res.status}`);
  }
  if (!cacheControl.toLowerCase().includes('no-store')) {
    errors.push(`Expected Cache-Control to include 'no-store', got '${cacheControl}'`);
  }

  let liveVersion = null;
  try {
    liveVersion = JSON.parse(text);
  } catch {
    errors.push('Response body is not valid JSON');
  }

  if (liveVersion) {
    if (liveVersion.develop_sha !== localVersion.develop_sha) {
      errors.push(
        `develop_sha mismatch: live='${liveVersion.develop_sha}' vs local='${localVersion.develop_sha}'`
      );
    } else {
      console.log(`  (matched develop_sha: ${liveVersion.develop_sha})`);
    }
  }

  return logResponseMeta(res, 'Version Stamp (/preview/_version.json)', errors);
}

async function verifyHtmlPage({ name, url, mustInclude, mustExclude }) {
  const res = await fetchNoCache(url, { redirect: 'follow' });
  const body = await res.text();
  const cacheControl = res.headers.get('cache-control') || '';
  const xRobots = res.headers.get('x-robots-tag') || '';
  const errors = [];

  if (res.status !== 200) {
    errors.push(`Expected HTTP 200, got ${res.status}`);
  }
  if (!cacheControl.toLowerCase().includes('no-store')) {
    errors.push(`Expected Cache-Control to include 'no-store', got '${cacheControl}'`);
  }
  if (!xRobots.toLowerCase().includes('noindex')) {
    errors.push(`Expected X-Robots-Tag to include 'noindex', got '${xRobots}'`);
  }

  for (const item of mustInclude) {
    const needles = typeof item === 'string' ? [item] : [item.raw, item.decoded];
    if (!needles.some((n) => body.includes(n))) {
      errors.push(`Missing required marker: "${needles[0]}"`);
    }
  }

  for (const forbidden of mustExclude) {
    if (body.includes(forbidden)) {
      errors.push(`Found forbidden legacy text: "${forbidden}"`);
    }
  }

  return logResponseMeta(res, name, errors);
}

async function verifyPreviewV3Redirect() {
  const url = `${BASE_URL}/preview-v3?t=${ts}`;
  const res = await fetchNoCache(url, { redirect: 'manual' });
  const location = res.headers.get('location') || '';
  const errors = [];

  if (res.status !== 302) {
    errors.push(`Expected HTTP 302 redirect, got ${res.status}`);
  }

  if (!location) {
    errors.push('Missing Location header on /preview-v3 redirect');
  } else {
    let targetPath = '';
    try {
      targetPath = new URL(location, BASE_URL).pathname;
    } catch {
      errors.push(`Invalid Location header: '${location}'`);
    }
    if (targetPath && targetPath !== '/preview/') {
      errors.push(`Expected redirect target pathname '/preview/', got '${targetPath}' (location='${location}')`);
    }
  }

  return logResponseMeta(res, 'Legacy Redirect (/preview-v3 -> /preview/)', errors);
}

async function main() {
  if (!fs.existsSync(LOCAL_VERSION_PATH)) {
    throw new Error(`Missing local version stamp: ${LOCAL_VERSION_PATH}`);
  }
  if (!fs.existsSync(LOCAL_INDEX_PATH)) {
    throw new Error(`Missing local preview index: ${LOCAL_INDEX_PATH}`);
  }

  const localVersion = JSON.parse(fs.readFileSync(LOCAL_VERSION_PATH, 'utf8'));
  const indexMarkers = getLocalIndexMarkers();

  console.log(`🔍 Verifying live preview at ${BASE_URL} (cache-buster t=${ts})...`);
  console.log(`   Local develop_sha: ${localVersion.develop_sha}`);
  console.log(
    `   Dynamic index markers: ${indexMarkers.map((m) => `"${m.raw}"`).join(', ')}`
  );

  const results = [
    await verifyVersionJson(localVersion),
    await verifyHtmlPage({
      name: 'Preview Index (/preview/)',
      url: `${BASE_URL}/preview/?t=${ts}`,
      mustInclude: indexMarkers,
      mustExclude: ['Katalog Lengkap Kaidah', 'badge-pola">Pola T'],
    }),
    await verifyHtmlPage({
      name: 'Sample PPU-02-01 (/preview/ppu-02-01)',
      url: `${BASE_URL}/preview/ppu-02-01?t=${ts}`,
      mustInclude: ['5 Prinsip Uji', 'Laci Referensi', 'name="robots" content="noindex, nofollow"'],
      mustExclude: ['Katalog Lengkap Kaidah', 'badge-pola">Pola T'],
    }),
    await verifyPreviewV3Redirect(),
  ];

  if (results.some((ok) => !ok)) {
    console.error('\n❌ Live preview verification FAILED.');
    process.exit(1);
  }
  console.log('\n✅ All 4 live preview checks PASSED!');
}

main().catch((err) => {
  console.error('❌ Verification error:', err);
  process.exit(1);
});
