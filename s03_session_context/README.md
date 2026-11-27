# S03 · 会话树与上下文压缩

## Step 1 · 本课判断

会话文件存档与模型本次能看到的消息各有职责。分支用来从旧节点另开路径，压缩用来在保留关键约束时缩短活动分支的模型上下文。

![S03 会话分支与压缩流程图](images/flow.png)

## Step 2 · 运行与回放

```sh
node run.mjs s03
node run.mjs replay s03
```

1. 建立本地 JSONL 会话，保存共同节点和旧分支。
2. 重新打开文件，从共同节点新建分支。Pi 原生读取样本。
3. 调用 `session.compact()`。Pi 计算保留窗口与切点，`session_before_compact` 扩展提供固定摘要。
4. 再发一次请求，断言模型上下文含摘要和新分支的工具调用与返回。重开 JSONL，断言旧分支仍可读且最新位置一致。

打开输出目录的 `sessions/` 看原始记录，再对照 `events.jsonl` 的 `session_reopened`。篇幅扩大时，检查摘要有没有保留权限和任务约束。

[实验代码](code.mjs) · [Pi 会话格式](https://docs.pi.dev/latest/session-format) · [Pi 压缩](https://docs.pi.dev/latest/compaction)
