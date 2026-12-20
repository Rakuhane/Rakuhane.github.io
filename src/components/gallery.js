// 图片画廊：注册图片列表、渲染图片按钮、绑定大图浏览器与加载状态。
import { escapeHtml, resolveAsset, thumbnailOf } from '../lib/utils.js';
import { openLightbox } from './lightbox.js';

const galleries = new Map();

export function registerGallery(key, images) {
  galleries.set(key, images);
}

export function getGallery(key) {
  return galleries.get(key);
}

/**
 * 渲染一张可点击放大的照片。
 * @param {object} options
 * @param {string} options.gallery 画廊 key
 * @param {number} options.index 图片序号
 * @param {object} options.image 图片对象 { src, thumb, alt, caption }
 * @param {string} options.base 资源 base
 * @param {boolean} [options.useFull] 是否直接显示大图（详情页用）
 * @param {boolean} [options.showCaption] 是否显示说明文字
 * @param {boolean} [options.wide] 是否占满整行
 */
export function renderFigure({ gallery, index, image, base, useFull = false, showCaption = true, wide = false }) {
  const alt = image.alt || image.caption || '回忆照片';
  const label = image.caption || image.alt || `第 ${index + 1} 张照片`;
  const source = useFull ? image.src : thumbnailOf(image);
  return `<figure class="memory__figure${wide ? ' memory__figure--wide' : ''}">
    <button class="memory__photo is-loading" type="button" data-gallery="${escapeHtml(gallery)}" data-index="${index}" aria-label="查看大图：${escapeHtml(label)}">
      <img src="${escapeHtml(resolveAsset(source, base))}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" draggable="false" />
    </button>
    ${showCaption ? `<figcaption>${escapeHtml(image.caption || '')}</figcaption>` : ''}
  </figure>`;
}

/** 处理图片加载完成/失败后的占位动画移除。 */
let hydrated = false;
export function hydrateGalleryImages(root) {
  if (hydrated) return;
  hydrated = true;
  const onLoad = (event) => {
    const target = event.target;
    if (target instanceof HTMLImageElement && target.closest('.memory__photo')) {
      target.closest('.memory__photo').classList.remove('is-loading');
    }
  };
  root.addEventListener('load', onLoad, true);
  root.addEventListener('error', onLoad, true);

  // 有些图片在监听器绑定前就已经加载完成（例如缓存命中）
  requestAnimationFrame(() => {
    root.querySelectorAll('.memory__photo.is-loading img').forEach((img) => {
      if (img.complete) img.closest('.memory__photo').classList.remove('is-loading');
    });
  });
}

/** 点击图片按钮打开大图浏览器。 */
let clicksBound = false;
export function bindGalleryClicks(root, base) {
  if (clicksBound) return;
  clicksBound = true;
  root.addEventListener('click', (event) => {
    const trigger = event.target.closest('.memory__photo');
    if (!trigger) return;
    const images = getGallery(trigger.dataset.gallery);
    if (!images || !images.length) return;
    openLightbox(images, Number(trigger.dataset.index) || 0, base);
  });
}

/** 路由切换时清空上一页注册过的画廊，避免内存累积。 */
export function clearGalleries() {
  galleries.clear();
}
