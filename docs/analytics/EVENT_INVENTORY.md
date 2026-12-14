# PromptPro 埋点事件表

状态：截至 2026-12-14 的源码盘点与实现。官网事件已实现；下列插件事件也已接入，但只有服务端配置 Mixpanel token 且请求来源在允许列表中时才会转发。

## 命名与边界

| 来源 | 事件前缀 | 当前状态 | 发送位置 |
|---|---|---|---|
| 官网 | `web_` | 已实现；需配置 `NEXT_PUBLIC_MIXPANEL_TOKEN` | `website/src/components/analytics/website-analytics.tsx` |
| Chrome 插件 | `ext_` | 已接入；通过 PromptPro API 校验后转发 | `src/shared/analytics.ts`、`src/background/index.ts`、`website/src/app/api/events/route.ts` |

事件名使用小写英文和下划线。官网的 `locale` 为 `en` / `zh-CN`；插件的 `locale` 为 `en` / `zh`。两个端的路径和平台字段不能混用。

## 官网：已实现

所有官网事件均带 `page`（当前 pathname，不含查询参数和片段）与 `locale`。仅在 Mixpanel 初始化成功后发送。

| 事件 | 触发时机 | 额外属性及允许值 |
|---|---|---|
| `web_page_view` | 初次加载或客户端路由变更 | 无 |
| `web_cta_click` | 点击指向功能、模板、FAQ 或支持页的站内链接 | `location`: `header` / `hero` / `final_cta` / `footer` / `content`；`cta_name`: `features` / `templates` / `faq` / `support` |
| `web_store_click` | 点击 Chrome Web Store 链接 | `location`: 同上；该点击不再同时记为 CTA |
| `web_language_switch` | 点击带 `hrefLang` 的中英文切换链接 | `from`, `to`: `en` / `zh-CN` |
| `web_external_click` | 点击 GitHub、Ko-fi 或邮件链接 | `target`: `github` / `kofi` / `email` |
| `web_faq_expand` | 展开带埋点 ID 的 FAQ 项 | `faq_id`: 当前为 `faq_<分类序号>_<问题序号>` |

官网代码中没有发送来源分类 `referrer_domain`；旧方案里提到的来源分类和 `add_to_chrome` CTA 也不是当前实际发送字段。

### 官网补充覆盖

| 事件 | 建议触发时机 | 建议属性 | 与现有事件的关系 |
|---|---|---|---|
| `web_faq_expand` | SEO 落地页的 FAQ 展开 | 现有 `page`, `locale`；新增受控 `faq_id` | 复用现有事件名；落地页 ID 格式为 `seo_<页面类型>_faq_<序号>`，不发送问题文本。 |

官网的页面浏览和 Store 点击已覆盖导航与安装意向，不再为同一次点击增加第二个通用点击事件。

## 插件：已接入

以下事件由弹窗或内容脚本交给扩展 Service Worker，再经现有 PromptPro API 的 `/api/events` 转发至 Mixpanel。服务端缺少 token 时不转发。插件现有的优化 API 请求、本地使用次数和控制台日志均不计作埋点。

