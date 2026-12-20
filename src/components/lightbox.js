// 大图浏览器（Lightbox）：支持上一张/下一张、键盘操作、触摸滑动、点击空白关闭、焦点管理。
import { escapeHtml, resolveAsset, thumbnailOf } from '../lib/utils.js';
import { icon } from '../lib/icons.js';

let overlay = null;
let state = null;
let lastFocused = null;
let touchStart = null;
let bound = false;

function onKeydown(event) {
  if (!state) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeLightbox();
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    go(-1);
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    go(1);
  } else if (event.key === 'Tab') {
    trapFocus(event);
  }
}

function trapFocus(event) {
  if (!overlay) return;
  const focusables = [...overlay.querySelectorAll('button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])')];
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function onTouchStart(event) {
  if (!state || event.touches.length !== 1) return;
  const touch = event.touches[0];
  touchStart = { x: touch.clientX, y: touch.clientY, t: Date.now() };
}

function onTouchEnd(event) {
  if (!state || !touchStart || event.changedTouches.length !== 1) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart.x;
  const dy = touch.clientY - touchStart.y;
  const elapsed = Date.now() - touchStart.t;
  touchStart = null;
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2 && elapsed < 800) {
    go(dx < 0 ? 1 : -1);
  }
}

function ensureOverlay() {
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '照片大图浏览');
  overlay.hidden = true;
  overlay.innerHTML = `
    <div class="lightbox__top">
      <span class="lightbox__counter" aria-live="polite"></span>
      <button class="lightbox__close" type="button" aria-label="关闭大图">${icon('close')}</button>
    </div>
    <div class="lightbox__stage">
      <button class="lightbox__nav lightbox__nav--prev" type="button" aria-label="上一张">${icon('chevronLeft')}</button>
      <div class="lightbox__track"><img class="lightbox__img" alt="" draggable="false" /></div>
      <button class="lightbox__nav lightbox__nav--next" type="button" aria-label="下一张">${icon('chevronRight')}</button>
    </div>
    <div class="lightbox__bottom">
      <p class="lightbox__caption"></p>
      <p class="lightbox__hint">左右滑动切换 · 点击空白处关闭</p>
      <div class="lightbox__thumbs" aria-label="照片缩略图"></div>
    </div>`;
  document.body.appendChild(overlay);

  overlay.querySelector('.lightbox__close').addEventListener('click', closeLightbox);
  overlay.querySelector('.lightbox__nav--prev').addEventListener('click', () => go(-1));
  overlay.querySelector('.lightbox__nav--next').addEventListener('click', () => go(1));
  const stage = overlay.querySelector('.lightbox__stage');
  stage.addEventListener('touchstart', onTouchStart, { passive: true });
  stage.addEventListener('touchend', onTouchEnd, { passive: true });
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay || event.target.classList.contains('lightbox__stage') || event.target.classList.contains('lightbox__track')) {
      closeLightbox();
    }
  });
  overlay.querySelector('.lightbox__thumbs').addEventListener('click', (event) => {
    const thumb = event.target.closest('.lightbox__thumb');
    if (!thumb || !state) return;
    show(Number(thumb.dataset.index));
  });

  if (!bound) {
    document.addEventListener('keydown', onKeydown);
    bound = true;
  }
  return overlay;
}

function renderThumbs() {
  const thumbs = overlay.querySelector('.lightbox__thumbs');
  if (!state || state.images.length < 2) {
    thumbs.hidden = true;
    return;
  }
  thumbs.hidden = false;
  thumbs.innerHTML = state.images
    .map((image, index) => `<button class="lightbox__thumb" type="button" data-index="${index}" aria-label="查看第 ${index + 1} 张" aria-current="${index === state.index}">
      <img src="${escapeHtml(resolveAsset(thumbnailOf(image), state.base))}" alt="" loading="lazy" decoding="async" />
    </button>`)
    .join('');
}

function render() {
  const { images, index, base } = state;
  const image = images[index];
  const img = overlay.querySelector('.lightbox__img');
  img.classList.remove('is-ready');
  img.src = resolveAsset(image.src, base);
  img.alt = image.alt || image.caption || '';
  img.onload = () => img.classList.add('is-ready');
  img.onerror = () => img.classList.add('is-ready');

  overlay.querySelector('.lightbox__counter').textContent = images.length > 1 ? `${index + 1} / ${images.length}` : '';
  overlay.querySelector('.lightbox__caption').textContent = image.caption || image.alt || '';
  overlay.querySelector('.lightbox__nav--prev').disabled = index === 0;
  overlay.querySelector('.lightbox__nav--next').disabled = index === images.length - 1;
  overlay.querySelectorAll('.lightbox__thumb').forEach((thumb, i) => {
    thumb.setAttribute('aria-current', String(i === index));
    if (i === index) thumb.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  });

  // 预加载相邻图片，切换时更顺滑
  for (const offset of [-1, 1]) {
    const next = images[index + offset];
    if (next) {
      const preload = new Image();
      preload.src = resolveAsset(next.src, base);
    }
  }
}

function show(index) {
  if (!state) return;
  state.index = Math.min(Math.max(index, 0), state.images.length - 1);
  render();
}

function go(delta) {
  if (!state) return;
  const next = state.index + delta;
  if (next < 0 || next >= state.images.length) return;
  show(next);
}

export function openLightbox(images, index = 0, base = './') {
  if (!Array.isArray(images) || images.length === 0) return;
  ensureOverlay();
  lastFocused = document.activeElement;
  state = { images, index: Math.min(Math.max(index, 0), images.length - 1), base };
  overlay.hidden = false;
  overlay.querySelector('.lightbox__thumbs').innerHTML = '';
  renderThumbs();
  render();
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => overlay.classList.add('is-open'));
  overlay.querySelector('.lightbox__close').focus({ preventScroll: true });
}

export function closeLightbox() {
  if (!overlay || !state) return;
  state = null;
  overlay.classList.remove('is-open');
  document.body.classList.remove('no-scroll');
  const finish = () => {
    if (!overlay || state) return;
    overlay.hidden = true;
    overlay.querySelector('.lightbox__img').removeAttribute('src');
  };
  // 等过渡结束再隐藏；同时用定时器兜底（例如用户开启了“减少动态效果”）
  const onTransitionEnd = (event) => {
    if (event.target !== overlay) return;
    overlay.removeEventListener('transitionend', onTransitionEnd);
    finish();
  };
  overlay.addEventListener('transitionend', onTransitionEnd);
  setTimeout(finish, 340);
  lastFocused?.focus?.({ preventScroll: true });
}

export function isLightboxOpen() {
  return Boolean(state);
}
