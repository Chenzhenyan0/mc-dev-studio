import { AlertCircle, Bot, KeyRound, LoaderCircle, MessageSquarePlus, RefreshCw, Send, ShieldCheck, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { validateProject } from '../../../shared/domain/project'
import { validateModProject } from '../../../shared/modules/modproject'
import { validatePluginProject } from '../../../shared/modules/pluginproject'
import { validateResourcePack } from '../../../shared/modules/resourcepack'
import { useAi } from '../aiStore'
import { useStudio, type ModuleKind } from '../store'
import LucianModelPicker from './LucianModelPicker'
import LucianSwitch from './LucianSwitch'

type ContextModule = 'datapack' | 'resourcepack' | 'plugin' | 'mod'

const CONTEXT_LABELS: Record<ContextModule, string> = {
  datapack: '数据包工作台',
  resourcepack: '资源包工作台',
  plugin: '服务端插件',
  mod: '模组工程'
}

const DEFAULT_BASE_URL = 'https://api.deepseek.com/v1'
const DEFAULT_MODEL = 'deepseek-chat'

function buildContext(module: ContextModule): string {
  const state = useStudio.getState()
  let context: Record<string, unknown>
  if (module === 'datapack') {
    const imported = state.project.imported
    context = {
      module: 'datapack',
      project: {
        ...state.project,
        imported: imported ? { sourceName: imported.sourceName, fileCount: Object.keys(imported.files).length, skipped: imported.skipped } : undefined
      },
      validation: validateProject(state.project).issues.map((issue) => ({ severity: issue.severity, path: issue.path, message: issue.message }))
    }
  } else if (module === 'resourcepack') {
    context = {
      module: 'resourcepack',
      project: {
        ...state.resourceProject,
        overrides: state.resourceProject.overrides.map((override) => ({
          itemId: override.itemId,
          textureName: override.textureName,
          width: override.image.width,
          height: override.image.height,
          fileName: override.image.fileName
        })),
        icon: state.resourceProject.icon ? { width: state.resourceProject.icon.width, height: state.resourceProject.icon.height } : undefined
      },
      validation: validateResourcePack(state.resourceProject)
    }
  } else if (module === 'plugin') {
    context = { module: 'plugin', project: state.pluginProject, validation: validatePluginProject(state.pluginProject) }
  } else {
    context = { module: 'mod', project: state.modProject, validation: validateModProject(state.modProject) }
  }
  return JSON.stringify(context, null, 2).slice(0, 30000)
}

export default function AIAssistantWorkspace() {
  const config = useAi((state) => state.config)
  const configLoading = useAi((state) => state.configLoading)
  const sending = useAi((state) => state.sending)
  const messages = useAi((state) => state.messages)
  const loadConfig = useAi((state) => state.loadConfig)
  const saveConfig = useAi((state) => state.saveConfig)
  const clearKey = useAi((state) => state.clearKey)
  const testConnection = useAi((state) => state.testConnection)
  const send = useAi((state) => state.send)
  const newConversation = useAi((state) => state.newConversation)
  const toast = useStudio((state) => state.toast)
  const currentModule = useStudio((state) => state.module)
  const [contextModule, setContextModule] = useState<ContextModule>(currentModule === 'assistant' || currentModule === 'extensions' ? 'datapack' : currentModule)
  const [useContext, setUseContext] = useState(true)
  const [baseUrl, setBaseUrl] = useState(DEFAULT_BASE_URL)
  const [model, setModel] = useState(DEFAULT_MODEL)
  const [apiKey, setApiKey] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)
  const [modelOptions, setModelOptions] = useState<string[]>([])
  const [modelsLoading, setModelsLoading] = useState(false)
  const [modelError, setModelError] = useState<string | null>(null)
  const [modelPickerOpen, setModelPickerOpen] = useState(false)
  const [input, setInput] = useState('')
  const [savingConfig, setSavingConfig] = useState(false)

  useEffect(() => { void loadConfig() }, [loadConfig])
  useEffect(() => {
    if (!config) return
    setBaseUrl(config.baseUrl || DEFAULT_BASE_URL)
    setModel(config.model || DEFAULT_MODEL)
  }, [config])

  const configured = Boolean(config?.hasKey && config.baseUrl && config.model)
  const contextPreview = useMemo(() => buildContext(contextModule), [contextModule, messages.length])

  async function fetchModels(openPicker = true) {
    setModelsLoading(true)
    setModelError(null)
    try {
      const result = await window.studio.aiListModels({ baseUrl: baseUrl.trim(), apiKey: apiKey.trim() || undefined })
      if (!result.ok) {
        setModelError(result.error ?? '无法获取模型列表。')
        return
      }
      setModelOptions(result.models)
      if (!model.trim() && result.models.length > 0) setModel(result.models[0])
      if (openPicker) setModelPickerOpen(true)
      toast('success', `已获取 ${result.models.length} 个模型`, result.models.slice(0, 5).join('、') + (result.models.length > 5 ? '…' : ''))
    } catch (error) {
      setModelError(error instanceof Error ? error.message : '无法获取模型列表。')
    } finally {
      setModelsLoading(false)
    }
  }

  async function submitConfig(testAfter: boolean) {
    setFormError(null)
    if (!config?.hasKey && !apiKey.trim()) {
      setFormError('请输入 API Key；密钥只会发送到主进程并用 Windows 加密存储。')
      return
    }
    setSavingConfig(true)
    try {
      const saved = await saveConfig({ baseUrl: baseUrl.trim(), model: model.trim(), apiKey: apiKey.trim() || undefined })
      if (!saved.ok) {
        setFormError(saved.error ?? '保存失败')
        return
      }
      setApiKey('')
      setModelPickerOpen(false)
      toast('success', 'AI 配置已保存', 'API Key 不会回显，也不会传入渲染进程。')
      void fetchModels(false)
      if (testAfter) {
        setTesting(true)
        const result = await testConnection()
        setTesting(false)
        if (result.ok) toast('success', 'AI 连接成功', result.reply ? `模型回复：${result.reply.slice(0, 80)}` : undefined)
        else toast('error', 'AI 连接失败', result.error)
      }
    } finally {
      setSavingConfig(false)
    }
  }

  async function sendPrompt(prompt = input) {
    const content = prompt.trim()
    if (!content || sending || !configured) return
    setInput('')
    await send(content, useContext ? contextPreview : undefined)
  }

  function handleComposerKey(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void sendPrompt()
    }
  }

  return (
    <div className="ai-workspace">
      <section className="ai-chat-panel">
        <div className="ai-chat-head">
          <div className="ai-title">
            <span className="ai-orb"><Sparkles size={20} /></span>
            <div>
              <h1>AI 辅助开发</h1>
              <p>把当前工作台的配置和校验问题交给你的 OpenAI 兼容模型，获取中文开发建议。</p>
            </div>
          </div>
          <div className="ai-head-actions">
            <span className={`ai-status ${configured ? 'ready' : 'missing'}`}><i />{configured ? '已配置模型' : '尚未配置'}</span>
            <button type="button" className="soft-btn" onClick={newConversation} disabled={messages.length === 0}><MessageSquarePlus size={14} />新对话</button>
          </div>
        </div>

        <div className="ai-context-bar">
          <LucianSwitch checked={useContext} onChange={setUseContext} label="附带当前项目上下文" />
          <select disabled={!useContext} value={contextModule} onChange={(event) => setContextModule(event.target.value as ContextModule)} aria-label="选择上下文工作台">
            {(Object.keys(CONTEXT_LABELS) as ContextModule[]).map((key) => <option key={key} value={key}>{CONTEXT_LABELS[key]}</option>)}
          </select>
          <span className="ai-context-size">{useContext ? `约 ${Math.ceil(contextPreview.length / 4)} tokens` : '不附带项目'}</span>
        </div>

        <div className="ai-messages" aria-live="polite">
          {messages.length === 0 ? (
            <div className="ai-empty">
              <span className="ai-empty-orb"><Bot size={29} /></span>
              <h2>{configured ? '从当前工程开始提问' : '先配置你的 AI 服务'}</h2>
              <p>{configured ? '我会读取你勾选的工作台文本配置，但不会看到 API Key，也不会直接改写文件。' : '在右侧填写 Base URL、模型和 API Key。支持 OpenAI 兼容的 /chat/completions 接口。'}</p>
              {configured ? <div className="ai-suggestions">
                <button type="button" onClick={() => void sendPrompt('请检查当前项目，指出最可能出错的地方，并按优先级给出修正步骤。')}>检查当前项目</button>
                <button type="button" onClick={() => void sendPrompt('请根据当前校验错误，逐条解释原因和修复方法。')}>解释校验错误</button>
                <button type="button" onClick={() => void sendPrompt('请给我一个下一步可运行的开发切片建议，不要泛泛而谈。')}>下一步开发建议</button>
              </div> : (
                <button type="button" className="btn btn-primary" onClick={() => document.getElementById('ai-base-url')?.focus()}>配置连接</button>
              )}
            </div>
          ) : messages.map((message) => (
            <article key={message.id} className={`ai-message ${message.role}`}>
              <span className="ai-message-role">{message.role === 'user' ? '你' : message.role === 'assistant' ? 'AI 助手' : '错误'}</span>
              <div className="ai-message-body">{message.content}</div>
              {message.usage?.totalTokens !== undefined && <span className="ai-usage">tokens {message.usage.totalTokens}</span>}
            </article>
          ))}
          {sending && <div className="ai-thinking"><LoaderCircle size={16} className="spin" />正在请求模型…</div>}
        </div>

        <div className="ai-composer">
          <textarea
            aria-label="发送给 AI 助手的消息"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleComposerKey}
            placeholder={configured ? '描述你遇到的问题，Enter 发送，Shift+Enter 换行…' : '请先在右侧配置并保存 AI 服务'}
            disabled={!configured || sending}
            rows={3}
          />
          <button type="button" className="btn btn-primary" onClick={() => void sendPrompt()} disabled={!configured || sending || !input.trim()}><Send size={16} />发送</button>
        </div>
        <div className="ai-chat-foot"><ShieldCheck size={13} /><span>上下文只包含当前工作台的文本配置和校验信息；不包含 API Key、图片二进制或本机路径。</span></div>
      </section>

      <aside className="ai-settings-panel">
        <div className="ai-settings-head"><h2>AI 服务配置</h2><p>兼容 OpenAI Chat Completions 协议。Base URL 可填到 <code>/v1</code>，也可填完整 <code>/chat/completions</code> 地址。</p></div>
        {configLoading ? (
          <div className="ai-config-loading"><LoaderCircle size={17} className="spin" />正在读取配置…</div>
        ) : (
          <div className="ai-config-form">
            <div className="field-block">
              <label htmlFor="ai-base-url">Base URL</label>
              <input id="ai-base-url" className={`plain-input ${formError ? 'invalid' : ''}`} value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder={DEFAULT_BASE_URL} spellCheck={false} autoComplete="off" />
              <p className="field-hint">例如 <code>https://api.openai.com/v1</code>、<code>https://api.deepseek.com/v1</code> 或本地兼容服务。</p>
            </div>
            <div className="field-block">
              <div className="field-label-row">
                <label htmlFor="ai-model">模型名称</label>
                <button type="button" className="model-fetch-btn" onClick={() => void fetchModels(true)} disabled={modelsLoading || (!apiKey.trim() && !config?.hasKey)}>
                  <RefreshCw size={12} className={modelsLoading ? 'spin' : undefined} />{modelsLoading ? '获取中…' : '获取模型列表'}
                </button>
              </div>
              <div className="model-field-row">
                <input id="ai-model" className="plain-input" value={model} onChange={(event) => setModel(event.target.value)} placeholder={DEFAULT_MODEL} spellCheck={false} autoComplete="off" />
                {modelOptions.length > 0 && <button type="button" className="soft-btn model-select-btn" onClick={() => setModelPickerOpen((open) => !open)}>{modelPickerOpen ? '收起模型' : '选择模型'}</button>}
              </div>
              {modelPickerOpen && <LucianModelPicker models={modelOptions} value={model} onChange={(next) => { setModel(next); setModelPickerOpen(false) }} onClose={() => setModelPickerOpen(false)} />}
              {modelOptions.length > 0 && <p className="field-hint">已从服务端获取 {modelOptions.length} 个模型，可用“选择模型”搜索或直接输入模型 ID。</p>}
              {modelError && <p className="field-error" role="alert"><AlertCircle size={14} /><span>{modelError}</span></p>}
            </div>
            <div className="field-block">
              <label htmlFor="ai-api-key"><KeyRound size={13} />API Key</label>
              <input id="ai-api-key" className="plain-input" type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={config?.hasKey ? '已保存，留空表示不修改' : '输入 API Key'} autoComplete="new-password" />
              <p className="field-hint">{config?.hasKey ? (config.keyStorage === 'dpapi' ? '已用 Windows 数据保护加密保存；不会回显。' : '仅保存在本次应用会话中。') : '密钥只提交给主进程保存，不会进入渲染进程的网络请求。'}</p>
            </div>
            {formError && <p className="field-error" role="alert"><AlertCircle size={14} /><span>{formError}</span></p>}
            {config?.hasKey && config.keyStorage === 'memory' && <p className="field-warning"><AlertCircle size={14} /><span>当前系统无法使用安全加密存储，API Key 仅本次会话有效。</span></p>}
            <div className="ai-config-actions">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => void submitConfig(false)} disabled={savingConfig}><KeyRound size={14} />{config?.hasKey ? '保存连接设置' : '保存配置'}</button>
              <button type="button" className="btn btn-primary btn-small" onClick={() => void submitConfig(true)} disabled={savingConfig || testing || (!config?.hasKey && !apiKey.trim())}>{testing ? <LoaderCircle size={14} className="spin" /> : <RefreshCw size={14} />}{testing ? '测试中…' : '保存并测试'}</button>
            </div>
            {config?.hasKey && <button type="button" className="ai-clear-key" onClick={() => void clearKey().then(() => toast('info', 'API Key 已清除'))}><Trash2 size={13} />清除本机 API Key</button>}
            <div className="ai-security-note"><ShieldCheck size={16} /><span><strong>凭据边界：</strong>API Key 由主进程使用 Electron <code>safeStorage</code>（Windows DPAPI）加密后保存；渲染进程只能看到“是否已配置”，不能读取明文，也不会把密钥写进项目文件或导出工程。</span></div>
          </div>
        )}
      </aside>
    </div>
  )
}
