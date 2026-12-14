#!/usr/bin/env node
/**
 * 将三个 js/data 文件拆成纯 JSON（去掉 HISTORY_DATA.xxx = [] 包装）
 * 输出到 d:/website/data/ 目录，供云端存储用
 */
import fs from 'node:fs';

const ROOT = 'd:/website';

function stripJsWrapper(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  // 匹配 HISTORY_DATA.XXX = [...json...] or = {...json...};
  const match = src.match(/HISTORY_DATA\.\w+\s*=\s*([\s\S]+?);\s*$/);
  if (!match) { console.error('Cannot parse:', filePath); return null; }
  return match[1].trim();
}

const outDir = `${ROOT}/data`;
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

const files = [
  ['characters', `${ROOT}/js/data/characters.js`],
  ['locations',  `${ROOT}/js/data/locations.js`],
  ['dynasties',  `${ROOT}/js/data/dynasties.js`],
];

for (const [name, path] of files) {
  const json = stripJsWrapper(path);
  if (!json) continue;
  const outPath = `${outDir}/${name}.json`;
  fs.writeFileSync(outPath, json, 'utf8');
  
  // 原 .js 大小
  const old = fs.statSync(path).size;
  const newSize = fs.statSync(outPath).size;
  const gzipEst = Math.round(newSize * 0.25);  // gzip ≈ 25% 原始大小
  console.log(`${name}.json: ${(newSize/1024).toFixed(1)}KB (gzip ~${gzipEst}KB, 原 .js ${(old/1024).toFixed(1)}KB)`);
}

console.log('\n✅ 已输出到 d:/website/data/');
console.log('   三个文件：characters.json / locations.json / dynasties.json');
