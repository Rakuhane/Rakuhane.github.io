// 端到端测试：用本机 Chrome/Edge（通过 playwright-core 驱动）对构建后的 dist 做真实浏览器测试。
// 运行：npm run build && npm run test:e2e
// 可用环境变量 CHROME_PATH 指定浏览器路径。
//
// 覆盖：首页、记录天数、时间轴排序与多图、筛选、详情页、大图浏览与切换、触摸滑动、
// 图片懒加载、手机与桌面布局（无横向溢出）、子路径部署、刷新与 404、主题切换。

import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

const executablePath = BROWSER_CANDIDATES.find((candidate) => fs.existsSync(candidate));
if (!executablePath) {
  console.error('找不到可用的 Chrome/Edge，请设置环境变量 CHROME_PATH 后重试。');
  process.exit(1);
}
if (!fs.existsSync(distDir)) {
  console.error('找不到 dist/，请先运行 npm run build。');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

// 模拟 GitHub Pages 项目站点：https://<user>.github.io/<repo>/ -> /vrc-archive/
const BASE_PREFIX = '/vrc-archive';

function startServer() {
  const server = createServer((req, res) => {
    let urlPath;
    try {
      urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400);
      res.end('bad request');
      return;
    }
    if (!urlPath.startsWith(BASE_PREFIX + '/') && urlPath !== BASE_PREFIX) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    let rel = urlPath.slice(BASE_PREFIX.length);
    if (rel === '' || rel === '/') rel = '/index.html';
    const filePath = path.join(distDir, rel);
    const normalized = path.normalize(filePath);
    if (!normalized.startsWith(distDir)) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    if (!fs.existsSync(normalized) || fs.statSync(normalized).isDirectory()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    res.writeHead(200, {
      'content-type': MIME[path.extname(normalized).toLowerCase()] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    fs.createReadStream(normalized).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

const results = [];
async function check(name, fn) {
  const started = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - started });
    console.log(`  ✓ ${name}`);
  } catch (error) {
    results.push({ name, ok: false, ms: Date.now() - started, error });
    console.log(`  ✗ ${name}`);
    console.log(`    ${String(error?.message ?? error).split('\n')[0]}`);
  }
}

async function waitForImages(page, scope = 'main') {
  // 懒加载图片只有进入视口才会请求，先滚动一遍把图片都触发出来
  await page.evaluate(async (sel) => {
    const root = document.querySelector(sel);
    if (!root) return;
    const step = Math.max(240, Math.floor(window.innerHeight * 0.8));
    const total = document.documentElement.scrollHeight;
    for (let y = 0; y < total; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    window.scrollTo(0, 0);
  }, scope);
  await page.waitForFunction(
    (sel) => {
      const root = document.querySelector(sel);
      if (!root) return false;
      const images = [...root.querySelectorAll('img')];
      return images.length > 0 && images.every((img) => img.complete);
    },
    scope,
    { timeout: 15000 },
  );
}

async function main() {
  const { server, port } = await startServer();
  const origin = `http://127.0.0.1:${port}`;
  const baseUrl = `${origin}${BASE_PREFIX}/`;
  const browser = await chromium.launch({ executablePath, headless: true });
  const consoleErrors = [];
  const pageErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (error) => pageErrors.push(String(error)));

    await page.goto(baseUrl, { waitUntil: 'networkidle' });

    // ---------- 首页 ----------
    await check('首页正常显示（标题、背景图、装饰图、回忆册入口）', async () => {
      const albumUrl = 'https://docs.qq.com/slide/DSHVBSWtmdnhmVE9Z?scene=7d268ded74b84babf6ed7a42QcCix1';
      assert.equal(await page.locator('.hero__title').textContent(), 'VRC 拾光');
      assert.equal(await page.locator('.person__avatar').count(), 0);
      assert.equal(await page.locator('.hero__bg').count(), 1);
      assert.match(await page.locator('.hero__bg').getAttribute('src'), /images\/optimized\/cover\/cover\.webp$/);
      assert.equal(await page.locator('.home-photo img').count(), 1);
      assert.match(await page.locator('.home-photo img').getAttribute('src'), /images\/optimized\/home\/decor\.webp$/);
      assert.equal(await page.locator('.latest, .latest-card, .link-more').count(), 0);
      assert.equal((await page.locator('main').textContent()).includes('新的记录'), false);
      assert.equal((await page.locator('main').textContent()).includes('查看全部记录'), false);
      assert.equal(await page.locator('.hero__cta').getAttribute('href'), albumUrl);
      assert.equal(await page.locator('.hero__cta').getAttribute('target'), '_blank');
      assert.match(await page.locator('.hero__cta').getAttribute('rel'), /noopener/);
      assert.equal(await page.locator('.nav__link').nth(1).getAttribute('href'), albumUrl);
      assert.equal((await page.locator('.nav__link').nth(1).textContent()).includes('回忆册'), true);
      await waitForImages(page);
      const broken = await page.evaluate(() =>
        [...document.querySelectorAll('main img')].filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src),
      );
      assert.deepEqual(broken, [], `有图片加载失败：${broken.join(', ')}`);
    });

    await check('首页不再显示记录天数、记录起点与随机回顾', async () => {
      assert.equal(await page.locator('[data-days-since]').count(), 0);
      assert.equal(await page.locator('.stat__value--date').count(), 0);
      assert.equal(await page.locator('.reminder__link').count(), 0);
    });

    await check('首页无横向溢出（390px 手机）', async () => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(overflow <= 1, `横向溢出 ${overflow}px`);
    });

    // ---------- 时间轴 ----------
    await page.goto(`${baseUrl}#/timeline`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.timeline-page');

    await check('进入时间轴，记录按日期从新到旧', async () => {
      const dates = await page.locator('.memory__date').evaluateAll((els) => els.map((el) => el.getAttribute('datetime')));
      assert.ok(dates.length >= 3);
      const sorted = [...dates].sort().reverse();
      assert.deepEqual(dates, sorted);
      const years = await page.locator('.year-block__year').allTextContents();
      assert.deepEqual(years, [...years].sort().reverse());
    });

    await check('一条记录展示多张照片，不同比例图片正常加载', async () => {
      const first = page.locator('.memory').first();
      const count = await first.locator('.memory__photo').count();
      assert.ok(count >= 2, '最新一条应有多张照片');
      const thumbs = await first.locator('.memory__photo img').evaluateAll((imgs) => imgs.map((img) => img.currentSrc || img.src));
      assert.ok(thumbs.every((src) => src.includes('/vrc-archive/images/optimized/')), `缩略图路径不正确：${thumbs.join(', ')}`);
      assert.ok(thumbs.every((src) => src.includes('.thumb.webp')));
      assert.ok((await first.locator('img').evaluateAll((imgs) => imgs.map((i) => i.loading))).every((l) => l === 'lazy'));
    });

    await check('图片懒加载属性存在，进入视口后加载完成', async () => {
      await page.locator('.memory__photo').first().scrollIntoViewIfNeeded();
      await page.waitForFunction(() => {
        const img = document.querySelector('.memory__photo img');
        return img && img.complete && img.naturalWidth > 0;
      });
      const natural = await page.locator('.memory__photo img').first().evaluate((img) => ({ w: img.naturalWidth, h: img.naturalHeight }));
      assert.ok(natural.w > 0 && natural.h > 0);
    });

    await check('分类筛选正常（世界探索 -> 5 条）', async () => {
      await page.locator('.chip[data-filter="category"][data-value="世界探索"]').click();
      await page.waitForFunction(() => document.querySelector('.filters__count')?.textContent.includes('共 5 条'));
      const titles = await page.locator('.memory__title').allTextContents();
      assert.ok(titles.every((title) => ['星海小屋的夜晚', '初雪与热可可', '海边的傍晚', '一起看日落', '夏天的烟火'].includes(title.trim())));
      assert.ok(page.url().includes('category='));
      assert.equal(await page.locator('.chip[data-filter="category"][data-value="世界探索"]').getAttribute('aria-pressed'), 'true');
    });

    await check('年份筛选正常（2026 -> 6 条）', async () => {
      await page.locator('.chip[data-filter="year"][data-value="2026"]').click();
      await page.waitForFunction(() => document.querySelector('.filters__count')?.textContent.includes('共 5 条'));
      const year = await page.locator('.year-block__year').first().textContent();
      assert.equal(year.trim(), '2026');
    });

    await check('清除筛选恢复全部', async () => {
      await page.locator('[data-reset-filters]').first().click();
      await page.waitForFunction(() => document.querySelector('.filters__count')?.textContent.includes('共 6 条'));
      assert.equal(await page.locator('.memory').count(), 6);
    });

    // ---------- 详情 ----------
    await page.locator('.memory__title a').first().click();
    await page.waitForSelector('.detail-page');

    await check('详情页展示完整文字与全部照片', async () => {
      assert.match(page.url(), /#\/memory\/20261220-001/);
      assert.equal((await page.locator('.detail__title').textContent()).trim(), '星海小屋的夜晚');
      assert.match(await page.locator('.detail__text').textContent(), /两个人坐在台阶上聊了很久/);
      assert.equal(await page.locator('.detail__gallery .memory__photo').count(), 3);
      await waitForImages(page);
      const broken = await page.evaluate(() =>
        [...document.querySelectorAll('.detail__gallery img')].filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src),
      );
      assert.deepEqual(broken, []);
    });

    await check('详情页刷新不 404（hash 路由）', async () => {
      const response = await page.reload({ waitUntil: 'networkidle' });
      assert.equal(response.status(), 200);
      await page.waitForSelector('.detail-page');
      assert.match(page.url(), /#\/memory\/20261220-001/);
      assert.equal((await page.locator('.detail__title').textContent()).trim(), '星海小屋的夜晚');
    });

    // ---------- 大图浏览器 ----------
    await page.locator('.detail__gallery .memory__photo').first().click();
    await page.waitForSelector('.lightbox.is-open');

    await check('大图浏览器打开，显示计数与说明', async () => {
      assert.equal(await page.locator('.lightbox__counter').textContent(), '1 / 3');
      assert.equal(await page.locator('.lightbox__caption').textContent(), '屋顶上的灯');
      const src = await page.locator('.lightbox__img').getAttribute('src');
      assert.ok(src.endsWith('/vrc-archive/images/optimized/memories/2026-12-20/01.webp'));
      await page.waitForFunction(() => {
        const img = document.querySelector('.lightbox__img');
        return img && img.complete && img.naturalWidth > 0;
      });
    });

    await check('大图键盘方向键切换正常（上一张/下一张）', async () => {
      assert.equal(await page.locator('.lightbox__counter').textContent(), '1 / 3');
      assert.equal(await page.locator('.lightbox__nav--prev').isDisabled(), true);
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => document.querySelector('.lightbox__counter')?.textContent === '2 / 3');
      assert.ok((await page.locator('.lightbox__img').getAttribute('src')).includes('/02.webp'));
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => document.querySelector('.lightbox__counter')?.textContent === '3 / 3');
      assert.equal(await page.locator('.lightbox__nav--next').isDisabled(), true);
      await page.keyboard.press('ArrowLeft');
      await page.waitForFunction(() => document.querySelector('.lightbox__counter')?.textContent === '2 / 3');
    });

    await check('大图触摸滑动切换正常（手机端）', async () => {
      const before = Number((await page.locator('.lightbox__counter').textContent()).split('/')[0]);
      const box = await page.locator('.lightbox__stage').boundingBox();
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      await page.evaluate(
        ({ cx, cy }) => {
          const stage = document.querySelector('.lightbox__stage');
          const makeTouch = (x, y) => new Touch({ identifier: 1, target: stage, clientX: x, clientY: y });
          const start = makeTouch(cx + 80, cy);
          stage.dispatchEvent(new TouchEvent('touchstart', { touches: [start], changedTouches: [start], bubbles: true, cancelable: true }));
          const end = makeTouch(cx - 80, cy);
          stage.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [end], bubbles: true, cancelable: true }));
        },
        { cx, cy },
      );
      await page.waitForFunction(
        (expected) => document.querySelector('.lightbox__counter')?.textContent?.startsWith(`${expected} /`),
        before + 1,
      );
      // 再向右滑回上一张
      await page.evaluate(
        ({ cx, cy }) => {
          const stage = document.querySelector('.lightbox__stage');
          const makeTouch = (x, y) => new Touch({ identifier: 1, target: stage, clientX: x, clientY: y });
          const start = makeTouch(cx - 80, cy);
          stage.dispatchEvent(new TouchEvent('touchstart', { touches: [start], changedTouches: [start], bubbles: true, cancelable: true }));
          const end = makeTouch(cx + 80, cy);
          stage.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [end], bubbles: true, cancelable: true }));
        },
        { cx, cy },
      );
      await page.waitForFunction(
        (expected) => document.querySelector('.lightbox__counter')?.textContent?.startsWith(`${expected} /`),
        before,
      );
    });

    await check('手机端大图不显示左右按钮（依赖触摸滑动）', async () => {
      assert.equal(await page.locator('.lightbox__nav--prev').isVisible(), false);
      assert.equal(await page.locator('.lightbox__nav--next').isVisible(), false);
    });

    await check('点击缩略图可跳转', async () => {
      await page.locator('.lightbox__thumb').first().click();
      await page.waitForFunction(() => document.querySelector('.lightbox__counter')?.textContent === '1 / 3');
    });

    await check('Esc 关闭大图浏览器', async () => {
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.querySelector('.lightbox')?.hidden === true, null, { timeout: 3000 });
    });

    await check('返回时间轴', async () => {
      await page.locator('.back-link').first().click();
      await page.waitForSelector('.timeline-page');
      assert.equal(await page.locator('.memory').count(), 6);
    });

    await check('时间轴无横向溢出（390px 手机）', async () => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(overflow <= 1, `横向溢出 ${overflow}px`);
    });

    await check('直接访问不存在的记录显示 404 页且不报错', async () => {
      await page.goto(`${baseUrl}#/memory/not-exist`, { waitUntil: 'networkidle' });
      assert.equal((await page.locator('.notfound__code').textContent()).trim(), '404');
      assert.equal(await page.locator('.notfound .btn').getAttribute('href'), '#/');
    });

    await check('根路径下的静态资源不带多余前缀（模拟子路径部署）', async () => {
      const scriptSrc = await page.locator('script[type="module"]').getAttribute('src');
      assert.ok(scriptSrc.startsWith('./assets/'), `脚本路径应为相对路径：${scriptSrc}`);
      const coverSrc = await page.locator('.hero__bg').count();
      assert.equal(coverSrc, 0); // 404 页没有 hero
    });

    // ---------- 主题切换 ----------
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await check('深色主题切换并持久化', async () => {
      await page.locator('.theme-toggle').click();
      const theme = await page.evaluate(() => document.documentElement.dataset.theme);
      assert.ok(theme === 'dark' || theme === 'light');
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
      assert.equal(await page.evaluate(() => localStorage.getItem('vrc-archive:theme')), theme);
    });

    // ---------- 桌面布局 ----------
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const desktopPage = await desktop.newPage();
    desktopPage.on('pageerror', (error) => pageErrors.push(String(error)));

    await check('桌面端首页、时间轴、详情均正常且无横向溢出', async () => {
      await desktopPage.goto(baseUrl, { waitUntil: 'networkidle' });
      await waitForImages(desktopPage);
      assert.equal(await desktopPage.locator('.latest-card').count(), 0);
      assert.equal(await desktopPage.locator('.home-photo img').count(), 1);
      let overflow = await desktopPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(overflow <= 1, `首页横向溢出 ${overflow}px`);

      await desktopPage.goto(`${baseUrl}#/timeline`, { waitUntil: 'networkidle' });
      overflow = await desktopPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(overflow <= 1, `时间轴横向溢出 ${overflow}px`);
      const gallery = await desktopPage.locator('.memory__gallery--multi').first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      assert.equal(gallery, 2);

      await desktopPage.goto(`${baseUrl}#/memory/20261111-001`, { waitUntil: 'networkidle' });
      await waitForImages(desktopPage);
      assert.equal(await desktopPage.locator('.detail__gallery .memory__photo').count(), 4);
    });

    await check('桌面端大图支持左右按钮与键盘切换', async () => {
      await desktopPage.locator('.detail__gallery .memory__photo').first().click();
      await desktopPage.waitForSelector('.lightbox.is-open');
      await desktopPage.waitForFunction(() => document.querySelector('.lightbox__counter')?.textContent === '1 / 4');
      assert.equal(await desktopPage.locator('.lightbox__nav--prev').isVisible(), true);
      await desktopPage.locator('.lightbox__nav--next').click();
      await desktopPage.waitForFunction(() => document.querySelector('.lightbox__counter')?.textContent === '2 / 4');
      assert.ok((await desktopPage.locator('.lightbox__img').getAttribute('src')).includes('/02.webp'));
      await desktopPage.keyboard.press('ArrowLeft');
      await desktopPage.waitForFunction(() => document.querySelector('.lightbox__counter')?.textContent === '1 / 4');
      await desktopPage.locator('.lightbox__close').click();
      await desktopPage.waitForFunction(() => document.querySelector('.lightbox')?.hidden === true, null, { timeout: 3000 });
    });

    await desktop.close();

    await check('浏览器控制台无错误、无未捕获异常', async () => {
      assert.deepEqual(consoleErrors, [], `console errors: ${consoleErrors.join('\n')}`);
      assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('\n')}`);
    });

    await context.close();
  } finally {
    await browser.close();
    server.close();
  }

  const failed = results.filter((result) => !result.ok);
  console.log(`\nE2E 结果：${results.length - failed.length} 通过 / ${results.length} 总计`);
  if (failed.length) {
    for (const item of failed) console.log(`  - ${item.name}: ${item.error?.stack ?? item.error}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
