import { describe, expect, it } from 'vitest'
import { sendMessageRequestSchema, sourceSchema } from '../shared/contracts.js'

describe('API contracts', () => {
  it('rejects empty and oversized messages', () => {
    expect(sendMessageRequestSchema.safeParse({ message: '', idempotencyKey: '12345678' }).success).toBe(false)
    expect(sendMessageRequestSchema.safeParse({ message: 'a'.repeat(4001), idempotencyKey: '12345678' }).success).toBe(false)
  })

  it('requires authoritative source metadata', () => {
    const result = sourceSchema.safeParse({
      id: 'S1', title: 'Official source', url: 'https://example.org', authority: 'Authority',
      updatedAt: '2026-01-01', excerpt: 'Relevant excerpt', score: 0.8,
    })
    expect(result.success).toBe(true)
  })
})
