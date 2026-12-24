import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { isFirebaseConfigured } from './lib/firebase'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import AuthForm from './pages/AuthForm'
import Dashboard from './pages/Dashboard'
import QuizPage from './pages/QuizPage'
import ResultsPage from './pages/ResultsPage'
import SetupNotice from './pages/SetupNotice'
import TutorPage from './pages/TutorPage'
import PricingPage from './pages/PricingPage'
 
export default function App() {
  if (!isFirebaseConfigured) {
    return (
      <main className="container">
        <SetupNotice />
      </main>
    )
  }
 
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/login" element={<AuthForm mode="login" />} />
            <Route path="/register" element={<AuthForm mode="register" />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quiz/:id"
              element={
                <ProtectedRoute>
                  <QuizPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/results/:id"
              element={
                <ProtectedRoute>
                  <ResultsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tutor/:bookId"
              element={
                <ProtectedRoute>
                  <TutorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pricing"
              element={
                <ProtectedRoute>
                  <PricingPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
 