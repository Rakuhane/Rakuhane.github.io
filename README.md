# VRC 拾光 · VRChat 记录册

一个纯静态的 VRChat 记录册网站，用来长期保存和展示朋友之间在 VRChat 里逛过的世界、拍过的照片和当时的文字记录。构建后可以免费托管在 GitHub Pages 上，把页面地址写入 NFC 卡片，手机轻触即可打开。

- 只记录 VRChat 里的内容：世界、朋友、活动、拍照，不涉及线下生活
- 不是恋人向网站，默认文案是朋友之间的记录册
- 没有后端、数据库、Docker、VPS 或内网穿透
- 不依赖付费 API、第三方云服务、统计或追踪脚本
- 适配手机（iOS Safari / Android Chrome）与电脑浏览器
- 新增记录只需要上传照片、改 JSON、推送，不需要改页面代码；也可以用本地管理台在浏览器里完成

> 关于隐私：GitHub Pages 是公开静态托管，**没有真正的登录和访问权限控制**。仓库如果是公开的，任何知道地址的人都能看到页面和图片。请不要放账号密码、Token、私人密钥或敏感个人信息；如果照片比较私密，请先确认仓库的公开性和隐私影响，或改用其他私有托管方式。

## 页面

| 地址 | 内容 |
| --- | --- |
| `#/` | 首页：网站名称、背景图、“打开回忆册”入口（默认指向腾讯文档回忆册，新窗口打开）和一张装饰照片 |
| `#/timeline` | 站内记录时间轴：按记录日期从新到旧，按年份分组，支持分类筛选与年份筛选（筛选状态写入 URL，可刷新/分享） |
| `#/memory/<id>` | 记录详情：完整文字、全部照片、上一张/下一张大图浏览、返回时间轴、相邻记录跳转 |

大图浏览器支持：点击图片打开、上一张/下一张（电脑按钮与键盘 `←` `→`）、手机左右滑动、缩略图跳转、`Esc` 关闭、点击空白处关闭。照片保留原始宽高比，不强制裁切；列表使用缩略图并懒加载。

## 技术栈

- 前端：原生 HTML / CSS / JavaScript（无框架运行时）
- 构建：Vite 8（`base: './'`，在 `https://<用户名>.github.io/<仓库名>/` 子路径下也能正常工作）
- 路由：hash 路由（`#/...`），纯静态托管下刷新任意页面都不会 404
- 内容：`src/data/memories.json` + `src/data/site.json`
- 图片处理：sharp（压缩为 WebP、生成缩略图）
- 本地管理台：Node 内置 http 服务 + 单页 HTML（只在 localhost 运行）
- 部署：GitHub Actions → GitHub Pages
- 测试：Node 内置测试运行器（单元测试）+ playwright-core 驱动本机 Chrome/Edge（端到端测试）

## 本地运行

需要 Node.js 20.19+（推荐 22）。

```bash
npm install
npm run dev          # 本地开发 http://127.0.0.1:5173
npm run build        # 构建到 dist/
npm run preview      # 本地预览构建结果 http://127.0.0.1:4173
```

其他命令：

```bash
npm run admin            # 打开本地管理台 http://127.0.0.1:4174（推荐，日常增删改都用它）
npm run validate         # 校验 memories.json / site.json 与图片路径
npm test                 # 单元测试
npm run test:e2e         # 端到端测试（需先 build，本机需有 Chrome 或 Edge，可用 CHROME_PATH 指定）
npm run images:optimize  # 压缩图片并生成缩略图
npm run memory:new -- 2026-12-21 "标题" "世界探索,拍照留念"   # 生成新记录 JSON（命令行方式）
```

## 本地管理台（推荐）

不用手动改 JSON，也不用记图片目录规则。运行：

```bash
npm run admin
```

浏览器打开 `http://127.0.0.1:4174` 后可以：

- **新增记录**：填写日期、标题、正文、地点/世界、分类，保存后自动生成 `id`
- **上传照片**：在记录里多选 `jpg / png / webp`，自动按 `01.jpg`、`02.jpg` 命名，并同时生成大图与缩略图
- **修改照片文案**：每张照片的 `alt`（图片描述）和 `caption`（照片文案）都可以直接改、即时保存
- **调整照片顺序**：上移 / 下移；也可以移除照片（不再被任何记录使用时同时删除原图与优化图）
- **修改站点文案**：标题、副标题、页眉小字、封面路径、首页装饰图路径、首页一句话、回忆册链接、页脚
- **运行内容校验**：点一下按钮就能看到 `npm run validate` 的结果
- **预览**：管理台里的图片直接读取 `public/images/`，保存后刷新页面即可看到效果

