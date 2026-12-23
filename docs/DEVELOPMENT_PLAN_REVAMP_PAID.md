# PromptPro 改版与 PayPal 付费开发方案（草案）

状态：技术方案讨论稿。需求来源为 `docs/PRODUCT_REQUIREMENTS_REVAMP_PAID.md`；其中账号绑定、权益内容和用量策略未冻结，以下仅定义实施边界与决策点，不直接代表已经选定实现。

补充材料：[系统数据流与信任边界](SYSTEM_DATA_FLOW_AND_TRUST_BOUNDARIES.md)、[支付运维手册](PAYMENTS_OPERATIONS_RUNBOOK.md)、[版本验收矩阵](RELEASE_ACCEPTANCE_MATRIX.md)。这些材料同样是待实现/待确认方案，不构成上线证据。

## 1. 当前技术基线

- Chrome MV3 + Vite/CRXJS + React/TypeScript；当前 `sandbox` 使用 `sidePanel` 和 `SidePanelApp`。
- 扩展通过 PromptPro 网站 API 请求 AI 优化；AI Provider key 保持服务端，不打入扩展包。
- Free 额度当前存在 `chrome.storage.local`，为 7 天窗口 5 次；客户端本地计数不能作为付费授权的可信依据。
- 官网 Next.js 已有定价/帮助页面、AI API、反馈 API；当前定价页写明 Pro 尚未开放。
- 现有仓库有 Supabase 使用与数据库迁移材料，但本开发方案未确认新增付费表结构及生产迁移策略。

## 2. 目标架构边界

```text
扩展 SidePanel
  ├─ 免费/Pro 功能门控与状态展示
  ├─ 用受控 purchase session 打开官网 PayPal checkout
  └─ 通过 PromptPro API 查询/领取权益

PromptPro Website/API
  ├─ 定价与结账页面（固定期限、一次付款）
  ├─ 创建服务端订单并调用 PayPal Orders API
  ├─ 服务端 capture/核验金额、币种、收款方、产品和订单状态
  ├─ 验签处理 PayPal webhook，异步对账与退款/争议更新
  └─ 权益签发/查询/恢复接口

Database
  ├─ purchase sessions / orders / payment events
  ├─ entitlement grants / revocations
  └─ 审计所需最小字段和唯一约束
```

安全边界：扩展不持有 PayPal secret 或数据库 service-role key；浏览器跳转参数不作为付款证明；仅服务端核验后的订单可以授予权益；订单和 webhook 处理必须幂等。

## 3. 关键业务流

### 3.0 端到端业务泳道图

```mermaid
flowchart LR
  subgraph U[用户]
    U1[打开侧边栏]
    U2[输入提示词并Improve]
    U3[检查/复制/继续使用结果]
    U4[选套餐并付款]
    U5[返回扩展领取权益]
  end
  subgraph E[Chrome扩展]
    E1[识别当前平台与语言]
    E2[展示Free额度/Pro状态]
    E3[发起优化请求]
    E4[展示结果或升级入口]
    E5[创建购买会话并打开官网]
    E6[轮询/领取签名权益]
    E7[验证权益并开放Pro功能]
  end
  subgraph W[PromptPro官网/API]
    W1[展示定价和套餐快照]
    W2[创建内部订单]
    W3[向PayPal创建Checkout Order]
    W4[服务端capture并核验订单]
    W5[更新订单和签发权益]
    W6[处理恢复/退款/争议]
  end
  subgraph P[PayPal]
    P1[用户批准/取消付款]
    P2[发送已验签Webhook事件]
  end
  subgraph D[数据库]
    D1[(purchase session)]
    D2[(order/payment events)]
    D3[(entitlement grant/revoke)]
  end

  U1 --> E1 --> E2 --> U2 --> E3 --> E4 --> U3
  E4 -->|Free额度不足或升级| E5 --> W1 --> U4 --> W2 --> D1
  W2 --> W3 --> P1
  P1 -->|approved| W4 --> D2 --> W5 --> D3 --> E6 --> E7 --> U5
  P1 -->|cancel/decline| E4
  P2 --> W6 --> D2
  W6 --> D3
  E6 -->|pending| E6
  E6 -->|退款/争议/撤销| W6
```

泳道中的数据库/订单表是逻辑职责示意，不是冻结的 schema；实际表、RLS 和迁移要在设计阶段确认。

### 3.1 购买到权益激活时序图

