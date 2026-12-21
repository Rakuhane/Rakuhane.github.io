import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, resolveRoute, timelineHref } from '../../src/pages/router.js';
import { filtersToQuery, queryToFilters, filterMemories as filterPage } from '../../src/pages/timeline.js';
import { memories } from '../../src/data/memories.js';
import { renderMemory } from '../../src/components/memory.js';
import { renderHome } from '../../src/pages/home.js';
import { renderTimeline } from '../../src/pages/timeline.js';

test('parseHash 解析各种地址', () => {
  assert.deepEqual(parseHash('').segments, []);
  assert.deepEqual(parseHash('#/').segments, []);
  assert.deepEqual(parseHash('#/timeline').segments, ['timeline']);
  assert.deepEqual(parseHash('#/timeline?category=世界探索&year=2026').segments, ['timeline']);
  assert.equal(parseHash('#/timeline?category=世界探索&year=2026').query, 'category=世界探索&year=2026');
  assert.deepEqual(parseHash('#/memory/20261220-001').segments, ['memory', '20261220-001']);
  assert.deepEqual(parseHash('#/memory/%E4%B8%AD%E6%96%87').segments, ['memory', '中文']);
  assert.deepEqual(parseHash('#/memory/%E0%A4%A').segments, ['memory', '%E0%A4%A']);
});

test('resolveRoute 首页', () => {
  const route = resolveRoute('#/');
  assert.equal(route.name, 'home');
  assert.match(route.html, /打开回忆册/);
  assert.match(route.html, /https:\/\/docs\.qq\.com\/slide\/DSHVBSWtmdnhmVE9Z/);
  assert.match(route.html, /target="_blank"/);
  assert.match(route.html, /VRC 拾光/);
});

test('resolveRoute 时间轴与筛选', () => {
  const route = resolveRoute('#/timeline?category=世界探索&year=2026');
  assert.equal(route.name, 'timeline');
  assert.deepEqual(route.filters, { category: '世界探索', year: '2026' });
  assert.match(route.html, /共 5 条/);
  assert.match(route.html, /星海小屋的夜晚/);
  assert.doesNotMatch(route.html, /认识一年啦/);
});

test('resolveRoute 详情页与 404', () => {
  const detail = resolveRoute('#/memory/20261220-001');
  assert.equal(detail.name, 'detail');
  assert.equal(detail.title, '星海小屋的夜晚');
  assert.match(detail.html, /屋顶上的灯/);

  const missing = resolveRoute('#/memory/not-exist');
  assert.equal(missing.name, 'notfound');
  assert.match(missing.html, /404/);

  assert.equal(resolveRoute('#/whatever').name, 'notfound');
  assert.equal(resolveRoute('#/timeline/extra').name, 'notfound');
});

test('filtersToQuery / queryToFilters 往返', () => {
  const query = filtersToQuery({ category: '活动演出', year: '2026' });
  assert.equal(query, '?category=%E6%B4%BB%E5%8A%A8%E6%BC%94%E5%87%BA&year=2026');
  assert.deepEqual(queryToFilters(query.slice(1)), { category: '活动演出', year: '2026' });
  assert.deepEqual(queryToFilters(''), { category: '全部', year: '全部' });
  assert.equal(filtersToQuery({ category: '全部', year: '全部' }), '');
  assert.equal(timelineHref({ category: '世界探索' }), '#/timeline?category=%E4%B8%96%E7%95%8C%E6%8E%A2%E7%B4%A2');
});

test('页面筛选：全部、分类、年份、组合', () => {
  assert.equal(filterPage(memories, {}).length, memories.length);
  assert.equal(filterPage(memories, { category: '全部', year: '全部' }).length, memories.length);
  assert.equal(filterPage(memories, { category: '世界探索' }).length, 5);
  assert.equal(filterPage(memories, { year: '2026' }).length, memories.length);
  assert.equal(filterPage(memories, { category: '世界探索', year: '2025' }).length, 0);
});

test('示例数据本身合法且按预期可渲染', () => {
  assert.ok(Array.isArray(memories) && memories.length >= 3);
  const ids = new Set();
  for (const memory of memories) {
    assert.ok(memory.id && !ids.has(memory.id), `id 重复或为空：${memory.id}`);
    ids.add(memory.id);
    assert.ok(Array.isArray(memory.images) && memory.images.length >= 1);
    for (const image of memory.images) {
      assert.match(image.src, /^images\/optimized\//);
      assert.match(image.thumb, /\.thumb\.webp$/);
    }
  }
  // 至少有一条多图记录
  assert.ok(memories.some((m) => m.images.length > 1));
});

test('时间轴按日期从新到旧，且包含日期层次', () => {
  const html = renderTimeline(memories, {});
  const positions = memories.map((m) => html.indexOf(`id="memory-${m.id}"`));
  assert.ok(positions.every((pos) => pos > -1));
  const orderedIds = [...memories]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .map((m) => m.id);
  const orderedPositions = orderedIds.map((id) => html.indexOf(`id="memory-${id}"`));
  assert.deepEqual([...orderedPositions].sort((a, b) => a - b), orderedPositions);
  assert.match(html, /year-block__year/);
  assert.match(html, /2026/);
});

test('多图记录渲染全部图片按钮，单图记录有单图样式', () => {
  const multi = memories.find((m) => m.images.length >= 3);
  const html = renderMemory(multi);
  const buttons = html.match(/class="memory__photo/g) ?? [];
  assert.equal(buttons.length, multi.images.length);
  assert.match(html, /memory__gallery--multi/);
  assert.match(html, /loading="lazy"/);
  assert.match(html, /decoding="async"/);

  const single = memories.find((m) => m.images.length === 1);
  assert.match(renderMemory(single), /memory__gallery--single/);
});

test('首页渲染完整', () => {
  const html = renderHome();
  assert.match(html, /hero__bg/);
  assert.match(html, /home-photo/);
  assert.match(html, /images\/optimized\/home\/decor\.webp/);
  assert.doesNotMatch(html, /latest__title/);
  assert.doesNotMatch(html, /latest-card/);
  assert.doesNotMatch(html, /新的记录/);
  assert.doesNotMatch(html, /查看全部记录/);
  assert.doesNotMatch(html, /#\/memory\//);
  assert.doesNotMatch(html, /#\/timeline/);
  assert.doesNotMatch(html, /person__avatar/);
  assert.doesNotMatch(html, /记录至今/);
  assert.doesNotMatch(html, /记录起点/);
  assert.doesNotMatch(html, /reminder/);
  assert.match(html, /打开回忆册/);
  assert.match(html, /https:\/\/docs\.qq\.com\/slide\/DSHVBSWtmdnhmVE9Z/);
});

test('XSS：内容里的特殊字符被转义', () => {
  const evil = {
    id: 'evil-001',
    date: '2026-01-01',
    title: '<img src=x onerror=alert(1)>',
    description: '<script>alert(1)</script>',
    category: ['<b>tag</b>'],
    images: [{ src: 'images/optimized/x.webp', thumb: 'images/optimized/x.thumb.webp', alt: '"><script>', caption: '<i>cap</i>' }],
  };
  const html = renderMemory(evil);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /<img src=x onerror/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /&lt;b&gt;tag&lt;\/b&gt;/);
});
