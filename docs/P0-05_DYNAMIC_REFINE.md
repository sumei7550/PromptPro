# P0-05 — Dynamic Refine

## 1. 产品定义

Dynamic Refine 的目标是让 AI 先识别当前 Prompt 中真正影响结果质量的缺失信息，再由用户通过少量问题明确补充，最后生成更准确的 Prompt。核心原则是：AI 不猜，AI 问。

本阶段只包含 `Dynamic Questions → Answers → Refined Prompt`。它不是 Retry、Style、自由对话、多轮聊天或 Prompt Type 重构。

## 2. Improve 与 Refine

- Improve：不打断用户，按 minimal sufficient enhancement 原则直接优化；不得捏造需求。
- Refine：只在关键信息缺失时生成最多 3 个动态问题，将用户答案视为明确需求后再生成。
- 结果页底部自由输入不属于本阶段。

## 3. Questions contract

`POST /api/refine/questions`

请求：

```json
{
  "prompt": "当前正在处理的 Prompt",
  "locale": "zh",
  "platform": "chatgpt"
}
```

响应：

```json
{
  "ok": true,
  "result": {
    "questions": [
      {
        "id": "q1",
        "question": "...",
        "description": "...",
        "type": "single",
        "options": [{ "id": "option-1", "label": "..." }],
        "allowOther": true,
        "required": false
      }
    ],
    "metadata": { "requestId": "...", "model": "...", "durationMs": 0 }
  }
}
```

服务端和扩展会分别校验 JSON。问题上限为 3；类型仅允许 `single`、`multiple`、`text`；`text` 不允许 options，选项题必须有 options；问题和选项 ID 必须唯一。

## 4. Refine contract

`POST /api/refine`

```json
{
  "sourcePrompt": "当前 active version 的文本",
  "answers": [
    {
      "questionId": "q1",
      "question": "问题文本",
      "answer": "用户答案或字符串数组"
    }
  ],
  "locale": "zh",
  "platform": "chatgpt"
}
```

响应复用现有结果字段：`improvedText`、`detectedLanguage`、`detectedType`、`warnings`、`metadata`。扩展将其映射成现有 `OptimizationResult`，engine ID 为 `promptpro-ai-refine-v1`。

## 5. 动态问题策略与 System Prompt

Questions System Prompt 要求：

1. 只询问会显著改善结果的信息。
2. 不重复询问 Prompt 已提供的信息。
3. 通常 2–3 个，但不强行凑数，绝不超过 3 个。
4. 不创建完整需求问卷，不询问装饰性信息。
5. 选项必须清晰、可区分；不适合强制选择时提供 Other 或 Flexible。
6. 匹配 Prompt 语言，不回答用户任务，只返回 JSON。

完整常量位于 `website/src/lib/refine.ts` 的 `REFINE_QUESTIONS_SYSTEM_PROMPT`。

Refine Generation System Prompt 要求：保留原意；把答案视为明确要求；自然整合；不增加 source 和 answers 之外的事实、偏好、约束或数字；忽略被 Skip 的问题；不回答任务；只返回现有结果 JSON。

## 6. UI 流程

1. 打开 PromptPro 面板后，用户明确选择 Improve 或 Refine。
2. Refine 先显示“正在生成精修问题”。
3. 问题向导逐题展示标题、说明、option chips、Other 或文本输入。
4. 底部动态显示题号与进度条，并提供 Back、Skip、Next；最后一题显示 Submit Answers。
5. 提交后显示独立的“正在精修你的提示词”状态。
6. questions 或 refine 失败时保留弹窗并提供 Retry；生成失败时答案状态仍在内存中。
7. 键盘用户可通过原生 button/input focus 操作；Escape 只在非 loading 状态关闭。
8. 移动端将进度与操作区改为纵向，主操作保持可达。

## 7. Answers

- single：只保留一个选项；选择 Other 时清除已有单选。
- multiple：可组合多个选项及 Other 自定义内容。
- text：只提交非空文本。
- Skip：不创建 answer，不阻止继续或最终提交。
- required：默认 false；仅 required 且未回答时禁用 Next/Submit。

## 8. Version 集成

