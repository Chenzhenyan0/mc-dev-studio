# MC Dev Studio

Minecraft **Java 版**一体化 Windows 桌面开发工坊：数据包、资源包、服务端插件、四加载器模组与 AI 辅助开发。

- 目标平台：Windows 10/11 x64
- 当前版本：**0.3.0**
- 开发者：陈真研（Chen_Zhenyan）
- 许可证/版权：Copyright © 2026 Chen_Zhenyan (陈真研)

## 版本下载

| 版本 | 发布页 | 说明 |
|---|---|---|
| **v0.3.0** | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.3.0) | 当前版本：Java 1.13–26.4.1 全部 53 个正式版；AI 助手；本地自签名安装包 |
| v0.2.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.2.0) | 四工作台扩展版（历史源码重建归档） |
| v0.1.0 | [GitHub Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.1.0) | 数据包工作台首版 |

> 0.2.0 的原始安装包在 0.3.0 构建前清理开发缓存时被删除。当前 v0.2.0 Release 中的安装包与便携包由原会话源码变更记录重放重建，已通过 72/72 单元测试和 7 步打包态 E2E；哈希与原始 0.2.0 产物不同，详见该 Release 说明。

## 功能

- **数据包**：1.13–26.4.1 全版本档案、有序/无序合成配方、实时 JSON、Schema 校验、导入/导出、未知文件保留。
- **资源包**：读取本机官方客户端真实原版材质，替换 PNG，导出资源包。
- **服务端插件**：生成 Paper / Spigot Gradle 工程、plugin.yml、主类与命令骨架。
- **模组**：生成 Fabric / Forge / NeoForge / Quilt 四加载器工程。
- **AI 助手**：用户自配置 OpenAI 兼容 Base URL / API Key；支持从 `/models` 自动获取模型列表；密钥只保留在主进程。

## 构建

```powershell
npm ci
npm run typecheck
npm test
npm run build
npm start
```

打包（需要本地 Electron/NSIS 缓存）：

```powershell
npm run dist
```

完整验收记录、截图与各版本源码包见 GitHub Releases；0.3.0 的详细验证见仓库内 `docs/VERIFICATION.md`。

## 说明

本仓库主分支保存 0.3.0 完整源码（含二进制图标与文档截图）；各版本源码可通过对应 Release 页面自动生成的 `Source code (zip/tar.gz)` 下载。项目为非官方社区工具，与 Mojang Studios / Microsoft 无隶属关系。