说明：

- 管理台只监听本机 `127.0.0.1`，不会上传到任何地方，也不会自动提交 git。
- 保存会直接写入 `src/data/memories.json`、`src/data/site.json` 和 `public/images/`。改完请用 `git status` / `git diff` 检查，再 `git add`、`git commit`、`git push`。
- 想换端口：`npm run admin -- --port 5180`。
- 管理台不会自动删除空的日期目录，也不会自动处理记录被删除后的孤立图片；需要的话手动清理即可。

## 目录结构

```text
.
├── .github/workflows/deploy.yml   # GitHub Actions 自动部署
├── index.html
├── package.json
├── vite.config.js
├── public/
│   ├── .nojekyll
│   ├── favicon.svg
│   └── images/
│       ├── cover/                 # 首页背景原图
│       ├── home/                  # 首页装饰照片原图
│       ├── memories/<YYYY-MM-DD>/ # 记录原图（按日期分目录）
│       └── optimized/             # 工具生成的 WebP 大图与缩略图（需要提交到仓库）
├── scripts/
│   ├── admin.mjs                  # 本地管理台服务端
│   ├── admin-ui.html              # 本地管理台页面
│   ├── admin-core.mjs             # 管理台纯逻辑（可单元测试）
│   ├── optimize-images.mjs        # 图片压缩与缩略图生成
│   ├── new-memory.mjs             # 生成新记录的 JSON
│   ├── validate-content.mjs       # 内容校验
│   └── generate-sample-images.mjs # 生成示例占位图（首次开发用，可忽略）
├── src/
│   ├── main.js                    # 应用入口
│   ├── components/                # 页头、记录卡片、图片画廊、大图浏览器
│   ├── pages/                     # 首页、时间轴、详情、路由
│   ├── lib/                       # 日期/排序/路径工具、图标、图片工具函数
│   ├── styles/main.css            # 全部样式
│   └── data/
│       ├── site.json              # 网站名称与站点文案
│       └── memories.json          # 所有记录
├── tests/
│   ├── unit/                      # 单元测试
│   └── e2e.mjs                    # 浏览器端到端测试
├── TEST_REPORT.md
└── README.md
```

## 添加一条新记录

### 方式一：本地管理台（推荐）

`npm run admin` → 点“新增记录” → 填日期、标题、正文 → 保存 → 上传照片 → 改照片文案。改完提交推送即可。

### 方式二：手动 / 命令行

不需要改任何页面组件代码，按下面 5 步操作：

1. **创建日期目录并放入照片**

   ```text
   public/images/memories/2026-12-21/01.jpg
   public/images/memories/2026-12-21/02.png
   public/images/memories/2026-12-21/03.webp
   ```

   支持 `.jpg` `.jpeg` `.png` `.webp`，文件名建议用两位数字开头（`01`、`02`…）方便排序。

2. **压缩并生成缩略图**

   ```bash
   npm run images:optimize
   ```

   它会在 `public/images/optimized/memories/2026-12-21/` 下生成 `01.webp`（大图，最长边 2000px）和 `01.thumb.webp`（缩略图，最长边 640px）。**只压缩、不裁剪**，保留原始比例。处理结果需要一起提交到仓库。

