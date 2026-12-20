// 时间轴里的一条回忆记录（含多图自适应排版）。
import { escapeHtml, formatDate, parseISODate } from '../lib/utils.js';
import { renderFigure, registerGallery } from './gallery.js';
import { icon } from '../lib/icons.js';

/**
 * 渲染一条回忆。
 * @param {object} memory
 * @param {object} [options]
 * @param {'timeline'|'detail'} [options.variant]
 * @param {string} [options.base]
 * @param {boolean} [options.clampText] 时间轴里是否截断长文
 */
export function renderMemory(memory, { variant = 'timeline', base = './', clampText = true } = {}) {
  const galleryKey = `${variant}-${memory.id}`;
  registerGallery(galleryKey, memory.images);
  const { year, month, day } = parseISODate(memory.date);
  const imageCount = memory.images.length;
  const isDetail = variant === 'detail';

  const galleryClass = imageCount === 1 ? 'memory__gallery memory__gallery--single' : 'memory__gallery memory__gallery--multi';
  const figures = memory.images
    .map((image, index) =>
      renderFigure({
        gallery: galleryKey,
        index,
        image,
        base,
        useFull: isDetail,
        showCaption: isDetail || Boolean(image.caption),
      }),
    )
    .join('');

  const body = isDetail
    ? `<p class="detail__text">${escapeHtml(memory.description)}</p>
       <div class="detail__gallery">${figures}</div>`
    : `<p class="memory__text${clampText ? ' memory__text--clamped' : ''}">${escapeHtml(memory.description)}</p>
       <div class="${galleryClass}">${figures}</div>`;

  if (isDetail) {
    return `<article class="detail" aria-labelledby="detail-title">
      <div class="detail__meta">
        <span class="detail__date">${escapeHtml(formatDate(memory.date, 'long'))}</span>
        <span class="detail__weekday">${escapeHtml(formatDate(memory.date, 'weekday'))}</span>
        ${memory.location ? `<span class="detail__place">${icon('pin')} ${escapeHtml(memory.location)}</span>` : ''}
      </div>
      <h1 class="detail__title" id="detail-title">${escapeHtml(memory.title)}</h1>
      ${renderTags(memory.category, 'detail__tags')}
      ${body}
    </article>`;
  }

  return `<article class="memory" id="memory-${escapeHtml(memory.id)}" aria-labelledby="memory-title-${escapeHtml(memory.id)}">
    <span class="memory__dot" aria-hidden="true"></span>
    <div class="memory__head">
      <time class="memory__date" datetime="${escapeHtml(memory.date)}">
        <span class="memory__date-day">${String(day).padStart(2, '0')}</span>
        <span class="memory__date-ym">${year}年${month}月</span>
      </time>
      ${memory.location ? `<span class="memory__place">${icon('pin')} ${escapeHtml(memory.location)}</span>` : ''}
    </div>
    <h2 class="memory__title" id="memory-title-${escapeHtml(memory.id)}">
      <a href="#/memory/${encodeURIComponent(memory.id)}">${escapeHtml(memory.title)}</a>
    </h2>
    ${renderTags(memory.category)}
    ${body}
    <div class="memory__actions">
      <a class="memory__detail-link" href="#/memory/${encodeURIComponent(memory.id)}">查看详情 ${icon('arrowRight')}</a>
      ${imageCount > 1 ? `<span class="memory__count">共 ${imageCount} 张照片</span>` : ''}
    </div>
  </article>`;
}

function renderTags(categories, className = 'memory__tags') {
  if (!Array.isArray(categories) || !categories.length) return '';
  return `<div class="${className}">${categories
    .map((category) => `<span class="tag">${escapeHtml(category)}</span>`)
    .join('')}</div>`;
}
