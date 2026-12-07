import {
  apiErrorSchema, conversationListSchema, conversationSchema, generatedLetterSchema,
  sendMessageResponseSchema,
} from '../../shared/contracts.js'

export class ApiError extends Error {
  constructor(message, { code = 'UNKNOWN_ERROR', status = 0, retryable = false, requestId } = {}) {
    super(message)
    this.code = code
    this.status = status
    this.retryable = retryable
    this.requestId = requestId
  }
}

async function request(path, schema, init = {}, timeoutMs = 50_000) {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const headers = new Headers(init.headers)
    if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json')
    const response = await fetch(path, { ...init, headers, signal: controller.signal })
    const body = await response.json().catch(() => null)
    if (!response.ok) {
      const parsed = apiErrorSchema.safeParse(body)
      throw new ApiError(parsed.success ? parsed.data.error : `Erreur serveur (${response.status}).`, {
        code: parsed.success ? parsed.data.code : 'HTTP_ERROR', status: response.status,
        retryable: parsed.success ? parsed.data.retryable : response.status >= 500,
        requestId: parsed.success ? parsed.data.requestId : undefined,
      })
    }
    return schema.parse(body)
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (error?.name === 'AbortError') throw new ApiError('Le serveur a mis trop de temps à répondre.', { code: 'TIMEOUT', retryable: true })
    throw new ApiError('Impossible de joindre le serveur Naya.', { code: 'NETWORK_ERROR', retryable: true })
  } finally {
    window.clearTimeout(timer)
  }
}

export const api = {
  async health() {
    const response = await fetch('/api/health')
    if (!response.ok) throw new ApiError('API indisponible.', { status: response.status, retryable: true })
    return response.json()
  },
  createConversation: () => request('/api/conversations', conversationSchema, { method: 'POST' }),
  listConversations: () => request('/api/conversations', conversationListSchema),
  getConversation: (id) => request(`/api/conversations/${id}`, conversationSchema),
  sendMessage: (conversationId, message, idempotencyKey) => request(
    `/api/conversations/${conversationId}/messages`, sendMessageResponseSchema,
    { method: 'POST', body: JSON.stringify({ message, idempotencyKey }) },
  ),
  generateLetter: (conversationId) => request(
    `/api/conversations/${conversationId}/generate-letter`, generatedLetterSchema, { method: 'POST' }, 65_000,
  ),
  feedback: (payload) => request('/api/feedback', {
    parse: (value) => value,
  }, { method: 'POST', body: JSON.stringify(payload) }),
}
