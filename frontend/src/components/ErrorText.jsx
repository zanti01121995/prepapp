import { Link } from 'react-router-dom'

// An error line. When the message is a plan-limit message, it also links to the plans.
export default function ErrorText({ message }) {
  if (!message) return null
  return (
    <p className="error">
      {message}
      {message.includes('limit reached') && (
        <>
          {' '}
          <Link to="/pricing">See plans</Link>
        </>
      )}
    </p>
  )
}
