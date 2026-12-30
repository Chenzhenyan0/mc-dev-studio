# 0.5.3 构建与验收记录

本次交付为 **Windows x64 自签名发行版**。`package.json` 与锁文件均为 0.5.3，`.mcstudio` 保持 `schemaVersion: 1`。旧版的签名、哈希、安装记录和在线版本核验不能作为本版的验收证据。

## 0.5.3 源码与界面验收

环境：Windows 11 x64、Node.js 24.19.0、Electron 45.8.2、Vite 8.4.6。短窗口布局定稿后，按以下顺序重新执行：

| 检查 | 结果 |
|---|---|
| `npm run typecheck` | `tsc --noEmit` 通过 |
| `npm test` | 11 个测试文件，94 项全部通过 |
| `npm run build` | 主进程、预加载和渲染器构建通过；`out/` 不是安装包 |
| `npm run e2e` | 源码构建的真实 Electron 窗口：11 步通过，页面错误和控制台错误均为 0；本地模拟对话 2 次、模型请求 2 次 |

覆盖首屏材质与 JSON 预览、1160×700 并排布局、筛选与预览折叠、减少动态效果、导入与实例切换、工程保存重开、函数和 tick 标签、文件夹与 ZIP 回读、未知文件保留、材料和产物拖放、规划入口、扩展工坊及本地模拟 AI。未使用真实服务凭据。

### 布局与复制反馈补测

以下是 **Edge 离线静态组件** 的补充测量，不是 Electron E2E 的逐像素断言。使用材质就绪的示例配方和单个新函数，保持右侧预览展开，纵坐标从视口顶部计，单位为 CSS 像素。

| 视口 | 产物行底部 | 函数输入区顶部 | 函数标签、预览栏横向溢出 |
|---|---:|---:|---|
| 1160×700 | 682 | 498 | 无 |
| 1280×800 | 727 | 499 | 无 |
| 1480×930 | 864 | 444 | 无 |

短窗口的函数标签在输入区下方，可滚动查看。加载提示、导入横幅、长名称、校验信息和展开高级设置会改变实际占用。复制按钮在隔离组件中通过成功反馈、内容变化、超时清除、降级复制、焦点恢复、失败提示和空值禁用检查；未改动系统剪贴板。

同一批次的截图：[配方工作台](screenshots/v0.5.3/workspace.png) · [函数与标签](screenshots/v0.5.3/functions.png) · [扩展工坊](screenshots/v0.5.3/extensions.png) · [AI 助手](screenshots/v0.5.3/ai-assistant.png)。界面参考与许可见 [Lucian UX/UI 声明](LUCIAN-NOTICE.txt)。

### 0.5.3 本地包与验收边界

- 签名包使用本地 electron-builder 26.18.0 和工程配置，目标为 x64 ZIP、NSIS；设置 `--publish never`，保留图标和版本信息；通过 `scripts/dist-signed.mjs` 使用临时自签名证书为应用 exe 与安装包签名。不修改历史 `release/`。
- `MC Dev Studio-0.5.3-win.zip` 应完整解压后运行 `MC Dev Studio.exe`；`MC Dev Studio Setup 0.5.3.exe` 为安装器；`MC Dev Studio-0.5.3-source.zip` 为不带依赖与构建输出的源码。三个文件的 SHA-256 以同目录 `SHA256SUMS.txt` 为准。
- 打包态验收以 **从交付 ZIP 解压出的 EXE** 为目标，设置 `MC_E2E_EXE` 后运行 `npm run e2e`。最终复测结果记录在包外 `CHECKS.md`，避免将构建后产生的结果预写进源码。
- 真实 Minecraft 加载或命令执行、真实第三方 AI 及本轮 53 个版本的在线重检未在签名发行阶段重做。资源包、服务端插件和模组工作台仍是规划占位，不提供导出。

### 0.5.3 签名与发行补记

- 签名使用 `scripts/create-signing-cert.ps1` 生成的临时自签名证书（`CN=Chen_Zhenyan, O=Chen_Zhenyan, C=CN`，有效期至 2029-12-30），通过 `scripts/dist-signed.mjs` 对应用 exe 与 NSIS 安装包签名；临时 PFX 与证书存储条目在打包结束后删除。
- 签名包哈希见 `release/SHA256SUMS.txt`；`Get-AuthenticodeSignature` 返回 `UnknownError` 表示自签名根证书未受本机信任，不是未签名。商业 CA 签名未做。
- 已对签名后的便携版 EXE 与静默安装后的安装版 EXE 分别跑通 11 步 E2E（`ok: true`，`pageErrors=[]`，`consoleErrors=[]`）；NSIS 静默安装与卸载退出码均为 `0`，安装目录已清理。
- `app.asar` 内 `out/renderer/assets/index-DSQj8H62.js` 与 `index-DEBEyMOb.css` 均与构建目录 SHA-256 一致。

