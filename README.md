<div align="center">

<h1>🎮 MC Dev Studio</h1>

<h3>Minecraft Java 版 · 一体化开发工坊</h3>

<p><strong>数据包配方 · 函数与标签 · 数据模板 · 实例页签 · 扩展工坊 · AI 助手</strong></p>

[![Version](https://img.shields.io/badge/dev-0.5.4-d29922?style=flat-square)](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.4)
[![Roadmap](https://img.shields.io/badge/1.0.0-coming%20soon-2f7d61?style=flat-square)](#100-正式版预告)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-1f6feb?style=flat-square)](#下载与安装)
[![Electron](https://img.shields.io/badge/Electron-45.8.2-47848f?style=flat-square)](https://www.electronjs.org/)
[![Tests](https://img.shields.io/badge/tests-171%20passing-2f7d61?style=flat-square)](docs/VERIFICATION.md)
[![Release](https://img.shields.io/github/v/release/Chenzhenyan0/mc-dev-studio?style=flat-square&color=2f7d61)](https://github.com/Chenzhenyan0/mc-dev-studio/releases/latest)

</div>

---

> **当前可用**：数据包工作台、扩展工坊、AI 助手
>
> **规划中，暂不提供服务**：资源包工作台、服务端插件工作台、模组工程工作台
>
> **当前版本**：`v0.5.4` · **开发版**（Windows x64，本地预览包，未签名，不是最终效果）
>
> **1.0.0 正式版**：敬请期待 🚧
>
> **开发者**：陈真研（Chen_Zhenyan）

---

## 目录

- [项目简介](#项目简介)
- [工程实力](#工程实力)
- [界面预览](#界面预览)
- [功能总览](#功能总览)
- [数据包工作台](#数据包工作台)
- [函数与标签](#函数与标签)
- [实例页签与数据包导入](#实例页签与数据包导入)
- [AI 助手](#ai-助手)
- [数据模板](#数据模板)
- [0.5.4 更新内容](#054-更新内容)
- [下载与安装](#下载与安装)
- [快速开始](#快速开始)
- [使用流程](#使用流程)
- [版本与格式支持](#版本与格式支持)
- [安全与隐私](#安全与隐私)
- [测试与验收](#测试与验收)
- [项目结构](#项目结构)
- [文档导航](#文档导航)
- [已知限制与路线图](#已知限制与路线图)
- [常见问题](#常见问题)
- [1.0.0 正式版预告](#100-正式版预告)
- [版本历史](#版本历史)
- [开发者与声明](#开发者与声明)

---

## 项目简介

**MC Dev Studio** 是一款面向 Minecraft **Java 版**开发者的 Windows 桌面工具。目标是把数据包、资源包、服务端插件、模组工程和 AI 辅助开发放进同一个中文界面里，让开发者不用在多个命令行和编辑器之间来回切换。

当前版本聚焦**数据包开发**：

- 🧱 **可视化配方编辑**：有序合成 / 无序合成，3×3 工作台，实时 JSON 预览与 Schema 校验。
- ⚡ **函数与标签**：`.mcfunction` 编辑、`load` / `tick` 函数标签、宏与优化提醒。
- 🧪 **数据模板**：加工、锻造、拼图结构、维度、附魔、装备、交易与环境时间线，按版本提供可编辑示例。
- 🗂️ **多实例页签**：像浏览器一样同时打开多个数据包，切换不丢状态。
- 📦 **完整导入导出**：支持 `.mcstudio` 工程、完整数据包文件夹或 ZIP；未知文件原样保留。
- 🤖 **AI 助手**：接入任意 OpenAI 兼容服务，读取当前工作台文本上下文并给出中文开发建议。
- 🧩 **扩展工坊**：统一展示可用与规划中的模块，并可直接搜索进入对应工作台。

数据包编辑与导出可完全离线使用；只有主动下载原版客户端素材、调用 AI 服务时才需要联网。物品图标不内置、不自绘，软件从本机已安装的官方 Minecraft 客户端 jar 读取真实材质与模型引用。

---

## 工程实力

| **53** | **1,699** | **171** | **11** | **129** | **14,300+** |
|---|---:|---:|---:|---:|---:|
| Java 正式版档案 | 原版物品目录 | 单元/集成测试 | E2E 步骤 | 工程文件 | 代码行数 |

### 技术栈

| 层级 | 选型 |
|---|---|
| 桌面运行时 | Electron 45.8.2 · electron-vite 6 |
| 界面 | React 19 · TypeScript 5.9 · Zustand 5 |
| 编辑器 | CodeMirror 6 · 自定义 JSON 预览 |
| 校验与数据 | Ajv 8 · Zod 4 · JSZip · yauzl |
| 测试 | Vitest 5（171 项）· Playwright-core（真实 Electron E2E） |
| 打包 | electron-builder 26 · NSIS + ZIP · 本地自签名 |

### 架构图

```mermaid
flowchart LR
    UI["React 渲染层<br/>中文界面 / 实例页签"] --> Store["Zustand<br/>项目与实例状态"]
    Store --> Domain["Shared Domain<br/>配方 / 函数 / 数据模板 / 项目校验"]
    Domain --> IPC["contextBridge / IPC"]
    IPC --> Main["Electron Main<br/>pack / importer / services"]
    Main --> Files[("数据包 / .mcstudio<br/>文件夹 / ZIP")]
    Main --> Assets["原版客户端素材<br/>本机 jar 解析"]
    Main --> AI["AI Host<br/>OpenAI 兼容 / 重试"]
    Files --> Export["导出产物<br/>文件夹 / ZIP"]
```

### 工程化亮点

- **纯逻辑与界面分离**：配方/函数/项目格式校验集中在 `src/shared`，UI 只负责展示与编辑。
- **严格生成、宽松解析**：导出前按目标版本 Schema 二次校验；导入时兼容 `supported_formats` 等历史写法。
- **无损导入承诺**：无法表单化的配方、函数、标签和未知文件按原始字节保留，导出不丢失。
- **版本档案驱动**：53 个 Java 正式版独立决定目录、字段和 `pack.mcmeta` 写法，不把 1.21.x 当同一格式。
- **安全边界**：AI Key 只在主进程加密存储；ZIP/路径读取拒绝穿越、重名和超限条目。
- **可复现验收**：15 个测试文件、171 项测试、11 步真实 Electron E2E、便携版复测与 asar 哈希回证。

---

## 界面预览

| 配方工作台 | 函数与标签 |
|---|---|
| ![配方工作台](docs/screenshots/v0.5.4/01-workspace-top.png) | ![函数与标签](docs/screenshots/v0.5.4/05-function-editor.png) |
| **AI 助手** | **扩展工坊** |
| ![AI 助手](docs/screenshots/v0.5.4/12-ai-assistant.png) | ![扩展工坊](docs/screenshots/v0.5.4/11-extensions.png) |

> 界面动效参考 [Seokwoooo/lucian-uxui](https://github.com/Seokwoooo/lucian-uxui)，六项参考与 MIT 许可见 [docs/LUCIAN-NOTICE.txt](docs/LUCIAN-NOTICE.txt)。

---

## 功能总览

| 模块 | 状态 | 说明 |
|---|---|---|
| **数据包工作台** | ✅ 可用 | 有序/无序合成配方、全版本档案、实时校验、文件夹与 ZIP 导出 |
| **函数与标签** | ✅ 可用 | `.mcfunction` 编辑、`load` / `tick` 标签、注释/宏/目录规则校验 |
| **数据模板** | ✅ 可用 | 加工、锻造、拼图结构、维度、附魔、装备、交易、环境时间线模板 |
| **实例页签** | ✅ 可用 | 多数据包并行打开、切换保留未保存状态、关闭前确认 |
| **数据包导入** | ✅ 可用 | `.mcstudio` 工程、完整数据包文件夹或 ZIP，未知内容无损保留 |
| **扩展工坊** | ✅ 可用 | 左侧模块栏入口，搜索扩展并打开对应工作台 |
| **AI 助手** | ✅ 可用 | OpenAI 兼容服务、模型列表、上下文对话、429/5xx 自动重试 |
| **资源包工作台** | 🧭 规划中 | 规划提供原版贴图读取、PNG 替换与资源包导出 |
| **服务端插件工作台** | 🧭 规划中 | 规划生成 Paper / Spigot Gradle 工程与 `plugin.yml` |
| **模组工程工作台** | 🧭 规划中 | 规划生成 Fabric / Forge / NeoForge / Quilt 工程 |

> 三个规划中工作台在侧栏中保留入口，点击会显示「规划中，暂不提供服务」；当前不提供生成或导出。

---

## 数据包工作台

### 配方编辑

- 有序合成 `minecraft:crafting_shaped` 与无序合成 `minecraft:crafting_shapeless`。
- **Java 1.13–26.4.1 共 53 个正式版**的独立版本档案，每个小版本独立配置。
- 3×3 可视化工作台、物品中文名/英文 ID 搜索、自动裁剪空行空列。
- 物品库可直接**拖放**到材料格或产物格，也保留点击填入操作。
- 配方列表支持按**命名空间、配方名或产物 ID** 过滤；`Enter` 打开首项，`Esc` 清除筛选。
- 配方书分类、分组、解锁提示；新手字段说明与中文错误提示。
- 实时 JSON 预览；导出前按当前版本 Schema 再次校验。

### 按版本自动切换

不同 Java 版本使用不同的数据包目录与字段写法，软件按所选版本自动生成：

| 内容 | 版本分界 |
|---|---|
| 配方目录 | 1.21 前 `recipes/`；1.21 起 `recipe/` |
| 材料写法 | 1.21.2 起字符串；更早为对象写法 |
| 结果写法 | 1.20.5 起 `{id, count}`；更早为 `{item, count}` |
| `pack.mcmeta` | 1.21.9+ 写 `pack_format + min_format + max_format`；旧版写整数 `pack_format` |
| 函数目录 | 1.21 前 `functions/`；1.21 起 `function/` |

### 导入与导出

- 导入数据包文件夹或 ZIP；读取 `pack.mcmeta` 并识别 Java 版本。
- 兼容读取 `pack_format`、`min_format` / `max_format` 与 `supported_formats` 兼容范围。
- 无法表单化的配方、函数、标签和其他文件按原始字节保留，导出时不丢失。
- 支持文件夹导出与 ZIP 导出；导出前主进程再次校验。
- 命名空间管理；本地 `.mcstudio` 项目保存、打开与另存。

---

## 函数与标签

在数据包侧栏进入 **函数与标签**，即可编辑 `.mcfunction` 文件并生成函数标签：

- 支持 `#` 注释、行末 `\` 续行、`$` 宏行与 `$(名称)` 参数校验。
- 验证命令不能带前导 `/`，每行一条命令。
- 可把函数加入 `load`（加载时执行）或 `tick`（每刻执行）标签。
- 自动按版本生成目录：`data/<命名空间>/function/` 或旧版 `functions/`。
- 内置数据包优化提醒：`tick` 中未加 `type=` 的 `@e` 选择器、实体 NBT 操作、`schedule` 用法、宏参数超过 8 个等。
- 函数也与项目一起保存，并在导出时写入数据包。

```mcfunction
# 加载时向所有玩家问好
say 欢迎来到服务器！

# 示例：每刻让所有玩家轻微上浮（仅演示，注意 tick 性能）
execute as @a at @s run tp @s ~ ~0.5 ~
```

---

## 数据模板

0.5.4 新增 **数据模板** 工作区：从数据包侧栏或扩展工坊打开，按版本提供可编辑示例，右侧实时显示**模板 JSON**。最多保存 500 组 `.mcstudio` 表单草稿；切换版本不会移除现有草稿，但不兼容的草稿会阻止导出。导出的数据包只包含游戏文件，不包含编辑器草稿；重新导入时不能还原为模板，未识别的文件仍按原样保留。

| 模板 | Java 版 | 输出与限制 |
|---|---|---|
| 熔炉 | 1.13–26.4.1 | 每次加工一件，可设置耗时与经验 |
| 高炉、烟熏炉、营火、切石机 | 1.14–26.4.1 | 营火不发放经验；切石机可设置产出数量 |
| 锻造台升级、锻造台纹饰 | 分别从 1.20、1.21.5 起，至 26.4.1 | 三槽升级；纹饰由图案 ID 指定 |
| 自定义拼图结构 | 1.21.11 | 生成模板池、结构和结构集；引用已有建筑或自备 NBT，不生成建筑本体 |
| 单群系维度 | 1.21.11 | 生成维度定义，使用已有群系与噪声设置，不含传送门 |
| 主手伤害附魔 | 1.21–26.4.1 | 为指定物品或物品标签设置随等级增加的主手伤害 |
| 可穿戴装备 | 1.21.2–26.4.1 | 用物品修饰器设置槽位、穿戴者与替换规则，不添加护甲值或模型 |
| 村民交易、交易标签、交易集 | 26.1–26.4.1 | 定义交换条件、追加候选交易或设置抽选规则；已有村民可能保留旧交易 |
| 环境属性时间线、时间线标签 | 1.21.11–26.4.1 | 用两帧颜色控制天空或雾色，通过标签让维度加载时间线 |

> 模板支持范围与项目版本档案是两件事；上表是可选版本，不代表已在真实游戏中加载验证。

---

## 实例页签与数据包导入

### 实例页签

数据包工作台顶部提供类似浏览器的实例页签：

- 可同时打开多个数据包实例。
- 切换页签时保留各实例的项目内容、当前配方/函数、预览页签与未保存状态。
- 关闭有未保存修改的页签会弹出确认。
- 支持“新建实例”、从工程文件导入、从完整数据包导入。

### 导入数据包

数据包工作台支持三种导入来源：

1. **`.mcstudio` 工程文件**：恢复本软件保存的完整项目。
2. **完整数据包文件夹**：读取 `pack.mcmeta`、配方、函数与标签。
3. **完整数据包 ZIP**：支持根目录直接是 `pack.mcmeta`，也支持 ZIP 内只有一层数据包文件夹。

导入后自动新增实例页签；无法解析的内容按原样保留。

---

## AI 助手

### 能力

- 支持任意 **OpenAI 兼容 Chat Completions** 服务。
- 填写 `Base URL`、`模型名称`、`API Key` 后可一键「获取模型列表」，从服务端 `/models` 拉取模型并可搜索选择，也支持手动输入模型名。
- 可附带当前数据包/工作台的文本上下文与校验错误，获得中文开发建议。
- 一键连接测试；遇到 `429 / 500 / 502 / 503 / 504` 指数退避自动重试，并遵循 `Retry-After`。
- AI 只给出建议，不直接改写文件，也不执行游戏/服务端操作。

### 配置步骤

1. 进入左侧 **AI 助手**。
2. 填写 `Base URL`（例如 `https://api.openai.com/v1`、`https://api.deepseek.com/v1`，也可填完整的 `.../chat/completions` 地址）。
3. 点击「获取模型列表」选择模型，或手动填写模型名称。
4. 填写自己的 `API Key`，点击「保存并测试」。
5. 连接成功后即可发送问题。

### 密钥安全

API Key 只通过 IPC 交给 Electron 主进程，主进程使用 `safeStorage`（Windows DPAPI）加密保存到应用 `userData/ai-config.json`；渲染进程只能看到「是否已配置」，无法读取明文。密钥不会写入项目文件、导出工程、日志或网络响应。若系统加密不可用，密钥只保留在本次应用会话，重启后需要重新输入。完整协议见 [docs/AI-ASSISTANT.md](docs/AI-ASSISTANT.md)。

---

## 0.5.4 更新内容

- 新增 **数据模板** 工作区：覆盖加工、锻造、拼图结构、单群系维度、附魔、可穿戴装备、村民交易与环境属性时间线等模板。
- 数据模板按版本提供可编辑示例，支持多文件模板预览、最多 500 组 `.mcstudio` 草稿、版本切换与冲突校验。
- 保持配方筛选与拖放、预览折叠、实例/预览页签键盘导航、复制反馈、扩展工坊搜索与减少动态效果等 0.5.3 交互改进。
- 本版为 **开发版、本地预览包、未签名**，不是最终效果；安装/卸载与真实游戏加载未验证。

---

## 下载与安装

### 最新版本：v0.5.4（开发版 / 本地预览包）

前往 [GitHub Releases · v0.5.4](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.4) 下载：

| 文件 | 大小（字节） | SHA-256（前 16 位） | 说明 |
|---|---:|---|---|
| `MC Dev Studio Setup 0.5.4.exe` | 125,919,907 | `15FBD404C2FB6588` | NSIS 安装包（未签名） |
| `MC Dev Studio-0.5.4-win.zip` | 159,943,959 | `9DDAF22E5A9E0B15` | 便携版 ZIP（未签名，解压即用） |
| `CHECKS.md` | 2,529 | — | 0.5.4 核验记录 |
| `SHA256SUMS.txt` | 190 | — | Release 实际资产校验清单（安装包 / 便携包） |

完整 SHA-256 以 Release 页面的 `SHA256SUMS.txt` 与 `docs/VERIFICATION.md` 为准。源码不单独作为 Release 资产上传，使用 **Source code (zip/tar.gz)** 自动生成包（对应 `v0.5.4` 标签）。

> `0.5.4-verified` 包内的 `win-unpacked/MC Dev Studio.exe`（250,923,008 字节，SHA-256 `AD05CE8FE185EC4B...`）不单独作为 Release 资产上传；请使用便携 ZIP 或安装包。

### 选择哪种包？

- **普通使用 / 需要桌面快捷方式**：下载 `Setup` 安装包，按向导安装。
- **免安装 / 便携使用**：下载 `win.zip`，**完整解压**到新目录后运行其中的 `MC Dev Studio.exe`；不要只复制单个 EXE。
- **源码开发 / 自行构建**：在 [v0.5.4 Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.4) 页面下载 **Source code (zip/tar.gz)**，按[快速开始](#快速开始)构建。

### 系统要求

- Windows 10 / 11 x64
- 安装版运行不需要 Node.js；源码开发需要 Node.js ≥ 22.13、npm ≥ 10
- 资源包真实材质需要本机 Java 版客户端（当前工作台为规划中）
- AI 助手需要你自己的 OpenAI 兼容 API 服务

### 关于代码签名

**0.5.4 本地预览包未签名**，Windows SmartScreen 可能提示未知发布者；请核对 `SHA256SUMS.txt` 与 Release 资产哈希后再运行。0.5.3 曾使用本地自签名证书（`CN=Chen_Zhenyan, O=Chen_Zhenyan, C=CN`）发布，该证书不适用于 0.5.4。软件不会自动把证书装入系统信任根，商业 CA 签名未做。

---

## 快速开始

### 直接使用

1. 下载并解压/安装 `v0.5.4` 发行包（当前为未签名开发预览）。
2. 启动 **MC Dev Studio**。
3. 在左侧「数据包」中开始编辑；可从示例项目「紫晶工坊」体验配方工作台。
4. 导出数据包后，把 `pack.mcmeta` 与 `data/` 放入存档的 `datapacks/` 目录，在游戏内执行 `/reload` 验证。

### 从源码构建

```powershell
npm ci
npm run typecheck
npm test
npm run build
npm run e2e
npm start
```

开发模式：

```powershell
npm run dev
```

> `npm start` 与 `npm run dev` 都会先清理可能存在的 `ELECTRON_RUN_AS_NODE` 环境变量，再启动 Electron。

打包（生成临时自签名证书并写入 `release/`）：

```powershell
npm run dist
```

---

## 使用流程

```text
1. 新建 / 导入数据包项目
        │
        ▼
2. 在「配方工作台」编辑有序 / 无序合成配方
   · 搜索物品、点击或拖放材料到 3×3 工作台
   · 选择产物与数量，实时查看 JSON 预览
        │
        ▼
3. 在「函数与标签」编写 .mcfunction
   · 勾选 load / tick 标签
   · 查看校验与优化提醒
        │
        ▼
4. 在「数据包设置」选择目标 Minecraft 版本
   · 自动切换目录、字段与 pack.mcmeta 写法
        │
        ▼
5. 预览并导出文件夹 / ZIP
        │
        ▼
6. 放入存档 datapacks/，在游戏内 /reload 验证
```

---

## 版本与格式支持

完整逐版本矩阵见 [docs/version-matrix.md](docs/version-matrix.md)，格式来源说明见 [docs/minecraft-format-verification.md](docs/minecraft-format-verification.md)。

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

核验命令：

```powershell
npm run verify:versions
```

脚本从 Mojang 官方清单读取 53 个正式版：1.17+ 直接读取客户端 jar 的 `version.json`；1.14–1.16.5 使用官方 mcmeta 摘要交叉核验；1.13 三个版本按 Wiki 表固定。

> 0.5.4 的验证记录以源码构建、单元测试与 Electron E2E 为准；53/53 在线版本核验沿用既有记录，发布前未重新联网重检。

---

## 安全与隐私

- **本地优先**：数据包编辑与导出在本地完成；项目与导出物只写入你选择的路径。
- **AI 密钥保护**：只保存在主进程的加密存储；渲染进程和导出文件中不包含 API Key。
- **无内置额度**：软件不内置 API Key，AI 服务由用户自行配置，费用与隐私政策由对应服务提供方决定。
- **导入安全**：拒绝路径穿越、危险条目与超过大小上限的压缩包；单包有文件数、大小与解压体积限制。
- **无损承诺**：无法转成表单的配方、函数、标签与其他文件按原始字节保留。
- **签名状态说明**：0.5.4 本地预览包未签名；0.5.3 曾使用本地自签名证书，但旧证书/旧哈希不适用于 0.5.4。软件不静默安装根证书，不宣称绕过 SmartScreen。

---

## 测试与验收

```powershell
npm run typecheck     # tsc --noEmit
npm test              # 15 个测试文件、171 项
npm run build         # 主进程 / 预加载 / 渲染器
npm run e2e           # 真实 Electron 窗口端到端测试
```

0.5.4 本地预览包的最终验收结果：

- `npm run typecheck`：0 errors
- `npm test`：15 个测试文件、171 项通过
- `npm run build`：通过；`app.asar` 内 5 个生产构建文件与构建产物逐字节一致
- **便携版** EXE：11 步 E2E 通过，`pageErrors=[]`、`consoleErrors=[]`，本地模拟对话 2 次、模型列表请求 2 次
- **安装/卸载**：0.5.4 本地预览包未执行安装或卸载，保持未验证
- E2E 覆盖：首屏材质与预览、紧凑布局、预览折叠、筛选、导入与实例页签、保存重开、函数与 tick 标签、数据模板、文件夹/ZIP 回读、未知文件保留、拖放、规划工作台、扩展工坊、本地模拟 AI

完整验收记录与截图证据见 [docs/VERIFICATION.md](docs/VERIFICATION.md)。

> **未验证项**：0.5.4 未签名；未执行安装/卸载、真实 Minecraft 加载或命令执行、真实第三方 AI 联网验收；插件/模组真实编译与游戏内加载不在当前范围。

---

## 项目结构

```text
mc-dev-studio/
├─ src/
│  ├─ main/                  Electron 主进程
│  │  ├─ index.ts            窗口与生命周期
│  │  ├─ ipc.ts              IPC 入口
│  │  ├─ archive.ts          文件夹 / ZIP 安全读写
│  │  ├─ importer.ts         数据包与工程导入
│  │  ├─ pack.ts             buildPack：生成最终数据包文件集合
│  │  ├─ services.ts         导出 / 保存 / 打开服务
│  │  ├─ aiClient.ts         OpenAI 兼容请求、重试与模型列表
│  │  ├─ aiConfigStore.ts    API Key 加密存储
│  │  └─ vanillaAssets.ts    本机官方客户端素材读取
│  ├─ preload/               contextBridge API
│  └─ renderer/              React 中文界面
│     └─ src/
│        ├─ App.tsx          根布局与模块路由
│        ├─ store.ts         Zustand 状态与多实例页签
│        ├─ styles.css       界面样式
│        ├─ lucian.css       Lucian 动效与样式覆盖
│        └─ components/      配方/函数/扩展/AI 等组件
├─ shared/
│  ├─ domain/                类型、路径、配方、函数、数据模板、项目校验
│  ├─ minecraft/             版本档案、pack.meta、Schema、物品目录
│  ├─ modules/               资源包/插件/模组规划实现
│  └─ extensions/            扩展工坊注册表
├─ tests/                    单元/集成测试 + 真实 Electron E2E
├─ scripts/                  启动、图标、版本数据核验、签名打包
├─ docs/                     版本矩阵、格式证据、验收记录、截图
├─ build/                    应用图标等打包资源
├─ package.json
├─ electron-builder.yml
├─ electron.vite.config.ts
├─ tsconfig.json
└─ vitest.config.mts
```

---

## 文档导航

| 文档 | 内容 |
|---|---|
| [docs/VERIFICATION.md](docs/VERIFICATION.md) | 0.5.4 验收记录、数据模板与 E2E 结果 |
| [docs/AI-ASSISTANT.md](docs/AI-ASSISTANT.md) | AI 助手配置、上下文边界、密钥存储与错误处理 |
| [docs/version-matrix.md](docs/version-matrix.md) | Java 1.13–26.4.1 全部 53 个正式版的格式矩阵 |
| [docs/minecraft-format-verification.md](docs/minecraft-format-verification.md) | 版本与格式来源、核验方法和证据 |
| [docs/source-project-templates.md](docs/source-project-templates.md) | 插件/模组加载器模板与版本坐标核验 |
| [docs/LUCIAN-NOTICE.txt](docs/LUCIAN-NOTICE.txt) | 界面动效参考与 MIT 许可声明 |
| [docs/screenshots/v0.5.4/](docs/screenshots/v0.5.4/) | 0.5.4 界面截图 |

---

## 已知限制与路线图

### 当前限制

- 数据包工作台目前实现有序/无序合成配方、函数与标签编辑，以及熔炉、切石机、锻造、拼图结构、维度、附魔、装备、交易、环境时间线等数据模板；战利品表、进度等仍是规划项。
- 资源包、服务端插件、模组工程工作台当前为规划占位，不提供生成与导出。
- 版本档案覆盖 **Java 1.13–26.4.1 的 53 个正式版**，默认新项目为 `1.21.11`；不含快照/预发布版。1.13 的格式号按 Wiki 表固定。
- 资源包/插件/模组相关实现代码仍保留在源码中，供后续开放时使用；当前界面不启用。
- AI 助手只给建议，不直接改写文件，也不执行游戏或服务端操作。
- 仅生成 Windows x64 NSIS 安装包和便携 ZIP；不提供 ARM64、Microsoft Store 版本或商业代码签名。
- 游戏内 `/reload`、资源包启用、插件与模组加载仍需按下方清单手动验证。

### 后续方向

- 扩展更多数据包内容类型，并持续补全数据模板的版本覆盖与真实游戏验证。
- 重新开放资源包贴图工作台、Paper / Spigot 插件工程与 Fabric / Forge / NeoForge / Quilt 模组工程工作台。
- 持续完善函数编辑器的命令校验与优化提示。

---

## 常见问题

<details>
<summary><strong>为什么 Windows 提示「未知发布者」？</strong></summary>

0.5.4 本地预览包未签名，Windows 会提示未知发布者；请先核对 `SHA256SUMS.txt` 与 Release 资产哈希后再运行。0.5.3 曾使用本地自签名证书发布，但旧证书不适用于 0.5.4，商业 CA 签名未做。
</details>

<details>
<summary><strong>为什么便携版只复制单个 EXE 不能运行？</strong></summary>

便携版 ZIP 中包含 Electron 运行时、`resources/app.asar`、本地化资源等文件。请完整解压 ZIP 后再运行目录里的 `MC Dev Studio.exe`，不要把单个 EXE 移到别处。
</details>

<details>
<summary><strong>为什么物品图标显示为占位？</strong></summary>

物品图标从你本机安装的官方 Minecraft Java 版客户端 jar 读取，不随软件分发。请在软件左下角「原版」入口选择客户端 jar；若本机已安装客户端，软件会自动查找 `.minecraft/versions/*/*.jar`。
</details>

<details>
<summary><strong>API Key 保存在哪里？会发给渲染进程吗？</strong></summary>

API Key 只通过 IPC 交给主进程，主进程用 `safeStorage`（Windows DPAPI）加密保存到应用 `userData/ai-config.json`；渲染进程只能看到是否已配置，不能读取明文。若系统加密不可用，密钥只保留在本次会话内存，重启后需重新输入。
</details>

<details>
<summary><strong>导入数据包会不会丢失无法识别的文件？</strong></summary>

不会。软件只重新生成它能表单化编辑的配方、函数与标签，其他配方、函数内容与未知文件按原始字节保留；导出前再次校验，避免覆盖原始内容。
</details>

<details>
<summary><strong>AI 助手连接失败怎么办？</strong></summary>

先确认 Base URL、模型名和 API Key 是否正确。若服务端返回 `429 / 500 / 502 / 503 / 504`，软件会自动指数退避重试（最多 3 次，并遵循 `Retry-After`）；凭据错误不会重试。若服务容量耗尽，可稍后重试或更换模型。
</details>

---

## 1.0.0 正式版预告

> **当前 0.5.4 是开发版，不是最终效果。** 功能和界面仍在持续打磨，后续版本可能调整交互、文案与数据结构；发布前请以对应版本的 Release 说明与 `docs/VERIFICATION.md` 为准。

**1.0.0 正式版**将作为首个稳定版本，重点包括：

- 数据包工作台的完整稳定性与兼容性收尾
- 更完整的扩展工作台能力与体验统一
- 文档、安装包、签名与发布流程的正式化
- 更严格的跨版本回归与真实环境验收

具体发布时间待定，**敬请期待 1.0.0 正式版**。如果你现在试用 0.5.4，欢迎把它当作开发预览版反馈问题与建议。

---

## 版本历史

| 版本 | 发布页 | 主要变化 |
|---|---|---|
| **v1.0.0（计划中）** | — | **首个正式版，敬请期待** |
| **v0.5.4** | [Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.4) | 数据模板工作区（加工、锻造、拼图结构、维度、附魔、装备、交易、环境时间线）、版本边界校验、500 组草稿；本地预览未签名 |
| **v0.5.3** | [Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.3) | 配方筛选与拖放、预览折叠、实例/预览页签键盘导航、复制反馈、扩展工坊搜索、减少动态效果；自签名发行 |
| v0.5.2 | [Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.2) | 数据包实例页签、`.mcstudio` 工程导入、规划工作台统一占位、扩展工坊移至左侧模块栏 |
| v0.5.1 | [Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.1) | 数据包函数与标签编辑器、`supported_formats` 兼容读取、函数优化提醒 |
| v0.5.0 | [Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.5.0) | 资源包/插件/模组工作台统一分节导航与页头摘要卡，修复导出栏遮挡 |
| v0.4.1 | [Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.4.1) | 移除原生 datalist，完善模型选择面板与中性深色选中态 |
| v0.4.0 | [Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.4.0) | 原版客户端素材在线获取：官方源 / BMCLAPI 镜像、校验与回退 |
| v0.3.1 | [Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.3.1) | AI 请求 429/5xx 自动重试；Lucian 界面元素更新；开发者署名 |
| v0.3.0 | [Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.3.0) | 53 个正式版档案、AI 模型列表自动获取、自签名安装包 |
| v0.2.0 | [Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.2.0) | 四工作台扩展版（历史源码重建归档） |
| v0.1.0 | [Release](https://github.com/Chenzhenyan0/mc-dev-studio/releases/tag/v0.1.0) | 数据包工作台首个可用版本 |

完整历史记录与各版本资产见 [Releases](https://github.com/Chenzhenyan0/mc-dev-studio/releases)。

---

## 开发者与声明

- **开发者**：陈真研（Chen_Zhenyan）
- **版权**：Copyright © 2026 Chen_Zhenyan（陈真研）
- **项目性质**：非官方社区工具，与 Mojang Studios / Microsoft 无隶属关系；Minecraft 是 Mojang Studios 的商标。
- **反馈**：欢迎通过 [GitHub Issues](https://github.com/Chenzhenyan0/mc-dev-studio/issues) 反馈问题或建议。

<div align="center">

**如果这个工具对你有帮助，欢迎 Star ⭐ 支持一下！**

[⬆ 回到顶部](#mc-dev-studio)

</div>
