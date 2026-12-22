import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Layout() {
  const { user, logout } = useAuth()
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">PrepApp</Link>
        {user && (
          <nav>
            <span className="muted">{user.displayName || user.email}</span>
            <button className="link" onClick={logout}>Log out</button>
          </nav>
        )}
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  )
}