---

下方仅为 0.5.2 历史记录。历史证据、旧截图和导出样例保留在原工程，不随 0.5.3 源码包重复分发。

## 0.5.2 构建与验收记录（历史）

- 验收日期：2026-12-30（Asia/Shanghai）
- 工作区：原 0.5.2 工程根目录
- 操作系统：Windows 11 Pro 10.0.26300 x64
- Node.js：v24.19.0
- npm：11.17.0
- Electron：45.8.2
- 软件版本：`0.5.2`（数据包多实例与导入完善）
- 本轮新增：数据包工作台顶部增加实例页签，可同时打开多个数据包实例并在切换/关闭页签时保留各自状态；导入数据包支持 `.mcstudio` 工程文件、完整数据包文件夹和 ZIP；资源包、服务端插件、模组工程工作台统一显示“规划中，暂不提供服务”；扩展工坊从数据包侧栏搬迁到左侧模块栏；函数编辑器补充数据包优化提醒（tick 选择器、NBT 操作、schedule 与宏参数数量）；扩展清单补充世界生成、结构、交易、环境属性与更多配方类型的规划卡。

## 1. 最终交付物

| 类型 | 文件 | 大小（字节） | SHA-256 |
|---|---|---:|---|
| NSIS 安装包 | `release/MC Dev Studio Setup 0.5.2.exe` | 125,936,640 | `65C763B6AD71086240DDF2B0E7C7B3DF44660A90801205064F40194E4C735F11` |
| 便携版 ZIP | `release/MC Dev Studio-0.5.2-win.zip` | 159,929,281 | `50AA5B82D0AC791EB1BAE70170481172CAD4EC9E7A96689439C997C01CB488EE` |
| 未打包 exe | `release/win-unpacked/MC Dev Studio.exe` | 250,937,808 | `104D15F856C2726A837E3930B6C5B06BD0B1DBE8A5A82A5101A8D3F9BE080D94` |
| 自签名公钥证书 | `release/MC Dev Studio - Chen_Zhenyan.cer` | 842 | `CE131C17F0439E39E62247318A627709F1B2735CC32DD048D8117EC8484C8484` |

