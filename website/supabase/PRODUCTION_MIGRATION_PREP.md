# PromptPro 与 Tab Copier 生产数据库迁移准备

目标为 Supabase `products-prod`（`vkdvzyfefnbgqjzqpzvp`）。验收参考项目为 `supabase-yellow-crystal`（`bfkvcdnijsikswhrwbbs`）。这是评审稿，执行窗口待确认。

## 生产只读预检结果

[生产目录快照](production_preflight_snapshot.json) 确认 13 张业务表均启用 RLS，19 个 RPC 均为 `SECURITY DEFINER`，这些对象和回收邮件尝试序列目前都在 `public`。`promptpro` 与 `tab_copier` 尚未创建。13 张表与 19 个 RPC 均没有 `anon` 或 `authenticated` 的对应对象访问权限。序列仍向这两个角色和 `service_role` 开放 SELECT、UPDATE、USAGE。

生产已有 2 笔 `live` 订单、1 条许可证、1 条激活和 3 条购买会话；反馈表为空。连接上没有 Supabase CLI 迁移历史表，但业务对象已经存在。生产需要按已有数据的 Schema 迁移准备。

四个有旧 `public.*` 业务调用的签名分别是 `claim_checkout_capture(uuid,text)`、`record_capture(uuid,text,text,text)`、`reserve_checkout_order(uuid,text,text,integer,text,uuid)` 与 `reserve_order(uuid,text,text,integer,text)`。前向 SQL 应以这些生产函数定义为基准，保留 `live` 行为；回滚可用快照中的完整旧定义与 ACL 作为输入。

## 迁移和回滚评审稿

- [前向 SQL](review/production_forward_draft.sql) 通过 `SET SCHEMA` 搬迁 13 张表和 19 个 RPC，按 Sandbox 验收矩阵收敛对象 ACL。拥有关系已核实，`recovery_email_attempts_id_seq` 是 `recovery_email_attempts.id` 的 identity 序列，会随表迁移。四个 RPC 保留生产定义并修改内部路径。
- [回滚 SQL](review/production_rollback_draft.sql) 原位搬回同一批对象，恢复受影响的生产函数体、路径和权限。目标 Schema 上出现未预期的新对象或依赖时，`DROP SCHEMA ... RESTRICT` 会中止事务。
- 草稿均以 `ROLLBACK` 结尾，包含锁等待限制和对象状态检查。即使以回滚结尾也会执行 DDL 和获取锁，演练只在隔离库进行。正式执行稿应在演练和评审通过后单独生成。演练时应先在隔离库提交一份前向执行副本，再以该状态演练回滚并与基线比对。

## 应用切换

- Tab Copier Vercel 项目 `tab-copier-live` 的最新 Ready 生产提交 `db865f3` 中，`live` 在未设 `SUPABASE_DB_SCHEMA` 时默认使用 `public`。迁移窗口内，需协调生产数据库对象搬迁与应用部署的 `SUPABASE_DB_SCHEMA=tab_copier`；回滚时恢复原应用配置。最新 Ready 记录及代码默认值不能证明当前运行时变量值，切换前需要另行核对。
- PromptPro Vercel 项目 `prompt-pro` 的最新 Ready 生产提交 `283240a` 中，反馈请求已使用 `Content-Profile: promptpro`。核对该部署实际绑定的 Supabase 项目及服务端密钥类型。生产数据库仍无 `promptpro` Schema，若两者指向同一项目，此路径在迁移前无法向该 Schema 写入。
- 在窗口前记下两个应用的回退部署和 Data API 设置。前向数据库变更后应协调 Exposed schemas 更新、PostgREST 生效以及 Tab Copier 配置切换，验证通过后恢复流量。回滚要配套恢复应用指向和 Data API 设置。没有可用的已验证生产兼容层时，需要为切换期间的旧路径不可用预留窗口。
- Vercel 只读配置列表中，`tab-copier-live` 有 Production 作用域的 `SUPABASE_URL`，未列出 `SUPABASE_DB_SCHEMA`。`prompt-pro` 的列表未列出 `SUPABASE_URL`。检查未解密任何值，且项目变量列表不能代替已部署进程的配置验证。生产切换前需要确认实际绑定和缺失变量。

### 实际切换前核对

