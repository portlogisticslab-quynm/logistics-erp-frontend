import {createContext, useContext} from 'react'
import type {Permission, User} from './types'

export interface Session {user: User | null; setUser: (u: User) => void}

export const SessionContext = createContext<Session>({user: null, setUser: () => {}})

export const useSession = () => useContext(SessionContext)

/** `can('finance.edit')`: whether the signed-in user's role grants a permission. The backend enforces the same rules. */
export function useCan() {
  const {user} = useSession()
  return (perm: Permission) => !!user?.permissions?.includes(perm)
}
