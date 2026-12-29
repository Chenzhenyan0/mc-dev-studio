# MC Dev Studio · Minecraft Java 版一体化开发工坊

面向 Minecraft **Java 版**开发者的 Windows 桌面工具。一个软件内集成四个工作台：

- **数据包**：可视化生成有序/无序合成配方，实时预览 JSON，导出带 `pack.mcmeta` 的数据包。
- **资源包**：从本机官方 Minecraft 客户端读取真实原版物品贴图，替换 PNG 后生成标准资源包。
- **服务端插件**：生成 Paper 或 Spigot 的 Gradle 插件工程、`plugin.yml`、Java 主类和命令骨架。
- **模组**：生成 Fabric、Forge、NeoForge、Quilt 四种加载器的 Gradle 模组工程。

中文界面、完全离线运行（模组/插件工程首次用 Gradle 构建时由 Gradle 联网下载依赖），不需要账号。物品图标不再使用自绘像素画：软件读取你电脑上官方客户端 jar 内的真实材质与模型引用。

![四个开发工作台中的资源包编辑器](docs/screenshots/resource-pack.png)

其他界面：[数据包工作台](docs/screenshots/workspace.png) · [资源包编辑器](docs/screenshots/resource-pack.png) · [服务端插件生成器](docs/screenshots/plugin.png) · [四加载器模组生成器](docs/screenshots/mod-forge.png)

## 1. 四个开发工作台

### 数据包工作台

- 有序合成 `minecraft:crafting_shaped` 与无序合成 `minecraft:crafting_shapeless`。
- 3×3 可视化工作台、物品中文名/英文 ID 搜索、自动裁剪空行空列、配方书分组与分类。
- CodeMirror 实时 JSON 预览；字段级中文错误提示。
- Java 1.21–1.21.11 共 12 个正式版的数据包格式、材料写法和 `pack.mcmeta`。
- 导入文件夹/ZIP 并读取 `pack.mcmeta`；无法用表单表示的配方与未知文件逐字节保留。
- 命名空间管理、本地 `.mcstudio` 项目保存/打开、文件夹与 ZIP 导出。

### 资源包工作台

- **真实原版材质**：自动从本机 `.minecraft/versions/*/*.jar` 读取官方 `assets/minecraft/textures` 和模型 JSON；物品图标按模型链解析到实际纹理，不使用猜测或自绘贴图。
- 支持手动选择官方客户端 jar；也可以设置 `MC_STUDIO_MINECRAFT_DIR` 指向自定义游戏目录。
- 选择物品后自动以原版贴图作为底稿，再导入自己的 PNG 替换。
- 按版本生成 `pack.mcmeta`（资源包格式）和贴图覆盖：
  - 1.21.1–1.21.3：`assets/minecraft/models/item/<物品>.json`；
  - 1.21.4–1.21.11：`assets/minecraft/items/<物品>.json` + 自定义模型与贴图。
- 支持 `pack.png` 图标、命名空间、文件夹与 ZIP 导出。
- 未找到原版客户端时显示明确的“选择客户端 jar”提示，不会伪造物品图标。

### 服务端插件工作台

- Paper / Spigot 两种 API 目标；生成 Java 21 Gradle 工程。
- 生成 `build.gradle`、`settings.gradle`、`gradle.properties`、`plugin.yml`、`JavaPlugin` 主类、命令执行器和 README。
- 插件名、版本、包名、主类、作者、描述、命令均做中文字段校验。
- Paper 依赖来自 `repo.papermc.io`，Spigot 依赖来自 Spigot 官方 snapshots 仓库。
- 导出完整工程文件夹或 ZIP。

### 模组工程工作台

同一套表单生成四种主流加载器工程：

| 加载器 | 生成内容 | 版本档案 |
|---|---|---|
| Fabric | `fabric.mod.json`、`ModInitializer`、Fabric Loom | 1.21.1 / 1.21.11 |
| Forge | `META-INF/mods.toml`、`@Mod` 入口、ForgeGradle 7 | 1.21.1 / 1.21.11 |
| NeoForge | `META-INF/neoforge.mods.toml`、`@Mod` 入口、ModDevGradle | 1.21.1 / 1.21.11 |
| Quilt | `quilt.mod.json`、`PreLaunchEntrypoint`、Quilt Loom | 1.21.1 / 1.21.11 |

