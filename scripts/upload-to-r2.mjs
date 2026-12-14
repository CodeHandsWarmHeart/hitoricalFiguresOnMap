#!/usr/bin/env node
/**
 * upload-to-r2.mjs
 * 把 data/*.json + images/*.jpg 上传到 Cloudflare R2（对象存储，免费额度）
 * 用 AWS SDK v3（S3Client），R2 完全兼容 S3 API
 *
 * 使用前：
 *   1. 在 Cloudflare Dashboard 创建 R2 Bucket：https://dash.cloudflare.com/?to=/:account/r2/new
 *   2. 创建 API Token 拿到 ACCESS_KEY_ID + SECRET_ACCESS_KEY + ACCOUNT_ID
 *   3. 填到下面 CONFIG 或 .env 文件
 *   4. npm i @aws-sdk/client-s3 dotenv
 *   5. node scripts/upload-to-r2.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// 加载 .env（如果存在）—— 无需 dotenv 依赖；必须在读取 CONFIG 之前执行
const envPath = path.join(ROOT, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

// CONFIG —— 在 .env 之后读取（也可直接填这里，但推荐写 .env，.env 已被 gitignore）
const CONFIG = {
  accountId: process.env.R2_ACCOUNT_ID || '你的账户ID',
  accessKeyId: process.env.R2_ACCESS_KEY || '你的AccessKey',
  secretAccessKey: process.env.R2_SECRET_KEY || '你的SecretKey',
  bucket: process.env.R2_BUCKET || 'history-site',    // 你的 bucket 名
  publicUrl: process.env.R2_PUBLIC_URL || '',          // 公开访问地址（可选）如 https://pub-bucket.r2.dev/
};

// 需要上传的路径映射（本地相对路径 → R2 key）
const UPLOAD_MAP = [
  { local: 'data/characters.json', r2: 'data/characters.json', contentType: 'application/json' },
  { local: 'data/locations.json',  r2: 'data/locations.json',  contentType: 'application/json' },
  { local: 'data/dynasties.json',  r2: 'data/dynasties.json',  contentType: 'application/json' },
];

// 收集所有图片
function collectImages() {
  const map = [];
  const imgDir = path.join(ROOT, 'images');
  if (!fs.existsSync(imgDir)) return map;
  
  const dirs = fs.readdirSync(imgDir).filter(d => {
    const full = path.join(imgDir, d);
    return fs.statSync(full).isDirectory();
  });
  
  for (const dir of dirs) {
    const dirPath = path.join(imgDir, dir);
    const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.jpg'));
    for (const f of files) {
      map.push({
        local: `images/${dir}/${f}`,
        r2:    `images/${dir}/${f}`,
        contentType: 'image/jpeg',
      });
    }
  }
  return map;
}

async function uploadOne(s3, bucket, item) {
  const localPath = path.join(ROOT, item.local);
  if (!fs.existsSync(localPath)) {
    console.log(`  ⏭ 不存在，跳过: ${item.local}`);
    return null;
  }
  const Body = fs.readFileSync(localPath);
  await s3.putObject({
    Bucket: bucket,
    Key: item.r2,
    Body,
    ContentType: item.contentType,
    CacheControl: item.contentType.startsWith('image/') ? 'public, max-age=31536000, immutable'
                                                         : 'public, max-age=604800',
  });
  const sizeKB = Math.round(Body.length / 1024);
  return `  ✅ ${item.r2} (${sizeKB}KB)`;
}

async function main() {
  // 懒加载依赖（没装就提示）
  let S3Client, PutObjectCommand;
  try {
    const aws = await import('@aws-sdk/client-s3');
    S3Client = aws.S3Client;
    PutObjectCommand = aws.PutObjectCommand;
  } catch {
    console.error(`❌ 需要先装依赖：
  cd d:/website
  npm init -y
  npm i @aws-sdk/client-s3`);
    process.exit(1);
  }

  if (CONFIG.accountId.startsWith('你的')) {
    console.error('❌ 请先填 CONFIG 或 .env 里的 R2 凭据');
    console.error('   获取：https://dash.cloudflare.com/?to=/:account/r2/new');
    process.exit(1);
  }

  const s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${CONFIG.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: CONFIG.accessKeyId,
      secretAccessKey: CONFIG.secretAccessKey,
    },
  });

  const bucket = CONFIG.bucket;
  console.log(`📤 开始上传 → R2 bucket: ${bucket}`);
  
  // 先传 JSON 数据
  console.log('\n📄 JSON 数据：');
  for (const item of UPLOAD_MAP) {
    const line = await uploadOne(s3, bucket, item);
    if (line) console.log(line);
  }

  // 再传图片
  const images = collectImages();
  console.log(`\n🖼 图片：共 ${images.length} 张`);
  let done = 0;
  for (const item of images) {
    const line = await uploadOne(s3, bucket, item);
    if (line) console.log(line);
    done++;
    if (done % 20 === 0) console.log(`    ── ${done}/${images.length} ──`);
  }

  // 输出 IMG_CDN 配置提示
  let cdnBase;
  if (CONFIG.publicUrl) {
    cdnBase = CONFIG.publicUrl.endsWith('/') ? CONFIG.publicUrl : CONFIG.publicUrl + '/';
  } else {
    cdnBase = '';
  }
  console.log(`\n🎉 上传完成！`);
  if (cdnBase) {
    console.log(`   图片 CDN（IMG_CDN）：${cdnBase}`);
    console.log(`   已写入 .env 的 IMG_CDN（若 .env 存在）。重新部署即生效：`);
    console.log(`     node scripts/deploy-cloud.mjs --skip-r2`);
    // 自动把 IMG_CDN 写回 .env（保留其他行，不覆盖密钥）
    try {
      const envFile = path.join(ROOT, '.env');
      if (fs.existsSync(envFile)) {
        let txt = fs.readFileSync(envFile, 'utf8');
        if (/^IMG_CDN\s*=.*$/m.test(txt)) {
          txt = txt.replace(/^IMG_CDN\s*=.*$/m, `IMG_CDN=${cdnBase}`);
        } else {
          txt += `\nIMG_CDN=${cdnBase}\n`;
        }
        fs.writeFileSync(envFile, txt, 'utf8');
        console.log(`   ✅ 已更新 .env 中的 IMG_CDN`);
      }
    } catch (e) {
      console.warn(`   ⚠️ 自动写 .env 失败: ${e.message}`);
    }
    console.log(`\n   示例图片：${cdnBase}images/xiangyu/portrait.jpg`);
  } else {
    console.log(`   ⚠️ 未配置 R2_PUBLIC_URL，无法通过公网访问图片。`);
    console.log(`   请在 R2 bucket 设置里开启 "Public access / r2.dev" 或绑定自定义域名，`);
    console.log(`   然后把公开域名填入 .env 的 R2_PUBLIC_URL 和 IMG_CDN。`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
