// 新增记录条目的辅助脚本：根据原始图片自动生成 memories.json 里的图片条目。
// 用法：
//   1. 把照片放进 public/images/memories/<YYYY-MM-DD>/
//   2. 运行 npm run images:optimize
//   3. 运行 npm run memory:new -- 2026-12-21 "标题" "分类1,分类2"
// 脚本只会打印一段可直接粘贴到 memories.json 的 JSON（不会自动修改文件，避免破坏格式）。
// 也可以加 --append 直接追加到 memories.json（会保留原有缩进）。
// 想更方便地新增/修改记录和上传照片，可运行 npm run admin 打开本地管理台。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanDateDirectory, naturalSort } from '../src/lib/images.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const publicDir = path.join(root, 'public');
const memoriesFile = path.join(root, 'src', 'data', 'memories.json');

function parseArgs(argv) {
  const args = argv.slice(2);
  const append = args.includes('--append');
  const rest = args.filter((arg) => arg !== '--append');
  const [date, title = '', categories = ''] = rest;
  return { date, title, categories, append };
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const { date, title, categories, append } = parseArgs(process.argv);

if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) {
  fail('用法：npm run memory:new -- YYYY-MM-DD "标题" "分类1,分类2" [--append]');
}

const dateDir = path.join(publicDir, 'images', 'memories', date);
if (!fs.existsSync(dateDir)) {
  fail(`找不到图片目录：public/images/memories/${date}`);
}

const scanned = scanDateDirectory(publicDir, date);
if (!scanned.length) {
  fail(`目录 public/images/memories/${date} 里没有受支持的图片（jpg/jpeg/png/webp）。`);
}

const memories = JSON.parse(fs.readFileSync(memoriesFile, 'utf8'));
if (!Array.isArray(memories)) fail('memories.json 不是数组。');

const sameDayCount = memories.filter((m) => String(m.date) === date).length;
const id = `${date.replaceAll('-', '')}-${String(sameDayCount + 1).padStart(3, '0')}`;

const record = {
  id,
  date,
  title: title || '未命名记录',
  description: '在这里写一段这次记录的说明。',
  location: '',
  category: categories ? categories.split(/[,，]/).map((c) => c.trim()).filter(Boolean) : [],
  images: scanned.map((item) => ({
    src: item.src,
    thumb: item.thumb,
    alt: '',
    caption: '',
  })),
};

if (memories.some((m) => m.id === id)) {
  fail(`id ${id} 已存在，请检查 memories.json。`);
}

console.log('\n把下面这段 JSON 粘贴到 src/data/memories.json 的数组中（别忘了前面的逗号）：\n');
console.log(JSON.stringify(record, null, 2));

if (append) {
  memories.push(record);
  memories.sort((a, b) => naturalSort(b.date, a.date) || naturalSort(b.id, a.id));
  fs.writeFileSync(memoriesFile, `${JSON.stringify(memories, null, 2)}\n`, 'utf8');
  console.log(`\n已追加到 src/data/memories.json（id：${id}）。请打开文件补充 description、location、alt、caption。`);
} else {
  console.log('\n提示：加 --append 可以自动追加到 src/data/memories.json 并保持日期排序。');
}