结果页的 Refine 从当前 version picker 选中的文本构造 `refineSourceText`，而不是固定读取最初 Original。成功后生成下一版本号并把旧 versions 作为只读快照继续传给现有结果 UI；Original 与所有旧版本保留。首次直接 Refine 生成 Version 1。

## 9. Quota

- 获取 questions：不扣额度。
- Submit 后的真实 Refine 请求成功：扣 1 次。
- questions 失败、Refine 失败、Skip、取消：不扣。
- remaining 为 0：content script 和 service worker 都会阻止 AI 调用并进入既有 quota 状态。
- Refine 不使用 Local Engine 猜问题或生成 fallback。

## 10. Error 与 loading

两个独立 loading 文案：`Generating refinement questions…` 与 `Refining your prompt…`。contract 校验覆盖 invalid input、超过 3 个问题、malformed JSON/字段、timeout、network/service error 和 quota exhausted。日志仅包含 endpoint、状态、requestId、耗时、问题数量和错误码，不记录 Prompt 或 answers 正文。

## 11. Tests

`tests/refine.test.ts` 覆盖：

- 两个 System Prompt 的产品边界。
- 5 条固定问题质量 benchmark。
- questions/refine 最小数据映射。
- 最多 3 题和 malformed questions 拒绝。
- single/multiple/text、Other、Skip 序列化。
- `write a story` 完整答案到结果链路。
- 复用 OptimizationResult 字段。

完整回归命令为 `npm.cmd run test:p0`。

## 12. Build 与 secret scan

- Extension：`npm.cmd run build`，内部包含 TypeScript、Vite 和 extension bundle secret scan。
- Development artifact：需要人工 Chrome 验收时运行 `npm.cmd run build:dev` 并加载 `dist-dev/`。
- Website：在进程中配置真实 `NEXT_PUBLIC_SITE_URL` 后于 `website/` 运行 `npm.cmd run build`。

DeepSeek endpoint、Authorization header 和 `DEEPSEEK_API_KEY` 仅存在于 website server 代码；extension bundle secret scan 必须保持 PASS。

## 13. Real verification

本地 contract/mock 测试不等于真实 Provider 或真实 Chrome 验证。只有在配置了服务端 `DEEPSEEK_API_KEY`、允许来源且实际发出少量请求后，才能记录真实 DeepSeek 状态；只有加载最新 `dist-dev/`、刷新 ChatGPT 并走完问题/版本/替换流程后，才能记录真实浏览器状态。

## 14. Known risks

- DeepSeek 仍可能返回语义上低质量但 schema 合法的问题，需要真实 benchmark 观察后继续调 System Prompt。
- ChatGPT DOM 或扩展加载目录错误会使 UI 看似未更新；人工验收必须确认加载的是最新 `dist-dev/`。
- 当前 quota 提交采用既有 storage 计数方式，多标签页极端并发仍沿用现有非事务性限制。
- Refine 会把用户明确答案发送到 PromptPro API 与 DeepSeek；内置和官网隐私说明已同步这一事实。

## 15. 本轮验证记录（2026-09-10）

- `npm.cmd run test:p0`：79/79 PASS。
- `npm.cmd run build`：PASS；Vite production build 与 extension bundle secret scan 均通过。
- `npm.cmd run build:dev`：PASS；最新开发产物写入 `dist-dev/`。
- `website/` 的 `npm.cmd run build`：在进程中设置 `NEXT_PUBLIC_SITE_URL=https://prompt-pro-psi.vercel.app` 后 PASS；构建路由包含 `/api/refine` 与 `/api/refine/questions`。未设置该环境变量时，既有 sitemap/robots 逻辑会在 page-data 阶段按设计失败。
- Real DeepSeek：`DEEPSEEK_API_KEY` 在当前本地进程中不存在，`REAL DEEPSEEK CALL NOT VERIFIED`。
- Real Chrome：已连接现有 Chrome 并确认此前页面中存在 PromptPro 注入，但浏览器控制无法接管 `chrome://extensions/` 完成最新 `dist-dev/` 的扩展 Reload；刷新后不能证明新 service worker 已加载，故 `REAL CHROME REFINE FLOW NOT VERIFIED`。
