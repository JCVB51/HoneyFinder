import type { User } from '../api/client'

export type AuthState = {
  user: User | null
  seller: { id: number; businessName: string; status: string; zip: string; isActive: boolean } | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (input: {
    email: string
    password: string
    displayName: string
    role: 'consumer' | 'seller'
    zip?: string
    businessName?: string
  }) => Promise<{ emailDelivery: string; message: string }>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}
