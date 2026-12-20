// 内容校验脚本：检查 memories.json 与 site.js 的格式和资源路径。
// 用法：npm run validate
// 可作为发布前的自检；GitHub Actions 的 build 步骤也会先运行它。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseISODate } from '../src/lib/utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const publicDir = path.join(root, 'public');
const memoriesFile = path.join(root, 'src', 'data', 'memories.json');
const siteFile = path.join(root, 'src', 'data', 'site.js');

const errors = [];
const warnings = [];

function fail(message) {
  errors.push(message);
}

function checkImagePath(value, where) {
  if (!value || typeof value !== 'string') {
    fail(`${where} 缺少图片路径`);
    return;
  }
  if (/^data:/i.test(value)) {
    fail(`${where} 不允许使用 Base64 内嵌图片`);
    return;
  }
  if (/^[a-z]+:\/\//i.test(value) || value.startsWith('//')) {
    warnings.push(`${where} 使用了外部图片地址，请确认可长期访问：${value}`);
    return;
  }
  const normalized = value.replace(/^\/+/, '');
  const target = path.join(publicDir, normalized);
  if (!fs.existsSync(target)) {
    fail(`${where} 指向的图片不存在：public/${normalized}`);
    return;
  }
  const ext = path.extname(target).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.webp', '.avif'].includes(ext)) {
    fail(`${where} 图片格式不受支持：${ext}`);
  }
  const stat = fs.statSync(target);
  if (stat.size === 0) fail(`${where} 图片为空文件：${normalized}`);
  if (stat.size > 4 * 1024 * 1024) warnings.push(`${where} 图片过大（${(stat.size / 1024 / 1024).toFixed(1)}MB），建议运行 npm run images:optimize`);
}

// ---------- 校验 memories.json ----------
let memories = [];
try {
  memories = JSON.parse(fs.readFileSync(memoriesFile, 'utf8'));
} catch (error) {
  console.error(`无法读取 memories.json：${error.message}`);
  process.exit(1);
}

if (!Array.isArray(memories)) {
  fail('memories.json 的顶层必须是数组');
  memories = [];
}

const ids = new Set();
memories.forEach((memory, index) => {
  const label = `第 ${index + 1} 条记录（${memory?.id ?? '无 id'}）`;
  if (!memory || typeof memory !== 'object') {
    fail(`${label} 不是对象`);
    return;
  }
  if (!memory.id || typeof memory.id !== 'string') fail(`${label} 缺少字符串 id`);
  else if (ids.has(memory.id)) fail(`${label} 的 id 重复：${memory.id}`);
  else ids.add(memory.id);

  try {
    parseISODate(memory.date);
  } catch (error) {
    fail(`${label} 的日期无效：${error.message}`);
  }
  if (!memory.title || typeof memory.title !== 'string') fail(`${label} 缺少标题 title`);
  if (typeof memory.description !== 'string' || !memory.description.trim()) fail(`${label} 缺少描述 description`);

  if (memory.category !== undefined && !Array.isArray(memory.category)) {
    fail(`${label} 的 category 必须是数组`);
  }
  if (memory.category && memory.category.some((c) => typeof c !== 'string' || !c.trim())) {
    fail(`${label} 的 category 中存在空值或非字符串`);
  }

  if (!Array.isArray(memory.images) || memory.images.length === 0) {
    fail(`${label} 至少需要一张图片（images 为非空数组）`);
    return;
  }
  memory.images.forEach((image, imageIndex) => {
    const where = `${label} 的第 ${imageIndex + 1} 张图片`;
    if (!image || typeof image !== 'object') {
      fail(`${where} 不是对象`);
      return;
    }
    checkImagePath(image.src, `${where} src`);
    if (image.thumb !== undefined) checkImagePath(image.thumb, `${where} thumb`);
    if (image.alt !== undefined && typeof image.alt !== 'string') fail(`${where} 的 alt 必须是字符串`);
    if (image.caption !== undefined && typeof image.caption !== 'string') fail(`${where} 的 caption 必须是字符串`);
  });
});

// ---------- 校验 site.js ----------
const siteSource = fs.readFileSync(siteFile, 'utf8');
if (/https?:\/\//.test(siteSource)) {
  warnings.push('site.js 中出现了外部链接，请确认没有引入第三方脚本或追踪服务');
}
try {
  const { site } = await import(`file://${siteFile.replace(/\\/g, '/')}?t=${Date.now()}`);
  try {
    parseISODate(site.anniversary);
  } catch (error) {
    fail(`site.js 的 anniversary 无效：${error.message}`);
  }
  if (!Array.isArray(site.people) || site.people.length !== 2) {
    fail('site.js 的 people 应为两个人物对象');
  } else {
    site.people.forEach((person, i) => {
      if (!person.name) fail(`site.js 的第 ${i + 1} 个人物缺少 name`);
      if (person.avatar) checkImagePath(person.avatar, `site.js 的第 ${i + 1} 个人物头像`);
    });
  }
  if (site.cover) checkImagePath(site.cover, 'site.js 的 cover 背景图');
} catch (error) {
  fail(`无法加载 site.js：${error.message}`);
}

// ---------- 输出结果 ----------
if (warnings.length) {
  console.warn('\n警告：');
  for (const warning of warnings) console.warn(`  - ${warning}`);
}
if (errors.length) {
  console.error(`\n内容校验失败，共 ${errors.length} 个问题：`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log(`内容校验通过：${memories.length} 条记录，${memories.reduce((sum, m) => sum + (m.images?.length ?? 0), 0)} 张图片引用。`);
if (warnings.length) console.log(`另有 ${warnings.length} 条警告。`);
