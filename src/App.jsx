import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowSquareOut, ArrowUp, Bug, CaretRight, ChatCircleDots, CheckCircle,
  ClipboardText, DotsThree, FileText, FolderSimple, List, Plus,
  ShieldCheck, Sparkle, ThumbsDown, ThumbsUp, WarningCircle, X,
} from '@phosphor-icons/react'
import { api } from './lib/api'

const welcomeMessage = {
  id: 'welcome',
  role: 'assistant',
  createdAt: new Date().toISOString(),
  sources: [],
  content: 'Bonjour. Décrivez votre situation simplement. Je vais relever les faits utiles, vérifier les règles applicables et construire votre dossier étape par étape.',
}

const emptyClaim = {
  id: 'pending', reference: 'Nouveau', status: 'intake', category: null,
  incidentType: null, company: null, flightNumber: null, origin: null,
  destination: null, incidentDate: null, notificationDate: null, amount: null,
  currency: null, desiredResolution: null, summary: null, missingFields: [],
  completeness: 0, evidence: [], needsHumanReview: false, reviewReasons: [],
}

const prompts = [
  ['Vol annulé', 'Mon vol a été annulé et la compagnie ne m’a proposé aucune solution.'],
  ['Retard important', 'Mon vol est arrivé avec plus de trois heures de retard.'],
  ['Frais engagés', 'J’ai payé un hôtel et des repas après une perturbation de vol.'],
  ['Réponse refusée', 'La compagnie a refusé ma demande de remboursement.'],
]

