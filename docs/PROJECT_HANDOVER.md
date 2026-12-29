# PromptPro 项目交接说明

状态：交接基线（随代码变更更新）  
基线日期：2026-12-29（Asia/Shanghai）  
仓库：`E:\susm-program\PromptPro`

> 本文记录本次检查时的分支和工作区状态。交接人开始工作前应重新运行 Git 状态检查；文档中的状态不是永久事实。源码实现、测试证据、线上部署和产品规划必须分开判断。

## 1. 一页摘要

PromptPro 是一个 Chrome Manifest V3 扩展和 Next.js 官网/API 项目。扩展使用 Vite、CRXJS、React、TypeScript；侧边栏提供提示词优化、双语模板和个人资产相关流程，部分数据存放在 `chrome.storage.local`。优化请求会调用 PromptPro API，具体字段和数据边界以隐私页面及[系统数据流与信任边界](SYSTEM_DATA_FLOW_AND_TRUST_BOUNDARIES.md)为准。

当前仓库已经有侧边栏、Prompt Type、模板/个人资产、反馈 API 客户端和官网页面的实现，但代码存在不等于当前线上部署、真实 Chrome 验收或外部服务状态已确认。账号、PayPal 结账和正式付费权益尚未实现；付费文档是规划/讨论材料。

## 2. 本次交接时的仓库状态

- 当前分支：`sandbox`
- 当前 HEAD：`4353957 feat: improve My Prompts workflows and limits`
- 上游：`origin/sandbox`；当时本地分支领先 1 个提交
- 最近相关提交还包括个人资产工作流、产品/发布文档、改版需求和 Prompt Type 体验更新。以 Git log 和实际 diff 为准，不据提交标题推断验收状态。
- 工作区：`docs/README.md` 有修改；`docs/ENGINEERING_RETROSPECTIVE_SOP.md` 为本次新增；仓库根目录有未跟踪的 `备份/`。
- 接手前先运行 `git status --short --branch` 与 `git diff --stat`。`备份/` 是已有未跟踪内容，不要删除、移动、重置或顺手纳入提交；先向交接方确认归属和用途。
- 本文自身也是新建的交接文档。提交前由接手人确认是否应与 SOP 一起提交；不要把无关工作区内容一并提交。

## 3. 目录地图

| 路径 | 内容 | 接手提示 |
|---|---|---|
| `src/manifest.ts` | 扩展 Manifest、权限、host matches、入口和脚本 | 权限与站点范围修改需同步评估隐私和手工验收 |
| `src/content/` | 页面脚本、优化流程、输入检测、浮动入口和平台 adapters | DOM/事件易受目标站点更新影响，代码和真实页面都要核对 |
| `src/popup/` | 扩展侧边栏 UI、模板和 My Prompts/个人资产界面 | 文案要中英一致；涉及存储/插入要覆盖完整旅程 |
| `src/background/` | service worker、右键菜单和跨上下文消息 | 只保留确实需要后台权限的行为 |
| `src/shared/` | 类型、常量、storage、i18n 和模板 | 共用业务优先放这里，避免 popup/content 各自维护副本 |
| `public/` | 扩展静态资源、`_locales`、中英文隐私页 | 权限/数据行为变化时必须复核两种语言 |
| `website/` | Next.js 官网和 API | 官网文案需匹配扩展当前能力；本地源码不证明生产部署 |
| `docs/` | 需求、架构、验收、QA、历史与运维文档 | 从 [docs/README.md](README.md) 开始，并看每份材料的状态标签 |
| `tests/`、`scripts/` | Node 测试、构建扫描与基准脚本 | 脚本目标各自独立，按项目约定运行 |
| `dist-dev/` | 唯一日常 Chrome 测试扩展目录 | 只用 `npm run build:dev` 更新并复用此目录 |
| `dist-release/` | 正式发布候选构建目录 | 只用于发布检查/打包，不作日常浏览器测试 |
| `dist/`、`dist-1.1.0/`、`dist-new/` | 历史产物 | 不当源码改、不加载验收、不用来修复源代码 |

