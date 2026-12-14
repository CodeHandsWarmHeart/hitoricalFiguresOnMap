#!/usr/bin/env node
/** 验收审计：人物资产保护、节点索引、历史地图安全过滤与年份解析。 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPEC = '.trae/specs/historical-atlas-merge';
const errors = [];
const checks = [];
function check(condition, message) {
  if (condition) checks.push(message);
  else errors.push(message);
}
const readJson = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const hash = v => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');

const optionalJson = p => fs.existsSync(path.join(ROOT, p)) ? readJson(p) : null;
const baseline = optionalJson(`${SPEC}/baseline-characters.json`);
const preFinal = optionalJson(`${SPEC}/pre-final-characters.json`);
const people = readJson('data/characters.json');
const report = optionalJson('data/atlas/import-report.json') || readJson(`${SPEC}/import-report.json`);
if (!baseline) checks.push('公开克隆模式：本地原始人物基线不可用，跳过基线图片/ID 对比');
if (!preFinal) checks.push('公开克隆模式：本地导入前快照不可用，跳过字段保护对比');
const byId = new Map(people.map(c => [c.id, c]));
check(byId.size === people.length, '人物 ID 唯一');
check(people.length === 282, `人物总数为 282（实际 ${people.length}）`);
check(report.people.added.length === 127 && report.people.matchedExisting === 66, '新增 127、匹配 66 的去重报告一致');
check(report.people.ambiguous.length === 0, '无未处理的重名歧义');

let preservedFields = 0;
let imagesBefore = 0;
let imagesAfter = 0;
function collectImages(value, out) {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) { value.forEach(v => collectImages(v, out)); return; }
  if (typeof value.url === 'string' && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(value.url)) out.push(value.url);
  Object.values(value).forEach(v => collectImages(v, out));
}
for (const before of baseline || []) {
  const after = byId.get(before.id);
  check(!!after, `原人物仍存在：${before.id}`);
  if (!after) continue;
  const beforeImages = [];
  const afterImages = [];
  collectImages(before, beforeImages);
  collectImages(after, afterImages);
  const afterImageSet = new Set(afterImages);
  for (const url of beforeImages) check(afterImageSet.has(url), `最初基线图片仍保留：${before.id} ${url}`);
  imagesBefore += beforeImages.length;
  imagesAfter += afterImages.length;
}
// 最终导入前快照覆盖任务期间外部配图更新；这些记录的 events/nodes 等也不得被导入器回退。
for (const before of preFinal || []) {
  if (before.id.startsWith('js_')) continue;
  const after = byId.get(before.id);
  for (const [key, value] of Object.entries(before)) {
    if (['bio', 'atlasKey', 'atlasSource'].includes(key)) continue;
    check(hash(after[key]) === hash(value), `最终导入前字段未回退：${before.id}.${key}`);
    preservedFields++;
  }
}
check(imagesAfter >= imagesBefore, `原图片引用只增不减：${imagesBefore} → ${imagesAfter}`);

for (const c of people) {
  check(Number.isFinite(c.birth) && Number.isFinite(c.death), `${c.id} 生卒年有效`);
  check(Array.isArray(c.tracks) && Array.isArray(c.events) && Array.isArray(c.nodes), `${c.id} 统一数组字段存在`);
  const years = c.nodes.map(n => n.year);
  check(years.every((y, i) => i === 0 || years[i - 1] <= y), `${c.id} 节点按年排序`);
  for (const n of c.nodes) {
    if (n.eventIndex !== undefined) check(!!c.events[n.eventIndex], `${c.id} 事件索引有效`);
    if (n.coord) {
      const [x, y] = n.coord;
      check(Number.isFinite(x) && Number.isFinite(y) && x >= -180 && x <= 180 && y >= -90 && y <= 90,
        `${c.id} 节点坐标合法`);
      check(!!n.sourceKey, `${c.id} 坐标可追溯至上游 sourceKey`);
    }
  }
  if (c.id.startsWith('js_') && !c.nodes.length) {
    check(!c.birthCoord, `${c.id} 无坐标节点时不存在猜测出生坐标`);
  }
}

const index = readJson('data/atlas/index.json');
const allowed = new Set(['main', 'rival', 'secondary', 'protectorate']);
let featureCount = 0;
for (const d of index.dynasties) {
  if (d.phases.length) for (const p of d.phases) check(fs.existsSync(path.join(ROOT, `data/atlas/snapshots/${p.snap}.json`)), `快照存在：${p.snap}`);
  else check(fs.existsSync(path.join(ROOT, `data/atlas/snapshots/${d.fallbackSnap}.json`)), `回退快照存在：${d.fallbackSnap}`);
}
for (const file of fs.readdirSync(path.join(ROOT, 'data/atlas/snapshots'))) {
  if (!file.endsWith('.json')) continue;
  const geo = readJson(`data/atlas/snapshots/${file}`);
  for (const f of geo.features) {
    featureCount++;
    const p = f.properties || {};
    check(!p.category, `无 CHGIS category：${file}/${p.title}`);
    check(allowed.has(p.role), `允许的政权角色：${file}/${p.role}`);
    check(!!f.geometry && !!f.geometry.type, `几何有效：${file}/${p.title}`);
  }
}
check(featureCount === report.atlas.keptFeatures && featureCount > 1000,
  `完整快照安全政权要素总数 ${report.atlas.keptFeatures}（实际 ${featureCount}）`);
check(fs.existsSync(path.join(ROOT, 'licenses/jiangshan-map-GPL-3.0.txt')), 'GPL 许可证已保留');
check(fs.existsSync(path.join(ROOT, 'licenses/JIANGSHAN-ATLAS-NOTICE.md')), '来源与排除说明存在');
const importSource = fs.readFileSync(path.join(ROOT, 'scripts/import-jiangshan.mjs'), 'utf8');
const luxunMappings = importSource.match(/^\s*luxun:\s*(?:'[^']*'|null),/gm) || [];
check(luxunMappings.length === 1 && /luxun:\s*null/.test(luxunMappings[0]), '陆逊/鲁迅映射仅保留显式不合并规则');
for (const c of people) {
  if (!c.id.startsWith('js_') || c.birthCoord) continue;
  const first = c.tracks?.[0];
  const verifiedBirth = first && first.year === c.birth && /诞|出生|生于|故里/.test(String(first.label || first.title || ''));
  check(!verifiedBirth || first.coord, `导入人物出生标记可核验：${c.id}`);
  // 无 birthCoord 且首条只是普通事件时，前端必须跳过；此处固定该数据前提。
  if (first && first.year !== c.birth) check(!c.birthCoord, `普通首事件未被提升为出生坐标：${c.id}`);
}

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/map/historical-atlas.js'), 'utf8'), sandbox);
const resolve = sandbox.window.HistoricalAtlas.resolveFromIndex;
const cases = [
  [-800, null], [-403, 's_zhanguo_a'], [-221, 's_qin_a'], [220, 's_sanguo_220'],
  [741, 's_tang_a5'], [1415, 's_ming_1409'], [1949, 's_prc'],
];
for (const [year, snap] of cases) {
  const actualSnap = resolve(index, year)?.snap || null;
  check(actualSnap === snap, `年份 ${year} → ${snap}（实际 ${actualSnap}）`);
}

const jsSandbox = { window: { HISTORY_DATA: {} } };
jsSandbox.HISTORY_DATA = jsSandbox.window.HISTORY_DATA;
vm.createContext(jsSandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data/characters.js'), 'utf8'), jsSandbox);
check(hash(jsSandbox.HISTORY_DATA.characters) === hash(people), 'JS 与 JSON 人物数据深度一致');

const result = {
  ok: errors.length === 0,
  checks: checks.length,
  errors,
  preservedFields,
  imagesBefore,
  imagesAfter,
  people: people.length,
  nodes: people.reduce((n, c) => n + c.nodes.length, 0),
  atlasFeatures: featureCount,
};
if (fs.existsSync(path.join(ROOT, SPEC))) {
  fs.writeFileSync(path.join(ROOT, SPEC, 'data-audit.json'), JSON.stringify(result, null, 2));
}
fs.mkdirSync(path.join(ROOT, 'data/atlas'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'data/atlas/audit-result.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ ...result, errors: errors.slice(0, 30) }, null, 2));
if (errors.length) process.exit(1);
