# 0.5.1 构建与验收记录

- 验收日期：2026-12-30（Asia/Shanghai）
- 工作区：`C:\mc\开发3`
- 操作系统：Windows 11 Pro 10.0.26300 x64
- Node.js：v24.19.0
- npm：11.17.0
- Electron：45.8.2
- 软件版本：`0.5.1`（数据包函数编辑器）
- 本轮新增：数据包工作台新增「函数与标签」编辑器，支持 `.mcfunction` 文件、`#` 注释、行末 `\` 续行、`$` 宏与 `$(名称)` 参数校验、`load`/`tick` 函数标签；Java 1.21 前后自动切换 `function`/`functions` 与 `tags/function`/`tags/functions` 目录；导入包中的函数文件与 load/tick 标签一并读入并重新生成，非字符串标签项原样合并；`pack.mcmeta` 增加读取 `supported_formats` 兼容范围；测试从 86 项增至 93 项。

## 1. 最终交付物

| 类型 | 文件 | 大小（字节） | SHA-256 |
|---|---|---:|---|
| NSIS 安装包 | `release/MC Dev Studio Setup 0.5.1.exe` | 125,939,304 | `41320A21C11D38E59A935B02120752D2580A1DA491C7BF4C646F2CBB8EF51F01` |
| 便携版 ZIP | `release/MC Dev Studio-0.5.1-win.zip` | 159,933,669 | `27193E6F9EFCC5EED153DE0D14E2D21F4193D0B69DFCBFFC99D0A3AB7814C700` |
| 未打包 exe | `release/win-unpacked/MC Dev Studio.exe` | 250,937,808 | `C18DF3FA130216E4F60931B0C00B52D93AF57021E039CC266D7E61B540ACF402` |
| 自签名公钥证书 | `release/MC Dev Studio - Chen_Zhenyan.cer` | 842 | `AC3B055A1AB7116BDDD8A27EDF0D1F3895F299F441C7F7BA0FC6153F79945516` |

另交付 `release/MC Dev Studio-0.5.1-source.zip`（不含 `node_modules`、`out`、`release`、`.cache`、`.memsearch`），其 SHA-256 由包外 `release/SHA256SUMS.txt` 统一记录并复验。上述四项的独立哈希记录见 [artifact-sha256-v0.5.1.txt](evidence/artifact-sha256-v0.5.1.txt)。

## 2. 自动检查

### 2.1 TypeScript

```text
> npm run typecheck
> tsc --noEmit
```

PASS，0 errors。

### 2.2 单元与集成测试

```text
> npm test
Test Files  11 passed (11)
Tests       93 passed (93)
Duration    1.59s
```

新增覆盖：函数目录随版本切换（1.21.11 的 `function` 与 1.20.4 的 `functions`）、函数路径与标签生成、前导斜杠/宏参数校验、重复函数路径、导入函数与标签合并、函数项目文件往返，以及 `supported_formats` 兼容范围读取。

### 2.3 全版本格式核验

```text
> npm run verify:versions
Java 1.13 ... Java 26.4.1
All 53/53 Java 1.13–26.4.1 release pack formats match available official client version.json / derived version summaries.
Verified at 2026-12-30T04:27:47.080Z
```

完整逐版本结果见 [version-matrix.md](version-matrix.md)，来源说明见 [minecraft-format-verification.md](minecraft-format-verification.md)。1.17+ 直接读取官方客户端 jar 的 `version.json`；1.14–1.16.5 旧 jar 缺少该条目时用官方衍生摘要核验；1.13 三个版本按 Wiki 表固定。本轮实测 **53/53 PASS**。

### 2.4 生产构建

```text
> npm run build
out/main/index.js                 1,234.93 kB
out/preload/index.js                2.50 kB
out/renderer/assets/index-CLXAhh-C.css    120.28 kB
out/renderer/assets/index-BZcRyPYc.js  1,919.64 kB
```

PASS。最终 `app.asar` 中 `out/renderer/assets/index-BZcRyPYc.js` 与构建目录逐字节比对 SHA-256 一致（`DEBA6465F65FFB41EEA6BB939D49E622E2B4F8FC0687B51ADDA8694A159A6833`）；`index-CLXAhh-C.css` 同样一致（`708A68D1B96A05D39FF5157D3E4C1A4EC37EC686A56C304F96D4365B569385CA`）。

## 3. 真实 Electron 窗口 E2E

开发产物、打包后的便携版 EXE 与 NSIS 安装版 EXE 均跑通九步流程：

1. 数据包首屏、真实原版物品材质、CodeMirror 实时 JSON，左下角素材入口显示游戏手柄图标与“原版”标识。
2. 导入数据包文件夹，读取 pack.mcmeta，载入配方并保留未知二进制。
3. 物品搜索、项目保存、新建与重新打开。
4. 新建函数、配置 `tick` 标签，函数文件与标签随数据包 ZIP 导出并回读。
5. 版本/命名空间、文件夹与 ZIP 导出。
6. 资源包：读取原版钻石剑贴图、替换 PNG，导出资源格式 75（1.21.11）。
7. 服务端插件：生成 Paper Gradle 工程并导出 ZIP，回读 plugin.yml、主类和命令。
8. 模组：显示 Fabric/Forge/NeoForge/Quilt 四加载器并导出 Forge 工程文件夹。
9. AI 助手：使用本地 OpenAI 兼容 mock 完成保存 Base URL/模型/Key、获取模型列表与模型选择面板（`GET /v1/models`）、连接测试、上下文对话；验证请求携带 `Bearer`，渲染进程不获得明文 Key。

结果：PASS。`pageErrors = []`，`consoleErrors = []`；AI 对话请求 2 次，模型列表请求 2 次。原始报告和导出件：

- [便携版 E2E 报告](evidence/e2e-v0.5.1-portable-report.json)
- [安装版 E2E 报告](evidence/e2e-v0.5.1-installed-report.json)
- [测试项目](evidence/e2e-v0.5.1-project.mcstudio)
- [数据包导出样例](evidence/e2e-v0.5.1-datapack-export.zip)
- [资源包导出样例](evidence/e2e-v0.5.1-resourcepack.zip)
- [插件工程样例](evidence/e2e-v0.5.1-plugin.zip)
- [模组工程样例](evidence/e2e-v0.5.1-mod.zip)

截图：

- [数据包工作台（真实原版物品材质）](screenshots/workspace.png)
- [数据包工作台下区](screenshots/workspace-detail.png)
- [导入数据包](screenshots/import-pack.png)
- [原版客户端素材来源弹窗（本地 / 官方源 / 镜像源）](screenshots/asset-source.png)
- [数据包设置页“关于”与开发者署名](screenshots/settings-about.png)
- [函数与标签编辑器（load / tick 与宏规则）](screenshots/functions.png)
- [资源包编辑与 PNG 替换（分节导航）](screenshots/resource-pack.png)
- [服务端插件生成器（分节导航）](screenshots/plugin.png)
- [四加载器模组生成器（分节导航）](screenshots/mod-forge.png)
- [AI 辅助开发（含获取模型列表）](screenshots/ai-assistant.png)
- [模型选择面板（Lucian #429）](screenshots/model-picker.png)

## 4. Windows 安装与启动

### 4.1 `npm start`

实测 `node scripts/start.mjs` 启动成功，窗口标题为 `MC Dev Studio · 一体化开发工坊`；关闭后无残留 Electron 进程。

### 4.2 便携版

- 解压 `release/MC Dev Studio-0.5.1-win.zip` 到 `.cache/final-portable-v051`。
- EXE 版本：`FileVersion 0.5.1`、`ProductVersion 0.5.1.0`。
- 在便携版 EXE 上完整跑通九步 E2E：PASS；物品图标缺失 0，页面/控制台错误为空。

### 4.3 NSIS 安装包

静默安装到隔离目录：

```powershell
Start-Process -FilePath 'release\MC Dev Studio Setup 0.5.1.exe' `
  -ArgumentList '/S','/D=C:\mc\开发3\.cache\final-install-v051' -Wait
```

