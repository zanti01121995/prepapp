import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'

// Razorpay's checkout window comes from their script. Load it once, when first needed.
function loadCheckout() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve()
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = resolve
    script.onerror = () => reject(new Error('Could not load the payment window'))
    document.body.appendChild(script)
  })
}

export default function PricingPage() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [current, setCurrent] = useState('free')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')

  useEffect(() => {
    Promise.all([api.get('/plan/all'), api.get('/plan')])
      .then(([all, mine]) => {
        setData(all.data)
        setCurrent(mine.data.plan.plan)
      })
      .catch((err) => setError(err.response?.data?.message || 'Could not load the plans'))
  }, [])

  const buy = async (productId) => {
    setError('')
    setMessage('')
    setBusy(productId)
    try {
      // 1. Our server creates the order and decides the price.
      const res = await api.post('/payments/order', { productId })
      const order = res.data
      await loadCheckout()

      // 2. Razorpay's window takes the payment.
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'PrepApp',
        description: order.label,
        order_id: order.orderId,
        prefill: { email: user.email },
        handler: async (paid) => {
          // paid has razorpay_payment_id, razorpay_order_id and razorpay_signature.
          // Our server checks the signature before it switches the plan on.
          try {
            const res = await api.post('/payments/verify', paid)
            setCurrent(res.data.plan)
            setMessage(
              'Payment verified! Your plan is active until ' +
                new Date(res.data.planExpiresAt).toLocaleDateString() +
                '.'
            )
          } catch (err) {
            setError(err.response?.data?.message || 'We could not verify the payment')
          }
        },
      })
      checkout.on('payment.failed', (failure) => {
        setError(failure.error?.description || 'The payment failed')
      })
      checkout.open()
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Could not start the payment')
    } finally {
      setBusy('')
    }
  }

  if (!data) {
    return error ? <p className="error">{error}</p> : <p className="center">Loading…</p>
  }

  return (
    <section>
      <h1>Plans</h1>
      <p className="muted">Start free. Upgrade when you need more books, quizzes or tutor questions.</p>
      <div className="plans">
        {data.plans.map((p) => (
          <div key={p.id} className={p.id === current ? 'card plan current' : 'card plan'}>
            <h2>{p.label}</h2>
            <div className="price">{p.priceInr === 0 ? 'Free' : `₹${p.priceInr} / 30 days`}</div>
            <ul>
              <li>{p.books} books</li>
              <li>{p.quizzesPerMonth} quizzes a month</li>
              <li>{p.tutorQuestionsPerMonth} tutor questions a month</li>
            </ul>
            {p.id === current && <button disabled>Your plan</button>}
            {data.products
              .filter((product) => product.plan === p.id)
              .map((product) => (
                <button
                  key={product.id}
                  className="secondary"
                  disabled={busy !== ''}
                  onClick={() => buy(product.id)}
                >
                  {busy === product.id ? 'Opening…' : `${product.label}: ₹${product.priceInr}`}
                </button>
              ))}
          </div>
        ))}
      </div>
      {message && <p className="success">{message}</p>}
      {error && <p className="error">{error}</p>}
      <p className="muted small">Payments are in test mode: no real money moves.</p>
      <Link to="/">Back to dashboard</Link>
    </section>
  )
}
