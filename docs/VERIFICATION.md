# 0.2.0 构建与验收记录

- 验收日期：2026-12-29（Asia/Shanghai）
- 工作区：`C:\mc\开发3`
- 操作系统：Windows 11 Pro 10.0.26300 x64
- Node.js：v24.19.0
- npm：11.17.0
- Electron：45.8.2
- 软件版本：`0.2.0`
- 本轮新增：资源包工作台、Paper/Spigot 插件工作台、Fabric/Forge/NeoForge/Quilt 四加载器模组工程工作台；物品图标改为从本机官方客户端 jar 读取真实原版纹理。

## 1. 最终交付物

| 类型 | 文件 | 大小（字节） | SHA-256 |
|---|---|---:|---|
| NSIS 安装包 | `release/MC Dev Studio Setup 0.2.0.exe` | 125,861,769 | `0C3CD6F634CDDB78311E05BF20A2C162109DE0CB406D4E00367845789C54825F` |
| 便携版 ZIP | `release/MC Dev Studio-0.2.0-win.zip` | 159,876,155 | `558392716B32D6E219BE93928E98F7842A47C381301A24B63CC7A1797779F4C0` |
| 未打包 exe | `release/win-unpacked/MC Dev Studio.exe` | 250,923,008 | `C500737F843D6D8661BD5D37500238C4F0139278863BA20BBF8A1B9AD38E764A` |

另交付 `release/MC Dev Studio-0.2.0-source.zip`（不含 `node_modules`、`out`、`release`、`.cache`、`.research`），其 SHA-256 与上述三个文件统一列在 [release/SHA256SUMS.txt](../release/SHA256SUMS.txt)，逐项复验 PASS。

构建命令：

```powershell
npm ci
npm run dist
```

`electron-builder.yml` 使用 `electronDist: node_modules/electron/dist`，不依赖打包阶段重复下载 Electron。安装包未签名，Windows SmartScreen 可能提示未知发布者。

## 2. 自动检查

### 2.1 类型检查

```text
> npm run typecheck
> tsc --noEmit
```

PASS，0 errors。

### 2.2 单元与集成测试

```text
> npm test
Test Files  9 passed (9)
Tests       72 passed (72)
Duration    3.92s
```

覆盖新增：

- 资源包格式号与数据包格式号分离；
- 资源包 1.21.3 与 1.21.4+ 的模型路径分界；
- 真实 PNG Base64、尺寸、重复物品和非法覆盖；
- 本机官方客户端 jar 的原版纹理/模型链解析；
- Paper/Spigot 插件生成与全部 1.21.x 可用性限制；
- Fabric/Forge/NeoForge/Quilt × 1.21.1/1.21.11 共 8 组模组工程生成；
- 资源包、插件、模组文件集合的重复路径和字段校验。

### 2.3 官方格式核验

```text
> npm run verify:versions
PASS 12/12 Java 1.21.x data-pack and resource-pack formats match official client version.json
```

每个版本均从官方客户端 jar 内提取 `version.json`，同时核对了 `pack_version.data` 和 `pack_version.resource`。1.21.4 item definition 分界另行扫描官方 1.21.3 / 1.21.4 jar 中央目录验证：1.21.3 无 `assets/minecraft/items/*.json`，1.21.4 起存在。

### 2.4 生产构建

```text
> npm run build
out/main/index.js                 979.37 kB
out/preload/index.js                1.73 kB
out/renderer/assets/index-*.css    89.29 kB
out/renderer/assets/index-*.js  1,610.32 kB
```

PASS。最终 `app.asar` 中 `out/renderer/assets/index-B35i1wNw.js` 与构建目录逐字节比对 SHA-256 完全一致（`FC6A2495555BF695037B6AB2DEDAA23931FBCA004FEE620E16378CC4B1ACDAE9`），确认安装包不是旧构建。

## 3. 真实 Electron 窗口 E2E

执行：

```powershell
npm run build
npm run e2e
$env:MC_E2E_EXE = '...\final-portable-v02\MC Dev Studio.exe'
npm run e2e
```

开发产物和**打包后的 v0.2 便携版 EXE** 均通过七步流程：

1. 数据包首屏显示；39 个可见物品图标均由本机官方客户端真实材质加载，`item-glyph-missing = 0`；CodeMirror JSON 可见。
2. 导入含 `pack.mcmeta` 的数据包，读取格式并载入配方；未知二进制保留。
3. 物品搜索、项目保存、新建、重新打开。
4. 切换 1.21.1/1.21.11、命名空间增删、文件夹/ZIP 导出。
5. 资源包：自动读取官方钻石剑原版纹理，替换 PNG（256×256），生成 5 个资源包文件并导出；回读 `pack.mcmeta` 资源格式 75 和 `assets/minecraft/items/diamond_sword.json`。
6. 服务端插件：生成并导出 Paper ZIP，回读 `build.gradle`、`plugin.yml`、`FirstPlugin.java`。
7. 模组：界面显示四个加载器；切到 Forge，生成并导出工程，回读 `build.gradle`、`META-INF/mods.toml`、`ExampleMod.java`。

