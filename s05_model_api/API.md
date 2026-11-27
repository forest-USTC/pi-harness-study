# 模型 API 接入

## Step 1 · 先用本地接口验证

```sh
node run.mjs api
```

API 别名执行 S05。本地服务绑定 `127.0.0.1` 的临时端口，并通过 OpenAI 兼容的 `POST /v1/chat/completions` 提供固定事件流。Pi 使用官方适配器进行请求和解析。可以在 `events.jsonl` 检查模型选择、流式增量和终态。

![模型 API 接入与凭据边界流程图](images/api-integration.png)

## Step 2 · 可选接入真实兼容 API

需要同一个服务的 **Base URL、模型 ID、API Key**。Base URL 填 API 前缀，例如服务给出的 `https://<provider>/v1`。`api.mjs` 向它发送固定的连通性提示，设置 64 token 模型输出上限和 15 秒会话取消计时。真实供应商可能按自己的规则计费。

macOS 的 zsh 可用以下方式读取凭据，输入时隐藏内容。先从供应商控制台确认地址与模型 ID。

```zsh
read 'PI_STUDY_API_BASE_URL?Base URL: '
read 'PI_STUDY_API_MODEL?Model ID: '
read -s 'PI_STUDY_API_KEY?API key: '
printf '\n'
PI_STUDY_API_BASE_URL="$PI_STUDY_API_BASE_URL" \
PI_STUDY_API_MODEL="$PI_STUDY_API_MODEL" \
PI_STUDY_API_KEY="$PI_STUDY_API_KEY" \
  node run.mjs api --live
unset PI_STUDY_API_KEY
```

## Step 3 · 核验与排查

1. 缺少配置时入口直接失败。远程连接使用 HTTPS，回环可以使用 HTTP。
2. 兼容接口需支持流式 Chat Completions。出现错误时，检查前缀、模型 ID、授权和 SSE 兼容性。
3. 运行产物只保留模式、增量段数和结算状态。真实 Key 通过进程环境进入 SDK 内存。真实答复正文不上屏或落入课程结果文件。
4. 实验在回环上验证默认入口与显式 `--live` 的配置及凭据路径。真实供应商的授权、计费条款和兼容性以实际接入结果为准。

[API 代码](api.mjs) · [配置边界](api-config.mjs) · [回环服务](fixtures/openai-server.mjs) · [Pi 模型接入](https://docs.pi.dev/latest/models)