3. **在 `src/data/memories.json` 里添加一条记录**

   可以手动编辑，也可以用脚本生成模板：

   ```bash
   npm run memory:new -- 2026-12-21 "一起去星海小屋" "世界探索,拍照留念" --append
   ```

   然后打开文件补充文字。一条记录可以包含任意多张照片：

   ```json
   {
     "id": "20261221-001",
     "date": "2026-12-21",
     "title": "一起去星海小屋",
     "description": "第一段文字。\n换行可以用 \\n。",
     "location": "VRChat · 星海小屋",
     "category": ["世界探索", "拍照留念"],
     "images": [
       {
         "src": "images/optimized/memories/2026-12-21/01.webp",
         "thumb": "images/optimized/memories/2026-12-21/01.thumb.webp",
         "alt": "图片的替代文字，便于无障碍阅读",
         "caption": "显示在图片下方的说明，可留空"
       },
       {
         "src": "images/optimized/memories/2026-12-21/02.webp",
         "thumb": "images/optimized/memories/2026-12-21/02.thumb.webp",
         "alt": "",
         "caption": ""
       }
     ]
   }
   ```

   字段说明：

   | 字段 | 必填 | 说明 |
   | --- | --- | --- |
   | `id` | 是 | 唯一 ID，建议 `YYYYMMDD-序号`；用于详情页地址 `#/memory/<id>` |
   | `date` | 是 | 记录日期 `YYYY-MM-DD`；时间轴自动按它从新到旧排序 |
   | `title` | 是 | 标题 |
   | `description` | 是 | 正文，支持换行（JSON 里写 `\n`） |
   | `location` | 否 | 地点 / 世界，建议写成 `VRChat · 世界名` |
   | `category` | 否 | 分类数组，例如 `["世界探索"]`、`["拍照留念"]`、`["好友相聚"]`、`["活动演出"]`；也可以写自定义分类，筛选按钮会自动出现 |
   | `images[].src` | 是 | 大图路径，相对 `public/`，以 `images/` 开头 |
   | `images[].thumb` | 否 | 缩略图路径；不填时列表直接用大图 |
   | `images[].alt` | 否 | 图片替代文字 |
   | `images[].caption` | 否 | 图片文案，可留空 |

   `id` 不要重复；同一天可以有多条记录。

4. **本地检查**

   ```bash
   npm run validate   # 检查 JSON 格式、id 是否重复、图片是否存在、是否误用 Base64
   npm test
   npm run build
   ```

5. **提交并推送到 GitHub**

   ```bash
   git add .
   git commit -m "添加 2026-12-21 的记录"
   git push
   ```

   GitHub Actions 会自动运行校验、测试、构建并部署。推送后等 Actions 变绿，刷新页面即可看到新记录。

## 修改记录

- **推荐用本地管理台**：`npm run admin`，直接改文字、改照片文案、调顺序、增删照片。
- 也可以手动改 `src/data/memories.json`：
  - 文字、标题、地点、分类：直接改对应字段。
  - 增删照片：在 `public/images/memories/<日期>/` 里加/删原图，运行 `npm run images:optimize`，再同步修改该记录的 `images` 数组。
  - 换照片顺序：调整 `images` 数组顺序即可。
- 改完运行 `npm run validate` 并提交推送。

## 删除记录

1. 管理台里选中记录 → “删除记录”（不会自动删除照片文件）；或从 `src/data/memories.json` 中删掉整条记录（注意保持 JSON 合法，别留下多余逗号）。
2. 可选：删除 `public/images/memories/<日期>/` 下的原图和 `public/images/optimized/memories/<日期>/` 下的生成图（如果该日期没有其他记录了）。
3. 运行 `npm run validate`，提交并推送。

## 修改网站名称与文案

所有站点级信息都在 `src/data/site.json`（管理台里点“站点设置”也可以改）：

| 字段 | 说明 |
| --- | --- |
| `title` | 网站名称（首页大标题） |
| `subtitle` | 副标题 |
| `eyebrow` | 首页顶部小字 |
| `cover` | 首页背景图（相对 `public/`，建议用 `images/optimized/cover/...webp`） |
| `homePhoto` | 首页大标题下方的装饰照片（相对 `public/`；留空则不显示这张照片） |
| `heroNote` | 首页的一句话 |
| `albumUrl` | “打开回忆册”入口与导航“回忆册”指向的链接（http/https；留空则回退到站内 `#/timeline`） |
| `footerNote` | 页脚文案 |

更换封面：把原图放到 `public/images/cover/`，运行 `npm run images:optimize`，再修改 `site.json` 里的路径。
更换首页装饰照片：把原图放到 `public/images/home/`（文件名 `decor` 为例），运行 `npm run images:optimize`，再修改 `site.json` 里的 `homePhoto` 路径。

## 图片处理说明

`npm run images:optimize` 的规则：

