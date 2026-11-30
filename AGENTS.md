# Repository Instructions

## 项目与目录

- Jekyll 静态博客，中文优先；沿用现有布局和明暗主题，不引入前端框架。
- 全站只面向桌面浏览器。页面设计、开发和验收均以桌面端为准，无需适配、优化或测试手机端。
- `_posts/` 文章；`_legacy/` 旧文；`_pages/` 独立页面；`_data/navigation.yml` 主导航。
- `_layouts/`、`_includes/` 为 Liquid 模板；全站样式在 `_sass/layout/_personal-blog.scss`。
- 不修改生成目录 `_site/`、依赖目录 `vendor/` / `node_modules/`；不覆盖用户未提交的文件。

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
- 修改后运行 `bundle exec jekyll build` 和 `python3 scripts/check_site.py _site`；涉及翻译逻辑时再运行 `python3 -m pytest -q`。若中文路径报编码错误，给构建命令加 `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8`。
- 在桌面浏览器检查布局、明暗主题及键盘操作；新增链接使用 `relative_url`。
- 保留文章既有 URL；不手改自动生成的 `_en_posts/`。仅在用户要求发布时推送，`master` 推送会触发 Pages 部署。

## Git transport

- Use the repository's SSH remote (`git@github.com:qscqesze/qscqesze.github.io.git`) for Git fetch, pull, and push operations.
- Do not require or request GitHub CLI (`gh`) authentication for ordinary Git commits or pushes; use the configured Git-over-SSH authentication.
- Do not replace the `origin` remote with an HTTPS URL.
- Only require `gh` authentication when the user explicitly requests an operation that needs the GitHub CLI or GitHub API, such as creating a pull request.
