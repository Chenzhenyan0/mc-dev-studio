export interface AiMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface AiRequestConfig {
  baseUrl: string
  apiKey: string
  model: string
}

export interface AiUsage {
  promptTokens?: number
  completionTokens?: number
  totalTokens?: number
}

export interface AiCompletion {
  reply: string
  model?: string
  usage?: AiUsage
}

export function validateAiBaseUrl(raw: string): string | null {
  const value = raw.trim()
  if (!value) return '请填写 Base URL，例如 https://api.deepseek.com/v1。'
  let url: URL
  try { url = new URL(value) } catch { return 'Base URL 不是合法的 URL。' }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'Base URL 只支持 http:// 或 https://。'
  if (url.username || url.password) return 'Base URL 不能包含用户名或密码。'
  if (url.hash) return 'Base URL 不能包含 # 片段。'
  if (value.includes(' ')) return 'Base URL 不能包含空格。'
  return null
}

export function validateAiModel(raw: string): string | null {
  const value = raw.trim()
  if (!value) return '请填写模型名称，例如 deepseek-chat 或 gpt-4o-mini。'
  if (value.length > 160) return '模型名称不能超过 160 个字符。'
  if (/[\u0000-\u001f]/.test(value)) return '模型名称不能包含控制字符。'
  return null
}

/** Accept a base URL ending in /v1, or a complete /chat/completions endpoint. */
export function chatCompletionEndpoint(baseUrl: string): string {
  const value = baseUrl.trim().replace(/\/+$/, '')
  if (/\/chat\/completions$/i.test(value)) return value
  if (/\/v1$/i.test(value)) return `${value}/chat/completions`
  return `${value}/v1/chat/completions`
}

/** Derive the OpenAI-compatible models endpoint from a base URL or chat endpoint. */
export function modelsEndpoint(baseUrl: string): string {
  const value = baseUrl.trim().replace(/\/+$/, '').replace(/\/chat\/completions$/i, '')
  if (/\/v1$/i.test(value)) return `${value}/models`
  return `${value}/v1/models`
}

/** Fetch the model IDs exposed by an OpenAI-compatible API. */
export async function requestAiModels(
  config: Pick<AiRequestConfig, 'baseUrl' | 'apiKey'>,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 30000
): Promise<string[]> {
  const baseError = validateAiBaseUrl(config.baseUrl)
  if (baseError) throw new Error(baseError)
  if (!config.apiKey.trim()) throw new Error('尚未配置 API Key。')
  let response: Response
  try {
    response = await fetchImpl(modelsEndpoint(config.baseUrl), {
      headers: { Accept: 'application/json', Authorization: `Bearer ${config.apiKey.trim()}` },
      signal: AbortSignal.timeout(timeoutMs)
    })
  } catch (error) {
    const name = error instanceof Error ? error.name : ''
    if (name === 'TimeoutError' || name === 'AbortError') throw new Error('获取模型列表超时。')
    throw new Error(`无法获取模型列表：${error instanceof Error ? error.message : '网络错误'}`)
  }
  const text = await response.text()
  let payload: any = null
  try { payload = JSON.parse(text) } catch { /* keep raw */ }
  if (!response.ok) {
    const detail = payload?.error?.message ?? payload?.message ?? text.slice(0, 400)
    throw new Error(`模型列表接口返回 HTTP ${response.status}：${detail || '未知错误'}`)
  }
  const candidates = Array.isArray(payload) ? payload : payload?.data ?? payload?.models
  if (!Array.isArray(candidates)) throw new Error('模型列表响应格式无法识别。')
  const models = [...new Set(candidates.map((item) => {
    if (typeof item === 'string') return item
    return item && typeof item.id === 'string' ? item.id : item && typeof item.name === 'string' ? item.name : ''
  }).filter((item) => typeof item === 'string' && item.length > 0))]
  if (models.length === 0) throw new Error('模型列表为空。')
  return models.sort((a, b) => a.localeCompare(b, 'en')).slice(0, 500)
}

