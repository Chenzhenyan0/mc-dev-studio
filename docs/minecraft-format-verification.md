# Minecraft Java 数据包与资源包格式核验记录

- 核验日期：2026-12-29（Asia/Shanghai）
- 核验对象：Java 版 **1.13–26.4.1 共 53 个正式版**的数据包格式与资源包格式
- 复核命令：`npm run verify:versions`
- 全量版本明细：[version-matrix.md](version-matrix.md)
- 本记录和脚本都只服务维护者，软件运行时完全离线，不请求这些来源。

## 1. 数据包格式号：官方客户端 jar / 官方衍生摘要

Mojang 的版本清单本身不直接列出数据包格式。因此脚本先取 `piston-meta.mojang.com` 的 `version_manifest_v2.json`，再通过 HTTP Range 请求读取每个官方客户端 jar 末尾的 ZIP 中央目录，只提取 jar 内的 `version.json`，不下载约 300 MB 的完整客户端集合。每一项都校验客户端 SHA-1。1.17 起的客户端 jar 含 `version.json`；1.14–1.16.5 的旧 jar 没有该条目时，使用 mcmeta 官方数据摘要交叉核验；1.13 三个版本按中文 Minecraft Wiki 的版本表固定。

2026-12-29 的最终核验结果为 **53/53 PASS**：1.17 及以后直接读取官方客户端 `version.json`，1.14–1.16.5 用官方衍生版本摘要交叉核验，1.13 三个版本按 Wiki 表固定。以下先列出 1.21.x 的重点子表，完整 53 版本及每行来源见 [version-matrix.md](version-matrix.md)：

| Java 正式版 | `world_version` | 数据包格式 `data` | 资源包格式 `resource` | 客户端 SHA-1（完整） |
|---|---:|---:|---:|---|
| 1.21 | 3953 | 48.0 | 34.0 | `0e9a07b9bb3390602f977073aa12884a4ce12431` |
| 1.21.1 | 3955 | 48.0 | 34.0 | `30c73b1c5da787909b2f73340419fdf13b9def88` |
| 1.21.2 | 4080 | 57.0 | 42.0 | `c7ac2d0d86f4ca416cab9064ff8a281852ad0c7b` |
| 1.21.3 | 4082 | 57.0 | 42.0 | `6f67d19b4467240639cb2c368ffd4b94ba889705` |
| 1.21.4 | 4189 | 61.0 | 46.0 | `a7e5a6024bfd3cd614625aa05629adf760020304` |
| 1.21.5 | 4325 | 71.0 | 55.0 | `b88808bbb3da8d9f453694b5d8f74a3396f1a533` |
| 1.21.6 | 4435 | 80.0 | 63.0 | `740a125b83dd3447feaa3c5e891ead7fbb21ae28` |
| 1.21.7 | 4438 | 81.0 | 64.0 | `a2db1ea98c37b2d00c83f6867fb8bb581a593e07` |
| 1.21.8 | 4440 | 81.0 | 64.0 | `a19d9badbea944a4369fd0059e53bf7286597576` |
| 1.21.9 | 4554 | 88.0 | 69.0 | `ce92fd8d1b2460c41ceda07ae7b3fe863a80d045` |
| 1.21.10 | 4556 | 88.0 | 69.0 | `d3bdf582a7fa723ce199f3665588dcfe6bf9aca8` |
| 1.21.11 | 4671 | 94.1 | 75.0 | `ba2df812c2d12e0219c489c4cd9a5e1f0760f5bd` |

1.21.9 起，官方 `version.json` 的 `pack_version` 结构从：

```json
{ "resource": 69, "data": 88 }
```

变为：

```json
{ "resource_major": 69, "resource_minor": 0, "data_major": 88, "data_minor": 0 }
```

生成逻辑因此把 1.21.9+ 的 `pack.mcmeta` 写成 `pack_format` + `min_format` / `max_format` 数组，而 1.21–1.21.8 只写整数 `pack_format`。

## 2. 合成配方材料写法：官方客户端内真实配方

从 Mojang 官方客户端 jar 提取的真实配方确认了两个分界点。

### 1.21.1：材料是对象

`data/minecraft/recipe/golden_apple.json`（节选）：

```json
{
  "type": "minecraft:crafting_shaped",
  "key": {
    "#": { "item": "minecraft:gold_ingot" },
    "X": { "item": "minecraft:apple" }
  },
  "pattern": ["###", "#X#", "###"],
  "result": { "count": 1, "id": "minecraft:golden_apple" }
}
```

### 1.21.2 与 1.21.11：材料是字符串

同一文件的对应部分：

```json
{
  "type": "minecraft:crafting_shaped",
  "key": {
    "#": "minecraft:gold_ingot",
    "X": "minecraft:apple"
  },
  "pattern": ["###", "#X#", "###"],
  "result": { "count": 1, "id": "minecraft:golden_apple" }
}
```

无序配方同理：1.21.1 的 `ingredients` 是 `[{"item":"minecraft:gold_block"}]`，1.21.2+ 是 `["minecraft:gold_block"]`。软件按 `ingredientStyle` 版本档案分别生成，并为每个版本参数化跑 Schema 测试。

