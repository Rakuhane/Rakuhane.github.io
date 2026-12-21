// 站点级信息（名称、封面与文案等）存放在 site.json。
// 可以直接编辑 site.json，也可以运行 `npm run admin` 用本地管理台修改。
// 修改后提交并推送到 GitHub，Actions 会自动重新构建并部署。
import data from './site.json' with { type: 'json' };

export const site = data;

export default site;
