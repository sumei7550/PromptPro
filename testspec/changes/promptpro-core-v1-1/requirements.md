# 可验收需求：PromptPro v1.1 核心功能

## 需求来源
- 原始 PRD：`docs/PRD.md` F1–F5。该文档的版本说明早于后续 AI 优化方案。
- 后续设计：`docs/P0-03_AI_OPTIMIZATION_ENGINE.md`、`docs/P0-03A_DEEPSEEK_PROVIDER.md`、`docs/P0-04_PRETTY_PROMPT_UI_FLOW.md`。
- 隐私声明：`public/privacy_zh.html`、`public/privacy_en.html`。
- 用户要求：根据代码和文档设计用例，并使用 TestSpec 工作流。

## 用户角色
- 扩展使用者：在支持的 AI 网站编写草稿，主动优化或插入模板。
- 测试者：在隔离环境验证输入不被误覆盖、误发送，且隐私和错误恢复符合声明。

## 用户故事
- 作为扩展使用者，我想先查看改写建议再决定是否替换原文。
- 作为扩展使用者，我想浏览双语模板并将填写好的模板插入当前输入框。

## 功能列表
- REQ-001 主动优化：用户在支持页面输入非空草稿并触发 Improve 后，可看到原文和改写建议；验收条件：确认前原草稿不被改写，空草稿不生成结果，扩展不自动发送站点消息。
  - 来源：`docs/PRD.md` F1.1–F1.2；`docs/P0-04_PRETTY_PROMPT_UI_FLOW.md` §1、§4、§7。
- REQ-002 结果确认与恢复：用户可以使用改写结果、保留原文、关闭或重试；验收条件：仅明确使用结果时替换当前输入；原文已变或输入框已失效时不覆盖并保留可恢复结果；重试失败保留上一次成功结果。
  - 来源：`docs/P0-04_PRETTY_PROMPT_UI_FLOW.md` §5、§8–§9。
- REQ-003 AI 失败回退：AI 请求遇网络、超时、服务或响应格式故障时可给出本地规则结果；验收条件：回退结果有明确标识，用户可选择是否使用，回退也失败时显示错误。
  - 来源：`docs/PRD.md` F1.4–F1.6；`docs/P0-03_AI_OPTIMIZATION_ENGINE.md` 回退策略；`public/privacy_zh.html`。
- REQ-004 最小数据传输：用户主动 AI 优化时仅发送当前草稿和语言、风格、目标平台；验收条件：不发送页面 DOM、Cookie、其他对话、已存模板或优化历史；仅浏览模板等本地操作不发优化请求。
  - 来源：`docs/P0-03_AI_OPTIMIZATION_ENGINE.md` §请求契约；`public/privacy_zh.html`、`public/privacy_en.html`。
- REQ-005 模板浏览与搜索：用户可以按 8 类浏览并用标题、描述、标签搜索双语模板；验收条件：分类和搜索结果与数据匹配，语言切换后显示对应文案，无匹配时显示空态。
  - 来源：`docs/PRD.md` F2.1–F2.2、F4.1–F4.2；模板总数不在此确认。
- REQ-006 模板填充与插入：用户可复制模板或将其插入支持页面输入框；验收条件：含变量的模板要求变量填写完整，插入后输入框内容与生成预览一致，不自动发送；非支持页能复制内容供手工粘贴。
  - 来源：`docs/PRD.md` F2.3–F2.4；`docs/P0-04_PRETTY_PROMPT_UI_FLOW.md` 不自动发送约束。
- REQ-007 语言偏好：用户可切换中文或英文界面和模板内容；验收条件：手动选择在重开 Popup 后仍有效，浏览器原生扩展名称和描述具有中英文 locale。
  - 来源：`docs/PRD.md` F4.1–F4.4。
- REQ-008 本地个人资产：用户的自定义模板、设置与优化历史保存在本地；验收条件：用户接受优化结果后能在本地看到记录；最近 50 条优化历史保留；已保存内容不随仅浏览操作远传。
  - 来源：`public/privacy_zh.html`、`public/privacy_en.html`；`docs/PRD.md` F5 本地持久化目标。
