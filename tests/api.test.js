import { describe, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from '../server/app.js'

const fakeProvider = {
  name: 'test-provider', model: 'deterministic-test-model',
  async moderate() { return { flagged: false, categories: {} } },
  async structured({ schemaName }) {
    if (schemaName === 'claim_letter') {
      return { subject: 'Réclamation concernant le vol AT764 annulé', body: 'Madame, Monsieur,\n\nJe vous adresse cette réclamation concernant le vol AT764. Les faits et demandes présentés ci-dessous doivent être vérifiés avant envoi. [S1]\n\nJe demande une réponse écrite et le remboursement des frais justifiés.\n\nCordialement.', requiresReview: true }
    }
    return {
      assistantMessage: 'J’ai structuré les faits. La compagnie opératrice est nécessaire pour vérifier le champ d’application des droits européens [S1]. Souhaitez-vous un remboursement des frais engagés ?',
      extraction: {
        category: 'Transport aérien', incidentType: 'Vol annulé', company: 'Royal Air Maroc',
        flightNumber: 'AT764', origin: 'Casablanca', destination: 'Paris', incidentDate: '2026-11-15',
        notificationDate: '2026-11-15', amount: 120, currency: 'EUR',
        desiredResolution: 'Remboursement des frais', summary: 'Vol AT764 annulé, nuit d’hôtel payée par le passager.',
      },
      missingFields: [], needsHumanReview: false, reviewReasons: [],
    }
  },
}

describe('Naya API', () => {
  it('exposes configuration state without leaking secrets', async () => {
    const response = await request(createApp({ provider: null })).get('/api/health')
    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ status: 'ok', aiConfigured: false })
    expect(JSON.stringify(response.body)).not.toContain('apiKey')
  })

  it('returns a normalized error when AI is not configured', async () => {
    const app = createApp({ provider: null })
    const created = await request(app).post('/api/conversations')
    const response = await request(app).post(`/api/conversations/${created.body.id}/messages`).send({ message: 'Mon vol a été annulé.', idempotencyKey: 'missing-ai-key' })
    expect(response.status).toBe(503)
    expect(response.body).toMatchObject({ code: 'AI_NOT_CONFIGURED', retryable: false })
  })

  it('persists context, extracts a claim, retrieves sources and is idempotent', async () => {
    const app = createApp({ provider: fakeProvider })
    const created = await request(app).post('/api/conversations')
    expect(created.status).toBe(201)
    const payload = { message: 'Le vol AT764 de Casablanca à Paris a été annulé le 15 novembre. Hôtel: 120 euros.', idempotencyKey: 'same-message-0001' }
    const first = await request(app).post(`/api/conversations/${created.body.id}/messages`).send(payload)
    const repeated = await request(app).post(`/api/conversations/${created.body.id}/messages`).send(payload)
    expect(first.status).toBe(201)
    expect(first.body.claim).toMatchObject({ company: 'Royal Air Maroc', flightNumber: 'AT764', completeness: 90 })
    expect(first.body.assistant.sources.length).toBeGreaterThan(0)
    expect(first.body.quality).toMatchObject({ grounded: true, citationCount: 1 })
    expect(repeated.body.assistant.id).toBe(first.body.assistant.id)
    const stored = await request(app).get(`/api/conversations/${created.body.id}`)
    expect(stored.body.messages).toHaveLength(2)
    const history = await request(app).get('/api/conversations')
    expect(history.status).toBe(200)
    expect(history.body).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: created.body.id, reference: created.body.claim.reference, messageCount: 2 }),
    ]))
  })

  it('does not expose an idempotent response across conversations', async () => {
    const app = createApp({ provider: fakeProvider })
    const firstConversation = await request(app).post('/api/conversations')
    const secondConversation = await request(app).post('/api/conversations')
    const payload = { message: 'Vol AT764 annulé.', idempotencyKey: `isolated-key-${crypto.randomUUID()}` }
    const first = await request(app).post(`/api/conversations/${firstConversation.body.id}/messages`).send(payload)
    const conflict = await request(app).post(`/api/conversations/${secondConversation.body.id}/messages`).send(payload)
    expect(first.status).toBe(201)
    expect(conflict.status).toBe(409)
    expect(conflict.body).toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' })
    expect(JSON.stringify(conflict.body)).not.toContain(first.body.assistant.content)
  })

  it('keeps untouched draft conversations out of recent history', async () => {
    const app = createApp({ provider: fakeProvider })
    const untouched = await request(app).post('/api/conversations')
    const history = await request(app).get('/api/conversations')
    expect(history.status).toBe(200)
    expect(history.body.some((item) => item.id === untouched.body.id)).toBe(false)
  })

  it('generates a reviewable letter only from a complete claim', async () => {
    const app = createApp({ provider: fakeProvider })
    const created = await request(app).post('/api/conversations')
    const incomplete = await request(app).post(`/api/conversations/${created.body.id}/generate-letter`)
    expect(incomplete.status).toBe(409)
    await request(app).post(`/api/conversations/${created.body.id}/messages`).send({ message: 'AT764 annulé, Casablanca vers Paris le 15 novembre, hôtel 120 euros.', idempotencyKey: 'complete-claim-001' })
    const generated = await request(app).post(`/api/conversations/${created.body.id}/generate-letter`)
    expect(generated.status).toBe(200)
    expect(generated.body.requiresReview).toBe(true)
    expect(generated.body.body).toContain('[S1]')
  })
})
