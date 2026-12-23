# PromptPro 当前版本测试用例设计

> 状态：设计完成，未执行。依据 2026-11-05 工作区代码与文档；范围为 Chrome 扩展及其优化 API，不包含官网营销页面的常规验收。采用 testcase-generator（需求驱动 + 代码辅助）格式。现有 `website/test-cases/local-changes-regression.md` 是另一组官网局部回归用例，不在本文件内重复。

## 测试基线与准备

- 扩展：`src/manifest.ts` v1.1.0，Chrome 114+，从通过构建的 `dist-new/` 加载。使用独立 Chrome Profile，备份或清空该 Profile 的扩展本地数据。
- API：使用受控测试环境或 mock；需要观察请求体、响应、超时和网络断开。不要用真实敏感提示词。服务端用例需设置测试用 `PROMPTPRO_ALLOWED_ORIGINS` 和测试 Provider；不要向生产 DeepSeek 发送测试数据。
- 平台：优先在 ChatGPT 验证完整优化闭环，再在 Claude、Gemini、DeepSeek、豆包及通用适配站点验证输入框读写。每个平台记录 URL、浏览器版本、输入框 DOM 类型、控制台和扩展 service worker 错误。
- 数据：`D-ZH`＝“帮我写一封请假邮件”，`D-EN`＝“Write a short leave request email”；`D-EMPTY`＝空串/空白字符；`D-CHANGED`＝优化过程中用户改写的文本；`D-LONG`＝12000 与 12001 个字符。测试完成恢复本地存储快照。
- 优先级：P0 为主流程、数据和隐私；P1 为重要功能与异常；P2 为兼容与展示。期望中的“请求”“写入”均需用 Network、DOM/事件监听或 `chrome.storage.local` 观察，不以提示文案代替成功判定。

## 需求与实现追溯

| 需求组 | 当前实现依据 | 文档依据 | 用例 |
|---|---|---|---|
| R-OPT 优化与结果确认 | `src/content/index.ts`、`preview.ts`、`improve-flow.ts`、`platforms/base.ts` | `docs/P0-04_PRETTY_PROMPT_UI_FLOW.md`、`docs/PRD.md` F1 | TC-01–09 |
| R-AI 请求、回退与隐私 | `src/services/*`、`src/background/index.ts`、`website/src/app/api/optimize/route.ts`、`website/src/lib/ai-optimization.ts` | `docs/P0-03_AI_OPTIMIZATION_ENGINE.md`、`docs/P0-03A_DEEPSEEK_PROVIDER.md`、`public/privacy_zh.html`、`public/privacy_en.html` | TC-10–15、TC-29–31 |
| R-QUOTA 使用额度 | `src/shared/constants.ts`、`src/shared/storage.ts`、`src/content/index.ts` | `docs/PRD.md`、`docs/P0-04_PRETTY_PROMPT_UI_FLOW.md` | TC-16–18 |
| R-TPL 模板库 | `src/shared/templates/`、`src/popup/App.tsx`、`src/popup/components/TemplateLibrary.tsx`、`PromptVariableForm.tsx`、`src/background/index.ts` | `docs/PRD.md` F2/F4 | TC-19–23 |
| R-ASSET 个人资产与存储 | `src/popup/components/PersonalAssets.tsx`、`src/shared/storage.ts`、`src/background/index.ts` | `public/privacy_zh.html`、`public/privacy_en.html` | TC-24–26 |
| R-PLAT 平台、权限和语言 | `src/manifest.ts`、`src/content/platform-detector.ts`、`src/content/platforms/`、`src/shared/storage.ts` | `docs/PRD.md` F3–F5、隐私页 | TC-27–28、TC-32 |

## 结构化用例

每条用例均列出模块、类型、前置条件、数据、操作、预期和追溯。可自动化表示适合 mock/DOM/存储断言；“Chrome”表示仍需真实浏览器验收。

