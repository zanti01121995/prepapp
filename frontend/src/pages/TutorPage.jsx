import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import ErrorText from '../components/ErrorText'

function pagesText(s) {
  return s.pageStart === s.pageEnd ? `p. ${s.pageStart}` : `pp. ${s.pageStart}-${s.pageEnd}`
}

export default function TutorPage() {
  const { bookId } = useParams()
  const [book, setBook] = useState(null)
  const [messages, setMessages] = useState([]) // { role, content, sources? }
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef(null)

  const loadBook = () =>
    api
      .get('/books')
      .then((res) => {
        const found = res.data.books.find((b) => b.id === bookId)
        if (found) setBook(found)
        else setError('Book not found')
      })
      .catch((err) => setError(err.response?.data?.message || 'Could not load the book'))

  useEffect(() => {
    loadBook()
  }, [bookId])

  // Keep the newest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy])

  const prepare = async () => {
    setError('')
    setPreparing(true)
    try {
      await api.post(`/books/${bookId}/index`)
      await loadBook()
    } catch (err) {
      setError(err.response?.data?.message || 'Could not prepare the book')
    } finally {
      setPreparing(false)
    }
  }

  const send = async (e) => {
    e.preventDefault()
    const question = input.trim()
    if (question.length < 3 || busy) return
    setError('')
    setInput('')
    // The server keeps no chat, so we send the last few messages with each question.
    const history = messages.slice(-6).map((m) => ({ role: m.role, content: m.content }))
    setMessages((prev) => [...prev, { role: 'user', content: question }])
    setBusy(true)
    try {
      const res = await api.post('/tutor/ask', { bookId, question, history })
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.data.answer, sources: res.data.sources },
      ])
    } catch (err) {
      setError(err.response?.data?.message || 'The tutor could not answer. Try again.')
    } finally {
      setBusy(false)
    }
  }

  if (error && !book) {
    return (
      <section className="card">
        <ErrorText message={error} />
        <Link to="/">Back to dashboard</Link>
      </section>
    )
  }
  if (!book) return <p className="center">Loading…</p>

  if (book.indexStatus !== 'indexed') {
    return (
      <section className="card center-card">
        <h1>{book.title}</h1>
        <p className="muted">
          To answer questions, the tutor first needs to read and index this book once.
        </p>
        <button onClick={prepare} disabled={preparing}>
          {preparing ? 'Preparing… this can take a minute' : 'Prepare this book'}
        </button>
        <ErrorText message={error} />
        <p>
          <Link to="/">Back to dashboard</Link>
        </p>
      </section>
    )
  }

  return (
    <section className="chat">
      <div className="chat-head">
        <Link to="/">← Back</Link>
        <strong>{book.title}</strong>
      </div>

      <div className="chat-log">
        {messages.length === 0 && (
          <p className="muted">Ask anything about this book. Answers come only from its pages.</p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${m.role}`}>
            <div className="bubble-text">{m.content}</div>
            {m.sources && m.sources.length > 0 && (
              <div className="muted small">
                Read: {m.sources.map((s) => pagesText(s)).join(', ')}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="bubble assistant muted">Thinking…</div>}
        <ErrorText message={error} />
        <div ref={endRef} />
      </div>

      <form className="chat-form" onSubmit={send}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about this book…"
          maxLength={500}
        />
        <button disabled={busy || input.trim().length < 3}>Send</button>
      </form>
    </section>
  )
}
