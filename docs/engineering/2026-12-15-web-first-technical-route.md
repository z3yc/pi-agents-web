# ADR：Web-first 技术路线（Web MVP v0.1 → G1/G2）

- 状态：已采纳（Accepted）；Web MVP v0.1 已实现并完成本地验证（2026-12-15，见 [CHANGELOG](../../CHANGELOG.md) 与 [versioning](versioning.md)）；标「G1/G2」的条目为方向已定、机制与选型待验证/拍板。
- 日期：2026-12-15
- 决策者：项目 lead；产品方向由用户确认（Web 优先；按 [Superpowers 重新评估](../product/reviews/v0.4-superpowers-reevaluation.md) 建议裁剪）。
- 范围：`apps/web`（Web MVP）及其向 Pi + 监督器 + 沙箱 + 模型网关的演进；不替代 v0.4 的安全与实现契约。
- 关联：[PRD v0.4](../product/2026-12-15-enterprise-agent-prd-v0.4.md)、[Superpowers 重新评估](../product/reviews/v0.4-superpowers-reevaluation.md)、[工程/交付再审](../product/reviews/v0.4-superpowers-engineering.md)、[版本管理](versioning.md)、[CHANGELOG](../../CHANGELOG.md)。

> 一句话：**先用一个可真实操作的 Web 竖切片证明「任务 → 运行 → 检查 → 产物 → 分享/接受」闭环，再用 G1/G2 把演示执行器替换为 Pi + 宿主监督器 + 沙箱 + 模型网关。** 当前 Web MVP 不是「可试点 P0」，不是安全认证，也不宣称满足 A01–A26。

## 1. 背景与已确认决策

v0.4 把产品、安全、验收与试点计划合订为 821 行；Superpowers fresh review 的结论是 **Proceed with cuts**：拓扑 B 保留，但 D09 审批子系统、候选/治理、全量门禁与预算必须重排。用户已确认按建议推进，故形成本 ADR（拆分文档、Web 优先、先把闭环做出来）。

| 决策 | 状态 | 在本仓库的落地 |
| --- | --- | --- |
| Web 优先，CLI 暂缓 | 用户已确认 | 先交付 `apps/web`；CLI、通知与远程任务面待后续阶段 |
| D09=A：V1 模板-only | 用户已确认 | 项目登记脚本、运行内审批、一次性许可整体后移 P1；MVP 无审批/许可子系统 |
| 最小可试点 P0 + Tier 0/1；候选/治理后移 | 用户已确认 | 候选评审/提升、通用共享治理、管理员交接后移 P1；MVP 用运行结果 + 接受/退回/采用 + 任务级显式共享，不建 candidate/基线提升模型；试点准入按 Tier 0，Tier 1 试点期或真实数据前补齐 |
| 预算与目标 | 用户已确认按此规划 | G1–G3 约 26–42 人日、简化 P0 约 95–140 人日、2–3 FTE；不足约 70 人日降级内部 alpha。当前 MVP 是内部演示，不对外承诺试点 |
| D-R4 文档拆分 | 用户已确认，待 v0.5 落地 | 本 ADR 与 `versioning.md` 是拆分第一步；v0.4 暂不改，后续以 v0.5 收口 |
| D-R5：TCB 与取证方向 | 方向已接受，机制待 G1/G2 验证 | verdict/终态/产物登记由 supervisor/控制面捕获；冻结=宿主侧不可变快照；宿主发起 RPC；审计独立/WORM 或独立备份链 |
| D14/Git、目标栈、D05/D17 参数、隔离选型 | 待 G1/G2 拍板 | 见 §10；不阻塞 Web MVP，但阻塞 G2 结束与试点准入 |

边界说明：本 ADR 只记录「Web-first 如何做」；v0.4 仍是安全/实现契约底稿。v0.4 §1.1 中 D08=B、D09=B-narrow 的旧表述与已确认的 D09=A 不同，属于已接受的裁剪，统一在 v0.5 修订；不得用本 ADR 降低 v0.4 的安全不变量。

## 2. 技术选型

