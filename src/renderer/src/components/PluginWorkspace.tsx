import { AlertCircle, CheckCircle2, Plus, Server, Terminal, Trash2 } from 'lucide-react'
import { validateDescription } from '../../../shared/domain/paths'
import type { PluginIssue, PluginPlatform, PluginProjectConfig } from '../../../shared/modules/pluginproject'
import { pluginApiMavenCoordinate, pluginApiVersion, supportedPluginVersions } from '../../../shared/modules/pluginproject'
import { getVersion } from '../../../shared/minecraft/versions'
import { useStudio } from '../store'
import WorkspaceSectionNav from './WorkspaceSectionNav'

function Errors({ issues, path }: { issues: PluginIssue[]; path: string }) {
  const selected = issues.filter((issue) => issue.path === path)
  if (selected.length === 0) return null
  return <>{selected.map((issue, index) => <p key={index} className={issue.severity === 'error' ? 'field-error' : 'field-warning'}>{issue.severity === 'error' ? <AlertCircle size={14} /> : <AlertCircle size={14} />}<span>{issue.message}</span></p>)}</>
}

export default function PluginWorkspace({ project, issues, onExport, onReset }: { project: PluginProjectConfig; issues: PluginIssue[]; onExport: (mode: 'folder' | 'zip') => void; onReset: () => void }) {
  const update = useStudio((state) => state.updatePluginProject)
  const addCommand = useStudio((state) => state.addPluginCommand)
  const updateCommand = useStudio((state) => state.updatePluginCommand)
  const removeCommand = useStudio((state) => state.removePluginCommand)
  const errors = issues.filter((issue) => issue.severity === 'error')
  const warnings = issues.filter((issue) => issue.severity === 'warning')
  const apiCoordinate = pluginApiMavenCoordinate(project.platform, project.minecraftVersion)
  const availableVersions = supportedPluginVersions(project.platform)
  const targetProfile = getVersion(project.minecraftVersion)
  const targetJava = targetProfile?.javaVersion ?? 21
  const pluginApi = pluginApiVersion(project.minecraftVersion)

  function changePlatform(platform: PluginPlatform) {
    if (platform === project.platform) return
    const nextVersion = supportedPluginVersions(platform).includes(project.minecraftVersion) ? project.minecraftVersion : '1.21.11'
    update({ platform, minecraftVersion: nextVersion })
  }

  return (
    <div className="view-scroll module-view">
      <div className="view-head module-view-head">
        <div>
          <span className="section-kicker">SERVER PLUGIN · PAPER / SPIGOT</span>
          <h1>服务端插件工作台</h1>
          <p>生成可直接导入 IDE 的 Paper 或 Spigot 插件工程：Gradle 构建、plugin.yml、Java 主类和命令骨架，全部由当前表单确定。</p>
        </div>
        <div className="module-head-chips"><span className="module-version-chip">{project.platform === 'paper' ? 'Paper API' : 'Spigot API'} · JDK {targetJava}</span><button type="button" className="soft-btn" onClick={onReset}>重置为示例</button></div>
      </div>
      <WorkspaceSectionNav ariaLabel="服务端插件工作台步骤" sections={[{ id: 'plugin-platform', label: '服务端平台' }, { id: 'plugin-metadata', label: '插件信息' }, { id: 'plugin-commands', label: '命令骨架' }]} />

      <section id="plugin-platform" className="panel module-settings">
        <div className="panel-heading"><div><span className="section-kicker">01 · PLATFORM</span><h2>服务端平台</h2></div><span className={`health-pill ${errors.length ? 'bad' : 'good'}`}>{errors.length ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}{errors.length ? `${errors.length} 项待修正` : '工程可生成'}</span></div>
        <div className="platform-switch" role="radiogroup" aria-label="插件服务端平台">
          {(['paper', 'spigot'] as const).map((platform) => (
            <button key={platform} type="button" role="radio" aria-checked={project.platform === platform} className={`platform-option ${project.platform === platform ? 'active' : ''}`} onClick={() => changePlatform(platform)}>
              <span className={`platform-badge ${platform}`}><Server size={19} /></span>
              <span><strong>{platform === 'paper' ? 'Paper' : 'Spigot'}</strong><small>{platform === 'paper' ? '推荐 · 现代 Paper API，构建依赖由 PaperMC 官方仓库提供' : '经典 Bukkit/Spigot API，基础 JavaPlugin 兼容'}</small></span>
              <span className="radio-dot" />
            </button>
          ))}
        </div>
        <div className="dependency-card">
          <span className="dependency-label">构建依赖</span>
          <code>{apiCoordinate}</code>
          <span className="dependency-note">JDK {targetJava} · plugin.yml <code>api-version: '{pluginApi}'</code></span>
        </div>
      </section>

      <section id="plugin-metadata" className="panel module-settings">
        <div className="panel-heading"><div><span className="section-kicker">02 · METADATA</span><h2>插件基本信息</h2></div><span className="heading-note">plugin.yml 会写入这些字段</span></div>
        <div className="form-grid three">
          <div className="field-block"><label htmlFor="plugin-name">插件名</label><input id="plugin-name" className={`plain-input ${issues.some((issue) => issue.path === 'pluginName' && issue.severity === 'error') ? 'invalid' : ''}`} value={project.pluginName} onChange={(event) => update({ pluginName: event.target.value })} placeholder="FirstPlugin" spellCheck={false} /><Errors issues={issues} path="pluginName" /><p className="field-hint">游戏内显示的技术名称，使用英文、数字、下划线或短横线。</p></div>
          <div className="field-block"><label htmlFor="plugin-version">版本</label><input id="plugin-version" className={`plain-input ${issues.some((issue) => issue.path === 'version' && issue.severity === 'error') ? 'invalid' : ''}`} value={project.version} onChange={(event) => update({ version: event.target.value })} placeholder="1.0.0" spellCheck={false} /><Errors issues={issues} path="version" /></div>
          <div className="field-block"><label htmlFor="plugin-mc-version">目标 Minecraft</label><select id="plugin-mc-version" className="plain-select" value={project.minecraftVersion} onChange={(event) => update({ minecraftVersion: event.target.value })}>{[...availableVersions].reverse().map((version) => <option key={version} value={version}>Java {version}</option>)}</select><p className="field-hint">{project.platform === 'paper' ? 'Paper 1.21.2 无独立 API 发布，使用 1.21.3 或切换 Spigot。' : 'Spigot 1.21.x 的 API 坐标已逐个核验。'}</p></div>
        </div>
        <div className="form-grid">
          <div className="field-block"><label htmlFor="plugin-package">Java 包名</label><input id="plugin-package" className={`plain-input ${issues.some((issue) => issue.path === 'packageName' && issue.severity === 'error') ? 'invalid' : ''}`} value={project.packageName} onChange={(event) => update({ packageName: event.target.value })} spellCheck={false} /><Errors issues={issues} path="packageName" /><p className="field-hint">例如 <code>com.example.firstplugin</code>，生成 Java 源码目录。</p></div>
          <div className="field-block"><label htmlFor="plugin-main">主类名</label><input id="plugin-main" className={`plain-input ${issues.some((issue) => issue.path === 'mainClass' && issue.severity === 'error') ? 'invalid' : ''}`} value={project.mainClass} onChange={(event) => update({ mainClass: event.target.value })} spellCheck={false} /><Errors issues={issues} path="mainClass" /><p className="field-hint">继承 <code>JavaPlugin</code> 的类名，例如 <code>FirstPlugin</code>。</p></div>
          <div className="field-block"><label htmlFor="plugin-author">作者</label><input id="plugin-author" className="plain-input" value={project.author} onChange={(event) => update({ author: event.target.value })} /><Errors issues={issues} path="author" /></div>
        </div>
        <div className="field-block"><label htmlFor="plugin-description">插件描述</label><textarea id="plugin-description" rows={2} className={`plain-input textarea ${validateDescription(project.description) ? 'invalid' : ''}`} value={project.description} onChange={(event) => update({ description: event.target.value })} /><Errors issues={issues} path="description" /></div>
      </section>

      <section id="plugin-commands" className="panel module-settings">
        <div className="panel-heading"><div><span className="section-kicker">03 · COMMANDS</span><h2>命令骨架</h2></div><button type="button" className="btn btn-ghost btn-small" onClick={addCommand}><Plus size={14} />添加命令</button></div>
        {project.commands.length === 0 ? <div className="module-empty-inline"><Terminal size={18} />还没有命令，可以添加一个 /hello 作为起点。</div> : (
          <div className="command-list">
            {project.commands.map((command, index) => (
              <div className="command-row" key={index}>
                <span className="command-slash">/</span>
                <input className={`plain-input command-name ${issues.some((issue) => issue.path === `commands.${index}.name` && issue.severity === 'error') ? 'invalid' : ''}`} value={command.name} onChange={(event) => updateCommand(index, { name: event.target.value })} aria-label={`命令 ${index + 1} 名称`} spellCheck={false} />
                <input className="plain-input" value={command.description} onChange={(event) => updateCommand(index, { description: event.target.value })} aria-label={`命令 ${index + 1} 描述`} placeholder="命令说明" />
                <button type="button" className="icon-text-btn danger" onClick={() => removeCommand(index)} title="移除命令"><Trash2 size={14} /></button>
                <Errors issues={issues} path={`commands.${index}.name`} />
              </div>
            ))}
          </div>
        )}
        {warnings.length > 0 && <p className="field-warning"><AlertCircle size={14} /><span>{warnings.map((issue) => issue.message).join('；')}</span></p>}
      </section>

      <div className="module-export-bar">
        <div><strong>{project.platform === 'paper' ? 'Paper' : 'Spigot'}</strong><span>Java {project.minecraftVersion} · {project.commands.length} 个命令 · 生成完整 Gradle 工程</span></div>
        <div className="module-export-actions">
          <button type="button" className="btn btn-ghost" onClick={() => onExport('folder')} disabled={errors.length > 0}>导出插件文件夹</button>
          <button type="button" className="btn btn-primary" onClick={() => onExport('zip')} disabled={errors.length > 0}>导出插件 ZIP</button>
        </div>
      </div>
    </div>
  )
}
