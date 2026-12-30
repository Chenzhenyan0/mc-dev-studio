# MC Dev Studio

Minecraft **Java 版**一体化 Windows 桌面开发工坊。当前可用数据包工作台（配方、函数与标签、实例页签）和 AI 助手；资源包、服务端插件、模组工程工作台显示“规划中，暂不提供服务”。

- 当前版本：**0.5.2**
- 开发者：陈真研（Chen_Zhenyan）
- 版权：Copyright © 2026 Chen_Zhenyan (陈真研)

## 版本下载

| 版本 | Release |
|---|---|
| **v0.5.2** | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.2) |
| v0.5.1 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.1) |
| v0.5.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.0) |
| v0.4.1 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.4.1) |
| v0.4.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.4.0) |
| v0.3.1 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.3.1) |
| v0.3.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.3.0) |
| v0.2.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.2.0) |
| v0.1.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.1.0) |

## 可用能力

- **数据包**：Java 1.13–26.4.1 全部 53 个正式版档案、合成配方、函数与 load/tick 标签、实例页签、导入工程文件或完整包、Schema 校验与导出。
- **AI 助手**：OpenAI 兼容 Base URL / API Key；模型列表自动获取、模型选择面板、429/5xx 自动重试。

资源包、服务端插件、模组工程工作台已预留入口，当前显示“规划中，暂不提供服务”。扩展工坊位于左侧模块栏。

## 构建

```powershell
npm ci
npm run typecheck
npm test
npm run build
npm start
```

完整验收记录见仓库内 `docs/VERIFICATION.md`。项目为非官方社区工具，与 Mojang Studios / Microsoft 无隶属关系。