const statusLabels = {
  intake: 'En préparation', ready: 'Prêt à générer', generated: 'Lettre générée',
  submitted: 'Envoyée', resolved: 'Résolue',
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

function Sidebar({ open, onClose, onNewClaim, conversations, activeId, onSelectClaim }) {
  return <>
    <button className={`nav-scrim ${open ? 'is-open' : ''}`} aria-label="Fermer le menu" onClick={onClose} />
    <aside className={`sidebar ${open ? 'is-open' : ''}`}>
      <div className="brand-row">
        <div className="brand-mark"><FileText size={18} weight="bold" /></div>
        <span>Naya</span>
        <button className="close-nav" onClick={onClose} aria-label="Fermer"><X size={18} /></button>
      </div>

      <button className="new-claim" onClick={() => { onNewClaim(); onClose() }}>
        <Plus size={17} weight="bold" />
        Nouvelle réclamation
      </button>

      <nav aria-label="Navigation principale">
        <span className="nav-label">ESPACE</span>
        <button className="nav-item active"><ChatCircleDots size={18} weight="fill" />Assistant</button>
      </nav>

      <section className="history-list" aria-labelledby="history-title">
        <div className="history-title" id="history-title"><FolderSimple size={15} /><span>Dossiers récents</span></div>
        {conversations.length === 0 && <p>Aucune réclamation enregistrée.</p>}
        {conversations.map((conversation) => <button
          className={`history-item ${conversation.id === activeId ? 'active' : ''}`}
          key={conversation.id}
          onClick={() => { onSelectClaim(conversation.id); onClose() }}
        >
          <span>{conversation.title}</span>
          <small>{conversation.reference} · {conversation.completeness}%</small>
        </button>)}
      </section>

      <div className="sidebar-bottom">
        <div className="security-line"><ShieldCheck size={17} /><div><strong>Clé protégée</strong><span>Appels IA côté serveur</span></div></div>
        <a className="report-link" href="https://github.com/Aymaneerrachidi/textuelle/issues/new?title=%5BIncident%5D%20Naya&labels=bug" target="_blank" rel="noreferrer">
          <Bug size={16} /><span><strong>Signaler un problème</strong><small>Conserver le requestId affiché</small></span><ArrowSquareOut size={14} />
        </a>
        <p>Naya aide à préparer un dossier. Une vérification humaine reste nécessaire avant tout envoi.</p>
      </div>
    </aside>
  </>
}

function SourceLinks({ sources }) {
  if (!sources?.length) return null
  return <div className="sources" aria-label="Sources utilisées">
    {sources.map((source, index) => <a key={source.id} href={source.url} target="_blank" rel="noreferrer">
      <span>{index + 1}</span>
      <span>{source.authority}</span>
      <ArrowSquareOut size={13} />
    </a>)}
  </div>
}

function LetterModal({ letter, onClose }) {
  const [copied, setCopied] = useState(false)
  if (!letter) return null
  const copyLetter = async () => {
    await navigator.clipboard.writeText(`${letter.subject}\n\n${letter.body}`)
    setCopied(true)
  }
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="letter-dialog" role="dialog" aria-modal="true" aria-labelledby="letter-title">
      <header><div><span>Brouillon</span><h2 id="letter-title">Votre réclamation</h2></div><button onClick={onClose} aria-label="Fermer"><X size={18} /></button></header>
      <div className="review-note"><WarningCircle size={18} /><p>Relisez les faits, les montants et le destinataire avant l’envoi.</p></div>
      <div className="letter-field"><label>Objet</label><div>{letter.subject}</div></div>
      <div className="letter-field"><label>Lettre</label><pre>{letter.body}</pre></div>
      <footer><span>Relecture humaine obligatoire</span><button onClick={copyLetter}><ClipboardText size={17} />{copied ? 'Copiée' : 'Copier'}</button></footer>
    </section>
  </div>
}

function ChatWorkspace({ initialConversationId, onOpenNav, onConversationReady, onConversationChanged }) {
  const [messages, setMessages] = useState([welcomeMessage])
  const [claim, setClaim] = useState(emptyClaim)
  const [conversationId, setConversationId] = useState(null)
  const [input, setInput] = useState('')
  const [status, setStatus] = useState('initializing')
  const [error, setError] = useState(null)
  const [retryPayload, setRetryPayload] = useState(null)
  const [aiInfo, setAiInfo] = useState(null)
  const [letter, setLetter] = useState(null)
  const [letterLoading, setLetterLoading] = useState(false)
  const [ratings, setRatings] = useState({})
  const threadRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    const conversationRequest = initialConversationId
      ? api.getConversation(initialConversationId)
      : api.createConversation()
    Promise.all([api.health(), conversationRequest])
      .then(([health, conversation]) => {
        if (cancelled) return
        setAiInfo(health)
        setConversationId(conversation.id)
        setClaim(conversation.claim)
        setMessages(conversation.messages.length ? conversation.messages : [welcomeMessage])
        setStatus('ready')
        onConversationReady(conversation)
      })
      .catch((issue) => {
        if (cancelled) return
        setError(issue)
        setStatus('error')
      })
    return () => { cancelled = true }
  }, [initialConversationId, onConversationReady])

  useEffect(() => {
    const thread = threadRef.current
    if (thread) thread.scrollTo({ top: thread.scrollHeight, behavior: messages.length > 1 ? 'smooth' : 'auto' })
  }, [messages, status])

  const sendMessage = async (payload = null) => {
    const message = payload?.message || input.trim()
    const idempotencyKey = payload?.idempotencyKey || crypto.randomUUID()
    if (!message || !conversationId || status === 'sending') return

    if (!payload) {
      setMessages((current) => [...current, {
        id: `local-${idempotencyKey}`, role: 'user', content: message,
        createdAt: new Date().toISOString(), sources: [],
      }])
      setInput('')
    }

    setError(null)
    setStatus('sending')
    setRetryPayload({ message, idempotencyKey })
    try {
      const response = await api.sendMessage(conversationId, message, idempotencyKey)
      setMessages((current) => [...current, response.assistant])
      setClaim(response.claim)
      setRetryPayload(null)
      setStatus('ready')
      onConversationChanged()
    } catch (issue) {
      setError(issue)
      setStatus('error')
    }
  }

  const generateLetter = async () => {
    setLetterLoading(true)
    setError(null)
    try {
      setLetter(await api.generateLetter(conversationId))
      setClaim((current) => ({ ...current, status: 'generated' }))
      onConversationChanged()
    }
    catch (issue) { setError(issue) }
    finally { setLetterLoading(false) }
  }

  const rate = async (messageId, rating) => {
    setRatings((current) => ({ ...current, [messageId]: rating }))
    try { await api.feedback({ conversationId, messageId, rating, comment: '' }) }
    catch { /* feedback never interrupts the claim flow */ }
  }

  const route = [claim.origin, claim.destination].filter(Boolean).join(' → ')
  const configured = aiInfo?.aiConfigured

  return <main className="product-shell">
    <header className="topbar">
      <button className="menu-button" onClick={onOpenNav} aria-label="Ouvrir le menu"><List size={21} /></button>
      <div className="crumb"><span>Réclamation</span><CaretRight size={13} /><strong>{claim.reference}</strong></div>
      <div className={`model-state ${aiInfo && !configured ? 'error' : ''}`}>
        <span />
        {aiInfo === null ? 'Connexion' : configured ? 'IA connectée' : 'IA non configurée'}
      </div>
    </header>

    <div className="workspace">
      <section className="conversation">
        <div className="conversation-heading">
          <h1>Décrivez votre situation.</h1>
          <p>Répondez naturellement. Les informations utiles seront classées dans le dossier.</p>
        </div>

        <div className="thread" ref={threadRef} aria-live="polite">
          {messages.map((message) => <article className={`message ${message.role}`} key={message.id}>
            <div className="message-label"><strong>{message.role === 'assistant' ? 'Naya' : 'Vous'}</strong><time>{formatTime(message.createdAt)}</time></div>
            <div className="message-content">{message.content}</div>
            <SourceLinks sources={message.sources} />
            {message.role === 'assistant' && message.id !== 'welcome' && <div className="rating-actions">
              <span>Cette réponse est-elle utile ?</span>
              <button className={ratings[message.id] === 'positive' ? 'selected' : ''} onClick={() => rate(message.id, 'positive')} aria-label="Réponse utile"><ThumbsUp size={14} weight={ratings[message.id] === 'positive' ? 'fill' : 'regular'} /></button>
              <button className={ratings[message.id] === 'negative' ? 'selected' : ''} onClick={() => rate(message.id, 'negative')} aria-label="Réponse à améliorer"><ThumbsDown size={14} weight={ratings[message.id] === 'negative' ? 'fill' : 'regular'} /></button>
            </div>}
          </article>)}

          {messages.length === 1 && <div className="prompt-list">
            <span>Exemples</span>
            <div>{prompts.map(([label, message]) => <button key={label} disabled={!conversationId} onClick={() => sendMessage({ message, idempotencyKey: crypto.randomUUID() })}><span>{label}</span><CaretRight size={14} /></button>)}</div>
          </div>}

          {status === 'initializing' && <div className="loading-lines" aria-label="Initialisation"><i /><i /><i /></div>}
          {status === 'sending' && <div className="thinking"><span /><span /><span /><strong>Analyse en cours</strong></div>}
        </div>

        <div className="composer-area">
          {error && <div className="inline-error"><WarningCircle size={18} /><div><strong>La réponse n’a pas été générée</strong><span>{error.message}</span></div>{retryPayload && error.retryable && <button onClick={() => sendMessage(retryPayload)}>Réessayer</button>}</div>}
          <div className="composer-field">
            <label htmlFor="claim-message">Votre message</label>
            <div className="composer-box">
              <textarea id="claim-message" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage() } }} rows="2" maxLength="4000" disabled={status === 'initializing'} placeholder="Dates, vol, dépenses, échanges avec la compagnie..." />
              <button onClick={() => sendMessage()} disabled={!input.trim() || !conversationId || status === 'sending'} aria-label="Envoyer"><ArrowUp size={18} weight="bold" /></button>
            </div>
            <div className="composer-help"><span>Entrée pour envoyer. Maj + Entrée pour une nouvelle ligne.</span><span>{input.length}/4000</span></div>
          </div>
        </div>
      </section>

      <aside className="case-file">
        <div className="case-head"><div><span>Dossier</span><h2>{claim.incidentType || 'Nouvelle réclamation'}</h2></div><button aria-label="Options"><DotsThree size={20} weight="bold" /></button></div>
        <div className="case-status"><span>{statusLabels[claim.status]}</span><strong>{claim.completeness}%</strong></div>
        <div className="progress" aria-label={`Dossier complété à ${claim.completeness}%`}><i style={{ width: `${claim.completeness}%` }} /></div>

        {claim.completeness === 0 ? <div className="case-empty">
          <FileText size={25} />
          <strong>Aucun fait confirmé</strong>
          <p>Le dossier se remplira pendant la conversation.</p>
        </div> : <section className="facts">
          <h3>Faits confirmés</h3>
          <dl>
            <div><dt>Compagnie</dt><dd>{claim.company || 'À préciser'}</dd></div>
            <div><dt>Vol</dt><dd>{claim.flightNumber || 'À préciser'}</dd></div>
            <div><dt>Trajet</dt><dd>{route || 'À préciser'}</dd></div>
            <div><dt>Date</dt><dd>{claim.incidentDate || 'À préciser'}</dd></div>
            <div><dt>Demande</dt><dd>{claim.desiredResolution || 'À préciser'}</dd></div>
          </dl>
        </section>}

        <section className="quality">
          <h3>Contrôle</h3>
          <div><CheckCircle size={18} weight="fill" /><p><strong>Sources officielles</strong><span>Les références apparaissent sous chaque réponse.</span></p></div>
          {claim.reviewReasons.map((reason) => <div className="quality-warning" key={reason}><WarningCircle size={17} /><p>{reason}</p></div>)}
        </section>

        <div className="case-action">
          <button disabled={claim.completeness < 80 || letterLoading} onClick={generateLetter}><Sparkle size={17} weight="fill" />{letterLoading ? 'Génération...' : 'Générer la lettre'}</button>
          <span>Disponible lorsque le dossier atteint 80 %.</span>
        </div>
      </aside>
    </div>
    <LetterModal letter={letter} onClose={() => setLetter(null)} />
  </main>
}

