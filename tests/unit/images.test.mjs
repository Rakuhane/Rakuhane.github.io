import test from 'node:test';
import assert from 'node:assert/strict';
import { IMAGE_EXTENSIONS, isSupportedImage, naturalSort, thumbName, optimizedName } from '../../src/lib/images.js';

test('IMAGE_EXTENSIONS 包含 jpg/jpeg/png/webp', () => {
  assert.deepEqual(IMAGE_EXTENSIONS, ['.jpg', '.jpeg', '.png', '.webp']);
});

test('isSupportedImage 大小写不敏感', () => {
  assert.equal(isSupportedImage('01.JPG'), true);
  assert.equal(isSupportedImage('01.jpeg'), true);
  assert.equal(isSupportedImage('01.PNG'), true);
  assert.equal(isSupportedImage('01.webp'), true);
  assert.equal(isSupportedImage('01.gif'), false);
  assert.equal(isSupportedImage('notes.txt'), false);
});

test('naturalSort 按数字顺序排序', () => {
  const names = ['10.jpg', '2.jpg', '1.jpg', '01.jpg'];
  assert.deepEqual([...names].sort(naturalSort), ['1.jpg', '01.jpg', '2.jpg', '10.jpg']);
});

test('thumbName / optimizedName 生成规则', () => {
  assert.equal(thumbName('01.jpg'), '01.thumb.webp');
  assert.equal(thumbName('photo.PNG'), 'photo.thumb.webp');
  assert.equal(optimizedName('01.jpg'), '01.webp');
  assert.equal(optimizedName('photo.PNG'), 'photo.webp');
});
