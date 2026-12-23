# 测试点：PromptPro v1.1 核心功能

## 概述
依据 canonical revision 1 设计最小充分测试点。Q-001–004 的未确认数字、清单及 AI 质量阈值不作为正式 Oracle。

## 命名字典
### 模块字典
| 模块名称 | MODULE |
|---|---|
| 优化流程 | OPT |
| 模板库 | TPL |
| 个人资产 | AST |
| 平台与隐私 | SEC |
| 优化接口 | API |

### 功能点字典
| 模块名称 | 功能点名称 | FEATURE |
|---|---|---|
| 优化流程 | 草稿优化 | DRAFT |
| 优化流程 | 结果确认 | RESULT |
| 优化流程 | 故障回退 | FALLBACK |
| 模板库 | 浏览搜索 | SEARCH |
| 模板库 | 模板插入 | INSERT |
| 模板库 | 语言切换 | LOCALE |
| 个人资产 | 本地保存 | LOCAL |
| 平台与隐私 | 站点边界 | SITES |
| 平台与隐私 | 数据边界 | DATA |
| 优化接口 | 请求契约 | CONTRACT |

### 优化流程模块
#### 草稿优化功能
##### 功能验证点 (Functional)
- TP_OPT_DRAFT_001: 非空中英文草稿主动优化与预览
  - 验证要点: 改写建议呈现且原输入在用户确认前保持不变，不触发站点发送。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Smoke
  - 关联需求: REQ-001
##### 边界验证点 (Boundary)
- TP_OPT_DRAFT_002: 空白草稿不生成建议
  - 验证要点: 空串与仅空白字符不进入优化结果流程。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Full
  - 关联需求: REQ-001

#### 结果确认功能
##### 功能验证点 (Functional)
- TP_OPT_RESULT_001: 使用结果与保留原文
  - 验证要点: 使用结果才替换输入；保留/关闭不替换。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Smoke
  - 关联需求: REQ-002
##### 异常验证点 (Exception)
- TP_OPT_RESULT_002: 原输入变化或失效时安全恢复
  - 验证要点: 已变化或失效的输入不被旧结果覆盖，结果仍可恢复或关闭。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Full
  - 关联需求: REQ-002
- TP_OPT_RESULT_003: 重试失败保留成功版本
  - 验证要点: 后续重试失败不丢弃先前成功结果。
  - 优先级: P2
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Full
  - 关联需求: REQ-002

#### 故障回退功能
##### 异常验证点 (Exception)
- TP_OPT_FALLBACK_001: AI 故障时受控本地回退
  - 验证要点: 网络、超时、服务和格式故障有明确回退标识；双重失败有错误反馈。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Full
  - 关联需求: REQ-003

### 模板库模块
#### 浏览搜索功能
##### 功能验证点 (Functional)
- TP_TPL_SEARCH_001: 八类模板与双语搜索
  - 验证要点: 分类与标题、描述、标签搜索返回匹配模板，双语字段对应当前语言。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Smoke
  - 关联需求: REQ-005
##### 边界验证点 (Boundary)
- TP_TPL_SEARCH_002: 无匹配和清空搜索
  - 验证要点: 无匹配显示空态，清空搜索恢复分类结果。
  - 优先级: P2
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Full
  - 关联需求: REQ-005

#### 模板插入功能
##### 功能验证点 (Functional)
- TP_TPL_INSERT_001: 支持站点插入与复制
  - 验证要点: 生成文本写入当前输入框或剪贴板，插入不触发站点发送。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Smoke
  - 关联需求: REQ-006
##### 边界验证点 (Boundary)
- TP_TPL_INSERT_002: 模板变量缺失与填充
  - 验证要点: 必填变量缺失阻止提交，填写完整后预览与插入/复制一致。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Full
  - 关联需求: REQ-006
##### 集成验证点 (Integration)
- TP_TPL_INSERT_003: 普通网页插入降级
  - 验证要点: 非支持页不注入正文，可通过复制供用户手动粘贴。
  - 优先级: P2
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Full
  - 关联需求: REQ-006, REQ-009

