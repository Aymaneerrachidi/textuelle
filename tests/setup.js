import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'

process.env.NODE_ENV = 'test'
process.env.DATABASE_PATH = join(tmpdir(), `naya-test-${randomUUID()}.db`)
process.env.APP_ORIGIN = 'http://localhost:5173'
