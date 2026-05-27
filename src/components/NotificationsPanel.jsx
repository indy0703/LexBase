import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink, BookmarkPlus, MessageSquare, FileWarning, Inbox, Settings2 } from 'lucide-react'
import {
  fetchNotifications, markAsRead, markAllAsRead, seedIfEmpty,
} from '../lib/notifications'
import SubscriptionSettingsModal from './SubscriptionSettingsModal'
import { useSubscriptions } from '../context/SubscriptionContext'

const NAVY = '#1B2A4A'
const TEAL = '#4A9B8F'

const TYPE = {
  new_publication:  { border: '#4A9B8F', label: 'Nieuwe Publicatie', icon: BookmarkPlus,   iconColor: '#4A9B8F' },
  community_update: { border: '#7E22CE', label: 'Community',          icon: MessageSquare,  iconColor: '#7E22CE' },
  report_reminder:  { border: '#C2410C', label: 'Rapport',            icon: FileWarning,    iconColor: '#C2410C' },
}

const FILTERS = [
  { key: 'all',               label: 'Alle' },
  { key: 'new_publication',   label: 'Nieuwe Publicaties' },
  { key: 'community_update',  label: 'Community' },
  { key: 'report_reminder',   label: 'Rapporten' },
]

function relativeTime(ts) {
  const diff = Date.now() - new Date(ts).getTime()
  const min  = Math.floor(diff / 60_000)
  if (min < 1)  return 'zojuist'
  if (min < 60) return `${min}m geleden`
  const hr = Math.floor(diff / 3_600_000)
  if (hr < 24)  return `${hr}u geleden`
  const day = Math.floor(diff / 86_400_000)
  if (day < 7)  return `${day}d geleden`
  return new Date(ts).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })
}

function ActionBtn({ label, color, onClick }) {
  return (
    <button
      onClick={e => { e.stopPropagation(); onClick?.() }}
      className="text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors"
      style={{ border: `1px solid ${color}`, color, background: 'transparent', cursor: 'pointer' }}
      onMouseEnter={e => { e.currentTarget.style.background = color + '15' }}
      onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
    >
      {label}
    </button>
  )
}

function NotifActions({ notif, onNavigate }) {
  if (notif.type === 'new_publication') {
    return (
      <div className="flex gap-2 mt-3">
        {notif.article_id && (
          <ActionBtn label="Artikel bekijken" color="#4A9B8F"
            onClick={() => onNavigate(`/article/${notif.article_id}`)} />
        )}
        <ActionBtn label="Toevoegen aan Bibliotheek" color={NAVY}
          onClick={() => onNavigate(notif.article_id ? `/article/${notif.article_id}` : '/')} />
      </div>
    )
  }
  if (notif.type === 'community_update') {
    return (
      <div className="flex gap-2 mt-3">
        {notif.article_id && (
          <ActionBtn label="Discussie bekijken" color="#7E22CE"
            onClick={() => onNavigate(`/article/${notif.article_id}`)} />
        )}
      </div>
    )
  }
  if (notif.type === 'report_reminder') {
    return (
      <div className="flex gap-2 mt-3">
        <ActionBtn label="Naar Rapport" color="#C2410C" onClick={() => {}} />
      </div>
    )
  }
  return null
}

function NotifRow({ notif, onRead, onNavigate }) {
  const style = TYPE[notif.type]

  async function handleClick() {
    if (!notif.is_read) {
      await markAsRead(notif.id)
      onRead(notif.id)
    }
  }

  return (
    <div
      className="flex gap-0 transition-colors"
      style={{
        borderBottom: '1px solid #F3F4F6',
        background: notif.is_read ? 'white' : 'rgba(74,155,143,0.03)',
        cursor: 'default',
      }}
      onMouseEnter={e => { e.currentTarget.style.background = notif.is_read ? '#FAFAFA' : 'rgba(74,155,143,0.06)' }}
      onMouseLeave={e => { e.currentTarget.style.background = notif.is_read ? 'white' : 'rgba(74,155,143,0.03)' }}
      onClick={handleClick}
    >
      <div className="shrink-0 w-1 rounded-sm" style={{ background: style.border, minHeight: '100%' }} />
      <div className="shrink-0 w-8 flex justify-center pt-5">
        {!notif.is_read && (
          <div className="w-2 h-2 rounded-full shrink-0" style={{ background: TEAL }} />
        )}
      </div>
      <div className="flex-1 py-4 pr-5">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: style.iconColor }}>
            {style.label}
          </span>
          <span className="text-[11px] shrink-0" style={{ color: '#9CA3AF' }}>
            {relativeTime(notif.created_at)}
          </span>
        </div>
        <p className="text-sm font-semibold leading-snug" style={{ color: NAVY }}>{notif.title}</p>
        {notif.message && (
          <p className="text-xs leading-relaxed mt-1" style={{ color: '#6B7280' }}>{notif.message}</p>
        )}
        <NotifActions notif={notif} onNavigate={onNavigate} />
      </div>
    </div>
  )
}