| 领域 | 选择 | 主要备选 | 理由与约束 |
| --- | --- | --- | --- |
| 语言/运行时 | TypeScript strict、ESM、Node 24（根 `engines >=24`） | Node 22 | Pi 要求 Node ≥22.19；Node 24 提供内置 `node:sqlite`；全仓 strict + 类型检查 |
| 仓库/包管理 | 单仓库 pnpm workspace（`apps/web`，预留 `packages/*`） | 多仓、npm/yarn | 前后端/共享类型同仓、同版本；锁文件固定依赖；CI 用 frozen lockfile |
| Web | Next.js 16 App Router + React 19 | Vite + Fastify + React Router | Web-first 快速交付；页面、Route Handlers、服务端鉴权同进程；单进程演示部署简单。代价是框架耦合，API 仍按资源边界组织，便于后续拆出 Control Plane |
| UI/校验 | Tailwind CSS 4 + lucide-react + Zod | 组件库/MUI、手写校验 | 样式可控、图标轻量；请求体/查询参数统一 schema，与 TypeScript 对齐 |
| diff | `diff` 库（unified diff） | `git diff` 子进程 | 纯 JS、确定性、不执行项目配置或额外进程；输出真实补丁 |
| 存储 | SQLite（`node:sqlite`）+ WAL；轻量数据访问/领域模块（`db.ts` + `projects.ts`/`tasks.ts`，未引入 ORM） | better-sqlite3、Drizzle/Prisma、PostgreSQL | 零外部依赖、单文件便于演示与备份；数据访问集中，后续可迁 PostgreSQL。限制：单写者、单机，不支持多节点/高可用 |
| 认证 | 自定义最小会话认证（scrypt + 随机 token 哈希入库 + HTTP-only/SameSite=Lax cookie + Origin 校验 + 邀请制） | Better Auth / Auth.js / 企业 OIDC | 无外部身份依赖、逻辑可审计、适合受邀演示；**不是生产认证**，G2 评估 Better Auth/OIDC 替换 |
| 执行 | 进程内确定性演示执行器 + 简易队列（可替换的执行器边界；当前由 `run-queue.ts`/`demo-scenario.ts` 实现） | 立即接 Pi、BullMQ/Redis | 先用真实文件/测试/diff 验证产品闭环；不调用 LLM、不启动真实沙箱；G1/G2 以 Pi Run Worker 替换 |
| 测试 | Vitest 10 项 + HTTP 冒烟 15 项 + 浏览器人工走查/重启中断验证（未纳入 CI E2E） | Jest、自动化 Playwright E2E | 单测覆盖授权、执行器、diff/检查、哈希与 UI 工具；`scripts/smoke.mjs` 覆盖 HTTP 主链路；证据截图见 `docs/engineering/screenshots/`；自动化浏览器 E2E/渗透/压测留待 G2/试点 |

MVP 明确不引入：ORM、消息队列/Redis、对象存储、Pi SDK、Docker/gVisor、模型网关、独立 worker 进程。上述均为 G1/G2 目标架构组件。

## 3. 目标架构（G1/G2，非 MVP 现状）

沿用 v0.4 §7.1 的拓扑 B（Run Worker 使用 Pi Coding Agent SDK `@earendil-works/pi-coding-agent`，具体版本/commit/许可证在 G1 冻结）；按工程再审 I-3 保持少量模块，区分「逻辑服务」与「独立故障域」。

```mermaid
flowchart TB
    subgraph TRUST["可信域"]
        UI["Web / 后续 CLI"] --> API["Control Plane / API：认证、租户/项目/对象授权、任务与运行状态机"]
        API --> Q["调度队列 / 配额"]
        API --> DB[("业务数据库：任务、运行、事件、检查、产物、审计")]
        API --> GW["模型网关（逻辑独立；唯一模型出口与平台 key）"]
        API --> SUP["宿主 supervisor：租约/fencing、自检、冻结、提取、回收、终止"]
        SUP --> W["每运行 Run Worker：Pi AgentSession + 平台工具"]
        W --> SAN["每运行沙箱：Docker/gVisor 等（无网、无凭证、无 Pi 会话）"]
        SUP --> SAN
        SUP --> ART["宿主侧快照/产物/verdict 捕获"]
        W -->|"仅信号/事件，不写终态"| API
    end
```

- **捕获点**：verdict、终态与产物登记由 supervisor/控制面捕获，worker 只提供信号；检查在冻结快照/一次性写隔离副本上执行，提取与复核绑定同一快照哈希；冻结为宿主侧不可变快照，而非沙箱自报。
- **RPC**：宿主发起（exec / vsock / 一次性 fd），沙箱内不暴露可被项目代码连接的管理 socket；无法做到则升级隔离或收缩能力（G2 协议评审）。
- **恢复/租约**：控制面签发、supervisor 执行、worker 向控制面续期；任一失联 fail-closed；旧 epoch 拒绝写入、事件、产物、模型调用与工具 RPC；重启不自动续跑有副作用步骤。
- **最小部署与独立故障域**：1 个控制面进程 + 1 个宿主 supervisor + 每运行 Run Worker/沙箱；supervisor 不与 worker 合并，worker/沙箱失联时仍能终止沙箱；模型 key 不进入 worker 与沙箱；模型网关、事件 outbox 可先为控制面内模块（DB 表 + 流式响应），不为 2 并发试点拆成独立微服务。D09=A 下不建审批状态机/一次性许可，仅保留工具执行强制点（能力/路径/配额/epoch/审计）。

## 4. Web MVP v0.1 架构与范围

```mermaid
flowchart LR
    B["浏览器"] --> N["Next.js 进程（App Router）<br/>页面 / Route Handlers / 会话 / 服务端授权"]
    N --> REPO["repository / 领域模块"]
    REPO --> DB[("apps/web/data/app.db（SQLite WAL）")]
    N --> ENG["演示执行器：run-queue + demo-scenario"]
    ENG --> Q["进程内队列：全局 2 / 租户 1 / 任务单活动运行"]
    ENG --> WS["运行工作区：内置 sample project 副本"]
    WS --> TEST["node --test（真实执行）"]
    ENG --> DIFF["unified diff / 产物文件"]
    DIFF --> DATA[("apps/web/data/artifacts（runs 工作区运行后清理）")]
    ENG --> REPO
```

### 4.1 进程与运行约束

