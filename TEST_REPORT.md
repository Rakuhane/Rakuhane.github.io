# 测试报告

- 测试日期：2026-12-21
- 环境：Windows，Node.js v22.14.0，npm（`F:\nodejs`），Vite 8.4.4，本机 Chrome（headless，由 playwright-core 驱动）
- 测试对象：构建后的 `dist/`（模拟部署在子路径 `/two-memories/` 下，与 GitHub Pages 项目仓库地址结构一致）

## 汇总

| 测试 | 命令 | 结果 |
| --- | --- | --- |
| 内容与图片路径校验 | `npm run validate` | 通过（6 条记录，14 张图片引用） |
| 单元测试 | `npm test` | 35 / 35 通过 |
| 生产构建 | `npm run build` | 通过（index 1.37 kB / CSS 24.38 kB / JS 29.05 kB） |
| 端到端测试 | `npm run test:e2e` | 25 / 25 通过 |
| 响应式与补充测试 | `npm run test:responsive` | 11 / 11 通过 |

> 说明：端到端测试只在本机运行，CI 工作流中只运行校验、单元测试和构建（CI 环境没有安装 Chrome，且 playwright-core 不下载浏览器）。端到端测试的截图/结果可用 `CHROME_PATH` 指定浏览器。

## 1. 内容校验

`npm run validate` 检查：

- `site.js` 必填字段、纪念日格式、头像/封面文件存在
- `memories.json` 是合法 JSON 数组；每条记录的 `id` 唯一、`date` 为合法 `YYYY-MM-DD`、`title`/`description` 非空
- 每张图片的 `src`/`thumb` 文件存在于 `public/` 下，扩展名属于 `.jpg/.jpeg/.png/.webp`
- 任何字段都不能出现 `data:image/` Base64 图片
- `category` 是字符串数组

结果：通过，6 条记录，14 张图片引用。

## 2. 单元测试（35 项）

`tests/unit/utils.test.mjs`

- `parseISODate`：合法日期解析为 UTC、非法日期（2026-02-30、2026-13-01、非字符串）返回 null
- `daysTogether`：纪念日当天为第 1 天、次日为第 2 天、跨月/跨年/闰年、过去的纪念日、非法日期返回 null
- `nextAnniversary`：当年未到、当年已过、当天、闰年 2 月 29 日纪念日在平年取 2 月 28 日
- `formatDate`：`long`（2026年12月20日）、`dotted`、`day`、`month`、`monthDay`、`weekday`、`year`
- `sortMemories`：按日期从新到旧、同一天按 id 倒序、不修改原数组
- `filterMemories`：按分类、按年份、组合筛选、`全部` 不做限制
- `groupByYear` / `collectYears` / `collectCategories`：按年分组、年份倒序、分类按常用顺序并收集自定义分类
- `thumbnailOf` / `resolveAsset`：缩略图回退、以 `/` 开头的路径也能处理、相对路径拼接
- `excerpt`：截断并加省略号、保留短文本、合并空白
- `escapeHtml`：转义 `& < > " '`

`tests/unit/images.test.mjs`

- `isSupportedImage`：识别 `.jpg/.jpeg/.png/.webp`（大小写不敏感），拒绝 `.gif/.svg/.txt`
- `naturalSort`：`2.jpg` 排在 `10.jpg` 前面
- `optimizedName` / `thumbName`：`01.JPG` → `01.webp`、`01.thumb.webp`
- `listImages`：过滤非图片文件并自然排序
- `scanDateDirectory`：返回某日期目录下的图片文件名，目录不存在时返回空数组

`tests/unit/pages.test.mjs`

- `renderHome`：站点名称、两个人名、头像、纪念日、天数、背景图、最新回忆、下一个纪念日、时间轴入口
- `renderTimeline`：日期倒序、按年分组、多图记录、分类/年份筛选、筛选状态 `aria-pressed`、清除筛选按钮、空状态
- `renderDetail`：完整文字（换行转 `<br>`）、所有照片、说明文字、返回时间轴、相邻记录、未知 id 的 404
- `renderMemory`：时间轴卡片包含标题、日期、地点、标签、详情链接
- `parseHash` / `resolveRoute` / `timelineHref`：首页、时间轴、带 query 的筛选、详情、未知路由；筛选参数往返
- XSS：标题/描述/图片 alt 中的 `<script>`、`"` 等被转义
- `renderHeader` / `renderFooter`：导航高亮、主题切换按钮、页脚

## 3. 端到端测试（25 项，`npm run test:e2e`）

构建产物通过本地静态服务器挂在 `/two-memories/` 子路径下，用无头 Chrome 模拟手机（390×844，触摸）和桌面（1280×900）访问。

