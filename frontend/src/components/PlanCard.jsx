import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'

const ROWS = [
  ['books', 'Books'],
  ['quizzes', 'Quizzes this month'],
  ['tutor', 'Tutor questions this month'],
]

export default function PlanCard({ reloadKey }) {
  const [plan, setPlan] = useState(null)

  useEffect(() => {
    api
      .get('/plan')
      .then((res) => setPlan(res.data.plan))
      .catch(() => {})
  }, [reloadKey])

  if (!plan) return null

  return (
    <div className="card">
      <h2>{plan.label} plan</h2>
      {plan.expiresAt && (
        <p className="muted small">Active until {new Date(plan.expiresAt).toLocaleDateString()}</p>
      )}
      {ROWS.map(([kind, label]) => {
        const { used, max } = plan.limits[kind]
        const percent = Math.min(100, Math.round((used / max) * 100))
        return (
          <div className="usage-row" key={kind}>
            <span className="small">
              {label}: {used} of {max}
            </span>
            <div className={percent >= 100 ? 'bar full' : 'bar'}>
              <div style={{ width: `${percent}%` }} />
            </div>
          </div>
        )
      })}
      <p>
        <Link to="/pricing">See plans</Link>
      </p>
    </div>
  )
}
