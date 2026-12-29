# PromptPro 项目上下文总结

> 范围说明：本总结仅依据引用对话「重构PromptPro策略」（conversation ID：`6a7c69db-5020-83ec-a0df-97b0c81658e1`）中系统可读取的 5 轮消息，以及当前工作区检查结果。引用对话没有更早分页（`hasMore: false`），当前工作区没有 PromptPro 项目源码或文档。因此，未出现的架构、配额等信息标记为未知，不能据此推断项目状态。

## 1. 产品定位

**已讨论决定**

- 当前阶段以 Pretty Prompt 为核心竞品，优先简化 Improve 的配置交互，降低用户在优化提示词时的选择负担。
- 让用户选择任务类型（Prompt Type）；优化方式、语气、结构和详略由模型结合任务与原始意图自适应处理。
- Style 原有策略中有价值的部分可以作为内部能力融入任务类型，不再要求用户同时配置两套维度。

**待验证**

- 该定位是否能提升真实生成质量、减少配置困惑，尚无实验或用户反馈数据。

## 2. Pretty Prompt 对标

**已讨论决定**

- 对齐竞品的 Prompt Type 六分类：Auto（默认）、General、Image、Video、Vibe Coding、Research。
- Improve 页面拟采用简洁布局：输入框；同一行显示 Prompt Type 与 Remaining；其下为 Improve 按钮；底部工具栏保留。
- 移除 Advanced options 与 Style 独立入口；不新增隐藏的 Style 设置入口。
- 保持窄侧栏适配，并清理移除组件后的空白。

**已讨论但被后续决策取代**

- 较早建议曾提出将 Style 收进滑杆图标和 Popover，以保留用户可选能力。
- 对话最后的决策改为完全取消 Style 用户入口。最终口径以此为准。

## 3. 当前架构与技术状态

**已实现（仅对话中的描述，未由源码核实）**

- 用户描述当前 Codex 版本「保留风格，又抄竞品的」；早期助手指令也把 Prompt Type 和 Style 称为已实现。
- 这些描述只能证明对话中报告/假设了现状，不能证明代码、API 或界面实际状态。

**待验证 / 未提供**

- 项目使用的前端框架、扩展结构、状态管理、服务端架构、API contract、DeepSeek 调用链、存储结构和构建方式均未在对话中给出。
- 需要检查 Side Panel、网页内 Improve 弹窗、Retry、结果页等调用路径，确认旧 Style 设置不会继续影响生成；目前没有检查结果。
- 是否有现成 benchmark、测试、扩展构建或网站构建结果：未提供。

## 4. Improve / Prompt Type / Style / Refine 决策

**已讨论决定（最新）**

- Improve 请求的目标输入由 `Prompt Type + Original Prompt` 构成，不再把用户保存的 Style 当作生成偏好。
- 只保留六种 Prompt Type；Auto 为默认值。
- Style 不再对用户展示；旧策略中 Concise、Professional、Structured、Deep analysis、Content creation、Code 的有用原则可按任务融入内部策略，但不能机械拼接指令、强制所有任务结构化或擅自扩展用户需求。
- 不清空 storage；历史记录中的 Style 字段与旧数据保留。若 API 兼容仍要求 Style 字段，提议传 Auto，并确保服务端不再应用旧的固定 Style 策略。兼容性尚未验证。
- 结果页不提供独立 Style 入口；本轮范围不包括 Refine。

**待实现 / 待验证**

- UI 移除 Style 与 Advanced options、布局适配、Prompt Type 选择和默认值。
- 调整实际生成策略及所有调用链；验证旧 Structured 等设置不再干扰新版 Improve。
- 验证 Improve、Retry、Apply、历史兼容及配额扣减规则。
- Refine 问答及自然语言继续修改被列为后续方向，当前暂缓；Refine 本轮不改。

## 5. Usage 配额

**已讨论决定**

- 最新 Codex 指令要求配额扣减规则保持不变；本轮不调整 Usage / Quota、Pricing。

**待验证 / 未提供**

- Remaining 的实际计算、配额额度、扣减时机、失败回滚、免费/付费规则及实现位置都没有资料，无法总结当前行为或确认其正确性。

## 6. Side Panel / Library / History 设计

**已讨论决定**

- Improve 页面以 Pretty Prompt 侧边栏为布局参考，需适应窄宽度。
- Library、My prompts、History、Templates、公共顶部/底部工具栏列为本轮不修改范围。
- 保留历史 Style 字段和旧数据，避免清空 storage。

**待实现 / 待验证 / 未提供**

- 对话没有提供 Side Panel 路由/组件现状，也没有 Library、History 的交互、数据模型、搜索/保存/编辑/删除或跨页面行为细节。
- “不修改”是范围约束，不代表相关功能已完成或验收通过。

## 7. 已完成事项

**可确认完成**

- 已完成产品讨论并形成最新 Improve 简化方案及给 Codex 的实施指令文本。
- 已明确最终方向：只保留 Prompt Type 用户选择；Style 相关策略可内部吸收。

**不可确认完成**

- 对话没有代码变更、构建、测试、浏览器验收或发布证据，因此不能把上述方案写成已经落地。

## 8. 未验证事项

- 竞品六种类型与当前 UI 行为是否一致。
- Style UI 是否已移除、设置是否仍从存储读取、生成服务端是否仍套用旧 Style。
- 不同 Prompt Type 是否触发对应真实策略；对话中特别要求区分真实 DeepSeek 返回与预期示例。
- Improve / Retry / Apply、历史兼容、配额扣减及窄侧栏布局。
- 现有 benchmark、自动化测试、Extension build、Website build 的结果。
- API 向后兼容以及旧版本扩展是否受影响。

## 9. 当前最新决策

以最后一条助手回复的方案为准：参照 Pretty Prompt 简化 Improve；只展示 Prompt Type 六分类与 Remaining；移除 Style 和 Advanced options；后台由 DeepSeek 按 Prompt Type 与原始意图自适应；保留旧数据但不把旧 Style 当作新版偏好。暂不修改 Refine、Library、My prompts、History、Templates、Usage / Quota、Pricing、Provider 和 local fallback 等范围。

## 10. 下一步

1. 获取 PromptPro 仓库/源码，盘点现状、调用链、API contract、存储与测试资产。
2. 按最新决策实现 Improve UI 与生成策略，保留旧数据/API 兼容，并确认 Retry 等入口一致。
3. 用现有 benchmark 验证六类策略，区分真实模型结果和示例；验证历史兼容、配额不变及窄侧栏布局。
4. 运行项目已有测试及 Extension / Website 构建，整理修改文件、结果和剩余风险；对话原指令明确要求不自动 commit、push 或部署。

## 11. 证据边界

- 引用对话可读 4 轮，没有更早页；其中最早一轮含两张用户图片，但系统只提供附件名称，不含图片内容。
- 项目代码与其他需求资料未在当前工作区提供。
- 本文件把“讨论决定”“待实现”“待验证”分开记录；凡无实现证据的内容均未标为已完成。