- **单 Next.js 进程（含进程内后台 tick）**：页面、Route Handlers、会话与授权、数据访问、演示 runner、简易队列全部同进程；SQLite 通过 `node:sqlite` 打开（WAL、foreign_keys、busy_timeout），集中数据访问。首个认证页面/API 请求在 `getSession()` 中调用 `ensureQueue()` 启动队列并做启动对账；没有独立 worker/队列服务进程。
- **任务/运行 1:1 与调度**：MVP 每个任务只创建一个 run（`createTask` 同时插入 task 与唯一 run），没有重试、新运行、继续或取消入口；「同一任务同时仅 1 个活动运行」由 1:1 结构保证，队列按全局 ≤2、每租户 ≤1 限流（活动状态 = `preparing`/`running`/`verifying`）；进程内 FIFO 定时 tick（约 700ms），排队可在 `/tasks`、`/` 或任务详情查看，刷新/轮询获取状态。
- **状态机**：`queued → preparing → running → verifying → completed | failed`。`completed` 表示执行与检查流程已结束：检查 verdict 可以是 `passed` 或 `failed`（失败结论保存在 `run_checks`，不把 run 改成 failed）；仅当检查超时/异常（`interrupted`/`error`）或执行器内部错误时 run 为 `failed` 并写 `error_reason`。因此「执行完成」「检查通过」「用户接受」「实际采用」是四个独立事实。
- **重启语义**：重启后队列首次初始化时（首个认证页面/API 请求触发 `ensureQueue()`）把遗留的 `preparing`/`running`/`verifying` 运行标记为 `interrupted`（写事件与 `error_reason`），**不自动续跑**；仍处于 `queued`、尚未开始执行的运行在服务恢复后按队列继续等待/调度（未发生执行，不构成续跑；若要求排队也作废，需在 G2 明确）。v0.1 无 `cancelled` 状态与取消 API/UI；取消、重试、取消队列列为下一阶段（G2 前补齐取消语义与租约/fencing）。
- **执行器边界（RunEngine 契约）**：MVP 由 `run-queue.ts`（队列/状态机/事件/落库）与 `demo-scenario.ts`（修复/diff/检查/产物/清理）实现，尚未抽出独立 `RunEngine` interface 文件；G1/G2 接入 Pi 时先冻结接口，再以 `PiRunEngine` + supervisor + 沙箱替换。边界约束：输入为已鉴权的 run 标识与 scenario，输出只经数据层写事件、检查、产物与终态；页面/API 不依赖具体执行器；届时终态/verdict 捕获点从进程内执行器上移到 supervisor/控制面。

### 4.2 「真实」与「演示」边界

MVP 的威胁模型是单机受邀演示，Next 进程即 TCB；执行器只运行平台内置 sample project，不运行用户提交的代码、上传项目或任意命令。

| 能力 | v0.1 状态 | 说明 |
| --- | --- | --- |
| 内置 sample project（calculator，`add` 为 `a - b`） | 真实 | `fixtures/sample-project` 作为固定内置基线 v1（非内容寻址快照/无快照存储）；每次运行复制为独立工作副本；`fix` 确定性修复为 `a + b`，`diagnose` 不修改；不调用 LLM、不使用 Pi |
| 检查执行 `node --test` | 真实 | 固定 `node` + `--test`、30 秒超时、受限环境变量，捕获退出码/stdout/stderr/耗时；直接在宿主进程环境执行，**不是沙箱** |
| unified diff 与产物 | 真实 | `diff` 库比较基线与工作副本生成 unified diff；仅 `fix` 且确有改动时生成 `patch.diff`，`check-output.txt` 始终生成；落盘数据目录下 `artifacts/<runId>/`，登记哈希/大小，下载经鉴权 |
| 任务/运行/事件/检查/产物/分享/接受退回/采用/审计 | 真实 | 全部走 SQLite 持久化 + 服务端授权，非前端假数据 |
| 认证与会话 | 真实（最小实现） | scrypt 密码、随机 token 哈希入库、HTTP-only cookie、Origin 校验、仅种子账号；无自助注册 |
| 种子演示数据 | 真实 | 首次启动初始化 2 租户、5 账号、2 项目、3 个已完成任务（修复通过已接受/已采用；仅诊断检查失败；Beta 共享样例），登录即可看到状态 |
| LLM/Pi/模型网关；沙箱/隔离/审批/脚本/candidate/Git | 演示（不含） | 无模型调用、无 Pi、无 prompt/数据外发；无真实沙箱/审批/脚本/candidate/Git；见「未含功能」，G1/G2/P1 处理 |

**v0.1 未含功能**（按已接受的最小 P0 裁剪与 Web-first 顺序）：CLI 与通知；取消运行/取消队列、重试、多 run、继续/会话续写；候选版本/候选评审/基线导入与提升；运行内审批、项目登记脚本、一次性许可；Git 导入/PR；平台管理员跨租户运营、租户停用/邀请/密码重置；高可用、多节点、对象存储；SSO/MFA/邮件/自助注册；完整审计 UI 与导出；对象级共享到期、下载票据（MVP 共享为任务详情/结果级，无逐对象范围）；用户自定义项目包/上传/模板；真实隔离执行。其中多项在 v0.4 中属 P0，但在本路线中明确后移，不可把 MVP 当作这些能力的验收。