## 3. 资源包 item definition 分界

资源包工具在 1.21.3 与 1.21.4 之间切换覆盖模型路径。通过官方客户端 jar 中央目录核对：

- 1.21.3：`assets/minecraft/items/*.json` 条目 0 个，`assets/minecraft/models/item/*.json` 条目 1,833 个；
- 1.21.4：出现 `assets/minecraft/items/*.json` 条目 1,385 个，`models/item/*.json` 1,076 个。

因此 1.21.1–1.21.3 使用 `assets/minecraft/models/item/<物品>.json` 覆盖；1.21.4–1.21.11 使用 `assets/minecraft/items/<物品>.json` 的 item definition 指向自定义模型。资源包 `pack.mcmeta` 使用同一套 1.21.9+ `min_format`/`max_format` 结构，但数值取官方 `resource` 字段（1.21.11 为 75.0，而非数据包 94.1）。

## 4. 字段定义来源

配方字段按以下权威定义交叉核对，没有使用猜测字段：

- [SpyglassMC/vanilla-mcdoc](https://github.com/SpyglassMC/vanilla-mcdoc) 的 `java/data/recipe.mcdoc`：
  - `crafting_shaped`：`pattern` 为 1–3 行、每行 1–3 个字符；`key` 为 `CraftingIngredients`；`result` 为 `ItemStackTemplate`；
  - `crafting_shapeless`：`ingredients` 为 1–9 个 `Ingredient`；
  - `CraftingBookInfo` 的 `group?: string`、`category?: CraftingBookCategory`，分类枚举为 `building`、`redstone`、`equipment`、`misc`；
  - `NotificationInfo.show_notification?: boolean`；
  - 1.21.2 起 `Ingredient` 支持物品 ID 字符串；1.21.1 及以前是 `{"item": ...}` / `{"tag": ...}` 的对象形式。
- [vanilla-mcdoc 的 `java/pack.mcdoc`](https://github.com/SpyglassMC/vanilla-mcdoc/blob/main/java/pack.mcdoc)：
  - `pack_format?` 在 1.21.9 起为可选；
  - `min_format` / `max_format` 自 1.21.9 起加入，支持整数或 `[major, minor]`；
  - `description` 使用文本组件，软件以普通字符串生成，兼容且新手友好。
- `misode/mcmeta` 的 `data-json` 分支中由原版数据生成的 `pack.mcmeta` 示例，用于确认 `pack_format` 与 `min_format` / `max_format` 可同时存在。

## 5. 本软件生成物样例

1.21.11 的 `pack.mcmeta`：

```json
{
  "pack": {
    "description": "紫晶工坊",
    "pack_format": 94,
    "min_format": [94, 1],
    "max_format": [94, 1]
  }
}
```

1.21.11 的有序合成配方：

```json
{
  "type": "minecraft:crafting_shaped",
  "category": "misc",
  "pattern": ["AAA", "ABA", "AAA"],
  "key": {
    "A": "minecraft:gold_ingot",
    "B": "minecraft:apple"
  },
  "result": {
    "id": "minecraft:golden_apple",
    "count": 1
  }
}
```

自动测试 `tests/recipe.test.ts` 会在全部 53 个正式版上编译通用样例配方，并调用 `tests` 中的 Ajv Schema 校验；`src/main/pack.ts` 在真正导出前再次执行相同 Schema 校验，失败则拒绝写入。

## 6. 未覆盖与边界

- **未在真实 Minecraft 客户端加载验证**：本机未启动游戏进行世界内 `/reload` 验收，因此“游戏内实际加载”属于未核实项；README 提供了逐项手动清单。Schema、官方样例和真实 ZIP 回读三层证据均已具备。
- 仅覆盖 Java 1.13–26.4.1 的 **53 个正式版**。快照和测试版会拒绝导入/导出，而不是猜测格式；1.13 的格式来源在矩阵中标注为 `pinned-wiki`。
- 仅覆盖**工作台有序合成**与**无序合成**两种配方。带 `tag`、替代材料数组、熔炉/切石机/锻造等其他配方会原样保留但不可在表单中编辑。
- 客户端 jar 的 `version.json` 与语言资源、物品组件均为 Mojang 官方或脚本化整理的公开数据；第三方仓库仅作为配方字段交叉核对来源，不作为数据包格式号的唯一依据。
- 中文 Minecraft Wiki（https://zh.minecraft.wiki/）的版本/格式表用于人工交叉参照；本软件不下载 Wiki 图片，实际物品材质从用户本机官方客户端 jar 读取。
- 资源包工具不随软件分发任何 Minecraft 贴图文件。界面通过本机 `VanillaAssetService` 读取用户已安装官方客户端 jar 的 PNG 与模型 JSON；本机没有客户端时显示占位提示，不拿自绘图标冒充原版。
- 物品图形的显示采用模型链解析后的官方纹理 PNG（例如按钮/栅栏从原版 `textures/block/acacia_planks.png` 解析），屏幕上的 2D 纹理不等同于游戏内 3D 物品渲染的完整截图；资源包导出仍按官方模型/贴图路径生成。