结果：PASS。`pageErrors = []`，`consoleErrors = []`。

原始报告：[e2e-v0.2-portable-report.json](evidence/e2e-v0.2-portable-report.json)；测试工程：[e2e-v0.2-project.mcstudio](evidence/e2e-v0.2-project.mcstudio)；数据包导出：[e2e-v0.2-datapack-export.zip](evidence/e2e-v0.2-datapack-export.zip)；资源包导出：[e2e-v0.2-resourcepack.zip](evidence/e2e-v0.2-resourcepack.zip)；插件工程：[e2e-v0.2-plugin.zip](evidence/e2e-v0.2-plugin.zip)；模组工程：[e2e-v0.2-mod.zip](evidence/e2e-v0.2-mod.zip)。

截图：

- [数据包工作台（真实原版物品贴图）](screenshots/workspace.png)
- [数据包工作台下区](screenshots/workspace-detail.png)
- [数据包导入](screenshots/import-pack.png)
- [资源包编辑与 PNG 替换](screenshots/resource-pack.png)
- [服务端插件生成器](screenshots/plugin.png)
- [四加载器模组生成器（Forge 档案）](screenshots/mod-forge.png)

## 4. Windows 安装与启动

### 4.1 `npm start`

在 PowerShell 执行 `npm start`，窗口标题实测为 `MC Dev Studio · 一体化开发工坊`，关闭后无残留应用进程。`npm ci --dry-run --ignore-scripts` 返回 `up to date`，确认 `package-lock.json` 与 `package.json` 同步。

### 4.2 便携版

- 解压 `release/MC Dev Studio-0.2.0-win.zip` 到 `.cache/final-portable-v02b`。
- EXE 版本资源：`FileVersion 0.2.0`、`ProductVersion 0.2.0.0`。
- 在便携版 EXE 上完整跑通七步 E2E：PASS。

### 4.3 NSIS 安装包

```powershell
Start-Process -FilePath 'release\MC Dev Studio Setup 0.2.0.exe' `
  -ArgumentList '/S','/D=C:\mc\开发3\.cache\final-install-v02b' -Wait
```

结果：

- 安装器退出码 `0`；
- 安装目录含 `MC Dev Studio.exe`、`resources/app.asar` 和卸载器；
- 启动安装版：标题 `MC Dev Studio · 一体化开发工坊`，四个模块入口齐全，39 个可见物品图标均加载，控制台/页面错误为空；
- 运行卸载器 `/S` 退出码 `0`，安装目录已移除。

## 5. 证据强度与未核实项

| 项目 | 强度 | 说明 |
|---|---|---|
| 数据包/资源包格式号 | 铁证 | 官方客户端 jar 内 `version.json` 逐项比对，客户端 SHA-1 校验 |
| 真实原版物品纹理 | 铁证（本机） | 从本机官方客户端 jar 读取，39 个首屏可见图标 0 缺失；不随软件分发 |
| 资源包文件结构 | 强 | 官方 item definition 分界扫描 + 真实 ZIP/文件夹回读 + 单测 |
| 插件工程结构 | 强 | 官方 Maven 坐标 + 单元测试 + E2E 回读文件 |
| 模组工程结构 | 强 | 官方 MDK/元数据钉版本 + 8 组生成器测试 + E2E 回读 Forge 工程 |
| 模组/插件编译 | **未验证** | 本机仅有 JDK 17 且无 Gradle；生成工程未在 Gradle 中执行编译 |
| 游戏内加载 | **未核实** | 未在真实 Minecraft/Paper/加载器中进入世界执行加载验证；提供手动清单 |
| 代码签名 | 未配置 | 无证书，安装包与 exe 未签名 |

## 6. 模板核验来源

- 资源包/数据包：Mojang 官方客户端 jar、官方版本清单、vanilla-mcdoc、misode/mcmeta。
- 插件：PaperMC Maven `paper-api` 元数据、Spigot snapshots Maven、Paper plugin.yml 官方文档。
- 模组：Fabric 官方 example mod 的 1.21.1/1.21.11 分支、Forge 官方 1.21.1/1.21.11 MDK、NeoForgeMDKs 的 1.21.1/1.21.11 ModDevGradle MDK、Quilt template 1.21 分支与 Quilt Meta/Quilt Loom Maven。

逐项版本与模板来源见 [source-project-templates.md](source-project-templates.md)。

## 7. 可复现命令

```powershell
npm ci
npm run typecheck
npm test
npm run verify:versions
npm run build
npm run e2e
npm run dist
Get-FileHash -Algorithm SHA256 'release\MC Dev Studio Setup 0.2.0.exe'
Get-FileHash -Algorithm SHA256 'release\MC Dev Studio-0.2.0-win.zip'
```

说明：`verify:versions`、E2E 和 Gradle 工程首次构建需要网络/桌面环境；软件运行本身离线。安装/卸载测试在 `.cache` 隔离目录完成，不修改用户数据目录。
