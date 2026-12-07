import 'dotenv/config'
import { createApp } from './app.js'

const port = Number(process.env.PORT || 8787)
const app = createApp()
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`Naya API listening on http://localhost:${port}`)
  if (!process.env.OPENAI_API_KEY) console.warn('OPENAI_API_KEY is missing: AI routes will return AI_NOT_CONFIGURED.')
})

const shutdown = () => server.close(() => process.exit(0))
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
