import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
 
export default function QuizPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [quiz, setQuiz] = useState(null)
  const [error, setError] = useState('')
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState([])
  const [busy, setBusy] = useState(false)
 
  useEffect(() => {
    api
      .get(`/quizzes/${id}`)
      .then((res) => {
        setQuiz(res.data.quiz)
        // null means "not answered yet"
        setAnswers(res.data.quiz.questions.map(() => null))
      })
      .catch((err) => setError(err.response?.data?.message || 'Could not load this quiz'))
  }, [id])
 
  if (error) {
    return (
      <section className="card">
        <p className="error">{error}</p>
        <Link to="/">Back to dashboard</Link>
      </section>
    )
  }
  if (!quiz) return <p className="center">Loading…</p>
 
  const total = quiz.questions.length
  const question = quiz.questions[index]
  const isLast = index === total - 1
  const unanswered = answers.filter((a) => a === null).length
 
  const choose = (optionIndex) => {
    setAnswers(answers.map((a, i) => (i === index ? optionIndex : a)))
  }
 
  const submit = async () => {
    if (unanswered > 0 && !window.confirm(`${unanswered} question(s) are unanswered. Submit anyway?`)) {
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await api.post('/attempts', { quizId: quiz.id, answers })
      navigate(`/results/${res.data.attempt.id}`)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit your answers')
      setBusy(false)
    }
  }
 
  return (
    <section>
      <p className="muted small">
        Question {index + 1} of {total}
      </p>
      <div className="progress">
        <div style={{ width: `${((index + 1) / total) * 100}%` }} />
      </div>
 
      <h1 className="question">{question.question}</h1>
 
      <div className="options">
        {question.options.map((option, i) => (
          <button
            key={i}
            type="button"
            className={`option${answers[index] === i ? ' selected' : ''}`}
            onClick={() => choose(i)}
          >
            {option}
          </button>
        ))}
      </div>
 
      <div className="quiz-nav">
        <button
          type="button"
          className="secondary"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          Back
        </button>
        {isLast ? (
          <button type="button" disabled={busy} onClick={submit}>
            {busy ? 'Scoring…' : 'Submit'}
          </button>
        ) : (
          <button type="button" onClick={() => setIndex(index + 1)}>
            Next
          </button>
        )}
      </div>
    </section>
  )
}
 