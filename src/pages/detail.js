// 记录详情页：完整文字、全部照片、相邻记录导航。
import { escapeHtml, sortMemories, formatDate } from '../lib/utils.js';
import { renderMemory } from '../components/memory.js';
import { icon } from '../lib/icons.js';

export function renderDetail(memory, allMemories) {
  const sorted = sortMemories(allMemories);
  const index = sorted.findIndex((item) => item.id === memory.id);
  const newer = index > 0 ? sorted[index - 1] : null;
  const older = index >= 0 && index < sorted.length - 1 ? sorted[index + 1] : null;

  return `<main id="main" class="page detail-page">
    <a class="back-link" href="#/timeline">${icon('arrowLeft')} 返回时间轴</a>
    ${renderMemory(memory, { variant: 'detail', clampText: false })}
    <div class="detail__footer-nav">
      <a class="back-link" href="#/timeline">${icon('arrowLeft')} 全部记录</a>
      <div class="detail__adjacent">
        ${newer ? renderAdjacent(newer, '更新的一条') : ''}
        ${older ? renderAdjacent(older, '更早的一条') : ''}
      </div>
    </div>
  </main>`;
}

function renderAdjacent(memory, hint) {
  return `<a class="adjacent-link" href="#/memory/${encodeURIComponent(memory.id)}">
    <span class="adjacent-link__hint">${hint} · ${escapeHtml(formatDate(memory.date, 'long'))}</span>
    <span class="adjacent-link__title">${escapeHtml(memory.title)}</span>
  </a>`;
}

export function renderNotFound(message = '这一页没有找到') {
  return `<main id="main" class="page">
    <div class="notfound">
      <p class="notfound__code">404</p>
      <h1 class="notfound__title">${escapeHtml(message)}</h1>
      <p class="notfound__text">也许这条记录被移到了别处，或者链接写错了。</p>
      <a class="btn btn--solid" href="#/">回到首页</a>
    </div>
  </main>`;
}
