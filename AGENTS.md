# Repository Instructions

## 项目与目录

- Jekyll 静态博客，中文优先；沿用现有布局和明暗主题，不引入前端框架。
- 全站只面向桌面浏览器。页面设计、开发和验收均以桌面端为准，无需适配、优化或测试手机端。
- `_posts/` 文章；`_legacy/` 旧文；`_pages/` 独立页面；`_data/navigation.yml` 主导航。
- `_layouts/`、`_includes/` 为 Liquid 模板；全站样式在 `_sass/layout/_personal-blog.scss`，公共样式在 `_sass/layout/`。
- 前端脚本在 `assets/js/`：`_main.js`（主题、目录、复制按钮等）与 `plugins/greedy-navigation.js`（导航折叠）是源文件，`main.min.js` 是压缩产物。
- 不修改生成目录 `_site/`、依赖目录 `vendor/` / `node_modules/`；不覆盖用户未提交的文件。

## 前端约定

- 图标只用子集：`_sass/_icons.scss` 由 `scripts/build_icons.py` 从 `assets/webfonts/` 的字体轮廓生成，站点只保留实际用到的图标。在模板、文章或样式里新增 `fa-*` 图标后，必须重新生成并提交：
  ```bash
  python3 -m venv tmp/iconvenv && tmp/iconvenv/bin/pip install fonttools
  tmp/iconvenv/bin/python scripts/build_icons.py          # 生成
  tmp/iconvenv/bin/python scripts/build_icons.py --check  # 校验是否过期
  ```
  不要重新引入整套 `vendor/font-awesome` 或在页面里引用 `assets/webfonts/`（字体已从构建输出排除）。
- 脚本保持原生 JS：`_main.js` 与 `plugins/greedy-navigation.js` 不依赖 jQuery、fitvids、smooth-scroll。改完源文件后重新压缩并提交产物：
  ```bash
  npm run build:js   # 等价于 uglifyjs 两个源文件 -> assets/js/main.min.js
  ```
- 资源缓存版本：`assets/css`、`assets/js` 的 `?v=` 取 `_config.yml` 的 `asset_version`。改动这些资源后手动 `+1`；禁止改回 `site.time`（每次构建都会让所有访客重新下载）。
- 搜索索引 `/search.json` 含全部正文，体积约 7 MB，只在读者聚焦或输入后才请求；不要在页面加载时预取，也不要为了减小体积截断正文。
- 正文图片：首张保持原有加载策略，其余由 `_main.js` 设为 `loading="lazy"` + `decoding="async"`；新文章尽量给图片写明 `width`/`height` 以避免布局抖动。
- 性能预算：`main.css` ≤ 120 KB、`main.min.js` ≤ 15 KB（压缩后）。超出时先查原因，再决定是否放宽预算。
- 无障碍：`<img>` 必须有 `alt`；` <button>` 必须有可访问名（文本、`aria-label` 或 `title`）；可折叠控件要同步 `aria-expanded`。`scripts/check_site.py` 会检查这些，缺一个就构建失败。
- 主题：明暗两套配色通过 `html[data-theme="dark"]` 切换，新颜色一律用 `--blog-*` 变量，不要写死色值。
- 新增链接使用 `relative_url`；保留文章既有 URL。

## 文章归类

- 用 `categories` 标记主题，另用 `writing_source: human` 标记亲笔文章，`writing_source: ai` 标记 AI 撰写或参与改稿的文章。来源未确认时留空，仍按原有规则进入分类或旧文目录。

## 小说维护

- 入口 `/novels/`；作品信息在 `_data/novels.yml`，作品目录页在 `_pages/novel-<id>.html`，使用 `novel-book` 布局。
- 正文在 `_chapters/<作品id>/NN.md`，front matter 必须有 `title`、`novel`、数值 `order` 和唯一 `permalink`。按 `order` 自动生成目录及前后章节。
- 新作品目录页设置 `novels: true`、`novel: <作品id>`；章节继承 `_config.yml` 中的 `novel-chapter` 默认布局。
- 新小说优先使用 `_chapters/`；已有 `_posts/` 连载保留原 URL，在作品数据设置 `post_tag`，按标签自动收录、按日期排序，`unit: 更` 表示分批更新。连载文章使用 `novel-chapter` 布局并设置 `novels: true`、`novel: <作品id>`。
- 维护前核对远端最新作品，避免只据旧本地目录漏收连载。未发布草稿不自动上架；没有明确要求时，不改写小说正文。`_chapters/` 不混入文章分页与 RSS，历史连载保留既有发布行为。
- 小说样式与交互在 `assets/css/novels.css`、`assets/js/novels.js`；阅读位置仅保存在浏览器，禁用 JS 时仍能阅读和翻页。

## 验证与交付

- 本地预览：`bundle exec jekyll serve`（Ruby 版本见 `.ruby-version`）。
- 修改后运行 `bundle exec jekyll build` 和 `python3 scripts/check_site.py _site`；改动 `assets/js` 源文件时先 `npm run build:js`；涉及翻译逻辑时再运行 `python3 -m pytest -q`。若中文路径报编码错误，给构建命令加 `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8`。
- `check_site.py` 覆盖：本地链接与资源、锚点、重复 id、缺 `alt` 的图片、无可访问名的按钮。
- 在桌面浏览器检查布局、明暗主题及键盘操作（首个 Tab 应聚焦“跳转到主要内容”，主题切换与导航折叠要能纯键盘完成）。
- 保留文章既有 URL；不手改自动生成的 `_en_posts/`。仅在用户要求发布时推送，`master` 推送会触发 Pages 部署。

## Git transport

- Use the repository's SSH remote (`git@github.com:qscqesze/qscqesze.github.io.git`) for Git fetch, pull, and push operations.
- Do not require or request GitHub CLI (`gh`) authentication for ordinary Git commits or pushes; use the configured Git-over-SSH authentication.
- Do not replace the `origin` remote with an HTTPS URL.
- Only require `gh` authentication when the user explicitly requests an operation that needs the GitHub CLI or GitHub API, such as creating a pull request.
