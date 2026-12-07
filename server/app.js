import 'dotenv/config'
import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  apiErrorSchema, conversationListSchema, conversationSchema, feedbackRequestSchema,
  sendMessageRequestSchema, sendMessageResponseSchema,
} from '../shared/contracts.js'
import {
  addMessage, createConversation, getConversation, listConversations, readIdempotent,
  saveFeedback, saveIdempotent, updateClaim,
} from './database.js'
import { applyExtraction, generateClaimLetter, processClaimMessage } from './ai/claim-engine.js'
import { createOpenAIProvider, ProviderError } from './ai/provider.js'

export function createApp({ provider = createOpenAIProvider() } = {}) {
  const app = express()
  app.disable('x-powered-by')
  app.use(helmet({ contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false }))
  app.use(express.json({ limit: '200kb' }))
  const allowedOrigins = (process.env.APP_ORIGIN || 'http://localhost:5173').split(',').map((origin) => origin.trim())
  app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)), credentials: false }))
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 45, standardHeaders: 'draft-8', legacyHeaders: false }))
  app.use((request, response, next) => {
    request.requestId = request.get('x-request-id') || randomUUID()
    response.set('x-request-id', request.requestId)
    next()
  })

  const sendError = (response, status, error, code, retryable = false, requestId) =>
    response.status(status).json(apiErrorSchema.parse({ error, code, retryable, requestId }))

  app.get('/api/health', (_request, response) => response.json({
    status: 'ok', aiConfigured: Boolean(provider), provider: provider?.name || null,
    model: provider?.model || null, timestamp: new Date().toISOString(),
  }))

  app.post('/api/conversations', (_request, response) => {
    const conversation = createConversation()
    response.status(201).json(conversationSchema.parse(conversation))
  })

  app.get('/api/conversations', (_request, response) => {
    response.json(conversationListSchema.parse(listConversations()))
  })

  app.get('/api/conversations/:id', (request, response) => {
    const conversation = getConversation(request.params.id)
    if (!conversation) return sendError(response, 404, 'Conversation introuvable.', 'NOT_FOUND', false, request.requestId)
    response.json(conversationSchema.parse(conversation))
  })

  app.post('/api/conversations/:id/messages', async (request, response, next) => {
    try {
      const parsed = sendMessageRequestSchema.safeParse(request.body)
      if (!parsed.success) return sendError(response, 400, 'Le message est invalide.', 'VALIDATION_ERROR', false, request.requestId)
      if (!provider) return sendError(response, 503, 'Le service IA n’est pas configuré. Ajoutez OPENAI_API_KEY dans le fichier .env.', 'AI_NOT_CONFIGURED', false, request.requestId)
      const conversation = getConversation(request.params.id)
      if (!conversation) return sendError(response, 404, 'Conversation introuvable.', 'NOT_FOUND', false, request.requestId)
      const cached = readIdempotent(parsed.data.idempotencyKey)
      if (cached && cached.conversationId !== conversation.id) {
        return sendError(response, 409, 'Cette clé d’idempotence appartient à une autre conversation.', 'IDEMPOTENCY_CONFLICT', false, request.requestId)
      }
      if (cached) return response.json(sendMessageResponseSchema.parse(cached))

      const user = addMessage(conversation.id, 'user', parsed.data.message)
      const updatedConversation = { ...conversation, messages: [...conversation.messages, user] }
      const { result, sources, quality } = await processClaimMessage({ provider, conversation: updatedConversation, userMessage: parsed.data.message })
      const claim = applyExtraction(conversation.claim, result)
      updateClaim(conversation.id, claim)
      const assistant = addMessage(conversation.id, 'assistant', result.assistantMessage, sources)
      const payload = sendMessageResponseSchema.parse({ conversationId: conversation.id, assistant, claim, quality })
      saveIdempotent(parsed.data.idempotencyKey, payload)
      response.status(201).json(payload)
    } catch (error) { next(error) }
  })

  app.post('/api/conversations/:id/generate-letter', async (request, response, next) => {
    try {
      if (!provider) return sendError(response, 503, 'Le service IA n’est pas configuré.', 'AI_NOT_CONFIGURED', false, request.requestId)
      const conversation = getConversation(request.params.id)
      if (!conversation) return sendError(response, 404, 'Conversation introuvable.', 'NOT_FOUND', false, request.requestId)
      if (conversation.claim.completeness < 80) return sendError(response, 409, 'Le dossier doit atteindre 80 % avant la génération.', 'CLAIM_INCOMPLETE', false, request.requestId)
      const letter = await generateClaimLetter({ provider, conversation })
      const claim = { ...conversation.claim, status: 'generated', needsHumanReview: true, reviewReasons: [...new Set([...conversation.claim.reviewReasons, 'Lettre générée à relire avant envoi'])] }
      updateClaim(conversation.id, claim)
      response.json({ claimId: claim.id, subject: letter.subject, body: letter.body, generatedAt: new Date().toISOString(), sources: letter.sources, requiresReview: true })
    } catch (error) { next(error) }
  })

  app.post('/api/feedback', (request, response) => {
    const parsed = feedbackRequestSchema.safeParse(request.body)
    if (!parsed.success) return sendError(response, 400, 'Le retour est invalide.', 'VALIDATION_ERROR', false, request.requestId)
    response.status(201).json(saveFeedback(parsed.data))
  })

  if (process.env.NODE_ENV === 'production') {
    const dist = resolve('dist')
    if (existsSync(dist)) {
      app.use(express.static(dist))
      app.get('*path', (_request, response) => response.sendFile(resolve(dist, 'index.html')))
    }
  }

  app.use((error, request, response, _next) => {
    if (error instanceof ProviderError) return sendError(response, error.retryable ? 503 : 502, error.message, error.code, error.retryable, request.requestId)
    console.error(`[${request.requestId}]`, error?.name || 'Error', error?.message || 'Unknown error')
    return sendError(response, 500, 'La requête n’a pas pu être traitée.', 'INTERNAL_ERROR', true, request.requestId)
  })
  return app
}
