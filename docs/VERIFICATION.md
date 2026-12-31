# 0.5.4 构建与验收记录

本次验收目标为 **Windows x64 本地预览版，未签名、未发布**。应用版本以 `package.json` 为准，工程目录名中的 0.5.2 不是本轮版本。以下记录区分源码验收和便携版复测；旧版记录只保留在完整工作区，不计入 0.5.4 结果。

## 0.5.4 源码与界面验收

环境：Windows 11 x64、Node.js 24.19.0、npm 11.17.0、Electron 45.8.2、Vite 8.4.6。

| 检查 | 结果 |
|---|---|
| `npm run typecheck` | 通过，`tsc --noEmit` 无错误 |
| `npm test` | 15 个测试文件、171 项全部通过 |
| `npm run build` | 主进程、预加载和渲染器构建通过；`out/` 不是安装包 |
| `npm run e2e` | 真实 Electron 窗口 11 步通过；`pageErrors = []`、`consoleErrors = []`；本地模拟对话 2 次、模型请求 2 次 |

本版新增数据模板覆盖加工配方、世界生成、现代装备/交易/环境模板，专项测试检查版本边界、JSON 输出、非法字段、工程序列化、冲突、文件夹/ZIP 回读、实例切换和命名空间联动。E2E 继续覆盖首屏材质与 JSON 预览、窗口布局、导入与实例、工程保存重开、函数与标签、导出回读、拖放、规划工作台、扩展工坊及本地模拟 AI。

当轮截图已归档到 [screenshots/v0.5.4](screenshots/v0.5.4/)：

- [原版素材来源](screenshots/v0.5.4/00-asset-source.png)
- [工作台首屏](screenshots/v0.5.4/01-workspace-top.png)
- [窄窗口](screenshots/v0.5.4/01b-narrow.png)
- [工作台产物区](screenshots/v0.5.4/02-workspace-result.png)
- [导入数据包](screenshots/v0.5.4/03-imported-pack.png)
- [关于页面](screenshots/v0.5.4/04-settings-about.png)
- [函数编辑器](screenshots/v0.5.4/05-function-editor.png)
- [规划中工作台](screenshots/v0.5.4/10-planned-workspaces.png)
- [扩展工坊](screenshots/v0.5.4/11-extensions.png)
- [模型选择面板](screenshots/v0.5.4/12a-model-picker.png)
- [AI 助手](screenshots/v0.5.4/12-ai-assistant.png)

本轮 E2E 只运行 `npm run e2e` 并检查当轮 `report.json` 与截图，未读取或改写 `tests/e2e/electron.e2e.mjs`。尚未在真实 Minecraft 中加载数据包，也未验证真实第三方 AI、安装/卸载、签名或发布。

## 0.5.4 本地包与打包态复测

0.5.4 的便携 ZIP 已在独立目录完整解压，使用 `MC_E2E_EXE` 指向解压后的 EXE 运行 `npm run e2e`：11 步通过，页面和控制台错误均为 0；本地模拟对话 2 次、模型请求 2 次。该结果仅适用于便携版，不代表安装器已通过安装测试。

交付目录为 `../local-artifacts/0.5.4-verified/`。本地 electron-builder 26.18.0 使用 `--publish never` 和 `win.signExecutable=false` 生成 Windows x64 NSIS 与便携 ZIP。源码 ZIP 只收录应用源码、单测、必要的开发与构建文件和本版说明，不含历史证据、原始报告、私有配置、签名脚本、E2E 源码、依赖、缓存或构建产物。初次打包的目录仅供本地留档，不用于交付。

文件大小、最终复测结果见交付目录的 `CHECKS.md`；下载文件的 SHA-256 以同目录的 `SHA256SUMS.txt` 为准。清单放在包外，避免源码 ZIP 包含自身的哈希。

未执行：NSIS 安装/卸载、真实 Minecraft 加载、真实第三方 AI、联网版本重检、代码签名和发布。
