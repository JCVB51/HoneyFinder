import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'

const RADIUS_OPTIONS = [5, 10, 25, 50, 100] as const

type SearchFormProps = {
  initialZip?: string
  initialMiles?: number
  /** If true, navigate to /discover with query params. If false, call onSearch. */
  navigateOnSubmit?: boolean
  onSearch?: (zip: string, miles: number) => void
  submitLabel?: string
  idPrefix?: string
}

export default function SearchForm({
  initialZip = '',
  initialMiles = 10,
  navigateOnSubmit = true,
  onSearch,
  submitLabel = 'Search',
  idPrefix = 'search',
}: SearchFormProps) {
  const navigate = useNavigate()
  const [zip, setZip] = useState(initialZip)
  const [miles, setMiles] = useState(initialMiles)
  const [localError, setLocalError] = useState<string | null>(null)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = zip.trim()
    if (!/^\d{5}$/.test(trimmed)) {
      setLocalError('Enter a 5-digit ZIP code.')
      return
    }
    setLocalError(null)
    if (navigateOnSubmit) {
      navigate(`/discover?zip=${encodeURIComponent(trimmed)}&miles=${miles}`)
      return
    }
    onSearch?.(trimmed, miles)
  }

  return (
    <form className="search-bar" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor={`${idPrefix}-zip`}>ZIP code</label>
        <input
          id={`${idPrefix}-zip`}
          className="input"
          name="zip"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          placeholder="e.g. 93301"
          value={zip}
          onChange={(e) => setZip(e.target.value.replace(/\D/g, '').slice(0, 5))}
          aria-invalid={localError ? true : undefined}
          aria-describedby={localError ? `${idPrefix}-error` : `${idPrefix}-hint`}
        />
        <span id={`${idPrefix}-hint`} className="field-hint">
          5-digit U.S. ZIP
        </span>
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-miles`}>Radius</label>
        <select
          id={`${idPrefix}-miles`}
          className="select"
          name="miles"
          value={miles}
          onChange={(e) => setMiles(Number(e.target.value))}
        >
          {RADIUS_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {r} miles
            </option>
          ))}
        </select>
      </div>

      <button type="submit" className="btn btn-primary">
        {submitLabel}
      </button>

      {localError ? (
        <p id={`${idPrefix}-error`} className="text-orange" role="alert" style={{ gridColumn: '1 / -1' }}>
          {localError}
        </p>
      ) : null}
    </form>
  )
}
