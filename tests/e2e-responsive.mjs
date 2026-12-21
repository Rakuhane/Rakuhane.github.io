// 额外的浏览器验证：小屏手机（320px/360px）、平板、大屏、主题切换后的时间轴、详情相邻导航等。
// 由 tests/e2e.mjs 的主要检查之外补充运行，避免主脚本过长。
// 运行：npm run build && node tests/e2e-responsive.mjs

import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');
const BASE_PREFIX = '/vrc-archive';

const executablePath = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean).find((candidate) => fs.existsSync(candidate));

if (!executablePath) {
  console.error('找不到 Chrome/Edge，请设置 CHROME_PATH。');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function startServer() {
  const server = createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!urlPath.startsWith(`${BASE_PREFIX}/`)) {
      res.writeHead(404);
      res.end();
      return;
    }
    let rel = urlPath.slice(BASE_PREFIX.length) || '/';
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.normalize(path.join(distDir, rel));
    if (!file.startsWith(distDir) || !fs.existsSync(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error });
    console.log(`  ✗ ${name}\n    ${String(error?.message ?? error).split('\n')[0]}`);
  }
}

async function main() {
  const { server, port } = await startServer();
  const baseUrl = `http://127.0.0.1:${port}${BASE_PREFIX}/`;
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    // 关闭本机浏览器扩展，避免杀毒软件等注入的脚本污染“无外部请求”的检查
    args: ['--disable-extensions', '--disable-component-extensions-with-background-pages'],
  });

  try {
    for (const [name, viewport] of [
      ['小屏手机 320×568', { width: 320, height: 568 }],
      ['手机 360×800', { width: 360, height: 800 }],
      ['手机 430×932', { width: 430, height: 932 }],
      ['平板 768×1024', { width: 768, height: 1024 }],
      ['笔记本 1366×768', { width: 1366, height: 768 }],
    ]) {
      const context = await browser.newContext({ viewport, hasTouch: viewport.width < 800, isMobile: viewport.width < 800 });
      const page = await context.newPage();
      await check(`${name}：首页/时间轴/详情/大图均无横向溢出`, async () => {
        for (const hash of ['', '#/timeline', '#/memory/20261220-001']) {
          await page.goto(baseUrl + hash, { waitUntil: 'networkidle' });
          await page.waitForSelector('main');
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          assert.ok(overflow <= 1, `${hash || '首页'} 横向溢出 ${overflow}px`);
        }
        await page.locator('.detail__gallery .memory__photo').first().click();
        await page.waitForSelector('.lightbox.is-open');
        const lb = await page.locator('.lightbox').evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return { w: rect.width, vw: window.innerWidth, overflow: document.documentElement.scrollWidth - window.innerWidth };
        });
        assert.ok(lb.overflow <= 1, `大图打开时横向溢出 ${lb.overflow}px`);
        assert.equal(Math.round(lb.w), Math.round(lb.vw));
        const img = await page.locator('.lightbox__img').evaluate((el) => {
          const r = el.getBoundingClientRect();
          return { right: r.right, bottom: r.bottom, vw: window.innerWidth, vh: window.innerHeight };
        });
        assert.ok(img.right <= img.vw + 1, '大图超出屏幕右侧');
        assert.ok(img.bottom <= img.vh + 1, '大图超出屏幕底部');
      });
      await context.close();
    }

    // 320px 宽时，首页不再出现统计区
    const small = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
    const smallPage = await small.newPage();
    await check('320px 宽：首页无统计区且可读', async () => {
      await smallPage.goto(baseUrl, { waitUntil: 'networkidle' });
      assert.equal(await smallPage.locator('.stats').count(), 0);
      assert.equal(await smallPage.locator('.home-photo img').count(), 1);
      assert.equal(await smallPage.locator('.latest-card').count(), 0);
      const overflow = await smallPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(overflow <= 1, `横向溢出 ${overflow}px`);
    });
    await small.close();

    // 详情页相邻记录导航
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await desktop.newPage();
    await check('详情页相邻记录跳转与返回时间轴', async () => {
      await page.goto(`${baseUrl}#/memory/20261205-001`, { waitUntil: 'networkidle' });
      const links = page.locator('.adjacent-link');
      assert.equal(await links.count(), 2);
      const hints = await links.allTextContents();
      assert.ok(hints.some((text) => text.includes('更新的一条')));
      assert.ok(hints.some((text) => text.includes('更早的一条')));
      await links.first().click();
      await page.waitForSelector('.detail-page');
      assert.match(page.url(), /#\/memory\/20261220-001/);
      await page.locator('.detail__footer-nav .back-link').click();
      await page.waitForSelector('.timeline-page');
    });

    await check('深色主题下时间轴与详情正常渲染', async () => {
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      await page.locator('.theme-toggle').click();
      const theme = await page.evaluate(() => document.documentElement.dataset.theme);
      assert.ok(theme === 'dark' || theme === 'light');
      await page.goto(`${baseUrl}#/timeline`, { waitUntil: 'networkidle' });
      await page.waitForSelector('.memory');
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      assert.ok(bg && bg !== 'rgba(0, 0, 0, 0)');
      const textColor = await page.locator('.memory__title').first().evaluate((el) => getComputedStyle(el).color);
      assert.ok(textColor && textColor !== 'rgba(0, 0, 0, 0)');
    });

    await check('筛选状态刷新后保留（URL query）', async () => {
      await page.goto(`${baseUrl}#/timeline?category=世界探索`, { waitUntil: 'networkidle' });
      await page.waitForSelector('.memory');
      assert.equal(await page.locator('.memory').count(), 5);
      assert.equal(await page.locator('.chip[data-filter="category"][data-value="世界探索"]').getAttribute('aria-pressed'), 'true');
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await page.locator('.memory').count(), 5);
    });

    await check('详情页大图打开时浏览器后退会关闭大图', async () => {
      await page.goto(`${baseUrl}#/memory/20261220-001`, { waitUntil: 'networkidle' });
      await page.locator('.detail__gallery .memory__photo').first().click();
      await page.waitForSelector('.lightbox.is-open');
      await page.goBack();
      await page.waitForFunction(() => document.querySelector('.lightbox')?.hidden === true || !document.querySelector('.lightbox.is-open'));
    });

    await check('页面没有任何外部请求（无第三方脚本/统计）', async () => {
      // 本机安全软件（如 Kaspersky）会通过浏览器注入自己的脚本，这不是站点发起的请求；
      // 这里只排除已知的本机注入域名，其余外部请求一律视为失败。
      const injectedHosts = ['kaspersky-labs.com'];
      const external = [];
      const injected = [];
      const requestPage = await desktop.newPage();
      requestPage.on('request', (request) => {
        const url = request.url();
        if (url.startsWith(`http://127.0.0.1:${port}`) || url.startsWith('data:') || url.startsWith('blob:')) return;
        if (injectedHosts.some((host) => new URL(url).hostname.endsWith(host))) {
          injected.push(url);
          return;
        }
        external.push(url);
      });
      await requestPage.goto(baseUrl, { waitUntil: 'networkidle' });
      await requestPage.goto(`${baseUrl}#/timeline`, { waitUntil: 'networkidle' });
      await requestPage.goto(`${baseUrl}#/memory/20261220-001`, { waitUntil: 'networkidle' });
      await requestPage.close();
      if (injected.length) console.log(`    （已忽略本机安全软件注入的 ${injected.length} 个请求）`);
      assert.deepEqual(external, [], `存在外部请求：${external.join(', ')}`);
      // 同时静态检查构建产物里没有引用外部脚本/样式/图片
      const distFiles = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else if (/\.(html|js|css)$/.test(entry.name)) distFiles.push(full);
        }
      };
      walk(distDir);
      const remoteRefs = [];
      for (const file of distFiles) {
        const content = fs.readFileSync(file, 'utf8');
        for (const match of content.matchAll(/https?:\/\/[^\s"'<>)]+/g)) {
          const host = new URL(match[0]).hostname;
          // docs.qq.com 是“回忆册”按钮指向的外部页面链接，不会被页面加载时自动请求
          const allowed = host.endsWith('www.w3.org') || host.endsWith('github.io') || host === 'docs.qq.com';
          if (!allowed) remoteRefs.push(`${path.relative(distDir, file)} -> ${match[0]}`);
        }
      }
      assert.deepEqual(remoteRefs, [], `构建产物引用了外部资源：${remoteRefs.join('; ')}`);
    });

    await desktop.close();
  } finally {
    await browser.close();
    server.close();
  }

  const failed = results.filter((result) => !result.ok);
  console.log(`\n补充测试：${results.length - failed.length} 通过 / ${results.length} 总计`);
  if (failed.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
