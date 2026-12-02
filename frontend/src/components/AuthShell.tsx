import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

type AuthShellProps = {
  mode: 'sign-in' | 'create-account' | 'forgot-password'
  title: string
  subtitle: string
  children: ReactNode
}

function HoneycombTrace() {
  return (
    <svg
      className="auth-honey-trace"
      viewBox="0 0 220 140"
      width="220"
      height="140"
      aria-hidden="true"
      focusable="false"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          className="auth-honey-path auth-honey-path-a"
          d="M40 34 L70 18 L100 34 L100 66 L70 82 L40 66 Z"
        />
        <path
          className="auth-honey-path auth-honey-path-b"
          d="M100 34 L130 18 L160 34 L160 66 L130 82 L100 66 Z"
        />
        <path
          className="auth-honey-path auth-honey-path-c"
          d="M70 82 L100 66 L130 82 L130 114 L100 130 L70 114 Z"
        />
      </g>
    </svg>
  )
}

export default function AuthShell({ mode, title, subtitle, children }: AuthShellProps) {
  return (
    <div className={`auth-split auth-mode-${mode}`} data-auth-mode={mode}>
      <section className="auth-brand-pane" aria-label="HoneyFinder branding">
        <div className="auth-brand-overlay" aria-hidden="true" />
        <div className="auth-brand-content">
          <Link to="/" className="auth-brand-home">
            <img
              src="/assets/honeyfinder/honeyfinder-wordmark.png"
              alt="HoneyFinder"
              width={260}
              height={56}
            />
          </Link>
          <div className="auth-brand-feature">
            <img
              className="auth-brand-icon"
              src="/assets/honeyfinder/honeyfinder-icon.png"
              alt=""
              width={112}
              height={112}
            />
            <HoneycombTrace />
          </div>
          <p className="auth-brand-kicker">Local honey discovery</p>
          <p className="auth-brand-lede">
            Find sellers near your ZIP, browse public profiles, and connect outside the app.
          </p>
        </div>
      </section>

      <section className="auth-form-pane" aria-labelledby="auth-form-title">
        <div className="auth-form-scroll">
          <div key={mode} className="auth-form-surface auth-form-enter">
            <h1 id="auth-form-title">{title}</h1>
            <p className="auth-sub">{subtitle}</p>
            {children}
          </div>
        </div>
      </section>
    </div>
  )
}