## 5. 数据模型（SQLite，MVP 基线）

`apps/web/data/app.db`（可用 `PI_AGENTS_DATA_DIR` 覆盖）；首次打开自动建表并在 `tenants` 为空时 seed；`meta.schema_version = 1`（无独立迁移框架，MVP 用 `CREATE TABLE IF NOT EXISTS`）；`PRAGMA journal_mode=WAL`、`foreign_keys=ON`、`busy_timeout=5000`。

| 表 | 关键字段 | 说明 |
| --- | --- | --- |
| `tenants` | id、name、slug、created_at | 租户隔离边界；MVP 无租户管理 UI |
| `users` | id、email、name、password_hash（scrypt）、created_at | 邀请制账号；不存明文密码 |
| `memberships` | tenant_id、user_id、role（`tenant_admin`/`member`）、created_at | 租户级角色；多租户用户可切换当前租户 |
| `sessions` | token_hash（PK）、user_id、created_at、expires_at | 只存 token 的 SHA-256；登出删除；无 revoked_at 列 |
| `projects` | id、tenant_id、name、description、baseline_version（`v1`）、sample_key（`calculator`）、check_template_id、created_at | 项目绑定固定内置基线 v1 与检查模板；无快照存储、上传/导入、基线替换 |
| `project_members` | project_id、user_id、role（`manager`/`executor`/`viewer`）、created_at | 项目级角色；成员管理仅 tenant_admin |
| `check_templates` | id、name、version、command、args_json、timeout_seconds、created_at | 平台预置 `node-test` v1.0.0（`node --test`，30s） |
| `tasks` | id、tenant_id、project_id、owner_id、title、goal、scenario（`fix`/`diagnose`）、input_version、acceptance_status、return_reason、adoption_status、adoption_note、accepted_at/by、created_at、updated_at | 任务默认私有；`owner` 才可接受/退回/分享/采用；无删除 |
| `runs` | id、task_id、tenant_id、project_id、status、engine（`demo`）、input_version、check_template_id/version、summary、error_reason、created_at/started_at/finished_at/updated_at | MVP 任务 1:1 run；状态见 §4.1 |
| `run_events` | id、run_id、seq、type、message、payload_json、created_at；唯一 `(run_id, seq)` | 运行时间线；按 seq 有序，供任务页/轮询展示 |
| `run_checks` | id、run_id、template_id/version/name、command、args_json、verdict、exit_code、duration_ms、stdout、stderr、started_at/finished_at、created_at | 平台检查记录；verdict `passed`/`failed`/`not_run`/`interrupted`/`error`；通过≠正确 |
| `run_artifacts` | id、run_id、kind、name、rel_path、sha256、size_bytes、created_at | 只有登记产物可下载；`kind` 为 `diff`/`log`；下载逐次鉴权 |
| `task_shares` | task_id、user_id、shared_by、created_at；主键 `(task_id, user_id)` | MVP 为任务详情/结果级共享给显式成员；无范围字段、无到期、无撤销记录（删除行即撤权）；接收者只读 |
| `audit_events` | id、tenant_id、actor_id、action、object_type、object_id、metadata_json、created_at | 关键操作留痕；无完整审计 UI；非 WORM/独立备份链 |

约束：所有业务表带租户/项目归属并可追溯；外键与唯一约束在 schema 中声明；时间统一 UTC 存储、展示按 Asia/Shanghai；schema 与 seed 以 `apps/web/src/lib/db.ts`、`seed.ts` 为准。G1/G2 将新增运行输入/基线/策略快照、审批（若 P1 启用）、租约/epoch、模板版本绑定等，不把 MVP 表结构当作目标模型。

## 6. 页面与 API

**页面**（App Router；页面数据主要由 Server Component 直接读库，变更走 API）：

| 路径 | 用途 | 关键授权 |
| --- | --- | --- |
| `/login` | 邮箱+密码登录、会话状态 | 未登录可访问；已登录跳转工作台 |
| `/` | 工作台：统计（进行中/排队、待复核、已接受、检查通过率）、最近任务、项目卡片；运行中自动刷新 | 仅当前用户可见数据 |
| `/projects` | 被授权项目列表（角色、基线、模板、任务/成员计数） | 当前租户；项目成员或 `tenant_admin` |
| `/projects/new` | 新建项目（绑定内置 calculator 与 `node-test`；创建者自动为 manager） | 仅 `tenant_admin` |
| `/projects/[id]` | 项目概览、成员管理（添加时选角色、移除）、可访问任务；未加入项目的 `tenant_admin` 仅见元数据 | 项目成员可读；成员增删仅 `tenant_admin`；无权项目 404 |
| `/projects/[id]/tasks/new` | 新建任务（标题/目标 + `fix`/`diagnose`）；仅 manager/executor，viewer 被重定向 | 项目 `manager`/`executor` |
| `/tasks` | 我的任务与共享给我的任务（全部/进行中/共享给我/待我复核） | 仅 owner 或显式共享接收者（且仍为项目成员） |
| `/tasks/[id]` | 任务详情 + 结果页：运行时间线、检查、diff、产物下载、接受/退回/采用、共享管理；运行中约 0.9s 自动刷新；共享接收者只读 | 仅 owner 或显式共享接收者；管理动作仅 owner |

