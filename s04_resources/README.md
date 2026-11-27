# S04 · 资源与扩展组合

## Step 1 · 本课判断

持续适用的项目约束放进 `AGENTS.md`，复用的输入写进模板，按需使用的操作知识做成 Skill，需要执行代码的能力用 Extension。

![S04 项目资源进入上下文的流程图](images/flow.png)

## Step 2 · 运行与回放

```sh
node run.mjs s04
node run.mjs replay s04
```

| 资源 | 验收观察 |
| --- | --- |
| 项目指令 | 首次请求能找到本项目的声明 |
| Prompt Template | `/inspect-status` 展开为模板正文 |
| Skill | 首次请求仅有目录信息，调用 `/skill:check-status` 后可见完整正文 |
| Extension | `before_agent_start` 添加运行时内容 |

实验显式指定可读的项目说明，并只注册可信的教学扩展。实际分发多种资源时，可按 Pi Package 组合发布，项目侧仍需明确加载来源。

[实验代码](code.mjs) · [课程项目样本](fixtures/project/AGENTS.md) · [Pi Skills](https://docs.pi.dev/latest/skills) · [Pi Packages](https://docs.pi.dev/latest/packages)
