import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const DEVELOP_DIR = (process.env.DEVELOP_DIR || '').trim();
const DEVELOP_READ_TOKEN = (process.env.DEVELOP_READ_TOKEN || '').trim();
const DEVELOP_REPO_URL =
  process.env.DEVELOP_REPO_URL || 'https://github.com/spacetime0291-png/develop.git';
const DEVELOP_BRANCH = process.env.DEVELOP_BRANCH || 'main';
const TARGET_DIR = path.join(ROOT_DIR, 'public', 'preview');
const VERSION_FILE = path.join(TARGET_DIR, '_version.json');

function buildGitEnv() {
  if (!DEVELOP_READ_TOKEN || !DEVELOP_REPO_URL.startsWith('https://github.com/')) {
    return process.env;
  }
  const basicAuth = Buffer.from(`x-access-token:${DEVELOP_READ_TOKEN}`, 'utf8').toString('base64');
  return {
    ...process.env,
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basicAuth}`,
  };
}

function runGit(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    env: buildGitEnv(),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function clonePreviewFromOrigin(tmpDir) {
  try {
    // Fast path: partial shallow clone + sparse-checkout for preview/ only
    runGit(
      [
        'clone',
        '--depth',
        '1',
        '--branch',
        DEVELOP_BRANCH,
        '--single-branch',
        '--filter=blob:none',
        '--no-checkout',
        DEVELOP_REPO_URL,
        tmpDir,
      ],
      ROOT_DIR
    );
    runGit(['sparse-checkout', 'init', '--cone'], tmpDir);
    runGit(['sparse-checkout', 'set', 'preview'], tmpDir);
    runGit(['checkout', DEVELOP_BRANCH], tmpDir);
  } catch {
    // Fallback: standard shallow clone if partial clone is unsupported
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.mkdirSync(tmpDir, { recursive: true });
    runGit(
      ['clone', '--depth', '1', '--branch', DEVELOP_BRANCH, '--single-branch', DEVELOP_REPO_URL, tmpDir],
      ROOT_DIR
    );
  }
}

function readGitMetadata(sourceDir) {
  try {
    return {
      shortSha: runGit(['rev-parse', '--short', 'HEAD'], sourceDir),
      commitMsg: runGit(['log', '-1', '--format=%s'], sourceDir),
    };
  } catch {
    return {
      shortSha: (process.env.DEVELOP_SHA || 'unknown').trim() || 'unknown',
      commitMsg: 'local-directory-sync',
    };
  }
}

function main() {
  let sourceDir = '';
  let shouldCleanup = false;

  if (DEVELOP_DIR) {
    sourceDir = path.resolve(DEVELOP_DIR);
    if (!fs.existsSync(sourceDir)) {
      throw new Error(`DEVELOP_DIR does not exist: ${sourceDir}`);
    }
    console.log(`🔄 Syncing preview/ from local DEVELOP_DIR=${sourceDir}...`);
  } else {
    sourceDir = fs.mkdtempSync(path.join(os.tmpdir(), 'acapeak-develop-preview-'));
    shouldCleanup = true;
    console.log(`🔄 Fetching preview/ from ${DEVELOP_REPO_URL} (${DEVELOP_BRANCH})...`);
  }

  try {
    if (shouldCleanup) {
      clonePreviewFromOrigin(sourceDir);
    }

    const { shortSha, commitMsg } = readGitMetadata(sourceDir);
    const srcPreviewDir = path.join(sourceDir, 'preview');

    if (!fs.existsSync(srcPreviewDir)) {
      const originLabel = DEVELOP_DIR ? sourceDir : `${DEVELOP_REPO_URL} (${DEVELOP_BRANCH})`;
      throw new Error(`Directory preview/ not found in ${originLabel}`);
    }

    const htmlFiles = fs
      .readdirSync(srcPreviewDir, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isFile() &&
          entry.name !== '_headers' &&
          entry.name.toLowerCase().endsWith('.html')
      )
      .map((entry) => entry.name)
      .sort();

    if (!htmlFiles.includes('index.html')) {
      throw new Error('Missing preview/index.html in develop preview source');
    }

    // Clean public/preview/ completely so no stale files remain
    fs.mkdirSync(TARGET_DIR, { recursive: true });
    for (const existing of fs.readdirSync(TARGET_DIR)) {
      fs.rmSync(path.join(TARGET_DIR, existing), { recursive: true, force: true });
    }

    // Copy all HTML files from develop/preview/ (intentionally skip preview/_headers
    // so root public/_headers keeps Cache-Control: no-store, no-cache, must-revalidate)
    for (const fileName of htmlFiles) {
      fs.copyFileSync(path.join(srcPreviewDir, fileName), path.join(TARGET_DIR, fileName));
    }

    const versionStamp = {
      develop_sha: shortSha,
      develop_commit: commitMsg,
      synced_at: new Date().toISOString(),
    };
    fs.writeFileSync(VERSION_FILE, `${JSON.stringify(versionStamp, null, 2)}\n`, 'utf8');

    console.log(`✅ Synced ${htmlFiles.length} HTML files into public/preview/`);
    console.log(`   develop_sha:    ${shortSha}`);
    console.log(`   develop_commit: ${commitMsg}`);
    console.log(`   synced_at:      ${versionStamp.synced_at}`);
    console.log(`   version stamp:  public/preview/_version.json`);
  } finally {
    if (shouldCleanup) {
      fs.rmSync(sourceDir, { recursive: true, force: true });
    }
  }
}

try {
  main();
} catch (err) {
  console.error('❌ Preview sync failed:', err instanceof Error ? err.message : err);
  process.exit(1);
}
