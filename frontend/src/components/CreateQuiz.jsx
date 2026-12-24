import { useState } from 'react'
import { api } from '../lib/api'
import ErrorText from './ErrorText'

export default function CreateQuiz({ books, onCreated }) {
  const [bookId, setBookId] = useState('')
  const [fromPage, setFromPage] = useState(1)
  const [toPage, setToPage] = useState(3)
  const [count, setCount] = useState(5)
  const [difficulty, setDifficulty] = useState('easy')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (books.length === 0) {
    return <p className="muted">Upload a book first, then you can make a quiz from it.</p>
  }

  const currentId = bookId || books[0].id
  const book = books.find((b) => b.id === currentId)

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res = await api.post('/quizzes', {
        bookId: currentId,
        fromPage: Number(fromPage),
        toPage: Number(toPage),
        count: Number(count),
        difficulty,
      })
      onCreated(res.data.quiz)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not make the quiz')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      <label>
        Book
        <select value={currentId} onChange={(e) => setBookId(e.target.value)}>
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title} ({b.pageCount} pages)
            </option>
          ))}
        </select>
      </label>

      <div className="row">
        <label>
          From page
          <input type="number" min="1" max={book.pageCount} value={fromPage}
            onChange={(e) => setFromPage(e.target.value)} required />
        </label>
        <label>
          To page
          <input type="number" min="1" max={book.pageCount} value={toPage}
            onChange={(e) => setToPage(e.target.value)} required />
        </label>
      </div>
      <p className="muted small">Up to 10 pages at a time.</p>

      <div className="row">
        <label>
          Questions
          <input type="number" min="1" max="15" value={count}
            onChange={(e) => setCount(e.target.value)} required />
        </label>
        <label>
          Difficulty
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
      </div>

      <button disabled={busy}>{busy ? 'Writing your questions…' : 'Make quiz'}</button>
      {busy && <p className="muted small">This can take up to a minute.</p>}
      <ErrorText message={error} />
    </form>
  )
}