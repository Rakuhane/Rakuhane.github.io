// 本地管理台的纯逻辑：分类解析、id 生成、图片命名与排序等，便于单元测试。
import path from 'node:path';

export const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

/** 把用户输入的分类（字符串或数组）整理成去重后的数组。 */
export function parseCategories(input) {
  const list = Array.isArray(input) ? input : String(input ?? '').split(/[,，、\n]+/);
  const result = [];
  for (const item of list) {
    const value = String(item ?? '').trim();
    if (value && !result.includes(value)) result.push(value);
  }
  return result;
}

/** 校验并返回受支持的图片扩展名（小写），不支持时返回空字符串。 */
export function supportedExtension(filename) {
  const ext = path.extname(String(filename ?? '')).toLowerCase();
  return IMAGE_EXTENSIONS.includes(ext) ? ext : '';
}

/** 根据日期和已有记录生成下一个记录 id：YYYYMMDD-001。 */
export function makeMemoryId(memories, date) {
  const prefix = String(date).replaceAll('-', '');
  let max = 0;
  for (const memory of memories) {
    const match = new RegExp(`^${prefix}-(\\d+)$`).exec(String(memory.id ?? ''));
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

/**
 * 在已有文件名中找下一个编号：01.jpg、02.jpg ……（至少两位，超过 99 后自然增长）。
 * existingNames 可以是原图或优化图的文件名，带不带 .thumb.webp 都可以。
 */
export function nextImageName(existingNames, ext) {
  let max = 0;
  for (const name of existingNames) {
    const base = String(name).replace(/\.thumb\.webp$/i, '').replace(/\.[^.]+$/, '');
    const match = /^(\d+)/.exec(base);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${String(max + 1).padStart(2, '0')}${ext}`;
}

/** 生成管理台使用的缩略图/大图相对路径。 */
export function imagePaths(date, filename) {
  const stem = path.basename(filename, path.extname(filename));
  return {
    src: `images/optimized/memories/${date}/${stem}.webp`,
    thumb: `images/optimized/memories/${date}/${stem}.thumb.webp`,
  };
}

/** 把一条记录整理成写入 memories.json 的规范结构。 */
export function normalizeMemory(input, { existing = null, memories = [] } = {}) {
  const date = String(input?.date ?? existing?.date ?? '').trim();
  const title = String(input?.title ?? existing?.title ?? '').trim();
  const description = String(input?.description ?? existing?.description ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('日期格式应为 YYYY-MM-DD');
  if (!title) throw new Error('标题不能为空');
  if (!description) throw new Error('正文不能为空');

  const images = Array.isArray(input?.images) ? input.images : existing?.images ?? [];
  const normalizedImages = images.map((image) => ({
    src: String(image?.src ?? '').trim(),
    thumb: String(image?.thumb ?? '').trim(),
    alt: String(image?.alt ?? '').trim(),
    caption: String(image?.caption ?? '').trim(),
  }));
  if (normalizedImages.some((image) => !image.src)) throw new Error('存在缺少 src 的图片');

  const id = String(existing?.id ?? input?.id ?? '').trim() || makeMemoryId(memories, date);
  return {
    id,
    date,
    title,
    description,
    location: String(input?.location ?? existing?.location ?? '').trim(),
    category: parseCategories(input?.category ?? existing?.category ?? []),
    images: normalizedImages,
  };
}

/** 把记录按日期从新到旧排序（同一天按 id 倒序），用于写回文件。 */
export function sortMemoriesForFile(memories) {
  return [...memories].sort(
    (a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)),
  );
}

/** 上移/下移数组中的元素，返回新数组；越界时原样返回。 */
export function moveItem(list, index, offset) {
  const target = index + offset;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return [...list];
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** 从记录里删除一张图片，返回 { memory, removed }（不修改原对象）。 */
export function removeImageAt(memory, index) {
  if (!Array.isArray(memory.images) || index < 0 || index >= memory.images.length) {
    return { memory: { ...memory, images: [...(memory.images ?? [])] }, removed: null };
  }
  const images = [...memory.images];
  const [removed] = images.splice(index, 1);
  return { memory: { ...memory, images }, removed };
}
