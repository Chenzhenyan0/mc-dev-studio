# MC Dev Studio · 我的世界 Java 版数据包工作台

面向 Minecraft **Java 版**新手开发者的 Windows 桌面工具（离线、中文）。用表单生成工作台合成配方，实时校验并预览 JSON，导出为合法数据包文件夹或 ZIP，也能导入已有数据包读取 `pack.mcmeta`。

> 仅支持 Java 版，不含中国版、基岩版。

## 功能

- 有序合成（3×3 工作台）与无序合成配方生成
- 实时 JSON 预览与中文校验提示（命名空间、配方名、产物、数量、物品是否存在）
- 离线物品搜索（按英文 ID 或中文名，仅列出所选版本存在的物品）
- 版本化：内置 Java 1.21–1.21.11 共 12 个正式版的数据包格式号与物品堆叠上限
- 导出数据包文件夹（含合法 `pack.mcmeta`）
- 导入已有数据包（文件夹或 ZIP），读取元数据、识别版本、加载可编辑配方
- 另存时**保留全部原始文件**（含未知文件与二进制），只覆盖你编辑过的配方
- 完全离线运行，无需账号、无需联网

## 环境要求

- Windows 10/11 x64
- Node.js ≥ 22.13（仅开发/构建需要；安装包与便携版运行不需要）

## 安装与启动（开发）

在 PowerShell 中，进入本目录：

```powershell
npm ci
npm run build
npm run dev      # 开发模式启动
```

## 构建

```powershell
npm run build        # 类型检查 + 三进程生产构建到 out/
npm test             # 运行全部单元/集成测试
npm run smoke        # 真实 Electron 窗口加载测试（见下方已知限制）
```

## 打包

```powershell
npm run dist           # 同时产出 NSIS 安装包与便携 ZIP
npm run dist:win       # 仅 NSIS 安装包
npm run dist:portable  # 仅便携 ZIP
```

产物在 `release/`：

- `MC Dev Studio Setup 0.1.0.exe`（NSIS 安装包，可选安装目录）
- `MC Dev Studio-0.1.0-win.zip`（解压即用的便携版）

## 数据来源与版本

数据包格式号与物品表来自 Mojang 官方版本清单（`piston-meta.mojang.com`）、官方中文语言资源，以及 `misode/mcmeta` 各正式版的 `item_components`。格式与材料写法变化依据官方更新说明：

- 1.21.2 起材料由对象 `{"item":...}` 改为字符串（[1.21.2 更新说明](https://www.minecraft.net/en-us/article/minecraft-java-edition-1-21-2)）
- 1.21.9 起包版本支持 `min_format`/`max_format`（[1.21.9 更新说明](https://www.minecraft.net/fr-fr/article/minecraft-java-edition-1-21-9)）

维护者重新生成离线物品表（需联网，普通使用不需要）：

```powershell
node scripts/sync-items.mjs
node tests/data.mjs
```

## 游戏内手动验证清单

导出的数据包在 Minecraft Java 1.21.x 中验证：

1. 把导出的文件夹放入存档的 `datapacks/` 目录（或世界数据包的 `datapacks/`）。
2. 进入世界执行 `/reload`，应无红色报错。
3. 执行 `/datapack list`，能看到该数据包为 enabled。
4. 打开工作台，按配方放入材料，产物应与设定一致。

## 已知限制

- **本机 Electron 启动**：当前开发机为 Windows 11（build 26300），Chromium 渲染器沙箱会以 `STATUS_BREAKPOINT (0x80000003)` 崩溃，连 `electron --version` 都受影响；加 `--no-sandbox` 可正常启动。这是环境问题（参见 [Chromium issue](https://issues.chromium.org/issues/577213782)），不是应用缺陷。`npm run smoke` 已内置 `--no-sandbox` 用于验证；正式分发默认保留沙箱，换到正常 Windows 10/11 环境应可直接启动，**需在目标机重验**。
- 目前实现有序/无序工作台合成配方；战利品表、进度、函数、资源包编辑器与服务端插件生成器仅预留模块边界，尚未实现。
- 数据包格式号按版本独立配置；界面并列显示游戏版本与格式号，导入时若一个格式号对应多个版本会提示，不宣称支持未验证的快照版本。
- 游戏内兼容性以手动验证清单为准，软件侧仅做结构与字段校验。

## 目录结构

```
src/core/        纯逻辑：版本表、配方生成与校验、物品搜索
src/main/        Electron 主进程：窗口、IPC、数据包读写、ZIP 安全导入
src/preload/     隔离通信桥
src/renderer/    React 界面
tests/           单元与集成测试
scripts/         离线数据同步脚本（维护者用）
```

## 测试

```powershell
npm test
```

覆盖：配方生成（有序/无序/跨版本材料结构）、路径与设备名安全、数据包构建、文件夹/ZIP 安全导入（路径穿越、大小上限、重名）、无损往返、版本格式号与中文错误提示。
