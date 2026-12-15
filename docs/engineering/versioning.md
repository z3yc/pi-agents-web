# 版本管理策略

- 状态：生效中；0.1.0 已发布（`web-v0.1.0`，2026-12-15）
- 日期：2026-12-15
- 适用范围：本仓库的产品文档与 `apps/web` 软件交付；与 [Web-first 技术路线 ADR](2026-12-15-web-first-technical-route.md)、[CHANGELOG](../../CHANGELOG.md) 配套。

## 1. 两类版本，分开管理

| 轨道 | 格式 | 权威位置 | 当前值 | Git tag |
| --- | --- | --- | --- | --- |
| 产品/需求文档 | `v0.x`（PRD 讨论稿版本，非 SemVer 承诺） | `docs/product/2026-12-15-enterprise-agent-prd-v0.4.md` 的版本记录 | v0.4（下一版 v0.5） | 已有 `prd-v0.4`（`main` 上 `ba4c34f`，annotated tag） |
| 软件/Web 交付 | SemVer `MAJOR.MINOR.PATCH` | 根 `package.json` 与 `apps/web/package.json`（当前均为 `0.1.0`） | `0.1.0`（已发布） | `web-v0.1.0`（2026-12-15，annotated tag，`main`） |

- PRD 版本跟随产品/契约评审迭代；软件版本跟随可运行交付。二者不必同步：当前 PRD 为 v0.4，软件为 0.1.0，对应「PRD v0.4 契约 + 已接受的 Web-first 裁剪（D09=A 等）」。
- 0.x 阶段不承诺兼容性；`0.1.0` 是内部演示版（确定性演示执行器），不是可试点 P0。1.0.0 仅在可试点验收后讨论。
- CHANGELOG 中的「0.4.0 文档里程碑」记录 PRD v0.4 与评审文档，**不是软件发布**；软件发布以 `0.1.0`、`web-v0.1.0` 为准。v0.4 未随 D09=A 改写，裁剪决策记录在 `docs/product/reviews/v0.4-superpowers-reevaluation.md` 与 CHANGELOG，待 v0.5 统一收口。

## 2. 分支模型

- `main`：始终可发布；发布与标签只在 `main` 上。远端启用后应保护 `main`（禁止强推与直接推送，需 PR/评审）。
- 短生命周期分支：`feat/*`、`fix/*`、`docs/*`、`chore/*`；v0.1.0 的 `feat/web-first-mvp` 已合并 `main`，按规则可删除（以仓库实际为准）；后续从 `main` 拉新分支。
- 合并：通过 PR 或 lead 复核后合并（小改动可 squash）；合并后删除分支。禁止对 `main` 或已共享分支 `push --force`；禁止改写已发布 tag。
- v0.1.0 路径（已完成）：发布检查单 → `feat/web-first-mvp` 合并 `main` → 在 `main` 打 annotated tag `web-v0.1.0` → 推送 `main` 与 tag；tag 以仓库为准，不记录合并 SHA。

## 3. 提交规范（Conventional Commits）

- 格式：`<type>(<scope>): <summary>`；常用 type：`feat`、`fix`、`docs`、`test`、`refactor`、`chore`、`ci`；scope：`web`、`docs`、`eng`、`repo`。
- 沿用现有提交风格（type/scope 英文、摘要简洁；正文可中文）；一次提交一件事；破坏性变更用 `!` 或 `BREAKING CHANGE:` footer。
- 提交前检查：只含预期文件；不含 `data/`、`.env*`、`node_modules/`、`.next/`、`*.db*`、日志、真实凭据或用户数据；不提交构建产物。
- 示例：`feat(web): add demo run engine and queue`、`docs(eng): add web-first technical route and versioning`、`test(web): cover task sharing authorization`。

## 4. Tag 与 CHANGELOG

- Tag 使用 annotated tag：`web-v0.1.0`（2026-12-15）与 `prd-v0.4` 均为 annotated tag；tag 指向 `main` 上的合并提交；标签一旦推送不移动、不删除。
- CHANGELOG 采用 Keep a Changelog：保留 `[Unreleased]`，发布时写 `## [0.1.0] - 2026-12-15`；分类用 Added/Changed/Fixed/Docs/Security/未含；只写已实现或有明确计划标记的内容，不虚构功能；文档里程碑单列。
- 版本号与 CHANGELOG、tag 三者一致；发版提交应同时包含 CHANGELOG 与版本号（当前 `0.1.0` 已写入 `package.json`）。