function EmptyState({ filter }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: '#F3F4F6' }}>
        <Inbox size={22} style={{ color: '#C4C0BA' }} />
      </div>
      <p className="text-sm font-medium" style={{ color: '#6B7280' }}>
        {filter === 'all' ? 'Alles bijgewerkt!' : 'Geen meldingen hier'}
      </p>
      <p className="text-xs text-center max-w-48" style={{ color: '#9CA3AF' }}>
        {filter === 'all'
          ? 'Nieuwe publicaties en activiteiten van uw collega\'s verschijnen hier.'
          : 'Nog niets in deze categorie.'}
      </p>
    </div>
  )
}

export default function NotificationsPanel({ userId, onClose, onUnreadCountChange }) {
  const navigate = useNavigate()

  const [notifs, setNotifs]             = useState([])
  const [loading, setLoading]           = useState(true)
  const [filter, setFilter]             = useState('all')
  const [showSettings, setShowSettings] = useState(false)
  const { authors, topics, keywords }   = useSubscriptions()

  useEffect(() => {
    async function init() {
      setLoading(true)
      try {
        let data = await fetchNotifications(userId)
        if (data.length === 0) {
          const seeded = await seedIfEmpty(userId)
          if (seeded) data = await fetchNotifications(userId)
        }
        setNotifs(data)
        onUnreadCountChange(data.filter(n => !n.is_read).length)
      } catch (e) {
        console.error('Failed to load notifications:', e)
      } finally {
        setLoading(false)
      }
    }
    init()
  }, [userId]) // eslint-disable-line react-hooks/exhaustive-deps

  function handleRead(id) {
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
    onUnreadCountChange(notifs.filter(n => !n.is_read && n.id !== id).length)
  }

  async function handleMarkAllRead() {
    await markAllAsRead(userId)
    setNotifs(prev => prev.map(n => ({ ...n, is_read: true })))
    onUnreadCountChange(0)
  }

  function handleNavigate(path) {
    navigate(path)
    onClose()
  }

  const unread   = notifs.filter(n => !n.is_read).length
  const filtered = filter === 'all' ? notifs : notifs.filter(n => n.type === filter)
  const countFor = key => key === 'all' ? notifs.length : notifs.filter(n => n.type === key).length

  return (
    <>
      <div
        className="fixed inset-0 z-40"
        style={{ background: 'rgba(0,0,0,0.15)' }}
        onClick={onClose}
      />

      <div
        className="fixed z-50 bg-white flex flex-col panel-enter"
        style={{
          width:        '680px',
          top:          '68px',
          left:         '50%',
          transform:    'translateX(-50%)',
          maxHeight:    '80vh',
          borderRadius: '12px',
          boxShadow:    '0 8px 40px rgba(0,0,0,0.16), 0 0 0 1px rgba(0,0,0,0.06)',
          overflow:     'hidden',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 shrink-0"
          style={{ borderBottom: '1px solid #F3F4F6' }}
        >
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold" style={{ color: NAVY }}>Meldingen</h2>
            {unread > 0 && (
              <span
                className="text-[11px] font-bold px-2 py-0.5 rounded-full text-white"
                style={{ background: '#EF4444' }}
              >
                {unread} ongelezen
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={unread > 0 ? handleMarkAllRead : undefined}
              className="text-sm font-medium transition-opacity"
              style={{
                color:   unread > 0 ? TEAL : '#C4C0BA',
                cursor:  unread > 0 ? 'pointer' : 'default',
              }}
            >
              Alles als gelezen markeren
            </button>
            <button
              onClick={() => setShowSettings(true)}
              title="Meldingsinstellingen"
              className="flex items-center justify-center w-7 h-7 rounded-lg transition-colors"
              style={{ color: '#9CA3AF', border: '1px solid #E5E7EB' }}
              onMouseEnter={e => { e.currentTarget.style.background = '#F3F4F6'; e.currentTarget.style.color = NAVY }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#9CA3AF' }}
            >
              <Settings2 size={13} />
            </button>
          </div>
        </div>

        {/* Filter pills */}
        <div
          className="flex gap-1.5 px-5 py-3 shrink-0"
          style={{ borderBottom: '1px solid #F3F4F6', background: '#FAFAFA' }}
        >
          {FILTERS.map(f => {
            const active = filter === f.key
            const cnt    = countFor(f.key)
            return (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full transition-colors"
                style={{
                  background: active ? NAVY : '#F3F4F6',
                  color:      active ? 'white' : '#6B7280',
                }}
              >
                {f.label}
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{
                    background: active ? 'rgba(255,255,255,0.2)' : '#E5E7EB',
                    color:      active ? 'white' : '#9CA3AF',
                  }}
                >
                  {cnt}
                </span>
              </button>
            )
          })}
        </div>

        {/* Subscription summary */}
        {(authors.size > 0 || topics.size > 0 || keywords.size > 0) && (
          <div
            className="flex items-center gap-1.5 px-5 py-2 shrink-0 flex-wrap"
            style={{ background: 'rgba(74,155,143,0.06)', borderBottom: '1px solid rgba(74,155,143,0.12)' }}
          >
            <span className="text-[11px]" style={{ color: '#6B7280' }}>Je volgt</span>
            {authors.size > 0 && (
              <button
                onClick={() => setShowSettings(true)}
                className="text-[11px] font-semibold transition-colors"
                style={{ color: '#4A9B8F' }}
              >
                {authors.size} auteur{authors.size !== 1 ? 's' : ''}
              </button>
            )}
            {authors.size > 0 && topics.size > 0 && <span className="text-[11px]" style={{ color: '#C4C0BA' }}>·</span>}
            {topics.size > 0 && (
              <button
                onClick={() => setShowSettings(true)}
                className="text-[11px] font-semibold transition-colors"
                style={{ color: '#4A9B8F' }}
              >
                {topics.size} onderwerp{topics.size !== 1 ? 'en' : ''}
              </button>
            )}
            {(authors.size > 0 || topics.size > 0) && keywords.size > 0 && <span className="text-[11px]" style={{ color: '#C4C0BA' }}>·</span>}
            {keywords.size > 0 && (
              <button
                onClick={() => setShowSettings(true)}
                className="text-[11px] font-semibold transition-colors"
                style={{ color: '#4A9B8F' }}
              >
                {keywords.size} trefwoord{keywords.size !== 1 ? 'en' : ''}
              </button>
            )}
          </div>
        )}

        {/* Notification list */}
        <div className="overflow-y-auto flex-1">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div
                className="w-6 h-6 rounded-full border-2 animate-spin"
                style={{ borderColor: NAVY, borderTopColor: 'transparent' }}
              />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState filter={filter} />
          ) : (
            filtered.map(n => (
              <NotifRow
                key={n.id}
                notif={n}
                onRead={handleRead}
                onNavigate={handleNavigate}
              />
            ))
          )}
        </div>

        {/* Manage subscriptions footer */}
        <div
          className="shrink-0 flex items-center justify-center py-3"
          style={{ borderTop: '1px solid #F3F4F6' }}
        >
          <button
            onClick={() => setShowSettings(true)}
            className="text-xs font-semibold transition-colors"
            style={{ color: '#9CA3AF' }}
            onMouseEnter={e => { e.currentTarget.style.color = '#4A9B8F' }}
            onMouseLeave={e => { e.currentTarget.style.color = '#9CA3AF' }}
          >
            Beheer abonnementen →
          </button>
        </div>
      </div>

      {showSettings && (
        <SubscriptionSettingsModal
          userId={userId}
          onClose={() => setShowSettings(false)}
        />
      )}
    </>
  )
}