每个工程包含构建脚本、Gradle 属性、入口 Java 类、加载器元数据、`.gitignore` 和构建说明。版本坐标与模板结构参考各加载器官方模板/元数据；生成器不会把依赖下载结果伪装成已构建产物。

## 2. 项目文件与产物

数据包项目可保存为 `.mcstudio`；资源包、插件工程和模组工程通过“导出文件夹 / 导出 ZIP”生成可直接继续开发的工程。

```text
我的数据包/
├─ pack.mcmeta
└─ data/<命名空间>/recipe/<配方名>.json

我的资源包/
├─ pack.mcmeta
├─ pack.png
├─ assets/minecraft/items/<物品>.json        # 1.21.4+
├─ assets/<命名空间>/models/item/<贴图>.json
└─ assets/<命名空间>/textures/item/<贴图>.png
```

## 3. 版本与格式依据

数据包格式、资源包格式与版本号来自 Mojang 官方 `version.json` 和公开版本清单；配方字段以官方客户端真实配方 JSON 与 [SpyglassMC/vanilla-mcdoc](https://github.com/SpyglassMC/vanilla-mcdoc) 交叉核对。版本支持矩阵：

| Java 正式版 | 数据包格式 | 资源包格式 |
|---|---:|---:|
| 1.21 / 1.21.1 | 48 | 34 |
| 1.21.2 / 1.21.3 | 57 | 42 |
| 1.21.4 | 61 | 46 |
| 1.21.5 | 71 | 55 |
| 1.21.6 | 80 | 63 |
| 1.21.7 / 1.21.8 | 81 | 64 |
| 1.21.9 / 1.21.10 | 88.0 | 69.0 |
| 1.21.11 | 94.1 | 75.0 |

复核命令：

```powershell
npm run verify:versions
```

该脚本只通过 HTTP Range 读取 12 个官方客户端 jar 的 `version.json` 并逐项比对，2026-12-29 实测 12/12 PASS。格式细节和 1.21.4 item definition 分界证据见 [docs/minecraft-format-verification.md](docs/minecraft-format-verification.md)。

## 4. 环境要求

- Windows 10/11 x64
- Node.js ≥ 22.13、npm ≥ 10（开发/构建/测试需要；打包产物运行不需要 Node.js）
- 资源包模块若要显示真实原版材质，需要本机安装 Minecraft Java 版客户端，或手动选择一个官方客户端 `.jar`
- 模组/插件工程首次用 Gradle 构建时需要 JDK 21、对应 Gradle 版本和网络（Gradle 下载 Minecraft/加载器依赖）

## 5. 安装、启动与开发

```powershell
npm ci
npm run build
npm start
```

开发模式：

```powershell
npm run dev
```

`npm start` 和 `npm run dev` 都由 Node 启动器清理可能存在的 `ELECTRON_RUN_AS_NODE` 环境变量，再启动 Electron。

## 6. 测试与打包

```powershell
npm run typecheck
npm test
npm run e2e
npm run dist
```

产物在 `release/`：

- `MC Dev Studio Setup 0.2.0.exe` — NSIS 安装包
- `MC Dev Studio-0.2.0-win.zip` — 便携版 ZIP
- `MC Dev Studio-0.2.0-source.zip` — 可继续开发的完整工程源码（不含 `node_modules` 与构建产物）

安装包未配置商业代码签名，Windows SmartScreen 可能提示未知发布者；请用交付目录中的 `release/SHA256SUMS.txt` 校验文件。

## 7. 游戏内手动验证清单

1. **数据包**：把导出的文件夹放到存档 `datapacks/`，执行 `/reload`、`/datapack list`，再执行 `/recipe give @s <命名空间>:<配方名>`，按预览配方摆放材料。
2. **资源包**：把导出的资源包放到 `.minecraft/resourcepacks/`，在游戏中启用；检查目标物品的图标与形状，确认与导入的 PNG 一致。
3. **服务端插件**：用 JDK 21 + Gradle 构建，把 `build/libs/*.jar` 放入 Paper/Spigot 的 `plugins/`，重启服务器，检查插件启用日志和命令 `/hello`。
4. **模组工程**：按对应加载器安装开发环境，用生成的 Gradle 工程构建并放入对应版本的模组加载器环境，检查入口类日志。

自动测试和 Schema 校验不能替代最终游戏加载；真实游戏版本和加载器版本必须与生成档案一致。

## 8. 测试覆盖

`npm test` 当前 72 个测试全部通过，覆盖：

- 数据包/资源包 12 个 Java 版本的格式号、`pack.mcmeta` 与配方 Schema；
- 资源包真实 PNG 提取、模型链解析、item definition 分界（1.21.3 与 1.21.4+）；
- 资源包 PNG 校验、重复物品、非法命名空间与导出文件结构；
- Paper/Spigot 插件工程、`plugin.yml`、Java 主类、命令和字段校验；
- Fabric/Forge/NeoForge/Quilt 四加载器 × 1.21.1/1.21.11 共 8 组工程生成；
- ZIP/文件夹导入导出安全限制、路径穿越、中文/空格路径、二进制逐字节保留；
- 数据包项目往返、命名空间、真实 Electron 窗口 E2E（数据包 + 资源包 + 插件 + 模组）。

详细结果见 [docs/VERIFICATION.md](docs/VERIFICATION.md)，插件/四加载器模板版本来源见 [docs/source-project-templates.md](docs/source-project-templates.md)。

## 9. 安全与文件限制

- ZIP 读取上限：10,000 个文件、单文件 32 MB、解压总量 128 MB；拒绝路径穿越、绝对路径、重名条目、ADS 冒号路径和 Windows 保留名。
- 文件夹读取跳过符号链接；导出先写临时目录/临时文件再改名；目标文件夹已存在时拒绝覆盖。
- Electron 使用 `contextIsolation`、禁用 `nodeIntegration`、开启 sandbox；严格 CSP 禁止渲染进程动态执行校验代码，Ajv 最终 Schema 校验固定在主进程。
- 客户端贴图只从本机 jar 读取，不随软件分发，不访问网络，不写入源游戏目录；缓存只保存在应用自己的 `userData` 目录。
- `.mcstudio` 项目文件有 256 MB 上限；导入数据包的未知文件以 Base64 保留，可能导致项目文件变大。

## 10. 已知限制

- 数据包首版只实现工作台有序/无序合成；熔炉、切石机、锻造、战利品表、进度和函数编辑器仍为规划中。
- 资源包首版只支持静态 PNG 物品贴图与物品模型覆盖；不处理动画 `.mcmeta`、方块状态、方块模型、音效、语言批量编辑。
- 插件生成器生成 Gradle 工程源码，不自动安装 JDK/Gradle，不执行 Gradle 构建；Paper/Spigot 服务器实际加载需目标环境验证。
- 模组生成器支持 Fabric/Forge/NeoForge/Quilt 的 1.21.1 与 1.21.11 模板，生成源码工程；不含 Gradle wrapper，需本机安装 Gradle，且本轮未在真实 Gradle/游戏中编译验证。Quilt 使用官方元数据中的 beta loader，标为实验性。
- 当前只生成 x64 NSIS 安装包和便携 ZIP，不提供 ARM64、Microsoft Store 或代码签名版本。
- 所有“原版贴图”都来自用户本机官方客户端；若本机找不到客户端 jar，软件显示占位提示，不会用自绘图标冒充原版。
- 真实游戏内 `/reload`、资源包启用、服务端插件加载和模组加载仍需按第 7 节手动验证。

## 11. 目录结构

```text
src/
├─ shared/
│  ├─ domain/            数据包项目、配方编译、路径规则
│  ├─ minecraft/         版本/物品数据、pack.mcmeta、Schema
│  ├─ modules/           资源包、插件、四加载器模组生成器
│  └─ extensions/        模块注册表与扩展边界
├─ main/                 Electron、IPC、文件/ZIP、原版客户端贴图读取
├─ preload/              contextBridge API
└─ renderer/             React 中文界面、四个工作台、预览与状态
tests/                   单元/集成测试 + 真实 Electron E2E
scripts/                 启动器、版本核验、图标生成
build/                   应用图标
docs/                    格式证据、验收记录、截图、示例数据包
```

---

MC Dev Studio 是非官方社区工具，与 Mojang Studios / Microsoft 无隶属关系。Minecraft 是 Mojang Studios 的商标。
