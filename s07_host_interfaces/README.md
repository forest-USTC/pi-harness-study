# S07 · SDK、JSON、RPC 与 TUI

## Step 1 · 本课判断

嵌入 Node 应用时选 SDK，一次性脚本查看结构化事件时用 JSON 模式，跨进程双向协调时用 RPC，需要人在终端中操作时用 TUI。

![S07 四种宿主入口流程图](images/flow.png)

## Step 2 · 比较运行

```sh
node run.mjs s07
node run.mjs replay s07
node run.mjs s07 --tui
```

自动实验用 SDK、JSON 和 RPC 调用同一回环模型，三条路径分别验证答复和终态。RPC 请求携带 ID，先等 `response` 确认已启动，再等 `agent_settled` 表示 Pi 已结算。读到 `agent_end` 标记时，底层 run 已结束，会话自动恢复可能尚在进行。

`--tui` 在交互式终端启动同样的回环连接。看到示例答复后可输入 `/quit`；退出记录包含请求计数。

[实验代码](code.mjs) · [Pi JSON 事件](https://docs.pi.dev/latest/json) · [Pi RPC](https://docs.pi.dev/latest/rpc) · [Pi 终端操作](https://docs.pi.dev/latest/usage)
