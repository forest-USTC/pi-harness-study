# S08 · 总装一个本地变更检查助手

## Step 1 · 本课判断

Pi 收集环境证据。宿主在运行结算前按业务规则核查证据，给出可追溯的结论。退出码和证据字段的判断由确定性代码执行。

![S08 变更检查助手端到端流程图](images/flow.png)

## Step 2 · 运行与核验

```sh
node run.mjs s08
node run.mjs replay s08
```

用相同的任务跑四组教学样本。授权扩展限定读取 `change.txt` 和 `tests.json`。宿主在 `agent_before_settle` 核对工具结果，通过调用 ID 追溯相应文件。

| 用例 | 期望结果 |
| --- | --- |
| 测试通过 | `completed`，变更说明与测试证据齐备 |
| 测试失败 | `failed`，测试退出码非零 |
| 缺少记录 | `blocked`，列出已有和缺少的证据 |
| 记录矛盾 | `blocked`，字段检查发现测试计数与退出码冲突 |

`result.json` 包含状态、原因和证据文件名。`events.jsonl` 记录授权、证据核查与运行结算。模型用例统一回报已完成材料读取，业务终态依据实际返回的证据产生。

[实验代码](code.mjs) · [判定规则](review.mjs) · [授权扩展](../s02_tool_boundary/read-gate.mjs)
