# 测试提案：PromptPro v1.1 核心功能

## 被测对象
- 功能：Chrome 扩展提示词优化、模板库、语言与本地资产
- 模块：Popup、Content Script、扩展后台、优化 API
- 版本：Manifest 1.1.0
- 工作项：用户本次要求；未指定外部工单

## 关联需求文档

| 类型 | 路径 |
|---|---|
| 原始 PRD | `docs/PRD.md` |
| 当前优化设计与实施记录 | `docs/P0-03_AI_OPTIMIZATION_ENGINE.md`、`docs/P0-03A_DEEPSEEK_PROVIDER.md`、`docs/P0-04_PRETTY_PROMPT_UI_FLOW.md` |
| 隐私声明 | `public/privacy_zh.html`、`public/privacy_en.html` |
| 既有测试设计参考 | `docs/test-cases/promptpro-current-code-and-docs.md`（reference，不是需求权威） |
| 净化后需求 | `requirements.md` |

## 来源策略
- Canonical policy：prd-first；以 PRD 和后续明确设计文档中的可验收产品行为为准，冲突条目不擅自裁决。
- 可选代码证据：reference；上一轮代码分析文档只辅助定位实现风险，不作为产品 Oracle。
- 授权范围：用户要求基于 PromptPro 当前代码和文档设计用例；本次 TestSpec 不执行正式代码校准。

## 材料质量初判
- 原始材料：完整但过期的 PRD、后续功能文档、隐私页、已有设计草稿。
- 信息完整度：medium；本地/远端、额度、平台/模板数与旧文档不一致。
- 需要 PRD Intake：是。

## 测试目标
- 设计可追溯、可执行、可验证的扩展核心用例。
- 暴露需求口径冲突，并将未确认行为从正式预期中隔离。

## 测试范围
- 主动优化、预览确认和失败恢复；模板浏览、搜索、变量填写、插入；语言；本地资产与数据边界。
- 优化 API 的最小请求字段和拒绝非法输入；支持平台的输入框兼容抽样。

## 初始边界与非目标
- 不执行真实生产 AI 请求，不发布 TestLib，不对官网营销页面做全面验收。
- 模板总数、免费额度、默认远端/本地模式等冲突口径待确认；用例中只覆盖已有一致性依据的目标，或标注为待确认。

## 协作确认
- [ ] 产品已确认需求范围和验收标准
- [ ] 开发已确认技术约束和可测试性
- [x] 测试分析前需澄清的关键问题已列出（见 requirements.md）

<!-- testspec-context
{
  "context_schema_version": 2,
  "source_skill": "testspec-new",
  "canonical_source_policy": "prd-first",
  "evidence_sources": [{"type":"prd","source_ref":"docs/PRD.md","authority":"canonical","scope":["product-behavior"]},{"type":"prd","source_ref":"docs/P0-04_PRETTY_PROMPT_UI_FLOW.md","authority":"canonical","scope":["optimization-ui"]},{"type":"code","source_ref":"docs/test-cases/promptpro-current-code-and-docs.md","authority":"reference","scope":["implementation-risk"]}],
  "questions": [],
  "strategy_requirement": {"status":"required","reasons":["cross-component","multiple-environments","multiple-oracles"]},
  "material_quality":"medium",
  "signals_detected":["old PRD conflicts with newer AI and privacy documents","quota and template-count conflicts"],
  "requirements_intake":{"generated":true,"path":"requirements.md","open_question_count":0},
  "source_revision":{"version":1,"summary":"Core extension acceptance subset from PRD and later product design documents; disputed rules excluded","updated_by_skill":"testspec-new"},
  "stale_downstream_artifacts":[],
  "requirement_quality":{"overall_score":83,"readiness":"needs_clarification"}
}
-->