| 系统 | 已观察到的状态 | 窗口内准备 |
| --- | --- | --- |
| Supabase `products-prod` | 使用公开密钥请求同一个不存在的 REST 对象，`public` profile 返回 `404 PGRST205`，`tab_copier` 和 `promptpro` 分别返回 `406 PGRST106`。两个目标 Schema 当前不在可用的 Data API profiles 内。此探测不能判断 Automatically expose new tables 开关。 | 保存 Dashboard 中原 Exposed schemas 和自动开放配置。搬迁后只增加所需的两个 Schema，保留既有设置；回滚时恢复原设置。 |
| Vercel `tab-copier-live` | `PAYPAL_ENV=live`；项目级 Production 列表有 `SUPABASE_URL` 和 `SUPABASE_SERVICE_ROLE_KEY`，未列 `SUPABASE_DB_SCHEMA`。URL 的 Project Ref 未能从可读取元数据核实。 | 在控制台核对 URL 的 Ref，并把 `SUPABASE_DB_SCHEMA=tab_copier` 与数据库前向迁移一起安排。回滚配置恢复为原值或原先未配置的状态。 |
| Vercel `prompt-pro` | 项目级列表没有列出 `SUPABASE_URL` 和 `SUPABASE_SERVICE_ROLE_KEY`；线上反馈代码要求这两项，并发送 `Content-Profile: promptpro`。 | 核对是否由其他方式注入。若缺失，在窗口内使用生产 Project Ref 对应的服务端凭据配置和部署，并用标记记录验证实际落库。 |
| Tab Copier Sandbox | 用户确认手动走过 Sandbox 流程；`PAYPAL_ENV=sandbox`。库中已有 15 笔已支付 Sandbox 订单、7 笔已关闭的未支付订单、14 条未撤销激活及 17 条已处理支付事件。汇总数据无法对应到某一笔手动测试。 | 保留用户验收结论。若放行要求逐项留档，补记录续付、恢复购买及刷新结果，避免用累计数量替代场景验收。 |

## 隔离演练结果

使用 PGlite 0.3.15 的 PostgreSQL 17.5 在本地内存数据库演练。表结构来自仓库的基础迁移，RPC 定义和对象 ACL 对齐生产快照，业务记录使用虚构数据。另在 PostgreSQL 19.0 本地环境复跑通过。

- **前向通过**：检查草稿默认回滚，然后在内存库中提交前向副本。确认 13 张表、19 个 RPC 和 identity 序列保留原 OID，原有合成数据、RLS 及默认 ACL 保持一致。
- **调用通过**：用 `service_role` 验证 Checkout 预留、Capture 领取、核款记录和激活刷新，新增订单仍为 `live`。确认能插入 PromptPro 反馈，不能查询反馈、直接执行内部助手或使用序列。`anon` 无法调用业务 RPC。
- **回滚通过**：在同一内存库执行回滚副本，确认对象、RPC 定义和 ACL 恢复，前向迁移之后写入的测试订单、许可证和反馈仍随表保留。
- 演练期间将函数定义的校验调整为只忽略 CRLF/LF 差异。其余正文仍逐字比较。
- 演练未覆盖 Supabase Data API 的 Schema 暴露与缓存、Vercel 部署切换、真实 PayPal Sandbox 调用以及生产负载下的锁等待。生产窗口仍需根据这些验收项确定。

## Sandbox 留档

| 项目 | 当前证据 |
| --- | --- |
| Schema 与权限 | 用户确认已执行 Sandbox Schema 迁移。本地 003 将四个 RPC 路径修复列为执行前提。比对 [迁移前](permissions_before_003_2026-12-16.csv) 与 [迁移后](permissions_after_003_2026-12-16.csv) 快照，均包含 13 张表、19 个函数签名、2 个 Schema、1 条序列。唯一差异是 `tab_copier.recovery_email_attempts_id_seq` 撤销了 `anon`、`authenticated`、`service_role` 的 SELECT、UPDATE、USAGE，保留 `postgres`；Sandbox 回滚与这项差异匹配。自动开放新表状态及四处 RPC 修复部署记录仍需补到留档。 |
| Tab Copier | 会话接口返回 HTTP 200，已核对 `tab_copier.purchase_sessions` 对应记录，并从 Pricing 进入 Checkout。测试截至支付按钮。订单创建、PayPal 创建与 Capture、取消、续付、恢复购买、Pro 激活和刷新尚未取得完整记录。 |
| PromptPro | 插件反馈成功，Sandbox 表 `promptpro.feedback_submissions` 已查到实际 1.1.2 写入。优化接口恢复 HTTP 200，沙盒扩展回归、Pricing 和 Help 跳转通过。 |

## 生产执行前

