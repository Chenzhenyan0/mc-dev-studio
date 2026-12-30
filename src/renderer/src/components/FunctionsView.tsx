import {
  AlertCircle,
  CheckCircle2,
  Copy,
  FileCode2,
  Info,
  Lightbulb,
  Plus,
  Terminal,
  Trash2
} from 'lucide-react'
import { functionDirectoryForVersion, functionId, FUNCTION_TAG_META } from '../../../shared/domain/functions'
import type { ProjectIssue, ProjectValidation } from '../../../shared/domain/types'
import { requireVersion } from '../../../shared/minecraft/versions'
import { useStudio } from '../store'
import WorkspaceSectionNav from './WorkspaceSectionNav'

function IssueList({ issues }: { issues: ProjectIssue[] }) {
  if (issues.length === 0) return null
  return (
    <div className="function-issue-list">
      {issues.map((issue, index) => (
        <p key={`${issue.code}-${index}`} className={issue.severity === 'error' ? 'field-error' : 'field-warning'} role={issue.severity === 'error' ? 'alert' : 'status'}>
          {issue.severity === 'error' ? <AlertCircle size={14} /> : <Lightbulb size={14} />}
          <span>{issue.message}</span>
        </p>
      ))}
    </div>
  )
}

export default function FunctionsView({ validation }: { validation: ProjectValidation }) {
  const project = useStudio((state) => state.project)
  const activeFunctionId = useStudio((state) => state.activeFunctionId)
  const selectFunction = useStudio((state) => state.selectFunction)
  const addFunction = useStudio((state) => state.addFunction)
  const duplicateFunction = useStudio((state) => state.duplicateFunction)
  const updateFunction = useStudio((state) => state.updateFunction)
  const deleteFunction = useStudio((state) => state.deleteFunction)
  const setView = useStudio((state) => state.setView)

  const functions = project.functions ?? []
  const active = functions.find((fn) => fn.id === activeFunctionId) ?? null
  const profile = requireVersion(project.version)
  const directory = functionDirectoryForVersion(project.version)
  const activeIssues = active ? (validation.functionIssues[active.id] ?? []) : []
  const activeErrors = activeIssues.filter((issue) => issue.severity === 'error')
  const activeWarnings = activeIssues.filter((issue) => issue.severity === 'warning')
  const loadIds = functions.filter((fn) => fn.load).map(functionId)
  const tickIds = functions.filter((fn) => fn.tick).map(functionId)
  const path = active ? `data/${active.namespace}/${directory}/${active.name}.mcfunction` : ''

  return (
    <div className="view-scroll module-view function-view">
      <div className="view-head module-view-head">
        <div>
          <span className="section-kicker">DATA PACK · FUNCTIONS</span>
          <h1>函数与标签</h1>
          <p>按 Minecraft Wiki 的函数规则编辑 <code>.mcfunction</code> 文件，并把常用函数挂到 <code>load</code> 或 <code>tick</code> 标签。Java 1.21 起目录为 <code>function</code>，更早版本自动使用 <code>functions</code>。</p>
        </div>
        <div className="module-head-chips">
          <span className="module-version-chip">Java {project.version} · {directory}</span>
          <span className="module-version-chip">{functions.length} 个函数</span>
        </div>
      </div>

      <WorkspaceSectionNav
        ariaLabel="函数工作台步骤"
        sections={[
          { id: 'function-files', label: '函数文件' },
          { id: 'function-tags', label: '标签' },
          { id: 'function-guide', label: '编写规则' }
        ]}
      />

      <div className="function-workbench">
        <section id="function-files" className="panel function-list-panel">
          <div className="panel-heading">
            <div>
              <span className="section-kicker">01 · FUNCTION FILES</span>
              <h2>函数文件</h2>
            </div>
            <button type="button" className="soft-btn" onClick={() => addFunction()}><Plus size={14} />新建函数</button>
          </div>
          <div className="function-list" role="list">
            {functions.length === 0 ? (
              <div className="function-empty-state">
                <span className="function-empty-icon"><Terminal size={22} /></span>
                <strong>还没有函数文件</strong>
                <p>函数可以批量执行命令，例如进入世界时提示、每刻检测玩家或封装常用指令。</p>
                <button type="button" className="btn btn-primary btn-small" onClick={() => addFunction()}>新建第一个函数</button>
              </div>
            ) : functions.map((fn) => {
              const issues = validation.functionIssues[fn.id] ?? []
              const hasError = issues.some((issue) => issue.severity === 'error')
              const hasWarning = !hasError && issues.some((issue) => issue.severity === 'warning')
              return (
                <button
                  type="button"
                  role="listitem"
                  key={fn.id}
                  className={`function-item ${active?.id === fn.id ? 'active' : ''}`}
                  onClick={() => selectFunction(fn.id)}
                  title={`${fn.namespace}:${fn.name}`}
                >
                  <span className="function-item-icon"><FileCode2 size={15} /></span>
                  <span className="function-item-text">
                    <strong>{fn.name || '未命名函数'}</strong>
                    <small>{fn.namespace} · {directory}/{fn.name || '...'}.mcfunction</small>
                  </span>
                  <span className="function-item-badges">
                    {fn.load && <em className="function-tag-badge load">load</em>}
                    {fn.tick && <em className="function-tag-badge tick">tick</em>}
                    {hasError ? <AlertCircle size={14} className="status-icon error" aria-label="有错误" />
                      : hasWarning ? <AlertCircle size={14} className="status-icon warn" aria-label="有提醒" />
                        : <CheckCircle2 size={14} className="status-icon ok" aria-label="校验通过" />}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="function-list-note"><Info size={13} />导入的数据包会把 <code>.mcfunction</code> 和 load/tick 标签读入这里，导出时重新生成。</p>
        </section>

        <section id="function-tags" className="panel function-editor-panel">
          {!active ? (
            <div className="function-empty-editor">
              <span className="function-empty-icon"><Terminal size={26} /></span>
              <h2>选择一个函数开始编辑</h2>
              <p>左侧列表会显示每个函数的路径、标签和校验状态。也可以直接新建一个函数。</p>
            </div>
          ) : (
            <>
              <div className="panel-heading">
                <div>
                  <span className="section-kicker">02 · FUNCTION CONTENT</span>
                  <h2>{active.name || '未命名函数'}</h2>
                </div>
                <div className="function-editor-actions">
                  <span className={`health-pill ${activeErrors.length > 0 ? 'bad' : activeWarnings.length > 0 ? 'warn' : 'good'}`}>
                    {activeErrors.length > 0 ? <AlertCircle size={14} /> : activeWarnings.length > 0 ? <Lightbulb size={14} /> : <CheckCircle2 size={14} />}
                    {activeErrors.length > 0 ? `待修正 ${activeErrors.length} 项` : activeWarnings.length > 0 ? `${activeWarnings.length} 条提醒` : '校验通过'}
                  </span>
                  <button type="button" className="soft-btn" onClick={() => duplicateFunction(active.id)} title="复制当前函数"><Copy size={14} />复制</button>
                  <button type="button" className="soft-btn danger" onClick={() => deleteFunction(active.id)} title="删除当前函数"><Trash2 size={14} />删除</button>
                </div>
              </div>

              <div className="form-grid">
                <div className="field-block">
                  <div className="field-label-row">
                    <label htmlFor="function-namespace">命名空间</label>
                    <button type="button" className="link-btn" onClick={() => setView('namespaces')}>管理命名空间</button>
                  </div>
                  <div className="joined-input">
                    <span className="joined-prefix">data/</span>
                    <select id="function-namespace" value={active.namespace} onChange={(event) => updateFunction(active.id, { namespace: event.target.value })}>
                      {Array.from(new Set([...project.namespaces, active.namespace])).map((namespace) => <option key={namespace} value={namespace}>{namespace}</option>)}
                    </select>
                  </div>
                  <p className="field-hint">函数与配方共用命名空间，例如 <code>workshop</code>。</p>
                </div>
                <div className="field-block">
                  <div className="field-label-row">
                    <label htmlFor="function-name">函数名</label>
                    <span className="label-tip">可含子目录，例如 <code>tick/main</code></span>
                  </div>
                  <div className="joined-input suffix">
                    <span className="joined-prefix">{directory}/</span>
                    <input id="function-name" value={active.name} onChange={(event) => updateFunction(active.id, { name: event.target.value })} placeholder="hello" spellCheck={false} autoComplete="off" />
                    <span className="joined-suffix">.mcfunction</span>
                  </div>
                  <p className="field-hint">只使用小写英文字母、数字、下划线、短横线和点；可用斜杠分目录。</p>
                </div>
              </div>

              <div className="function-tag-row">
                {FUNCTION_TAG_META.map((tag) => (
                  <div key={tag.value} className="function-tag-card">
                    <div className="function-tag-copy">
                      <strong>{tag.label}</strong>
                      <span>{tag.description}</span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active[tag.value]}
                      aria-label={tag.label}
                      className={`switch ${active[tag.value] ? 'on' : ''}`}
                      onClick={() => updateFunction(active.id, { [tag.value]: !active[tag.value] } as { load?: boolean; tick?: boolean })}
                    ><span /></button>
                  </div>
                ))}
              </div>

              <div className="field-block function-content-field">
                <div className="field-label-row">
                  <label htmlFor="function-content">函数内容</label>
                  <span className="label-tip">每行一条命令 · 不带前导 / · # 开头是注释</span>
                </div>
                <textarea
                  id="function-content"
                  className="function-code-input"
                  value={active.content}
                  onChange={(event) => updateFunction(active.id, { content: event.target.value })}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={'# 加载时执行的示例\nsay 欢迎来到服务器！\n\n# 宏函数示例\n$say 你好，$(name)'}
                />
                <p className="field-hint">多行命令可在行末用 <code>\\</code> 接续；宏行以 <code>$</code> 开头，用 <code>$(名称)</code> 取参数。</p>
                <IssueList issues={activeIssues} />
              </div>

              <div className="function-output">
                <div><span>保存位置</span><code>{path}</code></div>
                <div><span>load 标签</span><code>{loadIds.length > 0 ? loadIds.join(', ') : '未启用'}</code></div>
                <div><span>tick 标签</span><code>{tickIds.length > 0 ? tickIds.join(', ') : '未启用'}</code></div>
              </div>
            </>
          )}
        </section>
      </div>

      <section id="function-guide" className="panel function-guide-panel">
        <div className="settings-section-head">
          <span className="step-number">03</span>
          <div><h2>函数文件规则</h2><p>来自 Minecraft Wiki 的编写约定，软件会在导出前逐行校验。</p></div>
        </div>
        <div className="function-guide-grid">
          <div><strong>命令不加前导斜杠</strong><p>聊天栏写 <code>/say hi</code>，函数文件里要写 <code>say hi</code>；带 <code>/</code> 会使整个函数解析失败。</p></div>
          <div><strong>注释与续行</strong><p><code>#</code> 开头是注释；一条命令拆成多行时，每行末尾（包括空行）都要用 <code>\</code> 接续。</p></div>
          <div><strong>宏函数</strong><p><code>$</code> 开头的行是宏行，必须包含 <code>$(名称)</code> 参数；参数名只能使用英文字母、数字和下划线。</p></div>
          <div><strong>目录随版本切换</strong><p>Java 1.21 起使用 <code>data/&lt;命名空间&gt;/function/</code> 与 <code>tags/function/</code>；旧版本使用复数 <code>functions</code>。</p></div>
        </div>
      </section>
    </div>
  )
}
