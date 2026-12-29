import type { VirtualFile } from './virtual'
import { jsonFile, sortedFiles, textFile } from './virtual'

export type ModLoader = 'fabric' | 'forge' | 'neoforge' | 'quilt'

export interface ModProjectConfig {
  format: 'mc-dev-studio-mod'
  schemaVersion: 1
  loader: ModLoader
  minecraftVersion: string
  modId: string
  name: string
  version: string
  packageName: string
  mainClass: string
  author: string
  description: string
  license: string
}

export interface ModIssue {
  severity: 'error' | 'warning'
  path: string
  message: string
}

export interface ModProfile {
  loader: ModLoader
  minecraftVersion: string
  loaderVersion: string
  buildPlugin: string
  buildPluginVersion: string
  apiVersion?: string
  apiLabel?: string
  yarnOrMappings?: string
  gradleVersion: string
  javaVersion: number
}

export const MOD_LOADERS: Array<{ value: ModLoader; label: string; description: string; color: string }> = [
  { value: 'fabric', label: 'Fabric', description: '轻量、更新快的现代模组加载器，适合大多数客户端与服务器模组', color: 'blue' },
  { value: 'forge', label: 'Forge', description: '历史最久的模组开发生态，适合大型整合包与长期项目', color: 'orange' },
  { value: 'neoforge', label: 'NeoForge', description: 'Forge 社区分支，面向现代版本的新一代模组开发生态', color: 'teal' },
  { value: 'quilt', label: 'Quilt', description: '强调模块化与兼容性的社区加载器，生成 Quilt 入口模板', color: 'violet' }
]

export const MOD_PROFILES: ModProfile[] = [
  {
    loader: 'fabric', minecraftVersion: '1.21.1', loaderVersion: '0.20.1', buildPlugin: 'net.fabricmc.fabric-loom-remap',
    buildPluginVersion: '1.20-SNAPSHOT', apiVersion: '0.116.19+1.21.1', apiLabel: 'Fabric API', yarnOrMappings: 'Mojang 官方映射', gradleVersion: '9.9.4', javaVersion: 21
  },
  {
    loader: 'fabric', minecraftVersion: '1.21.11', loaderVersion: '0.20.1', buildPlugin: 'net.fabricmc.fabric-loom-remap',
    buildPluginVersion: '1.20-SNAPSHOT', apiVersion: '0.141.7+1.21.11', apiLabel: 'Fabric API', yarnOrMappings: 'Mojang 官方映射', gradleVersion: '9.9.4', javaVersion: 21
  },
  {
    loader: 'forge', minecraftVersion: '1.21.1', loaderVersion: '52.1.22', buildPlugin: 'net.minecraftforge.gradle',
    buildPluginVersion: '[7.0.3,8)', yarnOrMappings: 'Mojang 官方映射', gradleVersion: '9.5.0', javaVersion: 21
  },
  {
    loader: 'forge', minecraftVersion: '1.21.11', loaderVersion: '61.2.6', buildPlugin: 'net.minecraftforge.gradle',
    buildPluginVersion: '[7.0.3,8)', yarnOrMappings: 'Mojang 官方映射', gradleVersion: '9.5.0', javaVersion: 21
  },
  {
    loader: 'neoforge', minecraftVersion: '1.21.1', loaderVersion: '21.1.269', buildPlugin: 'net.neoforged.moddev',
    buildPluginVersion: '2.0.152', apiVersion: '2.0.152', apiLabel: 'ModDevGradle', yarnOrMappings: 'Parchment / Mojang 映射', gradleVersion: '9.2.1', javaVersion: 21
  },
  {
    loader: 'neoforge', minecraftVersion: '1.21.11', loaderVersion: '21.11.48', buildPlugin: 'net.neoforged.moddev',
    buildPluginVersion: '2.0.152', apiVersion: '2.0.152', apiLabel: 'ModDevGradle', yarnOrMappings: 'Parchment / Mojang 映射', gradleVersion: '9.2.1', javaVersion: 21
  },
  {
    loader: 'quilt', minecraftVersion: '1.21.1', loaderVersion: '0.20.0-beta.9', buildPlugin: 'org.quiltmc.loom',
    buildPluginVersion: '1.15.1', yarnOrMappings: 'Mojang 官方映射', gradleVersion: '9.2.1', javaVersion: 21
  },
  {
    loader: 'quilt', minecraftVersion: '1.21.11', loaderVersion: '0.20.0-beta.9', buildPlugin: 'org.quiltmc.loom',
    buildPluginVersion: '1.15.1', yarnOrMappings: 'Mojang 官方映射', gradleVersion: '9.2.1', javaVersion: 21
  }
]

