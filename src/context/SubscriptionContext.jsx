import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import { fetchSubscriptions, followItem, unfollowItem } from '../lib/subscriptions'

const Ctx = createContext(null)

export function SubscriptionProvider({ children }) {
  const { user } = useAuth()
  const [authors,  setAuthors]  = useState(new Set())
  const [topics,   setTopics]   = useState(new Set())
  const [keywords, setKeywords] = useState(new Set())

  useEffect(() => {
    if (!user) {
      setAuthors(new Set())
      setTopics(new Set())
      setKeywords(new Set())
      return
    }
    fetchSubscriptions(user.id)
      .then(rows => {
        setAuthors(new Set(rows.filter(r => r.type === 'author').map(r => r.value)))
        setTopics(new Set(rows.filter(r => r.type === 'topic').map(r => r.value)))
        setKeywords(new Set(rows.filter(r => r.type === 'keyword').map(r => r.value)))
      })
      .catch(() => {})
  }, [user])

  const isFollowing = useCallback((type, value) => {
    if (type === 'author')  return authors.has(value)
    if (type === 'topic')   return topics.has(value)
    if (type === 'keyword') return keywords.has(value)
    return false
  }, [authors, topics, keywords])

  const follow = useCallback(async (type, value) => {
    if (!user) return
    const setter = type === 'author' ? setAuthors : type === 'topic' ? setTopics : setKeywords
    setter(prev => new Set([...prev, value]))
    try {
      await followItem(user.id, type, value)
    } catch {
      setter(prev => { const s = new Set(prev); s.delete(value); return s })
    }
  }, [user])

  const unfollow = useCallback(async (type, value) => {
    if (!user) return
    const setter = type === 'author' ? setAuthors : type === 'topic' ? setTopics : setKeywords
    setter(prev => { const s = new Set(prev); s.delete(value); return s })
    try {
      await unfollowItem(user.id, type, value)
    } catch {
      setter(prev => new Set([...prev, value]))
    }
  }, [user])

  return (
    <Ctx.Provider value={{ authors, topics, keywords, isFollowing, follow, unfollow }}>
      {children}
    </Ctx.Provider>
  )
}

export function useSubscriptions() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useSubscriptions must be used within SubscriptionProvider')
  return ctx
}
