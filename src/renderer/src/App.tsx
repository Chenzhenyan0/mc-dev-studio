import { useMemo, useState } from 'react'
import { compile, sample, type Draft } from '../../core/recipe'
import { latest, versions } from '../../core/versions'
import ItemInput from './ItemInput'
import './styles.css'

const empty = () => sample()

export default function App() {
  const [draft, setDraft] = useState<Draft>(empty)
  const [version, setVersion] = useState(latest)
  const [msg, setMsg] = useState<{ kind:'ok'|'bad', text:string } | null>(null)
  const [imported, setImported] = useState<{ path:string, format:number, candidates:string[], fileCount:number } | null>(null)
  const { json, errors } = useMemo(() => compile(draft, version), [draft, version])
  const set = (patch: Partial<Draft>) => setDraft(d => ({ ...d, ...patch }))
  const setSlot = (i: number, value: string) => setDraft(d => {
    const slots = [...d.slots]; slots[i] = value.trim(); return { ...d, slots }
  })
  const text = json ? JSON.stringify(json, null, 2) : ''
  const suggestedName = `${draft.namespace || 'datapack'}-pack`

  async function exportFolder() {
    if (!json) return
    setMsg(null)
    const res = await window.studio.exportFolder({
      version, description: `${draft.namespace} 数据包`, recipes:[draft], suggestedName
    })
    if (res.canceled) return
    if (res.ok) setMsg({ kind:'ok', text:`已导出 ${res.count} 个文件到 ${res.path}` })
    else setMsg({ kind:'bad', text:`导出失败：${res.error}` })
  }

  async function importPack() {
    setMsg(null)
    const res = await window.studio.importOpen()
    if (res.canceled) return
    if (!res.ok) { setMsg({ kind:'bad', text:res.error || '导入失败' }); return }
    const candidates = res.candidates || []
    if (candidates.length) setVersion(candidates[candidates.length - 1])
    const recipes = (res.recipes || []) as Draft[]
    if (recipes[0]) setDraft(recipes[0])
    setImported({ path:res.path!, format:res.meta!.pack_format, candidates, fileCount:res.fileCount! })
    setMsg({ kind:'ok', text:`已读取数据包：${res.fileCount} 个文件，识别到 ${recipes.length} 个可编辑配方。` })
  }

  async function saveAs() {
    if (!json) return
    setMsg(null)
    const res = await window.studio.saveAs({
      version, description: `${draft.namespace} 数据包`, recipes:[draft], suggestedName
    })
    if (res.canceled) return
    if (res.ok) setMsg({ kind:'ok', text:`已另存 ${res.count} 个文件到 ${res.path}` })
    else setMsg({ kind:'bad', text:`另存失败：${res.error}` })
  }

  return (
    <div className="app">
      <header className="bar">
        <span className="brand">MC Dev Studio</span>
        <span className="sub">Java 版 · 离线数据包工作台</span>
        <button className="ghost" onClick={importPack}>导入数据包</button>
        <label className="ver">
          游戏版本
          <select value={version} onChange={e => setVersion(e.target.value)}>
            {versions.map(v => <option key={v.id} value={v.id}>{v.id}（数据包 {v.format}）</option>)}
          </select>
        </label>
      </header>

      <main className="grid">
        <section className="card">
          <h2>配方</h2>
          <label className="field">命名空间
            <input value={draft.namespace} onChange={e => set({ namespace: e.target.value })} placeholder="workshop" />
          </label>
          <label className="field">配方名（可含子目录）
            <input value={draft.name} onChange={e => set({ name: e.target.value })} placeholder="tools/spare" />
          </label>
          <label className="field">类型
            <select value={draft.kind} onChange={e => set({ kind: e.target.value as Draft['kind'] })}>
              <option value="shapeless">无序合成</option>
              <option value="shaped">有序合成（3×3 工作台）</option>
            </select>
          </label>

          <h3>{draft.kind === 'shaped' ? '工作台 3×3（位置影响结果）' : '材料（无序，顺序不影响结果）'}</h3>
          <div className="slots">
            {draft.slots.map((s, i) => (
              <ItemInput key={i} value={s} version={version} placeholder={`#${i + 1}`}
                title={`第 ${i + 1} 格`} onChange={v => setSlot(i, v)} />
            ))}
          </div>

          <div className="row">
            <label className="field grow">产物物品 ID
              <ItemInput value={draft.result} version={version} placeholder="golden_apple"
                onChange={v => set({ result: v })} />
            </label>
            <label className="field narrow">数量
              <input type="number" min={1} value={draft.count}
                onChange={e => set({ count: Number(e.target.value) })} />
            </label>
          </div>
          <p className="hint">物品 ID 可省略 <code>minecraft:</code> 前缀；留空表示该格不放物品。</p>
        </section>

        <section className="card">
          <h2>JSON 预览</h2>
          {errors.length > 0 && (
            <ul className="errors" role="alert">
              {errors.map(e => <li key={e}>{e}</li>)}
            </ul>
          )}
          <pre className="json" aria-live="polite">{text || '// 修正左侧错误后显示可导出的 JSON'}</pre>
          <p className="hint">输出路径：<code>data/{draft.namespace}/recipe/{draft.name}.json</code></p>
          <div className="actions">
            <button className="primary" disabled={!json} onClick={exportFolder}>导出数据包文件夹</button>
            <button className="ghost" disabled={!json} onClick={saveAs}>另存到…</button>
          </div>
          {imported && (
            <p className="hint">
              已导入：<code>{imported.path}</code>（数据包格式 {imported.format}，共 {imported.fileCount} 个文件）
              {imported.candidates.length > 1 && <>，该格式号对应多个版本：{imported.candidates.join('、')}</>}
            </p>
          )}
          {msg && <p className={msg.kind === 'ok' ? 'ok' : 'bad'}>{msg.text}</p>}
        </section>
      </main>

      <footer className="foot">
        <span className={errors.length ? 'bad' : 'ok'}>
          {errors.length ? `● ${errors.length} 个问题待修正` : '● 校验通过，可导出'}
        </span>
        <span>数据包格式 {versions.find(v => v.id === version)?.format}</span>
      </footer>
    </div>
  )
}
