# Pi Harness 学习路线

先理解 Pi 的基本原语，再比较不同接入方式，最后验证总装任务。每课沿“现象 → 流程图 → 实验 → 源码 → 验收”阅读。

## Step 1 · 掌握原语

| 课 | Pi 中的对象 | 已验证的观察 |
| --- | --- | --- |
| [S01 循环](../s01_agent_loop/README.md) | `createAgentSession()`、Agent Core、原生 `read` | 有工具时回填原调用 ID 并继续，无工具时直接结束 |
| [S02 工具边界](../s02_tool_boundary/README.md) | 工具选择、`tool_call`、执行事件 | 普通白名单文件放行，未授权文件和符号链接拒绝 |
| [S03 会话与压缩](../s03_session_context/README.md) | `SessionManager`、JSONL、`session.compact()` | 旧分支可回读，活动分支的摘要与工具配对正确 |
| [S04 项目资源](../s04_resources/README.md) | `AGENTS.md`、Skill、Prompt Template、Extension | 项目指令和模板进入请求，Skill 全文按需加载 |

## Step 2 · 验证接入

| 课 | Pi 中的对象 | 已验证的观察 |
| --- | --- | --- |
| [S05 模型 API](../s05_model_api/README.md) | `ModelRuntime`、流式响应、重试、取消 | 回环 HTTP 认证和 SSE、模型切换、流取消、会话重试 |
| [S06 MCP 与 Codemode](../s06_mcp_codemode/README.md) | MCP 扩展、STDIO、Codemode | SDK 直接调用与官方独立发行版的脚本嵌套调用 |
| [S07 宿主入口](../s07_host_interfaces/README.md) | SDK、JSON、RPC、TUI | SDK、JSON、RPC 的回环结果一致；提供交互式 TUI 实验 |

## Step 3 · 总装与产品判断

[S08](../s08_review_harness/README.md) 用真实 Pi SDK 组装变更检查助手。用四组样本核对测试通过、失败、缺证据和记录矛盾。结论应说清证据、终态和原因。

决定产品是否引入 Agent 时，沿用参考课程的「场景 → 症状 → 组件 → 代价 → 规则 → 指标」判断。固定流程交给程序。需要动态决定下一步时再引入模型循环。持久任务、定时和跨会话记忆按明确需求选用独立机制。

[全局架构](architecture.md) · [参考项目结构对照](reference-crosswalk.md) · [原课程选型篇](https://github.com/hubooooooo/claude-code-harness-study/blob/b6e930a3fa672b22037b3dce06f08f4c7e26cc55/guide/README.md)
