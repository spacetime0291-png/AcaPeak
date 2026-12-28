const BASE_URL = (process.env.PREVIEW_BASE_URL || 'https://skolace.my.id').replace(/\/+$/, '');
const ts = Date.now();

const CHECKS = [
  {
    name: 'Preview Index (/preview/)',
    url: `${BASE_URL}/preview/?t=${ts}`,
    mustInclude: ['Preview Pola Materi Dasar UTBK', 'name="robots" content="noindex, nofollow"'],
    mustExclude: ['Katalog Lengkap Kaidah', 'badge-pola">Pola T'],
  },
  {
    name: 'Sample PPU-02-01 (/preview/ppu-02-01)',
    url: `${BASE_URL}/preview/ppu-02-01?t=${ts}`,
    mustInclude: ['5 Prinsip Uji', 'Laci Referensi', 'name="robots" content="noindex, nofollow"'],
    mustExclude: ['Katalog Lengkap Kaidah', 'badge-pola">Pola T'],
  },
];

async function verifyTarget(check) {
  const res = await fetch(check.url, {
    redirect: 'follow',
    headers: {
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
  });

  const body = await res.text();
  const cfCache = res.headers.get('cf-cache-status') || '-';
  const cacheControl = res.headers.get('cache-control') || '-';
  const xRobots = res.headers.get('x-robots-tag') || '-';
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
  for (const needle of check.mustInclude) {
    if (!body.includes(needle)) {
      errors.push(`Missing required text: "${needle}"`);
    }
  }
  for (const forbidden of check.mustExclude) {
    if (body.includes(forbidden)) {
      errors.push(`Found forbidden legacy text: "${forbidden}"`);
    }
  }

  console.log(`\n[${errors.length === 0 ? 'PASS' : 'FAIL'}] ${check.name}`);
  console.log(`  URL: ${res.url}`);
  console.log(`  HTTP: ${res.status} | cf-cache-status: ${cfCache}`);
  console.log(`  cache-control: ${cacheControl}`);
  console.log(`  x-robots-tag: ${xRobots}`);
  if (errors.length > 0) {
    for (const err of errors) {
      console.error(`  ❌ ${err}`);
    }
    return false;
  }
  return true;
}

async function main() {
  console.log(`🔍 Verifying live preview at ${BASE_URL} (cache-buster t=${ts})...`);
  let allOk = true;
  for (const check of CHECKS) {
    const ok = await verifyTarget(check);
    if (!ok) allOk = false;
  }

  if (!allOk) {
    console.error('\n❌ Live preview verification FAILED.');
    process.exit(1);
  }
  console.log('\n✅ All live preview checks PASSED!');
}

main().catch((err) => {
  console.error('❌ Verification error:', err);
  process.exit(1);
});
