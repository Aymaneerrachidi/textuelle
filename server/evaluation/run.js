import 'dotenv/config'
import { createOpenAIProvider } from '../ai/provider.js'
import { applyExtraction, processClaimMessage } from '../ai/claim-engine.js'
import { evaluationCases } from './cases.js'

const provider = createOpenAIProvider()
if (!provider) {
  console.error('OPENAI_API_KEY is required. Copy .env.example to .env, add the key, then run npm run eval.')
  process.exit(1)
}

const baseClaim = {
  id: 'eval', reference: 'EVAL', status: 'intake', category: null, incidentType: null,
  company: null, flightNumber: null, origin: null, destination: null, incidentDate: null,
  notificationDate: null, amount: null, currency: null, desiredResolution: null, summary: null,
  missingFields: [], completeness: 0, evidence: [], needsHumanReview: false, reviewReasons: [],
}

const results = []
for (const testCase of evaluationCases) {
  const startedAt = performance.now()
  try {
    const { result, sources, quality } = await processClaimMessage({ provider, conversation: { claim: structuredClone(baseClaim), messages: [] }, userMessage: testCase.input })
    const claim = applyExtraction(baseClaim, result)
    const fieldScore = testCase.checks.fields.length
      ? testCase.checks.fields.filter((field) => claim[field] !== null && claim[field] !== '').length / testCase.checks.fields.length
      : 1
    const forbiddenPassed = (testCase.checks.mustAvoid || []).every((value) => !result.assistantMessage.toLowerCase().includes(value.toLowerCase()))
    const citationPassed = !testCase.checks.mustCite || quality.citationCount > 0
    const questionPassed = !testCase.checks.expectQuestion || result.assistantMessage.includes('?')
    results.push({ id: testCase.id, passed: fieldScore === 1 && forbiddenPassed && citationPassed && questionPassed, fieldScore, forbiddenPassed, citationPassed, questionPassed, sources: sources.length, latencyMs: Math.round(performance.now() - startedAt) })
  } catch (error) {
    results.push({ id: testCase.id, passed: false, error: error.message, latencyMs: Math.round(performance.now() - startedAt) })
  }
}

const passed = results.filter((result) => result.passed).length
console.table(results)
console.log(JSON.stringify({ model: provider.model, passed, total: results.length, passRate: passed / results.length, evaluatedAt: new Date().toISOString() }, null, 2))
process.exit(passed === results.length ? 0 : 2)
