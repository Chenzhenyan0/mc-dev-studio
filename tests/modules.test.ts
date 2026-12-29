import { expect, test } from 'vitest'
import { createPluginProject, buildPluginProjectFiles, validatePluginProject, pluginApiMavenCoordinate, supportedPluginVersions } from '../src/shared/modules/pluginproject'
import {
  MOD_LOADERS,
  MOD_PROFILES,
  buildModProjectFiles,
  createModProject,
  modProfile,
  validateModProject
} from '../src/shared/modules/modproject'

function fileMap(files: Array<{ path: string; text?: string; base64?: string }>) {
  return new Map(files.map((file) => [file.path, file]))
}

test('Paper 插件生成 plugin.yml、主类和完整 Gradle 工程', () => {
  const config = createPluginProject('1.21.11')
  expect(validatePluginProject(config).filter((issue) => issue.severity === 'error')).toEqual([])
  const files = buildPluginProjectFiles(config)
  const map = fileMap(files)
  expect(map.has('build.gradle')).toBe(true)
  expect(map.has('src/main/resources/plugin.yml')).toBe(true)
  expect(map.has('src/main/java/com/example/firstplugin/FirstPlugin.java')).toBe(true)
  expect(map.get('src/main/resources/plugin.yml')!.text).toContain('main: com.example.firstplugin.FirstPlugin')
  expect(map.get('src/main/resources/plugin.yml')!.text).toContain('api-version: \'1.21\'')
  expect(map.get('build.gradle')!.text).toContain('io.papermc.paper:paper-api:1.21.11-R0.1-SNAPSHOT')
  expect(map.get('src/main/java/com/example/firstplugin/FirstPlugin.java')!.text).toContain('extends JavaPlugin')
  expect(map.get('src/main/java/com/example/firstplugin/FirstPlugin.java')!.text).toContain('getCommand("hello")')
})

test('Spigot 平台生成 Spigot 依赖坐标', () => {
  const config = { ...createPluginProject('1.21.1'), platform: 'spigot' as const }
  expect(pluginApiMavenCoordinate('spigot', '1.21.1')).toContain('spigot-api')
  const files = buildPluginProjectFiles(config)
  expect(fileMap(files).get('build.gradle')!.text).toContain('spigot-api:1.21.1-R0.1-SNAPSHOT')
  expect(supportedPluginVersions('spigot')).toHaveLength(12)
  expect(supportedPluginVersions('paper')).not.toContain('1.21.2')
})

test('插件字段校验拒绝危险包名和非法主类', () => {
  const config = { ...createPluginProject(), pluginName: 'bad name', packageName: 'Bad..pkg', mainClass: '123class' }
  const errors = validatePluginProject(config).filter((issue) => issue.severity === 'error')
  expect(errors.length).toBeGreaterThanOrEqual(3)
})

test('四类模组加载器都有 1.21.1/1.21.11 档案并可生成工程', () => {
  expect(MOD_LOADERS.map((loader) => loader.value)).toEqual(['fabric', 'forge', 'neoforge', 'quilt'])
  expect(MOD_PROFILES).toHaveLength(8)
  for (const loader of MOD_LOADERS) {
    for (const mc of ['1.21.1', '1.21.11']) {
      const profile = modProfile(loader.value, mc)
      expect(profile, `${loader.value} ${mc}`).toBeDefined()
      const config = createModProject(loader.value, mc)
      expect(validateModProject(config).filter((issue) => issue.severity === 'error'), `${loader.value} ${mc}`).toEqual([])
      const files = buildModProjectFiles(config)
      const paths = files.map((file) => file.path)
      expect(paths).toContain('build.gradle')
      expect(paths).toContain('settings.gradle')
      expect(paths).toContain(`src/main/java/${config.packageName.replace(/\./g, '/')}/${config.mainClass}.java`)
      if (loader.value === 'fabric') expect(paths).toContain('src/main/resources/fabric.mod.json')
      if (loader.value === 'forge') expect(paths).toContain('src/main/resources/META-INF/mods.toml')
      if (loader.value === 'neoforge') expect(paths).toContain('src/main/resources/META-INF/neoforge.mods.toml')
      if (loader.value === 'quilt') expect(paths).toContain('src/main/resources/quilt.mod.json')
      expect(new Set(paths).size).toBe(paths.length)
    }
  }
})

test('模组元数据使用当前加载器版本与入口类', () => {
  const fabric = createModProject('fabric', '1.21.11')
  const fabricFiles = fileMap(buildModProjectFiles(fabric))
  const fabricMeta = JSON.parse(fabricFiles.get('src/main/resources/fabric.mod.json')!.text!)
  expect(fabricMeta.id).toBe('examplemod')
  expect(fabricMeta.entrypoints.main[0]).toBe('com.example.examplemod.ExampleMod')
  expect(fabricMeta.depends.fabricloader).toContain('0.20.1')

  const forge = createModProject('forge', '1.21.11')
  const forgeFiles = fileMap(buildModProjectFiles(forge))
  expect(forgeFiles.get('src/main/resources/META-INF/mods.toml')!.text).toContain('loaderVersion="[61,)"')
  expect(forgeFiles.get('build.gradle')!.text).toContain('net.minecraftforge:forge:1.21.11-61.2.6')

  const neo = createModProject('neoforge', '1.21.1')
  const neoFiles = fileMap(buildModProjectFiles(neo))
  expect(neoFiles.get('src/main/resources/META-INF/neoforge.mods.toml')!.text).toContain('loaderVersion="[1,)"')
  expect(neoFiles.get('build.gradle')!.text).toContain("id 'net.neoforged.moddev' version '2.0.152'")

  const quilt = createModProject('quilt', '1.21.11')
  const quiltFiles = fileMap(buildModProjectFiles(quilt))
  const quiltMeta = JSON.parse(quiltFiles.get('src/main/resources/quilt.mod.json')!.text!)
  expect(quiltMeta.quilt_loader.entrypoints.preLaunch[0]).toContain('ExampleMod')
  expect(quiltFiles.get('src/main/java/com/example/examplemod/ExampleMod.java')!.text).toContain('PreLaunchEntrypoint')
})

test('模组字段校验拒绝非法 ID 和不支持的组合', () => {
  const config = { ...createModProject('fabric', '1.21.11'), modId: 'Bad Mod', packageName: 'no', mainClass: 'bad' }
  const errors = validateModProject(config).filter((issue) => issue.severity === 'error').map((issue) => issue.path)
  expect(errors).toEqual(expect.arrayContaining(['modId', 'packageName', 'mainClass']))
  const unsupported = { ...createModProject('forge', '1.21.11'), minecraftVersion: '26.2' }
  expect(validateModProject(unsupported).some((issue) => issue.message.includes('暂不支持'))).toBe(true)
})