另交付 `release/MC Dev Studio-0.5.2-source.zip`（不含 `node_modules`、`out`、`release`、`.cache`、`.memsearch`），其 SHA-256 由包外 `release/SHA256SUMS.txt` 统一记录并复验。上述四项的独立哈希记录见 [artifact-sha256-v0.5.2.txt](evidence/artifact-sha256-v0.5.2.txt)。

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
Tests       94 passed (94)
Duration    1.46s
```

新增覆盖：数据包实例页签相关状态不破坏项目序列化；函数优化提醒（tick 使用 `@e` 未加 `type=`、tick 中操作实体 NBT）；`supported_formats` 读取与既有函数/导入测试继续通过。

### 2.3 全版本格式核验

```text
> npm run verify:versions
All 53/53 Java 1.13–26.4.1 release pack formats match available official client version.json / derived version summaries.
Verified at 2026-12-30T05:30:52.799Z
```

完整逐版本结果见 [version-matrix.md](version-matrix.md)，来源说明见 [minecraft-format-verification.md](minecraft-format-verification.md)。本轮实测 **53/53 PASS**。

### 2.4 生产构建

```text
> npm run build
out/main/index.js                 1,236.30 kB
out/preload/index.js                2.50 kB
out/renderer/assets/index-BW89s1Bk.css    123.71 kB
out/renderer/assets/index-BT1Q3LF0.js  1,873.96 kB
```

PASS。最终 `app.asar` 中 `out/renderer/assets/index-BT1Q3LF0.js` 与构建目录逐字节比对 SHA-256 一致（`5CB084928BF3C182B50D8F7D0A53A4D0375A0F4A00C5B49D62BE1145E092134E`）；`index-BW89s1Bk.css` 同样一致（`93B6D06B02B02E3D78B26B99408AEF3CD74C67CB275F88D1512C07FDF4283377`）。

## 3. 真实 Electron 窗口 E2E

开发产物、打包后的便携版 EXE 与 NSIS 安装版 EXE 均跑通九步流程：

1. 数据包首屏、真实原版物品材质、CodeMirror 实时 JSON，左下角素材入口显示游戏手柄图标与“原版”标识。
2. 导入完整数据包文件夹，读取 pack.mcmeta，载入配方并保留未知二进制；导入自动打开新的实例页签。
3. 从 `.mcstudio` 工程文件导入，再次新增实例页签并恢复项目。
4. 物品搜索、项目保存、新建与重新打开，页签切换保持各实例状态。
5. 新建函数、配置 `tick` 标签，函数文件与标签随数据包 ZIP 导出并回读。
6. 版本/命名空间、文件夹与 ZIP 导出。
7. 资源包、服务端插件、模组工作台均显示“规划中，暂不提供服务”。
8. 扩展工坊从数据包侧栏搬迁到左侧模块栏，可用与规划扩展可见。
9. AI 助手：使用本地 OpenAI 兼容 mock 验证 Base URL/API Key 保存、连接测试、上下文对话与凭据边界。

结果：PASS。`pageErrors = []`，`consoleErrors = []`；AI 对话请求 2 次，模型列表请求 2 次。原始报告和导出件：

- [便携版 E2E 报告](evidence/e2e-v0.5.2-portable-report.json)
- [安装版 E2E 报告](evidence/e2e-v0.5.2-installed-report.json)
- [测试项目](evidence/e2e-v0.5.2-project.mcstudio)
- [数据包导出样例](evidence/e2e-v0.5.2-datapack-export.zip)

截图：

- [数据包工作台与实例页签](screenshots/workspace.png)
- [数据包工作台下区](screenshots/workspace-detail.png)
- [导入数据包](screenshots/import-pack.png)
- [原版客户端素材来源弹窗](screenshots/asset-source.png)
- [数据包设置页“关于”与开发者署名](screenshots/settings-about.png)
- [函数与标签编辑器](screenshots/functions.png)
- [规划中工作台（资源包 / 服务端插件 / 模组）](screenshots/planned-workspaces.png)
- [搬迁到左侧模块栏的扩展工坊](screenshots/extensions.png)
- [AI 辅助开发](screenshots/ai-assistant.png)
- [模型选择面板](screenshots/model-picker.png)

## 4. Windows 安装与启动

### 4.1 `npm start`

实测 `node scripts/start.mjs` 启动成功，窗口标题为 `MC Dev Studio · 一体化开发工坊`；关闭后无残留 Electron 进程。

### 4.2 便携版

- 解压 `release/MC Dev Studio-0.5.2-win.zip` 到 `.cache/final-portable-v052`。
- EXE 版本：`FileVersion 0.5.2`、`ProductVersion 0.5.2.0`。
- 在便携版 EXE 上完整跑通九步 E2E：PASS；页面/控制台错误为空。

### 4.3 NSIS 安装包

静默安装到隔离目录：

```powershell
$target = Join-Path $PWD '.cache\final-install-v052'
Start-Process -FilePath 'release\MC Dev Studio Setup 0.5.2.exe' `
  -ArgumentList '/S',"/D=$target" -Wait
```

结果：

- 安装器退出码 `0`；
- 安装版版本资源：`FileVersion 0.5.2`、`ProductVersion 0.5.2.0`、`CompanyName Chen_Zhenyan`、`LegalCopyright Copyright © 2026 Chen_Zhenyan (陈真研)`；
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
| 数据包/资源包导出 | 铁证（本机） | 数据包真实目录与 ZIP 回读、未知文件保留；资源包本轮为规划占位，不提供导出 |
| 函数与标签 | 铁证（本机） | 单元测试覆盖函数目录/标签路径、宏与前导斜杠校验、导入合并；E2E 回读函数文件与 tick.json |
| 实例页签 | 铁证（本机） | E2E 断言导入完整包与工程文件各新增页签，页签切换后配方数量按实例恢复 |
| 导入数据包 | 铁证（本机） | E2E 覆盖完整包文件夹与 `.mcstudio` 工程文件两条导入路径 |
| 资源包/插件/模组占位 | 铁证（本机 UI） | E2E 逐个断言“规划中，暂不提供服务” |
| 插件/模组工程文件 | **未提供** | 工作台本轮按需求改为规划占位，不生成工程 |
| AI 配置与调用 | 铁证（本机 mock） | 本地 OpenAI 兼容 mock 验证请求头、模型列表、上下文和响应；真实第三方服务未持凭据联网 |
| 游戏内加载 | **未核实** | 未在真实 Minecraft/Paper/加载器中执行加载；README 提供手动清单 |

## 6. 可复现命令

```powershell
npm ci
npm run typecheck
npm test
npm run verify:versions
npm run build
npm run e2e
npm run dist
Get-FileHash -Algorithm SHA256 'release\MC Dev Studio Setup 0.5.2.exe'
Get-FileHash -Algorithm SHA256 'release\MC Dev Studio-0.5.2-win.zip'
```

说明：`verify:versions`、E2E、Gradle 工程首次构建和 AI 对话需要网络/桌面环境；软件与数据包工作台本身离线可用。安装/卸载测试在 `.cache` 隔离目录完成。打包态 E2E 通过 `MC_E2E_EXE` 指向便携版与安装版 exe 分别执行。
