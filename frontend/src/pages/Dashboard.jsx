import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import UploadBook from '../components/UploadBook'
import CreateQuiz from '../components/CreateQuiz'
import PlanCard from '../components/PlanCard'
 
export default function Dashboard() {
  const { user } = useAuth()
  const [profile, setProfile] = useState(null)
  const [books, setBooks] = useState([])
  const [usage, setUsage] = useState(null)
  const navigate = useNavigate()
  const [attempts, setAttempts] = useState([])
  const [error, setError] = useState('')
 
  const loadBooks = useCallback(() => {
    api
      .get('/books')
      .then((res) => setBooks(res.data.books))
      .catch((err) => setError(err.response?.data?.message || 'Could not load books'))
    api
      .get('/usage')
      .then((res) => setUsage(res.data.usage))
      .catch(() => {})
  }, [])
 
  useEffect(() => {
    api
      .get('/users/me')
      .then((res) => setProfile(res.data.user))
      .catch((err) => setError(err.response?.data?.message || 'Could not reach the API'))
    api
      .get('/attempts')
      .then((res) => setAttempts(res.data.attempts))
      .catch(() => {})
    loadBooks()
  }, [loadBooks])
 
  const revise = async (bookId) => {
    setError('')
    try {
      const res = await api.post('/quizzes/revision', { bookId, count: 10 })
      navigate(`/quiz/${res.data.quiz.id}`)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not make a revision quiz')
    }
  }

  return (
    <section>
      <h1>Hi {user.displayName || 'there'} 👋</h1>
      <p className="muted">Upload a book or PDF and PrepApp will turn it into practice quizzes.</p>
 
      <div className="grid">
        <div className="card">
          <h2>Your library</h2>
          <UploadBook onUploaded={loadBooks} />
          {books.length === 0 ? (
            <p className="muted">No books yet. Upload your first PDF above.</p>
          ) : (
            <ul className="book-list">
              {books.map((book) => (
                <li key={book.id}>
                  <strong>{book.title}</strong>
                  <span className="muted">
                    {book.pageCount} pages · <Link to={`/tutor/${book.id}`}>Ask the book</Link> ·{' '}
                    <button type="button" className="link-button" onClick={() => revise(book.id)}>
                      Revise mistakes
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <PlanCard reloadKey={books.length} />
        <div className="card">
          <h2>Make a quiz</h2>
          <CreateQuiz books={books} onCreated={(quiz) => navigate(`/quiz/${quiz.id}`)} />
        </div>
        <div className="card">
          <h2>Progress</h2>
          {attempts.length === 0 ? (
            <p className="muted">Take a quiz to see your scores here.</p>
          ) : (
            <ul className="book-list">
              {attempts.slice(0, 5).map((a) => (
                <li key={a.id}>
                  <Link to={`/results/${a.id}`}>
                    {books.find((b) => b.id === a.bookId)?.title || 'Quiz'}
                  </Link>
                  <span className="muted">
                    {a.score}/{a.total} · {new Date(a.createdAt).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
 
      <p className="muted small">
        {profile && `Plan: ${profile.plan}`}
        {usage && ` · ${usage.uploads} uploads, ${usage.pagesProcessed} pages read`}
        {error && `Error: ${error}`}
      </p>
    </section>
  )
}
 