| ID / 优先级 / 类型 | 模块与场景 | 前置条件、数据与步骤 | 可观察预期 | 追溯 / 执行方式 |
|---|---|---|---|---|
| TC-01 / P0 / 正向 | 优化：中文草稿 | ChatGPT 输入框就绪，额度剩余≥1，测试 API 返回有效中文结果。输入 D-ZH，点 Improve，等待结果。 | 只发送一次 `PROMPTPRO_AI_OPTIMIZE`；结果面板显示原文与改写文本；原输入在确认前保持 D-ZH；没有自动发送站点消息。 | R-OPT、R-AI；`index.ts`、`preview.ts`；Chrome+mock |
| TC-02 / P0 / 正向 | 优化：英文草稿 | 同 TC-01，输入 D-EN，API 返回英文结果。 | 请求包含 `originalText`、`locale`、`style`、`platform`；预览为英文结果，确认前输入未变，未触发站点发送。 | R-OPT、R-AI；`index.ts`、`ai-optimization-engine.ts`；Chrome+mock |
| TC-03 / P0 / 边界 | 空输入与空白输入 | 分别用空串和仅空格/换行；观察按钮并尝试点击。 | Improve 不发出 API 请求、不扣额度、不写入历史；入口按代码的禁用/空输入状态展示。 | R-OPT；`index.ts`、`improve-flow.ts`；Chrome |
| TC-04 / P0 / 状态 | 确认使用优化结果 | TC-01 预览已显示；点击 Use Improved Prompt。 | 输入框文本等于选中版本文本，宿主受控输入状态同步；面板关闭，新增一条本地优化历史；无自动发送。 | R-OPT；`preview.ts`、`platforms/base.ts`、`storage.ts`；Chrome |
| TC-05 / P0 / 状态 | 保留原文/关闭/Escape | TC-01 预览已显示；分别用 Keep Original、关闭按钮、Escape 重复测试。 | 每次面板关闭且焦点恢复；原输入不变；不新增优化历史。已完成的真实 AI 请求若已计费，额度行为按 TC-16 核对。 | R-OPT、R-QUOTA；`preview.ts`、`index.ts`；Chrome |
| TC-06 / P0 / 负向 | 生成后输入被用户改写 | 发起优化后、点击 Use 前，将输入改为 D-CHANGED；再点 Use。 | 不覆盖 D-CHANGED；面板保留结果并显示“输入已变化”类错误；不记录已应用历史。 | R-OPT；`platforms/base.ts`、`input-foundation.ts`、`preview.ts`；Chrome |
| TC-07 / P0 / 负向 | 输入节点/路由变化 | ChatGPT 发起优化后切换对话或让 composer 重挂载，再点 Use。 | 替换被拒绝；新输入不被旧结果覆盖；结果面板仍可关闭/重试；无自动发送。 | R-OPT；`lifecycle.ts`、`platforms/base.ts`；Chrome |
| TC-08 / P1 / 状态 | Retry 失败后保留上版 | 先生成成功结果；将下一次 API 响应设置为不可回退错误；点 Retry。 | 旧成功版本仍可查看/使用；显示可读错误；不把失败文本写回输入框或历史。 | R-OPT；`preview.ts`、`improve-flow.ts`；mock+Chrome |
| TC-09 / P1 / 状态 | Retry 成功与版本选择 | 先成功一次，再用另一风格 Retry 返回第二版；切换版本并点击 Use。 | 新版加入版本列表；所选版本写回输入框；风格与历史记录对应本次选择；Retry 中按钮不可重复触发。 | R-OPT；`preview.ts`、`index.ts`；Chrome+mock |
| TC-10 / P0 / 契约 | AI 请求最小数据 | 使用带哨兵值的 D-ZH；同时在页面其他 DOM、cookie、本地模板和历史中放不同哨兵。主动优化，检查扩展到 PromptPro API 的请求体和日志。 | 请求体仅含当前 `originalText`、`locale`、`style`、`platform`；无 DOM、cookie、其他对话、模板/历史、Provider key；扩展日志不包含提示词正文。 | R-AI；`ai-optimization-engine.ts`、`promptpro-api-client.ts`、隐私页；mock+Chrome |
| TC-11 / P0 / 回退 | 网络/服务/超时/畸形响应 | 对四类故障分别 mock：连接失败、5xx、超时、200 但结构不合法；从非空输入触发优化。 | 各故障进入本地规则回退；预览明确标识回退；不因回退扣 AI 次数；原输入在确认前不变；本地规则若也失败则显示错误。 | R-AI；`optimization-service.ts`、`preview.ts`；单元+Chrome |
| TC-12 / P1 / 负向 | 不允许回退的错误 | API 返回 `invalid-input` 或额度耗尽；另测引擎抛出未知错误。 | 不将这些错误静默换成本地结果；显示相应错误/额度状态；不覆盖输入。 | R-AI；`optimization-service.ts`、`index.ts`；单元+Chrome |
| TC-13 / P1 / 契约 | AI 响应校验 | 模拟 `improvedText` 空/非字符串、`detectedLanguage` 非 zh/en、`detectedType` 空、warnings 非字符串数组、metadata 非对象。 | 每种无效响应被识别为 `malformed-response`，按 TC-11 回退并标识；不显示未经校验的内容。 | R-AI；`ai-optimization-engine.ts`；单元 |
| TC-14 / P0 / 安全 | API Origin 与 CORS | 测试服务配置一个允许的扩展 Origin；用该 Origin、未知 Origin、无 Origin 分别发送 OPTIONS/POST。 | 允许项按接口契约返回 CORS 和响应；未知/无 Origin 返回 403，不生成优化内容；响应不反射任意 Origin。 | R-AI；`website/src/app/api/optimize/route.ts`；接口测试 |
| TC-15 / P1 / 边界 | API 长度与字段校验 | 允许 Origin 下提交空文本、12000 字符、12001 字符、非法 locale/style，以及空或超过 64 字符的 platform。 | 无效输入为 400 `invalid-input`；12000 字符可进入正常处理路径；失败请求不调用 Provider。 | R-AI；`website/src/lib/ai-optimization.ts`；接口测试 |
| TC-16 / P0 / 边界 | 5 次/7 天滚动额度 | 清空扩展数据，mock 连续成功 AI 结果，依次发起 5 次；再尝试第 6 次。每次检查本地 `settings` 与 UI。 | 5 次成功 AI 结果后 `remaining` 从 5 到 0；第 6 次显示额度状态，不发 AI 请求；重开 Popup 后数据一致。 | R-QUOTA；`constants.ts`、`storage.ts`、`index.ts`；单元+Chrome |
| TC-17 / P0 / 状态 | 回退、取消、Retry 的计数时点 | 分别执行本地回退、成功 AI 后取消、成功 AI 后 Retry 成功。 | 回退不计 AI 次数；初次 AI 成功即计一次，即使用户取消；成功 AI Retry 再计一次。记录实际表现并与产品口径复核。 | R-QUOTA；`index.ts`、`preview.ts`；Chrome+mock |
| TC-18 / P1 / 边界 | 额度到期与脏值迁移 | 注入 `freeAiImproveUsed` 为负数/小数/大于5/非数值；另设 `freeAiImproveResetAt` 为过期时间，调用额度读取。 | 已用次数规范化到 0–5；过期后重置为 0 并推进下次重置时间；显示剩余值不为负。 | R-QUOTA；`storage.ts`；单元 |
| TC-19 / P1 / 正向 | 8 分类与双语模板 | 打开 Popup，逐一切换 8 类与中英语言；抽检各类别的标题、描述、标签、prompt。 | 分类仅显示对应模板；双语字段切换正确；模板数按当前数据实际统计并记录，不以旧 PRD 的 62 条作为当前通过标准。 | R-TPL、R-PLAT；`App.tsx`、`templates/`；Chrome+静态校验 |
| TC-20 / P1 / 等价类 | 搜索、清空和无结果 | 分别搜索中文标题、英文描述、标签、短英文词、无匹配词；切换分类并清空。 | 结果符合代码的模糊搜索与全局/分类范围；无结果提示对应语言；清空后恢复分类列表。 | R-TPL；`App.tsx`、`TemplateLibrary.tsx`；Chrome |
| TC-21 / P0 / 正向 | 模板插入与复制 | 在支持站点，选择无变量模板，先 Insert 后 Copy；监听输入事件和剪贴板。 | Insert 将对应语言 prompt 写入活动输入框，宿主能继续编辑；Copy 内容与模板正文一致；两者均不自动发送。 | R-TPL；`TemplateLibrary.tsx`、`background/index.ts`；Chrome |
| TC-22 / P0 / 负向 | 非支持页插入 | 将活动 tab 切到普通网页或 `chrome://` 页，点击模板 Insert。 | 文本复制到剪贴板，显示“已复制/打开 AI 页面”类反馈；普通页面未被写入；无权限错误不会使 Popup 崩溃。 | R-TPL；`TemplateLibrary.tsx`；Chrome |
| TC-23 / P1 / 边界 | 模板变量必填与替换 | 选择带 `{topic}` 等变量模板；留空提交、只填空格、完整填值，分别测 Insert 和 Copy。 | 前两种阻止提交并显示必填错误；完整填写后的预览与插入/复制正文均替换对应占位符；取消不产生写入。 | R-TPL；`PromptVariableForm.tsx`；Chrome |
| TC-24 / P1 / 边界 | 个人模板 10 条上限与版本 | 创建 10 条有效模板，试建第 11 条；编辑已有模板 prompt 两次，查看历史。 | 新增第 11 条被拒绝且已有模板保留；编辑同 ID 更新而不重复；历史按最近修改记录，最多保留 20 版。 | R-ASSET；`PersonalAssets.tsx`、`storage.ts`；Chrome+单元 |
| TC-25 / P1 / 数据 | 个人模板导入、导出、筛选 | 用合法 JSON、合法 MD、损坏 JSON、超 10 条、重复 ID 数据导入；检查 JSON/MD 导出与收藏/最近/搜索。 | 有效项按当前实现合并并截为 10 条；无效格式提示失败且原数据不丢；导出可再导入；收藏、最近、搜索只显示匹配项。对“部分无效项是否应报错”见待确认项。 | R-ASSET；`PersonalAssets.tsx`；Chrome |
| TC-26 / P1 / 数据 | 右键保存草稿与优化历史上限 | 在网页选中文本触发右键菜单，再打开 Popup；另生成并确认 51 条优化结果（可用存储层测试替代重复 UI 操作）。 | 选中文本作为本地个人模板草稿，保存前可编辑；优化历史只保留最新 50 条，且仅用户确认应用的结果被记录。 | R-ASSET；`background/index.ts`、`App.tsx`、`storage.ts`；Chrome+单元 |
| TC-27 / P0 / 兼容 | 平台输入框读写矩阵 | 分别打开 ChatGPT、Claude、Gemini、DeepSeek、豆包，以及 Perplexity/Copilot/Grok/AI Studio/Cursor/v0/Lovable 中可用站点；输入 D-ZH，执行模板插入与优化确认。 | 每个支持站点检测到正确输入框；文本和受控组件状态一致；按钮定位不遮挡发送区；不调用站点发送动作。若站点 DOM 已变化，逐站记录失败与选择器证据。 | R-PLAT；`manifest.ts`、`platform-detector.ts`、`platforms/`；Chrome |
| TC-28 / P1 / 数据 | 语言和风格持久化/迁移 | 首次安装分别模拟中文/英文浏览器语言；手动切换语言、选择六种风格并重开 Popup；注入旧 `chrome.storage.sync.settings` 与旧风格名。 | 首次语言取浏览器语言；手动选择优先且存于 local；六种风格持久化；旧设置迁移至 local，旧风格名按 `storage.ts` 归一。 | R-PLAT、R-ASSET；`storage.ts`、`App.tsx`；Chrome+单元 |
| TC-29 / P0 / 隐私 | 仅主动优化发生远端请求 | 记录扩展发起的网络请求；浏览模板、搜索、填变量、保存个人模板、查看历史、切换设置，再主动点优化。 | 前述本地操作不向 PromptPro API/DeepSeek 发送数据；只有主动 AI 优化发出含当前 prompt 的请求。 | R-AI；`src/services/`、隐私页；Chrome Network |
| TC-30 / P1 / 隐私 | 错误与日志不泄露正文 | 请求中使用唯一哨兵文本；分别触发成功、网络失败、API 错误，查看扩展控制台、service worker 日志与可控服务端日志。 | 扩展日志仅含元数据/错误类别，不输出完整提示词、模板、cookie、key；服务端日志按当前隐私说明不记录正文。 | R-AI；`promptpro-api-client.ts`、`optimization-service.ts`、隐私页；Chrome+服务端日志 |
| TC-31 / P1 / 契约 | 服务端响应与 Provider 失败 | 允许 Origin 下 mock DeepSeek 成功、超时、非 2xx、非 JSON/无有效文本。 | 成功返回 `ok:true` 和非空结果字段；失败返回规范 `ok:false`、错误码/HTTP 状态；不返回 Provider key 或原始敏感上游响应。 | R-AI；`route.ts`、`website/src/lib/ai-optimization.ts`；接口测试 |
| TC-32 / P1 / 权限 | Manifest 与注入边界 | 检查构建后 manifest，并访问支持站点、普通 HTTPS 站点及 `chrome://`；仅在用户点击相关操作时观察脚本注入与网络。 | MV3 权限/站点与源码一致；普通站点没有 content script 浮动入口；扩展不会自动提交提示词；中英文隐私页可从设置打开。 | R-PLAT、R-AI；`manifest.ts`、`SettingsPanel.tsx`；静态+Chrome |

