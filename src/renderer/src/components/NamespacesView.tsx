import { AlertCircle, Check, Folder, FolderPlus, Info, Pencil, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { validateNamespace } from '../../../shared/domain/paths'
import { useStudio } from '../store'

export default function NamespacesView() {
  const project = useStudio((state) => state.project)
  const addNamespace = useStudio((state) => state.addNamespace)
  const renameNamespace = useStudio((state) => state.renameNamespace)
  const deleteNamespace = useStudio((state) => state.deleteNamespace)
  const toast = useStudio((state) => state.toast)
  const [newName, setNewName] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  function handleAdd(event: React.FormEvent) {
    event.preventDefault()
    const value = newName.trim()
    const localError = validateNamespace(value)
    if (localError) {
      setAddError(localError)
      return
    }
    const result = addNamespace(value)
    if (!result.ok) {
      setAddError(result.error ?? '添加失败')
      return
    }
    setNewName('')
    setAddError(null)
    toast('success', `已添加命名空间 ${value}`, '现在可以在配方工作台的基本信息里选择它。')
  }

  function startRename(name: string) {
    setEditing(name)
    setEditValue(name)
    setEditError(null)
    setDeleting(null)
  }

  function submitRename(event: React.FormEvent, oldName: string) {
    event.preventDefault()
    const result = renameNamespace(oldName, editValue)
    if (!result.ok) {
      setEditError(result.error ?? '重命名失败')
      return
    }
    setEditing(null)
    setEditError(null)
    toast('success', `命名空间已更新为 ${editValue.trim()}`, '属于它的配方路径已同步更新。')
  }

  function confirmDelete(name: string) {
    const result = deleteNamespace(name)
    if (!result.ok) {
      toast('error', '无法删除命名空间', result.error)
      return
    }
    setDeleting(null)
    toast('success', `已删除空命名空间 ${name}`)
  }

  return (
    <div className="view-scroll">
      <div className="view-head">
        <span className="section-kicker">WORKSPACE · NAMESPACES</span>
        <h1>命名空间</h1>
        <p>命名空间是数据包里的“内容归属”。导出的配方会放进 <code>data/&lt;命名空间&gt;/recipe/</code>，不同命名空间可以同名而互不冲突。</p>
      </div>

      <section className="panel namespace-create">
        <div className="namespace-create-copy">
          <span className="namespace-create-icon"><FolderPlus size={21} /></span>
          <div>
            <h2>添加一个命名空间</h2>
            <p>建议使用项目英文名或团队标识，例如 <code>workshop</code>、<code>sky_tools</code>。创建后到配方工作台即可选用。</p>
          </div>
        </div>
        <form className="namespace-form" onSubmit={handleAdd} noValidate>
          <div className="namespace-input-wrap">
            <input
              aria-label="新命名空间名称"
              value={newName}
              onChange={(event) => { setNewName(event.target.value); setAddError(null) }}
              placeholder="例如 sky_tools"
              spellCheck={false}
              autoComplete="off"
              aria-invalid={Boolean(addError)}
            />
            <button type="submit" className="btn btn-primary"><FolderPlus size={16} />添加命名空间</button>
          </div>
          {addError && <p className="field-error" role="alert"><AlertCircle size={14} /><span>{addError}</span></p>}
        </form>
      </section>

      <div className="namespace-list-head">
        <h2>已有命名空间</h2>
        <span>{project.namespaces.length} 个</span>
      </div>

      <div className="namespace-list">
        {project.namespaces.map((name) => {
          const count = project.recipes.filter((recipe) => recipe.namespace === name).length
          const isEditing = editing === name
          const isDeleting = deleting === name
          const isLast = project.namespaces.length <= 1
          return (
            <section key={name} className={`panel namespace-card ${isEditing ? 'editing' : ''}`}>
              <div className="namespace-main">
                <span className="namespace-folder"><Folder size={22} /></span>
                <div className="namespace-info">
                  {isEditing ? (
                    <form className="namespace-edit-form" onSubmit={(event) => submitRename(event, name)}>
                      <label htmlFor={`rename-${name}`}>重命名命名空间</label>
                      <div className="namespace-input-wrap compact">
                        <input
                          id={`rename-${name}`}
                          value={editValue}
                          onChange={(event) => { setEditValue(event.target.value); setEditError(null) }}
                          autoFocus
                          spellCheck={false}
                          autoComplete="off"
                        />
                        <button type="submit" className="btn btn-primary btn-small"><Check size={15} />保存名称</button>
                        <button type="button" className="btn btn-ghost btn-small" onClick={() => { setEditing(null); setEditError(null) }}><X size={15} />取消</button>
                      </div>
                      {editError && <p className="field-error" role="alert"><AlertCircle size={14} /><span>{editError}</span></p>}
                      <p className="field-hint">重命名后，这个命名空间下的 {count} 个配方会一起改用新路径。</p>
                    </form>
                  ) : (
                    <>
                      <div className="namespace-title">
                        <h3>{name}</h3>
                        {name === 'minecraft' && <span className="tag amber">原版命名空间 · 谨慎使用</span>}
                        {name === 'workshop' && project.namespaces[0] === name && <span className="tag green">示例默认</span>}
                      </div>
                      <code className="namespace-path">data/{name}/recipe/</code>
                      <p>{count > 0 ? `包含 ${count} 个配方。` : '暂时没有配方，可以放心重命名或删除。'}</p>
                    </>
                  )}
                </div>
              </div>
              {!isEditing && (
                <div className="namespace-actions">
                  {isDeleting ? (
                    <div className="delete-confirm">
                      <span>确认删除空的命名空间 <strong>{name}</strong>？</span>
                      <button type="button" className="btn btn-danger btn-small" onClick={() => confirmDelete(name)}><Trash2 size={14} />确认删除</button>
                      <button type="button" className="btn btn-ghost btn-small" onClick={() => setDeleting(null)}>取消</button>
                    </div>
                  ) : (
                    <>
                      <button type="button" className="icon-text-btn" onClick={() => startRename(name)}><Pencil size={14} />重命名</button>
                      <button
                        type="button"
                        className="icon-text-btn danger"
                        onClick={() => setDeleting(name)}
                        disabled={count > 0 || isLast}
                        title={isLast ? '至少保留一个命名空间' : count > 0 ? `请先把 ${count} 个配方移到其他命名空间或删除` : '删除这个空命名空间'}
                      >
                        <Trash2 size={14} />删除
                      </button>
                    </>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>

      <div className="info-strip">
        <Info size={17} />
        <p><strong>删除规则：</strong>只有“没有配方”且不是最后一个的命名空间才能删除。想删除正在使用的命名空间，请先在配方工作台把它的配方改到别的命名空间。</p>
      </div>
    </div>
  )
}
