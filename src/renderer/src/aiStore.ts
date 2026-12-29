import { create } from 'zustand'
import type { AiChatMessage, AiPublicConfig } from '../../shared/ipc'

export interface AiMessageView {
  id: string
  role: 'user' | 'assistant' | 'error'
  content: string
  usage?: { promptTokens?: number; completionTokens?: number; totalTokens?: number }
}

interface AiState {
  config: AiPublicConfig | null
  configLoading: boolean
  sending: boolean
  messages: AiMessageView[]
  lastError: string | null
  loadConfig: () => Promise<void>
  saveConfig: (input: { baseUrl: string; model: string; apiKey?: string }) => Promise<{ ok: boolean; error?: string }>
  clearKey: () => Promise<void>
  testConnection: () => Promise<{ ok: boolean; error?: string; reply?: string }>
  send: (content: string, context?: string) => Promise<void>
  newConversation: () => void
}

function uid(): string {
  return `ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export const useAi = create<AiState>()((set, get) => ({
  config: null,
  configLoading: true,
  sending: false,
  messages: [],
  lastError: null,
  loadConfig: async () => {
    set({ configLoading: true })
    try {
      const result = await window.studio.aiGetConfig()
      set({ config: result.ok ? result.config : null, configLoading: false })
    } catch {
      set({ config: null, configLoading: false })
    }
  },
  saveConfig: async (input) => {
    try {
      const result = await window.studio.aiSaveConfig(input)
      if (!result.ok) return { ok: false, error: result.error }
      set({ config: result.config, lastError: null })
      return { ok: true }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '保存 AI 配置失败。' }
    }
  },
  clearKey: async () => {
    try {
      const result = await window.studio.aiClearKey()
      if (result.ok) set({ config: result.config })
    } catch { /* state remains */ }
  },
  testConnection: async () => {
    try {
      const result = await window.studio.aiTest()
      if (!result.ok) {
        set({ lastError: result.error ?? '连接测试失败。' })
        return { ok: false, error: result.error }
      }
      set({ lastError: null })
      return { ok: true, reply: result.reply }
    } catch (error) {
      const message = error instanceof Error ? error.message : '连接测试失败。'
      set({ lastError: message })
      return { ok: false, error: message }
    }
  },
  send: async (content, context) => {
    const text = content.trim()
    if (!text || get().sending) return
    const userMessage: AiMessageView = { id: uid(), role: 'user', content: text }
    set((state) => ({ messages: [...state.messages, userMessage], sending: true, lastError: null }))
    const history: AiChatMessage[] = [...get().messages]
      .filter((message) => message.role === 'user' || message.role === 'assistant')
      .map((message) => ({ role: message.role as 'user' | 'assistant', content: message.content }))
    try {
      const result = await window.studio.aiChat({ messages: history, context })
      if (result.ok) {
        set((state) => ({ messages: [...state.messages, { id: uid(), role: 'assistant', content: result.reply, usage: result.usage }], sending: false }))
      } else {
        const error = result.error ?? 'AI 请求失败。'
        set((state) => ({ messages: [...state.messages, { id: uid(), role: 'error', content: error }], sending: false, lastError: error }))
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'AI 请求失败。'
      set((state) => ({ messages: [...state.messages, { id: uid(), role: 'error', content: message }], sending: false, lastError: message }))
    }
  },
  newConversation: () => set({ messages: [], lastError: null })
}))
