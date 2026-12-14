#!/usr/bin/env node
/**
 * post-process-text.mjs
 * 对 characters.js 的 text 字段做两件事：
 *   1. 地名替换：**古名**（今今名）→ **今今名**
 *   2. Markdown 粗体 → HTML <strong>
 * 同时生成 AI 图片 prompt（存到每个 event.image_prompt 字段）
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const inputPath = path.resolve(projectRoot, process.argv[2] || 'js/data/characters.js');

let src = fs.readFileSync(inputPath, 'utf8');
const match = src.match(/HISTORY_DATA\.characters = (\[[\s\S]*\]);/);
if (!match) { console.error('Cannot parse characters.js'); process.exit(1); }
const characters = JSON.parse(match[1]);

let replacedTexts = 0;

characters.forEach(c => {
  c.events.forEach(ev => {
    // ========== 图片 prompt 生成 ==========
    ev._imagePrompt = buildPrompt(c, ev);

    if (!ev.text) return;
    let t = ev.text;
    let changed = false;
    const orig = t;

    // ========== 1. 地名替换 ==========
    // 1a. **古地名**（今今地名）— 注：中文括号全角/半角都有
    t = t.replace(
      /\*\*([^*]+?)\*\*\s*[（(]\s*今\s*([^)）]+?)\s*[)）]/g,
      (m, ancient, modern) => {
        changed = true;
        return `<strong>${modern.trim()}</strong>`;
      }
    );

    // 1b. 没有加粗标记的：古地名（今今地名）
    t = t.replace(
      /([^\s*，。！？；：""''（）()])\s*[（(]\s*今\s*([^)）]+?)\s*[)）]/g,
      (m, ancient, modern) => {
        changed = true;
        return modern.trim();
      }
    );

    // 1c. 匹配更复杂的括号内容（含"泛指"、"核心区域在今"等），提取最后一个"今..."/"在..."后的地点
    t = t.replace(
      /\*\*([^*]+?)\*\*\s*[（(]\s*([^)）]+?)\s*[)）]/g,
      (m, ancient, inside) => {
        // 尝试提取 "今XX" 或 "在今XX" 或 "核心在XX" 里的今地名
        const match1 = inside.match(/今\s*([^，。、；\s)）]+)/);
        const match2 = inside.match(/在今\s*([^，。、；\s)）]+)/);
        const modern = (match2 && match2[1]) || (match1 && match1[1]);
        if (modern && modern !== ancient) {
          changed = true;
          return `<strong>${modern.trim()}</strong>`;
        }
        return m;
      }
    );

    // 1d. 没加粗的括号（泛指...）也干掉括号内容
    t = t.replace(
      /\s*[（(]\s*泛指[^)）]*[)）]\s*/g,
      (m) => { changed = true; return ''; }
    );

    // ========== 2. Markdown ** → <strong> ==========
    t = t.replace(/\*\*([^*]+)\*\*/g, (m, txt) => {
      changed = true;
      return `<strong>${txt}</strong>`;
    });

    // 顺便把多余的空括号 () 删除
    t = t.replace(/\s*[（(]\s*[)）]\s*/g, '');
    // 还有可能残留的 (今..) 没匹配上的 —— 直接干掉
    t = t.replace(/\s*[（(]\s*今[^)）]*[)）]\s*/g, '');

    if (t !== orig) {
      ev.text = t;
      replacedTexts++;
    }
  });
});

function buildPrompt(c, ev) {
  // 从事件 text 提取关键信息
  const firstLine = (ev.text || '').slice(0, 80);
  const loc = ev.location || '';
  const year = ev.year || 0;
  const yStr = year < 0 ? `公元前${-year}年` : `公元${year}年`;

  const prompts = {
    // 肖像类 — 事件1 一般是身世
    default_portrait: `A cinematic classical Chinese portrait of ${c.name}, ${yStr}, traditional ink and color painting style, Ming dynasty portrait style, detailed face, simple light background, 4:3 aspect ratio`,
    // 场景类
    default_scene: `Ancient Chinese historical scene, ${c.name}, ${yStr}, ${loc}, traditional ink wash painting style, atmospheric, composition with depth, 16:9 aspect ratio`,
  };

  const kind = ev.num === 1 ? 'default_portrait' : 'default_scene';
  const prompt = prompts[kind];
  return prompt;
}

// 回写
let newSrc = src.replace(
  /HISTORY_DATA\.characters = \[[\s\S]*\];/,
  `HISTORY_DATA.characters = ${JSON.stringify(characters, null, 2)};`
);
fs.writeFileSync(inputPath, newSrc, 'utf8');
console.log(`[post-process] ${replacedTexts} texts reformatted`);
console.log(`[post-process] AI prompts generated for all ${characters.length}×5 events`);
console.log(`[post-process] Wrote ${inputPath}`);
