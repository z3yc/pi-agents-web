# Pi 架构与源码学习导读

阅读基线：2026 年 12 月 10 日，提交 `b097416cc66f5690f33d573d4ffd4f6f7ef9816c`。本次通过 `git ls-remote upstream refs/heads/main` 核实，本地 HEAD 与上游 `main` 一致。核心包的 `package.json` 标注版本为 `1.9.0`；本文讲的是这个源码快照，并不据此判断 npm 最新发布版。

Pi 的核心工作是：把用户输入、模型响应、工具执行和历史记录连接成一个可以继续运行的会话。先弄懂一条消息怎么走完，再看扩展、压缩和应用框架，会比从目录逐个读起更容易。

## 1. 先建立分层概念

当前仓库是 monorepo：多个可独立复用的包与应用放在一个仓库里，通过根目录的 npm workspaces 管理。下面是职责地图；每一行不代表严格的上下级依赖。

| 目录 | 负责什么 | 学习时要回答的问题 |
| --- | --- | --- |
| `packages/ai` | 模型目录、服务商、认证、统一消息和流式响应 | 如何把不同模型 API 变成同一种消息流？ |
| `packages/agent` | 内存中的 agent 状态、模型/工具循环、事件和消息队列 | 模型提出工具调用以后，谁来执行和继续？ |
| `packages/coding-agent` | CLI、SDK、会话文件、编程工具、资源与扩展、交互模式 | 如何把通用 agent 组装成可使用的编程助手？ |
| `packages/tui` | 终端组件、输入、布局、差量渲染 | 如何把事件显示到终端？ |
| `packages/durable` | 可持久化的会话、任务、文档和恢复机制 | 任务如何跨进程重启继续运行？ |
| `packages/chord` | 跨进程对象、契约、文档、存储、链接、插件与客户端 | 多个进程和界面如何共享同一组应用对象？ |
| `packages/env` | 执行环境的连接与操作 | 工具在哪台机器、哪个环境里执行？ |
| `packages/schema` | JSON Schema 构造、类型推导与校验 | 如何约束工具参数等结构化数据？ |
| `packages/mcp` | MCP 客户端及连接能力 | 如何接入外部 MCP 工具服务？ |
| `packages/codemode` | 让代码组合调用工具的运行能力 | 如何让一次代码执行编排多次工具调用？ |
| `packages/telemetry` | 可替换的观测协议与适配器 | 如何记录运行过程、成本和诊断？ |
| `packages/evals` | 评测运行和实验工具 | 如何比较 agent 的实际任务表现？ |
| `apps/*` | 建立在基础包上的应用和平台壳 | 应用如何组织用户、会话、插件和界面？ |

经典 CLI 的主要调用关系：

```mermaid
flowchart TD
    CLI[cli.ts / main.ts] --> R[AgentSessionRuntime 与 Services]
    R --> SDK[createAgentSession]
    SDK --> S[AgentSession：会话编排]
    S --> A[Agent：内存状态和消息队列]
    A --> L[agent-loop：请求与工具循环]
    L --> F[注入的 streamFn]
    F --> M[ModelRuntime / pi-ai Models]
    M --> P[Provider / API 适配器]
    P --> LLM[模型服务]
    L --> T[工具 execute]
    T --> OS[文件 / 进程 / 远程操作]
    A --> E[Agent 事件]
    E --> S
    S --> SM[SessionManager：会话树与 JSONL]
    S --> UI[Interactive / Print / JSON / RPC]
    UI -->|仅 Interactive| TUI[pi-tui：终端渲染]
```

图中的 `streamFn` 是一个函数接口。Agent 只要求它提供统一模型事件流；SDK 把实际的 `ModelRuntime.streamSimple()` 接在这里。这样通用循环不必知道 CLI 的认证、配置和模型注册细节。

## 2. 用“读取 README 并总结”走一遍

假设用户输入：`读取 README.md，解释这个项目做什么。`

