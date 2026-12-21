// 记录时间轴：按年份分组、按日期从新到旧，支持分类与年份筛选，筛选状态写入 URL。
import {
  escapeHtml,
  sortMemories,
  groupByYear,
  collectCategories,
  collectYears,
  filterMemories as filterMemoriesBase,
} from '../lib/utils.js';
import { renderMemory } from '../components/memory.js';

/**
 * @param {object[]} memories
 * @param {{ category?: string, year?: string }} filters
 */
export function filterMemories(memories, filters = {}) {
  const category = filters.category && filters.category !== '全部' ? filters.category : '';
  const year = filters.year && filters.year !== '全部' ? String(filters.year) : '';
  return filterMemoriesBase(memories, { category, year });
}

export function renderTimeline(memories, filters = {}) {
  const categories = collectCategories(memories);
  const years = collectYears(memories);
  const activeCategory = filters.category && categories.includes(filters.category) ? filters.category : '全部';
  const activeYear = filters.year && years.includes(String(filters.year)) ? String(filters.year) : '全部';

  const filtered = sortMemories(filterMemories(memories, { category: activeCategory, year: activeYear }));
  const groups = groupByYear(filtered);

  return `<main id="main" class="page timeline-page">
    <div class="page-head">
      <p class="eyebrow">VRChat Timeline</p>
      <h1 class="page-head__title">记录时间轴</h1>
      <p class="page-head__desc">按记录日期从新到旧排列。点开任意一条，可以慢慢读、慢慢看。</p>
    </div>

    <div class="filters" role="region" aria-label="筛选记录">
      <div class="filters__row">
        <div class="filters__group" role="group" aria-label="按分类筛选">
          <span class="filters__label">分类</span>
          ${renderChips('category', ['全部', ...categories], activeCategory)}
        </div>
        <div class="filters__group" role="group" aria-label="按年份筛选">
          <span class="filters__label">年份</span>
          ${renderChips('year', ['全部', ...years], activeYear)}
        </div>
        <span class="filters__count" aria-live="polite">共 ${filtered.length} 条${activeCategory !== '全部' || activeYear !== '全部' ? '（已筛选）' : ''}</span>
        ${activeCategory !== '全部' || activeYear !== '全部' ? '<button class="filters__reset" type="button" data-reset-filters>清除筛选</button>' : ''}
      </div>
    </div>

    ${groups.length ? renderGroups(groups) : renderEmpty()}
  </main>`;
}

function renderChips(type, options, active) {
  return options
    .map(
      (option) =>
        `<button class="chip" type="button" data-filter="${type}" data-value="${escapeHtml(option)}" aria-pressed="${option === active}">${escapeHtml(option)}</button>`,
    )
    .join('');
}

function renderGroups(groups) {
  return groups
    .map(
      (group) => `<section class="year-block" data-year="${escapeHtml(group.year)}" aria-label="${escapeHtml(group.year)} 年的记录">
        <div class="year-block__head">
          <h2 class="year-block__year">${escapeHtml(group.year)}</h2>
          <span class="year-block__label">${group.memories.length} 条记录</span>
        </div>
        <div class="year-block__list">
          ${group.memories.map((memory) => renderMemory(memory)).join('')}
        </div>
      </section>`,
    )
    .join('');
}

function renderEmpty() {
  return `<div class="empty">
    <p class="empty__title">没有找到符合条件的记录</p>
    <p class="empty__text">换一个分类或年份试试，或者清除筛选查看全部。</p>
    <div class="empty__action"><button class="btn btn--ghost" type="button" data-reset-filters>查看全部记录</button></div>
  </div>`;
}

/** 把筛选条件同步到当前 URL 的 query 上，方便收藏/分享/刷新后保留。 */
export function filtersToQuery(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category && filters.category !== '全部') params.set('category', filters.category);
  if (filters.year && filters.year !== '全部') params.set('year', String(filters.year));
  const query = params.toString();
  return query ? `?${query}` : '';
}

export function queryToFilters(query) {
  const params = new URLSearchParams(query);
  return {
    category: params.get('category') || '全部',
    year: params.get('year') || '全部',
  };
}