```mermaid
sequenceDiagram
  autonumber
  actor User as 用户
  participant Ext as Chrome扩展
  participant API as PromptPro API
  participant Web as 官网结账页
  participant DB as 数据库
  participant PP as PayPal

  User->>Ext: 选择Pro期限并点击购买
  Ext->>API: 创建purchase session
  API->>DB: 保存会话摘要/凭证哈希/主体关联
  DB-->>API: session已保存
  API-->>Ext: 短期checkout ticket + 官网URL
  Ext->>Web: 打开官网结账页
  Web->>API: 使用ticket读取允许的套餐并创建订单
  API->>DB: 保存服务端套餐/金额/币种/期限快照
  API->>PP: 创建PayPal Checkout Order
  PP-->>API: provider order id + approval URL
  API-->>Web: 返回approval URL
  Web->>PP: 跳转付款
  User->>PP: 批准或取消一次性付款
  alt 用户批准
    PP-->>Web: 浏览器回跳（仅作状态提示）
    Web->>API: 请求确认/capture内部订单
    API->>PP: 查询并capture provider order
    PP-->>API: 返回付款结果
    API->>API: 校验金额/币种/收款方/订单关联
    API->>DB: 幂等更新payment与order状态
    PP->>API: 异步发送webhook
    API->>PP: 验证webhook签名
    API->>DB: 去重记录事件并对账
    API->>DB: 确认后创建entitlement
    User->>Ext: 返回扩展/点击检查购买
    Ext->>API: 查询并领取权益
    API-->>Ext: 签名权益或受控权益状态
    Ext->>Ext: 验签/校验有效期/功能/环境
    Ext-->>User: 显示Pro及到期时间
  else 取消或付款失败
    PP-->>Web: 取消/失败回跳
    Web->>API: 查询订单状态
    API-->>Web: cancelled/failed/pending
    Web-->>User: 显示状态、重试或联系支持
    Note over Ext,DB: 未确认成功不得签发Pro权益
  end
```

### 3.2 权益到期与回退时序

```mermaid
sequenceDiagram
  autonumber
  actor User as 用户
  participant Ext as Chrome扩展
  participant API as PromptPro API
  participant DB as 数据库
  User->>Ext: 打开侧边栏/执行Pro操作
  Ext->>API: 校验或刷新entitlement
  API->>DB: 读取权威权益和撤销状态
  DB-->>API: 到期/仍有效/已撤销
  alt 权益仍有效
    API-->>Ext: Pro有效及expiresAt
    Ext-->>User: 保持Pro功能可用
  else 已到期或已撤销
    API-->>Ext: Free状态
    Ext-->>User: 回到Free并显示额度/升级入口
    Note over Ext: 不删除本地模板、历史或草稿；最终访问策略由产品确认
  end
```

### 3.3 官网购买

1. 扩展请求创建购买会话，服务端返回不可猜测的短期 checkout ticket。
2. 官网验证 ticket，并创建与套餐快照关联的订单（plan、金额、币种、期限、用户/安装关联）。
3. 服务端创建 PayPal Checkout Order，浏览器跳转 PayPal 批准付款。
4. PayPal 回跳后，服务端独立查询订单并 capture；仅用浏览器回跳不授予权益。
5. webhook 验签并记录支付状态；capture 与 webhook 可重复到达，均以幂等状态机归并。
6. 服务端标记付款已确认，生成权益；扩展轮询/领取权益并验证授权。

### 3.4 权益模型（待确认）

服务端权威记录至少要表达：权益主体（账号或安装实例）、套餐/功能集合、开始时间、结束时间、来源订单、状态、退款/撤销状态。时间段由服务端统一计算；是否可叠加购买、续接时长或并行权益需要产品确认。

考虑签名 entitlement 供扩展离线短时验证，或由 API 在线校验；方案选择需基于账号恢复、反盗用、离线体验和维护成本。不能只以 `chrome.storage.local` 中的布尔 `isPro` 作为授权。

## 4. 建议接口边界（待 API 设计阶段确认）

| 接口意图 | 调用方 | 规则 |
|---|---|---|
| 创建 purchase session | 扩展 → API | 限流；短期凭证；不接受客户端指定价格或任意权限 |
| 创建 checkout order | 官网 → API | 仅允许服务端套餐白名单；保存价格/期限快照 |
| 获取/恢复 checkout | 官网/扩展 → API | 按会话凭证授权，避免通过公开订单 ID 读取他人付款信息 |
| capture/确认付款 | 服务端 | 校验 provider order 与内部订单、币种、金额、收款账户、产品 ID |
| PayPal webhook | PayPal → API | 验签、事件去重、重放安全、迟到/乱序处理 |
| 查询/领取 entitlement | 扩展 → API | 仅返回与已授权主体绑定的最小授权载荷 |
| 恢复购买/身份验证 | 用户/扩展 → API | 路径由账号或邮箱方案决定，需防止购买码/链接被转发盗用 |

