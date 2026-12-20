import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseISODate,
  daysTogether,
  nextAnniversary,
  formatDate,
  sortMemories,
  filterMemories,
  groupByYear,
  collectCategories,
  collectYears,
  resolveAsset,
  thumbnailOf,
  excerpt,
  escapeHtml,
} from '../../src/lib/utils.js';

test('parseISODate 解析有效日期', () => {
  assert.deepEqual(parseISODate('2026-12-20'), { y: 2026, m: 12, d: 20 });
  assert.deepEqual(parseISODate('2024-02-29'), { y: 2024, m: 2, d: 29 });
});

test('parseISODate 拒绝非法日期', () => {
  assert.throws(() => parseISODate('2026-02-29'), /不存在/);
  assert.throws(() => parseISODate('2026-13-01'), /不存在/);
  assert.throws(() => parseISODate('2026/12/20'), /格式/);
  assert.throws(() => parseISODate(''), /格式/);
});

test('daysTogether 纪念日当天记为第 1 天', () => {
  assert.equal(daysTogether('2025-10-07', new Date(2025, 9, 7)), 1);
});

test('daysTogether 跨月、跨年计算正确', () => {
  assert.equal(daysTogether('2025-10-07', new Date(2025, 9, 8)), 2);
  assert.equal(daysTogether('2025-12-31', new Date(2026, 0, 1)), 2);
  assert.equal(daysTogether('2026-01-01', new Date(2026, 0, 31)), 31);
  assert.equal(daysTogether('2024-02-28', new Date(2024, 2, 1)), 3); // 闰年
  assert.equal(daysTogether('2025-02-28', new Date(2025, 2, 1)), 2); // 平年
  assert.equal(daysTogether('2026-12-20', new Date(2026, 11, 21)), 2);
});

test('daysTogether 跨夏令时边界也不差一天', () => {
  assert.equal(daysTogether('2026-03-01', new Date(2026, 2, 31)), 31);
  assert.equal(daysTogether('2026-10-01', new Date(2026, 10, 1)), 32);
});

test('daysTogether 不早于 1', () => {
  assert.equal(daysTogether('2026-12-20', new Date(2026, 11, 19)), 1);
});

test('nextAnniversary 返回今天（纪念日当天）', () => {
  const result = nextAnniversary('2025-10-07', new Date(2026, 9, 7));
  assert.equal(result.date, '2026-10-07');
  assert.equal(result.days, 0);
  assert.equal(result.years, 1);
});

test('nextAnniversary 今年已过时指向明年', () => {
  const result = nextAnniversary('2025-10-07', new Date(2026, 9, 8));
  assert.equal(result.date, '2027-10-07');
  assert.equal(result.days, 364);
  assert.equal(result.years, 2);
});

test('nextAnniversary 今年未到时指向今年', () => {
  const result = nextAnniversary('2025-10-07', new Date(2026, 0, 1));
  assert.equal(result.date, '2026-10-07');
  assert.equal(result.years, 1);
});

test('nextAnniversary 2 月 29 日在平年按 2 月 28 日处理', () => {
  const result = nextAnniversary('2024-02-29', new Date(2026, 0, 1));
  assert.equal(result.date, '2026-02-28');
  assert.equal(result.years, 2);
});

test('formatDate 各种风格', () => {
  assert.equal(formatDate('2026-12-20', 'long'), '2026年12月20日');
  assert.equal(formatDate('2026-12-20', 'dotted'), '2026.12.20');
  assert.equal(formatDate('2026-12-20', 'monthDay'), '12月20日');
  assert.equal(formatDate('2026-12-20', 'weekday'), '周日');
  assert.equal(formatDate('2026-12-20', 'year'), '2026');
  assert.equal(formatDate('2026-12-20'), '2026年12月20日');
});

const sample = [
  { id: '20261007-001', date: '2026-10-07', title: 'B', category: ['特别纪念日'], images: [] },
  { id: '20261220-001', date: '2026-12-20', title: 'A', category: ['VRChat', '日常生活'], images: [] },
  { id: '20261220-002', date: '2026-12-20', title: 'C', category: ['日常生活'], images: [] },
  { id: '20251111-001', date: '2025-11-11', title: 'D', category: ['旅行'], images: [] },
];

test('sortMemories 按日期从新到旧，同日按 ID 倒序', () => {
  const sorted = sortMemories(sample);
  assert.deepEqual(
    sorted.map((item) => item.id),
    ['20261220-002', '20261220-001', '20261007-001', '20251111-001'],
  );
  // 不修改原数组
  assert.equal(sample[0].id, '20261007-001');
});

test('filterMemories 按分类与年份筛选', () => {
  assert.equal(filterMemories(sample, { category: '日常生活' }).length, 2);
  assert.equal(filterMemories(sample, { category: '旅行' }).length, 1);
  assert.equal(filterMemories(sample, { year: '2026' }).length, 3);
  assert.equal(filterMemories(sample, { year: '2025' }).length, 1);
  assert.equal(filterMemories(sample, { category: '日常生活', year: '2026' }).length, 2);
  assert.equal(filterMemories(sample, {}).length, 4);
});

test('groupByYear 年份与组内记录都从新到旧', () => {
  const groups = groupByYear(sample);
  assert.deepEqual(groups.map((group) => group.year), ['2026', '2025']);
  assert.deepEqual(groups[0].memories.map((item) => item.id), ['20261220-002', '20261220-001', '20261007-001']);
  assert.deepEqual(groups[1].memories.map((item) => item.id), ['20251111-001']);
});

test('collectCategories 常用分类优先，其余按名称排序', () => {
  assert.deepEqual(collectCategories(sample), ['日常生活', '旅行', 'VRChat', '特别纪念日']);
  assert.deepEqual(collectCategories([{ category: ['自定义', '其他', '日常生活'] }]), ['日常生活', '其他', '自定义']);
});

test('collectYears 年份从新到旧', () => {
  assert.deepEqual(collectYears(sample), ['2026', '2025']);
});

test('resolveAsset 在任意 base 下都能正确拼接', () => {
  assert.equal(resolveAsset('images/a.jpg'), './images/a.jpg');
  assert.equal(resolveAsset('/images/a.jpg'), './images/a.jpg');
  assert.equal(resolveAsset('images/a.jpg', 'https://example.com/repo/'), 'https://example.com/repo/images/a.jpg');
  assert.equal(resolveAsset('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.equal(resolveAsset(''), '');
});

test('thumbnailOf 优先缩略图', () => {
  assert.equal(thumbnailOf({ src: 'a.webp', thumb: 'a.thumb.webp' }), 'a.thumb.webp');
  assert.equal(thumbnailOf({ src: 'a.webp' }), 'a.webp');
  assert.equal(thumbnailOf(null), '');
});

test('excerpt 截断长文本', () => {
  assert.equal(excerpt('短文本', 10), '短文本');
  assert.equal(excerpt('一二三四五六七八九十', 5), '一二三四五…');
  assert.equal(excerpt('  a   b  ', 10), 'a b');
});

test('escapeHtml 转义所有危险字符', () => {
  assert.equal(escapeHtml('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
});
