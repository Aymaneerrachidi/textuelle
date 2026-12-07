import OpenAI from 'openai'
import { zodTextFormat } from 'openai/helpers/zod'

export class ProviderError extends Error {
  constructor(message, code = 'AI_PROVIDER_ERROR', retryable = true) {
    super(message)
    this.code = code
    this.retryable = retryable
  }
}

export function createOpenAIProvider({ apiKey = process.env.OPENAI_API_KEY, model = process.env.OPENAI_MODEL || 'gpt-5-mini' } = {}) {
  if (!apiKey) return null
  const client = new OpenAI({ apiKey, timeout: 45_000, maxRetries: 2 })

  return {
    name: 'openai',
    model,
    async moderate(text) {
      const result = await client.moderations.create({ model: 'omni-moderation-latest', input: text })
      return { flagged: result.results[0]?.flagged ?? false, categories: result.results[0]?.categories ?? {} }
    },
    async structured({ schema, schemaName, instructions, input }) {
      try {
        const response = await client.responses.parse({
          model,
          instructions,
          input,
          text: { format: zodTextFormat(schema, schemaName) },
        })
        if (!response.output_parsed) throw new ProviderError('Le modèle n’a pas produit de réponse structurée.', 'INVALID_MODEL_OUTPUT')
        return response.output_parsed
      } catch (error) {
        if (error instanceof ProviderError) throw error
        const status = Number(error?.status || 0)
        const retryable = status === 429 || status >= 500 || status === 0
        throw new ProviderError(
          retryable ? 'Le service IA est temporairement indisponible.' : 'La requête IA a été refusée.',
          status === 401 ? 'AI_AUTH_ERROR' : 'AI_PROVIDER_ERROR',
          retryable,
        )
      }
    },
  }
}
