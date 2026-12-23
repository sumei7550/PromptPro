# 官网本地改动回归测试用例

> 状态：测试设计（未执行）  
> 生成日期：2026-11-05  
> 输入：当前工作区中 `website/src/components/analytics/website-analytics.tsx` 与 `website/src/components/ui/product-screenshot.tsx` 的未提交 diff  
> 分析模式：代码辅助 + 回归聚焦。用例期望以当前实现及隐私声明为依据；产品验收目标尚待确认。

## 1. 范围与可测试需求

| 需求 ID | 可测试需求 | 来源 / 依据 | 状态 |
|---|---|---|---|
| REQ-WEB-ANA-01 | User-Agent 匹配 Googlebot、Google-InspectionTool、AdsBot-Google、bingbot、Baiduspider、YandexBot、DuckDuckBot、Slurp 时，不初始化 Mixpanel。 | `website/src/components/analytics/website-analytics.tsx:17-18,106` | 代码明确；实际网络行为待验证 |
| REQ-WEB-ANA-02 | 非搜索爬虫且配置了 token 时，Mixpanel 初始化及既有页面/交互统计继续工作，且不重复初始化。 | `website/src/components/analytics/website-analytics.tsx:106-120` 及后续 tracking handlers | 代码回归要求；运行结果待验证 |
| REQ-WEB-ANA-03 | 未配置 Mixpanel token 时，不初始化 Mixpanel，页面仍可正常使用。 | `website/src/components/analytics/website-analytics.tsx:106` | 代码明确 |
| REQ-WEB-IMG-01 | 产品截图使用原始图片 URL，不经过 `/_next/image` 优化端点，并可正常加载。 | `website/src/components/ui/product-screenshot.tsx:15` | `unoptimized` 的实际请求需浏览器验证 |
| REQ-WEB-IMG-02 | 更改图片加载方式不破坏图片替代文本、比例/变体布局或桌面与移动端显示。 | `website/src/components/ui/product-screenshot.tsx:12-15` 及调用组件 | 回归要求；视觉结果待验证 |

## 2. 前置条件与测试数据

- 使用 `website/` 项目；依赖已安装。项目脚本有 `build`、`lint`，未发现专用浏览器测试脚本。
- 统计测试使用测试环境 Mixpanel token，不使用或输出生产密钥；通过浏览器 Network 面板观察 Mixpanel 请求及事件。
- 修改浏览器 User-Agent 可使用 DevTools 的 Network conditions/设备仿真或等效自动化能力；确保每组测试新开页面，避免模块级 `initialized` 状态污染。
- 图片测试至少覆盖 `/`、`/features`、`/templates` 的英文与 `/zh-CN`、`/zh-CN/features`、`/zh-CN/templates` 中文页面；仓库现有截图资源位于 `website/public/images/product/raw/`。
- 以生产构建预览或已部署预览为准；仅开发模式通过不能代替生产图片请求验证。

## 3. 结构化测试用例

### TC-WEB-ANA-001：搜索爬虫访问时跳过 Mixpanel

| 字段 | 内容 |
|---|---|
| 模块 | 官网分析统计 |
| 优先级 / 类型 | P1 / 回归、兼容性 |
| 前置条件 | 已配置测试 token；新浏览器上下文；Network 面板清空并开启 Preserve log。 |
| 测试数据 | 依次设置 UA：`Googlebot`、`Google-InspectionTool`、`AdsBot-Google`、`bingbot`、`Baiduspider`、`YandexBot`、`DuckDuckBot`、`Slurp`。 |
| 执行步骤 | 1. 每个 UA 单独新建上下文。 2. 打开首页及一个内页，等待 hydration/网络稳定。 3. 查看页面控制台、Network 请求和页面内容。 |
| 预期结果 | 每个 UA 下页面内容与普通访问一致；不发生 Mixpanel 初始化产生的网络请求/统计事件；无客户端异常；页面导航仍可用。逐个覆盖 UA 列表，不能只测 Googlebot。 |
| 追溯 | REQ-WEB-ANA-01；代码 `website-analytics.tsx:17-18,106`。 |
| 自动化 | 可自动化（Playwright/CDP UA 覆盖 + 网络请求监听）；当前仓库未配置该测试框架。 |

