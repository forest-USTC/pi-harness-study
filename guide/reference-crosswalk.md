# 与参考课程的结构对照

| 参考项目 | Pi 工程的对应做法 |
| --- | --- |
| `SUMMARY.md`、`guide/`、逐章 README | 保留导读、每课判断、运行方法、源码与产品验收。章节按 Pi 原语安排。 |
| `sNN_*/code.py` 与各章样本 | `sNN_*/code.mjs` 与 `fixtures/`。统一入口每课启动独立进程，配置与输出按实例隔离。 |
| `diagrams/sources/*.json` 与各课 SVG | `diagrams/sources/flows.json` 为图源，输出为各课 `images/flow.png`。API 接入有独立 PNG。 |
| `web/story/*.json` 固定回放、`web/live.py` 本地运行 | 课件附固定流程图，`replay` 按顺序读出上次实际运行的 JSONL 事件。课程入口通过同一套实验代码生成结果。 |
| `.env.example`、启动器与模型依赖 | 默认脚本化模型或本地回环接口。显式 `--live` 接受用户自己的兼容 API 参数，配置文件只含变量引用。 |
| `tests/` 的章节测试与端到端示例 | Node 自带测试运行器验证统一入口、8 课证据、图像文件以及并发隔离。 |

参考项目本地图表以 SVG 为渲染产物，运行回放由 JSON 步骤脚本和本地运行事件支持。本工程使用 PNG，并保留可重新渲染的图源和实际事件回放。

[Learn Claude Code 参考快照](https://github.com/hubooooooo/claude-code-harness-study/tree/b6e930a3fa672b22037b3dce06f08f4c7e26cc55) · [图表说明](https://github.com/hubooooooo/claude-code-harness-study/blob/b6e930a3fa672b22037b3dce06f08f4c7e26cc55/diagrams/README.md) · [回放样例](https://github.com/hubooooooo/claude-code-harness-study/blob/b6e930a3fa672b22037b3dce06f08f4c7e26cc55/web/story/s01.json) · [实时入口](https://github.com/hubooooooo/claude-code-harness-study/blob/b6e930a3fa672b22037b3dce06f08f4c7e26cc55/web/live.py)
