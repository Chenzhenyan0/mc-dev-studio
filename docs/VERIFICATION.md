# 0.5.0 构建与验收记录

- 验收日期：2026-12-29（Asia/Shanghai）
- 工作区：`C:\mc\开发3`
- 操作系统：Windows 11 Pro 10.0.26300 x64
- Node.js：v24.19.0
- npm：11.17.0
- Electron：45.8.2
- 软件版本：`0.5.0`（界面与交互完善）
- 本轮新增：资源包、服务端插件、模组三个工作台统一加入分节步骤导航与页头摘要卡；资源包空状态新增“从原版物品开始”快捷入口；插件/模组页头版本标签由 Java 改为 JDK，避免与游戏版本混淆；修复导出栏吸底定位遮挡表单的问题，恢复为正常文档流；版本号升至 0.5.0 并重新签名打包。

## 1. 最终交付物

| 类型 | 文件 | 大小（字节） | SHA-256 |
|---|---|---:|---|
| NSIS 安装包 | `release/MC Dev Studio Setup 0.5.0.exe` | 125,932,920 | `146A16BBB44B56C93D3EDD71024EE2EC498F9D2FB2A9A2A39D4A2F7FFCD14514` |
| 便携版 ZIP | `release/MC Dev Studio-0.5.0-win.zip` | 159,923,668 | `AD11798F48B4CA76358EA1ED31099F3691E2C41D2556265365020D8FE0AC71BF` |
| 未打包 exe | `release/win-unpacked/MC Dev Studio.exe` | 250,937,808 | `4FFFFAC0EBDC7545E6DD434CB4F664A8D208906FF03463BFE1767965FB38582D` |
| 自签名公钥证书 | `release/MC Dev Studio - Chen_Zhenyan.cer` | 842 | `C43B181BF408C2832E54FB0C69CF57C4FA11576DF6457DD5668E8D6837BB1007` |

另交付 `release/MC Dev Studio-0.5.0-source.zip`（不含 `node_modules`、`out`、`release`、`.cache`、`.memsearch`），其 SHA-256 由包外 `release/SHA256SUMS.txt` 统一记录并复验。上述四项的独立哈希记录见 [artifact-sha256-v0.5.0.txt](evidence/artifact-sha256-v0.5.0.txt)。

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
Duration    1.78s
```

### 2.3 全版本格式核验

```text
> npm run verify:versions
Java 1.13 ... Java 26.4.1
All 53/53 Java 1.13–26.4.1 release pack formats match available official client version.json / derived version summaries.
Verified at 2026-12-29T11:42:31.216Z
```

完整逐版本结果见 [version-matrix.md](version-matrix.md)，来源说明见 [minecraft-format-verification.md](minecraft-format-verification.md)。1.17+ 直接读取官方客户端 jar 的 `version.json`；1.14–1.16.5 旧 jar 缺少该条目时用官方衍生摘要核验；1.13 三个版本按 Wiki 表固定。本轮实测 **53/53 PASS**。

### 2.4 生产构建

```text
> npm run build
out/main/index.js                 1,222.17 kB
out/preload/index.js                2.50 kB
out/renderer/assets/index-CDPmjXcQ.css    114.63 kB
out/renderer/assets/index-DoI8IUju.js  1,885.36 kB
```

PASS。最终 `app.asar` 中 `out/renderer/assets/index-DoI8IUju.js` 与构建目录逐字节比对 SHA-256 一致（`BBEE174941EC6FF719E2F86F976E429874FAD8CBAE399B28F7DC96B52AA5303E`）；`index-CDPmjXcQ.css` 同样一致（`508A05B0138A4CEC950F3691E630F4E30AD3EC97D29E072F5F664676E134BC0F`）。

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

- [便携版 E2E 报告](evidence/e2e-v0.5.0-portable-report.json)
- [安装版 E2E 报告](evidence/e2e-v0.5.0-installed-report.json)
- [测试项目](evidence/e2e-v0.5.0-project.mcstudio)
- [数据包导出样例](evidence/e2e-v0.5.0-datapack-export.zip)
- [资源包导出样例](evidence/e2e-v0.5.0-resourcepack.zip)
- [插件工程样例](evidence/e2e-v0.5.0-plugin.zip)
- [模组工程样例](evidence/e2e-v0.5.0-mod.zip)

截图：

- [数据包工作台（真实原版物品材质）](screenshots/workspace.png)
- [数据包工作台下区](screenshots/workspace-detail.png)
- [导入数据包](screenshots/import-pack.png)
- [原版客户端素材来源弹窗（本地 / 官方源 / 镜像源）](screenshots/asset-source.png)
- [数据包设置页“关于”与开发者署名](screenshots/settings-about.png)
- [资源包编辑与 PNG 替换（分节导航）](screenshots/resource-pack.png)
- [服务端插件生成器（分节导航）](screenshots/plugin.png)
- [四加载器模组生成器（分节导航）](screenshots/mod-forge.png)
- [AI 辅助开发（含获取模型列表）](screenshots/ai-assistant.png)
- [模型选择面板（Lucian #429）](screenshots/model-picker.png)

## 4. Windows 安装与启动

### 4.1 `npm start`

实测 `node scripts/start.mjs` 启动成功，窗口标题为 `MC Dev Studio · 一体化开发工坊`；关闭后无残留 Electron 进程。

### 4.2 便携版

- 解压 `release/MC Dev Studio-0.5.0-win.zip` 到 `.cache/final-portable-v050`。
- EXE 版本：`FileVersion 0.5.0`、`ProductVersion 0.5.0.0`。
- 在便携版 EXE 上完整跑通八步 E2E：PASS；物品图标缺失 0，页面/控制台错误为空。

### 4.3 NSIS 安装包

静默安装到隔离目录：

```powershell
Start-Process -FilePath 'release\MC Dev Studio Setup 0.5.0.exe' `
  -ArgumentList '/S','/D=C:\mc\开发3\.cache\final-install-v050' -Wait
```

结果：

- 安装器退出码 `0`；
- 安装版版本资源：`FileVersion 0.5.0`、`ProductVersion 0.5.0.0`、`CompanyName Chen_Zhenyan`、`LegalCopyright Copyright © 2026 Chen_Zhenyan (陈真研)`；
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
| 三工作台界面完善 | 铁证（本机 UI） | 0.5.0 E2E 截图确认页头摘要卡、分节导航、资源包空状态入口与导出栏不再遮挡表单 |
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
Get-FileHash -Algorithm SHA256 'release\MC Dev Studio Setup 0.5.0.exe'
Get-FileHash -Algorithm SHA256 'release\MC Dev Studio-0.5.0-win.zip'
```

说明：`verify:versions`、E2E、Gradle 工程首次构建和 AI 对话需要网络/桌面环境；软件与其数据包/资源包工作台本身离线可用。安装/卸载测试在 `.cache` 隔离目录完成。打包态 E2E 通过 `MC_E2E_EXE` 指向便携版与安装版 exe 分别执行。