根 layout 提供深色侧边栏与租户切换（多租户用户可见）；所有页面按会话鉴权，未登录跳转 `/login`。

**API**（Route Handlers，`runtime = "nodejs"`；变更请求统一校验 Origin + 会话；错误不回传其他租户内容；页面数据主要由 Server Component 直接读库，运行中由 `AutoRefresh` 定时 `router.refresh()`；变更后调用 API 并刷新；`GET /api/tasks/[id]` 供客户端读取/轮询）：

| 资源 | 端点 | 鉴权/授权要点 |
| --- | --- | --- |
| auth/session | `POST /api/auth/login`、`POST /api/auth/logout`、`POST /api/session/tenant` | 登录仅种子账号；切换租户须属于目标租户；变更请求校验 Origin；登录失败统一提示 |
| projects | `GET/POST /api/projects` | GET 返回当前租户内可见项目；POST 仅 `tenant_admin`（创建者自动成为 manager）；写审计 |
| members | `POST /api/projects/[id]/members`、`DELETE /api/projects/[id]/members/[userId]` | 仅 `tenant_admin`；POST 为 upsert（添加/更新角色）；只能添加当前租户成员；不能移除最后一名 manager；均写审计 |
| tasks | `POST /api/projects/[id]/tasks`、`GET /api/tasks/[id]` | 创建需项目 `manager` 或 `executor`；创建任务与唯一 run 并入队；GET 仅 owner/共享接收者（用于轮询），其余 404；**无 PATCH /api/tasks/[id]、无取消/重试端点** |
| shares | `POST /api/tasks/[id]/shares`、`DELETE /api/tasks/[id]/shares/[userId]` | 仅 owner；接收者须为同项目成员；接收者只读、不可转授 |
| acceptance/adoption | `PATCH /api/tasks/[id]/acceptance`、`PATCH /api/tasks/[id]/adoption` | 仅 owner；run 须 `completed`；退回必填原因（≤1000）；采用状态独立登记（≤500 备注）；接受/采用不等于检查通过 |
| artifacts | `GET /api/artifacts/[id]/download` | 每次请求实时鉴权；无权 404；校验存储路径在数据目录内；`Content-Disposition: attachment`、`Cache-Control: private, no-store`；全局 `nosniff`；**未写下载审计**（差距，见 §9） |

约定：未登录返回 401；读取/下载不可见对象与跨租户访问返回 404；同租户非 owner 调用任务管理动作返回 403（任务 ID 为随机生成，但未做全对象存在性混淆，A03 在 G2 补齐）；客户端提交的 tenant/project/owner 标识不产生权限；任务详情轮询使用 `GET /api/tasks/[id]`，不通过重新提交任务恢复观察。

## 7. 认证、会话与授权

- **口令**：`scrypt`（N=16384、r=8、p=1、keylen=64）+ 每用户 16 字节随机盐；比较使用 `timingSafeEqual`；仅存派生值；登录失败使用统一错误信息。
- **会话**：登录生成 32 字节随机 token；服务端只存 SHA-256 哈希（`sessions.token_hash`）；Cookie `pi_session`（TTL 7 天）与 `pi_tenant`（TTL 30 天）均 `HttpOnly`、`SameSite=Lax`、`Path=/`；`Secure` 仅在 `PI_AGENTS_COOKIE_SECURE=1` 时启用（本机 HTTP 演示默认关闭，生产必须开启）；服务端每次请求按哈希查有效且未过期会话；登出删除会话记录；不含 token 明文。
- **CSRF/Origin 与安全响应头**：状态变更请求校验 `Origin`（与 Host/部署地址一致才允许）；拒绝跨站表单/跨域变更；不开放宽泛 CORS。全局响应头由 `next.config` 设置：CSP（`script-src 'self' 'unsafe-inline'`，dev 额外 `'unsafe-eval'`；无 nonce）、`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY` + `frame-ancestors 'none'`、`Referrer-Policy`、`Permissions-Policy`、COOP/CORP；仍不宣称完整安全加固（无 CSP nonce、无 MFA、无登录限速、无 WAF）。
- **角色与边界**（最小实现）：
  - `tenant_admin`：创建项目（自动成为该项目 `manager`）、管理项目成员；**不因管理员身份默认读取他人私有任务**；项目元数据可见，任务正文仍须 owner 或显式共享；若并非项目 member，不能凭租户管理员身份创建任务。
  - 项目 `manager`：可创建任务（与 `executor` 相同）；候选评审/提升后移 P1，MVP 无额外私有读取权；成员管理仍由 `tenant_admin` 执行。
  - 项目 `executor`/`viewer`：executor 创建并执行自己的任务，查看自己的任务与显式共享结果；viewer 只读项目与共享结果，不能创建/执行/接受/退回/分享/采用。
  - 共享接收者：只读查看任务详情/结果/检查/产物；不可转授权；共享删除后立即失效；移除项目成员会删除其在该项目的 `task_shares`，任务列表/详情/下载对非 owner 均复验项目成员关系，失权后共享与产物访问失效；项目管理者/租户管理员不会因身份自动获得私有任务访问（租户停用/离职交接等全链路仍不在 MVP）。
  - 只有任务 owner 可接受、退回、分享、采用；被共享者不能代操作；接受/退回/采用以 run `completed` 为前提（检查可 failed）；退回必填原因，采用状态独立登记。
