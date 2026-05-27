import { useEffect, useState } from 'react'
import { BookOpen, SlidersHorizontal, Bell, ChevronDown, LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchUnreadCount, subscribeToNotifications } from '../lib/notifications'
import NotificationsPanel from './NotificationsPanel'
import { supabase } from '../lib/supabase'

const NAVY = '#1B2A4A'

function initials(email) {
  if (!email) return '?'
  const parts = email.split('@')[0].split(/[._-]/)
  return parts.slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('')
}

export default function Navbar() {
  const { user, signOut } = useAuth()

  const [menuOpen,    setMenuOpen]    = useState(false)
  const [panelOpen,   setPanelOpen]   = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    if (!user) return

    // Initial unread count
    fetchUnreadCount(user.id).then(setUnreadCount)

    // Realtime: increment badge when a new notification arrives
    const channel = subscribeToNotifications(user.id, () => {
      setUnreadCount(c => c + 1)
    })

    return () => { supabase.removeChannel(channel) }
  }, [user])

  function togglePanel() {
    setMenuOpen(false)
    setPanelOpen(o => !o)
  }

  return (
    <>
      <nav
        className="flex items-center h-16 px-6 gap-6 shrink-0 w-full"
        style={{ background: NAVY, position: 'relative', zIndex: 30 }}
      >
        {/* Logo */}
        <div className="flex items-center gap-2 text-white w-60 shrink-0">
          <BookOpen size={19} strokeWidth={2} />
          <span className="font-semibold text-[17px] tracking-tight">LexBase</span>
        </div>

        {/* Search bar */}
        <div className="flex-1 relative">
          <input
            type="text"
            placeholder="Zoek artikelen, auteurs, onderwerpen..."
            className="w-full h-9 rounded-lg px-4 pr-10 text-sm text-white outline-none placeholder:text-white/40 focus:ring-1 focus:ring-white/25"
            style={{ background: 'rgba(255,255,255,0.11)' }}
          />
          <SlidersHorizontal
            size={15}
            className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
            style={{ color: 'rgba(255,255,255,0.45)' }}
          />
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-5 shrink-0 text-white">

          {/* Bell — real unread count */}
          <button
            onClick={togglePanel}
            className="relative"
            aria-label="Notifications"
          >
            <Bell
              size={19}
              strokeWidth={1.75}
              style={{ color: panelOpen ? '#4A9B8F' : 'white' }}
            />
            {unreadCount > 0 && (
              <span
                className="absolute -top-1.5 -right-1.5 text-white font-bold flex items-center justify-center"
                style={{
                  background:   '#EF4444',
                  fontSize:     '10px',
                  width:        '16px',
                  height:       '16px',
                  borderRadius: '50%',
                  lineHeight:   1,
                }}
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* User avatar + name + dropdown */}
          <div className="relative">
            <button
              className="flex items-center gap-2.5 cursor-pointer select-none"
              onClick={() => { setPanelOpen(false); setMenuOpen(o => !o) }}
            >
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                style={{ background: '#4A9B8F' }}
              >
                {initials(user?.email)}
              </div>
              <span className="text-sm font-medium">
                {user?.user_metadata?.full_name ?? user?.email?.split('@')[0] ?? 'Account'}
              </span>
              <ChevronDown size={13} style={{ color: 'rgba(255,255,255,0.55)' }} />
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div
                  className="absolute right-0 top-11 z-20 bg-white py-1 text-sm"
                  style={{
                    width:     '180px',
                    borderRadius: '8px',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
                    border:    '1px solid #E5E7EB',
                  }}
                >
                  <div className="px-3 py-2 border-b" style={{ borderColor: '#F3F4F6' }}>
                    <p className="text-xs font-medium truncate" style={{ color: '#374151' }}>
                      {user?.email}
                    </p>
                  </div>
                  <button
                    onClick={() => { setMenuOpen(false); signOut() }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-left transition-colors"
                    style={{ color: '#EF4444' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#FEF2F2'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <LogOut size={14} />
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Notifications panel — rendered outside nav so it overlays page content */}
      {panelOpen && user && (
        <NotificationsPanel
          userId={user.id}
          onClose={() => setPanelOpen(false)}
          onUnreadCountChange={setUnreadCount}
        />
      )}
    </>
  )
}