#### 语言切换功能
##### 功能验证点 (Functional)
- TP_TPL_LOCALE_001: 语言偏好持久化
  - 验证要点: 中英切换影响 UI/模板，并在重开后保持；原生 locale 有双语名称和描述。
  - 优先级: P2
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Smoke
  - 关联需求: REQ-007

### 个人资产模块
#### 本地保存功能
##### 功能验证点 (Functional)
- TP_AST_LOCAL_001: 已接受的优化结果留存
  - 验证要点: 用户应用的结果写入本地历史；仅预览或取消不形成已应用记录。
  - 优先级: P2
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Full
  - 关联需求: REQ-008
##### 边界验证点 (Boundary)
- TP_AST_LOCAL_002: 历史最近 50 条
  - 验证要点: 超过 50 条时仅保留最近的 50 条。
  - 优先级: P2
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Full
  - 关联需求: REQ-008
- TP_AST_LOCAL_003: 自定义模板在本地保存与重开可见
  - 验证要点: 用户主动保存的模板在重开 Popup 后仍可查看，不因仅浏览操作远传。
  - 优先级: P2
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Full
  - 关联需求: REQ-008

### 平台与隐私模块
#### 站点边界功能
##### 集成验证点 (Integration)
- TP_SEC_SITES_001: 受支持与普通网页的入口边界
  - 验证要点: 支持站点有页面内入口，普通网页没有；任何页面都不自动发送站点消息。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: direct
  - 回归层级: Targeted
  - 关联需求: REQ-009

#### 数据边界功能
##### 非功能性验证点 (Non-Functional)
- TP_SEC_DATA_001: 主动优化最小数据请求
  - 验证要点: 优化请求只包含当前文本、语言、风格和目标平台；本地浏览不发优化请求。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: contract
  - 回归层级: Full
  - 关联需求: REQ-004, REQ-008

### 优化接口模块
#### 请求契约功能
##### 功能验证点 (Functional)
- TP_API_CONTRACT_001: 合法来源与有效输入
  - 验证要点: 允许来源和有效文本返回含非空改写结果的结构化响应。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: contract
  - 回归层级: Smoke
  - 关联需求: REQ-010
##### 边界验证点 (Boundary)
- TP_API_CONTRACT_002: 输入长度边界
  - 验证要点: 空文本与超 12000 字符被拒绝，边界长度可进入有效处理路径。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: contract
  - 回归层级: Full
  - 关联需求: REQ-010
##### 异常验证点 (Exception)
- TP_API_CONTRACT_003: 非法来源拒绝
  - 验证要点: 不允许或缺失的 Origin 不触发优化并得到拒绝响应。
  - 优先级: P1
  - Oracle 状态: confirmed
  - Oracle 范围: contract
  - 回归层级: Full
  - 关联需求: REQ-010

