# Pi 企业级智能体平台

这是一个基于 Pi SDK 二次开发的企业级智能体项目。当前仓库处于产品需求与实现契约阶段，尚无应用源码。

## 当前方向

- Web 与远程 CLI 共用任务和权限体系。
- 按租户、项目和成员授权访问。
- 每次 Agent 运行使用独立沙箱，限制文件、进程、网络、凭证和资源；采用拓扑 B：可信 Run Worker 运行 Pi 循环与平台工具，控制面审批服务判定并签发一次性许可、可信工具网关校验并原子消费，模型调用经独立模型网关，沙箱只执行不可信工具/命令。
- 第一版能力：平台检查模板自动执行（可运行项目测试代码）、项目登记固定脚本逐次批准；任意命令、自由 Shell、包安装、外部网络与工作区外写入禁止。
- 智能体运行时方向：直接基于 `@earendil-works/pi-coding-agent` 二次开发；具体版本、许可证、隔离方案与集成方式需在 G1 技术验证中冻结。

## 文档

- [产品需求文档 v0.1](docs/product/2026-12-14-enterprise-agent-prd-v0.1.md)
- [产品需求文档 v0.2](docs/product/2026-12-14-enterprise-agent-prd-v0.2.md)
- [产品需求文档 v0.3](docs/product/2026-12-15-enterprise-agent-prd-v0.3.md)
- [产品需求文档 v0.4（当前）](docs/product/2026-12-15-enterprise-agent-prd-v0.4.md)
- [v0.3 实现思路评审报告](docs/product/2026-12-15-enterprise-agent-prd-v0.3-review.md)
- [v0.4 Superpowers 重新评估（fresh-eyes）](docs/product/reviews/v0.4-superpowers-reevaluation.md)
- [评审与实现契约底稿](docs/product/reviews/)：产品、架构、安全、Pi 集成评审、封闭原型验证计划，以及 v0.4 一致性复核与[处置对照](docs/product/reviews/v0.4-consistency-resolution.md)

在产品范围、实现契约确认与 G1–G3 技术验证完成前，本仓库不代表已有可运行实现或安全认证。