## 4. 本地环境与常用命令

### 环境

- Node.js：README 标注 ≥18
- npm：README 标注 ≥9
- Chrome：README 标注 ≥114
- 包管理器：npm；依赖变更后同步 `package-lock.json`

### 常用操作

```powershell
npm install
npm run dev
npm run build:dev
npm run build
npm run preview
npm run test:p0
```

- 日常开发与 Chrome 验收：`npm run build:dev`，产物固定写入 `dist-dev/`，并执行 TypeScript 检查、Vite 构建、构建标记和敏感信息扫描。
- Chrome 只加载项目根目录的 `dist-dev/`；重建后在 `chrome://extensions/` 点击已加载扩展的刷新。
- `npm run build` 是正式候选构建，输出到 `dist-release/`；只有准备发布候选时使用。
- `npm run test:p0` 是已配置的 Node 原生 P0 测试入口。改代码后按 `AGENTS.md` 完成对应构建；不要把测试脚本存在等同于覆盖充分。
- 基准脚本：`benchmark:p0-03`、`benchmark:prompt-type`、`benchmark:structured`，需要时按目标单独运行。
- 没有额外 lint/format npm script，不要声称已运行或自行假设它存在。

## 5. 当前能力与边界

### 源码方向/已存在实现

- 扩展是侧边栏式流程，可提交提示词优化并查看结果。
- 有 Prompt Type、双语模板及 My Prompts/个人资产相关流程。
- 支持站点和平台 adapters 配置于源码；平台兼容状态要看真实 Chrome 证据，不能只看 manifest 或 selector。
- 官网有产品、帮助、定价等页面；源码里也有反馈 API 客户端。
- 分析/埋点相关实现和文档存在，但本地代码不能证明线上 token、部署或事件接收正常。

### 尚未实现或仍待确认

- PayPal 付款闭环、账号/购买身份关联、权益领取/恢复和正式服务端 entitlement。
- Pro 权益细节、AI 用量上限、退款/争议策略、购买后激活计时规则等产品决策。
- 某些平台/生产环境/真实设备验收状态。需要按当前版本补证据，不把历史验收材料直接当本版本结论。

付费需求和套餐、静态原型、路线图、旧 PRD/架构文档均需按导航里的状态阅读。不要对外承诺讨论稿中的内容。

## 6. 推荐阅读顺序

1. [仓库协作规则](../AGENTS.md)：目录边界、构建、隐私/权限、验收要求。
2. [文档导航](README.md)：区分当前材料、讨论稿和历史文档。
3. [产品现状与规划基线](PRODUCT_REBASELINE_AND_ROADMAP_DRAFT.md)：当前实现事实与建议规划。
4. [架构文档](ARCHITECTURE.md) 和 [数据流与信任边界](SYSTEM_DATA_FLOW_AND_TRUST_BOUNDARIES.md)：理解运行链路和隐私边界；旧架构内容需与源码核对。
5. [问题复盘与标准处理 SOP](ENGINEERING_RETROSPECTIVE_SOP.md)：统一问题处理与记录方式。
6. [版本验收矩阵](RELEASE_ACCEPTANCE_MATRIX.md)：新版本/发布的验收模板。
7. 对应功能的 CHANGELOG、阶段验收、官网 QA 和代码实现。

## 7. 接手后的第一小时

