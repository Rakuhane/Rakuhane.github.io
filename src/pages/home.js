// 首页：封面、两个人的介绍、纪念日与天数、最新回忆、下一次纪念日。
import { site } from '../data/site.js';
import {
  escapeHtml,
  daysTogether,
  formatDate,
  nextAnniversary,
  resolveAsset,
  thumbnailOf,
  sortMemories,
} from '../lib/utils.js';
import { icon } from '../lib/icons.js';

export function renderHome(memories) {
  const sorted = sortMemories(memories);
  const days = daysTogether(site.anniversary);
  const [personA, personB] = site.people;
  const latest = sorted.slice(0, 2);
  const next = nextAnniversary(site.anniversary);
  const totalImages = memories.reduce((sum, memory) => sum + memory.images.length, 0);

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
          <a class="hero__cta reveal" href="#/timeline" style="--reveal-delay: 480">
            进入回忆时间轴 ${icon('arrowRight')}
          </a>
        </div>
        <span class="hero__scroll" aria-hidden="true"></span>
      </section>

      <div class="page">
        <section class="home-intro" aria-labelledby="intro-title">
          <div class="reveal">
            <p class="eyebrow home-intro__kicker">${escapeHtml(site.introEyebrow)}</p>
            <h2 class="home-intro__headline" id="intro-title">${escapeHtml(site.introTitle)}</h2>
            <p class="home-intro__text">${escapeHtml(site.introText)}</p>
          </div>
          <div class="people reveal" style="--reveal-delay: 160">
            ${renderPerson(personA)}
            <span class="people__heart" aria-hidden="true">${icon('heart')}</span>
            ${renderPerson(personB)}
          </div>
        </section>

        <section class="stats reveal" aria-label="在一起的日子">
          <div class="stat">
            <span class="stat__value stat__value--days" data-days-since="${escapeHtml(site.anniversary)}">${days.toLocaleString('zh-CN')}</span>
            <span class="stat__label">相识至今</span>
            <span class="stat__hint">天</span>
          </div>
          <div class="stat">
            <span class="stat__value stat__value--date">${escapeHtml(formatDate(site.anniversary, 'dotted'))}</span>
            <span class="stat__label">纪念日</span>
            <span class="stat__hint">${escapeHtml(site.anniversaryNote)}</span>
          </div>
          <div class="stat">
            <span class="stat__value stat__value--count">${memories.length} 条 · ${totalImages} 张</span>
            <span class="stat__label">已收藏的回忆</span>
            <span class="stat__hint">持续更新中</span>
          </div>
        </section>

        <section class="latest" aria-labelledby="latest-title">
          <div class="latest__head">
            <div>
              <p class="eyebrow">最近</p>
              <h2 class="latest__title" id="latest-title">新的回忆</h2>
            </div>
            <a class="link-more" href="#/timeline">查看全部回忆 ${icon('arrowRight')}</a>
          </div>
          ${latest.length ? `<div class="latest__list">${latest.map(renderLatestCard).join('')}</div>` : renderEmptyState()}
        </section>

        <section class="reminder reveal" aria-label="下一个纪念日">
          <div>
            <p class="reminder__label">下一个纪念日</p>
            <p class="reminder__main">${escapeHtml(formatDate(next.date, 'long'))} · 第 ${next.years} 周年</p>
          </div>
          <div class="reminder__days">
            ${next.days === 0 ? '就是今天' : `还有 ${next.days} 天`}
          </div>
        </section>
      </div>
    </div>
  </main>`;
}

function renderPerson(person) {
  const avatar = person.avatar
    ? `<img class="person__avatar" src="${escapeHtml(resolveAsset(person.avatar))}" alt="${escapeHtml(person.name)}的头像" loading="lazy" decoding="async" />`
    : `<span class="person__avatar" aria-hidden="true"></span>`;
  return `<div class="person">
    ${avatar}
    <span class="person__name">${escapeHtml(person.name)}</span>
  </div>`;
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
    <p class="empty__title">还没有回忆</p>
    <p class="empty__text">在 memories.json 里添加第一条记录，它就会出现在这里。</p>
  </div>`;
}