1. 在 Supabase Dashboard 核对 Project Ref，标记当前主分支、应用正在使用的项目和 Schema、线上后端的部署版本。记录数据库备份或可恢复时间点。
2. 使用 [只读预检 SQL](production_preflight_readonly.sql) 导出角色有效权限、原始 ACL、函数定义、RLS 策略和默认 ACL。另存实际迁移历史、Data API 的 Exposed schemas 及 Automatically expose new tables 状态。通过只读查询确定表是否已有数据及其业务环境，尤其是 Tab Copier 的订单、许可证、激活和支付事件。记录有无旧 Schema 与新 Schema 同时存在的对象。
3. 根据实际对象状态选择前向迁移。空项目安装和已有数据的 Schema 迁移分别制作脚本。Tab Copier 的 014 是空生产库初始化脚本，015 明确面向现有 Sandbox。PromptPro 的 002 和共享项目的 003 也标明仅用于 Sandbox。生产 SQL 应从已核实的对象和调用清单重新生成。
4. 按签名核对 RPC 及内部调用，重点比对四处旧 `public.*` 修复。保留已验证的函数签名、owner、`SECURITY DEFINER` 和固定 `search_path`。检查现有后端在切换窗口是否还访问旧对象，安排 Schema 与应用的切换顺序。
5. 仅补实际缺失的权限。矩阵按角色、对象和动作逐项列出，覆盖 13 张表、19 个 RPC 签名、两个 Schema 的 `USAGE`、序列、RLS 和政策。核对生产后端的项目与服务端密钥类型，PromptPro 反馈路径需要 Schema `USAGE` 和表 `INSERT`。Data API 曝露、对象权限和 RLS 分别验证。自动开放新表如需调整，先审查它对 `public` 默认 ACL 的影响并记录前后差异。
6. 从生产快照生成逐对象回滚，覆盖对象原位置、RPC 定义与设置、ACL、Data API 设置、应用回退顺序。Sandbox 的 003 回滚仅恢复 `recovery_email_attempts_id_seq` 的 ACL，不能用来回滚生产 Schema。
7. 补齐 Tab Copier Sandbox 支付及激活回归。用隔离的生产基线演练前向 SQL 和回滚，核对数据留存、应用连通性、权限负向用例和执行耗时。核验结果和回滚已评审后，再确定生产执行窗口。

## 放行与停止条件

- 放行证据：生产快照、经评审的前向与回滚 SQL、隔离演练结果、完整 Sandbox 回归。
- 执行后先核对数据与权限，再验证 Tab Copier 会话、Checkout、现有订单及激活状态查询，并用标记记录验证 PromptPro 反馈。正式付款验收需单独安排。
- 遇到目标项目不符、对象状态和预检不一致、回滚无法恢复前态，或核心读写出现新错误时，暂停后续步骤并保留原始错误。

## 正式切换前的最后核对

> 以下为切换前记录。实际执行状态见本节之后的生产执行记录。

- 生产目录于 2026-12-20 13:41:36 UTC 重新导出，41 项记录与预检快照对照无差异（忽略采集时间）。当时有 1 笔未关闭的 `live` 待付款订单，已有 PayPal 订单号且会话未过期；没有已开始 Capture 而未核款的订单，也没有未处理支付事件。切换前再次查询，并明确存量付款回跳的处理方式。不要把该订单视为测试数据或擅自取消。
- Vercel 最新 Ready 生产部署记录供切换前核对域名指向与恢复配置。Tab Copier 为 `dpl_EZiWM5LFt3bLFZRBxFJHYTmzQNcW`（`db865f3`），PromptPro 为 `dpl_Brkk8A91LGDqMPKmjQsZrRsxZbcH`（`283240a`）。
- 正式执行前保存可用的生产备份或 PITR 时间点，确认能管理 Supabase 的 Exposed schemas。回滚时先在流量暂停期恢复原 Exposed schemas 列表，再执行会删除新 Schema 的回滚 SQL，以免 PostgREST 引用不存在的 Schema。
- 当前 Supabase 连接可执行只读查询，但未提供备份和 Data API 管理操作；控制台浏览器无法启动。生产 SQL、环境变量及线上部署均尚未变更。

## 生产执行记录

- 已按用户直接迁移授权，在 `products-prod` 应用 `20261220134941 move_existing_product_objects_to_private_schemas`。生产复查为 13 张 RLS 表、19 个 RPC、0 个 RPC 安全或路径异常。2 笔正式订单、1 条许可证、1 条激活均保留。
- 已应用 `20261220135057 expose_migrated_product_schemas_to_data_api`。事前通过只读请求核实原可用的 profiles 是 `public` 和 `graphql_public`。因为管理控制台不可用，使用 Supabase 文档中的 SQL 管理方式给 `authenticator` 设置 `pgrst.db_schemas`，在保留原 profiles 的基础上加入两个业务 Schema，并重载配置。匿名访问两个业务表仍返回 SQLSTATE `42501`。此 SQL 覆盖使 Dashboard 的 Exposed schemas 不再是唯一配置来源。若回退，先在受控窗口执行 `ALTER ROLE authenticator RESET pgrst.db_schemas;` 并重载 PostgREST，确认原 profiles 恢复，之后才可执行会删除新 Schema 的数据库回滚。
- `tab-copier-live` 已增加 `SUPABASE_DB_SCHEMA=tab_copier` 并部署 `dpl_3Juy5qNbQquw1edU4x4fdfB5ZPt6`。正式域名购买会话 POST 返回 200，已在目标项目及新 Schema 核对测试会话 `5c22ee0f-4241-478d-8d41-99145739de6a`。测试创建的订单数为 0。
- `prompt-pro` 已增加 Production 作用域的 `SUPABASE_URL`。服务端 `SUPABASE_SERVICE_ROLE_KEY` 仍待安全配置，之后须重新部署并验证正式反馈落库。生产数据库迁移已完成，PromptPro 生产应用验收待完成。
