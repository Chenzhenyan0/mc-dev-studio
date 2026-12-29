import {
  AlertCircle,
  ArrowRight,
  ChevronRight,
  Copy,
  Info,
  LayoutGrid,
  Lightbulb,
  List,
  Minus,
  MousePointerClick,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CATEGORIES,
  RECIPE_KIND_META,
  slotPosition
} from '../../../shared/domain/recipe'
import type { ProjectIssue, RecipeCategory, RecipeDraft, RecipeKind } from '../../../shared/domain/types'
import { validateNamespace } from '../../../shared/domain/paths'
import { recipePathForVersion } from '../../../shared/domain/recipe'
import { countItemsForVersion, getItemInfo, parseItemId, searchItems, type SearchItem } from '../../../shared/minecraft/items'
import { packFormatLabelOf, requireVersion } from '../../../shared/minecraft/versions'
import ItemGlyph from './ItemGlyph'

interface RecipeWorkspaceProps {
  recipe: RecipeDraft
  version: string
  namespaces: string[]
  issues: ProjectIssue[]
  onUpdate: (patch: Partial<RecipeDraft>) => void
  onSlot: (index: number, value: string) => void
  onDuplicate: () => void
  onDelete: () => void
  onManageNamespaces: () => void
}

function Issues({ issues, path }: { issues: ProjectIssue[]; path: string }) {
  const selected = issues.filter((issue) => issue.path === path && (issue.severity === 'error' || issue.severity === 'warning'))
  if (selected.length === 0) return null
  return (
    <>
      {selected.map((issue, index) => (
        <p key={`${issue.code}-${index}`} className={issue.severity === 'error' ? 'field-error' : 'field-warning'} role={issue.severity === 'error' ? 'alert' : 'status'}>
          {issue.severity === 'error' ? <AlertCircle size={14} /> : <Lightbulb size={14} />}
          <span>{issue.message}</span>
        </p>
      ))}
    </>
  )
}

