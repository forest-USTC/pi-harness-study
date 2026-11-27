# Pi Harness Study

基于 Pi `1.6.1` 的本地学习工程。课程从单工具循环开始，逐步观察 Pi 的会话、扩展和外部接口，最后组装一个有证据验收的本地变更检查助手。

适合想看懂 Agent 如何执行工具、控制权限、管理上下文，以及怎样验证最终结果的开发者和 AI 产品人员。

## Step 1 · 启动课程

初次获取项目时可克隆仓库。

```sh
git clone https://github.com/forest-USTC/pi-harness-study.git
cd pi-harness-study
```

需要 Node.js 22.19+ 和系统 `tar`。首次准备时下载并校验 Pi 的官方发布包。S06 的 Codemode 实验还使用同版本独立发行版，其准备命令覆盖 macOS 与 Linux 的 arm64/x64。

```sh
node run.mjs prepare
node run.mjs prepare-codemode
node run.mjs list
node run.mjs all
```

准备后，课程默认只使用本地样本、固定模型响应或回环 API。单课也可独立运行，完成后可按序回放最近一次成功实验的 JSONL 事件。

```sh
node run.mjs s03
node run.mjs replay s03
node --test tests/*.test.mjs
```

## Step 2 · 逐课学习

| 课 | 讲义 | PNG 流程演示 |
| --- | --- | --- |
| S01 | [Agent Loop](s01_agent_loop/README.md) | [原生读取与回填](s01_agent_loop/images/flow.png) |
| S02 | [工具边界](s02_tool_boundary/README.md) | [授权与审计](s02_tool_boundary/images/flow.png) |
| S03 | [会话与上下文](s03_session_context/README.md) | [分支与压缩](s03_session_context/images/flow.png) |
| S04 | [资源与扩展](s04_resources/README.md) | [项目资料进入上下文](s04_resources/images/flow.png) |
| S05 | [模型 API 与恢复](s05_model_api/README.md) | [请求、流式与恢复](s05_model_api/images/flow.png) |
| S06 | [MCP 与 Codemode](s06_mcp_codemode/README.md) | [嵌套工具调用](s06_mcp_codemode/images/flow.png) |
| S07 | [宿主入口](s07_host_interfaces/README.md) | [SDK、JSON、RPC、TUI](s07_host_interfaces/images/flow.png) |
| S08 | [总装](s08_review_harness/README.md) | [变更检查证据闭环](s08_review_harness/images/flow.png) |

[第 0 课导读](guide/intro.md) · [路线与验收](guide/README.md) · [模型 API 接入指南](s05_model_api/API.md) · [API 独立 PNG](s05_model_api/images/api-integration.png)

## Step 3 · 找到源码、样本和证据

- `guide/` 包含导读、全局架构、路线及参考项目对照。每课在自己的目录内保存讲义、`code.mjs`、样本和 PNG。
- `runtime/` 管理 Pi 发行产物、实验会话和事件回放。`tests/` 核对统一入口、跨课隔离与每课结果。
- `.runtime/` 放官方发布产物。`.runs/<章节>/run-*/` 放每次实验的工作目录、Pi 配置、`events.jsonl` 和 `result.json`。
- `diagrams/sources/` 存放可编辑图源。每张图沿编号和箭头阅读，图底给出运行时应核对的现象。

[全局架构](guide/architecture.md) · [参考项目结构对照](guide/reference-crosswalk.md) · [流程图源与重制](diagrams/README.md) · [项目验收](SUMMARY.md)

## 参考来源

文件组织、逐课实验和运行回放借鉴了 Learn Claude Code。课程顺序、工具与实现以 Pi 的公开接口和运行边界为准。 [Learn Claude Code](https://github.com/hubooooooo/claude-code-harness-study) · [Pi 源码与发行版](https://github.com/earendil-works/pi/tree/v1.6.1)
