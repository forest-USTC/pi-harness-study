# S01 · Agent Loop

## Step 1 · 本课判断

任务的下一步取决于环境信息时，模型可以请求工具。Pi 执行后把结果重新交给模型。用户只要求回应时，一次模型请求就够。

![S01 原生工具循环流程图](images/flow.png)

## Step 2 · 试一下

从项目目录执行 `node run.mjs s01`，或直接执行 `node s01_agent_loop/code.mjs`。首次使用前准备本地 SDK。 [准备说明](../README.md)

| 用例 | 模型请求 | 工具结果 |
| --- | ---: | --- |
| `read-then-reply` | 2 | 通过 Pi 原生 `read` 读取 `status.txt`。第二次请求包含 `status-read` 和样本值 |
| `reply-directly` | 1 | 无工具调用。收到终止响应后会话结算 |

运行后打开输出中的 `runDir`，按 `seq` 查看 `events.jsonl`，也可用 `node run.mjs replay s01`。试着在看结果之前写出两条事件线，再从源码找出哪个条件开启下一轮。

## Step 3 · 看源码和产品规则

本实验把 `read` 作为唯一工具，固定响应只模拟模型的决策。工具读取、工具结果配对和会话由 Pi 执行。产品侧需要进一步为真实调用定义最大时长、请求限额和退出条件。

[本课代码](code.mjs) · [状态样本](fixtures/status.txt) · [Pi 主循环](https://github.com/earendil-works/pi/blob/v1.6.1/packages/agent/src/agent-loop.ts#L172) · [下一课](../s02_tool_boundary/README.md)
