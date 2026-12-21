// 首页：封面、最新记录。
import { site, albumLink } from '../data/site.js';
import {
  escapeHtml,
  formatDate,
  resolveAsset,
  thumbnailOf,
  sortMemories,
} from '../lib/utils.js';
import { icon } from '../lib/icons.js';

export function renderHome(memories) {
  const sorted = sortMemories(memories);
  const latest = sorted.slice(0, 2);
  const album = albumLink();
  const albumAttrs = album.external ? ' target="_blank" rel="noopener noreferrer"' : '';

  return `<main id="main">
    <div class="home">
      <section class="hero" aria-labelledby="hero-title">
        <img class="hero__bg" src="${escapeHtml(resolveAsset(site.cover))}" alt="" fetchpriority="high" decoding="async" />
        <div class="hero__veil" aria-hidden="true"></div>
        <div class="hero__content">
          <p class="eyebrow hero__eyebrow reveal">${escapeHtml(site.eyebrow)}</p>
          <h1 class="hero__title reveal" id="hero-title" style="--reveal-delay: 120">${escapeHtml(site.title)}</h1>
          <p class="hero__subtitle reveal" style="--reveal-delay: 240">${escapeHtml(site.subtitle)}</p>
          <p class="hero__note reveal" style="--reveal-delay: 360">${escapeHtml(site.heroNote)}</p>
          <a class="hero__cta reveal" href="${escapeHtml(album.href)}"${albumAttrs} style="--reveal-delay: 480">
            打开回忆册${album.external ? '<span class="sr-only">（在新窗口打开）</span>' : ''} ${icon('arrowRight')}
          </a>
        </div>
        <span class="hero__scroll" aria-hidden="true"></span>
      </section>

      <div class="page">
        <section class="latest" aria-labelledby="latest-title">
          <div class="latest__head">
            <div>
              <p class="eyebrow">最近</p>
              <h2 class="latest__title" id="latest-title">新的记录</h2>
            </div>
            <a class="link-more" href="#/timeline">查看全部记录 ${icon('arrowRight')}</a>
          </div>
          ${latest.length ? `<div class="latest__list">${latest.map(renderLatestCard).join('')}</div>` : renderEmptyState()}
        </section>
      </div>
    </div>
  </main>`;
}

function renderLatestCard(memory) {
  const cover = memory.images[0];
  const count = memory.images.length;
  return `<a class="latest-card reveal" href="#/memory/${encodeURIComponent(memory.id)}">
    <div class="latest-card__media">
      <img src="${escapeHtml(resolveAsset(thumbnailOf(cover)))}" alt="${escapeHtml(cover.alt || memory.title)}" loading="lazy" decoding="async" />
      ${count > 1 ? `<span class="latest-card__count">${count} 张</span>` : ''}
    </div>
    <span class="latest-card__date">${escapeHtml(formatDate(memory.date, 'long'))}${memory.location ? ` · ${escapeHtml(memory.location)}` : ''}</span>
    <h3 class="latest-card__title">${escapeHtml(memory.title)}</h3>
    <p class="latest-card__desc">${escapeHtml(memory.description)}</p>
  </a>`;
}

function renderEmptyState() {
  return `<div class="empty">
    <p class="empty__title">还没有记录</p>
    <p class="empty__text">用管理工具添加第一条 VRChat 记录，它就会出现在这里。</p>
  </div>`;
}
