# 课程流程图

## Step 1 · 阅读与核验

[课程索引](../README.md) 汇总 8 课流程图和一张独立的 [API 接入图](../s05_model_api/images/api-integration.png)。PNG 为 1920 × 960 像素。按编号和箭头阅读，将图底的核验提示与 `node run.mjs replay <章节>` 的实际事件对照。

## Step 2 · 修改并重制

[flows.json](sources/flows.json) 保存全部图源。用本机 Chromium 或 Chrome 重新导出。渲染主机应能显示中文，Chrome 路径可用 `--chrome` 指定。

```sh
python3 diagrams/render.py
```

可用 `--validator /path/to/fireworks-tech-graph/scripts/validate_svg.py` 额外检查 SVG XML、标记、几何与版面。Chrome 用独立临时配置渲染，以保证中文字体显示。

## Step 3 · 通用运行关系

```text
run.mjs
  │ 选课并启动独立进程
  ▼
章节代码 + 本课 fixtures
  │ 每次运行分配私有 workspace 和 agent 目录
  ▼
官方 Pi SDK / AgentSession
  │ 接收输入，发出模型请求
  ▼
固定模型响应 ──────── 文本答复 ────────────┐
  │ 工具调用                              │
  ▼                                      │
Pi 工具管线                              │
  ├─ S01 原生 read                       │
  └─ S02 tool_call 授权扩展               │
       ├─ 允许 → 原生 read                │
       └─ 拒绝 → 带调用 ID 的错误结果     │
  │ 成功或错误的工具结果                  │
  └──────────→ 下一次模型请求 ────────────┤
                                         ▼
                                      agent_settled
                                         │
                                         ▼
                             events.jsonl / result.json
```

S02 的 `tool_execution_start` 是进入处理管线的事件，发生在 `policy_decision` 前。用同一个 `toolCallId` 连接授权决定、工具结果和事件终态。

[架构说明](../guide/architecture.md) · [课件 S02](../s02_tool_boundary/README.md)
