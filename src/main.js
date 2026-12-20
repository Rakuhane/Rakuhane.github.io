// 应用入口：渲染外壳、监听 hash 路由、绑定筛选与图片交互。
import './styles/main.css';
import { site } from './data/site.js';
import { memories } from './data/memories.js';
import { renderHeader, renderFooter, bindHeader, applyTheme, getStoredTheme } from './components/header.js';
import { resolveRoute, timelineHref } from './pages/router.js';
import { hydrateGalleryImages, bindGalleryClicks, clearGalleries } from './components/gallery.js';
import { isLightboxOpen, closeLightbox } from './components/lightbox.js';
import { escapeHtml } from './lib/utils.js';

const app = document.getElementById('app');

function currentBase() {
  // 资源路径相对于当前页面；Vite 的 base 为 './'，在 GitHub Pages 子路径下也成立
  return new URL('.', window.location.href).href;
}

function updateActiveNav(name) {
  document.querySelectorAll('.nav__link').forEach((link) => {
    const href = link.getAttribute('href');
    const isActive = (name === 'home' && href === '#/') || (name === 'timeline' && href === '#/timeline');
    if (isActive) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

function renderRoute({ preserveScroll = false } = {}) {
  clearGalleries();
  const route = resolveRoute(window.location.hash, memories);
  const base = currentBase();

  app.innerHTML = `
    ${renderHeader(route.name === 'home' ? 'home' : route.name === 'timeline' ? 'timeline' : '')}
    ${route.html}
    ${renderFooter()}
  `;

  document.title = route.name === 'home' ? `${site.title} · ${site.subtitle}` : `${route.title} · ${site.title}`;
  updateActiveNav(route.name);
  bindHeader();
  applyTheme(getStoredTheme());

  if (route.name === 'timeline') bindTimeline(route.filters);

  if (!preserveScroll) window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
}

function bindTimeline(filters) {
  const timeline = app.querySelector('.timeline-page');
  if (!timeline) return;

  const navigate = (nextFilters) => {
    const target = timelineHref(nextFilters);
    if (window.location.hash === target) {
      renderRoute({ preserveScroll: true });
    } else {
      window.location.hash = target;
    }
  };

  timeline.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-filter]');
    if (chip) {
      const type = chip.dataset.filter;
      const value = chip.dataset.value;
      navigate({ ...filters, [type]: value });
      return;
    }
    if (event.target.closest('[data-reset-filters]')) {
      navigate({ category: '全部', year: '全部' });
    }
  });
}

function init() {
  const stored = getStoredTheme();
  if (stored) applyTheme(stored);

  bindGalleryClicks(app, currentBase());
  hydrateGalleryImages(app);

  // 只在第一次进入时渲染；后续由 hashchange 驱动
  renderRoute();

  window.addEventListener('hashchange', () => {
    closeLightbox();
    renderRoute();
  });

  // 点击浏览器后退/前进时，若大图打开则先关闭
  window.addEventListener('popstate', () => {
    if (isLightboxOpen()) closeLightbox();
  });

  // 给外部脚本/调试用的小钩子
  window.__APP__ = {
    site,
    memories,
    renderRoute,
  };
}

init();
