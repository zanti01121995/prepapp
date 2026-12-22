import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'

export default function ResultsPage() {
  const { id } = useParams()
  const [attempt, setAttempt] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get(`/attempts/${id}`)
      .then((res) => setAttempt(res.data.attempt))
      .catch((err) => setError(err.response?.data?.message || 'Could not load this result'))
  }, [id])

  if (error) {
    return (
      <section className="card">
        <p className="error">{error}</p>
        <Link to="/">Back to dashboard</Link>
      </section>
    )
  }
  if (!attempt) return <p className="center">Loading…</p>

  const percent = Math.round((attempt.score / attempt.total) * 100)

  return (
    <section>
      <div className="card center-card">
        <h1>
          {attempt.score} / {attempt.total}
        </h1>
        <p className="muted">{percent}% correct</p>
        <Link to="/">Back to dashboard</Link>
      </div>

      {attempt.review.map((item, n) => (
        <article key={n} className={`card review ${item.correct ? 'right' : 'wrong'}`}>
          <p className="muted small">
            Question {n + 1} · page {item.page}
          </p>
          <h2>{item.question}</h2>
          <ul className="review-options">
            {item.options.map((option, i) => {
              const isRight = i === item.correctIndex
              const isMine = i === item.yourIndex
              const cls = isRight ? 'is-correct' : isMine ? 'is-wrong' : ''
              return (
                <li key={i} className={cls}>
                  {option}
                  {isRight && ' ✓'}
                  {isMine && !isRight && ' (your answer)'}
                </li>
              )
            })}
          </ul>
          {item.yourIndex === null && <p className="muted small">You skipped this one.</p>}
          <p className="explanation">{item.explanation}</p>
        </article>
      ))}
    </section>
  )
}