- 首页：标题、站点名称、头像、纪念日、相识天数（与当前日期计算的期望值一致）、背景图加载、最新回忆、进入时间轴
- 时间轴：记录按日期从新到旧、年份分组、单条记录显示多张照片、图片懒加载属性、点击进入详情
- 筛选：分类筛选、年份筛选、组合筛选、筛选后条数正确、URL 记录筛选状态、清除筛选恢复全部
- 详情：独立 URL `#/memory/<id>`、刷新后仍正常、完整文字、多张照片、返回时间轴、相邻记录
- 大图浏览：点击图片打开、上一张/下一张按钮、键盘左右键、Esc 关闭、点击空白处关闭、手机触摸滑动切换、缩略图跳转、图片数量提示、关闭后页面可继续操作
- 图片：所有图片请求成功、无 Base64 图片、图片保持原始比例（自然宽高比与显示宽高比一致，不裁切）
- 移动端：390px 与 320px 下首页/时间轴/详情无横向溢出，图片不超出屏幕
- 桌面端：布局正常、无横向溢出、按钮与键盘切换
- 404：未知记录 id 显示未找到页面并提供返回时间轴入口
- 子路径：`/two-memories/` 下 CSS/JS/图片路径正确
- 主题：切换深色主题并持久化到 localStorage，刷新后保持
- 控制台：全程无错误、无未捕获异常

## 4. 响应式与补充测试（11 项，`npm run test:responsive`）

- 320×568、360×800、430×932、768×1024、1366×768 五种视口下，首页/时间轴/详情/大图均无横向溢出，大图不超出屏幕
- 320px 宽时首页统计区可读（单列或三列且数字不被截断）
- 详情页相邻记录跳转与返回时间轴
- 深色主题下时间轴与详情正常渲染
- 筛选状态写入 URL，刷新后保留
- 详情页大图打开时浏览器后退会关闭大图
- 无第三方脚本/统计：页面运行时除本机地址外无外部请求（本机安全软件注入的请求会被忽略并计数提示）；同时静态扫描构建产物，没有引用外部脚本/样式/图片（仅保留 SVG 命名空间和 GitHub Pages 地址）

## 5. 线上部署验证（已完成）

- 仓库：`https://github.com/Rakuhane/Rakuhane.github.io`（公开仓库，`main` 分支）
- GitHub Pages 设置：已通过 GitHub API 将 Source 从 “Deploy from a branch” 切换为 **GitHub Actions**（`build_type: workflow`），`https_enforced: true`
- Actions 工作流 “Deploy to GitHub Pages”（`.github/workflows/deploy.yml`）：
  - 首次 push 触发运行 `50668940941`，build 与 deploy 全部成功；切换 Pages 来源后重跑（attempt 2）同样全部成功：Checkout、Setup Node.js、Install dependencies、Validate content、Run unit tests、Build site、Upload Pages artifact、Deploy to GitHub Pages 均为 success
  - 线上地址：`https://rakuhane.github.io/`，HTTPS 正常（`Last-Modified` 更新为部署时间）
  - 线上产物：`index.html` 已引用构建后的 `./assets/index-*.js` 与 `./assets/index-*.css`；`images/optimized/cover/cover.webp`、`images/optimized/memories/2026-12-20/01.webp`、`favicon.svg`、`.nojekyll` 均返回 200
- 浏览器实测线上站点（无头 Chrome，390×844 移动视口，经本机代理访问）：
  - 首页标题/主标题、图片全部加载、天数统计正常、无横向溢出
  - 时间轴显示 6 条记录、按日期倒序、VRChat 分类筛选结果为 1 条、清除筛选正常
  - 详情页 `#/memory/20261220-001` 正常，大图打开后图片加载成功、Esc 可关闭，刷新详情页仍正常
  - 未知 id 显示 404 页面；控制台无错误、无失败请求（已忽略本机安全软件注入请求）

仍建议在真实手机上做的检查（需要设备）：

- [ ] 用真实 iOS Safari / Android Chrome 打开 `https://rakuhane.github.io/`，测试触摸滑动大图、NFC 卡片写入地址并轻触打开
- [ ] 替换示例占位图、网站名称、头像和纪念日后再部署

## 6. 测试中发现并修复的问题

- 路由模块曾错误地从 `router.js` 导入 `closeLightbox`，Vite 构建报 `MISSING_EXPORT`，已改为从 `lightbox.js` 导入。
- Node 测试导入 JSON 报 `ERR_IMPORT_ATTRIBUTE_MISSING`，已使用 `import ... with { type: 'json' }`。
- 大图浏览器关闭后隐藏元素仍拦截点击，已改为 `hidden` + `visibility`/`pointer-events` 控制。
- 端到端测试中懒加载图片未滚动导致等待超时，测试已先滚动到图片位置。
- 手机端大图按钮被隐藏导致点击超时，测试改用键盘/触摸操作。
- 本机 Kaspersky 向浏览器注入脚本造成“无外部请求”误报，测试已排除已知安全软件域名并增加构建产物静态扫描。
