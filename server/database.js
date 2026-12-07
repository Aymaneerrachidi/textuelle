import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'

const databasePath = resolve(process.env.DATABASE_PATH || './data/naya.db')
mkdirSync(dirname(databasePath), { recursive: true })
const db = new Database(databasePath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    claim_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK(role IN ('user','assistant')),
    content TEXT NOT NULL,
    sources_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS idempotency (
    key TEXT PRIMARY KEY,
    response_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS feedback (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    message_id TEXT,
    rating TEXT NOT NULL,
    comment TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`)

function initialClaim() {
  return {
    id: randomUUID(), reference: `SC-${String(Date.now()).slice(-6)}`, status: 'intake',
    category: null, incidentType: null, company: null, flightNumber: null,
    origin: null, destination: null, incidentDate: null, notificationDate: null,
    amount: null, currency: null, desiredResolution: null, summary: null,
    missingFields: ['company', 'flightNumber', 'incidentDate', 'origin', 'destination', 'desiredResolution'],
    completeness: 0, evidence: [], needsHumanReview: false, reviewReasons: [],
  }
}

export function createConversation() {
  const id = randomUUID()
  const now = new Date().toISOString()
  const claim = initialClaim()
  db.prepare('INSERT INTO conversations (id,title,claim_json,created_at,updated_at) VALUES (?,?,?,?,?)')
    .run(id, 'Nouvelle réclamation', JSON.stringify(claim), now, now)
  return getConversation(id)
}

export function getConversation(id) {
  const row = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id)
  if (!row) return null
  const messages = db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC').all(id)
  return {
    id: row.id, title: row.title, createdAt: row.created_at, updatedAt: row.updated_at,
    claim: JSON.parse(row.claim_json),
    messages: messages.map((message) => ({
      id: message.id, role: message.role, content: message.content,
      createdAt: message.created_at, sources: JSON.parse(message.sources_json),
    })),
  }
}

export function listConversations(limit = 12) {
  return db.prepare(`
    SELECT c.id, c.title, c.claim_json, c.updated_at, COUNT(m.id) AS message_count
    FROM conversations c
    LEFT JOIN messages m ON m.conversation_id = c.id
    GROUP BY c.id
    HAVING COUNT(m.id) > 0
    ORDER BY c.updated_at DESC
    LIMIT ?
  `).all(limit).map((row) => {
    const claim = JSON.parse(row.claim_json)
    return {
      id: row.id,
      title: row.title,
      reference: claim.reference,
      status: claim.status,
      completeness: claim.completeness,
      messageCount: Number(row.message_count),
      updatedAt: row.updated_at,
    }
  })
}

export function addMessage(conversationId, role, content, sources = []) {
  const message = { id: randomUUID(), role, content, sources, createdAt: new Date().toISOString() }
  db.prepare('INSERT INTO messages (id,conversation_id,role,content,sources_json,created_at) VALUES (?,?,?,?,?,?)')
    .run(message.id, conversationId, role, content, JSON.stringify(sources), message.createdAt)
  db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(message.createdAt, conversationId)
  return message
}

export function updateClaim(conversationId, claim) {
  const now = new Date().toISOString()
  db.prepare('UPDATE conversations SET claim_json = ?, updated_at = ?, title = ? WHERE id = ?')
    .run(JSON.stringify(claim), now, claim.incidentType || claim.category || 'Nouvelle réclamation', conversationId)
  return claim
}

export function readIdempotent(key) {
  const row = db.prepare('SELECT response_json FROM idempotency WHERE key = ?').get(key)
  return row ? JSON.parse(row.response_json) : null
}

export function saveIdempotent(key, response) {
  db.prepare('INSERT OR IGNORE INTO idempotency (key,response_json,created_at) VALUES (?,?,?)')
    .run(key, JSON.stringify(response), new Date().toISOString())
}

export function saveFeedback({ conversationId, messageId, rating, comment }) {
  const result = { id: randomUUID(), conversationId, messageId, rating, comment, createdAt: new Date().toISOString() }
  db.prepare('INSERT INTO feedback (id,conversation_id,message_id,rating,comment,created_at) VALUES (?,?,?,?,?,?)')
    .run(result.id, conversationId, messageId, rating, comment, result.createdAt)
  return result
}

export function closeDatabase() { db.close() }
