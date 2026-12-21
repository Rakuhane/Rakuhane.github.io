// 首页：封面、回忆册入口与一张装饰照片。
import { site, albumLink } from '../data/site.js';
import { escapeHtml, resolveAsset } from '../lib/utils.js';
import { icon } from '../lib/icons.js';

export function renderHome() {
  const album = albumLink();
  const albumAttrs = album.external ? ' target="_blank" rel="noopener noreferrer"' : '';
  const homePhoto = String(site.homePhoto ?? '').trim();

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
      ${homePhoto ? `<div class="page">
        <figure class="home-photo reveal">
          <img src="${escapeHtml(resolveAsset(homePhoto))}" alt="" loading="lazy" decoding="async" />
        </figure>
      </div>` : ''}
    </div>
  </main>`;
}