### TC-WEB-ANA-002：普通访客的既有统计功能不回归

| 字段 | 内容 |
|---|---|
| 模块 | 官网分析统计 |
| 优先级 / 类型 | P1 / 回归、正向 |
| 前置条件 | 配置测试 token；新浏览器上下文；使用普通桌面 UA。 |
| 测试数据 | 打开首页后访问 Features；点击一个站内 CTA、语言切换入口及 Chrome Web Store 外链；如页面有 FAQ，展开一个问题。 |
| 执行步骤 | 1. 打开首页并观察初始化请求。 2. 检查 `web_page_view`。 3. 执行上述交互并检查对应事件。 4. 进行客户端路由切换后重复检查页面浏览事件。 |
| 预期结果 | Mixpanel 正常初始化且每个页面/交互产生符合现有代码的事件；事件名分别符合 `web_page_view`、`web_cta_click`、`web_language_switch`、`web_store_click`、`web_faq_expand` 等路径；初始化不重复；事件不包含提示词、模板正文或任意用户输入。 |
| 追溯 | REQ-WEB-ANA-02；代码 `website-analytics.tsx:102-120` 及 `handleClick` / `handleFaqToggle`。 |
| 自动化 | 可自动化（网络监听或 Mixpanel SDK mock）；真实 Mixpanel 上建议用专用测试项目。 |

### TC-WEB-ANA-003：未配置 token 时页面正常降级

| 字段 | 内容 |
|---|---|
| 模块 | 官网分析统计 |
| 优先级 / 类型 | P2 / 边界、负向 |
| 前置条件 | 构建/启动环境不设置 `NEXT_PUBLIC_MIXPANEL_TOKEN`；普通 UA；新浏览器上下文。 |
| 测试数据 | 首页、Features 页面；站内导航与页面交互。 |
| 执行步骤 | 1. 启动页面并确认无 token。 2. 打开页面并执行导航/CTA/FAQ 交互。 3. 检查页面和控制台。 |
| 预期结果 | 页面照常渲染和交互；不产生 Mixpanel 请求或未捕获异常；不会因统计未初始化阻断链接或 FAQ。 |
| 追溯 | REQ-WEB-ANA-03；代码 `website-analytics.tsx:106`、`track`。 |
| 自动化 | 可自动化；需在构建前固定环境变量状态。 |

### TC-WEB-IMG-001：产品截图直接加载原始资源

| 字段 | 内容 |
|---|---|
| 模块 | 官网产品截图 |
| 优先级 / 类型 | P1 / 正向、资源加载 |
| 前置条件 | 生产构建预览或预览部署可访问；清空缓存并开启 Network Preserve log。 |
| 测试数据 | 页面使用的 `/images/product/raw/*.png` 资源；至少覆盖首页、Features、Templates 中实际引用的每类截图。 |
| 执行步骤 | 1. 打开代表页面并滚动到所有截图。 2. 检查每张图的请求 URL、状态码和响应。 3. 检查 DOM 中 img 的 `src`/`currentSrc`。 |
| 预期结果 | 图像请求使用 `/images/product/raw/...png` 原始资源并成功返回；没有对应截图请求经 `/_next/image`；图片自然尺寸非零且无破图。 |
| 追溯 | REQ-WEB-IMG-01；代码 `product-screenshot.tsx:15`。 |
| 自动化 | 可自动化（Playwright 网络请求与 `naturalWidth > 0` 断言）。 |

### TC-WEB-IMG-002：绕过优化后截图视觉与可访问性保持

