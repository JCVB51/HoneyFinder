import type { ReactNode } from 'react'

type PrototypeNoticeProps = {
  title?: string
  children: ReactNode
}

export default function PrototypeNotice({
  title = 'Prototype preview',
  children,
}: PrototypeNoticeProps) {
  return (
    <div className="prototype-notice" role="status">
      <div>
        <strong>{title}</strong>
        <div>{children}</div>
      </div>
    </div>
  )
}
