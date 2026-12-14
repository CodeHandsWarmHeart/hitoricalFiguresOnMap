#!/usr/bin/env node
/**
 * deploy-cloud.mjs —— 一键云化部署
 * 
 * 流程：
 *   1. parse-md.mjs        (md → characters.js)
 *   2. post-process-text   (清洗文本)
 *   3. wire-local-images   (肖像图 wire)
 *   4. wire-event-images   (事件图 wire)
 *   5. split-data-to-json  (拆 JSON → data/*.json)
 *   6. upload-to-r2        (上传 data/*.json + images/* 到 Cloudflare R2)
 *   7. trae-deploy         (部署静态站到 Trae)
 * 
 * 用法：
 *   node scripts/deploy-cloud.mjs [--skip-images] [--skip-r2]
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// 加载 .env（如果存在）—— 简单实现，无需 dotenv 依赖
const envPath = path.join(ROOT, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

const args = new Set(process.argv.slice(2));
const SKIP_IMAGES = args.has('--skip-images');
const SKIP_R2 = args.has('--skip-r2');
const SKIP_TRAE = args.has('--skip-trae');

function step(num, name, fn) {
  const tag = `\n🔹 Step ${num}: ${name}`;
  console.log(tag);
  const t0 = Date.now();
  try {
    fn();
    console.log(`   ✅ 完成 (${Date.now()-t0}ms)`);
  } catch (e) {
    console.error(`   ❌ 失败:`, e.message);
    process.exit(1);
  }
}

function run(cmd, cwd = ROOT) {
  return execSync(cmd, { cwd, encoding: 'utf8', stdio: 'inherit' });
}

// ===== 执行 =====
console.log('╔══════════════════════════════════════════════════╗');
console.log('║     🏯 中国历史人物地图 —— 一键云化部署           ║');
console.log('╚══════════════════════════════════════════════════╝');

step(1, '合并所有 md + parse-md（→ characters.js）', () => {
  // 自动收集人物 md（all.md 是旧的大合集，排除以免重复；只用各分批源稿）
  const mdFiles = fs.readdirSync(ROOT)
    .filter(f => f.endsWith('.md') && f !== 'all.md' && !f.startsWith('_') && f !== 'README.md')
    .sort();
  if (mdFiles.length === 0) {
    console.log('   ⚠️ 未找到 md 源稿，跳过解析（沿用现有 characters.js）');
    return;
  }
  const combined = mdFiles
    .map(f => `\n\n<!-- ===== 来源：${f} ===== -->\n\n` + fs.readFileSync(path.join(ROOT, f), 'utf8'))
    .join('\n');
  const combinedPath = path.join(ROOT, '_combined_all.md');
  fs.writeFileSync(combinedPath, combined, 'utf8');
  console.log(`   合并 ${mdFiles.length} 个 md: ${mdFiles.join(', ')}`);
  run(`node scripts/parse-md.mjs "${combinedPath}"`);
  fs.unlinkSync(combinedPath);   // 用完即删（临时文件）
});

step(2, 'post-process-text（清洗文本）', () => {
  run('node scripts/post-process-text.mjs');
});

step(3, 'wire-local-images（肖像图 wire）', () => {
  run('node scripts/wire-local-images.mjs');
});

if (!SKIP_IMAGES) {
  step(4, 'wire-event-images（事件图 wire）', () => {
    run('node scripts/wire-event-images.mjs');
  });
} else {
  console.log('   ⏭ 跳过事件图 wire');
}

step(5, 'split-data-to-json（拆 JSON）', () => {
  run('node scripts/split-data-to-json.mjs');
});

if (!SKIP_R2) {
  step(6, 'upload-to-r2（上传对象存储）', () => {
    run('node scripts/upload-to-r2.mjs');
  });
} else {
  console.log('   ⏭ 跳过 R2 上传');
}

if (!SKIP_TRAE) {
  step(7, 'trae-deploy（部署静态站）', () => {
    // 构建 deploy 包 —— Trae CLI 要求 source-dir 必须在系统临时目录下
    const deployDir = path.join(os.tmpdir(), `trae-deploy-cloud-${Date.now()}`);
    fs.mkdirSync(path.join(deployDir, 'public'), { recursive: true });
    
    fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(deployDir, 'public', 'index.html'));
    for (const d of ['css', 'js', 'data', 'images']) {
      fs.cpSync(path.join(ROOT, d), path.join(deployDir, 'public', d), { recursive: true });
    }
    fs.writeFileSync(path.join(deployDir, 'exec-config.json'), '{}');
    
    const cli = 'C:\\Users\\02\\.trae-cn\\plugins\\trae-remote-official\\deployment\\0.0.43\\skills\\deployment\\bin\\win32-x64\\trae-deploy.exe';
    const title = `云化部署 ${new Date().toISOString().slice(0,16).replace('T',' ')}`;
    // execSync 在 Windows 走 cmd.exe，不能用 PowerShell 的 & 调用符；路径加引号直接执行
    run(`"${cli}" deployments create --site-id 37ouyxc2ydbbtzmc3v5 --title "${title}" --description "云化:JSON数据层+CDN支持" --type static-web --source-dir "${deployDir}" --execution-config "${path.join(deployDir, 'exec-config.json')}" --app-tags 101,167,267`);
  });
} else {
  console.log('   ⏭ 跳过 Trae 部署');
}

console.log('\n🎉🎉🎉 全部完成！');
console.log('   下次只需要：node scripts/deploy-cloud.mjs');