1. 查看 `git status --short --branch`、`git log -8 --oneline --decorate`、`git diff --stat`；保护现有修改和未跟踪文件。
2. 确认你实际负责的目标（缺陷、功能、发布或文档），明确所需环境/目标版本，不从历史计划自动推断授权范围。
3. 从 `docs/README.md` 进入相关文档，再核对源码实现；需要判断线上状态时单独检查对应部署/生产证据。
4. 本机依赖不完整时运行 `npm install`，不要并行启动多个安装过程；不要直接修改 `node_modules/`。
5. 修改前写下预期行为、受影响平台/页面、异常路径和要保存的验收证据。
6. 代码修改后遵循 `AGENTS.md` 构建和 Chrome 验收规则；文档修改做 diff 检查即可，不用无关构建掩盖问题。
7. 交付时写明改动、验证命令/操作、真实环境、结果和未覆盖项；不要把“构建成功”写成“端到端通过”。

## 8. 工作约定与高风险点

- 只修改源文件；不要手工改 `dist*` 生成物或把它们纳入源码修复。
- 不扩大扩展权限/host permissions，不新增提示词数据远端传输、账号、遥测或后台采集，除非需求明确批准且隐私披露同步完成。
- 不自动导航、自动发送或代表用户提交内容；仅在用户操作需要时注入脚本。
- 对内容脚本选择器、编辑器写入、浮动按钮和 SPA 生命周期，使用目标平台实测证据。不同站点不共享一个未经验证的“通用成功”结论。
- 模板和 UI 改动覆盖中英文；storage 改动检查兼容和旧数据迁移；API/付费改动先复核数据流、身份和失败恢复设计。
- 官网改动同步检查扩展端承诺和隐私页。测试限制、第三方阻断、未覆盖设备要原样写明。
- 未完成产品决策先登记阻塞点，不能用临时前端状态伪装已实现权益。

## 9. 交接清单

接手方确认以下内容后可标记交接完成：

- [ ] 已检查当前分支、commit、工作区差异及未跟踪文件归属。
- [ ] 已确认本次负责目标、范围和目标版本/环境。
- [ ] 已阅读相关现状文档，并区分源码实现、产品规划和真实线上状态。
- [ ] 已确认本机 Node/npm/Chrome 与依赖可用；如果不可用，记录阻塞原因。
- [ ] 已确认本次变更的构建、Chrome/网站验收路径和证据位置。
- [ ] 已接收尚未解决问题、待决策事项、发布风险及联系人/服务访问方式（敏感凭证通过安全渠道单独交接，不写入此文档）。
- [ ] 交付记录列出已完成、未完成、验证结果和下一步负责人。

## 10. 接手待办（以当前证据重新核实）

| 优先级 | 事项 | 开始前先核实 |
|---|---|---|
| P0 | 确认 `sandbox` 比 `origin/sandbox` 多出的提交及本地文档/备份内容归属 | 当前分支和 remote 是否变化；哪些内容应提交、保留或由原作者处理 |
| P0 | 明确近期目标是继续改版、修缺陷还是准备发布 | 当前批准的范围、产品决策和目标 commit |
| P1 | 对当前扩展侧边栏和 My Prompts 流程执行版本化 Chrome 验收 | `dist-dev/` 构建、受支持平台、语言、空/边界/失败路径 |
| P1 | 复核官网当前线上部署与源码 commit 对应关系 | 正式 URL、部署记录、API 可用性和生产冒烟证据 |
| P1 | 付费前置决策继续保持显式待确认 | 身份/恢复、权益和用量、退款争议、隐私与服务端权威规则 |
| P2 | 清理或统一历史文档的过期产品定位 | 先确认哪些文档还对外/对内生效，再小范围更新并标注历史状态 |

本表是交接时的检查建议，不表示事项已分配、已批准或已开始执行。最新状态以 issue、当前分支与验收证据为准。

## 11. 关键入口

- [问题复盘与标准 SOP](ENGINEERING_RETROSPECTIVE_SOP.md)
- [版本发布验收矩阵](RELEASE_ACCEPTANCE_MATRIX.md)
- [支付运维草案](PAYMENTS_OPERATIONS_RUNBOOK.md)：未实现支付流程的规划材料，不是可执行生产手册。
- [变更日志](CHANGELOG.md)
- [根目录 README](../README.md)
