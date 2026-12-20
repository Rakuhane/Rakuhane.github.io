// 图片处理工具：把 public/images/ 下的原始照片压缩为 WebP，并生成缩略图。
// 用法：
//   npm run images:optimize
// 输入：
//   public/images/memories/<YYYY-MM-DD>/*.{jpg,jpeg,png,webp}
//   public/images/avatars/*.{jpg,jpeg,png,webp}
//   public/images/cover/*.{jpg,jpeg,png,webp}
// 输出：
//   public/images/optimized/memories/<YYYY-MM-DD>/<name>.webp      大图（最长边 2000px）
//   public/images/optimized/memories/<YYYY-MM-DD>/<name>.thumb.webp 缩略图（最长边 640px）
//   public/images/optimized/avatars/<name>.webp                     头像（最长边 320px）
//   public/images/optimized/cover/<name>.webp                       封面（最长边 2200px）
// 说明：
//   - 只压缩、不裁剪，保留原始宽高比；
//   - 已是最新的文件会跳过（按修改时间判断）；
//   - 不会删除原始文件。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const publicDir = path.join(projectRoot, 'public');
const imageRoot = path.join(publicDir, 'images');

const LARGE_MAX = 2000;
const THUMB_MAX = 640;
const AVATAR_MAX = 320;
const COVER_MAX = 2200;

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const WEBP_OPTIONS = { quality: 82, effort: 4, smartSubsample: true };
const THUMB_OPTIONS = { quality: 74, effort: 4, smartSubsample: true };

function isImage(name) {
  return IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase());
}

function listImages(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && isImage(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}

function isFresh(source, target) {
  if (!fs.existsSync(target)) return false;
  return fs.statSync(target).mtimeMs >= fs.statSync(source).mtimeMs;
}

async function encode(source, target, maxSize, options) {
  if (isFresh(source, target)) {
    return { skipped: true };
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const info = await sharp(source)
    .rotate()
    .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
    .webp(options)
    .toFile(target);
  return { skipped: false, info };
}

function stemOf(name) {
  return path.basename(name, path.extname(name));
}

async function main() {
  if (!fs.existsSync(imageRoot)) {
    console.log('未找到 public/images 目录，跳过。');
    return;
  }

  let processed = 0;
  let skipped = 0;

  // 1. 回忆照片：大图 + 缩略图
  const memoriesDir = path.join(imageRoot, 'memories');
  if (fs.existsSync(memoriesDir)) {
    for (const dateDir of fs.readdirSync(memoriesDir, { withFileTypes: true })) {
      if (!dateDir.isDirectory()) continue;
      const srcDir = path.join(memoriesDir, dateDir.name);
      const outDir = path.join(imageRoot, 'optimized', 'memories', dateDir.name);
      for (const name of listImages(srcDir)) {
        const stem = stemOf(name);
        const src = path.join(srcDir, name);
        const large = path.join(outDir, `${stem}.webp`);
        const thumb = path.join(outDir, `${stem}.thumb.webp`);
        const r1 = await encode(src, large, LARGE_MAX, WEBP_OPTIONS);
        const r2 = await encode(src, thumb, THUMB_MAX, THUMB_OPTIONS);
        r1.skipped && r2.skipped ? skipped++ : processed++;
        if (!r1.skipped || !r2.skipped) console.log(`已处理 memories/${dateDir.name}/${name}`);
      }
    }
  }

  // 2. 头像
  const avatarsDir = path.join(imageRoot, 'avatars');
  const avatarOut = path.join(imageRoot, 'optimized', 'avatars');
  for (const name of listImages(avatarsDir)) {
    const src = path.join(avatarsDir, name);
    const target = path.join(avatarOut, `${stemOf(name)}.webp`);
    const r = await encode(src, target, AVATAR_MAX, WEBP_OPTIONS);
    r.skipped ? skipped++ : processed++;
    if (!r.skipped) console.log(`已处理 avatars/${name}`);
  }

  // 3. 封面
  const coverDir = path.join(imageRoot, 'cover');
  const coverOut = path.join(imageRoot, 'optimized', 'cover');
  for (const name of listImages(coverDir)) {
    const src = path.join(coverDir, name);
    const target = path.join(coverOut, `${stemOf(name)}.webp`);
    const r = await encode(src, target, COVER_MAX, WEBP_OPTIONS);
    r.skipped ? skipped++ : processed++;
    if (!r.skipped) console.log(`已处理 cover/${name}`);
  }

  console.log(`完成：处理 ${processed} 张，跳过 ${skipped} 张（已是最新）。`);
}

main().catch((error) => {
  console.error('图片处理失败：', error);
  process.exitCode = 1;
});
