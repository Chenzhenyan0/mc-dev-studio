import { useState } from 'react'
import { AlertCircle, CheckCircle2, ChevronRight, Folder, HardDrive, LayoutGrid, List, Blocks, Plus, Search, Settings, Terminal, X } from 'lucide-react'
import CrystalMark from './CrystalMark'
import { useStudio, type View } from '../store'
import { packFormatLabelOf } from '../../../shared/minecraft/versions'
import type { ProjectValidation } from '../../../shared/domain/types'

const NAV: Array<{ id: View; label: string; icon: typeof LayoutGrid }> = [
  { id: 'recipes', label: '配方工作台', icon: LayoutGrid },
  { id: 'functions', label: '函数与标签', icon: Terminal },
  { id: 'lab', label: '数据模板', icon: Blocks },
  { id: 'namespaces', label: '命名空间', icon: Folder },
  { id: 'settings', label: '数据包设置', icon: Settings }
]

export default function Sidebar({ validation }: { validation: ProjectValidation }) {
  const project = useStudio((state) => state.project)
  const view = useStudio((state) => state.view)
  const activeRecipeId = useStudio((state) => state.activeRecipeId)
  const setView = useStudio((state) => state.setView)
  const selectRecipe = useStudio((state) => state.selectRecipe)
  const addRecipe = useStudio((state) => state.addRecipe)
  const [filter, setFilter] = useState('')
  const term = filter.trim().toLowerCase()
  const recipes = term ? project.recipes.filter((recipe) =>
    `${recipe.namespace}:${recipe.name} ${recipe.result}`.toLowerCase().includes(term)
  ) : project.recipes

  function goTo(target: View) {
    if (target === 'recipes' && project.recipes.length && !project.recipes.some((recipe) => recipe.id === activeRecipeId)) {
      selectRecipe(project.recipes[0].id)
      return
    }
    setView(target)
  }

  function createRecipe() {
    setFilter('')
    addRecipe('shaped')
  }

  const counts: Partial<Record<View, number>> = {
    recipes: project.recipes.length,
    functions: project.functions?.length ?? 0,
    lab: project.lab?.length ?? 0,
    namespaces: project.namespaces.length
  }

  return (
    <aside className="sidebar" aria-label="当前数据包">
      <button type="button" className="project-card" onClick={() => setView('settings')} title="打开数据包设置">
        <CrystalMark size={35} />
        <span className="project-card-body">
          <strong>{project.name || '未命名数据包'}</strong>
          <span className="project-badges">
            <span>Java {project.version || '未选择'}</span>
            <span>格式 {packFormatLabelOf(project.version)}</span>
          </span>
        </span>
        <ChevronRight size={15} className="project-card-arrow" />
      </button>
      <nav className="side-nav" aria-label="工作区导航">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button type="button" key={id} className={`nav-item ${view === id ? 'active' : ''}`}
            onClick={() => goTo(id)} aria-current={view === id ? 'page' : undefined} title={label}>
            <Icon size={17} />
            <span>{label}</span>
            {counts[id] !== undefined && <span className="nav-count">{counts[id]}</span>}
          </button>
        ))}
      </nav>
      <div className="side-divider" />
      <div className="recipe-list-head">
        <div>
          <span className="eyebrow">配方列表</span>
          <span className="recipe-count" aria-live="polite">{term ? `${recipes.length} / ` : ''}{project.recipes.length}</span>
        </div>
        <button type="button" className="add-recipe-btn" onClick={createRecipe} title="新建配方" aria-label="新建配方"><Plus size={16} /></button>
      </div>
      {(project.recipes.length > 0 || filter) && (
        <div className="recipe-filter">
          <Search size={14} />
          <input type="text" value={filter} spellCheck={false} placeholder="筛选配方或产物 ID" aria-label="筛选配方或产物 ID"
            onChange={(event) => setFilter(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'Escape') setFilter('')
              if (event.key === 'Enter' && recipes.length) selectRecipe(recipes[0].id)
            }} />
          {filter && <button type="button" aria-label="清除配方筛选" onClick={() => setFilter('')}><X size={13} /></button>}
        </div>
      )}
      <div className="recipe-list" aria-label="配方列表" role="group">
        {!recipes.length && (
          <div className="recipe-list-empty">
            <p>{term ? '没有匹配的配方' : '还没有配方'}</p>
            <button type="button" onClick={term ? () => setFilter('') : createRecipe}>{term ? '清除筛选' : '新建第一个配方'}</button>
          </div>
        )}
        {recipes.map((recipe) => {
          const active = view === 'recipes' && recipe.id === activeRecipeId
          const issues = validation.recipeIssues[recipe.id] ?? []
          const error = issues.some((issue) => issue.severity === 'error')
          const warning = issues.some((issue) => issue.severity === 'warning')
          return (
            <button type="button" key={recipe.id} className={`recipe-item ${active ? 'active' : ''}`}
              aria-current={active ? 'true' : undefined} onClick={() => selectRecipe(recipe.id)} title={`${recipe.namespace}:${recipe.name || '未命名'}`}>
              <span className={`recipe-kind ${recipe.kind}`}>
                {recipe.kind === 'shaped' ? <LayoutGrid size={15} /> : <List size={15} />}
              </span>
              <span className="recipe-item-text">
                <strong>{recipe.name || '未命名配方'}</strong>
                <span>{recipe.namespace} · {recipe.kind === 'shaped' ? '有序合成' : '无序合成'}</span>
              </span>
              {error || warning ? <AlertCircle size={14} className={`status-icon ${error ? 'error' : 'warn'}`} aria-label={error ? '有错误' : '有提醒'} />
                : <CheckCircle2 size={14} className="status-icon ok" aria-label="校验通过" />}
            </button>
          )
        })}
      </div>
      <div className="sidebar-foot">
        <span className="offline-icon"><HardDrive size={16} /></span>
        <span><strong>数据包编辑完全离线可用</strong><small>按 Ctrl + S 保存项目</small></span>
      </div>
    </aside>
  )
}
