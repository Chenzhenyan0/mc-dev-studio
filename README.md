# MC Dev Studio

Minecraft **Java 版**一体化 Windows 桌面开发工坊：数据包、资源包、服务端插件、四加载器模组与 AI 辅助开发。

- 当前版本：**0.5.1**
- 开发者：陈真研（Chen_Zhenyan）
- 版权：Copyright © 2026 Chen_Zhenyan (陈真研)

## 版本下载

| 版本 | Release |
|---|---|
| **v0.5.1** | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.1) |
| v0.5.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.0) |
| v0.4.1 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.4.1) |
| v0.4.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.4.0) |
| v0.3.1 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.3.1) |
| v0.3.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.3.0) |
| v0.2.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.2.0) |
| v0.1.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.1.0) |

## 功能

- **数据包**：Java 1.13–26.4.1 全部 53 个正式版档案、合成配方、函数与 load/tick 标签、Schema 校验、导入导出。
- **资源包**：读取本机官方客户端真实原版材质，替换 PNG，导出资源包；支持在线获取官方/镜像客户端 jar。
- **服务端插件**：生成 Paper / Spigot Gradle 工程。
- **模组**：生成 Fabric / Forge / NeoForge / Quilt 工程。
- **AI 助手**：OpenAI 兼容 Base URL / API Key；模型列表自动获取、模型选择面板、429/5xx 自动重试。

0.5.0 起，资源包、服务端插件与模组工作台统一使用分节步骤导航与页头摘要卡，资源包空状态提供快捷入口，三个工作台的导出栏不再吸底遮挡表单。

0.5.1 新增数据包函数与标签编辑器：编辑 .mcfunction、校验 # 注释/行末续行/$ 宏参数，生成 load/tick 标签，并按 Java 1.21 前后自动切换 function/functions 目录。

## 构建

```powershell
npm ci
npm run typecheck
npm test
npm run build
npm start
```

完整验收记录见仓库内 `docs/VERIFICATION.md`。项目为非官方社区工具，与 Mojang Studios / Microsoft 无隶属关系。
