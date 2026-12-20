// 与页面无关的纯函数工具：日期计算、排序、筛选、路径解析等。
// 这些函数同时被单元测试直接导入。

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const CATEGORY_ORDER = ['日常生活', '旅行', 'VRChat', '特别纪念日', '其他'];

/** 解析 YYYY-MM-DD 为 { y, m, d }，并校验日期真实存在。 */
export function parseISODate(dateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr ?? ''));
  if (!match) {
    throw new Error(`无效的日期格式（应为 YYYY-MM-DD）：${dateStr}`);
  }
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== m - 1 ||
    probe.getUTCDate() !== d
  ) {
    throw new Error(`不存在的日期：${dateStr}`);
  }
  return { y, m, d };
}

/**
 * 计算“相识第几天”。纪念日当天记为第 1 天。
 * 使用 UTC 日期计算，避免时区与夏令时造成 ±1 天误差。
 */
export function daysTogether(anniversary, now = new Date()) {
  const { y, m, d } = parseISODate(anniversary);
  const start = Date.UTC(y, m - 1, d);
  const end = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.floor((end - start) / MS_PER_DAY) + 1;
  return Math.max(1, days);
}

/**
 * 计算下一次纪念日（只按月和日，不看年份）。
 * 返回 { date: 'YYYY-MM-DD', days: 距离天数, years: 是第几周年 }。
 * 当天即为纪念日时 days = 0。2 月 29 日的纪念日在平年按 2 月 28 日处理。
 */
export function nextAnniversary(anniversary, now = new Date()) {
  const { y, m, d } = parseISODate(anniversary);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const pad = (n) => String(n).padStart(2, '0');

  const makeTarget = (year) => {
    const lastDay = new Date(Date.UTC(year, m, 0)).getUTCDate();
    const day = Math.min(d, lastDay);
    return {
      time: Date.UTC(year, m - 1, day),
      date: `${year}-${pad(m)}-${pad(day)}`,
    };
  };

  let year = now.getFullYear();
  let target = makeTarget(year);
  if (target.time < today) {
    year += 1;
    target = makeTarget(year);
  }
  return {
    date: target.date,
    days: Math.round((target.time - today) / MS_PER_DAY),
    years: year - y,
  };
}

/** 按指定风格格式化日期。 */
export function formatDate(dateStr, style = 'long') {
  const { y, m, d } = parseISODate(dateStr);
  const pad = (n) => String(n).padStart(2, '0');
  switch (style) {
    case 'long':
      return `${y}年${m}月${d}日`;
    case 'dotted':
      return `${y}.${pad(m)}.${pad(d)}`;
    case 'day':
      return String(d);
    case 'month':
      return `${m}月`;
    case 'monthDay':
      return `${m}月${d}日`;
    case 'weekday':
      return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
    case 'year':
      return String(y);
    default:
      return `${y}年${m}月${d}日`;
  }
}

/** 返回新数组：按日期从新到旧排序，同一天按 ID 倒序。 */
export function sortMemories(memories) {
  return [...memories].sort(
    (a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)),
  );
}

/** 按分类与年份筛选。category / year 为空字符串表示不过滤。 */
export function filterMemories(memories, { category = '', year = '' } = {}) {
  return memories.filter((memory) => {
    if (category) {
      const categories = Array.isArray(memory.category) ? memory.category : [];
      if (!categories.includes(category)) return false;
    }
    if (year) {
      if (!String(memory.date).startsWith(`${year}-`)) return false;
    }
    return true;
  });
}

/** 按年份分组，年份从新到旧；组内记录同样从新到旧。 */
export function groupByYear(memories) {
  const groups = [];
  for (const memory of sortMemories(memories)) {
    const year = String(memory.date).slice(0, 4);
    let group = groups.find((item) => item.year === year);
    if (!group) {
      group = { year, memories: [] };
      groups.push(group);
    }
    group.memories.push(memory);
  }
  return groups;
}

/** 收集所有出现过的分类，常用分类优先，其余按名称排序。 */
export function collectCategories(memories) {
  const present = new Set();
  for (const memory of memories) {
    for (const category of memory.category ?? []) present.add(category);
  }
  const preferred = CATEGORY_ORDER.filter((name) => present.has(name));
  const others = [...present].filter((name) => !CATEGORY_ORDER.includes(name)).sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
  return [...preferred, ...others];
}

/** 收集所有年份，从新到旧。 */
export function collectYears(memories) {
  return [...new Set(memories.map((memory) => String(memory.date).slice(0, 4)))].sort((a, b) => b.localeCompare(a));
}

/** 缩略图优先，没有配置 thumb 时回退到原图。 */
export function thumbnailOf(image) {
  if (!image) return '';
  return image.thumb || image.src || '';
}

/** 把 public/ 下的相对路径解析为带 base 的资源 URL。 */
export function resolveAsset(path, base = './') {
  if (!path) return '';
  if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(path) || path.startsWith('data:')) return path;
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  return cleanBase + String(path).replace(/^\/+/, '');
}

/** 生成纯文本摘要。 */
export function excerpt(text, max = 80) {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  return `${flat.slice(0, max)}…`;
}

/** HTML 转义，所有写入 innerHTML 的用户内容都必须经过它。 */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}
