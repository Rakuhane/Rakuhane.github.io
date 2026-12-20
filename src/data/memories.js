// 数据入口：把 memories.json 与 site.js 汇总导出，并提供分类/年份等派生数据。
import rawMemories from './memories.json' with { type: 'json' };
import { site } from './site.js';

/** 原始记录数组（保持文件中的顺序；页面渲染时会统一排序）。 */
export const memories = rawMemories;

export { site };

export default memories;
