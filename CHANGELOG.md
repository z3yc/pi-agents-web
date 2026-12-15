# Changelog

本文件记录本仓库软件交付的显著变更，格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

- 产品需求文档（PRD `v0.x`，使用 `prd-v0.x` tag）与软件版本（SemVer，使用 `web-vX.Y.Z` tag）**分开管理**；规则见 [docs/engineering/versioning.md](docs/engineering/versioning.md)。文末「文档里程碑」记录 PRD 版本，不是软件发布。
- `0.1.0` 是 Web MVP 内部演示版：**不是可试点 P0**，不代表满足 A01–A26、已集成 Pi 1.10.0 或通过安全认证。
- 发布状态：已发布 `0.1.0`（`web-v0.1.0`，2026-12-15，annotated tag，随 `feat/web-first-mvp` 合并 `main`；tag 以仓库为准，不记录合并 SHA）。

## [Unreleased]

### Docs

- 增加[智能体平台学习路线图](docs/ROADMAP.md)，明确项目复核助手的学习目标与验收场景。
- 清理旧版 PRD、评审底稿和旧版 Pi 导读。历史资料仍可在 [prd-v0.4](https://github.com/z3yc/pi-agents-web/tree/prd-v0.4) 查阅。

- 暂无已合并的未发布软件变更。下一阶段（G1/G2、Pi/沙箱/模型网关、取消/重试等）见 [Web-first 技术路线 ADR](docs/engineering/2026-12-15-web-first-technical-route.md) §10，均为计划，未包含在 `0.1.0`。

## [0.1.0] - 2026-12-15

Web-first MVP：一个可真实操作的 Web 竖切片，用确定性演示执行器走通「任务 → 运行 → 检查 → 产物 → 复核/接受/采用」闭环。**不调用 LLM、不使用 Pi、不启动真实沙箱**；演示执行器只在宿主上运行平台内置 Calculator 样例，不是生产安全边界。

**发布**：`0.1.0` 已发布为 `web-v0.1.0`（2026-12-15，annotated tag；发布步骤与证据见 [versioning.md](docs/engineering/versioning.md) §5）。本地验证结果见下方 Verification。

### Added

- **工程基础**：pnpm workspace 单仓（`apps/web`）；TypeScript strict + ESM + Node 24；Next.js 16 App Router + React 19 + Tailwind CSS 4 + lucide-react；Zod 校验；`diff` 生成 unified diff；Vitest；根脚本 `dev`/`build`/`start`/`test`/`smoke`。
- **认证与会话**：邮箱+密码登录、退出、多租户用户在侧边栏切换当前租户；`scrypt`（N=16384/r=8/p=1、随机盐、`timingSafeEqual`）口令哈希；32 字节随机 session token，仅 SHA-256 哈希入库；Cookie `pi_session`（7 天）与 `pi_tenant`（30 天），`HttpOnly`、`SameSite=Lax`、`Path=/`（`Secure` 由 `PI_AGENTS_COOKIE_SECURE=1` 开启）；变更 API 校验 `Origin`；登出删除会话；登录/租户切换写审计。
- **邀请制演示账号**：仅种子账号（无自助注册、无邀请/密码重置/SSO/MFA）；登录页展示并可一键选择 5 个演示账号（密码统一 `demo1234`，仅演示）：`admin@acme.test`、`dev@acme.test`、`viewer@acme.test`、`admin@beta.test`、`multi@demo.test`（跨租户切换）。
- **租户/项目/成员**：2 个种子租户（Acme/Beta）、2 个示例项目；`tenant_admin` 创建项目（自动成为该项目 `manager`）并管理项目成员；项目角色 `manager`/`executor`/`viewer`；防止移除最后一名 manager；只能添加当前租户成员；项目固定绑定内置 Calculator 基线与 `node-test` 检查模板；项目/成员变更写审计。
- **任务与运行**：任务含标题、目标、场景（`fix`：修复示例缺陷并检查；`diagnose`：仅运行基线检查）；**任务/运行 1:1**（每任务一个 run；无重试/多 run/取消/继续）；进程内 FIFO 队列，全局并发 2、每租户 1；状态 `queued → preparing → running → verifying → completed | failed`；运行事件带单调 `seq` 并落库；重启后队列首次初始化（首个认证请求）时把遗留的 `preparing`/`running`/`verifying` 标为 `interrupted` 且不续跑，尚在 `queued` 的运行恢复后继续调度。
- **演示执行器（真实执行）**：复制内置 sample project 到独立工作副本；`fix` 将 `src/calculator.js` 的 `add` 由 `a - b` 修复为 `a + b`，`diagnose` 不修改；真实运行 `node --test`（固定命令、30 秒超时、受限环境变量，捕获退出码/stdout/stderr/耗时）；`diff` 库生成真实 unified diff；真实产物 `patch.diff`（`fix` 且有改动时）与 `check-output.txt`（始终）落盘并记录 SHA-256/大小；工作副本运行后清理；状态与检查映射：检查 `passed`/`failed` → run `completed`，检查 `interrupted`/`error` 或内部错误 → run `failed`。
- **结果页与协作**：任务详情页展示执行摘要、运行时间线、平台检查（模板/版本/argv/退出码/耗时/输出）、代码差异、产物下载、复核与采用、共享管理；运行中自动刷新；仅任务所有者可接受/退回（退回必填原因）/登记采用（`unknown`/`planned`/`adopted`/`not_adopted`，可备注）/管理共享；共享接收者只读；任务级共享给显式项目成员（无逐对象范围/到期/票据）；成员被移出项目后其共享与产物访问立即失效；审计覆盖登录、租户切换、项目/成员、任务创建、接受/退回/采用、共享增删。
- **种子演示数据**：2 租户、2 项目、3 个已完成运行的任务（Acme：修复通过、已接受/已采用并共享；仅诊断检查失败、待复核；Beta：修复通过并共享给多租户账号），登录即可查看状态。
- **HTTP 冒烟脚本**：`scripts/smoke.mjs`（`pnpm smoke`，15 项，需先启动服务），覆盖登录页/安全响应头、跨站 Origin 拒绝、项目访问、任务创建与轮询、租户内排队与槽位释放后继续执行、真实检查/diff/下载、接受与采用、共享只读、取消共享、viewer 越权、跨租户隔离、管理员建项目与成员增删等核心链路。
- **文档**：新增 [Web-first 技术路线 ADR](docs/engineering/2026-12-15-web-first-technical-route.md)（技术路线/裁剪决策/数据模型/API/安全差距/G1–G2 桥/备选）、[版本管理策略](docs/engineering/versioning.md) 与本 CHANGELOG。

### Changed

- 仓库从「仅产品文档」演进为 pnpm workspace + `apps/web` 可运行 Web MVP；根与 `apps/web` 版本均为 `0.1.0`。
- 采用已确认的 Web-first 裁剪：D09=A（模板-only）、最小可试点 P0、候选/治理后移 P1、CLI 暂缓、Tier 0/1 门禁；因此 `0.1.0` 不含审批/脚本/候选/Git/CLI 等能力（详见下方「未含 / 下一阶段」）。
- 基线为固定内置 fixture + `baseline_version=v1`，不是内容寻址快照；**MVP 无宿主侧冻结/不可变快照**，diff 在工作副本上计算；UI 文案不使用「冻结/封存/不可变」等易误读表述。

### Security

- 服务端授权贯穿页面与 API：任务默认私有，仅 owner 与显式共享成员可见；项目 `manager`/`tenant_admin` 不因身份自动读取私有任务；`viewer` 不能创建/执行；只有 owner 可分享、接受、退回、采用；读取/下载不可见对象与跨租户访问返回 404，同租户非 owner 管理动作返回 403；共享撤销/成员移除后共享与产物访问实时失效；产物下载校验授权与存储路径位于数据目录内，响应 `Content-Disposition: attachment`、`Cache-Control: private, no-store`，全局 `X-Content-Type-Options: nosniff`。
- 全局安全响应头（`next.config`）：CSP（`default-src 'self'`、`script-src 'self' 'unsafe-inline'`，开发环境额外 `'unsafe-eval'`、`frame-ancestors 'none'` 等；无 nonce）、`X-Frame-Options: DENY`、`Referrer-Policy`、`Permissions-Policy`、`COOP`/`CORP`。
- 生产 secret 不入库、不入仓库；`data/`、`.env*`、构建产物被忽略；演示口令 `demo1234` 仅为公开演示数据，生产不得复用。
- **已知限制**：无真实沙箱/隔离（执行器在宿主上运行内置样例）、无 MFA/登录限速/WAF/CSP nonce、无下载审计、无自动备份/恢复演练；完整声明与差距见 [ADR §9](docs/engineering/2026-12-15-web-first-technical-route.md)。

### Docs

- 新增 [Web-first 技术路线 ADR](docs/engineering/2026-12-15-web-first-technical-route.md) 与 [版本管理策略](docs/engineering/versioning.md)：记录已接受裁剪、目标架构（G1/G2 的 Pi + supervisor + 沙箱 + 模型网关）、MVP 与 v0.4 差距、未决项与发布/回滚流程。
- PRD v0.4 与评审文档已先行提交于 `main`（tag `prd-v0.4`，`ba4c34f`）；PRD 正文仍写 D09=B-narrow，用户已确认的 D09=A 等裁剪记录于本 CHANGELOG 与工程文档，待 v0.5 收口。详见文末「文档里程碑 0.4.0」。
- 界面走查截图位于 `docs/engineering/screenshots/`（`login`、`dashboard`、`projects`、`project-detail`、`task-detail`、`task-checks`、`new-task`、`mobile-dashboard` 等），用于演示与评审；属于手工视觉走查，不是自动化 E2E。

### Verification（2026-12-15，本地验证；未纳入 CI）

- **环境/依赖**：`pnpm install --frozen-lockfile` 通过；Node 24.22.3、pnpm 11.28.5。
- **单测**：`pnpm test` 4 文件 10 项全过：`access`（2：共享可见性、成员移除后共享/产物失效）、`crypto`（3：scrypt 与 token 哈希）、`demo-scenario`（2：真实 `node --test` 修复通过/仅诊断失败、diff、产物、工作区清理）、`ui`（3：diff 摘要、姓名缩写、截断）。
- **构建**：`pnpm build` 成功（Next.js 16.5.1，含 TypeScript 检查与打包）。
- **HTTP 冒烟**：`pnpm smoke` 在隔离数据目录通过，15 项：登录页/安全响应头、跨站 Origin 403、项目访问、任务创建与轮询、租户内并发 1 的第二任务排队并在槽位释放后执行、真实检查/diff/下载、接受/采用、私有任务对 viewer 404、共享只读、取消共享后任务与产物 404、跨租户任务/项目隔离、admin 建项目与成员增删、viewer 不能管理成员。
- **浏览器人工走查**（Chrome via Playwright，非 CI 自动化）：登录/退出、工作台、项目页、成员添加/移除（修复 add member 的 500 后复测通过，console 0 error）、新建项目、新建任务（运行中自动刷新→完成）、接受/退回/采用、共享/取消共享、viewer 只读、多租户切换、移动端登录/工作台；截图存于 `docs/engineering/screenshots/`。
- **重启中断验证**：创建任务后立即终止 `next start` 并重启；首个认证请求触发对账，任务页显示“已中断 / 运行已中断 / 结束原因：服务重启或执行器失联”，无摘要、无检查、无产物，不自动续跑；UI 对失败/中断运行显示“不可复核”。
- **未验证/不在范围**：自动化浏览器 E2E、渗透测试、容量/压测、恢复演练、多节点/HA；`0.1.0` 不是可试点 P0，不得据此宣称满足 A01–A26、已完成 G1/G2 或通过安全认证。

### 未含 / 下一阶段（`0.1.0` 不包含）

- **执行与运行时**：Pi/LLM、模型网关、真实沙箱/隔离、宿主 supervisor、租约/fencing、宿主侧冻结/不可变快照（MVP 仅临时工作副本）、执行器 `RunEngine` 正式接口（接入 Pi 时冻结）。
- **任务能力**：取消运行/取消队列、重试、多 run、继续/会话续写、任务删除、任务级对话。
- **范围裁剪项**：候选版本/候选评审/输入版本提升、项目/基线导入与替换、用户上传项目/自定义模板、运行内审批、项目登记脚本、一次性许可、Git 导入/PR、CLI 与通知、平台管理员跨租户运营、租户停用/邀请/密码重置、离职交接。
- **安全与治理**：对象级共享范围与到期、下载票据、下载审计、完整审计 UI/导出、审计 WORM/独立备份链、失权即失效全链路（owner 被移出项目后的自有任务访问、租户停用/离职交接）、SSO/MFA、CSP nonce、登录限速/锁定、WAF、自动备份/恢复演练。
- **部署与扩展**：高可用、多节点、对象存储、PostgreSQL 迁移、多供应商模型故障切换。
- **验证范围**：4 个 Vitest 文件 10 项 + 15 项 HTTP 冒烟 + 浏览器人工走查/重启中断验证（见 Verification）；无 queue/API 的 Vitest 自动化测试（HTTP 主链路由 smoke 覆盖）、无自动化浏览器 E2E、未做渗透/容量/恢复演练。`0.1.0` 不是可试点 P0，不得据此宣称满足 A01–A26、已完成 G1/G2 或通过安全认证。

### 文档里程碑（PRD，非软件发布）

| 文档里程碑 | PRD | 日期 | 摘要 | Tag |
| --- | --- | --- | --- | --- |
| 0.4.0 | v0.4 | 2026-12-15 | PRD v0.4（拓扑 B、窄口审批、检查契约、Pi 集成、验收/试点门禁）+ v0.4 四视角一致性复核 + Superpowers 重新评估（Verdict：Proceed with cuts；建议 D09=A、最小 P0、Tier 0/1、预算重排、拆文档）。随后用户确认按建议裁剪；PRD 正文待 v0.5 对齐 | `prd-v0.4`（`ba4c34f`，`main`） |
| 0.3.0 | v0.3 | 2026-12-15 | PRD v0.3（Pi SDK 集成边界与待验证事项）+ v0.3 实现思路评审报告 + 五份评审/验证文档（产品/架构/安全/Pi 集成/验证计划） | 无 |
| 0.2.0 | v0.2 | 2026-12-14 | PRD v0.2：每次运行沙箱、生命周期、资源/网络边界、故障回收与 A16–A20 | 无 |
| 0.1.0 | v0.1 | 2026-12-14 | PRD v0.1：首版产品草案（主场景、Web/CLI 双入口、租户/项目权限、单机执行边界、P0 安全验收） | 无 |

> 注意：上表 `0.4.0` 是**文档里程碑**（PRD v0.4，`prd-v0.4`），与本软件版本 `0.1.0`（`web-v0.1.0`）属于两条轨道，避免混淆。此前的 PRD 里程碑未单独打 tag；`prd-v0.4` 包含 PRD v0.4 及 `docs/product/reviews/` 下 v0.3/v0.4 评审与 Superpowers 评估文档。

[Unreleased]: #unreleased
[0.1.0]: #010---2026-12-15
