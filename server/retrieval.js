import { knowledgeChunks } from './knowledge/sources.js'

function tokenize(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9€]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2)
}

export function createRetriever(chunks) {
  const indexed = chunks.map((chunk) => {
    const tokens = tokenize(`${chunk.title} ${chunk.tags.join(' ')} ${chunk.text}`)
    const frequencies = new Map()
    tokens.forEach((token) => frequencies.set(token, (frequencies.get(token) ?? 0) + 1))
    return { chunk, frequencies, length: tokens.length }
  })

  return function retrieve(query, limit = 4) {
    const queryTokens = [...new Set(tokenize(query))]
    const scored = indexed.map(({ chunk, frequencies, length }) => {
      let raw = 0
      for (const token of queryTokens) {
        const frequency = frequencies.get(token) ?? 0
        if (!frequency) continue
        const documentsWithTerm = indexed.filter((entry) => entry.frequencies.has(token)).length
        const idf = Math.log((indexed.length + 1) / (documentsWithTerm + 0.5)) + 1
        raw += (frequency / Math.sqrt(length)) * idf
      }
      const tagBoost = chunk.tags.some((tag) => query.toLowerCase().includes(tag.toLowerCase())) ? 0.35 : 0
      return { ...chunk, rawScore: raw + tagBoost }
    }).sort((a, b) => b.rawScore - a.rawScore)

    const maximum = scored[0]?.rawScore || 1
    return scored
      .filter((item) => item.rawScore > 0.08)
      .slice(0, limit)
      .map(({ rawScore, tags: _tags, text, ...source }) => ({
        ...source,
        excerpt: text,
        score: Math.min(1, Number((rawScore / maximum).toFixed(3))),
      }))
  }
}

export const retrieveKnowledge = createRetriever(knowledgeChunks)

export function formatSourcesForPrompt(sources) {
  return sources.map((source, index) =>
    `[S${index + 1}] ${source.title} — ${source.authority} (mise à jour ${source.updatedAt})\n${source.excerpt}\nURL: ${source.url}`
  ).join('\n\n')
}
