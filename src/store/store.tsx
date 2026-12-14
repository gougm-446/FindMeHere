import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import type { User, Circle, CircleMember } from '@/lib/types'
import { getCurrentUser } from '@/lib/auth'
import { getUserCircles, getMemberStatus } from '@/lib/cloud'

interface AppState {
  user: User | null
  activeCircle: Circle | null
  activeMember: CircleMember | null
  myCircles: Circle[]
  loading: boolean
  error: string | null
}

interface AppActions {
  setUser: (user: User | null) => void
  refreshUser: () => Promise<void>
  setActiveCircle: (circle: Circle | null) => void
  setMyCircles: (circles: Circle[]) => void
  refreshMyCircles: () => Promise<void>
  switchCircle: (circle: Circle) => Promise<void>
  clearError: () => void
}

const StateContext = createContext<AppState>({
  user: null,
  activeCircle: null,
  activeMember: null,
  myCircles: [],
  loading: true,
  error: null,
})

const ActionsContext = createContext<AppActions>({
  setUser: () => {},
  refreshUser: async () => {},
  setActiveCircle: () => {},
  setMyCircles: () => {},
  refreshMyCircles: async () => {},
  switchCircle: async () => {},
  clearError: () => {},
})

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [activeCircle, setActiveCircle] = useState<Circle | null>(null)
  const [activeMember, setActiveMember] = useState<CircleMember | null>(null)
  const [myCircles, setMyCircles] = useState<Circle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const clearError = useCallback(() => setError(null), [])

  const refreshUser = useCallback(async () => {
    const u = await getCurrentUser()
    setUser(u)
    setError(null)
  }, [])

  const refreshMyCircles = useCallback(async () => {
    if (!user) return
    try {
      const circles = await getUserCircles(user._id)
      setMyCircles(circles)
    } catch (e) {
      console.error('refreshMyCircles error:', e)
    }
  }, [user])

  const switchCircle = useCallback(async (circle: Circle) => {
    if (!user) return
    setActiveCircle(circle)

    const member = await getMemberStatus(circle._id, user._id)
    setActiveMember(member || null)
    if (member) {
      setMyCircles(prev => [circle, ...prev.filter(c => c._id !== circle._id)])
    }
  }, [user])

  // 初始化
  useEffect(() => {
    ;(async () => {
      await refreshUser()
      setLoading(false)
    })()
  }, [refreshUser])

  // 用户登录后加载圈子
  useEffect(() => {
    if (user) {
      refreshMyCircles()
    }
  }, [user, refreshMyCircles])

  // 当有圈子但没有活跃圈子时，默认选中第一个
  useEffect(() => {
    if (!activeCircle && myCircles.length > 0) {
      switchCircle(myCircles[0])
    }
  }, [myCircles, activeCircle, switchCircle])

  return (
    <StateContext.Provider value={{ user, activeCircle, activeMember, myCircles, loading, error }}>
      <ActionsContext.Provider value={{ setUser, refreshUser, setActiveCircle, setMyCircles, refreshMyCircles, switchCircle, clearError }}>
        {children}
      </ActionsContext.Provider>
    </StateContext.Provider>
  )
}

export function useAppState() {
  return useContext(StateContext)
}

export function useAppActions() {
  return useContext(ActionsContext)
}

// 兼容旧版 store.ts 的导出（保持向后兼容）
export { getUserCircles, getMemberStatus } from '@/lib/cloud'

