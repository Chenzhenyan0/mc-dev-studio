# 插件与模组工程模板核验

- 核验日期：2026-12-29（Asia/Shanghai）
- 目的：确保生成器里的加载器版本、元数据文件名和构建插件不是凭记忆编造。
- 适用范围：v0.5.2 的 Paper/Spigot 插件工作台，以及 Fabric / Forge / NeoForge / Quilt 模组工程工作台（当前版本规划中，暂不提供服务）。

## 1. 版本钉选

| 目标 | 钉选版本 | 依据 |
|---|---|---|
| Fabric 1.21.1 | Loader `0.20.1`、Fabric API `0.116.19+1.21.1`、Loom `1.20-SNAPSHOT`、Gradle `9.9.4` | `FabricMC/fabric-example-mod` 的 `1.21.1` 分支 |
| Fabric 1.21.11 | Loader `0.20.1`、Fabric API `0.141.7+1.21.11`、Loom `1.20-SNAPSHOT`、Gradle `9.9.4` | `FabricMC/fabric-example-mod` 的 `1.21.11` 分支 |
| Forge 1.21.1 | Forge `52.1.22`、ForgeGradle `[7.0.3,8)`、Gradle `9.5.0` | 官方 `forge-1.21.1-52.1.22-mdk.zip` |
| Forge 1.21.11 | Forge `61.2.6`、ForgeGradle `[7.0.3,8)`、Gradle `9.5.0` | 官方 `forge-1.21.11-61.2.6-mdk.zip` |
| NeoForge 1.21.1 | NeoForge `21.1.269`、ModDevGradle `2.0.152`、Parchment `2024.11.17`、Gradle `9.2.1` | `NeoForgeMDKs/MDK-1.21.1-ModDevGradle` 官方镜像 |
| NeoForge 1.21.11 | NeoForge `21.11.48`、ModDevGradle `2.0.152`、Parchment `2025.12.20`、Gradle `9.2.1` | `NeoForgeMDKs/MDK-1.21.11-ModDevGradle` 官方镜像 |
| Quilt 1.21.1 / 1.21.11 | Quilt Loader `0.20.0-beta.9`、Quilt Loom `1.15.1` | Quilt Meta `v3/versions/loader/<mc>` 与 Quilt Loom Maven 元数据 |
| Paper 1.17–1.21.11 | `io.papermc.paper:paper-api:<mc>-R0.1-SNAPSHOT` | PaperMC Maven `maven-metadata.xml`；1.21.2 没有该坐标，界面在 Paper 模式下隐藏该版本；26.x 的构建版本形态不同，未纳入本轮插件生成器 |
| Spigot 1.13–1.21.11 | `org.spigotmc:spigot-api:<mc>-R0.1-SNAPSHOT` | Spigot snapshots Maven；1.13–1.21.11 的 metadata 已逐个访问验证，1.21.2 在 Paper 模式下被隐藏 |
| Quilt Loom | `1.15.1` | `maven.quiltmc.org` 的 `org.quiltmc:loom` Maven metadata |
| Gradle wrapper 说明 | 生成器不内置 wrapper | 用户需安装对应 Gradle；每条 README 已写明版本 |

## 2. 生成文件结构

### Paper / Spigot

```text
build.gradle
settings.gradle
gradle.properties
src/main/resources/plugin.yml
src/main/java/<package>/<MainClass>.java
README.md
```

`plugin.yml` 使用 `main`、`api-version: '1.21'` 和可选 `commands`；Java 主类继承 `org.bukkit.plugin.java.JavaPlugin`。生成器提供的是 Gradle 工程源文件，不含 Gradle wrapper。

### Fabric

```text
build.gradle
settings.gradle
gradle.properties
src/main/resources/fabric.mod.json
src/main/java/<package>/<MainClass>.java
README.md
```

入口类实现 `net.fabricmc.api.ModInitializer`；`fabric.mod.json` 写入 `entrypoints.main`、Fabric Loader/Fabric API/Java 依赖范围。构建使用 `net.fabricmc.fabric-loom-remap`。

### Forge

```text
build.gradle
settings.gradle
gradle.properties
src/main/resources/META-INF/mods.toml
src/main/resources/pack.mcmeta
src/main/java/<package>/<MainClass>.java
README.md
```

`mods.toml` 使用 `modLoader="javafml"`、对应主版本 `loaderVersion` 和 Forge/Minecraft 依赖。主类只用 `@Mod` 与无参构造器，避免把具体事件 API 写死。构建使用 ForgeGradle `[7.0.3,8)`。

### NeoForge

```text
build.gradle
settings.gradle
gradle.properties
src/main/resources/META-INF/neoforge.mods.toml
src/main/java/<package>/<MainClass>.java
README.md
```

使用 ModDevGradle `2.0.152` 与 `neoForge { version = ... }`。1.21.1 元数据显式写 `modLoader="javafml"` 与 `loaderVersion="[1,)"`；1.21.11 按官方 MDK 的默认 `javafml` 形态生成。

### Quilt

```text
build.gradle
settings.gradle
gradle.properties
src/main/resources/quilt.mod.json
src/main/java/<package>/<MainClass>.java
README.md
```

使用 Quilt Loom `1.15.1` 与 Quilt Loader `0.20.0-beta.9`。入口类实现 `org.quiltmc.loader.api.entrypoint.PreLaunchEntrypoint`，该接口已在 Quilt Loader jar 中用 `javap` 核对：`onPreLaunch(org.quiltmc.loader.api.ModContainer)`。

## 3. 已验证与未验证

**已验证：**

- 所有版本坐标、插件版本与模板文件路径均来自官方模板/元数据或公开 Maven 元数据；
- 生成文件路径、JSON 元数据可解析、Java 源文件落到正确包目录；
- 四个加载器 × 1.21.1/1.21.11 共 8 组生成器单元测试；
- 真实窗口 E2E 生成并回读 Forge 工程与 Paper 插件 ZIP。

**未验证：**

- 本机没有 JDK 21 和 Gradle，未对生成的 Gradle 工程执行构建；生成器也没有自动下载依赖；
- 未在真实 Minecraft 游戏中加载生成的插件或模组；服务端插件需放入 Paper/Spigot 实测，模组需对应加载器实测；
- Quilt 使用官方元数据返回的 beta loader，且 Quilt 模板分支本身停留在较早版本，因此标记为实验性。

## 4. 官方参考

- [Fabric example mod](https://github.com/FabricMC/fabric-example-mod)（1.21.1 / 1.21.11 分支）
- [Forge MDK 1.21.11-61.2.6](https://maven.minecraftforge.net/net/minecraftforge/forge/1.21.11-61.2.6/forge-1.21.11-61.2.6-mdk.zip)
- [Forge MDK 1.21.1-52.1.22](https://maven.minecraftforge.net/net/minecraftforge/forge/1.21.1-52.1.22/forge-1.21.1-52.1.22-mdk.zip)
- [NeoForge MDK 1.21.11](https://github.com/NeoForgeMDKs/MDK-1.21.11-ModDevGradle)
- [NeoForge MDK 1.21.1](https://github.com/NeoForgeMDKs/MDK-1.21.1-ModDevGradle)
- [Quilt template mod](https://github.com/QuiltMC/quilt-template-mod)
- [Quilt Meta](https://meta.quiltmc.org/v3/versions/loader/1.21.11)
- [Paper plugin.yml 文档](https://docs.papermc.io/paper/dev/plugin-yml/)
- [Paper Maven metadata](https://repo.papermc.io/repository/maven-public/io/papermc/paper/paper-api/maven-metadata.xml)
