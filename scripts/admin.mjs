// 本地管理台：在浏览器里新增/修改记录、上传照片、调整顺序、修改站点文案。
// 用法：
//   npm run admin            （默认 http://127.0.0.1:4174）
//   npm run admin -- --port 5180
// 只在本机运行，不会上传任何内容；保存后请检查 git diff，再提交并推送。
// 修改内容会直接写入 src/data/memories.json、src/data/site.json 和 public/images/。

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import {
  IMAGE_EXTENSIONS,
  supportedExtension,
  makeMemoryId,
  nextImageName,
  imagePaths,
  normalizeMemory,
  sortMemoriesForFile,
  moveItem,
  removeImageAt,
} from './admin-core.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const publicDir = path.join(root, 'public');
const memoriesFile = path.join(root, 'src', 'data', 'memories.json');
const siteFile = path.join(root, 'src', 'data', 'site.json');
const uiFile = path.join(__dirname, 'admin-ui.html');

const WEBP_OPTIONS = { quality: 82, effort: 4, smartSubsample: true };
const THUMB_OPTIONS = { quality: 74, effort: 4, smartSubsample: true };
const COVER_MAX = 2200;
const LARGE_MAX = 2000;
const THUMB_MAX = 640;
const MAX_UPLOAD_BYTES = 40 * 1024 * 1024;

function parseArgs(argv) {
  const args = argv.slice(2);
  let port = 4174;
  let host = '127.0.0.1';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && args[i + 1]) port = Number(args[++i]);
    if (args[i] === '--host' && args[i + 1]) host = args[++i];
  }
  return { port, host };
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (fallback !== undefined) return fallback;
    throw error;
  }
}