<!-- testspec-context
{
  "context_schema_version": 2,
  "source_skill": "testspec-points",
  "canonical_source_policy": "prd-first",
  "evidence_sources": [
    {
      "type": "prd",
      "source_ref": "docs/PRD.md",
      "authority": "canonical",
      "scope": [
        "product-behavior"
      ]
    },
    {
      "type": "prd",
      "source_ref": "docs/P0-04_PRETTY_PROMPT_UI_FLOW.md",
      "authority": "canonical",
      "scope": [
        "optimization-ui"
      ]
    },
    {
      "type": "prd",
      "source_ref": "docs/P0-03_AI_OPTIMIZATION_ENGINE.md",
      "authority": "canonical",
      "scope": [
        "optimization-contract"
      ]
    },
    {
      "type": "prd",
      "source_ref": "public/privacy_zh.html",
      "authority": "canonical",
      "scope": [
        "privacy"
      ]
    }
  ],
  "questions": [
    {
      "id": "Q-001",
      "kind": "decision",
      "status": "open",
      "question": "当前默认优化模式及回退口径是什么？",
      "depends_on": [],
      "blocks_stages": [],
      "affects": [
        "RISK-001"
      ],
      "source": "docs/PRD.md F1 vs docs/P0-03_AI_OPTIMIZATION_ENGINE.md",
      "recommendation": {
        "value": "以近期 AI 方案和隐私页为发布口径",
        "status": "proposed"
      },
      "resolution": null
    },
    {
      "id": "Q-002",
      "kind": "decision",
      "status": "open",
      "question": "免费额度的次数、周期和扣减时点是什么？",
      "depends_on": [],
      "blocks_stages": [],
      "affects": [
        "RISK-002"
      ],
      "source": "docs/PRD.md F1 vs src/shared/constants.ts",
      "recommendation": {
        "value": "先确认当前发布规则",
        "status": "proposed"
      },
      "resolution": null
    },
    {
      "id": "Q-003",
      "kind": "decision",
      "status": "open",
      "question": "发布版模板与平台清单是什么？",
      "depends_on": [],
      "blocks_stages": [],
      "affects": [
        "RISK-003"
      ],
      "source": "docs/PRD.md F2/F3 vs README.md",
      "recommendation": {
        "value": "冻结发布清单后全量覆盖",
        "status": "proposed"
      },
      "resolution": null
    },
    {
      "id": "Q-004",
      "kind": "decision",
      "status": "open",
      "question": "AI 改写效果如何验收？",
      "depends_on": [],
      "blocks_stages": [],
      "affects": [
        "RISK-004"
      ],
      "source": "docs/PRD.md F1",
      "recommendation": {
        "value": "提供样本集、人工评分规则和阈值",
        "status": "proposed"
      },
      "resolution": null
    }
  ],
  "strategy_requirement": {
    "status": "required",
    "reasons": [
      "cross-component",
      "multiple-environments",
      "multiple-oracles"
    ]
  },
  "source_revision": {
    "version": 1,
    "summary": "Core extension acceptance subset from PRD and later product design documents; disputed rules excluded",
    "updated_by_skill": "testspec-new"
  },
  "material_quality": "medium",
  "stale_downstream_artifacts": [],
  "coverage_estimate": "20/20 TP across 10/10 current REQ; disputed rules excluded",
  "risks_identified": [
    "RISK-001",
    "RISK-002",
    "RISK-003",
    "RISK-004",
    "RISK-005"
  ],
  "regression_tiers": {
    "smoke": [
      "TP_OPT_DRAFT_001",
      "TP_OPT_RESULT_001",
      "TP_TPL_SEARCH_001",
      "TP_TPL_INSERT_001",
      "TP_TPL_LOCALE_001",
      "TP_API_CONTRACT_001"
    ],
    "full": [
      "TP_OPT_DRAFT_002",
      "TP_OPT_RESULT_002",
      "TP_OPT_RESULT_003",
      "TP_OPT_FALLBACK_001",
      "TP_TPL_SEARCH_002",
      "TP_TPL_INSERT_002",
      "TP_TPL_INSERT_003",
      "TP_AST_LOCAL_001",
      "TP_AST_LOCAL_002",
      "TP_SEC_DATA_001",
      "TP_API_CONTRACT_002",
      "TP_API_CONTRACT_003",
      "TP_AST_LOCAL_003"
    ],
    "targeted": [
      "TP_SEC_SITES_001"
    ]
  },
  "testlib_reuse": {
    "trust_filter": "exclude legacy-import+unverified from facts/oracles",
    "existing_tp_ids": [],
    "new_tp_ids": [
      "TP_OPT_DRAFT_001",
      "TP_OPT_DRAFT_002",
      "TP_OPT_RESULT_001",
      "TP_OPT_RESULT_002",
      "TP_OPT_RESULT_003",
      "TP_OPT_FALLBACK_001",
      "TP_TPL_SEARCH_001",
      "TP_TPL_SEARCH_002",
      "TP_TPL_INSERT_001",
      "TP_TPL_INSERT_002",
      "TP_TPL_INSERT_003",
      "TP_TPL_LOCALE_001",
      "TP_AST_LOCAL_001",
      "TP_AST_LOCAL_002",
      "TP_SEC_SITES_001",
      "TP_SEC_DATA_001",
      "TP_API_CONTRACT_001",
      "TP_API_CONTRACT_002",
      "TP_API_CONTRACT_003",
      "TP_AST_LOCAL_003"
    ]
  }
}
-->