export function sanitizeAiMessages(messages: AiMessage[]): AiMessage[] {
  const out: AiMessage[] = []
  let total = 0
  for (const message of messages) {
    if (!message || (message.role !== 'system' && message.role !== 'user' && message.role !== 'assistant')) throw new Error('消息角色不合法。')
    if (typeof message.content !== 'string') throw new Error('消息内容不合法。')
    const content = message.content.trim()
    if (!content) continue
    if (content.length > 20000) throw new Error('单条消息不能超过 20,000 个字符。')
    total += content.length
    if (total > 120000) throw new Error('对话内容过长，请新建对话。')
    out.push({ role: message.role, content })
  }
  if (out.length === 0) throw new Error('请输入要发送给 AI 的内容。')
  return out
}

function textFromContent(content: unknown): string {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content.map((part) => {
      if (typeof part === 'string') return part
      if (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string') return (part as { text: string }).text
      return ''
    }).join('')
  }
  return ''
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504])

function retryDelayMs(response: Response, attempt: number): number {
  const header = response.headers.get('retry-after')
  const seconds = header === null ? Number.NaN : Number(header)
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 15000)
  return Math.min(1000 * 2 ** attempt, 8000)
}

export async function requestAiCompletion(
  config: AiRequestConfig,
  messages: AiMessage[],
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 120000,
  retryCount = 3
): Promise<AiCompletion> {
  const baseError = validateAiBaseUrl(config.baseUrl)
  if (baseError) throw new Error(baseError)
  const modelError = validateAiModel(config.model)
  if (modelError) throw new Error(modelError)
  if (!config.apiKey.trim()) throw new Error('尚未配置 API Key。')
  const cleanMessages = sanitizeAiMessages(messages)
  let response: Response
  for (let attempt = 0; ; attempt += 1) {
    try {
      response = await fetchImpl(chatCompletionEndpoint(config.baseUrl), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${config.apiKey.trim()}`
        },
        body: JSON.stringify({ model: config.model.trim(), messages: cleanMessages, stream: false }),
        signal: AbortSignal.timeout(timeoutMs)
      })
    } catch (error) {
      const name = error instanceof Error ? error.name : ''
      if (name === 'TimeoutError' || name === 'AbortError') throw new Error('AI 请求超时，请检查 Base URL、网络或稍后重试。')
      throw new Error(`无法连接 AI 服务：${error instanceof Error ? error.message : '网络错误'}`)
    }
    if (!response.ok && RETRYABLE_STATUS.has(response.status) && attempt < retryCount) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs(response, attempt)))
      continue
    }
    break
  }
  const responseText = await response.text()
  let payload: any = null
  try { payload = JSON.parse(responseText) } catch { /* keep raw */ }
  if (!response.ok) {
    const detail = payload?.error?.message ?? payload?.message ?? responseText.slice(0, 500)
    if (response.status === 429) {
      throw new Error(`AI 服务容量已满（HTTP 429）：${detail || 'provider capacity is exhausted'}。这是共享/免费端点的临时容量限制，已自动重试 ${retryCount} 次，请稍后再试或选择其他模型。`)
    }
    throw new Error(`AI 服务返回 HTTP ${response.status}：${detail || '未知错误'}`)
  }
  if (!payload || typeof payload !== 'object') throw new Error('AI 服务返回了无法解析的响应。')
  const choice = Array.isArray(payload.choices) ? payload.choices[0] : null
  const reply = textFromContent(choice?.message?.content ?? choice?.text).trim()
  if (!reply) throw new Error('AI 服务没有返回可用文本。')
  const usage = payload.usage && typeof payload.usage === 'object' ? {
    promptTokens: Number.isFinite(payload.usage.prompt_tokens) ? payload.usage.prompt_tokens : undefined,
    completionTokens: Number.isFinite(payload.usage.completion_tokens) ? payload.usage.completion_tokens : undefined,
    totalTokens: Number.isFinite(payload.usage.total_tokens) ? payload.usage.total_tokens : undefined
  } : undefined
  return { reply, model: typeof payload.model === 'string' ? payload.model : undefined, usage }
}
