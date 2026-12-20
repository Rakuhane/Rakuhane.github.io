// 与图片相关的纯逻辑，被图片处理工具、校验脚本和测试复用。
import fs from 'node:fs';
import path from 'node:path';

/** 支持的图片扩展名（小写，含点）。 */
export const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

/** 判断扩展名是否受支持。 */
export function isSupportedImage(filename) {
  return IMAGE_EXTENSIONS.includes(path.extname(filename).toLowerCase());
}

/** 把目录内的图片名转成稳定的排序键（自然排序，01.jpg < 02.jpg < 10.jpg）。 */
export function naturalSort(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

/** 列出目录中的受支持图片文件名（已自然排序）。目录不存在时返回空数组。 */
export function listImages(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && isSupportedImage(entry.name))
    .map((entry) => entry.name)
    .sort(naturalSort);
}

/** 生成缩略图文件名：01.jpg -> 01.thumb.webp */
export function thumbName(filename) {
  const base = path.basename(filename, path.extname(filename));
  return `${base}.thumb.webp`;
}

/** 生成优化后大图文件名：01.jpg -> 01.webp */
export function optimizedName(filename) {
  const base = path.basename(filename, path.extname(filename));
  return `${base}.webp`;
}

/** 收集某个日期目录下所有图片记录（供自动生成 memories.json 时使用）。 */
export function scanDateDirectory(publicDir, dateDir) {
  const dir = path.join(publicDir, 'images', 'memories', dateDir);
  return listImages(dir).map((name) => {
    const stem = path.basename(name, path.extname(name));
    return {
      src: `images/optimized/memories/${dateDir}/${optimizedName(name)}`,
      thumb: `images/optimized/memories/${dateDir}/${thumbName(name)}`,
      original: name,
      stem,
    };
  });
}
