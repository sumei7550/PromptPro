# 测试策略：PromptPro v1.1 核心功能

## Scope / out-of-scope
- 覆盖 REQ-001–010 中已明确的行为；Q-001–004 涉及的发布口径、额度数字、全量清单和生成质量结论暂不判定。
- 设计和导出用例，不在本阶段执行真实站点或生产 AI 请求。

## 最少充分证据面
| Seam | 证明内容 | REQ | 不可判定条件 |
|---|---|---|---|
| Chrome 扩展 E2E（隔离 Profile、测试站点） | 页面入口、预览、替换/取消、受控输入框、模板、语言 | 001、002、005–009 | 站点不可用或 DOM 变化无法归因 |
| Mock 优化服务与扩展 Network 监听 | 回退、响应错误、最小数据字段、仅主动发送 | 003、004 | Mock 未覆盖真实后台转发路径 |
| 隔离 API 契约测试 | Origin、长度、结构化成功/失败响应 | 010 | 测试 Provider/环境缺失 |
| 扩展存储观察 | 设置和历史持久化、50 条上限 | 007、008 | 共享 Profile 数据污染 |

## Oracle catalog
- 交互与恢复：`requirements.md` REQ-001/002；DOM 输入文本、预览状态、发送行为。
- 回退与隐私：REQ-003/004；面板标识、网络请求体、日志字段。
- 模板与资产：REQ-005–009；列表、剪贴板、输入框、`chrome.storage.local`、manifest。
- API：REQ-010；HTTP 状态、CORS、JSON 字段。参考代码仅用于定位，不提供新预期。

## 环境与能力矩阵
| 环境 | Chrome UI | Network/Mock | 存储 | API |
|---|---|---|---|---|
| 本地扩展测试 Profile | 可用 | 可注入失败与观察 | 可观察/重置 | 间接 |
| 隔离 API 测试环境 | 不适用 | 可控 Provider | 不适用 | 可断言 |
| 生产站点 | 待确认访问 | 不做生产 AI 数据注入 | 隔离 Profile | 不作质量结论 |

## 证据策略与回归层级
- Smoke：中文/英文非空优化、结果确认、模板插入、语言切换、API 合法请求。
- Full：取消、重试、输入变化、回退、变量缺失、普通站点、历史和 API 边界。
- Targeted：真实站点矩阵、权限/隐私审查与脏存储迁移。
- 每条 E2E 保存输入前后 DOM、Network 摘要、控制台错误及版本；含敏感内容的原文不进入报告。

## 准入、退出与不可判定
- 准入：当前 revision 与测试点一致；构建成功；测试 Profile、mock 服务和测试数据可用。
- 退出：全部 P1/Smoke 用例有结果和证据；冲突口径只报告待确认，不计通过。
- 当外部站点不可访问、接口无测试 Provider 或无法观察受控输入状态时标记 inconclusive，不能写 PASS。回退结果须有可见标识，不能用它掩盖真实 AI 失败。

## 追溯
- REQ-001/002 → Chrome UI；REQ-003/004 → Mock + Network；REQ-005–009 → Chrome UI + 存储/manifest；REQ-010 → API 契约。
- RISK-001–004 / Q-001–004 → 待产品决策，不进入当前数值/质量 Oracle；RISK-005 → 环境不可判定规则。

<!-- testspec-context
{
  "context_schema_version":2,"source_skill":"testspec-plan","canonical_source_policy":"prd-first",
  "evidence_sources":[{"type":"prd","source_ref":"docs/PRD.md","authority":"canonical","scope":["product-behavior"]},{"type":"prd","source_ref":"docs/P0-04_PRETTY_PROMPT_UI_FLOW.md","authority":"canonical","scope":["optimization-ui"]},{"type":"prd","source_ref":"docs/P0-03_AI_OPTIMIZATION_ENGINE.md","authority":"canonical","scope":["optimization-contract"]},{"type":"prd","source_ref":"public/privacy_zh.html","authority":"canonical","scope":["privacy"]}],
  "questions":[
    {"id":"Q-001","kind":"decision","status":"open","question":"当前默认优化模式及回退口径是什么？","depends_on":[],"blocks_stages":[],"affects":["RISK-001"],"source":"docs/PRD.md F1 vs docs/P0-03_AI_OPTIMIZATION_ENGINE.md","recommendation":{"value":"以近期 AI 方案和隐私页为发布口径","status":"proposed"},"resolution":null},
    {"id":"Q-002","kind":"decision","status":"open","question":"免费额度的次数、周期和扣减时点是什么？","depends_on":[],"blocks_stages":[],"affects":["RISK-002"],"source":"docs/PRD.md F1 vs src/shared/constants.ts","recommendation":{"value":"先确认当前发布规则","status":"proposed"},"resolution":null},
    {"id":"Q-003","kind":"decision","status":"open","question":"发布版模板与平台清单是什么？","depends_on":[],"blocks_stages":[],"affects":["RISK-003"],"source":"docs/PRD.md F2/F3 vs README.md","recommendation":{"value":"冻结发布清单后全量覆盖","status":"proposed"},"resolution":null},
    {"id":"Q-004","kind":"decision","status":"open","question":"AI 改写效果如何验收？","depends_on":[],"blocks_stages":[],"affects":["RISK-004"],"source":"docs/PRD.md F1","recommendation":{"value":"提供样本集、人工评分规则和阈值","status":"proposed"},"resolution":null}
  ],
  "strategy_requirement":{"status":"required","reasons":["cross-component","multiple-environments","multiple-oracles"]},
  "material_quality":"medium","source_revision":{"version":1,"summary":"Core extension acceptance subset from PRD and later product design documents; disputed rules excluded","updated_by_skill":"testspec-new"},
  "stale_downstream_artifacts":[]
}
-->
