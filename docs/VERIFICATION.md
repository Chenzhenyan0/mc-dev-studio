# 0.4.1 构建与验收记录

- 验收日期：2026-12-29（Asia/Shanghai）
- 工作区：`C:\mc\开发3`
- 操作系统：Windows 11 Pro 10.0.26300 x64
- Node.js：v24.19.0
- npm：11.17.0
- Electron：45.8.2
- 软件版本：`0.4.1`（增量修订）
- 本轮新增：移除模型输入原生 datalist 下拉，仅保留自定义模型选择面板，并调整选项背景为中性深色；新增原版客户端素材在线下载（官方源 / BMCLAPI 镜像源，下载前确认并可回退）；采用 Lucian UX/UI Prompt 的 #001/#039/#040/#429/#433/#435 元素优化界面；修复 AI 请求对 429/500/502/503/504 的自动重试与容量提示；数据包/资源包/插件版本档案扩展到 Java 1.13–26.4.1 全部 53 个正式版；修复旧版本配方目录、结果结构和插件版本可用性分支；AI 助手支持按 Base URL 自动获取模型列表；开发者署名统一为陈真研（Chen_Zhenyan）；左下角素材入口改为游戏手柄图标并标注“原版”；改用本地自签名证书重新签发安装包。

## 1. 最终交付物

| 类型 | 文件 | 大小（字节） | SHA-256 |
|---|---|---:|---|
| NSIS 安装包 | `release/MC Dev Studio Setup 0.4.1.exe` | 125,932,208 | `D911452D3FA760B3DAE00C544E2FA635D91EC3FBC5BE9F9DD3FB109439730BBF` |
| 便携版 ZIP | `release/MC Dev Studio-0.4.1-win.zip` | 159,922,904 | `2EF3DED868A856FC60448F2A5229A4612F5C4BAF60FD8276FE43ECA25E45B664` |
| 未打包 exe | `release/win-unpacked/MC Dev Studio.exe` | 250,937,808 | `C9A42683ABB2503302C5E5210546D7C4E5C1DF041DC2805A6F1D2A8238593DD2` |
| 自签名公钥证书 | `release/MC Dev Studio - Chen_Zhenyan.cer` | 842 | `6537140DE784BFF4159919975F352C719745A449B4ACD656F5FE83CFFDC21836` |

