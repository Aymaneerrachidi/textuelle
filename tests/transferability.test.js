import { describe, expect, it } from 'vitest'
import { createRetriever } from '../server/retrieval.js'

const railwayCorpus = [
  {
    id: 'EU-RAIL-CANCEL',
    title: 'Train supprimé : remboursement ou réacheminement',
    authority: 'Corpus ferroviaire fictif de test',
    updatedAt: '2026-12-07',
    url: 'https://example.org/rail-test',
    tags: ['train', 'suppression', 'remboursement', 'réacheminement'],
    text: 'Le corpus de test associe une suppression de train aux options de remboursement et de réacheminement.',
  },
  {
    id: 'EU-RAIL-DELAY',
    title: 'Retard ferroviaire',
    authority: 'Corpus ferroviaire fictif de test',
    updatedAt: '2026-12-07',
    url: 'https://example.org/rail-delay-test',
    tags: ['train', 'retard', 'arrivée'],
    text: 'Le corpus de test distingue le retard à l’arrivée de la suppression du train.',
  },
]

describe('retrieval transferability', () => {
  it('reuses the retrieval component with a railway corpus', () => {
    const retrieveRailwayKnowledge = createRetriever(railwayCorpus)
    const sources = retrieveRailwayKnowledge('Mon train a été supprimé, je demande un remboursement.', 1)

    expect(sources).toHaveLength(1)
    expect(sources[0]).toMatchObject({ id: 'EU-RAIL-CANCEL', authority: 'Corpus ferroviaire fictif de test' })
    expect(sources[0].excerpt).toContain('réacheminement')
  })
})
