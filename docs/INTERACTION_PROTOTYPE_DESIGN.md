# PromptPro 交互规格与低保真原型（讨论稿）

状态：基于 `sandbox` 分支 `893c7c5` 的侧边栏和本轮付费方案制作的低保真稿。不是最终视觉稿；套餐功能边界和权益身份模型仍待确认。

## 1. 设计目标

- 让用户在侧边栏内完成提示词优化，不丢原文、不自动发送。
- Free 用户看到额度状态；升级入口出现时能理解套餐是一次付费、固定期限、不会自动续费。
- 购买失败、支付处理中、权益未同步时提供明确恢复动作。
- 官网解释和扩展实际能力一致，优先支持桌面 Chromium 和窄侧栏。

## 2. 信息架构

```text
PromptPro Side Panel
├─ Improve
│  ├─ Prompt input
│  ├─ Prompt Type: Auto / General / Image / Video / Vibe Coding / Research
│  ├─ Improve → Result → Copy / Open AI site / Edit
│  └─ Usage status → Pricing
├─ Prompt Library
│  ├─ Category / Search
│  ├─ Template detail / Variables
│  └─ Insert / Copy
├─ My Prompts / History (exact entitlement TBD)
└─ Settings / Help / Feedback

Website
├─ Home → Features / Platforms / Templates
├─ Pricing → Checkout → PayPal → Payment result
├─ Help / FAQ / Purchase recovery
└─ Privacy / Terms / Refund policy
```

## 3. 关键交互规格

### 3.1 侧边栏 Improve

| 当前状态 | 用户动作 | 界面反馈 | 后续状态 |
|---|---|---|---|
| 空输入 | 输入文字 | Improve 按钮启用；显示当前平台和剩余额度 | Ready |
| Ready | 选 Prompt Type | 选中态清晰；不自动触发请求 | Ready |
| Ready | 点击 Improve / Ctrl+Enter | 按钮进入 loading；禁用重复触发；保留原文 | Loading |
| Loading | 请求成功 | 展示 Improved 结果；原文保留可回看 | Result |
| Loading | 网络/服务失败 | 原文保留；显示可读错误及 Retry | Error |
| Result | 编辑结果 | 只修改结果草稿，不改原始输入 | Result edited |
| Result | Copy | 复制当前结果并显示确认 | Result |
| Result | Open AI target | 新开/切换到目标站点；用户决定是否粘贴/发送 | Result/target site |
| 任意 | Clear / Reset | 二次清空可撤销与否由产品决定；不自动删除历史 | Empty |

要求：不在改进结果前覆盖原始内容；不调用网站 Send；按窗口高度滚动结果而不是压缩/裁切主要操作。

### 3.2 Free 额度与升级

- 常态显示 `本周期剩余 n/5 次` 和下次重置时间；周期具体按滚动 7 天或固定周仍待确定。
- 额度耗尽时说明可继续使用的免费功能，并提供 `查看 Pro 套餐`。
- paywall 不伪装成付款成功；退出/关闭后保留原始草稿。
- 套餐页明确所有档位均为一次性付款，无自动续费，到期后回到 Free。

### 3.3 模板库

```text
Library header        Search [____________]
Category rail         Template list
                      ┌──────────────────────┐
                      │ Template title       │
                      │ Short use description│
                      │ Select →             │
                      └──────────────────────┘
```

选择模板后，若有变量则先显示变量表单、必填标识和实时结果预览；用户选择 `Insert` 或 `Copy`。插入失败时保留已填写内容，并显示 `Copy instead`。不向分析服务发送搜索词、模板标题、正文或变量值。

### 3.4 官网购买

用户先在官网选套餐，然后看到订单确认摘要（期限、金额、币种、一次性付款、无自动续费）。选择 PayPal 后跳到 PayPal；用户取消、付款失败、结果确认中和成功返回页分别提供下一步。成功页说明回扩展检查权益；若延迟则提供重新检查及支持入口。

## 4. 线框图

### 4.1 Side Panel — Improve / Ready

