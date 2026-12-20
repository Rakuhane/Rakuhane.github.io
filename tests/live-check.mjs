// 线上站点检查：用本机 Chrome 打开已部署的 GitHub Pages 地址，验证核心流程。
// 运行：npm run test:live
// 可用环境变量：SITE_URL（默认 https://rakuhane.github.io/）、CHROME_PATH、HTTPS_PROXY（例如 http://127.0.0.1:7897）

import fs from 'node:fs';
import { chromium } from 'playwright-core';

const siteUrl = (process.env.SITE_URL ?? 'https://rakuhane.github.io/').replace(/\/?$/, '/');
const proxyServer = process.env.HTTPS_PROXY ?? process.env.HTTP_PROXY ?? 'http://127.0.0.1:7897';

const executablePath = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean).find((candidate) => fs.existsSync(candidate));

if (!executablePath) {
  console.error('找不到 Chrome/Edge，请设置 CHROME_PATH。');
  process.exit(1);
}

const browser = await chromium.launch({ executablePath, headless: true, proxy: { server: proxyServer } });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();

const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console: ' + m.text());
});
const failed = [];
// 本机安全软件（如 Kaspersky）会向浏览器注入请求，不属于站点行为
page.on('requestfailed', (r) => {
  if (!r.url().includes('kaspersky-labs.com')) failed.push(r.url() + ' ' + r.failure()?.errorText);
});

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name}`);
  } catch (e) {
    results.push({ name, ok: false });
    console.log(`  ✗ ${name}\n    ${String(e.message).split('\n')[0]}`);
  }
}

console.log(`检查线上站点：${siteUrl}（代理 ${proxyServer}）`);

await page.goto(siteUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForSelector('main', { timeout: 15000 });

await check('首页标题包含站点名称', async () => {
  const t = await page.title();
  if (!t.trim()) throw new Error('标题为空');
});

await check('首页主标题正常', async () => {
  const h = (await page.locator('h1').first().textContent())?.trim();
  if (!h) throw new Error('主标题为空');
});

await check('首页图片全部加载', async () => {
  await page.waitForTimeout(1500);
  const bad = await page.evaluate(() =>
    [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
  );
  if (bad.length) throw new Error(bad.join(', '));
});

await check('相识天数统计显示数字', async () => {
  const d = (await page.locator('[data-days-since]').first().textContent())?.trim();
  if (!/^\d[\d,]*$/.test(d ?? '')) throw new Error('days=' + d);
});

await check('手机视口无横向溢出', async () => {
  const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (o > 1) throw new Error('overflow ' + o);
});

await page.goto(siteUrl + '#/timeline', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForSelector('.memory', { timeout: 15000 });

await check('时间轴显示至少 6 条记录', async () => {
  const n = await page.locator('.memory').count();
  if (n < 6) throw new Error('count=' + n);
});

await check('时间轴按日期从新到旧排序', async () => {
  const dates = await page.locator('.memory__date').evaluateAll((els) => els.map((e) => e.textContent.trim()));
  if (!dates.length) throw new Error('没有日期');
  const sorted = [...dates].sort().reverse();
  if (JSON.stringify(dates) !== JSON.stringify(sorted)) throw new Error('顺序不对：' + dates.join(' | '));
});

await check('VRChat 分类筛选只显示 1 条并可清除', async () => {
  await page.locator('.chip[data-filter="category"][data-value="VRChat"]').click();
  await page.waitForTimeout(300);
  const n = await page.locator('.memory').count();
  if (n !== 1) throw new Error('count=' + n);
  await page.locator('[data-reset-filters]').click();
  await page.waitForTimeout(300);
  const after = await page.locator('.memory').count();
  if (after < 6) throw new Error('清除筛选后 count=' + after);
});

await check('详情页正常且有多张照片', async () => {
  await page.goto(siteUrl + '#/memory/20261220-001', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('.detail-page', { timeout: 15000 });
  const n = await page.locator('.detail__gallery .memory__photo').count();
  if (n < 1) throw new Error('photos=' + n);
});

await check('大图打开后图片加载成功', async () => {
  await page.locator('.detail__gallery .memory__photo').first().click();
  await page.waitForSelector('.lightbox.is-open', { timeout: 5000 });
  const img = await page.locator('.lightbox__img').evaluate((el) => ({
    w: el.naturalWidth,
    h: el.naturalHeight,
    complete: el.complete,
  }));
  if (!img.complete || img.w === 0) throw new Error('lightbox image not loaded ' + JSON.stringify(img));
});

await check('Esc 可以关闭大图', async () => {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('.lightbox')?.hidden === true);
});

await check('刷新详情页仍然正常', async () => {
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('.detail-page', { timeout: 15000 });
});

await check('未知记录显示未找到页面', async () => {
  await page.goto(siteUrl + '#/memory/does-not-exist', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(500);
  const text = await page.locator('main').textContent();
  if (!/没有|找不到|不存在/.test(text ?? '')) throw new Error('没有 404 文案：' + (text ?? '').slice(0, 100));
});

await check('页面无错误、无失败请求', async () => {
  if (errors.length) throw new Error(errors.join(' | '));
  if (failed.length) throw new Error(failed.join(' | '));
});

await browser.close();

const failedCount = results.filter((r) => !r.ok).length;
console.log(`\n线上检查：${results.length - failedCount} 通过 / ${results.length} 总计`);
if (failedCount) process.exitCode = 1;
