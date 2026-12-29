import type { VirtualFile } from './virtual'
import { jsonFile, sortedFiles, textFile } from './virtual'
import { getVersion, VERSIONS } from '../minecraft/versions'

export type PluginPlatform = 'paper' | 'spigot'

export interface PluginCommandDefinition {
  name: string
  description: string
}

export interface PluginProjectConfig {
  format: 'mc-dev-studio-plugin'
  schemaVersion: 1
  platform: PluginPlatform
  pluginName: string
  version: string
  packageName: string
  mainClass: string
  minecraftVersion: string
  description: string
  author: string
  commands: PluginCommandDefinition[]
}

export interface PluginIssue {
  severity: 'error' | 'warning'
  path: string
  message: string
}

const JAVA_PACKAGE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/
const JAVA_CLASS = /^[A-Z][A-Za-z0-9_]*$/
const PLUGIN_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{1,63}$/
const COMMAND_NAME = /^[a-z0-9_-]{1,32}$/

export const PLUGIN_PLATFORMS: Array<{ value: PluginPlatform; label: string; description: string }> = [
  { value: 'paper', label: 'Paper', description: '现代服务端 API，构建依赖来自 PaperMC 官方仓库' },
  { value: 'spigot', label: 'Spigot', description: 'Bukkit/Spigot API，生成代码保持基础 JavaPlugin 兼容' }
]

const PAPER_API_VERSIONS = new Set([
  '1.17', '1.17.1', '1.18', '1.18.1', '1.18.2', '1.19', '1.19.1', '1.19.2', '1.19.3', '1.19.4',
  '1.20', '1.20.1', '1.20.2', '1.20.3', '1.20.4', '1.20.5', '1.20.6',
  '1.21', '1.21.1', '1.21.3', '1.21.4', '1.21.5', '1.21.6', '1.21.7', '1.21.8', '1.21.9', '1.21.10', '1.21.11'
])

export function supportedPluginVersions(platform: PluginPlatform): string[] {
  const maxIndex = VERSIONS.findIndex((version) => version.id === '1.21.11')
  const all = VERSIONS.slice(0, maxIndex + 1).map((version) => version.id).filter((version) => version !== '1.21.2')
  return platform === 'paper' ? all.filter((version) => PAPER_API_VERSIONS.has(version)) : all
}

export function pluginApiVersion(id: string): string {
  const parts = id.split('.')
  return `${parts[0]}.${parts[1]}`
}

export function createPluginProject(minecraftVersion = '1.21.11'): PluginProjectConfig {
  return {
    format: 'mc-dev-studio-plugin',
    schemaVersion: 1,
    platform: 'paper',
    pluginName: 'FirstPlugin',
    version: '1.0.0',
    packageName: 'com.example.firstplugin',
    mainClass: 'FirstPlugin',
    minecraftVersion,
    description: '我的第一个 Minecraft Java 版服务端插件',
    author: 'MC Dev Studio',
    commands: [{ name: 'hello', description: '向发送者打招呼' }]
  }
}

export function pluginApiMavenCoordinate(platform: PluginPlatform, minecraftVersion: string): string {
  return platform === 'paper'
    ? `io.papermc.paper:paper-api:${minecraftVersion}-R0.1-SNAPSHOT`
    : `org.spigotmc:spigot-api:${minecraftVersion}-R0.1-SNAPSHOT`
}

export function validatePluginProject(config: PluginProjectConfig): PluginIssue[] {
  const issues: PluginIssue[] = []
  if (!PLUGIN_NAME.test(config.pluginName)) issues.push({ severity: 'error', path: 'pluginName', message: '插件名必须为 2–64 个字母、数字、下划线或短横线，并以字母或数字开头。' })
  if (!/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(config.version)) issues.push({ severity: 'error', path: 'version', message: '插件版本请使用类似 1.0.0 的语义化版本号。' })
  if (!JAVA_PACKAGE.test(config.packageName)) issues.push({ severity: 'error', path: 'packageName', message: 'Java 包名必须由至少两段小写标识符组成，例如 com.example.myplugin。' })
  if (!JAVA_CLASS.test(config.mainClass)) issues.push({ severity: 'error', path: 'mainClass', message: '主类名必须是合法的 Java 类名，例如 MyPlugin。' })
  if (!VERSIONS.some((version) => version.id === config.minecraftVersion)) issues.push({ severity: 'error', path: 'minecraftVersion', message: '请选择受支持的 Minecraft Java 1.21.x 正式版。' })
  else if (!supportedPluginVersions(config.platform).includes(config.minecraftVersion)) issues.push({ severity: 'error', path: 'minecraftVersion', message: `${config.platform === 'paper' ? 'Paper' : 'Spigot'} 官方仓库没有 Java ${config.minecraftVersion} 的 API 坐标，请选择其他版本或改用 Spigot。` })
  if (!config.description.trim()) issues.push({ severity: 'error', path: 'description', message: '请填写插件描述。' })
  if (config.description.length > 200) issues.push({ severity: 'error', path: 'description', message: '插件描述不能超过 200 个字符。' })
  if (!config.author.trim()) issues.push({ severity: 'warning', path: 'author', message: '作者字段为空，生成的 plugin.yml 将不写作者信息。' })
  const seen = new Set<string>()
  for (const [index, command] of config.commands.entries()) {
    if (!COMMAND_NAME.test(command.name)) issues.push({ severity: 'error', path: `commands.${index}.name`, message: '命令名只能使用小写字母、数字、下划线或短横线，长度 1–32。' })
    if (seen.has(command.name)) issues.push({ severity: 'error', path: `commands.${index}.name`, message: `命令 /${command.name} 重复。` })
    seen.add(command.name)
    if (!command.description.trim()) issues.push({ severity: 'warning', path: `commands.${index}.description`, message: '命令描述为空，游戏帮助中会显示空白说明。' })
  }
  return issues
}

function yamlQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

function javaString(value: string): string {
  return JSON.stringify(value)
}

export function buildPluginProjectFiles(config: PluginProjectConfig): VirtualFile[] {
  const issues = validatePluginProject(config)
  const errors = issues.filter((issue) => issue.severity === 'error')
  if (errors.length > 0) throw new Error(`插件工程尚未通过校验：${errors.slice(0, 3).map((issue) => issue.message).join('；')}`)
  const profile = getVersion(config.minecraftVersion)
  if (!profile) throw new Error('未知的 Minecraft 版本。')
  const javaVersion = profile.javaVersion
  const apiVersion = pluginApiVersion(config.minecraftVersion)
  const repoBlock = config.platform === 'paper'
    ? `repositories {\n    mavenCentral()\n    maven { url = 'https://repo.papermc.io/repository/maven-public/' }\n}`
    : `repositories {\n    mavenCentral()\n    maven { url = 'https://hub.spigotmc.org/nexus/content/repositories/snapshots/' }\n}`
  const commandYaml = config.commands.length > 0
    ? `commands:\n${config.commands.map((command) => `  ${command.name}:\n    description: ${yamlQuote(command.description)}\n    usage: ${yamlQuote('/' + command.name)}`).join('\n')}\n`
    : ''
  const pluginYml = `name: ${config.pluginName}\nversion: ${yamlQuote(config.version)}\nmain: ${config.packageName}.${config.mainClass}\ndescription: ${yamlQuote(config.description)}\nauthor: ${yamlQuote(config.author)}\napi-version: '${apiVersion}'\n${commandYaml}`
  const commandJava = config.commands.length > 0
    ? `\n        ${config.commands.map((command) => `getCommand(${javaString(command.name)}).setExecutor((sender, cmd, label, args) -> {\n            sender.sendMessage(${javaString('你好，' + command.description)});\n            return true;\n        });`).join('\n        ')}\n`
    : ''
  const mainJava = `package ${config.packageName};

import org.bukkit.plugin.java.JavaPlugin;

/**
 * ${config.description.replace(/\*\//g, '* /')}
 */
public final class ${config.mainClass} extends JavaPlugin {
    @Override
    public void onEnable() {
        getLogger().info(${javaString(`${config.pluginName} 已启用。`)});${commandJava}
    }

    @Override
    public void onDisable() {
        getLogger().info(${javaString(`${config.pluginName} 已停用。`)});
    }
}
`
  const buildGradle = `plugins {
    id 'java'
}

group = ${javaString(config.packageName)}
version = ${javaString(config.version)}

${repoBlock}

dependencies {
    compileOnly ${javaString(pluginApiMavenCoordinate(config.platform, config.minecraftVersion))}
}

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(${javaVersion})
    }
}

tasks.withType(JavaCompile).configureEach {
    options.encoding = 'UTF-8'
}
`
  const files: VirtualFile[] = [
    textFile('build.gradle', buildGradle),
    textFile('settings.gradle', `rootProject.name = ${javaString(config.pluginName)}\n`),
    textFile('gradle.properties', `org.gradle.jvmargs=-Xmx1G\norg.gradle.parallel=true\norg.gradle.caching=true\n`),
    textFile('src/main/resources/plugin.yml', pluginYml),
    textFile(`src/main/java/${config.packageName.replace(/\./g, '/')}/${config.mainClass}.java`, mainJava),
    textFile('.gitignore', 'build/\n.gradle/\n.idea/\n*.iml\nout/\nrun/\n'),
    textFile('README.md', `# ${config.pluginName}\n\n${config.description}\n\n- 服务端平台：${config.platform === 'paper' ? 'Paper' : 'Spigot'}\n- 目标 Minecraft：Java ${config.minecraftVersion}\n- Java：${javaVersion}\n- API 依赖：\`${pluginApiMavenCoordinate(config.platform, config.minecraftVersion)}\`\n- API version：\`${apiVersion}\`\n- 命令：${config.commands.length ? config.commands.map((command) => '/' + command.name).join('、') : '无'}\n\n## 构建\n\n需要 JDK ${javaVersion} 和 Gradle 9.x。\n\n\`\`\`powershell\ngradle build\n\`\`\`\n\n构建产物位于 \`build/libs/\`，放入服务端 \`plugins/\` 目录后重启服务器。\n`)
  ]
  return sortedFiles(files)
}