- 输入：`public/images/memories/<YYYY-MM-DD>/`、`public/images/cover/`、`public/images/home/`
- 输出：`public/images/optimized/` 下对应的 `.webp`（大图）和 `.thumb.webp`（缩略图），以及 `optimized/home/` 下的首页装饰图
- 大图与首页装饰图最长边 2000px，缩略图最长边 640px，封面 2200px
- 只缩小、不放大、不裁剪，保留原始比例
- 已是最新的文件会跳过；不会删除原图
- 原图建议控制在 5MB 以内，避免仓库过大

页面里图片路径一律用相对 `public/` 的 `images/...`，由代码按当前页面地址拼接，因此在 `https://<用户名>.github.io/` 和 `https://<用户名>.github.io/<仓库名>/` 下都能正常显示。**不要把照片转成 Base64 写进 JSON。**

## 部署到 GitHub Pages

仓库已经包含 `.github/workflows/deploy.yml`，并且 Pages 来源已配置为 **GitHub Actions**（`build_type: workflow`），无需再手动切换。部署流程：

1. 把项目推送到 GitHub 仓库（当前仓库为 `Rakuhane/Rakuhane.github.io`，用户主页仓库，公开仓库）。
2. 推送到 `main` 后，Actions 自动运行 “Deploy to GitHub Pages”（也可以在 **Actions** 页手动 Run workflow）。
3. 等待 Actions 变绿，访问地址：
   - 用户主页仓库：`https://<用户名>.github.io/`
   - 普通仓库：`https://<用户名>.github.io/<仓库名>/`

本项目部署后的地址为：`https://rakuhane.github.io/`

说明：

- 工作流会在部署前运行 `npm run validate`、`npm test`、`npm run build`，任何一步失败都不会发布。
- 构建产物在 `dist/`，由 Actions 上传并发布，不需要把 `dist/` 提交到仓库。
- 页面使用 hash 路由，刷新 `#/timeline`、`#/memory/<id>` 等地址都会正常显示，不会 404。
- GitHub Pages 自动提供 HTTPS（当前已开启 HTTPS 强制）。
- 写入 NFC 卡片的地址就是上面的 Pages 地址，例如 `https://rakuhane.github.io/`。
- 如果以后换了仓库或账号，需要在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**，并修改 `README` 里的地址说明。

## 测试

```bash
npm run validate   # 内容与图片路径校验
npm test           # 单元测试
npm run build
npm run test:e2e        # 端到端测试（本机 Chrome/Edge）
npm run test:responsive # 响应式与补充测试（本机 Chrome/Edge）
npm run test:live       # 线上站点检查（需联网，经本机代理，默认代理 127.0.0.1:7897）
```

- 单元测试覆盖：日期解析与校验、记录天数（含跨月/跨年/闰年/夏令时边界）、日期格式化、排序、分类/年份筛选、按年分组、分类收集、资源路径拼接、缩略图回退、文本转义、页面渲染、hash 路由、筛选 query 往返、多图渲染、XSS 转义、图片工具函数、管理台纯逻辑（分类解析、id 生成、图片命名、排序、移动、移除）。
- 端到端测试用本机 Chrome/Edge 打开构建后的 `dist/`，模拟部署在 `/two-memories/` 子路径下，覆盖：首页显示（背景图与单张装饰图加载、无“最新记录”区域）、手机端无横向溢出、时间轴排序与多图、懒加载、分类/年份筛选与清除、详情页与刷新、大图打开/切换/触摸滑动/缩略图/关闭、404 页、子路径资源路径、主题切换与持久化、桌面布局与按钮/键盘切换、控制台无错误。
- 响应式与补充测试覆盖：320/360/430/768/1366 宽度下无横向溢出、详情页相邻记录跳转、深色主题、筛选状态刷新保留、浏览器后退关闭大图、无外部请求/无第三方脚本。
- 测试报告见 [TEST_REPORT.md](TEST_REPORT.md)。

## 已知限制

- 纯静态站点无法实现真正的私有访问控制；`robots` 的 `noindex` 只是建议，不等于权限。
- 本地管理台只在本机运行，不是线上后台；内容更新最终仍通过 Git 提交完成。
- 端到端测试需要本机安装 Chrome 或 Edge；CI 里只运行单元测试和构建。
- 示例照片是脚本生成的抽象占位图，正式使用时请替换成自己的 VRChat 截图。
