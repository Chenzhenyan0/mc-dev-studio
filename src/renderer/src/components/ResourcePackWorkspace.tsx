import { AlertCircle, CheckCircle2, Image as ImageIcon, LoaderCircle, Palette, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { validateDescription, validateNamespace, validateProjectName } from '../../../shared/domain/paths'
import type { ResourcePackIssue, ResourcePackProject, TextureOverride } from '../../../shared/modules/resourcepack'
import { resourcePackFormatLabel } from '../../../shared/minecraft/packmeta'
import { searchItems, type SearchItem } from '../../../shared/minecraft/items'
import { VERSIONS, groupedVersions, packFormatLabel } from '../../../shared/minecraft/versions'
import { useAssets } from '../assetStore'
import { useStudio } from '../store'
import ItemGlyph from './ItemGlyph'
import { AssetStatusPill } from './AssetStatus'
import WorkspaceSectionNav from './WorkspaceSectionNav'

function fieldErrors(issues: ResourcePackIssue[], path: string, severity: 'error' | 'warning' = 'error') {
  return issues.filter((issue) => issue.path === path && issue.severity === severity)
}

function Errors({ issues, path }: { issues: ResourcePackIssue[]; path: string }) {
  const selected = fieldErrors(issues, path, 'error').concat(fieldErrors(issues, path, 'warning'))
  if (selected.length === 0) return null
  return <>{selected.map((issue, index) => <p key={index} className={issue.severity === 'error' ? 'field-error' : 'field-warning'}><AlertCircle size={14} /><span>{issue.message}</span></p>)}</>
}

export default function ResourcePackWorkspace({ project, issues, onExport }: { project: ResourcePackProject; issues: ResourcePackIssue[]; onExport: (mode: 'folder' | 'zip') => void }) {
  const updateProject = useStudio((state) => state.updateResourceProject)
  const addTextureOverride = useStudio((state) => state.addTextureOverride)
  const updateTextureOverride = useStudio((state) => state.updateTextureOverride)
  const removeTextureOverride = useStudio((state) => state.removeTextureOverride)
  const toast = useStudio((state) => state.toast)
  const assetStatus = useAssets((state) => state.status)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [busyItem, setBusyItem] = useState<string | null>(null)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const errors = issues.filter((issue) => issue.severity === 'error')
  const results = useMemo(() => searchItems(query, project.version, 18).filter((item) => !project.overrides.some((override) => override.itemId === item.id)), [query, project.version, project.overrides])

  async function addItem(item: SearchItem) {
    if (assetStatus !== 'ready') {
      toast('error', '需要先加载原版贴图', '资源包工具以官方客户端贴图为底稿，请先点击左下角图片按钮选择客户端 jar。')
      return
    }
    setBusyItem(item.id)
    try {
      const texture = await window.studio.copyVanillaTexture(item.id)
      if (!texture.ok) {
        toast('error', '无法读取原版贴图', texture.error ?? '该物品没有可用的原版贴图。')
        return
      }
      const id = addTextureOverride(item.id, { base64: texture.base64, width: texture.width, height: texture.height, fileName: `${item.path}.png` }, item.path)
      if (!id) {
        toast('info', '已经在列表中', `${item.label} 已经有一张贴图覆盖。`)
        return
      }
      setQuery('')
      setSearchOpen(false)
      toast('success', '已加入物品贴图', `${item.label}：当前使用原版贴图作为底稿，可点击“替换 PNG”导入你的图片。`)
    } finally {
      setBusyItem(null)
    }
  }

  async function replaceTexture(override: TextureOverride) {
    setBusyAction(override.id)
    try {
      const picked = await window.studio.pickPng()
      if (picked.ok) {
        updateTextureOverride(override.id, { image: { base64: picked.base64, width: picked.width, height: picked.height, fileName: picked.fileName } })
        toast('success', '贴图已替换', `${picked.fileName} · ${picked.width}×${picked.height}`)
      } else if (!picked.canceled) {
        toast('error', '无法读取 PNG', picked.error ?? '请选择合法的 PNG 图片。')
      }
    } finally {
      setBusyAction(null)
    }
  }

  async function choosePackIcon() {
    setBusyAction('icon')
    try {
      const picked = await window.studio.pickPng()
      if (picked.ok) {
        updateProject((current) => ({ ...current, icon: { base64: picked.base64, width: picked.width, height: picked.height, fileName: picked.fileName } }))
        toast('success', '已设置资源包图标', `${picked.width}×${picked.height}`)
      } else if (!picked.canceled) {
        toast('error', '无法读取 PNG', picked.error ?? '请选择合法的 PNG 图片。')
      }
    } finally {
      setBusyAction(null)
    }
  }

  return (
    <div className="view-scroll module-view">
      <div className="view-head module-view-head">
        <div>
          <span className="section-kicker">RESOURCE PACK · ITEM TEXTURES</span>
          <h1>资源包工作台</h1>
          <p>用官方客户端中的真实物品贴图作为底稿，替换物品外观并导出标准资源包。物品图标直接读取本机 Minecraft 客户端，不再使用自绘图标。</p>
        </div>
        <div className="module-head-chips"><AssetStatusPill /><span className="module-version-chip">资源格式 {resourcePackFormatLabel(project.version)}</span></div>
      </div>
      <WorkspaceSectionNav ariaLabel="资源包工作台步骤" sections={[{ id: 'resource-pack-info', label: '资源包信息' }, { id: 'resource-pack-textures', label: '贴图覆盖' }, { id: 'resource-pack-icon', label: '资源包图标' }]} />

      <section id="resource-pack-info" className="panel module-settings">
        <div className="panel-heading"><div><span className="section-kicker">01 · PACK</span><h2>资源包信息</h2></div><span className="heading-note"><Palette size={14} />写入资源包根目录的 pack.mcmeta</span></div>
        <div className="form-grid three">
          <div className="field-block">
            <label htmlFor="resource-name">资源包名称</label>
            <input id="resource-name" className={`plain-input ${validateProjectName(project.name) ? 'invalid' : ''}`} value={project.name} onChange={(event) => updateProject((current) => ({ ...current, name: event.target.value }))} />
            <Errors issues={issues} path="name" />
          </div>
          <div className="field-block">
            <label htmlFor="resource-version">目标 Java 版</label>
            <select id="resource-version" className="plain-select" value={project.version} onChange={(event) => updateProject((current) => ({ ...current, version: event.target.value }))}>
              {groupedVersions().map((group) => (
                <optgroup key={group.label} label={`Java ${group.label}`}>
                  {group.versions.map((version) => <option key={version.id} value={version.id}>Java {version.id} · 资源包 {version.resourcePack.major}{version.resourcePack.minor ? `.${version.resourcePack.minor}` : ''}</option>)}
                </optgroup>
              ))}
            </select>
            <p className="field-hint">数据包格式 {packFormatLabel(VERSIONS.find((version) => version.id === project.version) ?? VERSIONS[0])} · 资源包格式 {resourcePackFormatLabel(project.version)}</p>
          </div>
          <div className="field-block">
            <label htmlFor="resource-namespace">资源命名空间</label>
            <input id="resource-namespace" className={`plain-input ${validateNamespace(project.namespace) ? 'invalid' : ''}`} value={project.namespace} onChange={(event) => updateProject((current) => ({ ...current, namespace: event.target.value }))} spellCheck={false} />
            <p className="field-hint">新模型和贴图放在 <code>assets/{project.namespace}/</code> 下。</p>
            <Errors issues={issues} path="namespace" />
          </div>
        </div>
        <div className="field-block">
          <label htmlFor="resource-description">资源包描述</label>
          <textarea id="resource-description" rows={2} className={`plain-input textarea ${validateDescription(project.description) ? 'invalid' : ''}`} value={project.description} onChange={(event) => updateProject((current) => ({ ...current, description: event.target.value }))} />
          <p className="field-hint">显示在游戏的资源包选择界面，最多 256 个字符。</p>
          <Errors issues={issues} path="description" />
        </div>
      </section>

      <section id="resource-pack-textures" className="panel texture-workbench">
        <div className="panel-heading">
          <div><span className="section-kicker">02 · OVERRIDES</span><h2>物品贴图覆盖</h2></div>
          <span className={`health-pill ${errors.length ? 'bad' : 'good'}`}>{errors.length ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}{errors.length ? `待修正 ${errors.length} 项` : '校验通过'}</span>
        </div>
        <div className="texture-add-row">
          <div className="texture-search">
            <Search size={17} />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => { setQuery(event.target.value); setSearchOpen(true) }}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 160)}
              placeholder="搜索要替换外观的原版物品，例如 钻石剑 / diamond_sword"
              aria-label="搜索要替换贴图的物品"
            />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="清空搜索"><X size={13} /></button>}
            {searchOpen && (
              <div className="texture-suggest" role="listbox">
                {results.length === 0 && <div className="texture-empty">没有可添加的原版物品</div>}
                {results.map((item) => (
                  <button key={item.id} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => void addItem(item)}>
                    <ItemGlyph id={item.id} size={28} />
                    <span><strong>{item.label}</strong><code>{item.id}</code></span>
                    {busyItem === item.id ? <LoaderCircle size={15} className="spin" /> : <Plus size={15} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span className="texture-add-help"><ImageIcon size={14} />选择物品后自动以原版贴图为底稿</span>
        </div>

        {project.overrides.length === 0 ? (
          <div className="texture-empty-state">
            <span className="texture-empty-icon"><Palette size={28} /></span>
            <h3>还没有替换任何物品</h3>
            <p>在上面的搜索框选择一个物品，软件会读取你本机客户端里的官方贴图作为底稿。随后可以导入自己的 PNG，右侧会实时生成资源包文件。</p>
            <button type="button" className="btn btn-primary btn-small texture-empty-action" onClick={() => searchRef.current?.focus()}>从原版物品开始</button>
          </div>
        ) : (
          <div className="texture-overrides">
            {project.overrides.map((override) => {
              const modelIssue = fieldErrors(issues, `overrides.${project.overrides.indexOf(override)}.textureName`, 'error')[0]
              const imageIssue = fieldErrors(issues, `overrides.${project.overrides.indexOf(override)}.image`, 'error')[0]
              return (
                <article className="texture-row" key={override.id}>
                  <div className="texture-before">
                    <span className="texture-label">原版物品</span>
                    <ItemGlyph id={override.itemId} size={38} />
                    <strong>{override.itemId.replace('minecraft:', '')}</strong>
                  </div>
                  <span className="texture-arrow">→</span>
                  <div className="texture-after">
                    <span className="texture-label">你的贴图</span>
                    <img src={`data:image/png;base64,${override.image.base64}`} alt={`${override.itemId} 自定义贴图`} />
                    <span className="texture-size">{override.image.width}×{override.image.height}</span>
                  </div>
                  <div className="texture-details">
                    <div className="texture-name-field">
                      <label htmlFor={`texture-name-${override.id}`}>贴图文件名</label>
                      <div className="joined-input compact"><span className="joined-prefix">{project.namespace}:item/</span><input id={`texture-name-${override.id}`} value={override.textureName} onChange={(event) => updateTextureOverride(override.id, { textureName: event.target.value })} spellCheck={false} /><span className="joined-suffix">.png</span></div>
                      {modelIssue && <p className="field-error"><AlertCircle size={14} /><span>{modelIssue.message}</span></p>}
                    </div>
                    <div className="texture-actions">
                      <button type="button" className="btn btn-ghost btn-small" onClick={() => void replaceTexture(override)} disabled={busyAction === override.id}>{busyAction === override.id ? <LoaderCircle size={14} className="spin" /> : <Upload size={14} />}替换 PNG</button>
                      <button type="button" className="btn btn-danger btn-small" onClick={() => removeTextureOverride(override.id)}><Trash2 size={14} />移除</button>
                    </div>
                    {imageIssue && <p className="field-error"><AlertCircle size={14} /><span>{imageIssue.message}</span></p>}
                  </div>
                </article>
              )
            })}
          </div>
        )}
        <Errors issues={issues} path="overrides" />
      </section>

      <section id="resource-pack-icon" className="panel resource-icon-panel">
        <div className="resource-icon-copy"><span className="section-kicker">03 · PACK ICON</span><h2>资源包图标</h2><p>可选的 <code>pack.png</code>，会显示在游戏的资源包列表中。</p></div>
        <div className="resource-icon-preview">{project.icon ? <img src={`data:image/png;base64,${project.icon.base64}`} alt="资源包图标" /> : <ImageIcon size={24} />}</div>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => void choosePackIcon()} disabled={busyAction === 'icon'}>{busyAction === 'icon' ? <LoaderCircle size={14} className="spin" /> : <Upload size={14} />}{project.icon ? '更换图标' : '选择 PNG'}</button>
        {project.icon && <button type="button" className="icon-text-btn danger" onClick={() => updateProject((current) => ({ ...current, icon: undefined }))}>移除</button>}
        <Errors issues={issues} path="icon" />
      </section>

      <div className="module-export-bar">
        <div><strong>{project.overrides.length}</strong><span>个贴图覆盖 · 资源格式 {resourcePackFormatLabel(project.version)}</span></div>
        <div className="module-export-actions">
          <button type="button" className="btn btn-ghost" onClick={() => onExport('folder')} disabled={errors.length > 0}>导出资源包文件夹</button>
          <button type="button" className="btn btn-primary" onClick={() => onExport('zip')} disabled={errors.length > 0}>导出资源包 ZIP</button>
        </div>
      </div>
    </div>
  )
}
