# 全局架构与工程边界

## Step 1 · 从 Pi 的分层确定职责

| 层 | 上游对象 | 本项目的边界 |
| --- | --- | --- |
| 模型接入 | `pi-ai` 与 `ModelRuntime` | 固定响应测试运行机制，回环 HTTP/SSE 验证协议与认证。通过 S05 显式入口可提供兼容 Provider 的参数。 |
| Agent 循环 | `pi-agent-core` | 上游负责读取模型的工具调用、参数校验、执行与结果回填。教材沿实际调用链观察。 |
| Coding Agent 会话 | `AgentSession`、`SessionManager`、资源加载器 | 通过 `createAgentSession()` 初始化。多数课程使用内存会话。S03 使用实验目录内的 JSONL 核对持久化。 |
| 可插拔能力 | Extension、Skill、Prompt Template、Package、MCP | 以最小扩展加入读取许可。发现知识、分发能力和工具执行分别依据相应 Pi 原语。MCP 接入时由 SDK 宿主显式加载所需扩展。 |
| 产品与学习宿主 | 当前项目 `run.mjs`、讲义、用例和验证 | 选择课程、隔离工作目录、定义授权策略、记录证据、做产品完成判定。需要定时、任务图、跨会话记忆时按独立需求评估。 |

[Pi SDK](https://docs.pi.dev/latest/sdk) · [上游 Agent Loop](https://github.com/earendil-works/pi/blob/v1.6.1/packages/agent/src/agent-loop.ts) · [上游会话实现](https://github.com/earendil-works/pi/blob/v1.6.1/packages/coding-agent/src/core/agent-session.ts) · [MCP 与 SDK](https://docs.pi.dev/latest/mcp#use-mcp-from-the-sdk)

Pi Coding Agent 的 JSONL 会话用于保存与投影活动分支。进程崩溃后的持久任务恢复由其他机制处理，上游的实验性 Pi Durable 是可单独评估的选择。 [会话存储](https://docs.pi.dev/latest/session-format) · [Pi Durable](https://github.com/earendil-works/pi/blob/v1.6.1/packages/durable/README.md)

## Step 2 · 学习工程如何复用运行时

1. `run.mjs` 从注册表选课，每课启动独立 Node 进程。启动器只传运行必要的环境变量。
2. `runtime/pi-sdk.mjs` 准备和载入固定的官方发布包。常规实验使用 npm 包的 SDK bundle，S06 的 Codemode 路径使用包含 WASM 的官方独立发行版。两者锁定相同版本。
3. 每课的 `code.mjs` 描述本课样本、模型脚本、扩展和通过条件。`runtime/lab.mjs` 创建实验目录和会话并保存证据。持久会话、MCP 和兼容 API 各自显式配置。
4. S02 扩展只允许本课 `workspace/status.txt` 中的普通文件。没有 Shell 或写入工具。授权拒绝和模型脚本答复各有独立的结果字段。
5. 发布包缓存独立于运行数据。`.runtime/` 按版本放发布产物，`.runs/<章节>/run-*` 按次放运行证据。每次运行目录按用例再划分 `workspace/` 和 `agent/`。

[运行图](../diagrams/README.md) · [S02 授权实现](../s02_tool_boundary/read-gate.mjs)

## Step 3 · 验收边界

- **运行结算。** `agent_end` 是底层 run 边界，Pi 还可能重试、压缩或处理队列。`agent_settled` 表示当前自动工作已结算。产品通过证据判断业务目标有没有达成。 [Pi 扩展事件](https://docs.pi.dev/latest/extensions#agent_start-agent_end-agent_before_settle-agent_settled)
- **工具权限。** 工作目录用于分配实验资源。教学版的文件白名单处理固定样本和普通文件检查，真实不可信程序或可变文件系统的隔离需要 OS 或容器策略。禁止联网的验收从系统层验证。 [Pi 安全说明](https://docs.pi.dev/latest/security)
- **实验真实性。** 工具、会话和接口使用官方 Pi。测试内容来自固定响应或回环服务，真实供应商授权与兼容性在显式接入后另验。
- **主线依赖。** 学习顺序为 S01 到 S08，各课可单独启动。S06/S07 复用 S05 的协议样本，S08 复用 S02 的授权扩展。运行目录始终按课程和用例分开。