结果：

- 安装器退出码 `0`；
- 安装版版本资源：`FileVersion 0.5.1`、`ProductVersion 0.5.1.0`、`CompanyName Chen_Zhenyan`、`LegalCopyright Copyright © 2026 Chen_Zhenyan (陈真研)`；
- 在安装版 EXE 上完整跑通九步 E2E：PASS，页面/控制台错误为空；
- 运行卸载器 `/S` 退出码 `0`，安装目录已移除，无残留应用进程。

### 4.4 代码签名

本轮使用 `scripts/create-signing-cert.ps1` 生成自签名代码签名证书，并通过 `scripts/dist-signed.mjs` 为应用 exe 与 NSIS 安装包签名。

- 证书主题：`CN=Chen_Zhenyan, O=Chen_Zhenyan, C=CN`；
- 有效期至：2029-12-29；
- `Get-AuthenticodeSignature` 返回 `Status=UnknownError`，状态消息为“证书链终止于不受信任的根证书”；这是自签名证书未导入系统信任链的预期结果，不是未签名，商业 CA 签名未做。

## 5. 证据强度与未核实项

| 项目 | 强度 | 说明 |
|---|---|---|
| 53 个版本格式号 | 铁证/强 | 1.17+ 直接读官方客户端 `version.json`；1.14–1.16.5 用官方衍生摘要；1.13 固定 Wiki 表并单列来源；本轮 53/53 PASS |
| 旧版配方分支 | 强 | 1.13 实际产物的 `recipes/`、`result.item`、无 category 结构测试通过 |
| 数据包/资源包导出 | 铁证（本机） | 真实目录与 ZIP 回读、Schema、中文/空格路径与二进制保留 |
| 函数与标签 | 铁证（本机） | 单元测试覆盖函数目录/标签路径、宏与前导斜杠校验、导入合并；E2E 回读函数文件与 tick.json |
| `supported_formats` 读取 | 强 | Wiki 旧写法样例解析与版本范围反查测试通过；仅影响导入识别，不生成该字段 |
| 插件/模组工程文件 | 强 | 官方模板/坐标核验、生成器单测、E2E 回读文件 |
| 三工作台界面完善 | 铁证（本机 UI） | 0.5.0–0.5.1 E2E 截图确认页头摘要卡、分节导航、资源包空状态入口与导出栏不再遮挡表单 |
| AI 配置与调用 | 铁证（本机 mock） | 本地 OpenAI 兼容 mock 验证请求头、模型列表、上下文和响应；真实第三方服务未持凭据联网 |
| 素材入口与开发者署名 | 铁证（本机 UI） | E2E 断言 + 截图确认“原版”标识与“陈真研（Chen_Zhenyan）”可见 |
| 代码签名 | 铁证（本机） | 应用 exe 与 NSIS 安装包均由 `CN=Chen_Zhenyan` 证书签名；`UnknownError` 为自签名根不受信任，非未签名 |
| 插件/模组编译 | **未验证** | 本机没有 JDK 21/25 与 Gradle；未执行 Gradle 构建或游戏加载 |
| 游戏内加载 | **未核实** | 未在真实 Minecraft/Paper/加载器中执行加载；README 提供手动清单 |
| 商业代码签名 | 未配置 | 当前为本地自签名证书，不是商业 CA 签名；其他电脑首次运行需信任随包 `.cer` |

## 6. 可复现命令

```powershell
npm ci
npm run typecheck
npm test
npm run verify:versions
npm run build
npm run e2e
npm run dist
Get-FileHash -Algorithm SHA256 'release\MC Dev Studio Setup 0.5.1.exe'
Get-FileHash -Algorithm SHA256 'release\MC Dev Studio-0.5.1-win.zip'
```

说明：`verify:versions`、E2E、Gradle 工程首次构建和 AI 对话需要网络/桌面环境；软件与其数据包/资源包工作台本身离线可用。安装/卸载测试在 `.cache` 隔离目录完成。打包态 E2E 通过 `MC_E2E_EXE` 指向便携版与安装版 exe 分别执行。