另交付 `release/MC Dev Studio-0.4.1-source.zip`（不含 `node_modules`、`out`、`release`、`.cache`、`.memsearch`），其 SHA-256 由包外 `release/SHA256SUMS.txt` 统一记录并复验。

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
Test Files  10 passed (10)
Tests       86 passed (86)
Duration    1.68s
```

新增覆盖：

- 1.13–26.4.1 全 53 个正式版的版本档案和通用配方 Schema；
- 1.13–1.20.4 的旧 `recipes/` 目录、`result.item` 和字段差异；
- AI Base URL 规范化、消息限额、OpenAI 兼容响应解析、HTTP 错误；
- 模型列表 endpoint 推导、`{data:[{id}]}` / `{models:[...]}` 两种响应解析、去重排序与 500 条上限；
- `safeStorage` 注入式加密适配器、密钥不回显与内存回退；
- 全版本数据包/资源包格式号、插件版本矩阵和资源包模型分界。

### 2.3 全版本格式核验

```text
> npm run verify:versions
Java 1.13 ... Java 26.4.1
All 53/53 Java 1.13–26.4.1 release pack formats match available official client version.json / derived version summaries.
Verified at 2026-12-29T03:25:25.405Z
```

完整逐版本结果见 [version-matrix.md](version-matrix.md)，来源说明见 [minecraft-format-verification.md](minecraft-format-verification.md)。1.17+ 直接读取官方客户端 jar 的 `version.json`；1.14–1.16.5 旧 jar 缺少该条目时用官方衍生摘要核验；1.13 三个版本按 Wiki 表固定。本轮实测 **53/53 PASS**。

### 2.4 生产构建

```text
> npm run build
out/main/index.js                 1,215.03 kB
out/preload/index.js                2.37 kB
out/renderer/assets/index-1lHg0gLO.css    113.31 kB
out/renderer/assets/index-DbiuB9Vy.js  1,881.92 kB
```

PASS。最终 `app.asar` 中 `out/renderer/assets/index-DbiuB9Vy.js` 与构建目录逐字节比对 SHA-256 一致（`A0859E61D82B4668B2E77529A0F0E98F54CA0D9435440E44D355663819E2CDAB`）。

## 3. 真实 Electron 窗口 E2E

开发产物、打包后的便携版 EXE 与 NSIS 安装版 EXE 均跑通八步流程：

1. 数据包首屏、真实原版物品材质、CodeMirror 实时 JSON，左下角素材入口显示游戏手柄图标与“原版”标识。
2. 导入数据包文件夹，读取 pack.mcmeta，载入配方并保留未知二进制。
3. 物品搜索、项目保存、新建与重新打开；数据包设置页可见开发者署名“陈真研（Chen_Zhenyan）”。
4. 版本/命名空间、文件夹与 ZIP 导出。
5. 资源包：读取原版钻石剑贴图、替换 PNG，导出资源格式 75（1.21.11）。
6. 服务端插件：生成 Paper Gradle 工程并导出 ZIP，回读 plugin.yml、主类和命令。
7. 模组：显示 Fabric/Forge/NeoForge/Quilt 四加载器并导出 Forge 工程文件夹。
8. AI 助手：使用本地 OpenAI 兼容 mock 完成保存 Base URL/模型/Key、获取模型列表与模型选择面板（`GET /v1/models`）、连接测试、上下文对话；验证请求携带 `Bearer`，渲染进程不获得明文 Key。

结果：PASS。`pageErrors = []`，`consoleErrors = []`；AI 对话请求 2 次，模型列表请求 2 次。原始报告和导出件：

- [E2E 报告](evidence/e2e-v0.4.1-portable-report.json)
- [测试项目](evidence/e2e-v0.4.1-project.mcstudio)
- [数据包导出样例](evidence/e2e-v0.4.1-datapack-export.zip)
- [资源包导出样例](evidence/e2e-v0.4.1-resourcepack.zip)
- [插件工程样例](evidence/e2e-v0.4.1-plugin.zip)
- [模组工程样例](evidence/e2e-v0.4.1-mod.zip)

截图：

- [数据包工作台（真实原版物品材质）](screenshots/workspace.png)
- [数据包工作台下区](screenshots/workspace-detail.png)
- [导入数据包](screenshots/import-pack.png)
- [原版客户端素材来源弹窗（本地 / 官方源 / 镜像源）](screenshots/asset-source.png)
- [数据包设置页“关于”与开发者署名](screenshots/settings-about.png)
- [资源包编辑与 PNG 替换](screenshots/resource-pack.png)
- [服务端插件生成器](screenshots/plugin.png)
- [四加载器模组生成器](screenshots/mod-forge.png)
- [AI 辅助开发（含获取模型列表）](screenshots/ai-assistant.png)
- [模型选择面板（Lucian #429）](screenshots/model-picker.png)

## 4. Windows 安装与启动

### 4.1 `npm start`

实测 `node scripts/start.mjs` 启动成功，窗口标题为 `MC Dev Studio · 一体化开发工坊`；关闭后无残留 Electron 进程。

### 4.2 便携版

- 解压 `release/MC Dev Studio-0.4.1-win.zip` 到 `.cache/final-portable-v041`。
- EXE 版本：`FileVersion 0.4.1`、`ProductVersion 0.4.1.0`。
- 在便携版 EXE 上完整跑通八步 E2E：PASS；物品图标缺失 0，页面/控制台错误为空。

### 4.3 NSIS 安装包

静默安装到隔离目录：

```powershell
Start-Process -FilePath 'release\MC Dev Studio Setup 0.4.1.exe' `
  -ArgumentList '/S','/D=C:\mc\开发3\.cache\final-install-v041' -Wait
```

结果：

- 安装器退出码 `0`；
- 安装版版本资源：`FileVersion 0.4.1`、`ProductVersion 0.4.1.0`、`CompanyName Chen_Zhenyan`、`LegalCopyright Copyright © 2026 Chen_Zhenyan (陈真研)`；
- 在安装版 EXE 上完整跑通八步 E2E：PASS，页面/控制台错误为空；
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
| 插件/模组工程文件 | 强 | 官方模板/坐标核验、生成器单测、E2E 回读文件 |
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
Get-FileHash -Algorithm SHA256 'release\MC Dev Studio Setup 0.4.1.exe'
Get-FileHash -Algorithm SHA256 'release\MC Dev Studio-0.4.1-win.zip'
```

说明：`verify:versions`、E2E、Gradle 工程首次构建和 AI 对话需要网络/桌面环境；软件与其数据包/资源包工作台本身离线可用。安装/卸载测试在 `.cache` 隔离目录完成。打包态 E2E 通过 `MC_E2E_EXE` 指向便携版与安装版 exe 分别执行。
