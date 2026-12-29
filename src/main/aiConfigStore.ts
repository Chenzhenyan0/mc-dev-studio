import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { AiPublicConfig } from '../shared/ipc'
import { validateAiBaseUrl, validateAiModel } from './aiClient'

export interface SecretStorageAdapter {
  isEncryptionAvailable(): boolean
  encryptString(value: string): Buffer
  decryptString(value: Buffer): string
}

interface StoredAiConfig {
  baseUrl: string
  model: string
  apiKeyEncrypted?: string
}

export interface SaveAiConfigInput {
  baseUrl: string
  model: string
  apiKey?: string
  clearKey?: boolean
}

export class AiConfigStore {
  private readonly filePath: string
  private readonly secret: SecretStorageAdapter
  private config: StoredAiConfig = { baseUrl: '', model: 'deepseek-chat' }
  private memoryKey: string | null = null
  private memoryOnly = false
  private initialized = false

  constructor(userDataDir: string, secret: SecretStorageAdapter) {
    this.filePath = join(userDataDir, 'ai-config.json')
    this.secret = secret
  }

  async init(): Promise<void> {
    if (this.initialized) return
    this.initialized = true
    try {
      const parsed = JSON.parse(await readFile(this.filePath, 'utf8')) as Partial<StoredAiConfig>
      if (typeof parsed.baseUrl === 'string' && validateAiBaseUrl(parsed.baseUrl) === null) this.config.baseUrl = parsed.baseUrl.trim()
      if (typeof parsed.model === 'string' && validateAiModel(parsed.model) === null) this.config.model = parsed.model.trim()
      if (typeof parsed.apiKeyEncrypted === 'string' && parsed.apiKeyEncrypted) {
        if (this.secret.isEncryptionAvailable()) {
          try { this.memoryKey = this.secret.decryptString(Buffer.from(parsed.apiKeyEncrypted, 'base64')) } catch { this.memoryKey = null; this.memoryOnly = true }
        } else {
          this.memoryOnly = true
        }
      }
    } catch {
      // Missing or malformed config: start unconfigured.
    }
  }

  publicConfig(): AiPublicConfig {
    return {
      baseUrl: this.config.baseUrl,
      model: this.config.model,
      hasKey: Boolean(this.memoryKey),
      encryptionAvailable: this.secret.isEncryptionAvailable(),
      keyStorage: this.memoryKey ? (this.memoryOnly || !this.secret.isEncryptionAvailable() ? 'memory' : 'dpapi') : 'none'
    }
  }

  async save(input: SaveAiConfigInput): Promise<AiPublicConfig> {
    const baseError = validateAiBaseUrl(input.baseUrl)
    if (baseError) throw new Error(baseError)
    const modelError = validateAiModel(input.model)
    if (modelError) throw new Error(modelError)
    const next: StoredAiConfig = { baseUrl: input.baseUrl.trim(), model: input.model.trim() }
    if (input.clearKey) {
      this.memoryKey = null
      this.memoryOnly = false
    } else if (typeof input.apiKey === 'string' && input.apiKey.trim()) {
      this.memoryKey = input.apiKey.trim()
      if (this.secret.isEncryptionAvailable()) {
        try {
          next.apiKeyEncrypted = this.secret.encryptString(this.memoryKey).toString('base64')
          this.memoryOnly = false
        } catch {
          this.memoryOnly = true
        }
      } else {
        this.memoryOnly = true
      }
    } else if (this.memoryKey) {
      if (this.secret.isEncryptionAvailable()) {
        try {
          next.apiKeyEncrypted = this.secret.encryptString(this.memoryKey).toString('base64')
          this.memoryOnly = false
        } catch {
          this.memoryOnly = true
        }
      } else {
        this.memoryOnly = true
      }
    }
    this.config = next
    await mkdir(dirname(this.filePath), { recursive: true })
    const temp = `${this.filePath}.${randomUUID()}.tmp`
    await writeFile(temp, JSON.stringify(next, null, 2) + '\n', 'utf8')
    await rename(temp, this.filePath)
    return this.publicConfig()
  }

  async clearKey(): Promise<AiPublicConfig> {
    this.memoryKey = null
    this.memoryOnly = false
    const { apiKeyEncrypted: _removed, ...rest } = this.config
    this.config = rest
    await mkdir(dirname(this.filePath), { recursive: true })
    const temp = `${this.filePath}.${randomUUID()}.tmp`
    await writeFile(temp, JSON.stringify(this.config, null, 2) + '\n', 'utf8')
    await rename(temp, this.filePath)
    return this.publicConfig()
  }

  requestConfig(): { baseUrl: string; model: string; apiKey: string } | null {
    if (!this.memoryKey) return null
    return { baseUrl: this.config.baseUrl, model: this.config.model, apiKey: this.memoryKey }
  }
}