- **对象授权**：每个页面/Route Handler 均在服务端校验；按对象执行「会话 → 租户成员 → 项目/对象归属」链路（项目元数据、任务、共享、下载各有规则）；查询带租户/项目约束；跨租户/跨项目访问返回 404；下载与轮询每次复验，不信任客户端缓存可见性；授权逻辑集中在服务端模块，UI 只做体验性隐藏。
- **演示账号与邀请**：无自助注册、邀请/密码重置/SSO/MFA 流程；仅种子账号（密码统一 `demo1234`，仅演示；生产不得复用；登录页可一键选择演示账号）：`admin@acme.test`（Acme 租户管理员+项目管理者）、`dev@acme.test`（Acme executor）、`viewer@acme.test`（Acme viewer）、`admin@beta.test`（Beta 租户管理员+项目管理者）、`multi@demo.test`（Acme executor / Beta viewer，用于租户切换与跨租户验证）。

## 8. 演示执行器与 sample project

- **内置 sample project**：`apps/web/fixtures/sample-project` 为 calculator：`src/calculator.js` 的 `add(a, b)` 返回 `a - b`；`test/calculator.test.js` 用 `node:test` 断言 `add(2, 3) === 5` 等。不来自用户上传；MVP 无基线快照存储、导入或替换，`baseline_version` 固定 `v1`。
- **执行流程**：`POST /api/projects/[id]/tasks` 创建任务与 run 并入队（校验权限、每租户/全局并发）→ `queued` → `preparing`（复制 sample project 到数据目录下 `runs/<runId>/workspace`，默认 `apps/web/data`）→ `running`（`fix` 场景将 `a - b` 改为 `a + b`；`diagnose` 不修改）→ `verifying`（真实运行 `node --test`）→ 生成 diff 与产物 → 写事件/检查/产物/终态 → 清理工作区 → 释放槽位 → 调度下一个。
- **真实证据与确定性**：diff 来自 `diff` 库对基线与工作副本的比较（`createTwoFilesPatch`，按文件输出 unified diff）；检查来自真实 `node --test` 退出码（0 → `passed`，非 0 → `failed`，超时 → `interrupted`，异常 → `error`；30 秒超时）；产物为真实落盘文件（`patch.diff` 仅在 `fix` 有改动时生成，`check-output.txt` 始终生成；含哈希/大小）；事件带单调 `seq`；不使用 LLM/网络/随机分支，相同输入得到相同修复与检查结论（时间戳/运行 ID/耗时除外）。
- **终态映射与清理**：检查 `passed` 或 `failed` → run `completed`（检查结论另看 `run_checks.verdict`）；检查 `interrupted`/`error` 或执行器内部错误 → run `failed`；服务重启时遗留的执行中运行 → `interrupted`。工作副本在 `finally` 中清理；检查失败仍登记检查输出；`diagnose` 种子任务即「run completed + check failed + 待复核」；不把「执行结束」等同「检查通过」，也不把「通过」等同「正确」或「已采用」。
- **信任边界**：`node --test` 运行平台内置测试，不是不可信项目代码；执行环境是宿主进程/环境，没有沙箱、无独立 UID/命名空间、无网络隔离；子进程使用最小环境变量（PATH、SystemRoot、TEMP/TMP、NODE_ENV=test）；不得据此声称具备隔离能力，也不得在 MVP 接受用户提供的项目代码或任意命令。

## 9. 安全边界与 demo-only

MVP 的威胁模型是「受邀、非对抗的演示用户 + 平台内置可信样例 + 单机单进程」。它验证产品对象、授权、持久化与交付闭环，**不是生产安全实现**。

