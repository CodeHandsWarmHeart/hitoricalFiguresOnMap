#!/usr/bin/env node
/**
 * parse-md.mjs
 * 解析 first42.md → js/data/characters.js
 *
 * 使用：node scripts/parse-md.mjs <input.md> [output.js]
 *
 * 解析规则：
 *   - ## 人物名
 *   - ### 活动轨迹 → tracks[]
 *   - ### 一、xxx：yyy（年份） → events[]  + timeline nodes
 */

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (args.length < 1) {
  console.error('Usage: node parse-md.mjs <input.md> [output.js]');
  process.exit(1);
}

const inputPath = path.resolve(args[0]);
const outputPath = args.length > 1 ? path.resolve(args[1]) : path.join(path.dirname(inputPath), 'js/data/characters.js');

if (!fs.existsSync(inputPath)) { console.error('File not found:', inputPath); process.exit(1); }

const raw = fs.readFileSync(inputPath, 'utf8');
const lines = raw.split(/\r?\n/);

const SKIP_NAMES = new Set([
  '文档约定', '楚汉与三国', '第二批：汉唐至宋', '第三批：明清', '第四批：晚清与民国', '第五批：先秦',
  '秦汉之交', '两汉', '汉末三国', '唐宋', '明清', '晚清民国',
  '唐朝（15位）', '宋朝（15位）', '元朝（5位）', '明朝（10位）', '清朝（10位）', '近代（10位）', '民国（10位）',
  '百位名士第一人称自述（年份标注版·无图）',
]);

const NUMBER_MAP = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8 };

const KNOWN_LIFESPAN = {
  '项羽': { birth: -232, death: -202, dynasty: 'qinhanchu' },
  '刘邦': { birth: -256, death: -195, dynasty: 'qinhanchu' },
  '韩信': { birth: -231, death: -196, dynasty: 'qinhanchu' },
  '张良': { birth: -250, death: -186, dynasty: 'qinhanchu' },
  '萧何': { birth: -257, death: -193, dynasty: 'qinhanchu' },
  '范增': { birth: -277, death: -204, dynasty: 'qinhanchu' },
  '曹操': { birth: 155, death: 220, dynasty: 'sanguo' },
  '刘备': { birth: 161, death: 223, dynasty: 'sanguo' },
  '孙权': { birth: 182, death: 252, dynasty: 'sanguo' },
  '诸葛亮': { birth: 181, death: 234, dynasty: 'sanguo' },
  '周瑜': { birth: 175, death: 210, dynasty: 'sanguo' },
  '司马懿': { birth: 179, death: 251, dynasty: 'sanguo' },
  '司马迁': { birth: -145, death: -86, dynasty: 'han' },
  '张骞': { birth: -164, death: -114, dynasty: 'han' },
  '苏武': { birth: -140, death: -60, dynasty: 'han' },
  '霍去病': { birth: -140, death: -117, dynasty: 'han' },
  '班超': { birth: 32, death: 102, dynasty: 'donghan' },
  '杜甫': { birth: 712, death: 770, dynasty: 'tang' },
  '韩愈': { birth: 768, death: 824, dynasty: 'tang' },
  '柳宗元': { birth: 773, death: 819, dynasty: 'tang' },
  '范仲淹': { birth: 989, death: 1052, dynasty: 'song' },
  '文天祥': { birth: 1236, death: 1283, dynasty: 'song' },
  '王阳明': { birth: 1472, death: 1529, dynasty: 'ming' },
  '张居正': { birth: 1525, death: 1582, dynasty: 'ming' },
};

function parseYearStr(s) {
  s = s.trim();
  let m = s.match(/前\s*(\d+)\s*年/);
  if (m) return -parseInt(m[1]);
  m = s.match(/^约\s*前\s*(\d+)\s*年/);
  if (m) return -parseInt(m[1]);
  m = s.match(/约\s*前\s*(\d+)\s*年\s*—/);
  if (m) return -parseInt(m[1]);
  m = s.match(/^约\s*(\d+)\s*年/);
  if (m) return parseInt(m[1]);
  m = s.match(/^(\d+)\s*年/);
  if (m) return parseInt(m[1]);
  return null;
}