1. **接收输入。** 交互界面调用 `AgentSession.prompt()`；命令、模板、图片和扩展输入钩子会在相应阶段处理。
2. **准备会话。** AgentSession 根据当前配置和历史处理上下文检查、系统指令与工具，然后调用 `Agent.prompt()`。
3. **启动一次运行。** Agent 将用户消息加入本次运行；循环准备模型请求，依次进行上下文变换和模型消息转换。
4. **请求模型。** SDK 注入的流函数进入 ModelRuntime 和 pi-ai，完成服务商选择、认证、协议适配。
5. **接收工具调用。** 模型可能返回一个 `toolCall`，例如 `{ name: "read", arguments: { path: "README.md" } }`。此时它表达的是调用意图。
6. **执行工具。** agent-loop 找到已注册工具，准备并校验参数，经过工具钩子后调用 `execute()`；`read` 的操作实现负责读取文件。
7. **补回结果。** 工具输出成为与调用 ID 对应的 `toolResult` 消息，追加到上下文。正常情况下，工具结果会触发下一轮模型请求。
8. **生成答案。** 模型读到文件内容后给出解释；如果没有工具、排队消息或钩子要求继续，本次运行结束。
9. **记录和显示。** 过程中的事件让 AgentSession 持续处理会话记录与界面通知，终端也持续展示增量内容。它们贯穿运行过程，并非全部等最后一步才发生。

对应阅读入口：

- [CLI 启动](packages/coding-agent/src/main.ts)：`main()`。
- [SDK 组装](packages/coding-agent/src/core/sdk.ts)：`createAgentSession()`。
- [会话编排](packages/coding-agent/src/core/agent-session.ts)：`AgentSession.prompt()`。
- [内存运行入口](packages/agent/src/agent.ts)：`Agent.prompt()`、`processEvents()`。
- [核心循环](packages/agent/src/agent-loop.ts)：`runLoop()`、`streamAssistantResponse()`、`runToolCall()`。
- [一个完整工具](packages/coding-agent/src/core/tools/read.ts)：`createReadToolDefinition()`。

## 3. 三个容易混淆的对象

| 对象 | 保存/管理的内容 | 边界 |
| --- | --- | --- |
| `Agent` | 当前消息、流式草稿、运行状态、待执行工具和排队消息 | 通用运行时，不负责 JSONL 会话文件或终端界面 |
| `AgentSession` | Agent 与模型配置、工具、扩展、压缩、重试、会话记录之间的协作 | 编程助手的业务编排层 |
| `SessionManager` | 带 ID、父节点关系的会话条目、当前分支和文件存储 | 负责历史组织与重建，不执行模型/工具循环 |

补充两个新版启动概念：`AgentSessionRuntime` 管理当前会话运行时及其切换；Services 组装与工作目录相关的配置、模型和资源服务。SDK 的 `createAgentSession()` 才进一步构造 Agent 与 AgentSession。

## 4. 读消息类型，而不只读函数

先看 [pi-ai 的类型](packages/ai/src/types.ts)，再看 [Agent 类型](packages/agent/src/types.ts)。

- `Message`：统一的 `system`、`user`、`assistant`、`toolResult` 消息。
- `AgentMessage`：在模型消息之外，允许应用扩展自定义消息。
- `ToolCall`：模型在 assistant 内容中声明的工具调用，包含名称、调用 ID 和参数。
- `AgentTool`：本地注册的工具对象；包含模型能看到的 schema，也包含真正执行的函数。
- `ToolResultMessage`：执行后的模型消息，通过调用 ID 与请求对应。
- `AssistantMessageEvent`：一次模型响应的增量协议，例如 `text_delta`、`toolcall_end`、`done`。
- `AgentEvent`：更高一层的运行事件，例如 `agent_start`、`turn_end`、`tool_execution_end`。

工具结果中三个字段的用途不同：`content` 供模型读取，`details` 供界面/诊断使用，`structuredContent` 供 codemode 等程序调用方使用。读工具时先辨认这三条信息通路。

**run 与 turn：** 一次成功启动的 `Agent.prompt()` 或 `Agent.continue()` 驱动一次底层 run；一个 AgentSession 会话运行可能因重试、压缩恢复等包含多个底层 run。每个 run 可以包含多个 turn。一个 turn 包含一次模型回答，以及这次回答触发的工具结果。用户发送一条消息，不意味着只调用一次模型；会话忙时的 `AgentSession.prompt()` 也可能只是将消息排队。

