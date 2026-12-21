# 测试报告

- 测试日期：2026-12-21
- 环境：Windows，Node.js（运行时），Vite 8.4.4，本机 Chrome（headless，由 playwright-core 驱动）
- 测试对象：构建后的 `dist/`（模拟部署在子路径 `/two-memories/` 下，与 GitHub Pages 项目仓库地址结构一致）

## 汇总

| 测试 | 命令 | 结果 |
| --- | --- | --- |
| 内容与图片路径校验 | `npm run validate` | 通过（6 条记录，14 张图片引用） |
| 单元测试 | `npm test` | 38 / 38 通过 |
| 管理台接口冒烟 | 临时启动 `npm run admin -- --port 4179` | 通过（页面、状态、预览、校验、记录新增/上传/改文案/删图/删除均正常，测试后已清理） |
| 生产构建 | `npm run build` | 通过（index 1.35 kB / CSS 20.13 kB / JS 25.37 kB） |
| 端到端测试 | `npm run test:e2e` | 25 / 25 通过 |
| 响应式与补充测试 | `npm run test:responsive` | 11 / 11 通过 |

> 说明：端到端测试只在本机运行，CI 工作流中只运行校验、单元测试和构建（CI 环境没有安装 Chrome，且 playwright-core 不下载浏览器）。端到端测试的截图/结果可用 `CHROME_PATH` 指定浏览器。

## 1. 内容校验

`npm run validate` 检查：

- `site.json` 封面文件与首页装饰图 `homePhoto` 存在；`albumUrl` 如果填写则必须是 http/https 链接
- `memories.json` 是合法 JSON 数组；每条记录的 `id` 唯一、`date` 为合法 `YYYY-MM-DD`、`title`/`description` 非空
- 每张图片的 `src`/`thumb` 文件存在于 `public/` 下，扩展名属于 `.jpg/.jpeg/.png/.webp/.avif`
- 任何字段都不能出现 `data:image/` Base64 图片
- `category` 是字符串数组

结果：通过，6 条记录，14 张图片引用。

## 2. 单元测试（38 项）

`tests/unit/utils.test.mjs`

- `parseISODate`：合法日期解析为 UTC、非法日期（2026-02-30、2026-13-01、非字符串）返回 null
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

- `renderHome`：站点名称、背景图、单张装饰照片、回忆册入口（默认指向腾讯文档，新窗口打开）；不含“最新记录”区域、人物头像、记录天数/起点与随机回顾
- `renderTimeline`：日期倒序、按年分组、多图记录、分类/年份筛选、筛选状态 `aria-pressed`、清除筛选按钮、空状态
- `renderDetail`：完整文字（换行转 `<br>`）、所有照片、说明文字、返回时间轴、相邻记录、未知 id 的 404
- `renderMemory`：时间轴卡片包含标题、日期、地点、标签、详情链接
- `parseHash` / `resolveRoute` / `timelineHref`：首页、时间轴、带 query 的筛选、详情、未知路由；筛选参数往返
- XSS：标题/描述/图片 alt 中的 `<script>`、`"` 等被转义
- `renderHeader` / `renderFooter`：导航高亮、主题切换按钮、页脚

`tests/unit/admin-core.test.mjs`

- `parseCategories`：字符串/数组输入、中文分隔符、去重、空值
- `supportedExtension`：大小写不敏感、多扩展名、拒绝不支持的格式
- `makeMemoryId`：同日递增、跨日重新计数
- `nextImageName`：在原图与缩略图中找最大编号并递增，空目录从 `01` 开始
- `imagePaths`：生成大图与缩略图相对路径
- `normalizeMemory`：必填项校验、生成新 id、修改时保留原 id 与未改字段、非法输入报错
- `sortMemoriesForFile`：日期倒序、同日按 id 倒序
- `moveItem`：上移/下移与越界不变
- `removeImageAt`：返回新对象、不修改原对象、越界返回 null

## 3. 本地管理台冒烟

临时启动 `node scripts/admin.mjs --port 4179` 后用 HTTP 请求验证：

- `GET /` 返回管理台页面（200）
- `GET /api/state` 返回当前记录与站点设置（200）
- `GET /preview/images/optimized/memories/2026-12-20/01.thumb.webp` 返回 `image/webp`（200）
- `POST /api/validate` 返回内容校验结果（`ok: true`，6 条记录，14 张图片引用）
- `POST /api/memory` 新增记录并自动生成 id `20261221-001`
- `POST /api/memory/<id>/images?name=test.png` 上传 PNG，自动生成 `01.webp` 与 `01.thumb.webp` 并追加到记录
- `PATCH /api/memory/<id>/image` 修改照片的 `alt` 与 `caption`
- `DELETE /api/memory/<id>/image?index=0` 移除照片并清理文件
- `DELETE /api/memory/<id>` 删除测试记录

