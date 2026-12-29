import { expect, test } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chatCompletionEndpoint, modelsEndpoint, requestAiCompletion, requestAiModels, sanitizeAiMessages, validateAiBaseUrl } from '../src/main/aiClient'
import { AiConfigStore } from '../src/main/aiConfigStore'

const throwawayKey = ['not', 'a', 'real', 'api', 'key'].join('-')
const userInfoUrl = 'https://' + ['someuser', 'example.com'].join('@')

test('AI Base URL 校验和 endpoint 拼接兼容 /v1 与完整地址', () => {
  expect(validateAiBaseUrl('https://api.deepseek.com/v1')).toBeNull()
  expect(validateAiBaseUrl('http://127.0.0.1:8080/v1')).toBeNull()
  expect(validateAiBaseUrl('file:///etc/passwd')).toMatch(/http/)
  expect(validateAiBaseUrl(userInfoUrl)).toMatch(/用户名|密码/)
  expect(chatCompletionEndpoint('https://api.example.com/v1/')).toBe('https://api.example.com/v1/chat/completions')
  expect(chatCompletionEndpoint('https://api.example.com/v1/chat/completions')).toBe('https://api.example.com/v1/chat/completions')
})

test('AI 消息校验阻止空消息、超长消息和非法角色', () => {
  expect(sanitizeAiMessages([{ role: 'user', content: '你好' }])).toEqual([{ role: 'user', content: '你好' }])
  expect(() => sanitizeAiMessages([{ role: 'user', content: '   ' }])).toThrow(/请输入/)
  expect(() => sanitizeAiMessages([{ role: 'assistant', content: 'x'.repeat(20001) }])).toThrow(/20,000/)
  expect(() => sanitizeAiMessages([{ role: 'tool' as 'user', content: 'x' }])).toThrow(/角色/)
})

