import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCategories,
  supportedExtension,
  makeMemoryId,
  nextImageName,
  imagePaths,
  normalizeMemory,
  sortMemoriesForFile,
  moveItem,
  removeImageAt,
} from '../../scripts/admin-core.mjs';

test('parseCategories 支持字符串、数组与中文分隔符，并去重', () => {
  assert.deepEqual(parseCategories('世界探索, 拍照留念，好友相聚、世界探索'), ['世界探索', '拍照留念', '好友相聚']);
  assert.deepEqual(parseCategories(['a', ' b ', 'a', '']), ['a', 'b']);
  assert.deepEqual(parseCategories(null), []);
});

test('supportedExtension 只接受受支持的图片扩展名', () => {
  assert.equal(supportedExtension('photo.JPG'), '.jpg');
  assert.equal(supportedExtension('a.b.webp'), '.webp');
  assert.equal(supportedExtension('note.txt'), '');
  assert.equal(supportedExtension(''), '');
});

test('makeMemoryId 在已有记录基础上递增', () => {
  const memories = [{ id: '20261220-001' }, { id: '20261220-002' }, { id: '20261219-001' }];
  assert.equal(makeMemoryId(memories, '2026-12-20'), '20261220-003');
  assert.equal(makeMemoryId(memories, '2026-12-21'), '20261221-001');
});

test('nextImageName 在原图与优化图中找最大编号并递增', () => {
  assert.equal(nextImageName(['01.webp', '02.webp', '03.thumb.webp'], '.png'), '04.png');
  assert.equal(nextImageName(['09.jpg', '10.thumb.webp'], '.jpg'), '11.jpg');
  assert.equal(nextImageName([], '.jpg'), '01.jpg');
  assert.equal(nextImageName(['100.webp'], '.webp'), '101.webp');
});

test('imagePaths 生成大图与缩略图相对路径', () => {
  assert.deepEqual(imagePaths('2026-12-21', '04.png'), {
    src: 'images/optimized/memories/2026-12-21/04.webp',
    thumb: 'images/optimized/memories/2026-12-21/04.thumb.webp',
  });
});

test('normalizeMemory 校验必填项并生成新 id', () => {
  const memory = normalizeMemory(
    {
      date: '2026-12-21',
      title: '  测试记录  ',
      description: ' 正文 ',
      category: '世界探索, 拍照留念',
      images: [{ src: 'images/optimized/memories/2026-12-21/01.webp', thumb: 'images/optimized/memories/2026-12-21/01.thumb.webp' }],
    },
    { memories: [{ id: '20261221-001' }] },
  );
  assert.equal(memory.id, '20261221-002');
  assert.equal(memory.title, '测试记录');
  assert.equal(memory.description, '正文');
  assert.deepEqual(memory.category, ['世界探索', '拍照留念']);
  assert.equal(memory.images[0].alt, '');
  assert.equal(memory.images[0].caption, '');
});

test('normalizeMemory 修改记录时保留原 id 与未改字段', () => {
  const existing = {
    id: '20261220-001',
    date: '2026-12-20',
    title: '旧标题',
    description: '旧正文',
    location: 'VRChat · 旧世界',
    category: ['世界探索'],
    images: [{ src: 'a.webp', thumb: 'a.thumb.webp', alt: '旧 alt', caption: '旧文案' }],
  };
  const memory = normalizeMemory({ ...existing, title: '新标题', category: '新分类' }, { existing, memories: [existing] });
  assert.equal(memory.id, '20261220-001');
  assert.equal(memory.title, '新标题');
  assert.equal(memory.description, '旧正文');
  assert.deepEqual(memory.category, ['新分类']);
  assert.equal(memory.images[0].caption, '旧文案');
});

test('normalizeMemory 对非法输入抛出明确错误', () => {
  assert.throws(() => normalizeMemory({ date: '2026/12/21', title: 't', description: 'd', images: [] }), /日期格式/);
  assert.throws(() => normalizeMemory({ date: '2026-12-21', title: ' ', description: 'd', images: [] }), /标题/);
  assert.throws(() => normalizeMemory({ date: '2026-12-21', title: 't', description: '', images: [] }), /正文/);
  assert.throws(() => normalizeMemory({ date: '2026-12-21', title: 't', description: 'd', images: [{ src: '' }] }), /src/);
});

test('sortMemoriesForFile 按日期倒序、同日按 id 倒序', () => {
  const sorted = sortMemoriesForFile([
    { id: '20261219-001', date: '2026-12-19' },
    { id: '20261220-001', date: '2026-12-20' },
    { id: '20261220-002', date: '2026-12-20' },
  ]);
  assert.deepEqual(sorted.map((m) => m.id), ['20261220-002', '20261220-001', '20261219-001']);
});

test('moveItem 交换相邻元素，越界时不变', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, -1), ['a', 'c', 'b']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, -1), ['a', 'b', 'c']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, 1), ['a', 'b', 'c']);
});

test('removeImageAt 返回新对象且不修改原对象', () => {
  const memory = { id: 'x', images: [{ src: 'a' }, { src: 'b' }] };
  const { memory: next, removed } = removeImageAt(memory, 0);
  assert.deepEqual(removed, { src: 'a' });
  assert.deepEqual(next.images, [{ src: 'b' }]);
  assert.equal(memory.images.length, 2);
  assert.equal(removeImageAt(memory, 5).removed, null);
});
