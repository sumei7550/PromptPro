# PromptPro

> AI prompt enhancement and prompt library for Chrome

A Chrome extension and website for Chinese and English AI users. The extension provides a side panel for prompt improvement and a bilingual template library, with adapters for supported AI sites. The website provides product information and service APIs.

Prompt enhancement can send the current prompt and minimum optimization settings to the PromptPro API. Templates, stored history, cookies, DOM, and conversation history are excluded from that request. See the privacy pages and `docs/` for the current data-flow details. PayPal checkout and paid entitlements are product proposals and are not implemented.

---

## 功能 / Features

- **提示词优化** — 通过侧边栏发起优化并查看结果
- **66 个模板** — 覆盖写作、职场、编程、翻译、营销、学术、分析、创意 8 大分类
- **12 平台适配** — ChatGPT · Claude · Gemini · DeepSeek · 豆包 · Perplexity · Copilot · Grok · Google AI Studio · Cursor · v0 · Lovable
- **中英双语** — UI 和模板内容均可切换
- **本地优先** — 模板、设置等扩展数据保存在 `chrome.storage.local`；优化服务请求按隐私说明处理

---

## 快速开始 / Quick Start

### 环境要求

- Node.js ≥ 18
- npm ≥ 9
- Chrome ≥ 114

### 安装依赖

```bash
npm install
```

### 本地开发构建

```bash
npm run build:dev
```

Vite + CRXJS 会固定输出到 `dist-dev/`。本地开发、Chrome 验收和问题复现只加载这个目录；修改代码后重新执行同一命令，再在扩展管理页点击刷新。

### 生产构建

```bash
npm run build
```

生产候选输出到 `dist-release/`，仅用于发布检查和打包，不作为日常测试目录。

### 加载到 Chrome

1. 打开 `chrome://extensions/`
2. 开启右上角 **开发者模式**
3. 点击 **加载已解压的扩展程序**
4. 选择项目 `dist-dev/` 目录
5. 后续始终复用这个已加载目录；运行 `npm run build:dev` 后点击插件卡片刷新按钮即可更新

---

## 使用方式 / Usage

1. 打开支持的 AI 平台，再点击浏览器工具栏 PromptPro 图标打开侧边栏。
2. **优化提示词：** 在侧边栏输入提示词，选择优化类型并发起优化；检查结果后复制或继续使用。
3. **使用模板：** 在侧边栏选择模板分类或搜索，按界面提供的操作复制/插入模板。
4. **切换语言：** 在侧边栏设置中切换语言。

---

## 技术栈 / Tech Stack

| 层 | 技术 |
|----|------|
| 构建 | Vite 5 + @crxjs/vite-plugin |
| UI | React 18 + TypeScript + Tailwind CSS |
| 状态 | Zustand |
| 内容脚本 | 原生 DOM + Shadow DOM |
| 扩展规范 | Chrome Manifest V3 |
| 存储 | chrome.storage.local |

---

## 开发规范 / Development Rules

本项目使用 Claude Code 进行 AI 辅助开发。所有通过 AI 修改代码的操作必须遵守：

👉 **[仓库协作规则](./AGENTS.md)**

---

## 仓库结构 / Structure

- `src/` — Chrome extension source, including side panel, content scripts, adapters, storage and templates.
- `website/` — Website and API source.
- `public/` — Extension static resources and locale messages.
- `docs/` — Product, architecture, release and historical documents; begin at [docs/README.md](docs/README.md).
- `tests/` and `scripts/` — Node test assets, build checks and benchmarks.

---

## 文档 / Docs

- [文档导航](docs/README.md) — 区分现状、目标方案和历史记录
- [改版与付费需求草案](docs/PRODUCT_REQUIREMENTS_REVAMP_PAID.md)
- [开发方案草案](docs/DEVELOPMENT_PLAN_REVAMP_PAID.md)
- [交互原型](docs/INTERACTION_PROTOTYPE_DESIGN.md)
- [变更记录](docs/CHANGELOG.md)
---

## 更新日志 / Changelog

### v1.0.1 (2026-05-21)
- ✨ 新增：插件 Logo（弹窗 + 工具栏图标）
- ✨ 新增：首次使用新手引导，支持 AI 平台自动识别
- ✨ 新增：模板库全局搜索 + 中英文关键词模糊匹配
- ✨ 新增：免费次数耗尽弹窗提示
- ✨ 新增：`smartOptimizer.js` 核心优化引擎
- 🚀 优化：浮动按钮层级，修复 DeepSeek/Gemini 遮挡问题
- 🐛 修复：次数统计异常、优化成功后次数不扣减、次数为 0 无响应问题
- 📝 完善：PRD、CHANGELOG、会话日志等项目文档

### v1.0 (已发布)
- 初始版本上线，支持 5 个主流 AI 平台
- 内置 66 个中英双语提示词模板
- 基础提示词优化功能

---

## License

MIT