| 字段 | 内容 |
|---|---|
| 模块 | 官网产品截图 |
| 优先级 / 类型 | P1 / UI、可访问性、回归 |
| 前置条件 | 使用桌面视口（≥1280px）和移动视口（约 375px）；截图资源请求成功。 |
| 测试数据 | 首页、Features、Templates 中的截图；English 与 zh-CN 页面。 |
| 执行步骤 | 1. 分别在桌面与移动视口打开上述页面。 2. 检查截图可见性、裁切、容器比例、溢出和布局。 3. 检查每张图的 alt 文本及对应上下文。 |
| 预期结果 | 每张图完整显示且无破图、横向溢出或布局重叠；原有容器比例/variant 样式仍生效；alt 非空且与对应产品截图内容相符（具体文案按页面内容核对）。 |
| 追溯 | REQ-WEB-IMG-02；组件 `product-screenshot.tsx:12-15` 与 `home-page.tsx`、`features-page.tsx`、`templates-page.tsx` 调用点。 |
| 自动化 | 部分可自动化（可见性、naturalWidth、布局溢出）；最终截图观感需人工检查。 |

### TC-WEB-IMG-003：当前引用的产品图片资源完整可用

| 字段 | 内容 |
|---|---|
| 模块 | 官网产品截图 |
| 优先级 / 类型 | P2 / 负向预防、回归 |
| 前置条件 | 预览站已启动；浏览器缓存已清理。 |
| 测试数据 | 页面 HTML/DOM 实际引用的全部 `/images/product/raw/*.png` 路径。 |
| 执行步骤 | 1. 遍历首页、Features、Templates 的中英文页面。 2. 收集截图 src 并逐一请求。 3. 检查状态码和图片解码结果。 |
| 预期结果 | 所有实际引用的路径均返回成功且可解码；没有 404、5xx 或浏览器图片解码错误。 |
| 追溯 | REQ-WEB-IMG-01、REQ-WEB-IMG-02；引用数据见 `website/src/content/en|zh-CN/features.ts`、`templates.ts` 与 `home-page.tsx`。 |
| 自动化 | 可自动化（收集 img URL 并验证响应和 naturalWidth）。 |

## 4. 追溯矩阵

| 需求 | 覆盖用例 |
|---|---|
| REQ-WEB-ANA-01 | TC-WEB-ANA-001 |
| REQ-WEB-ANA-02 | TC-WEB-ANA-002 |
| REQ-WEB-ANA-03 | TC-WEB-ANA-003 |
| REQ-WEB-IMG-01 | TC-WEB-IMG-001、TC-WEB-IMG-003 |
| REQ-WEB-IMG-02 | TC-WEB-IMG-002、TC-WEB-IMG-003 |

## 5. 待确认项与风险

1. 本轮没有产品需求/验收标准，以上需求是从本地 diff 和现有代码推导的测试目标；尤其“排除爬虫后仍要完整统计普通访客”属于回归假设，应由产品确认。
2. `website/README.md:61` 写明官网不接入分析/遥测，但 `website/src/content/en/privacy.ts:69-72` 声明官网使用 Mixpanel，代码也实现了 Mixpanel。文档口径不一致；这两项改动本身不能解决该一致性问题。
3. User-Agent 可伪造，爬虫排除仅是统计行为控制，不是安全边界。验证应覆盖代码列出的 UA token；搜索引擎真实渲染与 GSC 资源报告仍需真实工具验证。
4. `unoptimized` 可能增加原图传输体积/影响加载性能；本用例集验证功能与资源可用性，不包含性能基准。若保留此改动，建议另行对比图片字节数、LCP/加载耗时及缓存表现。
5. 本文件是测试设计，不代表用例已经执行或本地改动已通过验证；官网 npm scripts 未配置专门浏览器测试。

## 6. 质量自检

- 需求到用例追溯：5/5 条均有覆盖。
- 正常、负向/缺配置、UA 等价类、资源与视觉回归均有场景。
- 每条用例包含前置条件、数据、步骤、可观察预期、优先级、类型和来源。
- 未声称已执行；运行时网络、图片和 UI 结果仍待验证。
- 冗余检查：图片网络路径验证与视觉/可访问性验证目标不同，保留为独立用例。