| 控制 | MVP 状态 | 说明/差距 |
| --- | --- | --- |
| 登录、口令哈希、token 哈希、HTTP-only cookie、登出 | 最小实现 | 无 MFA、SSO、邮件验证、密码找回、登录限速/锁定（对外前需补）；`Secure` 仅由 `PI_AGENTS_COOKIE_SECURE=1` 开启 |
| CSRF/Origin、CSP/安全响应头 | 实现（最小加固） | 变更 API 校验 Origin；全局响应头含 CSP（`unsafe-inline`、无 nonce）、`nosniff`、`X-Frame-Options: DENY`/`frame-ancestors 'none'`、`Referrer-Policy`、`Permissions-Policy`、COOP/CORP；无 MFA/登录限速/WAF |
| 租户/项目/对象授权、任务默认私有、owner-only 动作 | 实现 | 覆盖 MVP 对象；同租户非 owner 管理动作 403、不可见读取 404，依赖不可枚举 ID，非完整防存在性泄露（A03/G2）；不等于 A03/A05 全对象矩阵 |
| 失权即失效（项目成员移除/共享撤销） | 项目内共享访问已实现 | 移除成员会删除其在该项目的 `task_shares`；任务列表/详情/下载对非 owner 均复验项目成员；共享删除立即生效；**owner 被移出项目后仍可访问自己的任务/产物**（owner 分支不复验项目成员），租户停用/离职交接等全链路未含（G2） |
| 执行隔离、沙箱、资源限制 | **无** | 只执行内置 sample；无 Docker/gVisor、无网络隔离、无独立 UID/进程资源限制 |
| Pi/LLM、模型网关、密钥管理 | **无** | 无模型请求与平台模型 key；无 prompt/数据外发 |
| 运行内审批/脚本/一次性许可 | **无**（P1） | 按 D09=A 后移；无 Agent 工具调用，无工具执行强制点 |
| 冻结/不可变快照、verdict/终态/产物捕获 | 演示级 | 工作区复制 + 执行器内捕获；**无宿主侧冻结/不可变快照**，diff 在工作副本上计算；非 worker 外捕获；G2 补齐 |
| 租约/fencing、恢复、取消/重试、高可用 | **无** | 无 cancel API/UI/状态（排队后只能等待）；单进程 + 本地 SQLite；重启时 `preparing/running/verifying` 标 `interrupted`、不续跑（`queued` 未开始执行，恢复后继续调度）；无多节点/HA；下一阶段补取消/重试 |
| 审计与备份/恢复 | 最小实现/手工 | 登录、租户切换、项目/成员、任务创建、接受/退回/采用、共享增删写 `audit_events`；**下载未写审计**；非 WORM/独立备份链、无完整审计 UI；备份 `apps/web/data/` 为手工 runbook，无自动备份与已演练 RPO/RTO（G2 前完成一次恢复演练） |
| 密钥/敏感数据与内容安全 | 最小实现 | 不把生产 secret 写进 DB/仓库；`.env*`、`data/` 忽略；`demo1234` 仅公开演示数据；diff/检查输出按文本展示与转义，无上传内容渲染/HTML 导出 |

**明确不能宣称**：满足 A01–A26；具备生产级认证/授权；Pi 1.10.0 已集成；真实沙箱隔离；通过 G1/G2；可对外试点；Docker/gVisor 等隔离结论。MVP 可支撑的是内部演示与 G1/G2 的界面/数据基础。

## 10. 与 v0.4 / G1–G2 的桥

| MVP 组件/对象 | v0.4 对应 | 下一步与门禁 |
| --- | --- | --- |
| 会话/登录、角色、对象授权、审计 | F01/F02/A03/A05/F11 | G2 补全授权矩阵与负向用例；评估 Better Auth/OIDC；Tier 0 授权项 |
| 项目、成员、任务、运行、事件 | F04/F09/§6.2 | 迁移到目标运行状态机（准备中/收尾中/租约/epoch）；G2 验证取消/重启/中断 |
| 检查模板、`run_checks` | F06/§6.5 | G3 将模板版本绑定、冻结快照最终检查、平台 verdict 捕获与聚合落到 supervisor；MVP 仅内置单模板 |
| diff、`run_artifacts`、下载 | F10/§6.6 | G2/G3 改为宿主侧提取与登记、内容寻址、预算与防越界；下载实时授权保留 |
| 共享、接受/退回/采用 | F10/§3.2/A13 | MVP 为任务级显式共享，项目成员移除已使共享失效；试点前补全对象级共享矩阵、下载审计、租户级失权；到期/票据仍 P1 |
| 演示执行器（`run-queue`/`demo-scenario`） | F08/F13/§7.1/§7.3 | G1/G2 冻结 `RunEngine` 接口后换 `PiRunEngine` + supervisor + 沙箱 + 模型网关；保留执行器边界 |
| 单进程队列 | D11/§9.1 | G2 代以持久队列/租约/fencing；容量测试后定全局并发（初值 2）与配额；补取消/重试 |
| 无审批 | D09=A/F07/§6.3/§6.7 | P1 再启用时按 v0.4 §6.3 与 C-1 协议评审；同时保留工具执行强制点设计 |

**G1（按 v0.4 §13.1 + 重新评估修订）**：E1（Pi 默认加载/配置隔离）、E3（模型凭证与受限出口）、B 拓扑信任边界证伪（凭证不可达、沙箱不能直连 RPC/伪造 verdict、宿主侧冻结-检查-提取一致、终态不由沙箱产出）。D09=A 后 E2 不含审批机器，改为不可用能力拒绝 + 工具/执行强制点 + 凭证/事件/结果边界。不以「A01–A26 全过」为 G1 条件。

**G2（按 v0.4 §13.1 与 C-03/C-06）**：沙箱选型与目标服务器实测；冻结/检查/提取/终止顺序与负向用例；RPC 通道（宿主发起、无沙箱内管理 socket 或独立 UID+0600）；租约/续期/fencing/epoch 传播；模型网关计数与限额；撤权/取消/回收；备份恢复演练与审计保留；轻量用户走查可在 G2 进行。G2 前拍板 D09/P0-P1/D14/预算等事项。

**MVP → G1/G2 必须补的机制**：宿主侧不可变冻结快照与「冻结→检查→提取→终止」顺序；宿主发起 RPC；verdict/终态/产物登记上移到 supervisor/控制面；租约/fencing/epoch；每运行 Run Worker + 沙箱；独立模型网关与运行级 token；取消/重试与队列取消；失权即失效全链路（owner 移除后的自有任务访问、租户停用/离职交接）；登录限速/WAF/CSP nonce 等加固；备份恢复演练与审计保留；审批若 P1 重启则补一次性许可与工具执行强制点。

