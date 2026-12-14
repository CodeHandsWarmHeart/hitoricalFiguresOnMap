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
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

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

step(1, 'parse-md.mjs（md → characters.js）', () => {
  run('node scripts/parse-md.mjs');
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
    // 构建 deploy 包
    const deployDir = path.join(ROOT, '_deploy');
    if (fs.existsSync(deployDir)) fs.rmSync(deployDir, { recursive: true });
    fs.mkdirSync(path.join(deployDir, 'public'), { recursive: true });
    
    fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(deployDir, 'public', 'index.html'));
    for (const d of ['css', 'js', 'data', 'images']) {
      fs.cpSync(path.join(ROOT, d), path.join(deployDir, 'public', d), { recursive: true });
    }
    fs.writeFileSync(path.join(deployDir, 'exec-config.json'), '{}');
    
    const cli = 'C:\\Users\\02\\.trae-cn\\plugins\\trae-remote-official\\deployment\\0.0.43\\skills\\deployment\\bin\\win32-x64\\trae-deploy.exe';
    const title = `云化部署 ${new Date().toISOString().slice(0,16).replace('T',' ')}`;
    run(`& "${cli}" deployments create --site-id 37ouyxc2ydbbtzmc3v5 --title "${title}" --description "云化:JSON拆出+R2对象存储+CDN加速" --type static-web --source-dir "${deployDir}" --execution-config "${deployDir}/exec-config.json" --app-tags 101,167,267`);
  });
} else {
  console.log('   ⏭ 跳过 Trae 部署');
}

console.log('\n🎉🎉🎉 全部完成！');
console.log('   下次只需要：node scripts/deploy-cloud.mjs');
