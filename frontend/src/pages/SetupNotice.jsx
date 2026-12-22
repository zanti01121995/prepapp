import { useEffect, useState } from 'react'
import { api } from '../lib/api'

// Shown until the Firebase web config is added to frontend/.env.
export default function SetupNotice() {
  const [health, setHealth] = useState(null)

  useEffect(() => {
    api
      .get('/health')
      .then((res) => setHealth(res.data))
      .catch(() => setHealth({ success: false }))
  }, [])

  return (
    <section className="card">
      <h1>Almost there</h1>
      <p>
        Firebase is not configured yet. Copy <code>frontend/.env.example</code> to{' '}
        <code>frontend/.env</code>, fill in your Firebase web app config, and restart{' '}
        <code>npm run dev</code>.
      </p>
      <p className="muted">
        Backend:{' '}
        {health === null
          ? 'checking…'
          : health.success
            ? `${health.message} (Firebase Admin ${health.firebase})`
            : 'not reachable on http://localhost:5000'}
      </p>
    </section>
  )
}