const MOD_ID_PATTERN = /^[a-z][a-z0-9_]{1,63}$/
const JAVA_PACKAGE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/
const JAVA_CLASS = /^[A-Z][A-Za-z0-9_]*$/
const MOD_VERSION = /^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/

export function createModProject(loader: ModLoader = 'fabric', minecraftVersion = '1.21.11'): ModProjectConfig {
  return {
    format: 'mc-dev-studio-mod',
    schemaVersion: 1,
    loader,
    minecraftVersion,
    modId: 'examplemod',
    name: 'Example Mod',
    version: '1.0.0',
    packageName: 'com.example.examplemod',
    mainClass: 'ExampleMod',
    author: 'MC Dev Studio',
    description: '我的第一个 Minecraft Java 版模组',
    license: 'MIT'
  }
}

export function profilesForLoader(loader: ModLoader): ModProfile[] {
  return MOD_PROFILES.filter((profile) => profile.loader === loader)
}

export function modProfile(loader: ModLoader, minecraftVersion: string): ModProfile | undefined {
  return MOD_PROFILES.find((profile) => profile.loader === loader && profile.minecraftVersion === minecraftVersion)
}

export function validateModProject(config: ModProjectConfig): ModIssue[] {
  const issues: ModIssue[] = []
  if (!MOD_ID_PATTERN.test(config.modId)) issues.push({ severity: 'error', path: 'modId', message: '模组 ID 必须使用 2–64 个小写字母、数字或下划线，并以小写字母开头。' })
  if (!config.name.trim()) issues.push({ severity: 'error', path: 'name', message: '请填写模组显示名称。' })
  if (config.name.length > 80) issues.push({ severity: 'error', path: 'name', message: '模组显示名称不能超过 80 个字符。' })
  if (!MOD_VERSION.test(config.version)) issues.push({ severity: 'error', path: 'version', message: '模组版本请使用类似 1.0.0 的语义化版本号。' })
  if (!JAVA_PACKAGE.test(config.packageName)) issues.push({ severity: 'error', path: 'packageName', message: 'Java 包名必须由至少两段小写标识符组成，例如 com.example.examplemod。' })
  if (!JAVA_CLASS.test(config.mainClass)) issues.push({ severity: 'error', path: 'mainClass', message: '主类名必须是合法的 Java 类名，例如 ExampleMod。' })
  if (!config.description.trim()) issues.push({ severity: 'error', path: 'description', message: '请填写模组描述。' })
  if (config.description.length > 500) issues.push({ severity: 'error', path: 'description', message: '模组描述不能超过 500 个字符。' })
  if (!config.license.trim()) issues.push({ severity: 'error', path: 'license', message: '请填写许可证，例如 MIT、ARR 或 LGPL-3.0。' })
  if (!config.author.trim()) issues.push({ severity: 'warning', path: 'author', message: '作者字段为空，生成的模组元数据中作者会为空。' })
  if (!profilesForLoader(config.loader).some((profile) => profile.minecraftVersion === config.minecraftVersion)) {
    issues.push({ severity: 'error', path: 'minecraftVersion', message: `${MOD_LOADERS.find((item) => item.value === config.loader)?.label ?? config.loader} 生成器暂不支持 Java ${config.minecraftVersion}，请选择可用版本。` })
  }
  return issues
}

