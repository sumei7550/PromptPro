# PromptPro

> AI prompt enhancement with a local-rule fallback
> Prompt template library Chrome Extension

A Chrome extension for Chinese and English AI users. It provides AI prompt enhancement and 66 categorized templates for ChatGPT, Claude, Gemini, DeepSeek, Doubao, Perplexity, Copilot, Grok, Google AI Studio, Cursor, v0, and Lovable. No PromptPro account is required.

Prompt enhancement uses the PromptPro API and DeepSeek. Only the current prompt and minimum optimization settings are sent; templates, stored history, cookies, DOM, and conversation history are excluded. A bundled local-rule engine remains as a controlled network/service fallback.

---

## 功能 / Features

- **一键优化** — 浮动按钮读取输入框文本，自动改写为结构化提示词
- **66 个模板** — 覆盖写作、职场、编程、翻译、营销、学术、分析、创意 8 大分类
- **12 平台适配** — ChatGPT · Claude · Gemini · DeepSeek · 豆包 · Perplexity · Copilot · Grok · Google AI Studio · Cursor · v0 · Lovable
- **中英双语** — UI 和模板内容均可切换
- **隐私优先** — 数据 100% 存储在 `chrome.storage.local`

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

### 开发模式

```bash
npm run dev
```

Vite + CRXJS 会将扩展构建产物按用途隔离：开发测试版输出到 `build/extension-dev/`，发布候选版输出到 `build/extension-release/`。开发版使用固定的开发公钥，适合长期加载和日常验证；发布候选版用于发布前检查。

### 生产构建

```bash
npm run build:dev # 开发测试版
npm run build     # 发布候选版
```

### 加载到 Chrome

1. 打开 `chrome://extensions/`
2. 开启右上角 **开发者模式**
3. 点击 **加载已解压的扩展程序**
4. 选择项目 `build/extension-dev/` 目录（日常开发验证）或 `build/extension-release/` 目录（发布候选验证）
5. 修改代码后点击插件卡片刷新按钮即可更新

---

## 使用方式 / Usage

1. 打开任意支持的 AI 平台
2. **优化提示词：** 在输入框输入文本 → 点击右上角紫色浮动按钮 → 自动优化并填回
3. **插入模板：** 点击浏览器工具栏 PromptPro 图标 → 选择分类/搜索 → 点击"插入"
4. **切换语言：** Popup 顶部 EN/中 按钮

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

👉 **[Claude Code 工作规则](./.claude/instructions.md)**

**使用要求：**
- 在让 Claude 执行修改前，确保 `.claude/instructions.md` 文件存在
- 在对话开头引用规则，或直接粘贴规则内容

---

## 项目结构 / Structure

```
promptpro/
├── src/
│   ├── manifest.ts              # MV3 manifest 定义
│   ├── background/index.ts      # Service Worker
│   ├── content/
│   │   ├── index.ts             # Content Script 入口
│   │   ├── platforms/           # 5 个平台适配器
│   │   ├── platform-detector.ts
│   │   ├── optimizer.ts         # 本地规则 fallback
│   │   └── floating-button.ts   # Shadow DOM 浮动按钮
│   ├── popup/
│   │   ├── App.tsx              # Popup 主组件
│   │   └── components/          # CategoryNav / SearchBar / TemplateLibrary / SettingsPanel
│   └── shared/
│       ├── types.ts             # 类型定义
│       ├── constants.ts         # 分类、Meta Prompt
│       ├── storage.ts           # chrome.storage 封装
│       ├── i18n/                # 中英双语文案
│       └── templates/           # 66 个模板数据
├── public/_locales/             # 浏览器原生 i18n
├── package.json
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.js
└── postcss.config.js
```

---

## 文档 / Docs
- [PRD.md](doc/PRD.md) — 产品需求文档
- [ARCHITECTURE.md](doc/ARCHITECTURE.md) — 技术架构设计
- [CHANGELOG.md](doc/CHANGELOG.md) — 变更日志
- [CONVERSATION_LOG.md](doc/CONVERSATION_LOG.md) — 会话日志
- [Claude Code 工作规则](.claude/instructions.md)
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