- REQ-009 支持站点边界：扩展只在声明的支持站点显示页面内入口和读写输入框；验收条件：普通网页不出现页面内 Improve 入口，模板插入不能自动发送，权限列表不含 `<all_urls>`。
  - 来源：`docs/PRD.md` F3、非功能安全；支持站点完整清单待确认。
- REQ-010 优化 API 输入与来源约束：优化服务只处理受允许来源的有效请求；验收条件：不允许的 Origin 被拒绝，空草稿和超过 12000 字符的草稿被拒绝，成功响应含非空优化文本，错误响应有可识别错误码。
  - 来源：`docs/P0-03_AI_OPTIMIZATION_ENGINE.md` §请求契约、校验；`docs/P0-03A_DEEPSEEK_PROVIDER.md` §4。

## 边界声明
- 本期不支持：自动发送用户消息、测试时调用生产 Provider、官网营销页面全量验收。
- 输入边界：空草稿无优化结果；服务端文本最大 12000 字符。生成质量未有经产品确认的量化阈值，暂不以主观“更好”作为通过条件。
- 数据边界：仅主动 AI 优化发送当前草稿与最少设置；模板、历史及其他页面内容不得附带发送。

## 风险点
- RISK-001 旧 PRD 与后续方案对本地/远端描述冲突：会影响优化与隐私验收；决策条件：产品确认当前默认优化模式；备选处理：只验证 REQ-003/004 明确的数据边界，不声称“完全本地”。
- RISK-002 免费次数和周期口径冲突：会使额度用例无唯一 Oracle；决策条件：产品明确次数、周期和扣减时点；备选处理：不将额度数字纳入正式用例。
- RISK-003 模板数与支持站点数量冲突：会使全量矩阵预期不稳定；决策条件：产品确认发布清单；备选处理：只验证 8 类与已声明站点的代表性行为。
- RISK-004 AI 改写质量标准缺失：不能判断语义/质量是否达标；决策条件：产品提供样本集、人工复核规则和阈值；备选处理：只做流程、契约、失败恢复用例。
- RISK-005 真实站点输入框易变：会影响实测可执行性；决策条件：执行时取得站点可访问性和 DOM 证据；备选处理：标记环境不可判定，不伪称通过。

## 问题登记摘要
- Q-001 [decision · open] 当前默认优化是否远端 AI？（不阻塞当前已明确的流程和数据边界用例；影响完整产品验收）
- Q-002 [decision · open] 免费额度的次数、周期和扣减时点是什么？（不阻塞本次非额度用例）
- Q-003 [decision · open] 当前发布模板总数及平台清单是什么？（不阻塞分类和代表站点用例）
- Q-004 [decision · open] AI 改写质量的样本和阈值是什么？（不阻塞流程用例）

## 可复制给产品的问题清单
1. [P0] 当前版本默认远端 AI 还是本地规则优化？（影响：REQ-003/004 与隐私验收；需要产品给出：正式默认路径和失败回退口径；关联：RISK-001）
2. [P1] 免费额度是几次、按日还是滚动周期，生成后取消是否扣减？（影响：额度验收；需要产品给出：数值和扣减时点；关联：RISK-002）
3. [P1] 发布版模板总数和支持平台清单是什么？（影响：全量覆盖矩阵；需要产品给出：冻结清单；关联：RISK-003）
4. [P1] AI 改写效果如何验收？（影响：质量结论；需要产品给出：样本集、评分规则和阈值；关联：RISK-004）

## PRD Intake 审查记录
- 模糊表述：PRD F1 “高质量”无评分标准；F3 “正确触发”需落为输入框内容及宿主状态可观察断言。
- 隐含依赖：远端 API/Provider、站点 DOM、Origin 配置、Chrome 权限与本地存储。
- 缺失验收条件：额度口径冲突；模板/平台清单过期；优化效果缺少 benchmark 和阈值。

