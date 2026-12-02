type StatusTone = 'neutral' | 'gold' | 'amber' | 'orange' | 'magenta'

type StatusBadgeProps = {
  children: string
  tone?: StatusTone
}

export default function StatusBadge({ children, tone = 'neutral' }: StatusBadgeProps) {
  return <span className={`status-badge status-badge-${tone}`}>{children}</span>
}