## 待确认项与已识别冲突

1. **“TestKit”工具身份**：当前环境没有名为 TestKit 的工具或仓库配置。本文件使用可用的 testcase-generator 结构化格式；若 TestKit 指特定系统/导入格式，需要其地址或样例后转换。
2. **产品说明冲突**：`docs/PRD.md`、`docs/ARCHITECTURE.md` 和设置页仍有“完全本地/无后端”口径；当前 `src/services/optimization-service.ts` 默认走 PromptPro API，隐私页和 P0-03/P0-03A 文档已说明远端处理。TC-10、TC-29、TC-30 按当前代码和隐私页设预期，旧口径需要产品决定并更新。
3. **额度冲突**：PRD/设置页写每日 10 次，`src/shared/constants.ts` 与 `storage.ts` 实际是滚动 7 天 5 次 AI 优化；TC-16–18 按当前代码设预期。成功生成后取消仍消耗次数，需确认产品是否接受此计费时点。
4. **模板与平台数量**：PRD 写 62 个模板，README 写 66；当前 `src/shared/templates/` 中有 66 条 `id` 定义，执行时还应检查 ID 唯一性和双语字段完整性。旧文档称 5 个平台，当前 Manifest/适配器包含 12 个平台及别名域名。
5. **插入成功反馈**：Popup 在发送 `INSERT_TEMPLATE` 后即显示“已插入”，后台/内容脚本失败没有向 Popup 回传结果；TC-21、TC-27 应以实际输入框内容判定，不能只看状态标签。
6. **真实环境门槛**：这些是设计用例，不代表 Chrome、PromptPro API 或 DeepSeek 已通过。站点 DOM 与生产 API 状态会变化；执行时保存时间、版本和证据。

## 质量自检

- 32 条用例覆盖主流程、异常/边界、额度状态、存储迁移、双语、平台与隐私；每条含前置条件、数据、操作、可观察预期、优先级、类型和来源。
- 正常、取消、重试失败、输入变化、路由重挂载、网络/服务失败、额度耗尽与无权限页面均有独立预期；没有把代码当前行为伪装成已确认产品要求。
- 设计未修改源代码或生成目录，未执行测试，故没有构建/浏览器通过结论。