export default function RecipeWorkspace({
  recipe,
  version,
  namespaces,
  issues,
  onUpdate,
  onSlot,
  onDuplicate,
  onDelete,
  onManageNamespaces
}: RecipeWorkspaceProps) {
  const [selected, setSelected] = useState<number | 'result'>(() => {
    const firstFilled = recipe.slots.findIndex(Boolean)
    return firstFilled >= 0 ? firstFilled : 4
  })
  const [query, setQuery] = useState('')
  const profile = requireVersion(version)
  const results = useMemo(() => searchItems(query, version, 32), [query, version])
  const targetValue = selected === 'result' ? recipe.result : recipe.slots[selected]
  const targetInfo = targetValue ? getItemInfo(targetValue, version) : null
  const maxResultStack = recipe.result ? (getItemInfo(recipe.result, version).exists ? getItemInfo(recipe.result, version).maxStack : 99) : 99

  const customId = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q || q.startsWith('#')) return null
    const parsed = parseItemId(q)
    if (!parsed.ok || parsed.namespace === 'minecraft') return null
    if (results.some((item) => item.id === parsed.id)) return null
    return parsed.id
  }, [query, results])

  const recipeErrors = issues.filter((issue) => issue.severity === 'error').length
  const recipeWarnings = issues.filter((issue) => issue.severity === 'warning').length
  const nsOptions = namespaces.includes(recipe.namespace) || validateNamespace(recipe.namespace) ? namespaces : [...namespaces, recipe.namespace]
  const validPathParts = !validateNamespace(recipe.namespace) && recipe.name && !recipe.name.startsWith('/') && !recipe.name.endsWith('/')
  const outputPath = validPathParts ? recipePathForVersion(recipe, version) : '修正命名空间与配方名后显示保存位置'

  function assign(rawId: string) {
    const parsed = parseItemId(rawId)
    if (!parsed.ok) return
    if (selected === 'result') {
      const info = getItemInfo(parsed.id, version)
      const max = info.exists ? info.maxStack : 99
      const nextCount = Math.min(Math.max(1, Number.isFinite(recipe.count) ? recipe.count : 1), max)
      onUpdate({ result: parsed.id, count: nextCount })
      setQuery('')
      return
    }
    const current = selected
    onSlot(current, parsed.id)
    for (let offset = 1; offset <= 9; offset++) {
      const index = (current + offset) % 9
      if (recipe.slots[index] === '' && index !== current) {
        setSelected(index)
        break
      }
    }
    setQuery('')
  }

  function handleSearchKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (results.length > 0) assign(results[0].id)
      else if (customId) assign(customId)
    } else if (event.key === 'Escape') {
      setQuery('')
    }
  }

  function clearTarget() {
    if (selected === 'result') onUpdate({ result: '', count: 1 })
    else onSlot(selected, '')
  }

  function setKind(kind: RecipeKind) {
    if (kind !== recipe.kind) onUpdate({ kind })
  }

  return (
    <div className="workspace-scroll">
      <div className="workspace-head">
        <div className="workspace-title">
          <div className="breadcrumb">
            <span>配方工作台</span>
            <ChevronRight size={13} />
            <span>{recipe.namespace || '未选择命名空间'}</span>
          </div>
          <h1>{recipe.name || '未命名配方'}</h1>
          <p>{RECIPE_KIND_META[recipe.kind].description}</p>
        </div>
        <div className="workspace-head-actions">
          <span className={`health-pill ${recipeErrors > 0 ? 'bad' : recipeWarnings > 0 ? 'warn' : 'good'}`}>
            {recipeErrors > 0 ? <AlertCircle size={14} /> : recipeWarnings > 0 ? <Lightbulb size={14} /> : <Sparkles size={14} />}
            {recipeErrors > 0 ? `待修正 ${recipeErrors} 项` : recipeWarnings > 0 ? `${recipeWarnings} 条提醒` : '校验通过'}
          </span>
          <button type="button" className="soft-btn" onClick={onDuplicate} title="复制当前配方"><Copy size={15} />复制</button>
          <button type="button" className="soft-btn danger" onClick={onDelete} title="删除当前配方"><Trash2 size={15} />删除</button>
        </div>
      </div>

      <section className="panel basic-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">01 · 配方身份</span>
            <h2>基本信息</h2>
          </div>
          <span className="heading-note"><Info size={14} />名称决定 JSON 文件保存在数据包里的位置</span>
        </div>

        <div className="kind-switch" role="radiogroup" aria-label="配方类型">
          {(Object.keys(RECIPE_KIND_META) as RecipeKind[]).map((kind) => {
            const meta = RECIPE_KIND_META[kind]
            const Icon = kind === 'shaped' ? LayoutGrid : List
            const active = recipe.kind === kind
            return (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={active}
                className={`kind-option ${active ? 'active' : ''}`}
                onClick={() => setKind(kind)}
              >
                <span className="kind-option-icon"><Icon size={19} /></span>
                <span className="kind-option-text">
                  <strong>{meta.label}</strong>
                  <small>{kind === 'shaped' ? '摆放位置会影响合成结果' : '只统计材料，不关心位置'}</small>
                </span>
                <span className="radio-dot" aria-hidden="true" />
              </button>
            )
          })}
        </div>

        <div className="form-grid">
          <div className="field-block">
            <div className="field-label-row">
              <label htmlFor="recipe-namespace">命名空间</label>
              <button type="button" className="link-btn" onClick={onManageNamespaces}>管理命名空间</button>
            </div>
            <div className="joined-input">
              <span className="joined-prefix">data/</span>
              <select id="recipe-namespace" value={recipe.namespace} onChange={(event) => onUpdate({ namespace: event.target.value })} aria-invalid={issues.some((issue) => issue.path === 'recipe.namespace' && issue.severity === 'error')}>
                {nsOptions.map((namespace) => <option key={namespace} value={namespace}>{namespace}</option>)}
              </select>
            </div>
            <p className="field-hint">数据包里的内容分组，通常用项目或团队名，例如 <code>workshop</code>。</p>
            <Issues issues={issues} path="recipe.namespace" />
          </div>

          <div className="field-block">
            <div className="field-label-row">
              <label htmlFor="recipe-name">配方名</label>
              <span className="label-tip">可含子目录，例如 <code>tools/spare_pickaxe</code></span>
            </div>
            <div className="joined-input suffix">
              <span className="joined-prefix">{profile.recipeDir}/</span>
              <input id="recipe-name" value={recipe.name} onChange={(event) => onUpdate({ name: event.target.value })} placeholder="my_first_recipe" spellCheck={false} autoComplete="off" aria-invalid={issues.some((issue) => issue.path === 'recipe.name' && issue.severity === 'error')} />
              <span className="joined-suffix">.json</span>
            </div>
            <p className="field-hint">只使用小写英文字母、数字、下划线、短横线和点；可以用斜杠分目录。</p>
            <Issues issues={issues} path="recipe.name" />
          </div>
        </div>

        <div className="path-preview">
          <span>保存位置</span>
          <code>{outputPath}</code>
        </div>

        <details className="advanced-details">
          <summary>配方书与进阶选项<span>可选 · 控制配方在游戏配方书里的分组、分类与解锁提示</span></summary>
          <div className="advanced-grid">
            <div className="field-block">
              <label htmlFor="recipe-category">配方书分类</label>
              <select id="recipe-category" className="plain-select" value={recipe.category} onChange={(event) => onUpdate({ category: event.target.value as RecipeCategory })}>
                {CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label} · {item.description}</option>)}
              </select>
              <Issues issues={issues} path="recipe.category" />
            </div>
            <div className="field-block">
              <label htmlFor="recipe-group">配方书分组</label>
              <input id="recipe-group" className="plain-input" value={recipe.group} onChange={(event) => onUpdate({ group: event.target.value })} placeholder="例如 planks（可留空）" spellCheck={false} autoComplete="off" />
              <p className="field-hint">同组的配方在配方书中会排在一起；它不是产物名称，可自由填写。</p>
              <Issues issues={issues} path="recipe.group" />
            </div>
            <div className="field-block toggle-field">
              <div>
                <label htmlFor="recipe-notify">解锁时弹出提示</label>
                <p className="field-hint">关闭后，玩家首次获得材料时不会弹出这个配方的解锁通知（<code>show_notification: false</code>）。</p>
              </div>
              <button
                id="recipe-notify"
                type="button"
                role="switch"
                aria-checked={recipe.showNotification}
                aria-label="解锁时弹出提示"
                className={`switch ${recipe.showNotification ? 'on' : ''}`}
                onClick={() => onUpdate({ showNotification: !recipe.showNotification })}
              ><span /></button>
            </div>
          </div>
          <Issues issues={issues} path="recipe.show_notification" />
        </details>
      </section>

      <section className="panel workbench-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">02 · {recipe.kind === 'shaped' ? '有序摆放' : '无序材料'}</span>
            <h2>{recipe.kind === 'shaped' ? '合成工作台' : '材料清单'}</h2>
          </div>
          <span className={`type-stamp ${recipe.kind}`}><span />{profile.id} · 格式 {packFormatLabelOf(profile.id)}</span>
        </div>

        <div className="workbench-layout">
          <div className="workbench-left">
            <div className="target-bar">
              <div className="target-current">
                <span className="target-label">{selected === 'result' ? '正在选择产物' : `正在选择 · ${slotPosition(selected)}`}</span>
                <span className="target-value">
                  {targetValue ? (
                    <><ItemGlyph id={targetValue} size={22} /><strong>{targetInfo?.label}</strong><code>{targetInfo?.id}</code></>
                  ) : (
                    <span className="target-empty">这一格还是空的，从右侧物品库点选材料</span>
                  )}
                </span>
              </div>
              <button type="button" className="clear-target-btn" onClick={clearTarget} disabled={!targetValue} title={selected === 'result' ? '清空产物' : '清空当前格子'}>
                <RotateCcw size={14} />{selected === 'result' ? '清空产物' : '清空此格'}
              </button>
            </div>

            <div className={`craft-grid ${recipe.kind}`} role="group" aria-label="3×3 合成工作台">
              {recipe.slots.map((slot, index) => {
                const info = slot ? getItemInfo(slot, version) : null
                const cellIssues = issues.filter((issue) => issue.path === `recipe.slots.${index}`)
                const hasError = cellIssues.some((issue) => issue.severity === 'error')
                const hasWarning = cellIssues.some((issue) => issue.severity === 'warning')
                const active = selected === index
                return (
                  <div key={index} className={`craft-slot-wrap ${active ? 'selected' : ''} ${slot ? 'filled' : ''} ${hasError ? 'invalid' : hasWarning ? 'warned' : ''}`}>
                    <button
                      type="button"
                      className="craft-slot"
                      onClick={() => setSelected(index)}
                      aria-pressed={active}
                      aria-label={`${slotPosition(index)}，${slot ? `已放 ${info?.label}（${slot}）` : '空'}`}
                      title={cellIssues.map((issue) => issue.message).join('\n') || (slot ? `${info?.label}\n${slot}` : `${slotPosition(index)} · 点击选中`) }
                    >
                      {slot ? (
                        <>
                          <ItemGlyph id={slot} size={38} className="slot-glyph" />
                          <span className="slot-caption">{info?.label}</span>
                          <span className="slot-id">{info?.id}</span>
                        </>
                      ) : (
                        <>
                          <span className="slot-index">{index + 1}</span>
                          <Plus size={20} className="slot-plus" />
                        </>
                      )}
                      {hasError && <span className="slot-alert"><AlertCircle size={13} /></span>}
                    </button>
                    {slot && (
                      <button type="button" className="slot-remove" onClick={() => onSlot(index, '')} title={`清空${slotPosition(index)}`} aria-label={`清空${slotPosition(index)}`}><X size={12} /></button>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="grid-legend">
              <span><i className="legend-dot accent" />{recipe.kind === 'shaped' ? '先选格子，再选物品；外圈空行和空列会自动裁掉。' : '不需要考虑位置或顺序；同一种材料放两次就会写两次。'}</span>
            </div>
            <div className="slot-issues">
              {issues.filter((issue) => issue.path === 'recipe.slots' || issue.path.startsWith('recipe.slots.')).map((issue, index) => (
                <p key={`${issue.path}-${index}`} className={issue.severity === 'error' ? 'field-error' : 'field-warning'} role={issue.severity === 'error' ? 'alert' : 'status'}>
                  {issue.severity === 'error' ? <AlertCircle size={14} /> : <Lightbulb size={14} />}<span>{issue.message}</span>
                </p>
              ))}
            </div>
          </div>

          <div className="palette" aria-label="物品库">
            <div className="palette-head">
              <div>
                <span className="eyebrow">离线物品库</span>
                <strong>{selected === 'result' ? '选择合成产物' : '选择合成材料'}</strong>
              </div>
              <span className="palette-count">{countItemsForVersion(version)} 种原版物品</span>
            </div>
            <div className="palette-search">
              <Search size={16} />
              <input
                aria-label="搜索物品"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleSearchKey}
                placeholder="搜索中文名或英文 ID，如 钻石 / diamond"
                spellCheck={false}
                autoComplete="off"
              />
              {query && <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="清空搜索"><X size={13} /></button>}
            </div>
            <div className="palette-caption">
              {query ? (results.length > 0 ? `找到 ${results.length} 个原版物品` : '原版物品表中没有匹配项') : '常用材料 · 输入关键字可搜索全部物品'}
            </div>
            <div className="palette-list" role="listbox" aria-label="物品搜索结果">
              {results.map((item: SearchItem) => (
                <button type="button" role="option" aria-selected={false} key={item.id} className="palette-item" onClick={() => assign(item.id)} title={`放入 ${item.label}（${item.id}） · 最大堆叠 ${item.maxStack}`}>
                  <ItemGlyph id={item.id} size={28} />
                  <span className="palette-item-text"><strong>{item.label}</strong><code>{item.id}</code></span>
                  <span className="stack-badge">×{item.maxStack}</span>
                  <Plus size={15} className="palette-add" />
                </button>
              ))}
              {customId && (
                <button type="button" className="palette-item custom" onClick={() => assign(customId)} title="使用自定义或模组物品 ID">
                  <span className="custom-plus"><Wand2 size={16} /></span>
                  <span className="palette-item-text"><strong>使用自定义物品 ID</strong><code>{customId}</code></span>
                  <span className="custom-tag">模组</span>
                </button>
              )}
              {query && results.length === 0 && !customId && (
                <div className="palette-empty">
                  <Search size={22} />
                  <strong>没有找到匹配的原版物品</strong>
                  <span>试试中文名（钻石）或英文 ID（diamond）。如果是模组物品，请输入 <code>模组ID:物品名</code>，例如 <code>mymod:ruby</code>。</span>
                </div>
              )}
            </div>
            <p className="palette-foot"><Info size={13} />列表只显示当前 Java {profile.id} 存在的原版物品；按 Enter 可选用第一项。</p>
          </div>
        </div>
      </section>

      <section className={`panel result-panel ${selected === 'result' ? 'targeting' : ''}`}>
        <div className="panel-heading">
          <div>
            <span className="section-kicker">03 · 合成产物</span>
            <h2>产出什么？</h2>
          </div>
          <span className="heading-note"><MousePointerClick size={14} />点击产物格，再从右侧物品库挑选产物</span>
        </div>
        <div className="result-layout">
          <button type="button" className={`result-box ${selected === 'result' ? 'selected' : ''} ${issues.some((issue) => issue.path === 'recipe.result' && issue.severity === 'error') ? 'invalid' : ''}`} onClick={() => setSelected('result')} aria-pressed={selected === 'result'} aria-label="选择产物物品">
            {recipe.result ? <ItemGlyph id={recipe.result} size={46} /> : <Plus size={24} />}
            {selected === 'result' && <span className="result-target-dot">正在选择</span>}
          </button>
          <ArrowRight size={20} className="result-arrow" />
          <div className="result-copy">
            <span className="eyebrow">产物物品</span>
            {recipe.result ? (
              <>
                <strong>{getItemInfo(recipe.result, version).label}</strong>
                <code>{getItemInfo(recipe.result, version).id}</code>
              </>
            ) : (
              <span className="result-placeholder">还没有选择产物。点击左边的产物格，然后在物品库里搜索或点选。</span>
            )}
            <Issues issues={issues} path="recipe.result" />
          </div>
          <div className="result-divider" />
          <div className="result-count">
            <label htmlFor="result-count">每次产出数量</label>
            <div className="stepper">
              <button type="button" onClick={() => onUpdate({ count: Math.max(1, Math.floor(recipe.count || 1) - 1) })} disabled={!Number.isFinite(recipe.count) || recipe.count <= 1} aria-label="减少产出数量"><Minus size={15} /></button>
              <input id="result-count" type="number" min={1} max={maxResultStack} step={1} value={Number.isFinite(recipe.count) ? recipe.count : ''} onChange={(event) => { const value = event.target.valueAsNumber; onUpdate({ count: Number.isFinite(value) ? value : 0 }) }} aria-invalid={issues.some((issue) => issue.path === 'recipe.count' && issue.severity === 'error')} />
              <button type="button" onClick={() => onUpdate({ count: Math.min(maxResultStack, Math.floor(recipe.count || 0) + 1) })} disabled={!Number.isFinite(recipe.count) || recipe.count >= maxResultStack} aria-label="增加产出数量"><Plus size={15} /></button>
            </div>
            <span className="count-hint">{recipe.result ? (getItemInfo(recipe.result, version).exists ? `此物品最大堆叠 ${maxResultStack}，一次合成不能超过它。` : '自定义物品无法离线核实堆叠数，按 1–99 校验。') : '选择产物后会自动限制最大数量。'}</span>
            <Issues issues={issues} path="recipe.count" />
          </div>
        </div>
      </section>

      <div className="workspace-tip">
        <span className="tip-icon"><Lightbulb size={16} /></span>
        <p><strong>新手提示：</strong>合成配方不会自动给玩家一本配方书。进游戏后输入 <code>/reload</code>，再执行 <code>/recipe give @s {recipe.namespace}:{recipe.name || '配方名'}</code> 即可解锁；配方名含子目录时要保留完整路径。</p>
      </div>
    </div>
  )
}
