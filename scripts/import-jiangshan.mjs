#!/usr/bin/env node
/**
 * 从固定版本的 jiangshan-map 提取：
 * 1) 可再分发的政权 GeoJSON（排除 CHGIS/Hartwell category 图层）
 * 2) 真实人物档案、大事记坐标与详细行迹，并保守合并到现有人物数据
 *
 * 用法：
 *   node scripts/import-jiangshan.mjs --upstream .jiangshan-upstream
 *
 * 人物合并始终以 baseline-characters.json 为输入，因此可重复执行。
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const UPSTREAM = path.resolve(ROOT, arg('upstream', '.jiangshan-upstream'));
const BASELINE = path.resolve(ROOT, arg('baseline', '.trae/specs/historical-atlas-merge/baseline-characters.json'));
const REPORT = path.resolve(ROOT, arg('report', '.trae/specs/historical-atlas-merge/import-report.json'));
const EXPECTED_COMMIT = '2e621f3f3831dc5ca4d12399e9f0de08b8f05a03';
const ALLOWED_ROLES = new Set(['main', 'rival', 'secondary', 'protectorate']);
const ATLAS_PREFIX = '__js_atlas__:';
const UPSTREAM_URL = 'https://github.com/DeanChensj/jiangshan-map';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}
function listFiles(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) listFiles(full, predicate, out);
    else if (predicate(full)) out.push(full);
  }
  return out.sort();
}
function loadLore() {
  const sandbox = { window: {}, console: { log() {}, warn() {}, error() {} } };
  vm.createContext(sandbox);
  for (const file of ['map_data.js', 'lore_core.js', 'lore_detail.js']) {
    const full = path.join(UPSTREAM, 'js', file);
    assert(fs.existsSync(full), `缺少上游文件：${full}`);
    vm.runInContext(fs.readFileSync(full, 'utf8'), sandbox, { filename: file });
  }
  return sandbox.window;
}
function isSameValue(a, b) {
  return crypto.createHash('sha256').update(JSON.stringify(a)).digest('hex') ===
    crypto.createHash('sha256').update(JSON.stringify(b)).digest('hex');
}
function normalizeName(value) {
  return String(value || '')
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[\s·•]/g, '')
    .trim();
}
function aliasForms(name) {
  const forms = new Set();
  const raw = String(name || '').trim();
  const bare = normalizeName(raw);
  if (bare) forms.add(bare);
  const parenthesized = [...raw.matchAll(/[（(]([^）)]+)[）)]/g)].map(m => m[1]);
  parenthesized.forEach(v => { const n = normalizeName(v); if (n) forms.add(n); });
  // 孟尝君田文、信陵君魏无忌、晋文公重耳等：同时接受括号外的名字部分。
  const titleMatch = raw.match(/(?:君|公|王|侯)([\u4e00-\u9fa5]{2,3})$/);
  if (titleMatch) forms.add(normalizeName(titleMatch[1]));
  if (raw.includes('（')) {
    const before = normalizeName(raw.split(/[（(]/)[0]);
    if (before) forms.add(before);
  }
  return [...forms];
}
function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[ch]);
}
function validCoord(coord) {
  return Array.isArray(coord) && coord.length >= 2 &&
    Number.isFinite(Number(coord[0])) && Number.isFinite(Number(coord[1])) &&
    Number(coord[0]) >= -180 && Number(coord[0]) <= 180 &&
    Number(coord[1]) >= -90 && Number(coord[1]) <= 90;
}
function provinceFromModern(modern) {
  const provinces = ['北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江', '上海',
    '江苏', '浙江', '安徽', '福建', '江西', '山东', '河南', '湖北', '湖南', '广东', '广西',
    '海南', '重庆', '四川', '贵州', '云南', '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆',
    '台湾', '香港', '澳门'];
  const text = String(modern || '');
  return provinces.find(p => text.includes(p)) || '';
}

// 某些 upstream key 与现有组合称谓/同姓名记录需要明确指定；不按 lifespan 猜测。
const MANUAL_MATCH = {
  wangyangming: 'wangyangming',
  shangyang: '商鞅',
  qinshihuang: null,
  hanwudi: null,
  // 上游 luxun = 陆逊；现站 luxun = 鲁迅，绝不能因 ID 相同而合并。
  luxun: null,
  kongzi: '孔子',
  laozi: '老子',
  sunwu: '孙武',
  wuzixu: '伍子胥',
  quyuan: '屈原',
  baiqi: '白起',
  zhangyi: '张仪',
  suqin: '苏秦',
  sunbin: '孙膑',
  zhaowulingwang: '赵武灵王',
  goujian: '越王勾践',
  fuchai: '吴王夫差',
  zhugeliang: '诸葛亮',
  caocao: '曹操',
  liubei: '刘备',
  sunquan: '孙权',
  simayi: '司马懿',
  zhouyu: '周瑜',
  guanyu: null,
  zhangfei: null,
  zhaoyun: null,
  dufu: 'dufu',
  hanyu: 'hanyu',
  liuzongyuan: 'liuzongyuan',
  fanshengyan: 'fanzhongyan',
  wentianxiang: 'wentianxiang',
  yuefei: '岳飞',
  sushi: '苏轼',
  wanganshi: 'wanganshi',
  ouyangxiu: 'ouyangxiu',
  liqingzhao: 'liqingzhao',
  xinqiji: 'xinqiji',
  luyou: 'luyou',
  shenkuo: 'shenkuo',
  baozheng: 'baozheng',
  kouzhun: 'kouzhun',
  zhuyuanzhang: '朱元璋（明太祖）',
  zhuDi: '朱棣（明成祖）',
  zhudi: '朱棣（明成祖）',
  liuji: '刘基（刘伯温）',
  zhenghe: 'zhenghe',
  yuqian: 'yuqian',
  qijiguang: 'qijiguang',
  xuxiake: 'xiake',
  lishizhen: 'lishizhen',
  hairui: 'hairui',
  zhangjuzheng: 'zhangjuzheng',
  nurhachi: '努尔哈赤（清太祖）',
  huangtaiji: '皇太极（清太宗）',
  kangxi: '玄烨（康熙）',
  yongzheng: '胤禛（雍正）',
  qianlong: '弘历（乾隆）',
  jixiaolan: 'jixiaolan',
  heshen: 'heshen',
  linzexu: 'linzexu',
  zengguofan: 'zengguofan',
  zuozongtang: 'zuozongtang',
  sunyatsen: 'sunyatsen',
  huangxing: 'huangxing',
  songjiaoren: 'songjiaoren',
  caie: 'caie',
  yuanshikai: 'yuanshikai',
  duanqirui: 'duanqirui',
  caiyuanpei: 'caiyuanpei',
  liangqichao: 'liangqichao',
  zhangxueliang: 'zhangxueliang',
};

const DYNASTY_MAP = {
  zhanguo: 'zhanguo', qin: 'qin', xihan: 'han', donghan: 'donghan', sanguo: 'sanguo',
  xijin: 'xijin', dongjin: 'dongjin', nanbei: 'nanbei', sui: 'sui', tang: 'tang',
  wudai: 'wudai', beisong: 'beiSong', nansong: 'nanSong', yuan: 'yuan', ming: 'ming',
  qing: 'qing', roc: 'minguo', prc: 'minguo',
};

function extractAtlas(windowData, report) {
  const outDir = path.join(ROOT, 'data/atlas/snapshots');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const dynasties = (windowData.DYNASTY_DATA || []).map(d => ({
    key: d.key,
    title: d.title,
    fromYear: d.fromYear,
    toYear: d.toYear,
    phases: (d.phases || []).map(p => ({ until: p.until, snap: p.snap, overview: p.overview || '' })),
    fallbackSnap: `s_${d.key}`,
  }));
  const referenced = new Set();
  dynasties.forEach(d => {
    if (d.phases.length === 0) referenced.add(d.fallbackSnap);
    d.phases.forEach(p => referenced.add(p.snap));
  });

  // 上游 GeoJSON 目录中部分文件只是增量图层；完整疆域以 js/snapshots/<dynasty>.js
  // 的 polities 为准。prefectures/regions 属于 CHGIS/Hartwell 衍生数据，全部排除。
  const snapshotDir = path.join(UPSTREAM, 'js/snapshots');
  const snapshotFiles = listFiles(snapshotDir, f => f.endsWith('.js'));
  // 1949 等完整包快照不在朝代分片目录中；额外加载一次，Map 先到先得。
  const fullSnapshotFile = path.join(UPSTREAM, 'js/atlas_snapshots.js');
  if (fs.existsSync(fullSnapshotFile)) snapshotFiles.push(fullSnapshotFile);
  const snapshots = new Map();
  let sourcePolities = 0;
  let keptFeatures = 0;
  let excludedNeighbors = 0;
  let excludedPrefectures = 0;
  for (const file of snapshotFiles) {
    const sandbox = { window: {} };
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: path.basename(file) });
    const data = sandbox.window.ATLAS_SNAPSHOTS || {};
    for (const [snap, value] of Object.entries(data)) {
      if (!value || !Array.isArray(value.polities) || snapshots.has(snap)) continue;
      snapshots.set(snap, value);
    }
  }
  const missingSnaps = [];
  let writtenSnapshots = 0;
  const outputSnapshots = new Set([...referenced, ...snapshots.keys()]);
  for (const snap of outputSnapshots) {
    const value = snapshots.get(snap);
    if (!value) {
      if (referenced.has(snap)) missingSnaps.push(snap);
      continue;
    }
    const features = [];
    for (const polity of value.polities || []) {
      sourcePolities++;
      if (!ALLOWED_ROLES.has(polity.role)) { excludedNeighbors++; continue; }
      if (!polity.shape?.type || !polity.shape?.coordinates) continue;
      features.push({
        type: 'Feature',
        properties: {
          title: polity.title || '',
          tint: polity.tint || null,
          role: polity.role,
          ...(validCoord(polity.anchor) ? { anchor: polity.anchor.map(Number) } : {}),
        },
        geometry: polity.shape,
      });
      keptFeatures++;
    }
    excludedPrefectures += (value.prefectures || []).length + (value.regions || []).length;
    fs.writeFileSync(path.join(outDir, `${snap}.json`), JSON.stringify({
      type: 'FeatureCollection',
      caption: value.caption || '',
      note: value.note || '',
      features,
    }), 'utf8');
    writtenSnapshots++;
  }

  const source = {
    name: '江山时序 Jiangshan Atlas — 政权边界精简包',
    upstream: UPSTREAM_URL,
    upstreamCommit: EXPECTED_COMMIT,
    copyright: 'Copyright © 2026 DeanChensj and contributors',
    license: 'GPL-3.0',
    licenseFile: 'licenses/jiangshan-map-GPL-3.0.txt',
    correspondingSource: 'https://github.com/CodeHandsWarmHeart/hitoricalFiguresOnMap',
    extractedAt: 'deterministic-import',
    allowedRoles: [...ALLOWED_ROLES],
    excluded: 'All features with properties.category (CHGIS/Hartwell-derived commanderies/prefectures/etc.), and neighbor features.',
    boundaryNotice: '历史疆域为示意性复原，非测绘成果，不作为精确或权威边界依据。',
    upstreamSources: [
      'DeanChensj/jiangshan-map (GPL-3.0)',
      'aourednik/historical-basemaps (GPL-3.0)',
      'CHGIS V6 and Robert M. Hartwell China Historical GIS — excluded from this package; not redistributed',
    ],
  };
  writeJson(path.join(ROOT, 'data/atlas/SOURCE.json'), source);
  writeJson(path.join(ROOT, 'data/atlas/index.json'), {
    format: 1,
    ...source,
    dynasties,
  });
  const licenseSrc = path.join(UPSTREAM, 'LICENSE');
  assert(fs.existsSync(licenseSrc), '缺少上游 LICENSE');
  fs.mkdirSync(path.join(ROOT, 'licenses'), { recursive: true });
  fs.copyFileSync(licenseSrc, path.join(ROOT, 'licenses/jiangshan-map-GPL-3.0.txt'));

  report.atlas = {
    sourceSnapshotFiles: snapshotFiles.length,
    sourcePolities,
    keptFeatures,
    excludedNeighbors,
    excludedPrefecturesAndRegions: excludedPrefectures,
    writtenSnapshots,
    missingSnaps,
  };
  assert(missingSnaps.length === 0, `阶段表引用了不存在的快照：${missingSnaps.join(', ')}`);
}

function collectLocatedItems(profile, detail, journeys, milestones) {
  const items = [];
  const journey = journeys.find(j => j.key === profile.journeyKey || j.key === profile.key);
  if (journey) {
    (journey.stops || []).forEach((stop, index) => {
      if (!validCoord(stop.coord)) return;
      items.push({
        year: Number(stop.year),
        coord: stop.coord.map(Number),
        title: stop.titleZh || stop.ancientZh || '行迹',
        subtitle: stop.ancientZh || stop.modernZh || '行迹',
        location: [stop.ancientZh, stop.modernZh].filter(Boolean).join(' · '),
        text: stop.descZh || stop.titleZh || '',
        quote: stop.quoteZh || '',
        ancient: stop.ancientZh || '',
        modern: stop.modernZh || '',
        sourceType: 'journey',
        sourceKey: `journey:${journey.key}:${stop.year}:${index}`,
        isBirth: Number(stop.year) === profile.span?.[0] && /诞|出生|生于|故里/.test(`${stop.titleZh || ''}${stop.descZh || ''}`),
      });
    });
  }
  for (const milestone of milestones) {
    if (!(milestone.persons || []).includes(profile.key)) continue;
    let coord = null;
    if (validCoord(milestone.coord)) coord = milestone.coord.map(Number);
    else if (Array.isArray(milestone.siteCoords) && milestone.siteCoords.length === 1 && validCoord(milestone.siteCoords[0])) {
      coord = milestone.siteCoords[0].map(Number);
    }
    if (!coord) continue;
    const headline = milestone.headline || milestone.site || '历史事件';
    items.push({
      year: Number(milestone.year),
      coord,
      title: headline.length > 42 ? `${headline.slice(0, 41)}…` : headline,
      subtitle: milestone.site || '历史事件',
      location: milestone.site || '',
      text: headline,
      quote: '',
      ancient: milestone.site || '',
      modern: '',
      sourceType: 'milestone',
      sourceKey: `milestone:${milestone.dynasty}:${milestone.year}:${headline}`,
      isBirth: false,
    });
  }
  const seen = new Set();
  return items.filter(item => {
    if (!Number.isFinite(item.year)) return false;
    if (seen.has(item.sourceKey)) return false;
    seen.add(item.sourceKey);
    return true;
  }).sort((a, b) => a.year - b.year || a.sourceKey.localeCompare(b.sourceKey, 'zh-CN'));
}

function buildCharacter(profile, detail, items) {
  const [birth, death] = profile.span || [];
  assert(Number.isFinite(birth) && Number.isFinite(death), `人物 ${profile.key} 缺少年份`);
  const bio = detail?.descZh || profile.descZh || '';
  const events = items.map((item, index) => {
    const province = provinceFromModern(item.modern);
    return {
      id: `atlas_${profile.key}_${index + 1}`,
      num: index + 1,
      title: item.title,
      subtitle: item.subtitle,
      year: item.year,
      location: item.location,
      text: escapeHtml(item.text),
      images: [],
      sourceQuote: escapeHtml(item.quote),
      source: {
        type: item.sourceType,
        key: item.sourceKey,
        atlas: '江山时序',
        url: `https://deanchen.me/jiangshan-map/?person=${encodeURIComponent(profile.key)}`,
      },
      coord: item.coord,
      ancientName: item.ancient,
      modernName: item.modern,
      ...(province ? { province } : {}),
      _imported: true,
    };
  });
  const tracks = events.map(ev => ({
    year: ev.year,
    province: ev.province || '',
    city: '',
    label: ev.subtitle,
    placeStr: ev.location,
    coord: ev.coord,
    sourceKey: ev.source.key,
  }));
  const nodes = events.map((ev, eventIndex) => ({
    nodeType: 'event',
    year: ev.year,
    province: ev.province || '',
    city: '',
    coord: ev.coord,
    label: ev.subtitle,
    eventIndex,
    title: ev.title,
    subtitle: ev.subtitle,
    sourceKey: ev.source.key,
  }));
  const birthItem = items.find(i => i.isBirth);
  return {
    id: `js_${profile.key}`,
    name: profile.zh,
    name_cn: profile.zh,
    aliases: profile.aliases || [],
    birth,
    death,
    dynasty: DYNASTY_MAP[profile.dynastyKey] || 'other',
    bio,
    atlasKey: profile.key,
    atlasSource: {
      key: profile.key,
      commit: EXPECTED_COMMIT,
      url: `https://deanchen.me/jiangshan-map/?person=${encodeURIComponent(profile.key)}`,
      license: 'GPL-3.0',
    },
    ...(birthItem ? { birthCoord: birthItem.coord } : {}),
    tracks,
    events,
    nodes,
  };
}

function mergePeople(windowData, report) {
  const baseline = readJson(BASELINE);
  assert(Array.isArray(baseline) && baseline.length > 0, 'baseline 人物数据无效');
  const originalById = new Map(baseline.map(c => [c.id, c]));
  assert(originalById.size === baseline.length, 'baseline 存在重复 ID');

  // 若工作区里已有其他任务（例如配图回写）更新过的人物，保留这些更新。
  // baseline 仅用于长期资产统计；本轮所有现有记录以 latestExisting 为不可修改基准。
  const currentFile = path.join(ROOT, 'data/characters.json');
  const latestExisting = fs.existsSync(currentFile) ? readJson(currentFile) : baseline;
  const latestById = new Map((Array.isArray(latestExisting) ? latestExisting : []).map(c => [c.id, c]));
  const sourcePeople = baseline.map(original => latestById.get(original.id) || original);
  const baselineIds = new Set(baseline.map(c => c.id));
  for (const extra of latestExisting) {
    if (!baselineIds.has(extra.id) && !extra.id.startsWith('js_')) sourcePeople.push(extra);
  }

  const aliasIndex = new Map();
  for (const c of sourcePeople) {
    for (const form of aliasForms(c.name)) {
      if (!aliasIndex.has(form)) aliasIndex.set(form, []);
      aliasIndex.get(form).push(c);
    }
  }
  const profiles = (windowData.ATLAS_LORE_DATA?.PERSON_PROFILES || []);
  const details = windowData.ATLAS_LORE_DATA?.PERSON_DETAILS || {};
  const journeys = windowData.ATLAS_LORE_DATA?.HISTORICAL_JOURNEYS || [];
  const milestones = [];
  for (const dynasty of windowData.DYNASTY_DATA || []) {
    for (const m of dynasty.milestones || []) milestones.push({ ...m, dynasty: dynasty.key });
  }

  const people = sourcePeople.map(c => ({ ...c }));
  const existingById = new Map(people.map(c => [c.id, c]));
  const preservationInput = new Map(sourcePeople.map(c => [c.id, c]));
  const usedAtlasKeys = new Set();
  const matches = [];
  const added = [];
  const ambiguous = [];
  const excluded = [];
  let locatedNew = 0;
  let nodeCount = 0;

  for (const profile of profiles) {
    if (profile.isStory || profile.isRelic) {
      excluded.push({ key: profile.key, name: profile.zh, reason: profile.isRelic ? 'relic' : 'story/event' });
      continue;
    }
    const manual = Object.prototype.hasOwnProperty.call(MANUAL_MATCH, profile.key) ? MANUAL_MATCH[profile.key] : undefined;
    let candidates = [];
    if (manual) {
      const target = sourcePeople.find(c => c.id === manual || c.name === manual);
      if (target) candidates = [target];
    }
    // 显式 ID 可能来自旧版 slug；找不到时仍回退到姓名/别名，避免重复新增。
    if (candidates.length === 0 && manual !== null) {
      const forms = new Set([
        normalizeName(profile.zh),
        ...(profile.aliases || []).map(normalizeName),
      ]);
      const ids = new Set();
      for (const form of forms) {
        for (const c of aliasIndex.get(form) || []) ids.add(c.id);
      }
      candidates = [...ids].map(id => latestById.get(id) || originalById.get(id));
    }

    if (candidates.length > 1) {
      ambiguous.push({ key: profile.key, name: profile.zh, candidates: candidates.map(c => ({ id: c.id, name: c.name })) });
      candidates = [];
    }
    if (candidates.length === 1) {
      const original = candidates[0];
      const target = existingById.get(original.id);
      target.bio = target.bio || details[profile.key]?.descZh || profile.descZh || '';
      target.atlasKey = target.atlasKey || profile.key;
      target.atlasSource = {
        key: profile.key,
        commit: EXPECTED_COMMIT,
        url: `https://deanchen.me/jiangshan-map/?person=${encodeURIComponent(profile.key)}`,
        license: 'GPL-3.0',
      };
      usedAtlasKeys.add(profile.key);
      matches.push({ key: profile.key, name: profile.zh, id: original.id, existingName: original.name });
      continue;
    }

    const items = collectLocatedItems(profile, details[profile.key], journeys, milestones);
    const person = buildCharacter(profile, details[profile.key], items);
    assert(!existingById.has(person.id), `新人物 ID 冲突：${person.id}`);
    people.push(person);
    existingById.set(person.id, person);
    usedAtlasKeys.add(profile.key);
    added.push({
      key: profile.key,
      name: profile.zh,
      id: person.id,
      birth: person.birth,
      death: person.death,
      events: person.events.length,
      nodes: person.nodes.length,
      located: person.events.length > 0,
    });
    if (person.events.length) locatedNew += 1;
    nodeCount += person.nodes.length;
  }

  // 数据完整性与已有资产保护（以本次导入前磁盘上的最新记录为准）。
  for (const original of sourcePeople) {
    const merged = existingById.get(original.id);
    for (const [key, value] of Object.entries(original)) {
      if (['bio', 'atlasKey', 'atlasSource'].includes(key)) continue;
      assert(isSameValue(merged[key], value), `现有人物 ${original.id} 的字段 ${key} 被修改`);
    }
  }
  const ids = new Set();
  const atlasKeys = new Set();
  for (const c of people) {
    assert(c.id && !ids.has(c.id), `人物 ID 为空或重复：${c.id}`);
    ids.add(c.id);
    if (c.atlasKey) {
      assert(!atlasKeys.has(c.atlasKey), `atlasKey 重复：${c.atlasKey}`);
      atlasKeys.add(c.atlasKey);
    }
    assert(Number.isFinite(c.birth) && Number.isFinite(c.death), `${c.id} 生卒年无效`);
    c.tracks = c.tracks || [];
    c.events = c.events || [];
    c.nodes = c.nodes || [];
    for (const ev of c.events) {
      if (ev.coord) assert(validCoord(ev.coord), `${c.id} 非法事件坐标`);
    }
    const years = c.nodes.map(n => n.year);
    assert(years.every((y, i) => i === 0 || years[i - 1] <= y), `${c.id} 节点未排序`);
    for (const n of c.nodes) {
      if (n.eventIndex !== undefined) {
        assert(c.events[n.eventIndex], `${c.id} 失效 eventIndex ${n.eventIndex}`);
      }
      if (n.coord) assert(validCoord(n.coord), `${c.id} 非法节点坐标`);
    }
    if (c.atlasKey && c.id.startsWith('js_') && c.nodes.length === 0) {
      assert(!c.birthCoord, `${c.id} 无节点却有猜测出生坐标`);
    }
  }

  const images = value => {
    const found = [];
    const walk = x => {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) { x.forEach(walk); return; }
      if (typeof x.url === 'string' && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(x.url)) found.push(x.url);
      Object.values(x).forEach(walk);
    };
    walk(value);
    return found.sort();
  };
  const beforeImages = images(sourcePeople);
  const afterImages = images(people);
  assert(isSameValue(beforeImages, afterImages), '迁移后原有图片 URL 集合发生变化');

  const js = `/**\n * 自动生成：请运行 node scripts/import-jiangshan.mjs\n * 现有人物内容以迁移前基线为准，新增人物来自江山时序（GPL-3.0）。\n * 不要手工编辑本文件；data/characters.json 是同一数据的 JSON 副本。\n */\n\nwindow.HISTORY_DATA = window.HISTORY_DATA || {};\n\nHISTORY_DATA.characters = ${JSON.stringify(people, null, 2)};\n`;
  fs.writeFileSync(path.join(ROOT, 'js/data/characters.js'), js, 'utf8');
  writeJson(path.join(ROOT, 'data/characters.json'), people);

  // 回读沙箱，验证 JS/JSON 一致。
  const sandbox = { window: {}, console: { log() {}, warn() {}, error() {} } };
  sandbox.window.HISTORY_DATA = {};
  sandbox.HISTORY_DATA = sandbox.window.HISTORY_DATA;
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox, { filename: 'characters.js' });
  assert(isSameValue(sandbox.HISTORY_DATA.characters, people), 'JS 与 JSON 人物数据不一致');

  report.people = {
    baseline: baseline.length,
    upstreamProfiles: profiles.length,
    upstreamHumans: profiles.length - excluded.length,
    matchedExisting: matches.length,
    added: added.length,
    excludedNonPeople: excluded.length,
    ambiguous: ambiguous.length,
    locatedNew,
    unlocatedNew: added.length - locatedNew,
    newNodes: nodeCount,
    total: people.length,
    totalEvents: people.reduce((n, c) => n + c.events.length, 0),
    totalNodes: people.reduce((n, c) => n + c.nodes.length, 0),
    originalImageReferences: beforeImages.length,
    matches,
    added,
    ambiguous,
    excluded,
  };
  if (ambiguous.length) {
    console.warn(`⚠️  ${ambiguous.length} 个重名歧义已作为独立新人物保留，请查看报告`);
  }
}

function main() {
  assert(fs.existsSync(UPSTREAM), `找不到上游目录：${UPSTREAM}`);
  assert(fs.existsSync(BASELINE), `找不到迁移前基线：${BASELINE}`);
  const gitHead = (() => {
    try {
      return execFileSync('git', ['-C', UPSTREAM, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    } catch { return null; }
  })();
  if (gitHead && gitHead !== EXPECTED_COMMIT) {
    console.warn(`⚠️  上游版本为 ${gitHead}，脚本验证基线为 ${EXPECTED_COMMIT}；请重新核对结构和许可。`);
  }
  const windowData = loadLore();
  const report = { upstreamCommit: gitHead || EXPECTED_COMMIT, expectedCommit: EXPECTED_COMMIT };
  extractAtlas(windowData, report);
  mergePeople(windowData, report);
  writeJson(REPORT, report);
  console.log('✅ 历史疆域:', JSON.stringify(report.atlas));
  console.log('✅ 人物合并:', JSON.stringify({
    baseline: report.people.baseline,
    humans: report.people.upstreamHumans,
    matched: report.people.matchedExisting,
    added: report.people.added,
    ambiguous: report.people.ambiguous,
    locatedNew: report.people.locatedNew,
    unlocatedNew: report.people.unlocatedNew,
    total: report.people.total,
    nodes: report.people.totalNodes,
  }));
  console.log(`📄 详细报告：${path.relative(ROOT, REPORT)}`);
}

main();