服务端日志不得包含提示词、支付凭证、完整授权 token 或不必要的个人数据。

## 5. 数据与迁移

- 现有 Free 本地计数需定义迁移方式；若采用服务端权益或计数，应明确迁移窗口，防止用户额度意外清零或重复发放。
- 订单、付款事件和权益必须可追溯；PayPal webhook 用唯一事件 ID 去重，capture 使用内部订单幂等键。
- Refund/reversal/dispute 状态需支持撤销权益或进入人工复核，保留审计记录，不物理删除财务状态。
- 数据库 schema、RLS、service-role 使用、回滚与环境隔离按 Supabase 专项方案和迁移审查确定；不在未审阅时直接改生产数据库。
- 测试/沙盒和正式环境的 PayPal app、webhook、密钥、公钥/签名环境及订单必须隔离。

## 6. 分阶段实施

| 阶段 | 开发内容 | 进入条件 | 完成条件 |
|---|---|---|---|
| A. 需求冻结 | 权益矩阵、用量、主体/恢复、币种地区、退款规则、窗口边界 | 价格已确认 | PRD 的阻塞项已关闭，客服/隐私口径同步 |
| B. 设计与沙盒骨架 | DB 状态机、API 契约、PayPal sandbox、feature gate | A 完成 | 威胁面和数据流审查；假数据端到端流程通过 |
| C. 扩展接入 | paywall/套餐入口、checkout 启动、权益查询、到期状态和恢复 UI | B 契约冻结 | 免费/Pro 边界与异常状态可观察，失败不误授予 |
| D. 支付可靠性 | capture、webhook、幂等、对账、退款/争议、运维工具 | C 沙盒可联调 | 重放/乱序/重复/超时和金额不匹配场景通过 |
| E. 发布准备 | 隐私与商店披露、英文/中文定价帮助、密钥和环境核对、客服流程 | D 证据通过 | 生产 preflight、回滚方案、运营监控及人工恢复流程就绪 |

## 7. 测试与验收计划（TestKit）

- **单元**：计划白名单、期限计算、额度边界、授权签名验证、支付状态机、异常映射。
- **API 契约**：无效/过期 ticket、篡改套餐/价格、未允许 Origin、速率限制、订单 ID 越权。
- **支付沙盒**：批准/取消/失败、重复 capture、重复/迟到/乱序 webhook、金额/币种/收款方不匹配。
- **权益**：六种期限激活与到期、撤销、恢复、离线验证窗口、设备时钟修改、重装/换设备。
- **浏览器旅程**：侧边栏升级入口 → 官网结账 → PayPal sandbox → 回跳/领取 → Pro UI → 到期回 Free；中英文各跑关键路径。
- **隐私**：分析事件白名单；提示词、模板正文和聊天内容不得出现在支付或分析请求/日志中。

不以 `npm run build` 单独宣告付费功能验收完成。PayPal sandbox 通过也不代表正式 PayPal 商户、Webhook 和生产密钥配置完成。

## 8. 仍待产品决定

1. 权益主体采用账号、邮箱验证、安装实例绑定还是组合方式。
2. Pro 的 AI 配额；到期时模板/历史等本地资产仍可否查看、复制或导出。
3. 多次购买是覆盖、延长还是排队；购买同一档是否允许叠加。
4. 权益期限从 PayPal capture 时间还是首次领取/激活时间起算；结账 ticket、未支付订单的过期时长。
5. PayPal 币种、面向地区、退款窗口、争议处理和人工客服流程。
6. 服务端在线鉴权与签名 entitlement 的选型；离线可用时长和撤销传播目标。

## 9. 代码和部署约束

- 扩展 sandbox build 必须指向 sandbox 网站/API；正式包必须使用生产来源并通过现有 secret scan。
- PayPal client secret、Supabase service-role secret 只放部署平台 Secret，不写入 repo、扩展包、公开环境变量或日志。
- 先用隔离 sandbox 数据库和 PayPal sandbox 验证。生产 schema 变更须版本化 migration、备份/回滚方案与只读 preflight。
- 付费数据流上线前同步更新中英文隐私说明、Chrome Web Store 数据披露、官网条款/退款说明。
