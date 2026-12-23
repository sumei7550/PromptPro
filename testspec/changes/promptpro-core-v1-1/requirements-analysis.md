# 需求分析：PromptPro v1.1 核心功能

## 需求来源
- Canonical：`requirements.md` revision 1；上游 `docs/PRD.md`、P0-03/P0-04 设计和中英文隐私页。
- 参考：`docs/test-cases/promptpro-current-code-and-docs.md` 只用于定位风险，不提供产品预期。

## 分析摘要
- 模式：用户旅程、状态迁移、边界/等价类、接口契约、隐私数据流。
- 核心闭环：输入草稿 → 主动优化 → 预览 → 使用/保留；模板浏览 → 填变量 → 插入/复制。跨 Popup、content、后台和 API，需要互补证据。

## 主要问题
### 高优先级问题
- [RISK-001 / Q-001] 本地与远端默认模式冲突。影响：无法对“完全本地”作发布结论；只测试 REQ-004 的主动请求与最小字段。需产品冻结默认路径。
- [RISK-002 / Q-002] 免费次数、周期和扣减点不一致。影响：额度显示和计数没有唯一期望；本轮不生成具体数字的额度用例。
- [RISK-004 / Q-004] “高质量”缺少基准与阈值。影响：流程通过不能代表生成质量通过；本轮只断言响应结构与交互，不评价主观质量。
### 中低优先级问题
- [RISK-003 / Q-003] 模板及站点清单冲突。影响：全量覆盖率分母不明；先测 8 类与代表站点。
- [RISK-005] 网站编辑器 DOM 可变。影响：实站失败需区分扩展缺陷、网站变更和测试环境不可用；保留 DOM 与控制台证据。

## 已明确内容
- REQ-001/002：确认前不覆盖原文；替换须有用户动作；输入变化/消失不能覆盖新内容；重试失败保留旧结果。
- REQ-003/004：故障回退有标识；主动 AI 优化只发送当前文本和最少设置。
- REQ-005–009：8 类、双语、变量填写、用户发起的插入、本地资产、普通站点无页面内入口、不自动发送。
- REQ-010：API 来源和输入边界可用隔离接口测试证明。

## 功能模块拆解
| 模块 | 输入/前态 | 输出/后态 | 风险与设计方法 | REQ |
|---|---|---|---|---|
| 页面内优化 | 空/非空草稿，额度可用 | loading、结果预览或错误 | 空白等价类、重复点击、中文/英文 | 001 |
| 结果确认 | 原输入未变/已变/已重挂载 | 使用、保留、失败恢复 | 状态迁移、快照变化 | 002 |
| AI 回退与数据 | 成功、网络/超时/服务/格式失败 | AI 或明确标识的本地结果 | 故障注入、请求字段哨兵 | 003、004 |
| 模板与语言 | 分类、搜索词、变量、目标 tab | 列表、复制或插入 | 等价类、无结果、缺变量、站点边界 | 005–007 |
| 个人资产 | 保存/应用的提示词 | 本地历史与设置 | 保留上限、持久化、无远传 | 008 |
| 平台与 API | 站点/Origin/文本边界 | 注入/拒绝/响应 | 支持/普通域、0/12000/12001 | 009、010 |

## 非功能性关注点
- 隐私：用哨兵值检查请求和日志，不能只看 UI。
- 兼容：至少一个富文本编辑器、一个 textarea、一个 Shadow DOM 站点，以及普通网页。
- 性能：旧 PRD 的首屏/注入时间未有测量环境与发布基线，本轮不作达标结论。

## 问题图摘要
- 当前 frontier：Q-001、Q-002、Q-003、Q-004；均不阻断已明确子集的用例生成，阻断完整发布验收。
- 后续依赖：无。非阻塞执行事实：真实站点是否可访问、测试 API 是否可用。

<!-- testspec-context
{
  "context_schema_version":2,"source_skill":"testspec-analysis","canonical_source_policy":"prd-first",
  "evidence_sources":[{"type":"prd","source_ref":"docs/PRD.md","authority":"canonical","scope":["product-behavior"]},{"type":"prd","source_ref":"docs/P0-04_PRETTY_PROMPT_UI_FLOW.md","authority":"canonical","scope":["optimization-ui"]},{"type":"prd","source_ref":"docs/P0-03_AI_OPTIMIZATION_ENGINE.md","authority":"canonical","scope":["optimization-contract"]},{"type":"prd","source_ref":"public/privacy_zh.html","authority":"canonical","scope":["privacy"]}],
  "questions":[
    {"id":"Q-001","kind":"decision","status":"open","question":"当前默认优化模式及回退口径是什么？","depends_on":[],"blocks_stages":[],"affects":["RISK-001"],"source":"docs/PRD.md F1 vs docs/P0-03_AI_OPTIMIZATION_ENGINE.md","recommendation":{"value":"以近期 AI 方案和隐私页为发布口径","status":"proposed"},"resolution":null},
    {"id":"Q-002","kind":"decision","status":"open","question":"免费额度的次数、周期和扣减时点是什么？","depends_on":[],"blocks_stages":[],"affects":["RISK-002"],"source":"docs/PRD.md F1 vs src/shared/constants.ts","recommendation":{"value":"先确认当前发布规则","status":"proposed"},"resolution":null},
    {"id":"Q-003","kind":"decision","status":"open","question":"发布版模板与平台清单是什么？","depends_on":[],"blocks_stages":[],"affects":["RISK-003"],"source":"docs/PRD.md F2/F3 vs README.md","recommendation":{"value":"冻结发布清单后全量覆盖","status":"proposed"},"resolution":null},
    {"id":"Q-004","kind":"decision","status":"open","question":"AI 改写效果如何验收？","depends_on":[],"blocks_stages":[],"affects":["RISK-004"],"source":"docs/PRD.md F1","recommendation":{"value":"提供样本集、人工评分规则和阈值","status":"proposed"},"resolution":null}
  ],
  "strategy_requirement":{"status":"required","reasons":["cross-component","multiple-environments","multiple-oracles"]},
  "material_quality":"medium","source_revision":{"version":1,"summary":"Core extension acceptance subset from PRD and later product design documents; disputed rules excluded","updated_by_skill":"testspec-new"},
  "stale_downstream_artifacts":[],"risks_identified":["RISK-001","RISK-002","RISK-003","RISK-004","RISK-005"]
}
-->
