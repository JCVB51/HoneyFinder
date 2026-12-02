import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthShell from '../../components/AuthShell'
import { useAuth } from '../../auth/useAuth'

type Role = 'consumer' | 'seller'

export default function CreateAccount() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState<Role>('consumer')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [zip, setZip] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      setBusy(false)
      return
    }
    if (!acceptTerms) {
      setError('Please acknowledge the demo terms before creating an account.')
      setBusy(false)
      return
    }

    try {
      const result = await register({
        email: email.trim(),
        password,
        displayName: displayName.trim(),
        role,
        zip: role === 'seller' ? zip.trim() : undefined,
        businessName: role === 'seller' ? businessName.trim() || undefined : undefined,
      })
      setInfo(`${result.message} (emailDelivery: ${result.emailDelivery})`)
      navigate(role === 'seller' ? '/seller' : '/account')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      mode="create-account"
      title="Create account"
      subtitle="Choose Consumer or Seller. Admin accounts cannot be created here. Seller profiles stay private until approved."
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <fieldset className="field auth-role-field">
          <legend>Account type</legend>
          <div className="role-options">
            <label className="role-option">
              <input
                type="radio"
                name="role"
                value="consumer"
                checked={role === 'consumer'}
                onChange={() => setRole('consumer')}
              />
              <span>
                <strong>Consumer</strong>
                <span>Save sellers, leave reviews, and manage notifications.</span>
              </span>
            </label>
            <label className="role-option">
              <input
                type="radio"
                name="role"
                value="seller"
                checked={role === 'seller'}
                onChange={() => setRole('seller')}
              />
              <span>
                <strong>Seller</strong>
                <span>Create a draft profile; public listing requires admin approval.</span>
              </span>
            </label>
          </div>
        </fieldset>

        <div className="auth-form-grid">
          <div className="field">
            <label htmlFor="name">Display name</label>
            <input
              id="name"
              className="input"
              name="name"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              className="input"
              type="email"
              name="email"
              autoComplete="email"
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
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={10}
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
            <span className="field-hint">At least 10 characters</span>
          </div>
          <div className="field">
            <label htmlFor="confirm-password">Confirm password</label>
            <input
              id="confirm-password"
              className="input"
              type={showPassword ? 'text' : 'password'}
              name="confirm-password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={10}
              required
            />
          </div>
        </div>

        {role === 'seller' ? (
          <div className="auth-form-grid">
            <div className="field">
              <label htmlFor="biz">Business name</label>
              <input
                id="biz"
                className="input"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Optional — defaults from display name"
              />
            </div>
            <div className="field">
              <label htmlFor="zip">Public ZIP</label>
              <input
                id="zip"
                className="input"
                inputMode="numeric"
                maxLength={5}
                value={zip}
                onChange={(e) => setZip(e.target.value.replace(/\D/g, '').slice(0, 5))}
                required
              />
              <span className="field-hint">Must exist in the local ZIP table (e.g. 93301)</span>
            </div>
          </div>
        ) : null}

        <label className="auth-terms">
          <input
            type="checkbox"
            checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)}
            required
          />
          <span>
            I understand this is a local demo build. Fake data only — no real payments, and origin
            claims are seller-provided.
          </span>
        </label>

        {error ? (
          <p className="text-orange" role="alert">
            {error}
          </p>
        ) : null}
        {info ? (
          <p role="status" className="text-dim">
            {info}
          </p>
        ) : null}

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Creating…' : `Create ${role} account`}
        </button>
      </form>

      <div className="auth-links">
        <Link to="/discover" className="auth-guest-link">
          Browse as guest
        </Link>
        <p className="auth-switch">
          Already have an account? <Link to="/sign-in">Sign in</Link>
        </p>
      </div>
    </AuthShell>
  )
}