## 需求质量复核
| 维度 | 分数 | 扣分原因 |
|---|---:|---|
| 完整性 | 82 | RISK-002/003 尚未覆盖发布清单与额度 |
| 清晰性 | 88 | RISK-004 效果词无量化定义 |
| 一致性 | 70 | RISK-001/002/003 跨文档冲突 |
| 可测试性 | 84 | RISK-004 无质量阈值，RISK-005 依赖外部站点 |
| 可追溯性 | 92 | REQ-001–010 均保留章节来源 |
| 可行性 | 82 | RISK-005 实站环境待准备 |
- 总分：83；结论：needs_clarification。当前可分析、生成已明确子集；不得据此宣布完整产品验收通过。
- 技术词混入检查：DOM/Cookie/Origin 是隐私或接口边界中的可观察字段；具体实现与存储方案未作为功能要求。
- 陌生人测试：系统用途、用户、当前范围和失败行为可回答；额度、发布清单、AI 效果验收仍需产品确认。

<!-- testspec-context
{
  "context_schema_version":2,
  "source_skill":"testspec-new",
  "canonical_source_policy":"prd-first",
  "evidence_sources":[{"type":"prd","source_ref":"docs/PRD.md","authority":"canonical","scope":["product-behavior"]},{"type":"prd","source_ref":"docs/P0-04_PRETTY_PROMPT_UI_FLOW.md","authority":"canonical","scope":["optimization-ui"]},{"type":"prd","source_ref":"docs/P0-03_AI_OPTIMIZATION_ENGINE.md","authority":"canonical","scope":["optimization-contract"]},{"type":"prd","source_ref":"public/privacy_zh.html","authority":"canonical","scope":["privacy"]}],
  "questions":[
    {"id":"Q-001","kind":"decision","status":"open","question":"当前默认优化模式及回退口径是什么？","depends_on":[],"blocks_stages":[],"affects":["RISK-001"],"source":"docs/PRD.md F1 vs docs/P0-03_AI_OPTIMIZATION_ENGINE.md","recommendation":{"value":"以近期 AI 方案和隐私页为发布口径","status":"proposed"},"resolution":null},
    {"id":"Q-002","kind":"decision","status":"open","question":"免费额度的次数、周期和扣减时点是什么？","depends_on":[],"blocks_stages":[],"affects":["RISK-002"],"source":"docs/PRD.md F1 vs src/shared/constants.ts","recommendation":{"value":"先确认当前发布规则","status":"proposed"},"resolution":null},
    {"id":"Q-003","kind":"decision","status":"open","question":"发布版模板与平台清单是什么？","depends_on":[],"blocks_stages":[],"affects":["RISK-003"],"source":"docs/PRD.md F2/F3 vs README.md","recommendation":{"value":"冻结发布清单后全量覆盖","status":"proposed"},"resolution":null},
    {"id":"Q-004","kind":"decision","status":"open","question":"AI 改写效果如何验收？","depends_on":[],"blocks_stages":[],"affects":["RISK-004"],"source":"docs/PRD.md F1","recommendation":{"value":"提供样本集、人工评分规则和阈值","status":"proposed"},"resolution":null}
  ],
  "strategy_requirement":{"status":"required","reasons":["cross-component","multiple-environments","multiple-oracles"]},
  "material_quality":"medium","acceptance_quality":"medium","signals_detected":["conflicting optimization mode","conflicting quota","effectiveness benchmark missing"],
  "requirements_intake":{"generated":true,"path":"requirements.md","open_question_count":0},
  "source_revision":{"version":1,"summary":"Core extension acceptance subset from PRD and later product design documents; disputed rules excluded","updated_by_skill":"testspec-new"},
  "stale_downstream_artifacts":[],
  "requirement_quality":{"completeness":82,"clarity":88,"consistency":70,"testability":84,"traceability":92,"feasibility":82,"overall_score":83,"readiness":"needs_clarification"}
}
-->