function writeJson(file, data) {
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function loadMemories() {
  return readJson(memoriesFile, []);
}

function loadSite() {
  return readJson(siteFile, {});
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendText(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_UPLOAD_BYTES) {
        reject(new Error('上传内容过大（超过 40MB）'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const buffer = await readBody(req);
  if (!buffer.length) return {};
  try {
    return JSON.parse(buffer.toString('utf8'));
  } catch {
    throw new Error('请求内容不是合法的 JSON');
  }
}

function findMemory(memories, id) {
  return memories.find((memory) => memory.id === id);
}

function encodeImage(source, target, maxSize, options) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  return sharp(source)
    .rotate()
    .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
    .webp(options)
    .toFile(target);
}

/** 处理一条记录的新增/修改。 */
async function saveMemory(req, res) {
  const body = await readJsonBody(req);
  const input = body.memory ?? body;
  const isNew = Boolean(body.isNew);
  const memories = loadMemories();
  const existing = isNew ? null : findMemory(memories, input.id);
  if (!isNew && !existing) {
    sendJson(res, 404, { error: `找不到记录 ${input.id}` });
    return;
  }
  if (isNew && !input.date) {
    sendJson(res, 400, { error: '请填写日期' });
    return;
  }
  let memory;
  try {
    memory = normalizeMemory(input, { existing, memories });
  } catch (error) {
    sendJson(res, 400, { error: error.message });
    return;
  }
  if (isNew && memories.some((item) => item.id === memory.id)) {
    sendJson(res, 409, { error: `记录 id 已存在：${memory.id}` });
    return;
  }
  const next = existing
    ? memories.map((item) => (item.id === memory.id ? memory : item))
    : [...memories, memory];
  writeJson(memoriesFile, sortMemoriesForFile(next));
  sendJson(res, 200, { memory, memories: sortMemoriesForFile(next) });
}

function deleteMemory(req, res, id) {
  const memories = loadMemories();
  if (!findMemory(memories, id)) {
    sendJson(res, 404, { error: `找不到记录 ${id}` });
    return;
  }
  const next = memories.filter((item) => item.id !== id);
  writeJson(memoriesFile, sortMemoriesForFile(next));
  sendJson(res, 200, { memories: sortMemoriesForFile(next) });
}

/** 上传一张照片到指定记录。文件名来自查询参数 name，文件内容为请求体。 */
async function uploadMemoryImage(req, res, id, url) {
  const memories = loadMemories();
  const memory = findMemory(memories, id);
  if (!memory) {
    sendJson(res, 404, { error: `找不到记录 ${id}` });
    return;
  }
  const filename = url.searchParams.get('name') ?? '';
  const ext = supportedExtension(filename);
  if (!ext) {
    sendJson(res, 400, { error: `不支持的图片格式，仅支持 ${IMAGE_EXTENSIONS.join('、')}` });
    return;
  }
  const buffer = await readBody(req);
  if (!buffer.length) {
    sendJson(res, 400, { error: '上传的文件为空' });
    return;
  }

  const date = memory.date;
  const rawDir = path.join(publicDir, 'images', 'memories', date);
  const optimizedDir = path.join(publicDir, 'images', 'optimized', 'memories', date);
  const existingNames = [
    ...(fs.existsSync(rawDir) ? fs.readdirSync(rawDir) : []),
    ...(fs.existsSync(optimizedDir) ? fs.readdirSync(optimizedDir) : []),
  ];
  const storedName = nextImageName(existingNames, ext);
  const stem = path.basename(storedName, ext);
  fs.mkdirSync(rawDir, { recursive: true });
  const rawPath = path.join(rawDir, storedName);
  fs.writeFileSync(rawPath, buffer);

  const { src, thumb } = imagePaths(date, storedName);
  try {
    await encodeImage(rawPath, path.join(publicDir, src), LARGE_MAX, WEBP_OPTIONS);
    await encodeImage(rawPath, path.join(publicDir, thumb), THUMB_MAX, THUMB_OPTIONS);
  } catch (error) {
    fs.rmSync(rawPath, { force: true });
    sendJson(res, 400, { error: `图片处理失败：${error.message}` });
    return;
  }

  const image = {
    src,
    thumb,
    alt: String(url.searchParams.get('alt') ?? ''),
    caption: String(url.searchParams.get('caption') ?? ''),
  };
  memory.images = [...(memory.images ?? []), image];
  writeJson(memoriesFile, sortMemoriesForFile(memories));
  sendJson(res, 200, { image, memory });
}

/** 修改某张图片的 alt / caption。 */
async function updateImageText(req, res, id) {
  const body = await readJsonBody(req);
  const memories = loadMemories();
  const memory = findMemory(memories, id);
  if (!memory) {
    sendJson(res, 404, { error: `找不到记录 ${id}` });
    return;
  }
  const index = Number(body.index);
  if (!Number.isInteger(index) || index < 0 || index >= (memory.images?.length ?? 0)) {
    sendJson(res, 400, { error: '图片序号无效' });
    return;
  }
  const images = memory.images.map((image, i) =>
    i === index
      ? {
          ...image,
          alt: String(body.alt ?? image.alt ?? '').trim(),
          caption: String(body.caption ?? image.caption ?? '').trim(),
        }
      : image,
  );
  memory.images = images;
  writeJson(memoriesFile, sortMemoriesForFile(memories));
  sendJson(res, 200, { memory });
}

/** 上移/下移某张图片。 */
async function moveImage(req, res, id) {
  const body = await readJsonBody(req);
  const memories = loadMemories();
  const memory = findMemory(memories, id);
  if (!memory) {
    sendJson(res, 404, { error: `找不到记录 ${id}` });
    return;
  }
  const index = Number(body.index);
  const offset = Number(body.offset);
  if (!Number.isInteger(index) || !Number.isInteger(offset)) {
    sendJson(res, 400, { error: '参数无效' });
    return;
  }
  memory.images = moveItem(memory.images ?? [], index, offset);
  writeJson(memoriesFile, sortMemoriesForFile(memories));
  sendJson(res, 200, { memory });
}

/** 从记录中移除一张图片；如果文件不再被任何记录引用，同时删除原图与优化图。 */
function deleteImage(req, res, id, url) {
  const index = Number(url.searchParams.get('index'));
  const memories = loadMemories();
  const memory = findMemory(memories, id);
  if (!memory) {
    sendJson(res, 404, { error: `找不到记录 ${id}` });
    return;
  }
  if (!Number.isInteger(index) || index < 0 || index >= (memory.images?.length ?? 0)) {
    sendJson(res, 400, { error: '图片序号无效' });
    return;
  }
  const { memory: nextMemory, removed } = removeImageAt(memory, index);
  memory.images = nextMemory.images;
  writeJson(memoriesFile, sortMemoriesForFile(memories));

  const stillUsed = memories.some(
    (item) =>
      item.id !== id &&
      (item.images ?? []).some((image) => image.src === removed?.src || image.thumb === removed?.thumb),
  );
  if (!stillUsed && removed) {
    for (const rel of [removed.src, removed.thumb]) {
      if (!rel) continue;
      const target = path.resolve(publicDir, rel.replace(/^\/+/, ''));
      if (target.startsWith(publicDir + path.sep)) fs.rmSync(target, { force: true });
    }
    const stem = path.basename(removed.src, path.extname(removed.src));
    const rawDir = path.join(publicDir, 'images', 'memories', memory.date);
    if (fs.existsSync(rawDir)) {
      for (const name of fs.readdirSync(rawDir)) {
        if (path.basename(name, path.extname(name)) === stem) {
          fs.rmSync(path.join(rawDir, name), { force: true });
        }
      }
    }
  }
  sendJson(res, 200, { memory });
}

/** 上传封面：stem 为文件名（不含扩展名）。 */
async function uploadAsset(req, res, url) {
  const kind = url.searchParams.get('kind') ?? 'cover';
  const stem = String(url.searchParams.get('stem') ?? '').trim();
  if (kind !== 'cover') {
    sendJson(res, 400, { error: 'kind 只能是 cover' });
    return;
  }
  if (!/^[A-Za-z0-9_-]+$/.test(stem)) {
    sendJson(res, 400, { error: 'stem 只能包含字母、数字、下划线和短横线' });
    return;
  }
  const filename = url.searchParams.get('name') ?? '';
  const ext = supportedExtension(filename);
  if (!ext) {
    sendJson(res, 400, { error: `不支持的图片格式，仅支持 ${IMAGE_EXTENSIONS.join('、')}` });
    return;
  }
  const buffer = await readBody(req);
  if (!buffer.length) {
    sendJson(res, 400, { error: '上传的文件为空' });
    return;
  }
  const rawDir = path.join(publicDir, 'images', 'cover');
  fs.mkdirSync(rawDir, { recursive: true });
  const rawPath = path.join(rawDir, `${stem}${ext}`);
  fs.writeFileSync(rawPath, buffer);
  const outRel = `images/optimized/cover/${stem}.webp`;
  try {
    await encodeImage(rawPath, path.join(publicDir, outRel), COVER_MAX, WEBP_OPTIONS);
  } catch (error) {
    fs.rmSync(rawPath, { force: true });
    sendJson(res, 400, { error: `图片处理失败：${error.message}` });
    return;
  }
  sendJson(res, 200, { path: outRel });
}

/** 保存站点文案（只接受白名单字段，避免误写入奇怪的内容）。 */
async function saveSite(req, res) {
  const body = await readJsonBody(req);
  const site = loadSite();
  const textKeys = [
    'title',
    'subtitle',
    'eyebrow',
    'cover',
    'homePhoto',
    'heroNote',
    'footerNote',
  ];
  for (const key of textKeys) {
    if (typeof body[key] === 'string') site[key] = body[key].trim();
  }
  if (typeof body.albumUrl === 'string') {
    const albumUrl = body.albumUrl.trim();
    if (albumUrl && !/^https?:\/\//i.test(albumUrl)) {
      sendJson(res, 400, { error: '回忆册链接需要以 http:// 或 https:// 开头（留空则使用站内时间轴）' });
      return;
    }
    site.albumUrl = albumUrl;
  }
  writeJson(siteFile, site);
  sendJson(res, 200, { site });
}

/** 运行内容校验脚本并返回输出。 */
function runValidate(res) {
  const child = spawn(process.execPath, [path.join(__dirname, 'validate-content.mjs')], {
    cwd: root,
    env: process.env,
  });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  child.on('close', (code) => {
    sendJson(res, 200, { ok: code === 0, output: output.trim() });
  });
  child.on('error', (error) => sendJson(res, 500, { ok: false, output: error.message }));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function servePreview(req, res, relPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(relPath);
  } catch {
    sendText(res, 400, '路径无效');
    return;
  }
  const target = path.resolve(publicDir, decoded.replace(/^\/+/, ''));
  if (!target.startsWith(publicDir + path.sep) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
    sendText(res, 404, '文件不存在');
    return;
  }
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(target).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(target).pipe(res);
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  const method = req.method ?? 'GET';

  try {
    if (method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      const html = fs.readFileSync(uiFile, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }
    if (method === 'GET' && pathname.startsWith('/preview/')) {
      servePreview(req, res, pathname.slice('/preview/'.length));
      return;
    }
    if (method === 'GET' && pathname === '/api/state') {
      sendJson(res, 200, { memories: loadMemories(), site: loadSite() });
      return;
    }
    if (method === 'POST' && pathname === '/api/memory') {
      await saveMemory(req, res);
      return;
    }
    const memoryMatch = /^\/api\/memory\/([^/]+)$/.exec(pathname);
    if (memoryMatch && method === 'DELETE') {
      deleteMemory(req, res, decodeURIComponent(memoryMatch[1]));
      return;
    }
    const imageUploadMatch = /^\/api\/memory\/([^/]+)\/images$/.exec(pathname);
    if (imageUploadMatch && method === 'POST') {
      await uploadMemoryImage(req, res, decodeURIComponent(imageUploadMatch[1]), url);
      return;
    }
    const imageTextMatch = /^\/api\/memory\/([^/]+)\/image$/.exec(pathname);
    if (imageTextMatch && method === 'PATCH') {
      await updateImageText(req, res, decodeURIComponent(imageTextMatch[1]));
      return;
    }
    if (imageTextMatch && method === 'DELETE') {
      deleteImage(req, res, decodeURIComponent(imageTextMatch[1]), url);
      return;
    }
    const imageMoveMatch = /^\/api\/memory\/([^/]+)\/image\/move$/.exec(pathname);
    if (imageMoveMatch && method === 'POST') {
      await moveImage(req, res, decodeURIComponent(imageMoveMatch[1]));
      return;
    }
    if (method === 'POST' && pathname === '/api/upload') {
      await uploadAsset(req, res, url);
      return;
    }
    if (method === 'POST' && pathname === '/api/site') {
      await saveSite(req, res);
      return;
    }
    if (method === 'POST' && pathname === '/api/validate') {
      runValidate(res);
      return;
    }
    sendText(res, 404, '未找到该接口或页面');
  } catch (error) {
    sendJson(res, 500, { error: error?.message ?? String(error) });
  }
}

const { port, host } = parseArgs(process.argv);
const server = http.createServer((req, res) => {
  handle(req, res).catch((error) => {
    if (!res.headersSent) sendJson(res, 500, { error: error?.message ?? String(error) });
    else res.end();
  });
});
server.listen(port, host, () => {
  console.log(`VRC 拾光 本地管理台已启动：http://${host}:${port}`);
  console.log('按 Ctrl+C 停止。修改会直接写入 src/data/*.json 与 public/images/。');
});
