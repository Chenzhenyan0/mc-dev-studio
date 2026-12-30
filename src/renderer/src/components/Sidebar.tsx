import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Folder,
  LayoutGrid,
  List,
  Plus,
  Puzzle,
  Settings,
  Terminal,
  WifiOff
} from 'lucide-react'
import ItemGlyph from './ItemGlyph'
import appIcon from '../assets/app-icon.png'
import { PLANNED_EXTENSIONS } from '../../../shared/extensions/registry'
import { useStudio, type View } from '../store'
import { packFormatLabelOf } from '../../../shared/minecraft/versions'
import type { ProjectValidation } from '../../../shared/domain/types'

const NAV: Array<{ id: View; label: string; icon: typeof LayoutGrid }> = [
  { id: 'recipes', label: '配方工作台', icon: LayoutGrid },
  { id: 'functions', label: '函数与标签', icon: Terminal },
  { id: 'namespaces', label: '命名空间', icon: Folder },
  { id: 'settings', label: '数据包设置', icon: Settings },
  { id: 'extensions', label: '扩展工坊', icon: Puzzle }
]

export default function Sidebar({ validation }: { validation: ProjectValidation }) {
  const project = useStudio((state) => state.project)
  const view = useStudio((state) => state.view)
  const activeRecipeId = useStudio((state) => state.activeRecipeId)
  const setView = useStudio((state) => state.setView)
  const selectRecipe = useStudio((state) => state.selectRecipe)
  const addRecipe = useStudio((state) => state.addRecipe)

  const goTo = (target: View) => {
    if (target === 'recipes' && project.recipes.length > 0 && !project.recipes.some((recipe) => recipe.id === activeRecipeId)) {
      selectRecipe(project.recipes[0].id)
      return
    }
    setView(target)
  }

  const counts: Record<View, string | null> = {
    recipes: String(project.recipes.length),
    functions: String((project.functions ?? []).length),
    namespaces: String(project.namespaces.length),
    settings: null,
    extensions: `${PLANNED_EXTENSIONS.length} 项规划`
  }

  return (
    <aside className="sidebar">
      <button type="button" className="project-card" onClick={() => setView('settings')} title="打开数据包设置">
        <span className="project-emblem"><img src={appIcon} alt="" /></span>
        <span className="project-card-body">
          <span className="eyebrow">当前数据包</span>
          <strong>{project.name || '未命名数据包'}</strong>
          <span className="project-badges">
            <span>Java {project.version || '未选择'}</span>
            <span>格式 {packFormatLabelOf(project.version)}</span>
          </span>
        </span>
        <ChevronRight size={16} className="project-card-arrow" />
      </button>

      <nav className="side-nav" aria-label="工作区导航">
        {NAV.map((item) => {
          const Icon = item.icon
          const active = view === item.id
          return (
            <button type="button" key={item.id} className={`nav-item ${active ? 'active' : ''}`} onClick={() => goTo(item.id)} aria-current={active ? 'page' : undefined}>
              <Icon size={17} />
              <span>{item.label}</span>
              {counts[item.id] && <span className={`nav-count ${item.id === 'extensions' ? 'soft' : ''}`}>{counts[item.id]}</span>}
            </button>
          )
        })}
      </nav>

      <div className="side-divider" />

      <div className="recipe-list-head">
        <div>
          <span className="eyebrow">配方列表</span>
          <span className="recipe-count">{project.recipes.length} 个配方</span>
        </div>
        <button type="button" className="add-recipe-btn" onClick={() => addRecipe('shaped')} title="新建配方" aria-label="新建配方">
          <Plus size={17} />
        </button>
      </div>

      <div className="recipe-list" role="list">
        {project.recipes.length === 0 ? (
          <div className="recipe-list-empty">
            <span className="empty-orbit"><Plus size={16} /></span>
            <p>还没有配方</p>
            <button type="button" onClick={() => addRecipe('shaped')}>新建第一个配方</button>
          </div>
        ) : project.recipes.map((recipe) => {
          const active = view === 'recipes' && recipe.id === activeRecipeId
          const hasError = (validation.recipeIssues[recipe.id] ?? []).some((issue) => issue.severity === 'error')
          const hasWarning = !hasError && (validation.recipeIssues[recipe.id] ?? []).some((issue) => issue.severity === 'warning')
          return (
            <button
              type="button"
              role="listitem"
              key={recipe.id}
              className={`recipe-item ${active ? 'active' : ''}`}
              onClick={() => selectRecipe(recipe.id)}
              title={`${recipe.namespace}:${recipe.name || '未命名'}`}
            >
              <span className={`recipe-kind ${recipe.kind}`}>
                {recipe.kind === 'shaped' ? <LayoutGrid size={15} /> : <List size={15} />}
              </span>
              <span className="recipe-item-text">
                <strong>{recipe.name || '未命名配方'}</strong>
                <span>{recipe.namespace} · {recipe.kind === 'shaped' ? '有序合成' : '无序合成'}</span>
              </span>
              {hasError ? <AlertCircle size={15} className="status-icon error" aria-label="有错误" />
                : hasWarning ? <AlertCircle size={15} className="status-icon warn" aria-label="有提醒" />
                  : <CheckCircle2 size={15} className="status-icon ok" aria-label="校验通过" />}
            </button>
          )
        })}
      </div>

      <div className="sidebar-foot">
        <span className="offline-icon"><WifiOff size={15} /></span>
        <span>
          <strong>完全离线可用</strong>
          <small>配方与项目只保存在这台电脑</small>
        </span>
      </div>
    </aside>
  )
}
