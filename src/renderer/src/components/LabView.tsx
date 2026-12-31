import { useLayoutEffect, useRef, useState } from 'react'
import { AlertCircle, ArrowLeft, BookOpen, Boxes, FileJson2, Plus, Search, Trash2 } from 'lucide-react'
import { LAB_TEMPLATES, templateFor } from '../../../shared/domain/lab'
import { getVersion } from '../../../shared/minecraft/versions'
import type { ProjectValidation } from '../../../shared/domain/types'
import { useStudio } from '../store'
import ConfirmDialog from './ConfirmDialog'

function TemplateLibrary() {
  const version = useStudio(s => s.project.version)
  const addLab = useStudio(s => s.addLab)
  const setView = useStudio(s => s.setView)
  const [filter, setFilter] = useState('')
  const profile = getVersion(version)
  const query = filter.trim().toLowerCase()
  const matches = LAB_TEMPLATES.filter(item => [item.kind, item.group, item.title, item.summary, ...item.fields.map(f => f.label)].some(s => s.toLowerCase().includes(query)))
  return (
    <div className="lab-library">
      <div className="lab-search palette-search">
        <Search size={16} />
        <input value={filter} onChange={e => setFilter(e.target.value)} type="search" aria-label="搜索数据模板" placeholder="搜索模板，如熔炉、拼图、smelting" />
      </div>
      <p className="lab-tip">选择模板，在当前项目中创建可编辑的示例。灰色条目需切换到标注的版本。<button type="button" className="link-btn" onClick={() => setView('settings')}>数据包设置</button></p>
      {!matches.length && <p role="status">没有匹配的模板。<button type="button" className="link-btn" onClick={() => setFilter('')}>清空搜索</button></p>}
      {[...new Set(matches.map(t => t.group))].map(group => (
        <section key={group} className="lab-group">
          <h2>{group}</h2>
          {matches.filter(t => t.group === group).map(t => {
            const available = profile && t.supports(profile)
            return (
              <button type="button" className="lab-choice" key={t.kind} onClick={() => addLab(t.kind)} disabled={!available}>
                <span><strong>{t.title}</strong><small>{t.summary}</small></span>
                <span className="lab-availability">{available ? <><Plus size={14} />创建</> : t.versions}</span>
              </button>
            )
          })}
        </section>
      ))}
    </div>
  )
}

export default function LabView({ validation }: { validation: ProjectValidation }) {
  const project = useStudio(s => s.project)
  const activeId = useStudio(s => s.activeLabId)
  const select = useStudio(s => s.selectLab)
  const update = useStudio(s => s.updateLab)
  const remove = useStudio(s => s.deleteLab)
  const [deleting, setDeleting] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const drafts = project.lab ?? []
  const active = drafts.find(d => d.id === activeId)
  const template = active && templateFor(active.kind)
  const result = validation.lab.find(item => item.id === activeId)
  const invalid = new Set(validation.lab.filter(item => item.issues.some(issue => issue.severity === 'error')).map(item => item.id))
  // 从列表底部创建或切换模板后，从表单顶部开始；编辑字段不重置滚动位置。
  useLayoutEffect(() => {
    root.current?.scrollTo({ top: 0 })
  }, [activeId])
  function openLibrary() {
    select(null)
  }
  return (
    <div ref={root} className="view-scroll lab-view">
      <header className="lab-heading">
        <h1><Boxes size={23} />数据模板</h1>
        <span>Java {project.version}</span>
        {active && <button type="button" className="btn btn-primary btn-small" onClick={openLibrary}><Plus size={15} />新建模板</button>}
      </header>
      {drafts.length > 0 && <div className="lab-switcher">
        <label htmlFor="lab-draft">项目内 · {drafts.length}</label>
        <select id="lab-draft" value={activeId ?? ''} onChange={e => select(e.target.value || null)}>
          <option value="">选择新模板…</option>
          {drafts.map(d => <option value={d.id} key={d.id}>{invalid.has(d.id) ? '待修正 · ' : ''}{templateFor(d.kind)?.title} · {d.namespace}:{d.name || '未命名'}</option>)}
        </select>
        {active && <button type="button" className="soft-btn danger" onClick={() => setDeleting(active.id)}><Trash2 size={14} />删除</button>}
      </div>}
      {invalid.size > 0 && !invalid.has(activeId ?? '') && <button type="button" className="link-btn lab-jump" onClick={() => select([...invalid][0])}>查看待修正的模板（{invalid.size}）</button>}
      {active && template && result ? (
        <div key={active.id} className="lab-editor">
          <section className="panel">
            <div className="lab-title"><h2>{template.title}</h2><small>{template.versions}</small></div>
            <p className="lab-tip">{template.summary}</p>
            <div className="lab-fields">
              <label>命名空间
                <select value={active.namespace} onChange={e => update(active.id, { namespace: e.target.value })}>
                  {!project.namespaces.includes(active.namespace) && <option value={active.namespace}>请选择</option>}
                  {project.namespaces.map(ns => <option key={ns} value={ns}>{ns}</option>)}
                </select>
              </label>
              <label>资源名<input value={active.name} maxLength={160} spellCheck={false} onChange={e => update(active.id, { name: e.target.value })} /></label>
              {template.fields.map(field => {
                const onChange = (value: string) => update(active.id, { values: { ...active.values, [field.key]: value } })
                const hintId = field.hint ? `lab-hint-${field.key}` : undefined
                return <div className="lab-field" key={field.key}>
                  <label>{field.label}
                    {field.options ? (
                      <select value={active.values[field.key]} aria-describedby={hintId} onChange={e => onChange(e.target.value)}>
                        {!field.options.some(opt => opt.value === active.values[field.key]) && <option value={active.values[field.key]}>请选择</option>}
                        {field.options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                      </select>
                    ) : <input value={active.values[field.key]} aria-describedby={hintId} maxLength={256} spellCheck={false} onChange={e => onChange(e.target.value)} />}
                  </label>
                  {field.hint && <small id={hintId}>{field.hint}</small>}
                </div>
              })}
            </div>
            <div aria-live="polite">
              {result.issues.map((issue, index) => <p className={`lab-issue ${issue.severity}`} key={index}><AlertCircle size={15} />{issue.message}</p>)}
            </div>
            {!invalid.has(active.id) && <div className="lab-files">
              {result.files.map(file => <code key={file.path}><FileJson2 size={14} />{file.path}</code>)}
            </div>}
          </section>
          <section className="lab-guide"><h2><BookOpen size={17} />使用与验证</h2>
            <ol>{template.guide.map(step => <li key={step}>{step}</li>)}</ol>
            <p>保存 .mcstudio 可继续编辑模板。导出的是标准数据包，重新导入时未识别的文件会按原样保留。</p>
          </section>
          <button className="link-btn" type="button" onClick={openLibrary}><ArrowLeft size={14} />返回模板库</button>
          <ConfirmDialog open={deleting === active.id} title="删除数据模板？" message={`从当前项目移除 ${active.namespace}:${active.name} 及其生成文件。不会修改已导出的文件。`} confirmLabel="删除模板" danger onConfirm={() => { setDeleting(null); remove(active.id) }} onCancel={() => setDeleting(null)} />
        </div>
      ) : <TemplateLibrary />}
    </div>
  )
}
