#!/usr/bin/env node
/**
 * split-data-to-json.mjs  (v2)
 * 用 vm 沙箱真正执行 js/data/*.js，取出数据对象后 JSON.stringify
 * —— 这样即使源码里用了无引号键名/单引号/注释，也能生成合法 JSON。
 *
 * 输出：data/characters.json, locations.json, dynasties.json
 * 注意：只序列化纯数据字段，不序列化 getLocation/getDynastyByYear 函数。
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = 'd:/website';
const DATA_JS = path.join(ROOT, 'js/data');
const OUT = path.join(ROOT, 'data');
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

function loadInSandbox(file) {
  const code = fs.readFileSync(file, 'utf8');
  const sandbox = {
    window: {},
    console: { log() {}, warn() {}, error() {} },
  };
  sandbox.window.HISTORY_DATA = {};
  // 让裸 HISTORY_DATA 指向同一个对象（模拟浏览器全局）
  sandbox.HISTORY_DATA = sandbox.window.HISTORY_DATA;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: path.basename(file) });
  return sandbox.HISTORY_DATA;
}

const specs = [
  { key: 'characters', file: 'characters.js' },
  { key: 'locations',  file: 'locations.js'  },
  { key: 'dynasties',  file: 'dynasties.js'  },
];

for (const { key, file } of specs) {
  const full = path.join(DATA_JS, file);
  if (!fs.existsSync(full)) { console.error('缺少:', full); process.exit(1); }
  const hd = loadInSandbox(full);
  const value = hd[key];
  if (value == null) { console.error(`未取到 HISTORY_DATA.${key}`); process.exit(1); }

  const json = JSON.stringify(value, null, 2);
  // 写出前自检：必须能 parse 回来
  JSON.parse(json);

  const outPath = path.join(OUT, `${key}.json`);
  fs.writeFileSync(outPath, json, 'utf8');
  const kb = (Buffer.byteLength(json, 'utf8') / 1024).toFixed(1);
  const count = Array.isArray(value) ? `${value.length} 项` : `${Object.keys(value).length} 键`;
  console.log(`✅ ${key}.json  ${kb} KB  (${count})  — 合法 JSON 自检通过`);
}

console.log('\n完成：data/*.json');