**Tier 0/1 与 P0/P1**：Tier 0（试点准入核心）覆盖隔离/沙箱、授权与撤权、终态/回收、核心纵向切片、删除恢复、内容安全、Pi SDK 核心、备份演练等，MVP 只覆盖其中产品闭环与授权的一小部分；Tier 1（试点期或真实数据前补齐）覆盖治理扩展、候选/共享完整流程、部分 A 项、未建格式标 N/A；不把全量 38 项 A 当唯一准入。P0 保留不可变基线、文件/检查、结果交付、对象级共享、租户/项目 RBAC、审计、备份演练；P1 后移审批/脚本、候选提升、管理员治理、共享到期/票据、自动保留/恢复。

**需在 G1/G2 拍板（未决）**：Pi 精确版本/commit/integrity 与许可证；隔离技术（Docker/gVisor/microVM）与 RPC 通道；supervisor 进程模型与租约参数（D11/D17）；模型供应商与数据政策（D05）；目标技术栈、样例项目与任务集、价值阈值（D06）；D14 Git 只读导入（G2 前）；认证升级（Better Auth/OIDC）；PostgreSQL 迁移时点；P1 审批是否/何时重启；CLI 时点；试点签署与准入。

## 11. 版本管理

PRD 与软件版本分离：PRD 用 `v0.x`，已有 `prd-v0.4`（`main` 的 `ba4c34f`）；Web MVP 软件版本 `0.1.0` 已发布（`web-v0.1.0`，2026-12-15；随 `feat/web-first-mvp` 合并 `main`，合并 SHA 见仓库历史，分支按 versioning 可删除）。提交遵循 Conventional Commits，CHANGELOG 按 Keep a Changelog 维护。分支、发布检查单、回滚与忽略规则见 [versioning.md](versioning.md)。本 ADR 与 versioning 是 D-R4 拆分文档的第一步，v0.5 再统一收敛 v0.4 与已接受裁剪。

本地验证（2026-12-15）：`pnpm install --frozen-lockfile`、`pnpm test`（4 文件 10 项）、`pnpm build`（Next.js 16.5.1，含 TypeScript 检查与打包）、`pnpm smoke`（15 项）通过；完成浏览器人工走查（Chrome via Playwright，非 CI）与重启中断验证。证据截图在 `docs/engineering/screenshots/`（`login`、`dashboard`、`projects`、`project-detail`、`task-detail`、`task-checks`、`new-task`、`mobile-dashboard` 等）；未纳入自动化浏览器 E2E、渗透、容量或恢复演练。

## 12. 风险、未决与备选方案

| 风险 | 影响 | 应对 |
| --- | --- | --- |
| 把 MVP 演示误当「可试点 P0」 | 对外承诺/验收失真 | 文档与 UI 明确 demo-only；CHANGELOG 只列已实现；试点前按 Tier 0/G1–G3 验收 |
| 宿主执行 `node --test` 被当作隔离 | 安全结论错误 | 只运行内置可信样例；禁止上传/用户代码；G1/G2 用沙箱替换执行器前不做不可信执行 |
| 单进程队列、重启与取消/重试缺失 | 排队后无法中止；与 v0.4 取消语义有差距 | 执行中运行重启标 `interrupted`、不续跑；取消/重试/取消队列列下一阶段（G2 前补）；文档/UI 不宣称支持 |
| 认证与 SQLite 技术债 | 安全/维护、并发与恢复限制 | 集中实现 + 单测；数据访问集中；备份手册；G2 评估 Better Auth/OIDC 与 Postgres；不宣称生产认证 |
| 范围回流（审批/候选/治理） | 重蹈过重覆辙 | 坚持已确认的 P0/P1 边界；新增能力先更新 ADR/评审与预算 |
| Next.js 框架耦合 | 后续抽离 API/worker 成本 | 页面不直接依赖执行器；授权/数据访问集中；Route Handlers 按资源边界，G1 视需要拆 Control Plane |
| Pi/隔离集成成本被低估 | G2 延期 | 按工程再审 26–42 人日估 G1–G3；先做 E1/E3 与信任边界证伪；不足预算降级内部 alpha |

**备选方案（当前不选，保留重评条件）**：
- **Vite + Fastify + React Router**：前后端边界更清晰、API 框架轻；但 MVP 需要快速做出多页面 + 会话 + 表单 + SSR 体验，Next.js 一体交付更快；若 G2 需要拆出独立 Control Plane/worker 或前端需独立部署，再评估。
- **PostgreSQL（现在切换）**：并发与运维成熟；但 MVP 单机演示用 SQLite 成本最低；数据访问层集中使迁移可控；在需要多节点/并发写入/真实备份 SLA 时迁移。
- **Better Auth / Auth.js / 企业 OIDC（现在替换）**：成熟会话与 SSO；但 MVP 无外部身份依赖、且需受邀演示内最小闭环；G2 评估替换，企业 SSO 另行设计。
- **Durable + pi-env**：有 checkpoint/replay/持久审批；但属 Experimental、与 coding-agent 路线不同；按 v0.4 D16 仅作时间盒 spike，不默认切换。
