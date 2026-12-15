# Pi 企业级智能体平台

这是一个基于 Pi SDK 二次开发的企业级智能体项目。当前仓库已经包含：

- **产品与实现契约**：PRD v0.4、v0.3 评审、v0.4 一致性与 Superpowers 重新评估；
- **Web MVP v0.1.0**（`apps/web`）：一个可真实操作的网页竖切片，走通「任务 → 运行 → 检查 → 差异/产物 → 共享 → 复核/接受/采用」闭环；
- **工程文档与版本管理**：Web-first 技术路线 ADR、版本管理策略、CHANGELOG、精选截图。

> **重要边界**：Web MVP 是内部演示，**不是可试点 P0**。它使用确定性演示执行器，不调用 LLM、不使用 Pi、没有真实沙箱；**不能**据此宣称满足 A01–A26、已完成 G1/G2 或通过安全认证。真实 Pi、隔离沙箱、模型网关、supervisor 与冻结/捕获机制属于 G1/G2。

## 快速开始

环境：Node.js ≥ 24（验证于 24.22.3）、pnpm 11（验证于 11.28.5）。

```bash
pnpm install
pnpm dev          # http://127.0.0.1:3000
# 或：pnpm build && pnpm start
```

首次访问会自动创建 `apps/web/data/app.db`（SQLite WAL）并写入演示数据；**重置演示数据**：停止服务后删除 `apps/web/data/`。可用 `PI_AGENTS_DATA_DIR` 覆盖数据目录；HTTPS 部署时设置 `PI_AGENTS_COOKIE_SECURE=1`。

### 演示账号

登录页可一键选择演示账号；密码统一为 `demo1234`（仅演示数据，生产不得复用）。

| 账号 | 租户 / 角色 |
| --- | --- |
| `admin@acme.test` | Acme Labs · 租户管理员、项目管理者 |
| `dev@acme.test` | Acme Labs · 执行成员 |
| `viewer@acme.test` | Acme Labs · 只读成员 |
| `admin@beta.test` | Beta Studio · 租户管理员、项目管理者 |
| `multi@demo.test` | Acme 执行成员 / Beta 只读成员（用于租户切换） |

### 验证命令

```bash
pnpm test         # Vitest：授权、演示执行器、diff/检查/产物、口令/令牌、UI 工具（4 文件 10 项）
pnpm build        # Next.js 生产构建（含 TypeScript 类型检查）
pnpm smoke        # 需先 pnpm start；HTTP 冒烟脚本（登录/安全头/任务/队列/共享/越权/租户隔离等 15 项）
```

发布检查与结果见 [版本管理策略](docs/engineering/versioning.md) 与 [CHANGELOG](CHANGELOG.md)。

## Web MVP 能做什么

- **认证与租户**：邮箱+密码登录/退出；5 个种子账号；多租户用户可在侧边栏切换当前租户；最短会话认证（scrypt、随机 token 哈希入库、HttpOnly/SameSite=Lax Cookie、变更请求 Origin 校验）。
- **项目与成员**：租户管理员创建项目、添加/移除项目成员并分配 `manager`/`executor`/`viewer`；项目绑定内置 Calculator 示例基线与 `node-test` 检查模板。
- **任务与运行**：提交 `fix`（修复示例缺陷并检查）或 `diagnose`（仅运行基线检查）任务；进程内队列按全局 2、每租户 1 调度；运行中自动刷新；重启后未完成执行标为“已中断”，不自动续跑。
- **真实证据**：真实复制工作副本、执行 `node --test`、生成 unified diff 与 `patch.diff` / `check-output.txt`、记录 SHA-256 与事件时间线。**执行器在宿主上运行平台内置样例，不是沙箱。**
- **结果与协作**：仅任务所有者可接受、退回（必填原因）、登记实际采用、管理共享；任务默认私有，仅所有者与显式共享成员可见；被共享者只读；被移出项目后共享与产物访问立即失效。
- **安全响应头**：CSP（无 nonce）、`nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy`、`Permissions-Policy`、COOP/CORP；下载经逐次授权与路径校验。
- **不做**：LLM/Pi、模型网关、真实沙箱、自由 Shell/包安装/外网、审批/项目登记脚本、候选/基线提升、Git 导入、CLI、平台管理员、租户停用/邀请/SSO/MFA、取消/重试、高可用。

## 截图

![工作台](docs/engineering/screenshots/dashboard.png)

![任务详情：时间线、差异、检查与复核](docs/engineering/screenshots/task-detail.png)

更多：[登录](docs/engineering/screenshots/login.png)、[项目列表](docs/engineering/screenshots/projects.png)、[项目详情](docs/engineering/screenshots/project-detail.png)、[检查与产物](docs/engineering/screenshots/task-checks.png)、[新建任务](docs/engineering/screenshots/new-task.png)、[移动端](docs/engineering/screenshots/mobile-dashboard.png)。

## 当前方向

- **Web 优先**，CLI 暂缓；先把可真实操作的网页闭环做出来，再进入 G1/G2。
- **按 Superpowers 重新评估裁剪**：D09=A（V1 模板-only；项目登记脚本与运行内审批后移 P1）、最小可试点 P0、候选/治理后移、Tier 0/1 门禁；预算按 2–3 FTE 与简化 P0 规划（详见评估与 ADR）。
- **目标架构仍是拓扑 B**：可信 Run Worker 运行 Pi 循环与平台工具；控制面是审批/许可（若 P1 重启）权威；可信工具网关执行前强制；独立模型网关；每次运行的沙箱只执行不可信文件/命令/检查；verdict/终态/产物由 supervisor/控制面捕获；冻结采用宿主侧不可变快照。
- **P0 安全骨架保留**：能力矩阵、沙箱无凭证/无网/无 Pi 会话、宿主 supervisor/租约/fencing、检查契约、对象级授权与失权失效、审计/恢复、残留风险披露。

## 文档

- 工程：
  - [Web-first 技术路线 ADR](docs/engineering/2026-12-15-web-first-technical-route.md)
  - [版本管理策略](docs/engineering/versioning.md)
  - [CHANGELOG](CHANGELOG.md)
- 产品：
  - [产品需求文档 v0.4（当前完整契约讨论稿，待 v0.5 收口）](docs/product/2026-12-15-enterprise-agent-prd-v0.4.md)
  - [v0.3 实现思路评审报告](docs/product/2026-12-15-enterprise-agent-prd-v0.3-review.md)
  - [v0.4 Superpowers 重新评估（fresh-eyes）](docs/product/reviews/v0.4-superpowers-reevaluation.md)
  - [评审与实现契约底稿](docs/product/reviews/)：产品/架构/安全/Pi 评审、封闭原型验证计划、v0.4 一致性复核与处置对照

## 版本与发布

| 轨道 | 当前版本 | Tag |
| --- | --- | --- |
| 产品/需求文档 | v0.4（下一版 v0.5 收口裁剪与拆分） | `prd-v0.4` |
| 软件/Web | 0.1.0（Web MVP，内部演示） | `web-v0.1.0` |

说明：v0.4 正文仍写 D09=B-narrow；用户已确认按 Superpowers 建议改为 D09=A 等裁剪，记录在 [重新评估](docs/product/reviews/v0.4-superpowers-reevaluation.md)、[ADR](docs/engineering/2026-12-15-web-first-technical-route.md) 与 [CHANGELOG](CHANGELOG.md)，待 v0.5 统一对齐。不得用 MVP 或本 README 降低 v0.4 的安全不变量。
