import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import AuthShell from '../../components/AuthShell'
import { forgotPassword, resetPassword } from '../../api/client'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleRequest(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const res = await forgotPassword(email.trim())
      setMessage(
        `${res.message} (emailDelivery: ${res.emailDelivery})${
          res.devPasswordResetToken
            ? ` Dev token available — paste below to reset locally.`
            : ''
        }`,
      )
      if (res.devPasswordResetToken) setToken(res.devPasswordResetToken)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed')
    } finally {
      setBusy(false)
    }
  }

  async function handleReset(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await resetPassword(token.trim(), newPassword)
      setMessage('Password updated. You can sign in with the new password.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      mode="forgot-password"
      title="Forgot password"
      subtitle="If outbound email is not configured, the API will say so explicitly and will not claim a message was sent."
    >
      <form className="auth-form" onSubmit={handleRequest}>
        <div className="field">
          <label htmlFor="email">Account email</label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          Request reset
        </button>
      </form>

      <form className="auth-form auth-form-follow" onSubmit={handleReset}>
        <div className="field">
          <label htmlFor="token">Reset token</label>
          <input
            id="token"
            className="input"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="newPassword">New password</label>
          <input
            id="newPassword"
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={10}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-secondary btn-block" disabled={busy}>
          Set new password
        </button>
      </form>

      {message ? (
        <p role="status" className="text-dim auth-status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="text-orange auth-status" role="alert">
          {error}
        </p>
      ) : null}

      <div className="auth-links">
        <Link to="/discover" className="auth-guest-link">
          Browse as guest
        </Link>
        <p className="auth-switch">
          Remembered it? <Link to="/sign-in">Back to sign in</Link>
        </p>
      </div>
    </AuthShell>
  )
}