## 5. 发布检查单（v0.1.0，2026-12-15 已执行）

> 由 lead 执行并记录；本文档作者未运行构建/测试。自动化浏览器 E2E、渗透、压测、恢复演练不在本轮范围。未执行项不得在 CHANGELOG 或对外说明中写成已验证。

- [x] 工作区与 diff：仅预期文件（`apps/web`、根配置/锁文件、`scripts/smoke.mjs`、`docs/engineering/`、`CHANGELOG.md`、`README.md`）；不含 `data/`、`.env*`、`.next/`、构建产物或 `.playwright-cli/` 等临时目录。
- [x] 依赖：`pnpm install --frozen-lockfile` 通过；Node 24.22.3、pnpm 11.28.5；`pnpm-lock.yaml` 与 `package.json` 一致；根脚本 `dev`/`build`/`start`/`test`/`smoke`。
- [x] 单测：`pnpm test`（`vitest run`）4 文件 10 项全过：`access`（2：共享可见性、成员移除后共享/产物失效）、`crypto`（3：scrypt 与 token 哈希）、`demo-scenario`（2：真实 `node --test` 修复通过/仅诊断失败、diff、产物、工作区清理）、`ui`（3：diff 摘要、姓名缩写、截断）；**无 queue/API 的 Vitest 自动化测试**（HTTP 主链路由 smoke 覆盖）。
- [x] 构建：`pnpm build`（`next build`，Next.js 16.5.1，含 TypeScript 检查与打包）成功。
- [x] 冒烟：`pnpm start`（127.0.0.1:3000）后 `pnpm smoke` 在隔离数据目录通过，15 项：登录页/安全响应头、跨站 Origin 403、项目访问、任务创建与轮询、租户内并发 1 的第二任务排队并在槽位释放后执行、真实检查/diff/下载、接受/采用、私有任务对 viewer 404、共享只读、取消共享后任务与产物 404、跨租户任务/项目隔离、admin 建项目与成员增删、viewer 不能管理成员。
- [x] 浏览器人工走查（Chrome via Playwright，非 CI 自动化）：登录/退出、工作台、项目页、成员添加/移除（修复 add member 的 500 后复测通过，console 0 error）、新建项目、新建任务（运行中自动刷新→完成）、接受/退回/采用、共享/取消共享、viewer 只读、多租户切换、移动端登录/工作台；精选截图存于 `docs/engineering/screenshots/`。
- [x] 重启中断：创建任务后立即终止 `next start` 进程并重启；首个认证请求触发对账，任务页显示“已中断 / 运行已中断 / 结束原因：服务重启或执行器失联”，无摘要/无检查/无产物，不自动续跑。仅诊断失败由 `demo-scenario` 单测与种子任务覆盖；成员移除后的共享/产物失效由 `access` 单测覆盖。
- [x] 安全复核：cookie `HttpOnly`/`SameSite=Lax`（生产设 `PI_AGENTS_COOKIE_SECURE=1`）、变更请求 Origin 校验、CSP/安全响应头、跨租户 404、管理员不默认读私有任务、成员移除后共享/产物失效、无 secret 入库/落日志；已知未含项（登录限速、WAF、CSP nonce、下载审计、owner 被移出项目后的自有任务访问、租户级失权）见 ADR §9，不对外宣称已具备。
- [x] 数据库：无独立迁移/种子脚本；首次打开自动建表（`CREATE TABLE IF NOT EXISTS`）并在 `tenants` 为空时 seed（`apps/web/data/app.db`，可用 `PI_AGENTS_DATA_DIR` 覆盖）；备份/重置方式见 §7；`0.1.0` 无破坏性迁移。
- [x] 文档：CHANGELOG 日期/版本与 tag 一致；ADR、versioning、README 的现状描述一致（README 由 lead 更新）。
- [x] 发布：`feat/web-first-mvp` 合并 `main` 并创建 annotated tag `web-v0.1.0`（2026-12-15），推送 `main` 与 tag（由 lead 执行；合并 SHA 与远端状态以仓库为准）；CHANGELOG 已标已发布。
- [x] 回滚预案：代码 `git revert` 或回退到上一 tag；数据恢复发布前备份并清空 `sessions`（见 §7）；本轮未触发回滚。