test('AI 请求使用 OpenAI Chat Completions 格式并解析回复/用量', async () => {
  let captured: { url?: string; body?: any; auth?: string } = {}
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    captured = { url: String(url), body: JSON.parse(String(init?.body)), auth: String((init?.headers as Record<string, string>).Authorization) }
    return new Response(JSON.stringify({ model: 'mock-model', choices: [{ message: { content: '检查完成：JSON 结构正确。' } }], usage: { prompt_tokens: 12, completion_tokens: 5, total_tokens: 17 } }), { status: 200, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  const result = await requestAiCompletion({ baseUrl: 'http://127.0.0.1:1234/v1', apiKey: throwawayKey, model: 'mock-model' }, [{ role: 'user', content: '检查' }], fakeFetch)
  expect(captured.url).toBe('http://127.0.0.1:1234/v1/chat/completions')
  expect(captured.auth).toBe(`Bearer ${throwawayKey}`)
  expect(captured.body.model).toBe('mock-model')
  expect(result.reply).toContain('JSON')
  expect(result.usage?.totalTokens).toBe(17)
})

test('AI 服务 HTTP 错误会把服务端信息转成中文可读错误', async () => {
  const fakeFetch = (async () => new Response(JSON.stringify({ error: { message: 'invalid key' } }), { status: 401, headers: { 'content-type': 'application/json' } })) as typeof fetch
  await expect(requestAiCompletion({ baseUrl: 'https://api.example.com/v1', apiKey: 'bad', model: 'x' }, [{ role: 'user', content: 'hi' }], fakeFetch)).rejects.toThrow(/401|invalid key/)
})

test('AI 429 容量限制会按 Retry-After 自动重试并成功', async () => {
  let attempts = 0
  const fakeFetch = (async () => {
    attempts += 1
    if (attempts < 3) {
      return new Response(JSON.stringify({ error: { message: 'provider capacity is exhausted' } }), {
        status: 429,
        headers: { 'content-type': 'application/json', 'retry-after': '0' }
      })
    }
    return new Response(JSON.stringify({ choices: [{ message: { content: 'OK' } }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    })
  }) as typeof fetch
  const result = await requestAiCompletion({ baseUrl: 'https://api.example.com/v1', apiKey: throwawayKey, model: 'mock-model' }, [{ role: 'user', content: 'hi' }], fakeFetch, 1000, 2)
  expect(attempts).toBe(3)
  expect(result.reply).toBe('OK')
})


test('AI 配置使用注入的加密适配器保存，不回显明文', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcstudio-ai-'))
  try {
    const secret = {
      isEncryptionAvailable: () => true,
      encryptString: (value: string) => Buffer.from(`enc:${value}`, 'utf8'),
      decryptString: (value: Buffer) => value.toString('utf8').replace(/^enc:/, '')
    }
    const store = new AiConfigStore(dir, secret)
    await store.init()
    const saved = await store.save({ baseUrl: 'https://api.example.com/v1', model: 'mock-model', apiKey: throwawayKey })
    expect(saved.hasKey).toBe(true)
    expect(saved.keyStorage).toBe('dpapi')
    expect(JSON.stringify(saved)).not.toContain(throwawayKey)
    expect(readFileSync(join(dir, 'ai-config.json'), 'utf8')).not.toContain(throwawayKey)
    const restored = new AiConfigStore(dir, secret)
    await restored.init()
    expect(restored.requestConfig()?.apiKey).toBe(throwawayKey)
    expect((await restored.clearKey()).hasKey).toBe(false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('加密不可用时 AI Key 只在内存中，不写明文', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcstudio-ai-memory-'))
  try {
    const store = new AiConfigStore(dir, {
      isEncryptionAvailable: () => false,
      encryptString: () => { throw new Error('unavailable') },
      decryptString: () => { throw new Error('unavailable') }
    })
    await store.init()
    const saved = await store.save({ baseUrl: 'https://api.example.com/v1', model: 'mock-model', apiKey: throwawayKey })
    expect(saved.hasKey).toBe(true)
    expect(saved.keyStorage).toBe('memory')
    expect(readFileSync(join(dir, 'ai-config.json'), 'utf8')).not.toContain(throwawayKey)
    expect(store.requestConfig()?.apiKey).toBe(throwawayKey)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('模型列表 endpoint 从 Base URL 或完整聊天地址推导', () => {
  expect(modelsEndpoint('https://api.example.com')).toBe('https://api.example.com/v1/models')
  expect(modelsEndpoint('https://api.example.com/v1/')).toBe('https://api.example.com/v1/models')
  expect(modelsEndpoint('https://api.example.com/v1/chat/completions')).toBe('https://api.example.com/v1/models')
})

test('模型列表解析 data/models 两种响应并去重排序、限制 500 条', async () => {
  const makeFetch = (payload: unknown) => (async (url: string | URL | Request, init?: RequestInit) => {
    expect(String(url)).toBe('http://127.0.0.1:1234/v1/models')
    expect(String((init?.headers as Record<string, string>).Authorization)).toBe(`Bearer ${throwawayKey}`)
    return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  const data = await requestAiModels({ baseUrl: 'http://127.0.0.1:1234/v1', apiKey: throwawayKey }, makeFetch({ data: [{ id: 'b' }, { id: 'a' }, { id: 'b' }] }))
  expect(data).toEqual(['a', 'b'])
  const models = await requestAiModels({ baseUrl: 'http://127.0.0.1:1234/v1', apiKey: throwawayKey }, makeFetch({ models: ['z', 'y'] }))
  expect(models).toEqual(['y', 'z'])
  const many = Array.from({ length: 600 }, (_, index) => ({ id: `model-${String(index).padStart(3, '0')}` }))
  const limited = await requestAiModels({ baseUrl: 'http://127.0.0.1:1234/v1', apiKey: throwawayKey }, makeFetch({ data: many }))
  expect(limited.length).toBe(500)
})

test('模型列表接口错误和空列表返回中文错误', async () => {
  const unauthorized = (async () => new Response(JSON.stringify({ error: { message: 'invalid key' } }), { status: 401, headers: { 'content-type': 'application/json' } })) as typeof fetch
  await expect(requestAiModels({ baseUrl: 'https://api.example.com/v1', apiKey: 'bad' }, unauthorized)).rejects.toThrow(/401|invalid key/)
  const empty = (async () => new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'content-type': 'application/json' } })) as typeof fetch
  await expect(requestAiModels({ baseUrl: 'https://api.example.com/v1', apiKey: throwawayKey }, empty)).rejects.toThrow(/为空/)
})
