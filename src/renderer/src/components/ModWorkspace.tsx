import { AlertCircle, Boxes, CheckCircle2, FileCode2, PackageCheck, RefreshCw, ShieldCheck } from 'lucide-react'
import type { ModIssue, ModProjectConfig } from '../../../shared/modules/modproject'
import { MOD_LOADERS, modLoaderLabel, modProfile, profilesForLoader } from '../../../shared/modules/modproject'
import { useStudio } from '../store'
import WorkspaceSectionNav from './WorkspaceSectionNav'

function Errors({ issues, path }: { issues: ModIssue[]; path: string }) {
  const selected = issues.filter((issue) => issue.path === path)
  if (selected.length === 0) return null
  return <>{selected.map((issue, index) => <p key={index} className={issue.severity === 'error' ? 'field-error' : 'field-warning'}>{issue.severity === 'error' ? <AlertCircle size={14} /> : <AlertCircle size={14} />}<span>{issue.message}</span></p>)}</>
}

export default function ModWorkspace({ project, issues, fileCount, onExport, onReset }: { project: ModProjectConfig; issues: ModIssue[]; fileCount: number; onExport: (mode: 'folder' | 'zip') => void; onReset: () => void }) {
  const update = useStudio((state) => state.updateModProject)
  const setLoader = useStudio((state) => state.setModLoader)
  const errors = issues.filter((issue) => issue.severity === 'error')
  const profile = modProfile(project.loader, project.minecraftVersion)
  const versions = profilesForLoader(project.loader)

  return (
    <div className="view-scroll module-view">
      <div className="view-head module-view-head">
        <div>
          <span className="section-kicker">MOD PROJECT · MULTI LOADER</span>
          <h1>模组工程工作台</h1>
          <p>选择 Fabric、Forge、NeoForge 或 Quilt，生成对应加载器的 Gradle 工程、元数据、入口类和构建说明。四个加载器都在同一个软件里。</p>
        </div>
        <div className="module-head-chips"><span className="module-version-chip">{modLoaderLabel(project.loader)} · JDK {profile?.javaVersion ?? 21}</span><button type="button" className="soft-btn" onClick={onReset}><RefreshCw size={14} />重置为示例</button></div>
      </div>
      <WorkspaceSectionNav ariaLabel="模组工程工作台步骤" sections={[{ id: 'mod-loader', label: '目标加载器' }, { id: 'mod-metadata', label: '模组信息' }, { id: 'mod-build', label: '工程构建信息' }]} />

      <section id="mod-loader" className="panel module-settings">
        <div className="panel-heading"><div><span className="section-kicker">01 · MOD LOADER</span><h2>目标加载器</h2></div><span className={`health-pill ${errors.length ? 'bad' : 'good'}`}>{errors.length ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}{errors.length ? `${errors.length} 项待修正` : '工程可生成'}</span></div>
        <div className="loader-grid" role="radiogroup" aria-label="模组加载器">
          {MOD_LOADERS.map((loader) => (
            <button key={loader.value} type="button" role="radio" aria-checked={project.loader === loader.value} className={`loader-option ${loader.color} ${project.loader === loader.value ? 'active' : ''}`} onClick={() => setLoader(loader.value)}>
              <span className={`loader-mark ${loader.value}`}>{loader.value === 'fabric' ? 'F' : loader.value === 'forge' ? 'F' : loader.value === 'neoforge' ? 'N' : 'Q'}</span>
              <span className="loader-option-text"><strong>{loader.label}</strong><small>{loader.description}</small></span>
              <span className="radio-dot" />
            </button>
          ))}
        </div>
        <div className="form-grid three">
          <div className="field-block"><label htmlFor="mod-mc-version">Minecraft 版本</label><select id="mod-mc-version" className="plain-select" value={project.minecraftVersion} onChange={(event) => update({ minecraftVersion: event.target.value })}>{versions.map((item) => <option key={item.minecraftVersion} value={item.minecraftVersion}>Java {item.minecraftVersion}</option>)}</select><p className="field-hint">模组生成器当前提供经官方模板核对的 1.21.1 与 1.21.11 档案。</p></div>
          <div className="field-block"><label>加载器版本</label><div className="read-only-value">{profile?.loaderVersion ?? '—'}</div></div>
          <div className="field-block"><label>构建插件</label><div className="read-only-value"><code>{profile?.buildPlugin ?? '—'} {profile?.buildPluginVersion ?? ''}</code></div></div>
        </div>
        <div className="loader-warning"><ShieldCheck size={16} /><span>生成的是加载器开发模板，不会自动下载依赖。首次构建需要 JDK 21、Gradle {profile?.gradleVersion ?? '9.x'} 和网络；Quilt 模板采用加载器官方元数据，未在本机执行游戏加载验证。</span></div>
      </section>

      <section id="mod-metadata" className="panel module-settings">
        <div className="panel-heading"><div><span className="section-kicker">02 · METADATA</span><h2>模组信息</h2></div><span className="heading-note"><PackageCheck size={14} />会写入 {project.loader === 'fabric' ? 'fabric.mod.json' : project.loader === 'quilt' ? 'quilt.mod.json' : project.loader === 'forge' ? 'META-INF/mods.toml' : 'META-INF/neoforge.mods.toml'}</span></div>
        <div className="form-grid three">
          <div className="field-block"><label htmlFor="mod-id">模组 ID</label><input id="mod-id" className={`plain-input ${issues.some((issue) => issue.path === 'modId' && issue.severity === 'error') ? 'invalid' : ''}`} value={project.modId} onChange={(event) => update({ modId: event.target.value })} spellCheck={false} placeholder="examplemod" /><Errors issues={issues} path="modId" /><p className="field-hint">全小写、数字、下划线，作为注册命名空间。</p></div>
          <div className="field-block"><label htmlFor="mod-name">显示名称</label><input id="mod-name" className={`plain-input ${issues.some((issue) => issue.path === 'name' && issue.severity === 'error') ? 'invalid' : ''}`} value={project.name} onChange={(event) => update({ name: event.target.value })} /><Errors issues={issues} path="name" /></div>
          <div className="field-block"><label htmlFor="mod-version">模组版本</label><input id="mod-version" className={`plain-input ${issues.some((issue) => issue.path === 'version' && issue.severity === 'error') ? 'invalid' : ''}`} value={project.version} onChange={(event) => update({ version: event.target.value })} spellCheck={false} /><Errors issues={issues} path="version" /></div>
        </div>
        <div className="form-grid">
          <div className="field-block"><label htmlFor="mod-package">Java 包名</label><input id="mod-package" className={`plain-input ${issues.some((issue) => issue.path === 'packageName' && issue.severity === 'error') ? 'invalid' : ''}`} value={project.packageName} onChange={(event) => update({ packageName: event.target.value })} spellCheck={false} /><Errors issues={issues} path="packageName" /></div>
          <div className="field-block"><label htmlFor="mod-main">主类名</label><input id="mod-main" className={`plain-input ${issues.some((issue) => issue.path === 'mainClass' && issue.severity === 'error') ? 'invalid' : ''}`} value={project.mainClass} onChange={(event) => update({ mainClass: event.target.value })} spellCheck={false} /><Errors issues={issues} path="mainClass" /></div>
          <div className="field-block"><label htmlFor="mod-author">作者</label><input id="mod-author" className="plain-input" value={project.author} onChange={(event) => update({ author: event.target.value })} /><Errors issues={issues} path="author" /></div>
          <div className="field-block"><label htmlFor="mod-license">许可证</label><input id="mod-license" className={`plain-input ${issues.some((issue) => issue.path === 'license' && issue.severity === 'error') ? 'invalid' : ''}`} value={project.license} onChange={(event) => update({ license: event.target.value })} spellCheck={false} /><Errors issues={issues} path="license" /></div>
        </div>
        <div className="field-block"><label htmlFor="mod-description">模组描述</label><textarea id="mod-description" rows={3} className={`plain-input textarea ${issues.some((issue) => issue.path === 'description' && issue.severity === 'error') ? 'invalid' : ''}`} value={project.description} onChange={(event) => update({ description: event.target.value })} /><Errors issues={issues} path="description" /></div>
      </section>

      <section id="mod-build" className="panel loader-facts-panel">
        <div className="loader-facts-head"><span className="section-kicker">03 · BUILD FACTS</span><h2>工程构建信息</h2></div>
        <div className="version-facts">
          <div className="fact-card"><span className="fact-icon green"><Boxes size={18} /></span><span><small>加载器</small><strong>{modLoaderLabel(project.loader)} {profile?.loaderVersion}</strong></span></div>
          <div className="fact-card"><span className="fact-icon amber"><FileCode2 size={18} /></span><span><small>构建插件</small><strong>{profile?.buildPlugin} {profile?.buildPluginVersion}</strong></span></div>
          <div className="fact-card"><span className="fact-icon blue"><PackageCheck size={18} /></span><span><small>Gradle / Java</small><strong>{profile?.gradleVersion} / Java {profile?.javaVersion}</strong></span></div>
        </div>
        <div className="mod-entry-note"><AlertCircle size={15} /><span>入口类 <code>{project.packageName}.{project.mainClass}</code> 会按加载器规范写入元数据和入口文件；修改包名或主类名后，预览会同步更新。</span></div>
      </section>

      <div className="module-export-bar">
        <div><strong>{fileCount}</strong><span>个工程文件 · {modLoaderLabel(project.loader)} {project.minecraftVersion} · {project.modId}</span></div>
        <div className="module-export-actions">
          <button type="button" className="btn btn-ghost" onClick={() => onExport('folder')} disabled={errors.length > 0}>导出模组文件夹</button>
          <button type="button" className="btn btn-primary" onClick={() => onExport('zip')} disabled={errors.length > 0}>导出模组 ZIP</button>
        </div>
      </div>
    </div>
  )
}
