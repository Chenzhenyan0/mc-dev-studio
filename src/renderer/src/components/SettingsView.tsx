import { AlertCircle, Boxes, CalendarDays, FileJson2, Info, Layers3, Package, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { validateDescription, validateProjectName } from '../../../shared/domain/paths'
import { projectFunctions } from '../../../shared/domain/project'
import { VERSIONS, VERSION_SOURCE, groupedVersions, packFormatLabel, requireVersion, type VersionProfile } from '../../../shared/minecraft/versions'
import { useStudio } from '../store'
import { packMetaFormatText } from '../../../shared/minecraft/packmeta'

function VersionFacts({ profile }: { profile: VersionProfile }) {
  const ingredientText = profile.ingredientStyle === 'object-v1'
    ? '材料写成 {"item":"minecraft:diamond"} 对象'
    : '材料可直接写成 "minecraft:diamond" 字符串'
  const metaText = profile.packMetaStyle === 'range'
    ? `同时写入 pack_format、min_format 与 max_format（${profile.pack.major}.${profile.pack.minor}）`
    : `写入整数 pack_format: ${profile.pack.major}`
  return (
    <div className="version-facts">
      <div className="fact-card">
        <span className="fact-icon green"><CalendarDays size={18} /></span>
        <span><small>正式版发布日期</small><strong>{profile.releasedAt}</strong></span>
      </div>
      <div className="fact-card">
        <span className="fact-icon amber"><Layers3 size={18} /></span>
        <span><small>数据包格式号</small><strong>{packFormatLabel(profile)}</strong></span>
      </div>
      <div className="fact-card">
        <span className="fact-icon blue"><Boxes size={18} /></span>
        <span><small>世界数据版本</small><strong>{profile.dataVersion}</strong></span>
      </div>
      <div className="fact-card wide">
        <span className="fact-icon teal"><FileJson2 size={18} /></span>
        <span><small>合成材料写法</small><strong>{ingredientText}</strong></span>
      </div>
      <div className="fact-card wide">
        <span className="fact-icon rose"><Package size={18} /></span>
        <span><small>pack.mcmeta 写法</small><strong>{metaText}</strong></span>
      </div>
    </div>
  )
}

export default function SettingsView({ errorsByPath }: { errorsByPath: Record<string, string[]> }) {
  const project = useStudio((state) => state.project)
  const updateProject = useStudio((state) => state.updateProject)
  const profile = requireVersion(project.version)
  const nameError = validateProjectName(project.name) ?? errorsByPath.name?.[0]
  const descError = validateDescription(project.description) ?? errorsByPath.description?.[0]
  const versionErrors = errorsByPath.version ?? []
  const [appVersion, setAppVersion] = useState<string | null>(null)

  useEffect(() => {
    void window.studio.appInfo().then((result) => {
      if (result.ok) setAppVersion(result.version)
    }).catch(() => undefined)
  }, [])

  function changeVersion(version: string) {
    updateProject((current) => ({ ...current, version }))
  }

  return (
    <div className="view-scroll">
      <div className="view-head">
        <span className="section-kicker">PROJECT · SETTINGS</span>
        <h1>数据包设置</h1>
        <p>这里的内容会写入 <code>pack.mcmeta</code>，并决定所有配方与函数按哪个 Java 版本生成。修改后右侧预览和校验会立即更新。</p>
      </div>

      <section className="panel settings-panel">
        <div className="settings-section-head">
          <span className="step-number">1</span>
          <div><h2>名称与描述</h2><p>显示在你的项目里，也会成为导出文件夹的默认名称。</p></div>
        </div>
        <div className="field-block">
          <div className="field-label-row"><label htmlFor="project-name">数据包名称</label><span className="label-tip">用于导出文件夹名 · 最多 80 个字符</span></div>
          <input
            id="project-name"
            className={`plain-input large ${nameError ? 'invalid' : ''}`}
            value={project.name}
            onChange={(event) => updateProject((current) => ({ ...current, name: event.target.value }))}
            placeholder="例如 紫晶工坊"
            maxLength={100}
            autoComplete="off"
          />
          {nameError && <p className="field-error" role="alert"><AlertCircle size={14} /><span>{nameError}</span></p>}
          <p className="field-hint">可以包含中文与空格，但不能包含 <code>/ \ : * ? " &lt; &gt; |</code> 等字符。</p>
        </div>
        <div className="field-block">
          <div className="field-label-row"><label htmlFor="project-description">数据包描述</label><span className="label-tip">{Array.from(project.description).length} / 256 字符</span></div>
          <textarea
            id="project-description"
            className={`plain-input textarea ${descError ? 'invalid' : ''}`}
            rows={2}
            value={project.description}
            onChange={(event) => updateProject((current) => ({ ...current, description: event.target.value }))}
            placeholder="在游戏的“选择数据包”界面显示给玩家"
          />
          {descError && <p className="field-error" role="alert"><AlertCircle size={14} /><span>{descError}</span></p>}
          <p className="field-hint">会原样写入 <code>pack.mcmeta</code> 的 <code>pack.description</code>，支持中文和空格。</p>
        </div>
      </section>

      <section className="panel settings-panel">
        <div className="settings-section-head">
          <span className="step-number">2</span>
          <div><h2>目标 Minecraft Java 版</h2><p>格式号与材料写法来自官方客户端版本档案，每个小版本独立配置。</p></div>
        </div>
        <div className="version-select-row">
          <label htmlFor="version-select">目标版本</label>
          <div className="select-wrap">
            <select id="version-select" value={project.version} onChange={(event) => changeVersion(event.target.value)}>
              {groupedVersions().map((group) => (
                <optgroup key={group.label} label={`Java ${group.label}`}>
                  {group.versions.map((item) => <option key={item.id} value={item.id}>Java {item.id} · 数据包格式 {packFormatLabel(item)}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <span className="version-chip">当前档案：{profile.id}</span>
        </div>
        {versionErrors.length > 0 && <p className="field-error" role="alert"><AlertCircle size={14} /><span>{versionErrors.join(' ')}</span></p>}
        <VersionFacts profile={profile} />
        <div className="version-change-note">
          <RefreshCw size={15} />
          <p>切换版本会按新的格式重新生成全部配方的材料写法和 <code>pack.mcmeta</code>。例如从 <strong>1.21.1</strong> 切到 <strong>1.21.11</strong>，材料会从对象变成字符串；切到不存在的原版物品会立即提示错误。</p>
        </div>
      </section>

      {project.imported && (
        <section className="panel settings-panel imported-details">
          <div className="settings-section-head">
            <span className="step-number">3</span>
            <div><h2>来源数据包</h2><p>导入时读取到的原始元数据与保留文件。</p></div>
          </div>
          <dl className="import-facts">
            <div><dt>来源</dt><dd>{project.imported.sourceName}</dd></div>
            <div><dt>原始 pack.mcmeta</dt><dd>格式 {packMetaFormatText(project.imported.meta)} · 描述“{project.imported.meta.description || '（空）'}”</dd></div>
            <div><dt>原始文件</dt><dd>{Object.keys(project.imported.files).length} 个</dd></div>
            <div><dt>可编辑配方</dt><dd>{project.recipes.length} 个，重新生成并写入数据包</dd></div>
            <div><dt>可编辑函数</dt><dd>{projectFunctions(project).length} 个，重新生成并写入数据包</dd></div>
            <div><dt>原样保留</dt><dd>{project.imported.skipped.length} 个未编辑的配方、函数或文件会按原始字节保留</dd></div>
          </dl>
          {project.imported.skipped.length > 0 && (
            <div className="skipped-list">
              <strong>未转换为表单的条目（仍会保留）</strong>
              {project.imported.skipped.map((item) => <p key={item.path}><code>{item.path}</code><span>{item.reason}</span></p>)}
            </div>
          )}
        </section>
      )}

      <section className="panel settings-panel about-panel">
        <div className="settings-section-head">
          <span className="step-number">{project.imported ? 4 : 3}</span>
          <div><h2>关于</h2><p>软件版本、开发者与发布信息。</p></div>
        </div>
        <dl className="import-facts">
          <div><dt>软件</dt><dd>MC Dev Studio · Minecraft Java 版一体化开发工坊</dd></div>
          <div><dt>版本</dt><dd>{appVersion ? `v${appVersion}` : '读取中…'}</dd></div>
          <div><dt>开发者</dt><dd>陈真研（Chen_Zhenyan）</dd></div>
          <div><dt>版权</dt><dd>Copyright © 2026 Chen_Zhenyan (陈真研)</dd></div>
          <div><dt>代码签名</dt><dd>本地自签名证书；公钥证书随安装包提供</dd></div>
        </dl>
      </section>

      <div className="info-strip">
        <Info size={17} />
        <p><strong>版本来源：</strong>离线档案核对自 Mojang 官方客户端 <code>version.json</code>（{VERSION_SOURCE.verifiedAt}）。支持 Java 1.13–26.4.1 共 {VERSIONS.length} 个正式版；快照、测试版与模组加载器的自定义格式不在当前版本范围内。</p>
      </div>
    </div>
  )
}
