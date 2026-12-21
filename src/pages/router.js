// 纯静态站点用 hash 路由：刷新任意页面地址都不会 404，不需要服务器回退配置。
//   #/              首页
//   #/timeline      时间轴（支持 ?category=世界探索&year=2026）
//   #/memory/<id>   记录详情
//
// 这里只负责“把 hash 解析成页面数据和 HTML”，不操作 DOM，因此可以直接做单元测试。

import { memories as defaultMemories } from '../data/memories.js';
import { renderHome } from './home.js';
import { renderTimeline, queryToFilters, filtersToQuery } from './timeline.js';
import { renderDetail, renderNotFound } from './detail.js';

/**
 * 把 location.hash 解析成路由对象。
 * 兼容形如 #/timeline?category=世界探索&year=2026 的地址。
 */
export function parseHash(hash) {
  const raw = (hash || '').replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const segments = pathPart.split('/').filter(Boolean).map((segment) => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  });
  return { path: '/' + segments.join('/'), segments, query: queryPart };
}

/**
 * 根据路由渲染页面，返回 { name, html, title }。
 */
export function resolveRoute(hash, data = defaultMemories) {
  const { segments, query } = parseHash(hash);

  if (segments.length === 0) {
    return { name: 'home', html: renderHome(data), title: '首页' };
  }
  if (segments[0] === 'timeline' && segments.length === 1) {
    const filters = queryToFilters(query);
    return { name: 'timeline', html: renderTimeline(data, filters), title: '记录时间轴', filters };
  }
  if (segments[0] === 'memory' && segments.length === 2) {
    const memory = data.find((item) => item.id === segments[1]);
    if (memory) {
      return { name: 'detail', html: renderDetail(memory, data), title: memory.title };
    }
    return { name: 'notfound', html: renderNotFound('没有找到这条记录'), title: '没有找到' };
  }
  return { name: 'notfound', html: renderNotFound('这一页没有找到'), title: '没有找到' };
}

export function timelineHref(filters) {
  return `#/timeline${filtersToQuery(filters)}`;
}
