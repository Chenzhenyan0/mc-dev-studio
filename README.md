# MC Dev Studio · Minecraft Java 版一体化开发工坊 0.5.3

面向 Minecraft **Java 版**开发者的 Windows 桌面工具。当前可用的是数据包工作台（含函数与标签）、扩展工坊和 AI 助手；资源包、服务端插件、模组工程工作台显示“规划中，暂不提供服务”。

- **数据包**：1.13–26.4.1 全正式版档案，可视化生成有序/无序合成配方、函数与标签，并支持多实例页签。
- **资源包（规划中，暂不提供服务）**：读取本机官方客户端真实原版贴图，替换 PNG 并导出资源包。
- **服务端插件（规划中，暂不提供服务）**：生成 Paper / Spigot 的 Gradle 插件工程。
- **模组（规划中，暂不提供服务）**：生成 Fabric、Forge、NeoForge、Quilt 四种加载器工程。
- **AI 助手**：接入用户自己配置的 OpenAI 兼容模型服务，读取当前工作台文本上下文，提供中文开发建议。

数据包编辑与导出可离线使用。主动下载客户端素材、调用 AI 服务时需要网络。物品图标不内置、不自绘：软件从本机已安装的官方 Minecraft 客户端 jar 读取真实材质与模型引用。

![0.5.3 配方工作台](docs/screenshots/v0.5.3/workspace.png)

### 0.5.3 操作变化

- 配方列表可按命名空间、配方名或产物 ID 过滤，Enter 打开首项，Esc 清除筛选。物品库可直接拖至材料格和产物格，保留原来的点击填入操作。
- 点击实例栏右侧的“收起预览”扩大编辑区，点击“展开预览”恢复。实例页签和预览页签支持左右键与 Home / End；复制按钮只在成功后显示勾选反馈。
- 扩展工坊可搜索工具并进入对应工作台；系统“减少动态效果”设置会关闭滑动和弹性过渡。工程格式不变。

其他界面：[函数与标签](docs/screenshots/v0.5.3/functions.png) · [扩展工坊](docs/screenshots/v0.5.3/extensions.png) · [AI 助手](docs/screenshots/v0.5.3/ai-assistant.png)