```text
┌──────────────────────────────┐
│ PromptPro        Help  ⋯     │
│ Improve | Library | My       │
├──────────────────────────────┤
│ Improve a prompt             │
│                              │
│ ┌──────────────────────────┐ │
│ │ Type your prompt here…   │ │
│ │                          │ │
│ └──────────────────────────┘ │
│ Type: [Auto ▾]               │
│                              │
│ [ ✦ Improve ]                │
│                              │
│ Free: 3 of 5 left · resets … │
│ [See Pro passes]             │
├──────────────────────────────┤
│ Help   Feedback    GPT  ⋯    │
└──────────────────────────────┘
```

### 4.2 Side Panel — Result

```text
┌──────────────────────────────┐
│ ← Improve              Close │
│ Improved prompt              │
│ ┌──────────────────────────┐ │
│ │ Editable improved text   │ │
│ │ …                        │ │
│ └──────────────────────────┘ │
│ Original prompt ▾            │
│ [Copy] [Open ChatGPT ▾]      │
│ You choose what to send.     │
└──────────────────────────────┘
```

### 4.3 Website — Pricing

```text
┌─────────────────────────────────────────────────────┐
│ PromptPro     Features  Platforms  Help  Language   │
├─────────────────────────────────────────────────────┤
│ Choose a Pro pass                                   │
│ One-time payment. No automatic renewal.             │
│                                                     │
│ Free         1 day       7 days       30 days       │
│ $0           $1.99       $6.99        $12.99        │
│ 5 / 7 days   [Get pass]  [Get pass]   [Get pass]    │
│                                                     │
│ 90 days      180 days    365 days                    │
│ $34.99       $59.99      $99                         │
│ [Get pass]   [Get pass]  [Get pass]                 │
│                                                     │
│ All paid passes unlock the same confirmed Pro       │
│ features for the listed period. Details / FAQ       │
└─────────────────────────────────────────────────────┘
```

不得展示未确认的权益或 AI“无限”承诺；Pro 功能列表确认后再填入卡片。价格排序可以按期限升序，365 天档可突出最低日均价，但需同时醒目标明实付 $99。

### 4.4 Checkout 状态

```text
Selected: Pro 30 days                         $12.99
One-time payment · no automatic renewal
Access begins: [activation rule TBD]

[Continue with PayPal]
[Back to plans]

Payment pending → Check status / Return to extension
Payment cancelled → No charge confirmed / Try again
Payment success → Pass active until [date] / Open extension
```

## 5. 视觉设计方向

- **产品气质**：轻量、可信、直接；工具界面优先于营销感。保留 PromptPro 当前靛蓝色作为品牌强调色，但用中性背景和清楚的文字层级承载内容。
- **扩展层级**：标题和主任务靠前；Prompt 输入/结果为最大内容区；Improve/Copy/Open 为清晰主操作；额度和升级信息可见但不压过任务。
- **官网层级**：先解释产品闭环，再展示 Free 与 Pro 的具体差别，最后给出支付和帮助入口；避免把套餐卡片写成一堆未确认承诺。
- **状态色**：成功、处理中、警告、错误各有文字和图标，不只靠颜色区别。
- **动效**：只用于请求状态与短暂反馈；支持 reduced motion。
- **语言**：中文/英文布局均检查长文、窄屏和数字格式；金额显式带 USD。

## 6. 组件与内容清单

- Side panel shell、navigation、platform state banner、prompt editor、prompt type selector、usage meter、Improve button、result editor、copy/open target menu、template search/list/detail/form、history/personal assets、feedback dialog。
- Website header/footer/language switcher、pricing pass card、checkout summary、payment status panel、FAQ/help links、privacy/terms sections。
- Loading、empty、unsupported/disabled site、quota exhausted、service failure、payment pending/cancelled/failed/success、entitlement sync failure、expired entitlement。

## 7. 评审前仍需产品定稿

1. 每档共同 Pro 功能和 AI 使用额度；目前不能在视觉稿写“无限”。
2. Free 下历史、个人模板、Prompt Type 的可用范围；Pro 到期后的资产查看/复制权限。
3. 付费时长从付款确认还是首次领取/激活开始。
4. 购买主体与恢复方式（账号/邮箱/安装绑定）；决定购买成功页和侧边栏账户区域具体内容。
5. Refund/chargeback 文案和支持承诺。

## 8. 交付边界

本文件是低保真交互原型与设计方向，不是最终像素级 Figma 稿。下一步在上述权益规则冻结后，可据此制作高保真视觉稿或可点击浏览器原型，再进行设计评审和实际 UI 实施。
