// 顶部导航与页脚：所有页面共用的外壳。
import { site, albumLink } from '../data/site.js';
import { icon } from '../lib/icons.js';
import { escapeHtml } from '../lib/utils.js';

const THEME_KEY = 'vrc-archive:theme';

export function getStoredTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'dark' || value === 'light' ? value : '';
  } catch {
    return '';
  }
}

export function setStoredTheme(theme) {
  try {
    if (theme === 'dark' || theme === 'light') localStorage.setItem(THEME_KEY, theme);
    else localStorage.removeItem(THEME_KEY);
  } catch {
    /* 隐私模式下 localStorage 可能不可用，忽略即可 */
  }
}

function currentThemeIsDark() {
  const explicit = getStoredTheme();
  if (explicit) return explicit === 'dark';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'dark' || theme === 'light') root.dataset.theme = theme;
  else delete root.dataset.theme;
  updateThemeToggle();
}

function updateThemeToggle() {
  const button = document.querySelector('.theme-toggle');
  if (!button) return;
  const dark = currentThemeIsDark();
  button.innerHTML = icon(dark ? 'sun' : 'moon');
  button.setAttribute('aria-label', dark ? '切换到浅色主题' : '切换到深色主题');
  button.setAttribute('title', dark ? '切换到浅色主题' : '切换到深色主题');
}

export function renderHeader(active) {
  const album = albumLink();
  const albumAttrs = album.external ? ' target="_blank" rel="noopener noreferrer"' : '';
  const albumCurrent = !album.external && active === 'timeline' ? 'aria-current="page"' : '';
  return `<header class="site-header" id="site-header">
    <div class="site-header__inner">
      <a class="brand" href="#/" aria-label="${site.title} 首页">
        <span>${site.title}</span>
        <span class="brand__dot" aria-hidden="true"></span>
        <span class="brand__sub">${site.subtitle}</span>
      </a>
      <nav class="nav" aria-label="主导航">
        <a class="nav__link" href="#/" ${active === 'home' ? 'aria-current="page"' : ''}>首页</a>
        <a class="nav__link" href="${escapeHtml(album.href)}"${albumAttrs} ${albumCurrent}>回忆册${album.external ? '<span class="sr-only">（在新窗口打开）</span>' : ''}</a>
        <button class="theme-toggle" type="button" aria-label="切换主题"></button>
      </nav>
    </div>
  </header>`;
}

export function renderFooter() {
  return `<footer class="site-footer">
    <div class="site-footer__inner">
      <span class="site-footer__note">${site.footerNote}</span>
      <span>${site.title} · ${site.subtitle}</span>
    </div>
  </footer>`;
}

let scrollBound = false;

export function bindHeader() {
  if (!scrollBound) {
    scrollBound = true;
    const header = document.getElementById('site-header');
    if (header) {
      const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }
  }
  updateThemeToggle();
  const toggle = document.querySelector('.theme-toggle');
  toggle?.addEventListener('click', () => {
    const next = currentThemeIsDark() ? 'light' : 'dark';
    setStoredTheme(next);
    applyTheme(next);
  });
}