界面动效参考 [Seokwoooo/lucian-uxui](https://github.com/Seokwoooo/lucian-uxui)，详见 [六项参考与 MIT 许可](docs/LUCIAN-NOTICE.txt)。

## 1. 工作台

以下标为“规划中”的章节描述目标能力和源码中的实验实现，当前桌面版不提供这些工作台的生成或导出功能。

### 数据包工作台

- 有序合成 `minecraft:crafting_shaped` 与无序合成 `minecraft:crafting_shapeless`。
- **Java 1.13–26.4.1 共 53 个正式版**的独立版本档案；完整矩阵见 [docs/version-matrix.md](docs/version-matrix.md)。
- 按版本自动切换：配方目录（1.21 前为 `recipes/`，1.21+ 为 `recipe/`）、材料写法（1.21.2+ 为字符串）、结果写法（1.20.5+ 为 `{id,count}`）和 `pack.mcmeta` 格式。
- 3×3 可视化工作台、物品中文名/英文 ID 搜索、自动裁剪空行空列、配方书分类/分组、新手字段解释。
- 实时 JSON 预览与中文错误提示；导出前按所选版本 Schema 再校验。
- 导入文件夹/ZIP，读取 `pack.mcmeta`，识别版本；无法表单化的配方和未知文件原样保留。
- 导入时兼容读取 `pack_format`、`min_format`/`max_format` 与 `supported_formats` 兼容范围。
- 命名空间管理、本地 `.mcstudio` 项目保存/打开、文件夹与 ZIP 导出。
- **函数与标签**：编辑 `.mcfunction` 函数文件，支持 `#` 注释、`$` 宏与参数校验、`load`/`tick` 函数标签；Java 1.21 前后自动切换 `function`/`functions` 目录。
- **实例页签**：顶部可同时打开多个数据包实例，切换/关闭时保留各自的未保存状态。
- **导入数据包**：支持本软件 `.mcstudio` 工程文件、完整数据包文件夹或 ZIP。

### 资源包工作台（规划中，暂不提供服务）

- **真实原版材质**：从本机 `.minecraft/versions/*/*.jar` 读取官方 `assets/minecraft/textures` 与模型 JSON，按模型链解析纹理，不猜测贴图。
- 可在左下角选择官方客户端 jar，或从 Mojang 官方源 / BMCLAPI 镜像源在线下载（下载前确认来源，镜像不可用时自动回退官方源）；也支持环境变量 `MC_STUDIO_MINECRAFT_DIR` 指向自定义游戏目录。
- 物品选择后自动以原版贴图作底稿，再导入自己的 PNG 替换。
- **1.13–26.4.1 全部 53 个正式版**的资源包格式与模型目录规则：
  - 1.21.3 及以前：`assets/minecraft/models/item/<物品>.json`；
  - 1.21.4 起：`assets/minecraft/items/<物品>.json` item definition + 自定义模型和贴图。
- 支持 `pack.png`、命名空间、文件夹与 ZIP 导出。

### 服务端插件工作台（规划中，暂不提供服务）

- **Paper / Spigot** 两种目标，生成 Java Gradle 工程。
- 生成 `build.gradle`、`settings.gradle`、`gradle.properties`、`plugin.yml`、`JavaPlugin` 主类、命令骨架和 README。
- Paper 目标支持 1.17–1.21.11 的有效 `paper-api` 坐标；Spigot 目标支持 1.13–1.21.11。
- 自动按目标版本的官方 Java 要求生成 Java toolchain 与 `api-version`；生成源码工程不自动构建，也不下载依赖。
- 文件夹/ZIP 导出，文件校验通过后写盘。

### 模组工程工作台（规划中，暂不提供服务）

| 加载器 | 生成内容 | 档案 |
|---|---|---|
| Fabric | `fabric.mod.json`、`ModInitializer`、Fabric Loom | 1.21.1 / 1.21.11 |
| Forge | `META-INF/mods.toml`、`@Mod` 入口、ForgeGradle 7 | 1.21.1 / 1.21.11 |
| NeoForge | `META-INF/neoforge.mods.toml`、`@Mod` 入口、ModDevGradle | 1.21.1 / 1.21.11 |
| Quilt | `quilt.mod.json`、`PreLaunchEntrypoint`、Quilt Loom | 1.21.1 / 1.21.11 |

所有版本坐标、模板结构均按加载器官方 MDK/元数据核对，详见 [docs/source-project-templates.md](docs/source-project-templates.md)。生成器输出可继续开发的源码工程，不包含 Gradle wrapper；首次构建需要 JDK 21、对应 Gradle 版本和网络。

### AI 助手

- 支持任意 OpenAI 兼容 Chat Completions 服务：填写 `Base URL`、`模型名称`、`API Key`。
- 填写 `Base URL` 与 `API Key` 后可一键“获取模型列表”，软件从服务端 `/models` 接口自动拉取模型 ID 并支持在模型选择面板中搜索选择；也可手动输入模型名。
- 可选附带数据包、资源包、插件或模组工作台的当前文本上下文和校验错误；不发送图片二进制或本机路径。
- 一键连接测试，错误以中文显示；AI 只给出建议，不会直接改写文件或执行游戏/服务端操作。

## 2. 版本与格式核验

完整全版本表格见 [docs/version-matrix.md](docs/version-matrix.md)。重点版本：

| Java 正式版 | 数据包格式 | 资源包格式 |
|---|---:|---:|
| 1.13–1.14.4 | 4 | 4 |
| 1.15–1.16.1 | 5 | 5 |
| 1.16.2–1.16.5 | 6 | 6 |
| 1.17–1.17.1 | 7 | 7 |
| 1.18.2 | 9 | 8 |
| 1.19.3 | 10 | 12 |
| 1.20.4 | 26 | 22 |
| 1.20.5 / 1.20.6 | 41 | 32 |
| 1.21.1 | 48 | 34 |
| 1.21.4 | 61 | 46 |
| 1.21.11 | 94.1 | 75.0 |
| 26.2 | 107.1 | 88.0 |
| 26.4 / 26.4.1 | 129.0 | 104.0 |

全版本逐项（含 `world_version`、Java 要求和格式来源）在 [docs/version-matrix.md](docs/version-matrix.md)。

核验命令：

```powershell
npm run verify:versions
```

脚本从 Mojang 官方清单读取 53 个正式版，能取到 `version.json` 的客户端 jar 直接读取，旧版本用 mcmeta 官方摘要交叉核验；1.13 三个版本按 Wiki 表固定。详细证据见 [docs/minecraft-format-verification.md](docs/minecraft-format-verification.md)。

## 3. AI 助手配置

1. 进入左侧 **AI 助手**。
2. 填写：
   - `Base URL`：例如 `https://api.openai.com/v1`、`https://api.deepseek.com/v1`，也可以填完整的 `.../chat/completions` 地址；
   - `模型名称`：可点“获取模型列表”从服务端自动拉取并打开模型选择面板，例如 `deepseek-chat`、`gpt-4o-mini` 或你的兼容服务模型名；也可手动填写；
   - `API Key`：用户自己的密钥，不是软件内置额度。
3. 点“保存并测试”，成功后可发送问题。对话只发送当前选中的工作台文本上下文和最近消息。

### 密钥安全边界

API Key 只通过 IPC 交给 Electron 主进程，主进程使用 `safeStorage`（Windows DPAPI）加密保存到应用 `userData/ai-config.json`；渲染进程只能看到“是否已配置”，不能读取明文，密钥不会写入项目文件、导出工程、日志或网络响应。若系统加密不可用，密钥只保留在本次应用会话，重启后需要重新输入。完整协议、上下文边界与失败处理见 [docs/AI-ASSISTANT.md](docs/AI-ASSISTANT.md)。

## 4. 环境、安装与启动

- Windows 10/11 x64
- Node.js ≥ 22.13、npm ≥ 10（开发/构建/测试需要；安装包运行不需要）
- 物品材质可从本机 Java 版客户端读取，也可以手动选择官方客户端 `.jar`
- AI 助手需要用户自己的 OpenAI 兼容 API 服务
- 模组/插件工程首次构建需要对应 JDK、Gradle 与网络

```powershell
npm ci
npm run build
npm start
```

开发：

```powershell
npm run dev
```

`npm start` 和 `npm run dev` 都会清理可能存在的 `ELECTRON_RUN_AS_NODE` 环境变量，再启动 Electron。

## 5. 测试与打包

```powershell
npm run typecheck
npm test
npm run build
npm run e2e
```

当前验收情况见 [验证记录](docs/VERIFICATION.md)。Windows 发行文件命名如下：

- `MC Dev Studio Setup 0.5.3.exe` — NSIS 安装包
- `MC Dev Studio-0.5.3-win.zip` — 便携版 ZIP
- `MC Dev Studio-0.5.3-source.zip` — 工程源码（不含依赖和构建产物）

**0.5.3 发行包已使用本地自签名证书签名，并随包提供公钥证书 `MC Dev Studio - Chen_Zhenyan.cer`。** 请核对同目录 `SHA256SUMS.txt`；便携版需完整解压 ZIP 后运行其中的 `MC Dev Studio.exe`，不要只复制单个 EXE。未信任该自签名证书的电脑仍可能提示未知发布者，商业 CA 签名未做。

开发时按上面的命令验证即可。`npm run dist` 会生成临时自签名证书，为应用 exe 与 NSIS 安装包签名并写入 `release/`；临时私钥在打包结束后删除。

## 6. 游戏内 / 服务端手动验证

当前版本可验证第 1 项。第 2–4 项供相应工作台开放后使用。

1. **数据包**：将导出的 `pack.mcmeta` 与 `data/` 放入存档 `datapacks/`，执行 `/reload`、`/datapack list`；配方目录按导出时选择的版本应为 `recipes/`（1.21 前）或 `recipe/`（1.21+）。
2. **资源包**：把导出的资源包放入 `.minecraft/resourcepacks/`，在游戏中启用，检查目标物品贴图是否为你的 PNG。
3. **服务端插件**：使用目标 JDK + Gradle 构建，将 `build/libs/*.jar` 放入 Paper/Spigot 的 `plugins/`，重启服务器并测试生成的命令。
4. **模组工程**：按加载器安装开发环境，构建后将 JAR 放入对应加载器环境，检查入口类日志。

自动测试、Schema 和格式核验不能替代真实游戏/服务端加载。

## 7. 已知限制

- 数据包已实现工作台有序/无序合成与函数/标签编辑；熔炉、切石机、锻造、战利品表、进度编辑器仍为规划中。
- 当前“全版本”覆盖 **1.13–26.4.1 的 53 个正式版**，默认新项目为 1.21.11（最稳妥的完整物品/配方档案），可在设置里切换到任意正式版；不含快照/预发布版。1.13 的格式号按 Wiki 表固定，旧客户端无 `version.json` 的版本由官方衍生摘要交叉核验。
- 资源包只支持静态 PNG 物品贴图与模型覆盖；不处理动画 `.mcmeta`、方块状态、方块模型、音效、语言批量编辑。
- 插件生成器生成源码工程，不自动安装 JDK/Gradle，不执行构建；Paper 有效坐标从 1.17 起，Spigot 从 1.13 起，26.x 插件 API 尚未纳入。
- 模组生成器目前只提供 1.21.1/1.21.11 档案，覆盖 Fabric/Forge/NeoForge/Quilt；不含 Gradle wrapper，且本轮未在真实 Gradle/游戏中编译验证。Quilt 使用官方元数据中的 beta loader，标为实验性。
- AI 助手调用的是用户配置的第三方服务；可用模型、计费、隐私政策和输出质量由该服务决定。软件不内置 API Key，也不把密钥发送给渲染进程。
- 当前只生成 x64 NSIS 安装包和便携 ZIP，不提供 ARM64 或 Microsoft Store 版本；发行包使用本地自签名证书，不是商业 CA 签名版。
- 游戏内 `/reload` 和实际配方、函数行为仍需按第 6 节手动验证。

## 8. 目录结构

```text
src/
├─ shared/
│  ├─ domain/            数据包项目、配方编译、路径规则
│  ├─ minecraft/         全版本档案、物品目录、pack.mcmeta、Schema
│  ├─ modules/           资源包、插件、四加载器模组生成器
│  └─ extensions/        模块注册表与扩展边界
├─ main/                 Electron、IPC、文件/ZIP、原版贴图、AI Host
├─ preload/              contextBridge API
└─ renderer/             React 中文界面、六个模块入口、预览与状态
tests/                   单元/集成测试 + 真实 Electron E2E（含 AI mock）
scripts/                 启动器、全版本数据同步、版本核验、图标生成
docs/                    版本矩阵、格式证据、验收记录、截图
```

---

MC Dev Studio 是非官方社区工具，与 Mojang Studios / Microsoft 无隶属关系。Minecraft 是 Mojang Studios 的商标。

开发者：陈真研（Chen_Zhenyan）。Copyright © 2026 Chen_Zhenyan (陈真研)。