export default function App() {
  const [navOpen, setNavOpen] = useState(false)
  const [workspace, setWorkspace] = useState({ key: 1, conversationId: null })
  const [activeId, setActiveId] = useState(null)
  const [conversations, setConversations] = useState([])

  const refreshConversations = useCallback(() => {
    api.listConversations().then(setConversations).catch(() => {})
  }, [])

  useEffect(() => { refreshConversations() }, [refreshConversations])

  const handleConversationReady = useCallback((conversation) => {
    setActiveId(conversation.id)
    refreshConversations()
  }, [refreshConversations])

  const newClaim = () => {
    setActiveId(null)
    setWorkspace((current) => ({ key: current.key + 1, conversationId: null }))
  }

  const selectClaim = (conversationId) => {
    if (conversationId === activeId) return
    setActiveId(conversationId)
    setWorkspace((current) => ({ key: current.key + 1, conversationId }))
  }

  return <div className="app-shell">
    <Sidebar
      open={navOpen}
      onClose={() => setNavOpen(false)}
      onNewClaim={newClaim}
      conversations={conversations}
      activeId={activeId}
      onSelectClaim={selectClaim}
    />
    <ChatWorkspace
      key={workspace.key}
      initialConversationId={workspace.conversationId}
      onOpenNav={() => setNavOpen(true)}
      onConversationReady={handleConversationReady}
      onConversationChanged={refreshConversations}
    />
  </div>
}