## 6. 忽略与保密

- `.gitignore` 已忽略：`.env`/`.env.*`（保留 `.env.example`）、`data/`、`*.db`/`*.db-shm`/`*.db-wal`、`node_modules/`、`.next/`、`out/`、`coverage/`、`*.log`、`.turbo/`、`*.tsbuildinfo`、`next-env.d.ts`、`playwright-report/`、`test-results/`。
- 允许提交 `docs/engineering/screenshots/` 中经筛选的文档截图（README/ADR/CHANGELOG 引用）；仍不提交 `.playwright-cli/`、`data/`、`.env*`、`.next/` 或未筛选的走查产物（`.playwright-cli/`、`playwright-report/`、`test-results/` 已忽略）。
- 永不提交：真实密钥/模型 key、生产凭据、租户数据、数据库、产物/运行工作区、用户上传件、带敏感内容的日志或截图。`.env.example` 只放占位符。
- 种子演示账号与口令（`demo1234`）是**公开的演示数据**，不是 secret；仅用于本地/演示环境，禁止在真实环境复用；真实凭据通过环境变量/密钥管理注入，不写入仓库、数据库或审计正文。
- 公开材料（如评审/ADR）不得包含真实客户数据、内部地址或凭据；引用外部资料注明 URL。

## 7. 备份与回滚

- 数据位置：默认 `apps/web/data/`（SQLite `app.db` + `-wal`/`-shm`、`runs/`、`artifacts/`；`PI_AGENTS_DATA_DIR` 可覆盖）；均不入库。
- 备份（MVP 手工 runbook）：发布/演示前先停止写入（停进程）或使用 SQLite 在线备份/检查点；复制整个数据目录（数据库与产物须同一时点）；校验文件齐全（`.db` + WAL 状态一致）。仅复制 `.db` 而漏掉 WAL 会丢数据。
- 重置演示数据：停止服务后删除数据目录（默认 `apps/web/data/`；会清空任务、产物与会话），下次访问自动重建 schema 并 seed。
- 回滚代码：优先 `git revert` 产生可追溯提交；若需回到旧版本，检出上一个 tag/提交并重新构建/启动（需保留锁文件与依赖版本）。
- 回滚数据：0.1.0 基线 schema 无破坏性迁移；如未来迁移不兼容，恢复发布前备份；不要手改数据库。恢复备份后应**清空 `sessions`**（并让客户端重新登录），防止备份中的旧会话复活（对应 v0.4「恢复后旧会话/令牌失效」）。
- 边界：MVP 单机、无高可用，不承诺 RPO/RTO；正式备份演练、恢复点与隔离恢复（staging + 重放 ACL/tombstone）按 v0.4 §9.3/A15/A25 在 G2/试点前完成。

## 8. 当前里程碑与版本对应

| 里程碑 | 文档版本 | 软件版本 | 状态 |
| --- | --- | --- | --- |
| PRD v0.4 + Superpowers 重新评估（`main`，`ba4c34f`） | v0.4 | — | 已提交，tag `prd-v0.4` |
| Web-first 技术路线/versioning + Web MVP | 承接 v0.4 与已接受裁剪（待 v0.5 收口） | `0.1.0` | 已发布 `web-v0.1.0`（2026-12-15）；本地验证通过（10 单测 + 15 冒烟 + 人工走查/重启中断）；分支已合并可删除 |
| G1 技术验证（Pi 默认加载/凭证/信任边界） | v0.5（规划） | 矩阵/证据，不对外发版 | 待启动；见 ADR §10 |
| G2 隔离/RPC/冻结/租约/恢复；试点准入重排 | v0.5+ | 0.2.x（待门禁通过后确定） | 待拍板 D05/D14/D17 等 |
| 可试点 P0（简化） | v0.5+ | 1.0.0 仅在试点验收后讨论 | 需 2–3 FTE；当前 MVP 不满足 |
