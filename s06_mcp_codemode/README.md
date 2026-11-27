# S06 · MCP 与 Codemode

## Step 1 · 本课判断

MCP 决定如何对接外部能力。Codemode 决定如何通过脚本发现、组合并调用这些能力。一个工具能否被模型看到，和用户允许它怎样执行，是两个独立的控制点。

![S06 Codemode 嵌套调用 MCP 流程图](images/flow.png)

## Step 2 · 运行与回放

```sh
node run.mjs prepare-codemode
node run.mjs s06
node run.mjs replay s06
```

两种模式都连接相同的本地 STDIO 样本服务器。

| 实验 | 观察 |
| --- | --- |
| SDK 直接暴露 | 宿主注册 MCP 扩展和服务器，脚本化模型直接调用 `mcp__fixture__get_status`，工具样本进入下一次请求。 |
| Codemode | 模型的工具表里公开 `codemode`，脚本调用 `searchTools()`，再执行嵌套 MCP 调用。输出用父调用 ID 关联到模型的第二次请求。 |

## Step 3 · 发行产物与产品规则

SDK bundle 可以加载 MCP 扩展。此版本的 npm bundle 执行 Codemode 还需要 QuickJS WASM，本课使用同版本的 Pi 官方独立发行版进行 Codemode 端到端实验。准备程序按平台核对发布包摘要并解包进项目缓存。当前准备入口覆盖 macOS 和 Linux 的 arm64/x64。

如果自动下载超时，可从官方发行页下载对应平台的 `pi-<平台>-<架构>.tar.gz`，再运行 `node run.mjs prepare-codemode <本地压缩包路径>`。本地压缩包使用相同的摘要校验。 [Pi 官方发行页](https://github.com/earendil-works/pi/releases/tag/v1.6.1)

产品接入时应按实际授权配置服务器、工具和凭据。课程样本只响应一个固定只读工具。

[实验代码](code.mjs) · [STDIO 样本](fixtures/server.mjs) · [Pi 发行版 v1.6.1](https://github.com/earendil-works/pi/releases/tag/v1.6.1) · [Pi MCP](https://docs.pi.dev/latest/mcp) · [Pi Codemode](https://docs.pi.dev/latest/codemode)