## 5. 上下文是怎样形成的

模型实际能看到的上下文，与完整会话文件、屏幕显示的历史不是同一份数据。

```text
SessionManager 中的当前分支
  → 应用压缩摘要、上下文编辑等规则重建模型历史
  → AgentMessage[]
  → transformContext：筛选、裁剪或改写本次上下文
  → convertToLlm：转成模型能理解的 Message[]
  → normalizeContext：把 prompt / tools 简写规范化
  → Provider 请求
```

`transformContext` 处理应用级消息，`convertToLlm` 处理“哪些内容可以发给模型、如何表示”。转换结果不会自动替换完整历史。例如一条仅用于 UI 的自定义消息，可以保留在会话中而在请求时被滤掉。

新版的重要变化是 **system 消息也属于 transcript（消息历史）**：

- `Context.systemPrompt` 和 `Context.tools` 仍可作为调用简写。
- 到 API 边界时，它们会被规范化为开头的 system 消息。
- 会话中的后续 system 消息可以更新指令片段、添加或移除工具。
- 当前 system prompt 和工具声明通过重放这些变更得到。
- 不支持会话中途 system 消息的模型 API，由适配层合并为它支持的形式。

对应代码：[transcript.ts](packages/ai/src/utils/transcript.ts) 的 `normalizeContext()`、`getCurrentTools()`、`getCurrentSystemMessage()`、`resolveTranscript()`。可执行的工具对象仍由 Agent 的工具集合持有；消息历史中记录的是工具声明。

## 6. 模型层：Models、Provider 与 API

这三个名词各有一层含义：

```text
Models：应用注册了哪些服务商，以及如何解析认证、准备请求
  → Provider：某个服务商的目录、认证方式与操作实现
    → Model.api 对应的实现：如何编码请求、解码响应
```

例如 `openaiProvider()` 把模型目录、API key/OAuth 认证方式和 Responses API 实现连接起来。不同服务商可以使用同一种兼容协议；一个服务商也可以支持多种协议和模型操作。

阅读 [models.ts](packages/ai/src/models.ts)：

1. `createModels()` 创建独立集合；默认凭据与目录存储在内存中，应用可注入持久化实现。
2. `ModelsImpl.stream()` / `streamSimple()` 规范化上下文、解析认证，然后转给相应 Provider。
3. `createProvider()` 根据 `model.api` 分发到具体实现。
4. `complete()` / `completeSimple()` 等待同一个请求的流的最终结果。
5. 动态目录先恢复缓存再联网更新；刷新代次和发布队列防止旧请求覆盖新目录。

`streamSimple()` 接受跨服务商统一的推理等选项；`stream()` 可使用具体 API 的选项。`ModelRuntime` 在这个基础上加入 coding-agent 的配置、扩展服务商和模型选择能力。

**不要照旧教程寻找主入口 `src/stream.ts` 或依赖默认的全局注册表。** 当前核心入口是 [ai/src/index.ts](packages/ai/src/index.ts)，厂商工厂在 `providers/*`，协议实现在 `api/*`；旧全局接口集中到 `compat` 子入口。CLI 内仍有使用兼容接口的接缝，读到它们时需要顺着实际注入的 `streamFn` 继续看。

## 7. 流式响应为什么既能显示过程又能拿到结果

[event-stream.ts](packages/ai/src/utils/event-stream.ts) 同时提供两种读取方式：

```typescript
// 示意：response 是一次模型请求返回的 AssistantMessageEventStream。
for await (const event of response) {
  // 增量更新界面，例如追加 text_delta。
}
const finalMessage = await response.result();
// 检查 finalMessage.stopReason，区分正常完成、错误、取消等情况。
```

`result()` 不要求调用者先把所有事件消费一遍；完整结果由终止事件确定。`complete()` 因而可以只等待结果。事件队列本身是消费队列，不是给多个监听者分别复制事件的广播器。

要分清两层协议：模型流里 `done/error` 对应一条 assistant 消息的终止；Agent 的 `agent_end` 对应整个多轮运行的结束。流中的 `partial` 是会持续更新的响应对象，不能把它当作事件发生时的不可变快照。

