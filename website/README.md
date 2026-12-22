# PromptPro Website

PromptPro 官网基础工程，使用 Next.js App Router、TypeScript 和 Vercel。当前阶段为 Website MVP Foundation + Core Pages：Homepage 与 Features 已完成实现，Privacy、Platforms、Templates 仍在开发中。

## 本地启动

在 `website/` 目录执行：

```bash
npm install
npm run dev
```

默认访问 `http://localhost:3000`。默认支持语言：

- English: `en`
- 简体中文: `zh-CN`

未来规划语言配置为 `ja`、`ko`、`de`、`fr`、`es`，当前只作为可扩展配置保留，不生成页面、不加入 sitemap，也不作为正式支持语言。

当前正式 URL strategy 与路由范围包括：

- `/`
- `/features`
- `/privacy`
- `/platforms`
- `/templates`
- `/zh-CN`
- `/zh-CN/features`
- `/zh-CN/privacy`
- `/zh-CN/platforms`
- `/zh-CN/templates`

English 是 default locale，不使用 `/en` 前缀；中文使用 `/zh-CN` 前缀。Privacy、Platforms、Templates 当前由开发中页面骨架承载，不代表页面内容已完成或已经通过发布验收。

## 构建

```bash
npm run build
```

官网构建只在 `website/` 工程内执行，不会触发 Chrome 插件构建，也不修改根目录依赖。

## Vercel 部署

在 Vercel 中导入项目后，将 **Root Directory** 设置为：

```text
website
```

Vercel 使用该目录中的 `package.json` 执行安装和构建。Production 环境必须定义 `NEXT_PUBLIC_SITE_URL`；当前正式值为 `https://prompt-pro-psi.vercel.app`。该变量是 metadata、canonical、hreflang、Open Graph、sitemap 和 robots 共用的 origin 来源。缺少该变量时 production build 会失败，本地开发仍使用安全 fallback。

可参考 [`.env.example`](./.env.example) 配置本地环境。

### Feedback API 与数据库

扩展的反馈弹窗通过 `POST /api/feedback` 将用户主动填写的内容保存到 Supabase。首次部署前：

1. 在 Sandbox Supabase SQL Editor 先执行 `supabase/migrations/001_feedback_submissions.sql`，再执行 `supabase/migrations/002_promptpro_schema.sql`；
2. 在 Supabase Data API 的 Exposed schemas 中加入 `promptpro`；
3. 在 Vercel 配置服务端环境变量 `SUPABASE_URL` 和 `SUPABASE_SERVICE_ROLE_KEY`；
4. 确认 `PROMPTPRO_ALLOWED_ORIGINS` 同时包含正式扩展 origin 和本地 `dist-dev/` 固定公钥对应的 origin；
5. 运行 `npm run test:api` 和 `npm run build` 后再部署。

反馈表位于 `promptpro.feedback_submissions`。运行 Schema 迁移后，API 必须通过 `Content-Profile: promptpro` 访问该表。

`SUPABASE_SERVICE_ROLE_KEY` 只能配置在服务端环境中，不得添加 `NEXT_PUBLIC_` 前缀，也不得写入扩展源码或构建产物。

## 与插件工程隔离

- Chrome 插件源码位于根目录 `src/`，官网不读取插件运行时 API；
- Chrome 插件本地测试固定使用根目录的 `dist-dev/`，正式发布候选使用 `dist-release/`；
- 官网使用自己的依赖、App Router 路由和 Next.js 构建目录；
- 官网不接入登录；现有 API 提供提示词优化、受控的插件事件转发和反馈入库，反馈数据保存在 Supabase，官网通过 Mixpanel 记录受控页面互动事件，不接入广告；
- 官网页面只能根据 `docs/seo/PRODUCT_FACTS.md` 和验证文档补充公开内容。
