#!/usr/bin/env node
/**
 * build-site.mjs —— 生成可发布的静态站点目录
 *
 * 作用：
 *   1. 只复制运行时文件（index.html / css / js / data / images）
 *   2. 把 index.html 里的 __BUILD_VERSION__ 替换成版本号，
 *      给 css/js 和 fetch 的 JSON 加 ?v=版本，彻底避免 CDN/浏览器缓存旧资源
 *
 * 用法：
 *   node scripts/build-site.mjs --out _site
 *   node scripts/build-site.mjs --out /tmp/deploy/public --version abc1234
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const argv = process.argv.slice(2);
function arg(name, fallback = null) {
  const i = argv.indexOf(`--${name}`);
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  return fallback;
}

const outDir = path.resolve(ROOT, arg('out', '_site'));

// 版本号：优先 --version；否则 git short sha + 时间戳（保证本地每次部署也不同）
let version = arg('version');
if (!version) {
  let sha = 'local';
  try {
    sha = execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch { /* ignore */ }
  version = `${sha}-${Date.now().toString(36)}`;
}

// 图片 CDN：优先 --img-cdn，其次环境变量 IMG_CDN
// 特殊值 "jsdelivr"：自动解析为 https://cdn.jsdelivr.net/gh/owner/repo@<完整commit>/
// 固定到 commit 可避免 @main 的缓存延迟；图片随代码版本 immutable。
let imgCdn = arg('img-cdn', process.env.IMG_CDN || '');
// "direct" = 显式禁用 CDN，图片走站点同域
if (/^direct$/i.test(imgCdn)) imgCdn = '';
if (/^jsdelivr$/i.test(imgCdn)) {
  let repo = process.env.GITHUB_REPOSITORY || '';
  if (!repo) {
    try {
      const remote = execSync('git remote get-url origin', { cwd: ROOT, encoding: 'utf8' }).trim();
      const m = remote.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/i);
      if (m) repo = m[1];
    } catch { /* ignore */ }
  }
  const sha = process.env.GITHUB_SHA || (() => {
    try { return execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim(); }
    catch { return ''; }
  })();
  if (repo && sha) {
    imgCdn = `https://cdn.jsdelivr.net/gh/${repo}@${sha}/`;
  } else {
    console.warn('⚠️ jsDelivr 自动解析失败（缺 repo 或 sha），IMG_CDN 留空');
    imgCdn = '';
  }
}
if (imgCdn && !imgCdn.endsWith('/')) imgCdn += '/';
if (imgCdn && !/^https?:\/\//i.test(imgCdn)) {
  console.warn(`⚠️ 忽略非法 IMG_CDN（必须 http(s) 开头或 jsdelivr）: ${imgCdn}`);
  imgCdn = '';
}

// 清空并重建输出目录
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// index.html：替换版本占位符 + 图片 CDN 占位符
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.split('__BUILD_VERSION__').join(version);
html = html.split('__IMG_CDN__').join(imgCdn);
fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');

// 其余运行时目录原样复制
for (const dir of ['css', 'js', 'data', 'images', 'licenses']) {
  const src = path.join(ROOT, dir);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(outDir, dir), { recursive: true });
  }
}

console.log(`✅ 站点已构建: ${outDir}`);
console.log(`   版本号: ${version}`);
console.log(`   资源缓存击穿: css/js/data 均带 ?v=${version}`);