## 8. 工具：从声明到本机操作

以 [read.ts](packages/coding-agent/src/core/tools/read.ts) 为例，按下面顺序读：

```text
readSchema：声明 path / offset / limit
  → createReadToolDefinition：提供说明、schema、execute 和展示信息
  → wrapToolDefinition：转成通用 AgentTool
  → agent-loop：准备参数、校验、钩子和执行
  → ReadOperations：具体文件访问
  → content / details / structuredContent
```

`ReadOperations` 将“读取文件”的工具语义与本地文件系统操作分开，可以被远程操作实现替换。工具使用执行时会话的 cwd 解析相对路径；文本会先应用 offset/limit，再限制返回大小，避免工具输出占满模型上下文。

新版 Agent 默认允许并行工具执行。若全局要求串行，或同批有工具声明 `executionMode: "sequential"`，整批走串行。并行路径先逐个预检，再并发执行；工具结束事件可以按完成先后到达，而结果消息按模型原始调用顺序写入历史。不要从 UI 上的完成顺序推断上下文顺序。

未知工具、参数校验失败或执行异常通常变成错误工具结果，交给模型下一轮处理。模型响应本身的 `error/aborted` 则会终止当前底层 Agent run；可重试的错误仍可能由 AgentSession 在上层重新发起请求。输出长度受限、工具参数可能不完整时，循环会把该响应的工具调用转成错误结果。

## 9. 会话、记忆和压缩

经典 CLI 的持久化中心是 [session-manager.ts](packages/coding-agent/src/core/session-manager.ts)。

会话使用 JSONL：文件每一行是一条 JSON 记录。条目包含 `id` 和 `parentId`，因此文件顺序是追加顺序，逻辑结构却是一棵树。当前叶节点决定下一次请求使用哪个分支。

```text
用户 A → 回答 B → 用户 C → 回答 D
              └→ 用户 E → 回答 F   ← 当前分支
```

此时请求历史沿 A → B → E → F 重建，而不是把两条分支都送给模型。压缩条目保存摘要，让后续请求使用较短上下文；原始记录仍留在会话树中。

把“记忆”拆开看：

- **正在运行的记忆**：`Agent.state.messages` 与流式草稿。
- **可恢复的历史**：SessionManager 的会话文件和分支。
- **本次请求的上下文**：当前分支经过压缩、上下文编辑与转换后的消息。
- **项目指令**：资源加载器发现的上下文文件、技能描述和系统提示。

这里只是在解释现有机制；不能据此推断仓库默认提供向量数据库式的长期记忆。建议配合 [会话格式](packages/coding-agent/docs/session-format.md) 和 [压缩说明](packages/coding-agent/docs/compaction.md) 阅读。

## 10. 队列、取消和扩展

`steer()` 将新消息在当前整批工具完成后优先接入；`followUp()` 在已有工具和 steering 都不再要求继续时接入。二者都会影响下一次模型请求，不应理解为直接打断模型正在输出的 token。

Agent 的这两个方法只将消息入队，不会自行启动一个空闲 Agent；模型错误或取消导致硬退出时，排队消息也不保证在该 run 内送达。

取消通过 `AbortSignal` 传递到模型请求、工具和钩子。收到 `agent_end` 后，Agent 仍会等待异步监听器完成，之后才真正回到 idle；需要等待这一层收尾时应看 `waitForIdle()` 的语义。

会话层还多一层时序：AgentSession 收到 `agent_end` 后，可能继续重试、压缩恢复或执行扩展追加的工作；`agent_settled` 才表示这次会话运行完成收尾。不能把单次 Agent 循环结束直接当成整个会话已经结束。重试时，失败消息可通过持久化的 `context_edit` 从请求投影中省略，原始历史仍保留。

CLI 扩展是注册工具、命令、事件处理等能力的 TypeScript 模块；Skill 是按需加载的指令与资源；Prompt Template 展开输入；Theme 决定终端外观。它们在会话编排层接入，不必全部塞进通用 Agent 循环。阅读入口是 [extensions.md](packages/coding-agent/docs/extensions.md) 和 [resource-loader.ts](packages/coding-agent/src/core/resource-loader.ts)。

