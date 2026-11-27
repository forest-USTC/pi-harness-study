# S02 · 工具边界

## Step 1 · 本课判断

工具可用只是第一道选择。产品宿主还需要说明哪些目标可以读取，并在工具执行前执行该规则。读取权限应由明确的策略给出，记录要能回到同一次工具调用。

![S02 读取授权与审计流程图](images/flow.png)

## Step 2 · 试一下

从项目目录执行 `node run.mjs s02`，或直接执行 `node s02_tool_boundary/code.mjs`。S02 复用 S01 的原生 `read` 和 SDK 循环，注入本课的 `tool_call` 扩展。 [运行入口](../README.md)

| 用例 | 授权 | 应看到的证据 |
| --- | --- | --- |
| `allow-listed-read` | 放行 | `status.txt` 是普通文件，模型收到实际状态值 |
| `deny-unlisted-read` | 拒绝 | `other.txt` 存在，工具结果给出白名单错误，样本内容未回填 |
| `deny-symlink` | 拒绝 | 名称匹配白名单，文件类型检查发现符号链接，目标内容未回填 |

打开 `events.jsonl` 或运行 `node run.mjs replay s02`，用 `toolCallId` 查找 `policy_decision` 到 `tool_execution_end` 的顺序。被拒绝的调用也会完成工具管线，结果带 `isError: true` 进入下一次模型请求。

## Step 3 · 看源码和产品规则

扩展检查本课的固定白名单和文件类型。工作目录由宿主单独分配。部署面向不可信程序时，需要独立的进程、文件和网络隔离。课程测试验证当前固定样本、拒绝结果和运行目录之间的边界。

[本课代码](code.mjs) · [授权扩展](read-gate.mjs) · [Pi 官方权限门示例](https://github.com/earendil-works/pi/blob/v1.6.1/packages/coding-agent/examples/extensions/permission-gate.ts) · [Pi 安全说明](https://docs.pi.dev/latest/security)