function escapeToml(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

function escapeTriple(value: string): string {
  return value.replace(/'''/g, "''\\'")
}

function javaString(value: string): string {
  return JSON.stringify(value)
}

function modReadme(config: ModProjectConfig, profile: ModProfile): string {
  return `# ${config.name}\n\n${config.description}\n\n- 模组加载器：${MOD_LOADERS.find((item) => item.value === config.loader)?.label}\n- Minecraft：Java ${config.minecraftVersion}\n- 模组 ID：\`${config.modId}\`\n- 版本：${config.version}\n- Java 目标：${profile.javaVersion}\n- Gradle：${profile.gradleVersion}\n\n## 生成\n\n本工程由 MC Dev Studio 生成，包含加载器元数据、入口类、Gradle 构建脚本和 README。\n\n## 构建\n\n需要 JDK ${profile.javaVersion} 及可用的 Gradle ${profile.gradleVersion} 环境。\n\n\`\`\`powershell\ngradle build\n\`\`\`\n\n构建产物位于 \`build/libs/\`。首次构建会联网下载 Minecraft、加载器和 Gradle 依赖。\n`
}

function fabricFiles(config: ModProjectConfig, profile: ModProfile): VirtualFile[] {
  const java = `package ${config.packageName};

import net.fabricmc.api.ModInitializer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class ${config.mainClass} implements ModInitializer {
    public static final String MOD_ID = ${javaString(config.modId)};
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    @Override
    public void onInitialize() {
        LOGGER.info("{} 已加载。", MOD_ID);
    }
}
`
  const fabricMod = {
    schemaVersion: 1,
    id: config.modId,
    version: '${version}',
    name: config.name,
    description: config.description,
    authors: [config.author],
    license: config.license,
    environment: '*',
    entrypoints: { main: [`${config.packageName}.${config.mainClass}`] },
    depends: { fabricloader: `>=${profile.loaderVersion}`, minecraft: `~${config.minecraftVersion}`, java: '>=21', 'fabric-api': '*' }
  }
  const buildGradle = `plugins {
    id 'net.fabricmc.fabric-loom-remap' version '${profile.buildPluginVersion}'
}

version = '${config.version}'
group = '${config.packageName}'
base { archivesName = '${config.modId}' }

repositories {
}

dependencies {
    minecraft 'com.mojang:minecraft:${config.minecraftVersion}'
    mappings loom.officialMojangMappings()
    modImplementation 'net.fabricmc:fabric-loader:${profile.loaderVersion}'
    modImplementation 'net.fabricmc.fabric-api:fabric-api:${profile.apiVersion}'
}

processResources {
    inputs.property 'version', project.version
    filesMatching('fabric.mod.json') {
        expand 'version': project.version
    }
}

tasks.withType(JavaCompile).configureEach {
    options.release = ${profile.javaVersion}
    options.encoding = 'UTF-8'
}

java {
    withSourcesJar()
    sourceCompatibility = JavaVersion.VERSION_${profile.javaVersion}
    targetCompatibility = JavaVersion.VERSION_${profile.javaVersion}
}
`
  const settings = `pluginManagement {
    repositories {
        maven { name = 'Fabric'; url = 'https://maven.fabricmc.net/' }
        gradlePluginPortal()
    }
}
rootProject.name = '${config.modId}'
`
  return [
    textFile('build.gradle', buildGradle),
    textFile('settings.gradle', settings),
    textFile('gradle.properties', 'org.gradle.jvmargs=-Xmx1G\norg.gradle.parallel=true\norg.gradle.caching=true\n'),
    jsonFile('src/main/resources/fabric.mod.json', fabricMod),
    textFile(`src/main/java/${config.packageName.replace(/\./g, '/')}/${config.mainClass}.java`, java),
    textFile('.gitignore', 'build/\n.gradle/\n.idea/\n*.iml\nrun/\n'),
    textFile('README.md', modReadme(config, profile))
  ]
}

function forgeFiles(config: ModProjectConfig, profile: ModProfile): VirtualFile[] {
  const major = profile.loaderVersion.split('.')[0]
  const packMeta = config.minecraftVersion === '1.21.11'
    ? { pack: { description: `${config.modId} resources`, max_format: 94, min_format: [94, 1] } }
    : { pack: { description: `${config.modId} resources`, pack_format: 34 } }
  const modsToml = `modLoader="javafml"
loaderVersion="[${major},)"
license="${escapeToml(config.license)}"

[[mods]]
modId="${config.modId}"
version="${config.version}"
displayName="${escapeToml(config.name)}"
authors="${escapeToml(config.author)}"
description='''${escapeTriple(config.description)}'''

[[dependencies.${config.modId}]]
    modId="forge"
    mandatory=true
    versionRange="[${major},)"
    ordering="NONE"
    side="BOTH"

[[dependencies.${config.modId}]]
    modId="minecraft"
    mandatory=true
    versionRange="[${config.minecraftVersion},1.22,)"
    ordering="NONE"
    side="BOTH"
`
  const mainJava = `package ${config.packageName};

import net.minecraftforge.fml.common.Mod;

@Mod(${config.mainClass}.MODID)
public final class ${config.mainClass} {
    public static final String MODID = ${javaString(config.modId)};

    public ${config.mainClass}() {
        // 在这里注册方块、物品、事件或命令。
    }
}
`
  const buildGradle = `plugins {
    id 'java'
    id 'idea'
    id 'eclipse'
    id 'net.minecraftforge.gradle' version '${profile.buildPluginVersion}'
}

version = '${config.version}'
group = '${config.packageName}'
base { archivesName = '${config.modId}' }

java.toolchain.languageVersion = JavaLanguageVersion.of(${profile.javaVersion})

sourceSets.main.resources { srcDir 'src/generated/resources' }

minecraft {
    mappings channel: 'official', version: '${config.minecraftVersion}'
    runs {
        configureEach {
            workingDir = layout.projectDirectory.dir('run')
        }
        register('client')
        register('server') { args '--nogui' }
    }
}

repositories {
    minecraft.mavenizer(it)
    maven fg.forgeMaven
    maven fg.minecraftLibsMaven
    mavenCentral()
}

dependencies {
    implementation minecraft.dependency('net.minecraftforge:forge:${config.minecraftVersion}-${profile.loaderVersion}')
}

tasks.withType(JavaCompile).configureEach {
    options.encoding = 'UTF-8'
}
`
  const settings = `pluginManagement {
    repositories {
        maven { name = 'Forge'; url = 'https://maven.minecraftforge.net/' }
        gradlePluginPortal()
        mavenCentral()
    }
}
rootProject.name = '${config.modId}'
`
  return [
    textFile('build.gradle', buildGradle),
    textFile('settings.gradle', settings),
    textFile('gradle.properties', 'org.gradle.caching=true\norg.gradle.parallel=true\norg.gradle.configuration-cache=true\n'),
    textFile('src/main/resources/META-INF/mods.toml', modsToml),
    jsonFile('src/main/resources/pack.mcmeta', packMeta),
    textFile(`src/main/java/${config.packageName.replace(/\./g, '/')}/${config.mainClass}.java`, mainJava),
    textFile('.gitignore', 'build/\n.gradle/\n.idea/\n*.iml\nrun/\nrun-data/\n'),
    textFile('README.md', modReadme(config, profile))
  ]
}

function neoForgeFiles(config: ModProjectConfig, profile: ModProfile): VirtualFile[] {
  const loaderLines = config.minecraftVersion === '1.21.1'
    ? 'modLoader="javafml"\nloaderVersion="[1,)"\n'
    : ''
  const toml = `${loaderLines}license="${escapeToml(config.license)}"

[[mods]]
modId="${config.modId}"
version="${config.version}"
displayName="${escapeToml(config.name)}"
authors="${escapeToml(config.author)}"
description='''${escapeTriple(config.description)}'''

[[dependencies.${config.modId}]]
    modId="neoforge"
    type="required"
    versionRange="[${profile.loaderVersion},)"
    ordering="NONE"
    side="BOTH"

[[dependencies.${config.modId}]]
    modId="minecraft"
    type="required"
    versionRange="[${config.minecraftVersion},1.22)"
    ordering="NONE"
    side="BOTH"
`
  const mainJava = `package ${config.packageName};

import net.neoforged.fml.common.Mod;

@Mod(${config.mainClass}.MODID)
public final class ${config.mainClass} {
    public static final String MODID = ${javaString(config.modId)};

    public ${config.mainClass}() {
        // 在这里注册方块、物品、事件或命令。
    }
}
`
  const buildGradle = `plugins {
    id 'java-library'
    id 'net.neoforged.moddev' version '${profile.buildPluginVersion}'
    id 'idea'
}

version = '${config.version}'
group = '${config.packageName}'
base { archivesName = '${config.modId}' }

java.toolchain.languageVersion = JavaLanguageVersion.of(${profile.javaVersion})

neoForge {
    version = '${profile.loaderVersion}'
    runs {
        client { client() }
        server { server(); programArgument '--nogui' }
    }
    mods {
        "${config.modId}" {
            sourceSet(sourceSets.main)
        }
    }
}

tasks.withType(JavaCompile).configureEach {
    options.encoding = 'UTF-8'
}
`
  const settings = `pluginManagement {
    repositories {
        gradlePluginPortal()
        maven { url = 'https://maven.neoforged.net/releases' }
        mavenCentral()
    }
}
rootProject.name = '${config.modId}'
`
  return [
    textFile('build.gradle', buildGradle),
    textFile('settings.gradle', settings),
    textFile('gradle.properties', 'org.gradle.jvmargs=-Xmx1G\norg.gradle.parallel=true\norg.gradle.caching=true\n'),
    textFile('src/main/resources/META-INF/neoforge.mods.toml', toml),
    textFile(`src/main/java/${config.packageName.replace(/\./g, '/')}/${config.mainClass}.java`, mainJava),
    textFile('.gitignore', 'build/\n.gradle/\n.idea/\n*.iml\nrun/\n'),
    textFile('README.md', modReadme(config, profile))
  ]
}

function quiltFiles(config: ModProjectConfig, profile: ModProfile): VirtualFile[] {
  const mainJava = `package ${config.packageName};

import org.quiltmc.loader.api.ModContainer;
import org.quiltmc.loader.api.entrypoint.PreLaunchEntrypoint;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class ${config.mainClass} implements PreLaunchEntrypoint {
    public static final String MOD_ID = ${javaString(config.modId)};
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    @Override
    public void onPreLaunch(ModContainer mod) {
        LOGGER.info("{} 已加载。", MOD_ID);
    }
}
`
  const quiltMod = {
    schema_version: 1,
    quilt_loader: {
      group: config.packageName,
      id: config.modId,
      version: config.version,
      metadata: {
        name: config.name,
        description: config.description,
        contributors: { [config.author]: 'Owner' }
      },
      intermediate_mappings: 'net.fabricmc:intermediary',
      entrypoints: { preLaunch: [`${config.packageName}.${config.mainClass}`] },
      depends: [
        { id: 'quilt_loader', versions: `>=${profile.loaderVersion}` },
        { id: 'minecraft', versions: `~${config.minecraftVersion}` }
      ]
    }
  }
  const buildGradle = `plugins {
    id 'java'
    id 'org.quiltmc.loom' version '${profile.buildPluginVersion}'
}

version = '${config.version}'
group = '${config.packageName}'
base { archivesName = '${config.modId}' }

repositories {
}

loom {
    mods {
        "${config.modId}" {
            sourceSet('main')
        }
    }
}

dependencies {
    minecraft 'com.mojang:minecraft:${config.minecraftVersion}'
    mappings loom.officialMojangMappings()
    modImplementation 'org.quiltmc:quilt-loader:${profile.loaderVersion}'
}

tasks.withType(JavaCompile).configureEach {
    options.release = ${profile.javaVersion}
    options.encoding = 'UTF-8'
}

java {
    sourceCompatibility = JavaVersion.VERSION_${profile.javaVersion}
    targetCompatibility = JavaVersion.VERSION_${profile.javaVersion}
}
`
  const settings = `pluginManagement {
    repositories {
        maven { name = 'Quilt'; url = 'https://maven.quiltmc.org/repository/release' }
        maven { name = 'Fabric'; url = 'https://maven.fabricmc.net/' }
        gradlePluginPortal()
    }
}
rootProject.name = '${config.modId}'
`
  return [
    textFile('build.gradle', buildGradle),
    textFile('settings.gradle', settings),
    textFile('gradle.properties', 'org.gradle.jvmargs=-Xmx1G\norg.gradle.parallel=true\n'),
    jsonFile('src/main/resources/quilt.mod.json', quiltMod),
    textFile(`src/main/java/${config.packageName.replace(/\./g, '/')}/${config.mainClass}.java`, mainJava),
    textFile('.gitignore', 'build/\n.gradle/\n.idea/\n*.iml\nrun/\n'),
    textFile('README.md', modReadme(config, profile))
  ]
}

export function buildModProjectFiles(config: ModProjectConfig): VirtualFile[] {
  const issues = validateModProject(config)
  const errors = issues.filter((issue) => issue.severity === 'error')
  if (errors.length > 0) throw new Error(`模组工程尚未通过校验：${errors.slice(0, 3).map((issue) => issue.message).join('；')}`)
  const profile = modProfile(config.loader, config.minecraftVersion)
  if (!profile) throw new Error('当前加载器不支持所选 Minecraft 版本。')
  let files: VirtualFile[]
  switch (config.loader) {
    case 'fabric': files = fabricFiles(config, profile); break
    case 'forge': files = forgeFiles(config, profile); break
    case 'neoforge': files = neoForgeFiles(config, profile); break
    case 'quilt': files = quiltFiles(config, profile); break
  }
  return sortedFiles(files)
}

export function modLoaderLabel(loader: ModLoader): string {
  return MOD_LOADERS.find((item) => item.value === loader)?.label ?? loader
}

export function modProfileSummary(config: ModProjectConfig): string {
  const profile = modProfile(config.loader, config.minecraftVersion)
  return profile ? `${modLoaderLabel(config.loader)} ${profile.loaderVersion} · MC ${config.minecraftVersion}` : '未选择可用组合'
}