## 11. 新版另一条主线：Durable、Chord 与 p4

**当前有两条不同的 agent 运行路径。** 经典 CLI 使用 pi-agent-core；p4 使用 Durable 的任务运行时。它们共用 pi-ai，p4 的源码与依赖并没有把 coding-agent 或 pi-agent-core 接在中间。

```mermaid
flowchart TD
    WEB[p4 React 页面] <-->|Chord 对象与视图同步| SERVER[每位 owner 的 server]
    SERVER <--> WORKER[每个 session 的 worker]
    WORKER --> HARNESS[p4 harness 插件]
    HARNESS --> D[pi-durable Harness / Conversation]
    D --> GEN[GenerationTask：模型生成任务]
    GEN --> AI[pi-ai Models]
    GEN --> TOOL[ToolTask：工具任务]
    TOOL --> ENV[ExecutionEnv / pi-env]
    D --> STORE[持久化条目、文档与 checkpoint]
```

这里的 checkpoint 是已保存的任务进度。Durable 用它判断进程重启后从哪里恢复：模型生成是 `pi.generation` 任务，工具调用是 `pi.tool` 任务；状态保存成功后才发布给观察者。它不只是给经典 Agent 外面套一个定时保存功能，而是有自己的生成和任务调度机制。

Chord 解决的是另一个问题：把应用对象及其契约、引用、身份准入、实时视图、存储和插件连接到不同进程。它不执行模型循环。p4 插件常分为 `server.ts`、`worker.ts`、`web.tsx` 三个 facet（运行在不同位置的实现部分）。

沿源码追踪一次 p4 输入：

1. [bin.ts](apps/p4/src/bin.ts) 启动 [server.ts](apps/p4/src/server.ts)，创建 store、Chord host、HTTP 与插件。
2. session 的 worker 路由通过 runner 启动 [worker.ts](apps/p4/src/worker.ts)；worker 有自己的 store 和插件运行时。
3. [harness/runtime.ts](apps/p4/plugins/harness/runtime.ts) 用 `StoreStorage.open()`、`Harness.open()` 打开持久化状态，并装配模型、工具、prompt 和扩展。
4. [输入框](apps/p4/plugins/transcript/session-composer.tsx) 的 `send` 调用 `feed.submit()`；[agent-conversation.ts](apps/p4/plugins/sessions/agent-conversation.ts) 根据 principal 确定作者，并用 requestId 避免发送重试造成重复输入。
5. `SessionHarness.submit()` 最终进入 Durable 的 `Conversation.submit()`。
6. [generation.ts](packages/durable/src/harness/generation.ts) 的 `GenerationTask` 准备上下文，通过 `runtime.models.streamSimple()` 请求模型；工具调用交给 [tool.ts](packages/durable/src/harness/tool.ts) 的 `ToolTask`，结果保存后继续生成。
7. [tools/worker.ts](apps/p4/plugins/tools/worker.ts) 把 Durable 编程工具接到会话的执行环境；Chord 将观察到的状态变化送回页面。

**可恢复不等于所有外部副作用都只发生一次。** 工具可以声明 `replay: "safe"`；写操作默认不安全。重启后若无法确定一次不安全操作是否完成，运行时会返回 `interrupted`，避免直接重复执行。模型请求也可能因恢复而重试。

`pi-env` 将执行位置独立出来：TypeScript 客户端通过协议连接执行机器上的 Rust daemon，提供文件、命令和协议进程操作，也支持经 SSH 连接。先理解 `ExecutionEnv` 接口，再读具体传输实现。

当前应用目录的定位：

| 应用 | 该快照中的定位 |
| --- | --- |
| `apps/p4` | Chord + Durable 应用，server / session worker / web 分层 |
| `apps/p2` | README 标记为将被替换的 prototype，可作历史参照 |
| `apps/p4-mac` | SwiftUI + WebView 壳，打包版可管理自己的运行时 |
| `apps/p4-windows` | WinUI 3 + WebView2；当前仍显示 host-bridge stand-in 页面，不能当作已完整接通本机 p4 |
| `apps/p2-mac` | 旧 p2 的 AppKit/WKWebView 实验 |

