import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthShell from '../../components/AuthShell'
import { useAuth } from '../../auth/useAuth'

export default function SignIn() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(email.trim(), password)
      navigate('/account', { replace: true })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-in failed'
      setError(
        /cannot reach|failed to fetch|network/i.test(message)
          ? 'Cannot reach the HoneyFinder API. Confirm the local server is running, then try again.'
          : message,
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      mode="sign-in"
      title="Sign in"
      subtitle={
        user
          ? `Signed in as ${user.displayName} (${user.role}).`
          : 'Sign in with a HoneyFinder account. Sessions use an httpOnly cookie (not localStorage).'
      }
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            className="input"
            type="email"
            name="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="auth-password-row">
            <input
              id="password"
              className="input"
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="btn btn-ghost btn-sm auth-password-toggle"
              aria-pressed={showPassword}
              aria-controls="password"
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <div className="auth-inline-row">
          <Link to="/forgot-password" className="auth-inline-link">
            Forgot password?
          </Link>
        </div>

        {error ? (
          <p className="text-orange" role="alert">
            {error}
          </p>
        ) : null}

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <div className="auth-links">
        <Link to="/discover" className="auth-guest-link">
          Browse as guest
        </Link>
        <p className="auth-switch">
          New here? <Link to="/create-account">Create an account</Link>
        </p>
      </div>
    </AuthShell>
  )
}
