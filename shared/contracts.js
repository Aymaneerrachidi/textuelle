import { z } from 'zod'

export const sourceSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string().url(),
  authority: z.string(),
  updatedAt: z.string(),
  excerpt: z.string(),
  score: z.number().min(0).max(1),
})

export const claimSchema = z.object({
  id: z.string(),
  reference: z.string(),
  status: z.enum(['intake', 'ready', 'generated', 'submitted', 'resolved']),
  category: z.string().nullable(),
  incidentType: z.string().nullable(),
  company: z.string().nullable(),
  flightNumber: z.string().nullable(),
  origin: z.string().nullable(),
  destination: z.string().nullable(),
  incidentDate: z.string().nullable(),
  notificationDate: z.string().nullable(),
  amount: z.number().nullable(),
  currency: z.string().nullable(),
  desiredResolution: z.string().nullable(),
  summary: z.string().nullable(),
  missingFields: z.array(z.string()),
  completeness: z.number().int().min(0).max(100),
  evidence: z.array(z.object({ name: z.string(), kind: z.string() })),
  needsHumanReview: z.boolean(),
  reviewReasons: z.array(z.string()),
})

export const messageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  createdAt: z.string(),
  sources: z.array(sourceSchema),
})

export const conversationSchema = z.object({
  id: z.string(),
  title: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  messages: z.array(messageSchema),
  claim: claimSchema,
})

export const createConversationResponseSchema = conversationSchema

export const conversationSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  reference: z.string(),
  status: z.enum(['intake', 'ready', 'generated', 'submitted', 'resolved']),
  completeness: z.number().int().min(0).max(100),
  messageCount: z.number().int().min(0),
  updatedAt: z.string(),
})

export const conversationListSchema = z.array(conversationSummarySchema)

export const sendMessageRequestSchema = z.object({
  message: z.string().trim().min(2).max(4000),
  idempotencyKey: z.string().min(8).max(100),
})

export const sendMessageResponseSchema = z.object({
  conversationId: z.string(),
  assistant: messageSchema,
  claim: claimSchema,
  quality: z.object({
    grounded: z.boolean(),
    citationCount: z.number().int().min(0),
    contextMessagesUsed: z.number().int().min(0),
    retrievedSources: z.number().int().min(0),
    warnings: z.array(z.string()),
  }),
})

export const generatedLetterSchema = z.object({
  claimId: z.string(),
  subject: z.string(),
  body: z.string(),
  generatedAt: z.string(),
  sources: z.array(sourceSchema),
  requiresReview: z.boolean(),
})

export const feedbackRequestSchema = z.object({
  conversationId: z.string(),
  messageId: z.string().nullable(),
  rating: z.enum(['positive', 'negative']),
  comment: z.string().trim().max(1000).optional().default(''),
})

export const apiErrorSchema = z.object({
  error: z.string(),
  code: z.string(),
  retryable: z.boolean().default(false),
  requestId: z.string().optional(),
})