进一步阅读时，先从 [p4 文档入口](apps/p4/docs/README.md) 按它规定的阅读路径进入 base、sessions、harness 文档。Durable 可先读 [README](packages/durable/README.md) 的 Concepts、Persist and Resume，再看 generation/tool 源码；Chord 先读 [README](packages/chord/README.md) 的契约与对象概念。

## 12. 当前最新提交在改什么

“最新代码”需要与“核心循环刚刚改写”分开判断。这个快照顶部的提交主要是 p4 应用工作：

| 提交 | 变化 | 架构上的观察点 |
| --- | --- | --- |
| `b097416cc` | 输入区显示上下文占用、缓存命中率和费用 | 从已提交会话状态和 usage 账本派生，每次 commit 更新，而非每个 token 更新 |
| `80b0f9f4a` | transcript 用 Ticker/Marker 汇总一次 agent 工作 | 显示模型生成过程与工具活动的展示层组织 |
| `e18e442b4` | p4 coding 区域测试与 fixture 调整 | 应用契约和插件依赖在测试中的组装 |
| 相邻的 p4-mac 提交 | 原生壳启动、运行时副本和进程清理修正 | 原生壳与本机 p4 服务的生命周期边界 |

读这些提交前，先掌握上面两条运行路径，才不会把 UI/宿主生命周期改动误认为 Agent 核心循环改动。

## 13. 推荐阅读顺序

| 阶段 | 读什么 | 读完应能解释 |
| --- | --- | --- |
| 第 1 轮 | 本文、[How Pi Works](packages/coding-agent/docs/how-pi-works.md)、`agent/src/types.ts` | 消息、工具、turn、run、会话的区别 |
| 第 2 轮 | `agent.ts` → `agent-loop.ts` | 一条输入如何触发多轮模型和工具调用 |
| 第 3 轮 | `ai/src/models.ts` → `utils/event-stream.ts` → `utils/transcript.ts` | 服务商分发、流式协议与上下文规范化 |
| 第 4 轮 | `coding-agent/src/core/sdk.ts` → `agent-session.ts` | 配置、资源、扩展和通用 Agent 如何组装 |
| 第 5 轮 | `tools/read.ts` → `tool-definition-wrapper.ts` → `session-manager.ts` | 工具执行和持久化如何落地 |
| 第 6 轮 | `main.ts` → `modes/interactive/interactive-mode.ts` → `tui/src/tui.ts` | CLI 启动、事件展示和终端渲染 |
| 第 7 轮 | Durable、Chord 及应用文档 | 多进程应用与可恢复任务如何建立在基础能力上 |

每轮可以沿“读 README”这个例子追踪五个值：用户 `Message`、模型 `ToolCall`、本地 `AgentTool`、返回的 `ToolResultMessage`、写入文件的会话条目。能说清这五个值在哪一层出现、如何转换，就掌握了经典 CLI 的主干。

## 14. 本次中文注释覆盖范围

中文注释集中在核心边界和容易误解的时序：模型集合与协议、上下文规范化、事件流、Agent 状态/循环、CLI/SDK 组装、会话编排、read 工具与适配器，以及 Durable 生成/工具任务。保留已有英文说明。

本次只补注释和学习文档；没有调整执行逻辑、公共类型或依赖。没有给生成的模型目录加手工注释，也没有逐行翻译所有 UI 与服务商实现。

本次验证结果：14 个修改过的 TypeScript 文件通过 Biome 检查，变更行均为注释，生成的 JavaScript 与 HEAD 一致；本文 32 个相对链接均指向存在的文件。

全仓 `npm run check` 通过了依赖、相对导入、入口图和安装锁检查，但类型检查受到缺失的 `packages/ai/src/providers/data/` 模型目录数据影响。按仓库命令 `npm run hydrate:model-data` 补齐时，Vercel AI Gateway 目录源连接超时，因而全仓检查未通过。如果你本地遇到大量模型类型为 `unknown/never` 的错误，先检查模型数据是否生成，再定位业务代码。模型数据生成方式见 [catalog/README.md](packages/ai/catalog/README.md)。
