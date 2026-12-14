#!/usr/bin/env node
/**
 * download-images.mjs
 * 从 characters.js 中提取所有图片 URL → 下载到 assets/images/ → 改写成本地相对路径
 *
 * 使用：node scripts/download-images.mjs [characters.js 路径]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

const inputPath = path.resolve(projectRoot, process.argv[2] || 'js/data/characters.js');
const outDir = path.resolve(projectRoot, 'assets/images');

if (!fs.existsSync(inputPath)) {
  console.error('File not found:', inputPath);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });

// 读取 characters.js → 提取数组
let src = fs.readFileSync(inputPath, 'utf8');
const match = src.match(/HISTORY_DATA\.characters = (\[[\s\S]*\]);/);
if (!match) { console.error('Cannot parse characters.js'); process.exit(1); }
const characters = JSON.parse(match[1]);

// 收集所有图片
const urlSet = new Map(); // url → { url, localName }

characters.forEach(c => {
  c.events.forEach(ev => {
    (ev.images || []).forEach(img => {
      if (img.url && !urlSet.has(img.url)) {
        const m = img.url.match(/\/([A-Za-z0-9_\-\.]+)$/);
        let fname = m ? m[1] : 'image.jpg';
        // 防止重名
        let final = fname;
        let counter = 1;
        while ([...urlSet.values()].some(x => x.localName === final)) {
          const dot = fname.lastIndexOf('.');
          final = fname.slice(0, dot) + '_' + counter + fname.slice(dot);
          counter++;
        }
        urlSet.set(img.url, { url: img.url, localName: final });
      }
    });
  });
});

console.log(`Found ${urlSet.size} unique image URLs to download`);

// 下载（带超时 + 重试）
const agent = fetch; // Node 18+ built-in

async function download() {
  let ok = 0, fail = 0;
  const mapping = {}; // oldUrl → newLocalPath

  for (const [oldUrl, meta] of urlSet.entries()) {
    const localPath = path.join(outDir, meta.localName);
    const localRel = `assets/images/${meta.localName}`;
    mapping[oldUrl] = localRel;

    // 已下载过就跳过
    if (fs.existsSync(localPath) && fs.statSync(localPath).size > 100) {
      ok++;
      continue;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      const resp = await fetch(oldUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });
      clearTimeout(timer);

      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const buf = Buffer.from(await resp.arrayBuffer());

      // Wikimedia Commons 很多是 SVG 占位符 — 跳过
      if (buf.length < 5000 && buf.toString('utf8').includes('svg')) {
        console.log(`  SKIP (SVG placeholder): ${meta.localName}`);
        fail++;
        continue;
      }

      fs.writeFileSync(localPath, buf);
      ok++;
      console.log(`  ✓ ${meta.localName} (${(buf.length / 1024).toFixed(1)} KB)`);
    } catch (err) {
      fail++;
      console.log(`  ✗ ${meta.localName}: ${err.message}`);
    }
  }

  console.log(`\nDownloaded: ${ok} ok, ${fail} failed`);

  // 改写 characters.js 里的 URL
  console.log('\nRewriting characters.js with local paths...');
  let newSrc = src;
  let replaced = 0;
  for (const [oldUrl, newUrl] of Object.entries(mapping)) {
    if (fs.existsSync(path.join(outDir, path.basename(newUrl)))) {
      newSrc = newSrc.split(oldUrl).join(newUrl);
      replaced++;
    }
  }
  fs.writeFileSync(inputPath, newSrc, 'utf8');
  console.log(`Replaced ${replaced} URLs`);
}

download().catch(e => console.error(e));
