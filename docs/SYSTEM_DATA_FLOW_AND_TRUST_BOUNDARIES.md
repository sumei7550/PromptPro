# PromptPro 系统数据流与信任边界

状态：现状基线 + 付费目标设计（目标部分未实现）  
更新日期：2026-12-23  
依据：当前 `sandbox` 源码、扩展配置、官网源码及 `PRODUCT_REQUIREMENTS_REVAMP_PAID.md`、`DEVELOPMENT_PLAN_REVAMP_PAID.md`。

## 1. 现状数据流

```mermaid
sequenceDiagram
  actor U as 用户
  participant E as Chrome 扩展侧边栏
  participant L as chrome.storage.local
  participant A as PromptPro API
  participant M as AI Provider
  U->>E: 输入提示词并发起优化
  E->>A: 当前提示词 + 必要优化选项
  A->>M: 服务端调用模型
  M-->>A: 优化结果
  A-->>E: 返回结果
  E-->>U: 展示结果供检查/复制/继续使用
  E->>L: 保存适用的本地设置/模板/历史
```

优化 API 请求含当前提示词，因此“本地优先”不等于“提示词完全不离开设备”。按现有设计，模板、存储历史、cookies、页面 DOM 和对话历史不属于优化请求。具体字段、保留期、日志策略及供应商处理需以 API 实现和隐私说明逐项核实。

## 2. 付费目标数据流（尚未实现）

```mermaid
sequenceDiagram
  actor U as 用户
  participant W as 官网
  participant A as PromptPro API
  participant DB as 数据库
  participant P as PayPal
  participant E as 扩展
  U->>W: 选择期限并开始购买
  W->>A: 请求创建订单
  A->>DB: 以服务端价格创建待支付订单
  A->>P: 创建 PayPal Order
  P-->>W: 返回受控结账入口
  U->>P: 确认付款
  W->>A: 请求 capture（用户回跳不是付款凭证）
  A->>P: 服务端 capture/查询并校验订单
  P-->>A: 已捕获付款信息
  A->>DB: 幂等更新订单并签发权益
  P->>A: 异步 webhook 通知
  A->>DB: 验签后幂等对账/撤销或更新状态
  E->>A: 查询或恢复权益
  A->>DB: 按确定的身份模型读取有效权益
  A-->>E: 返回权益状态和到期时间
```

### 信任边界

- 扩展与官网浏览器端均不可信；前端传来的价格、成功回跳参数和订单状态不可直接授予权益。
- PayPal secret、数据库高权限凭证和模型密钥仅允许服务端持有，不得进入扩展包或浏览器代码。
- 订单商品、币种、金额、收款方、capture 状态和 PayPal 订单关联需服务端校验。
- capture 与 webhook 可能重复或乱序；需唯一约束、幂等处理、状态机约束和可审计事件记录。
- PayPal 争议、退款、撤销和权益失效之间必须有明确的服务端规则与人工处置记录。
- 支付身份与跨设备恢复机制尚未决策。不可假定 Chrome ID、邮箱或回跳 URL 单独可证明购买归属。

## 3. 数据最小化与日志

优化请求只传递完成请求所需字段；业务日志不记录提示词正文、模板正文、认证秘密或完整支付凭证。支付审计保留订单标识、金额/币种、PayPal 标识、状态变化、时间戳和处理结果等必要字段，并确定访问控制与保留期限。营销分析事件应使用不含提示词内容的事件名和最小属性。

这些是目标约束，不证明当前每条 API 日志、供应商日志或数据库记录已符合。开发前应从 API 路由、中间件、数据库 schema 和部署配置验证实际行为，并更新中英文隐私说明。

## 4. 上线前待确认

1. 购买者身份、邮箱验证、设备绑定、扩展安装标识及账户/无账户恢复方式。
2. Free 额度由客户端还是服务端判定，以及如何防止重装/改时钟绕过。
3. 权益开始计时点、叠加购买、退款/争议后的权益状态和人工支持路径。
4. 数据保留期限、删除请求、税务/消费者地区要求及 PayPal 适用币种。
5. API 认证、速率限制、滥用保护、监控、告警和密钥轮换方式。