测试结束后已删除临时记录与 `public/images/memories/2026-12-21`、`public/images/optimized/memories/2026-12-21` 空目录，`src/data/memories.json` 恢复原状。

## 4. 端到端测试（25 / 25 通过）

构建产物通过本地静态服务器挂在 `/two-memories/` 子路径下，用无头 Chrome 模拟手机（390×844，触摸）和桌面（1280×900）访问。

- 首页：标题、站点名称、背景图加载、单张装饰照片加载、回忆册入口（默认指向腾讯文档，新窗口打开）；不显示“最新记录”区域、人物头像、记录起点、记录天数与随机回顾
- 时间轴：记录按日期从新到旧、年份分组、单条记录显示多张照片、图片懒加载属性、点击进入详情
- 筛选：分类筛选（世界探索 -> 5 条）、年份筛选（2026 -> 6 条）、清除筛选恢复全部
- 详情：独立 URL `#/memory/<id>`、刷新后仍正常、完整文字、多张照片、返回时间轴、相邻记录
- 大图浏览：点击图片打开、上一张/下一张按钮、键盘左右键、Esc 关闭、点击空白处关闭、手机触摸滑动切换、缩略图跳转、图片数量提示、关闭后页面可继续操作
- 图片：所有图片请求成功、无 Base64 图片、图片保持原始比例（自然宽高比与显示宽高比一致，不裁切）
- 移动端：390px 与 320px 下首页/时间轴/详情无横向溢出，图片不超出屏幕
- 桌面端：布局正常、无横向溢出、按钮与键盘切换
- 404：未知记录 id 显示未找到页面并提供返回时间轴入口
- 子路径：`/two-memories/` 下 CSS/JS/图片路径正确
- 主题：切换深色主题并持久化到 localStorage，刷新后保持
- 控制台：全程无错误、无未捕获异常

## 5. 响应式与补充测试（11 / 11 通过）

- 320×568、360×800、430×932、768×1024、1366×768 五种视口下，首页/时间轴/详情/大图均无横向溢出，大图不超出屏幕
- 320px 宽时首页无统计区、显示单张装饰照片且无横向溢出
- 详情页相邻记录跳转与返回时间轴
- 深色主题下时间轴与详情正常渲染
- 筛选状态写入 URL，刷新后保留
- 详情页大图打开时浏览器后退会关闭大图
- 无第三方脚本/统计：页面运行时除本机地址外无外部请求（本机安全软件注入的请求会被忽略并计数提示）；同时静态扫描构建产物，没有引用外部脚本/样式/图片（仅保留 SVG 命名空间、GitHub Pages 地址和回忆册按钮指向的 docs.qq.com 页面链接）

## 6. 线上部署验证

- 仓库：`https://github.com/Rakuhane/Rakuhane.github.io`（公开仓库，`main` 分支）
- GitHub Pages 设置：已通过 GitHub API 将 Source 从 “Deploy from a branch” 切换为 **GitHub Actions**（`build_type: workflow`），`https_enforced: true`
- 线上地址：`https://rakuhane.github.io/`
- 当前部署：`main` @ `44f9efb`，GitHub Actions 运行 `50838108268` 成功；线上入口脚本为 `assets/index-CQ3vhhDU.js`，首页已使用新的封面背景和单张装饰照片 `images/optimized/home/decor.webp`，不再包含“新的记录”区域。

## 7. 测试中发现并修复的问题

- 路由模块曾错误地从 `router.js` 导入 `closeLightbox`，Vite 构建报 `MISSING_EXPORT`，已改为从 `lightbox.js` 导入。
- Node 测试导入 JSON 报 `ERR_IMPORT_ATTRIBUTE_MISSING`，已使用 `import ... with { type: 'json' }`。
- 大图浏览器关闭后隐藏元素仍拦截点击，已改为 `hidden` + `visibility`/`pointer-events` 控制。
- 端到端测试中懒加载图片未滚动导致等待超时，测试已先滚动到图片位置。
- 手机端大图按钮被隐藏导致点击超时，测试改用键盘/触摸操作。
- 本机 Kaspersky 向浏览器注入脚本造成“无外部请求”误报，测试已排除已知安全软件域名并增加构建产物静态扫描。
