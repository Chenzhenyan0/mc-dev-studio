# AI 助手配置与安全说明

MC Dev Studio 的 AI 助手是一个可选的、用户自带凭据的开发辅助功能。软件不内置模型额度，也不会替用户注册或购买任何服务。

## 1. 支持的服务形态

支持 OpenAI 兼容的 `POST /chat/completions` 接口，返回 `choices[0].message.content` 或 `choices[0].text`。

界面要求填写：

| 字段 | 说明 |
|---|---|
| Base URL | API 根地址。可填写 `https://api.openai.com/v1`、`https://api.deepseek.com/v1`，也可直接填写完整的 `https://.../v1/chat/completions`。未带路径时会自动补 `/v1/chat/completions`。 |
| 模型名称 | 由服务商提供的模型 ID，例如 `deepseek-chat` 或 `gpt-4o-mini`。填写 Base URL 与 API Key 后可点“获取模型列表”，软件会请求兼容的 `/models` 接口并填充可搜索的模型选择面板；也可手动输入。 |
| API Key | 用户自己的密钥；不写入项目、不进入渲染进程。 |

兼容范围取决于服务商是否遵守 OpenAI Chat Completions 的请求/响应结构。软件不保证第三方服务的可用性、模型能力或价格。

## 2. 密钥存储边界

```text
Renderer 表单
  └─ IPC（只发送一次新的 Key）
       └─ Electron Main Process
            ├─ safeStorage.encryptString()（Windows DPAPI）
            └─ userData/ai-config.json 只保存密文
```

- 渲染进程永远不会收到已有 API Key 的明文；配置接口只返回 `hasKey: true/false`。
- AI 请求由主进程发出，`Authorization: Bearer <key>` 不经过渲染进程的网络栈。
- 项目文件、导出工程、日志、截图和 E2E 产物都不包含 API Key。
- 系统无法使用 `safeStorage` 时，密钥只保留在本次应用会话；关闭应用后需重新输入，配置文件不会出现明文。
- 可随时点击“清除本机 API Key”。

## 3. 上下文内容

勾选“附带当前项目上下文”后，软件会把当前工作台的文本快照加入系统提示，例如：

- 数据包：项目名、版本、命名空间、配方草稿、校验问题；
- 资源包：目标版本、命名空间、物品 ID、贴图文件名、尺寸与校验问题；
- 插件：平台、目标版本、包名、主类、命令；
- 模组：加载器、目标版本、包名、主类、依赖版本。

不会发送：

- API Key；
- 图片/PNG 的 Base64 数据；
- 用户选择的本地文件路径；
- 其他未选中的工作台内容。

## 4. 操作与失败处理

- “保存并测试”会发送一条极短的连接测试消息，用来验证 Base URL、模型和 Key。
- “获取模型列表”会由主进程携带当前 Key 请求 `/models`，兼容 `{data:[{id}]}` 与 `{models:[...]}` 两种响应，去重排序后最多填充 500 个模型到可选择面板；失败时显示中文错误。
- “发送”只保存当前聊天记录；AI 不会直接修改文件、导出数据包或执行游戏操作。
- HTTP 非 2xx、网络超时、无法解析的响应都会显示中文错误，不会静默失败。
- 遇到 429、500、502、503、504 等临时服务错误时，客户端会自动重试 3 次（优先遵循服务端 `Retry-After`），仍失败时提示“容量已满/稍后重试或更换模型”。Numes 等共享免费端点的 `provider capacity is exhausted` 通常属于此类容量波动。
- 请求超时时间 120 秒；单条消息最多 20,000 字符，对话总量最多 120,000 字符。

## 5. 验证范围

本机 E2E 使用本地 HTTP mock 服务验证了：

- 保存 Base URL、模型和测试 Key；
- “获取模型列表”请求确实携带 `Authorization: Bearer ...`，并能解析 mock 的 `/v1/models` 响应；
- “保存并测试”请求确实携带 `Authorization: Bearer ...`；
- AI 对话能读取当前项目上下文并返回响应；
- 渲染进程配置对象不包含明文 Key；
- API Key 通过 `safeStorage` 加密适配器写入测试配置且不出现明文。

真实的第三方服务（OpenAI、DeepSeek 或自建代理）未在本轮持有凭据进行联网验收；用户需自行确认服务账号、模型名和网络策略。