| 事件 | 建议触发时机 | 建议属性（仅受控枚举） | 目的 |
|---|---|---|---|
| `ext_popup_open` | 用户打开插件弹窗 | `locale` | 了解弹窗使用量 |
| `ext_prompt_panel_open` | 用户点击网页中的 PromptPro 浮动入口，面板真正打开 | `platform`, `locale`, `entry`: `floating_button` / `menu` | 衡量受支持平台上的功能入口；同一次打开只记一次 |
| `ext_template_category_select` | 用户在弹窗中选择模板分类 | `category`: 当前内置分类 ID；`locale` | 了解模板浏览路径，不发送分类显示文案 |
| `ext_template_search` | 非空搜索词停止变化 500 毫秒后 | `scope`: `global` / `category`；`result`: `found` / `empty` | 了解搜索是否有结果；不发送关键词、关键词长度或结果数；每次停顿后最多记一次 |
| `ext_template_action` | 用户完成模板复制或发起插入 | `action`: `copy` / `insert` / `copy_fallback`；`source`: `library` / `personal`；`platform`（插入时） | 了解模板使用方式；插入结果未确认前不记为成功 |
| `ext_personal_template_action` | 本地个人模板操作完成；导出为下载已触发 | `action`: `create` / `update` / `delete` / `import` / `export_json` / `export_markdown` / `favorite` / `unfavorite` | 了解资产功能使用；复制统一记入 `ext_template_action`，避免重复 |
| `ext_improve_start` | 非空输入且未超额，开始一次优化 | `platform`, `style`, `locale` | 了解优化入口使用量；不要发送输入文本或长度 |
| `ext_improve_result` | 一次优化结束或发生错误 | `platform`, `style`, `result`: `applied` / `cancelled` / `failed`；`engine`: `ai` / `local`（有结果时）；`error_code`（失败时，固定枚举） | 区分应用、取消和失败；一次尝试只记一个终态 |
| `ext_improve_retry` | 用户在预览中手动点击重新生成 | `platform`, `style`, `result`: `success` / `failed` / `quota_exhausted` | 衡量重试需求；每次点击最多一条，不将自动本地回退算作重试 |
| `ext_improve_copy` | 用户从优化预览中成功复制结果 | `platform`, `engine`: `ai` / `local` | 衡量复制路径；不发送复制内容 |
| `ext_improve_undo` | 用户点击撤销且原文成功写回输入框 | `platform` | 衡量结果回退；失败不记为成功 |
| `ext_quota_exhausted` | 用户主动尝试优化或重试时被免费次数上限拦截 | `platform`, `entry`: `initial` / `retry` | 衡量额度阻断；被动显示剩余次数或提示不触发 |
| `ext_style_change` | 用户在弹窗或设置中切换默认优化风格并保存成功 | `from`, `to`: `OptimizeStyle` 枚举；`source`: `popup` / `settings` | 了解风格偏好；预览中临时选择风格不算默认设置变更 |
| `ext_language_switch` | 用户在弹窗或设置中切换语言 | `from`, `to`: `en` / `zh` | 了解插件语言选择 |
| `ext_pricing_click` | 用户主动打开价格页 | `source`: `prompt_panel` / `preview` | 了解升级入口使用量 |

插件 `platform` 只能来自 `src/shared/types.ts` 的 `Platform` 枚举，`style` 只能来自 `OptimizeStyle` 枚举。`category` 只能来自内置分类 ID。模板插入当前通过消息发送，发送方无法确认目标输入框是否写入成功，因此 `insert` 只表示发起插入。事件使用当前 Service Worker 生命周期内的随机会话 ID，不跨会话保存；服务端对事件名、属性名和值做白名单校验，不记录事件正文，也不向 Mixpanel 转发客户端 IP。

### Mixpanel 展示字段

| Mixpanel 列 | 原始事件属性 | 来源 | 无值时 |
|---|---|---|---|
| City | `$city` | Vercel 根据请求 IP 推导的 `x-vercel-ip-city`，由 API 解码并限制长度、字符 | 不填，不以服务端所在城市代替 |
| Country | `mp_country_code` | Vercel 的 `x-vercel-ip-country`，仅接受两位国家代码 | 不填 |
| Operating System | `$os` | 扩展 Service Worker 的 `chrome.runtime.getPlatformInfo()`，映射到固定系统类别 | 不填 |

这些字段附加到所有通过校验的 `ext_` 事件。地理信息为 IP 推导的大致位置，可能受 VPN 或代理影响；本地非 Vercel 环境没有城市和国家。仍使用 Mixpanel `ip=0`，不转发原始 IP 或完整 User-Agent。

部署时 `/api/events` 复用官网的 `NEXT_PUBLIC_MIXPANEL_TOKEN`，并要求 `PROMPTPRO_ALLOWED_ORIGINS` 包含实际扩展 origin。未配置 token 时接口返回成功但不转发事件；本地验证应使用测试 Mixpanel Project。接口和扩展之间只走已有的 `prompt-pro-psi.vercel.app` 主机权限。

### 不单独埋点的动作

自动页面 DOM 观察、输入框内容变化、每次键盘输入、模板正文浏览、历史内容查看和本地存储读写均不产生事件。自动 AI 失败后的本地回退用 `ext_improve_result.engine` 归因，不另记一次 `ext_improve_start`。官网 Store 链接点击只记 `web_store_click`，插件价格页入口只记 `ext_pricing_click`。

## 数据限制

任何埋点都不应包含提示词、模板正文或标题、搜索词、变量填写内容、剪贴板、聊天内容、网页 DOM、完整 URL、用户身份或任意自由输入。中英文隐私说明已按插件事件流更新。正式发布仍需核对实际 Mixpanel 项目配置与 Chrome Web Store 数据披露。

源码依据：`website/src/components/analytics/website-analytics.tsx`、`src/content/index.ts`、`src/popup/App.tsx`、`src/popup/components/TemplateLibrary.tsx`、`src/services/promptpro-api-client.ts`。