function slugify(name) {
  const map = {
    '司马迁': 'simaqian', '张骞': 'zhangqian', '苏武': 'suwu', '霍去病': 'huoqubing',
    '班超': 'banchao', '杜甫': 'dufu', '韩愈': 'hanyu', '柳宗元': 'liuzongyuan',
    '范仲淹': 'fanzhongyan', '文天祥': 'wentianxiang', '王阳明': 'wangyangming',
    '张居正': 'zhangjuzheng',
  };
  return map[name] || name.toLowerCase();
}

function guessDynasty(birth, death) {
  if (birth < -200) return 'qinhanchu';
  if (birth < 200) return 'han';
  if (death <= 280) return 'sanguo';
  if (birth >= 600 && death <= 907) return 'tang';
  if (birth >= 960 && death <= 1279) return 'song';
  if (birth >= 1200 && birth < 1370) return 'yuan';
  if (birth >= 1368 && birth < 1644) return 'ming';
  if (birth >= 1840) return 'jindai';   // 近代/民国（1840+）
  if (birth >= 1644) return 'qing';     // 清朝（1644-1840）
  return 'other';
}

// ---------- 切人物 ----------
const characters = [];
let current = null;

for (const line of lines) {
  const h2 = line.match(/^##\s+(.+?)\s*$/);
  if (h2) {
    let name = h2[1].trim();
    // 清洗：去掉 "第 N 位："、"陆游之后第11位：" 等前缀
    name = name.replace(/^[^：:]*第[一二三四五六七八九十百\d]+位[：:]\s*/, '').trim();
    if (SKIP_NAMES.has(name) || name.startsWith('文档约定')) continue;
    if (current) characters.push(current);
    current = { _name: name, _lines: [] };
    continue;
  }
  if (!current) continue;
  if (/^#\s/.test(line) && !/^##/.test(line)) continue;
  current._lines.push(line);
}
if (current) characters.push(current);

console.log(`[parse] Found ${characters.length} character blocks`);

// ---------- 解析 tracks ----------
function parseTracks(charsLines) {
  const tracks = [];
  let inTracks = false;
  let lastYear = null;

  for (const line of charsLines) {
    if (/^###\s*活动轨迹\s*$/.test(line)) { inTracks = true; continue; }
    // 遇到下一个 ## 或 #### 事件标题时关闭 tracks（新 md 格式）
    if (inTracks && /^#{2,4}\s/.test(line) && !/^###\s*活动轨迹/.test(line)) { inTracks = false; }
    if (!inTracks) continue;

    // 格式 A（first42.md）：- **前232年** — **江苏·宿迁**（下相，出生）
    // 格式 B（新 md）：    - **1893年** — 湖南·湘潭（生于韶山冲）
    // 格式 C（无省份）：   - **1918年** — 北京（北大图书馆）
    const m = line.match(/^\s*-\s*\*\*(.+?)\*\*\s*—\s*(?:\*\*)?([^*（(]+?)(?:\*\*)?\s*[（(](.+?)[）)]/);
    if (m) {
      const yearStr = m[1].trim();
      const placeStr = m[2].trim();
      const labelStr = m[3].trim();

      let year = parseYearStr(yearStr);
      if (year !== null) lastYear = year;
      else year = lastYear;

      // 多地点只取最后一个
      const places = placeStr.split(/[—\-]/).map(p => p.trim()).filter(Boolean);
      const lastPlace = places[places.length - 1];
      const parts = lastPlace.split(/[··]/).map(x => x.trim()).filter(Boolean);

      let province = '', city = '';
      if (parts.length >= 2) {
        province = parts[0];
        city = parts[parts.length - 1];
      } else if (parts.length === 1) {
        // 只有一个词：可能是直辖市（北京/上海/天津/重庆）或外国城市
        city = parts[0];
        const direct = ['北京', '上海', '天津', '重庆'];
        if (direct.includes(city)) {
          province = city;  // 直辖市省=市
        } else if (/^[^\u4e00-\u9fa5]/.test(city)) {
          province = city;  // 外国城市：省=城市名（如巴黎）
        }
      }

      if (city) {
        tracks.push({
          year: year ?? 0,
          province,
          city,
          label: labelStr,
          placeStr: lastPlace,
        });
      }
    }
  }
  return tracks;
}

// ---------- 解析 events ----------
function parseEvents(charsLines, characterName) {
  const events = [];
  let currentEvt = null;

  for (const line of charsLines) {
    // ### 或 #### 事件段开始
    const h3 = line.match(/^###+\s*([一二三四五六七八九十])[、\.]\s*(.+?)\s*$/);
    if (h3) {
      if (currentEvt) events.push(currentEvt);
      const num = h3[1];
      let fullTitle = (h3[2] || '').trim();

      // 提取末尾括号里的年份
      let evtYear = 0;
      const yearMatch = fullTitle.match(/[（(]([^)）]+?)[)）]\s*$/);
      if (yearMatch) {
        evtYear = parseYearStr(yearMatch[1]);
        fullTitle = fullTitle.replace(/[（(][^)）]+?[)）]\s*$/, '').trim();
      }

      // 提取冒号前后
      let subtitle = '';
      const colonIdx = fullTitle.search(/[:：]/);
      if (colonIdx >= 0) {
        subtitle = fullTitle.slice(colonIdx + 1).trim();
        fullTitle = fullTitle.slice(0, colonIdx).trim();
      }

      currentEvt = {
        num: NUMBER_MAP[num] || 1,
        numText: num,
        subtitle,
        title: subtitle ? `${num}、${fullTitle}：${subtitle}` : `${num}、${fullTitle}`,
        year: evtYear ?? 0,
        location: '',
        images: [],
        _textBuffer: '',
      };
      continue;
    }

    if (!currentEvt) continue;

    // 新 md 格式：**主要地点：XX（今XX）** — 提取 location
    if (/^\*\*主要地点[：:]/.test(line)) {
      const m = line.match(/主要地点[：:]\s*([^（(]+?)\s*[（(]今\s*([^)）]+?)[)）]/);
      if (m) {
        const m2 = m[2].trim();
        const parts = m2.split(/[··]/).map(x => x.trim()).filter(Boolean);
        currentEvt.location = parts.length >= 2 ? `${parts[0]}·${parts[parts.length - 1]}` : m2;
      } else {
        const m2 = line.match(/主要地点[：:]\s*([^*（(]+)/);
        if (m2) currentEvt.location = m2[1].trim();
      }
      continue;  // 不进 text
    }

    if (line.trim() === '' || /^#{1,4}\s/.test(line)) continue;
    if (line.startsWith('---')) continue;

    currentEvt._textBuffer += (currentEvt._textBuffer ? '\n' : '') + line.trim();
  }
  if (currentEvt) events.push(currentEvt);

  return events.map((e, i) => ({
    id: `evt_${i + 1}`,
    num: e.num,
    subtitle: e.subtitle,
    title: e.title,
    year: e.year,
    location: e.location,
    images: e.images,
    text: e._textBuffer,
  }));
}

// ---------- 构建 timeline nodes（统一事件蓝点 + 轨迹小竖杠）----------
function buildTimelineNodes(tracks, events) {
  const nodes = [];

  // 轨迹 → track node（一个 track 点 = 一个小竖杠）
  tracks.forEach((t, idx) => {
    nodes.push({
      nodeType: 'track',
      year: t.year,
      province: t.province,
      city: t.city,
      label: t.label || '',
      trackIndex: idx,
    });
  });

  // 事件 → event node（一个事件 = 一个蓝圆）
  events.forEach((ev, idx) => {
    nodes.push({
      nodeType: 'event',
      year: ev.year,
      title: ev.title,
      subtitle: ev.subtitle,
      eventIndex: idx,
      // 位置后面会填（尽量从 tracks 里找，找不到用 events[i].location）
      province: '',
      city: '',
    });
  });

  // 合并：同一个年份如果既有 track 又有 event → 合并成一个"既是蓝圆又带竖杠"的节点
  // 规则：优先保留 track 的 location 和 label
  const merged = [];
  // 按 (year, nodeType) 排序后合并
  nodes.sort((a, b) => a.year - b.year || (a.nodeType === 'track' ? -1 : 1));

  for (const n of nodes) {
    const last = merged[merged.length - 1];
    if (last && last.year === n.year &&
        ((last.nodeType === 'track' && n.nodeType === 'event') ||
         (last.nodeType === 'event' && n.nodeType === 'track'))) {
      // 合并成 event（蓝圆优先，因为用户要同时显示事件窗口）
      if (last.nodeType === 'track') {
        last.nodeType = 'event';
        last.eventIndex = n.eventIndex;
        last.title = n.title;
        last.subtitle = n.subtitle;
        // 保留 track 的 province/city/label（优先）
      } else {
        // last 是 event, n 是 track → 用 track 的 location 覆盖
        last.province = n.province || last.province;
        last.city = n.city || last.city;
        last.label = n.label || last.label;
        last.trackIndex = n.trackIndex;
        last.year = n.year; // 以 track 年份为准
      }
    } else {
      merged.push({ ...n });
    }
  }

  // 剩下的 event 节点如果还没 province/city → 从 tracks 里找同年份的，或者用 event.location
  merged.forEach(n => {
    if (n.nodeType === 'event' && (!n.province || !n.city)) {
      // 先找同 year 的 track
      const sameYearTrack = tracks.find(t => t.year === n.year);
      if (sameYearTrack) {
        n.province = sameYearTrack.province;
        n.city = sameYearTrack.city;
        if (!n.label) n.label = sameYearTrack.label;
      }
    }
  });

  // 最终按年份排序
  merged.sort((a, b) => a.year - b.year);

  return merged;
}

// ---------- 生成输出 ----------
const output = [];

for (const c of characters) {
  const lifespan = KNOWN_LIFESPAN[c._name] || null;
  const tracks = parseTracks(c._lines);
  const events = parseEvents(c._lines, c._name);

  let birth = lifespan ? lifespan.birth : (tracks.length > 0 ? tracks[0].year : 0);
  let death = lifespan ? lifespan.death : (tracks.length > 0 ? tracks[tracks.length - 1].year : 0);

  // 如果没给 lifespan，从事件推断
  if (!lifespan && events.length > 0) {
    if (!birth || birth === 0) birth = events[0].year || birth;
    if (!death || death === 0) death = events[events.length - 1].year || death;
  }

  // 事件位置回填（优先从 tracks 同年份的取）
  events.forEach(ev => {
    // 找同年份的 track
    const sameYear = tracks.find(t => t.year === ev.year);
    if (sameYear) {
      ev.location = `${sameYear.province}·${sameYear.city}`;
    } else {
      // 最近年份的 track
      const nearest = tracks.reduce((best, t) =>
        Math.abs(t.year - ev.year) < Math.abs(best.year - ev.year) ? t : best,
        tracks[0] || { province: '', city: '' }
      );
      if (nearest.province) ev.location = `${nearest.province}·${nearest.city}`;
    }
  });

  const nodes = buildTimelineNodes(tracks, events);

  output.push({
    id: slugify(c._name),
    name: c._name,
    name_cn: c._name,
    birth,
    death,
    dynasty: lifespan ? lifespan.dynasty : guessDynasty(birth, death),
    tracks,
    events,
    nodes,  // 新增！统一的时间轴可点击节点
  });

  console.log(`  ✓ ${c._name} (${birth}–${death}) — ${tracks.length} tracks, ${events.length} events, ${nodes.length} nodes`);
}

// ---------- 去重（重名人物：留 tracks 多的那个）----------
const seen = new Map();
const deduped = [];
for (const ch of output) {
  const nameKey = ch.name.replace(/（[^）]+）|\([^)]+\)/g, '').trim();  // 去掉括号里的庙号
  const exist = seen.get(nameKey);
  if (!exist) {
    seen.set(nameKey, ch);
    deduped.push(ch);
  } else {
    // 有重名：留 tracks 多的（数据更丰富）
    if ((ch.tracks?.length || 0) > (exist.tracks?.length || 0)) {
      const idx = deduped.indexOf(exist);
      deduped[idx] = ch;
      seen.set(nameKey, ch);
    }
  }
}
console.log(`\n[dedup] ${output.length} → ${deduped.length} characters`);

let js = `/**
 * 自动生成自 ${path.basename(inputPath)}
 * 不要手动编辑 — 重新运行 node scripts/parse-md.mjs 即可刷新
 */

window.HISTORY_DATA = window.HISTORY_DATA || {};

HISTORY_DATA.characters = ${JSON.stringify(deduped, null, 2)};
`;

fs.writeFileSync(outputPath, js, 'utf8');
console.log(`\n[done] Wrote ${outputPath}  (${(js.length / 1024).toFixed(1)} KB, ${output.length} characters)`);
