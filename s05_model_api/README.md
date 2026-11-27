# S05 · 模型 API、流式响应与恢复

## Step 1 · 本课判断

模型接入负责选模型、认证和传输。宿主可以分别给请求、重试和取消定义边界，通过结算事件确认 Pi 是否还会继续运行。

![S05 模型 API 请求与恢复流程图](images/flow.png)

## Step 2 · 运行与回放

```sh
node run.mjs s05
node run.mjs replay s05
```

| 用例 | 执行与验收 |
| --- | --- |
| `api-stream` | 通过 Pi 官方适配器发起回环 HTTP 请求。服务端核对 Bearer 凭据、切换后的模型 ID 和流式参数。收到两段文本。 |
| `cancel-stream` | 回环服务只发出第一段，宿主调用 `session.abort()`，确认结算标记为已取消。 |
| `retry-and-settle` | 给真实会话注入固定的临时过载响应，验证一次重试后依次看到重试开始、重试结束和结算。 |

重试用例刻意隔离模型传输层。回环通信验证 HTTP/SSE 协议，固定响应验证 Pi 会话重试。模型切换演示显式选择，实际系统的跨模型回退按授权和预算另定。

[实验代码](code.mjs) · [API 接入指南与独立流程图](API.md) · [Pi 模型配置](https://docs.pi.dev/latest/models-configuration)
