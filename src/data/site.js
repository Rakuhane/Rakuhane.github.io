// 站点级信息（名称、封面与文案等）存放在 site.json。
// 可以直接编辑 site.json，也可以运行 `npm run admin` 用本地管理台修改。
// 修改后提交并推送到 GitHub，Actions 会自动重新构建并部署。
import data from './site.json' with { type: 'json' };

export const site = data;

/**
 * 首页主入口与导航里“回忆册”的链接。
 * 配置了 http(s) 的 albumUrl 时打开外部回忆册（新窗口），否则回退到站内时间轴。
 */
export function albumLink() {
  const url = String(site.albumUrl ?? '').trim();
  return /^https?:\/\//i.test(url)
    ? { href: url, external: true }
    : { href: '#/timeline', external: false };
}

export default site;
