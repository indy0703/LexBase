import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Bell, Check } from 'lucide-react'
import { useSubscriptions } from '../context/SubscriptionContext'
import { useToast } from '../context/ToastContext'

const NAVY = '#1B2A4A'
const TEAL = '#4A9B8F'
const W    = 264

export default function FollowPopover({ type, value, anchor, onClose }) {
  const { isFollowing, follow, unfollow } = useSubscriptions()
  const { show: showToast } = useToast()
  const ref = useRef(null)
  const following = isFollowing(type, value)

  useEffect(() => {
    function onDown(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [onClose])

  const idealLeft = anchor.left + anchor.width / 2 - W / 2
  const left = Math.max(8, Math.min(idealLeft, window.innerWidth - W - 8))
  const below = anchor.bottom + 8
  const above = anchor.top - 8 - 152
  const top   = below + 152 > window.innerHeight - 8 ? above : below

  const style = {
    position:     'fixed',
    top,
    left,
    width:        W,
    zIndex:       80,
    background:   'white',
    borderRadius: '12px',
    padding:      '16px',
    boxShadow:    '0 4px 24px rgba(0,0,0,0.14), 0 0 0 1px rgba(0,0,0,0.07)',
  }

  async function handleToggle(e) {
    e.stopPropagation()
    if (following) {
      await unfollow(type, value)
      showToast(`Niet meer volgend op ${value}`)
    } else {
      await follow(type, value)
      showToast(`Volgend op ${value}`)
    }
    onClose()
  }

  const typeLabel = type === 'author' ? 'auteur' : 'onderwerp'
  const desc = type === 'author'
    ? 'Ontvang meldingen bij nieuwe publicaties van deze auteur'
    : 'Ontvang meldingen bij nieuwe publicaties over dit onderwerp'

  return createPortal(
    <div ref={ref} style={style}>
      <div className="mb-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wider mb-0.5" style={{ color: '#A8A29E' }}>
          {type === 'author' ? 'Auteur' : 'Onderwerp'}
        </p>
        <p className="text-sm font-bold leading-snug" style={{ color: NAVY }}>{value}</p>
      </div>
      <p className="text-xs leading-relaxed mb-3" style={{ color: '#6B7280' }}>{desc}</p>
      <button
        onClick={handleToggle}
        className="flex items-center justify-center gap-1.5 text-sm font-semibold py-2 rounded-lg w-full transition-colors"
        style={following
          ? { background: 'rgba(74,155,143,0.10)', color: TEAL, border: `1px solid rgba(74,155,143,0.30)` }
          : { background: TEAL, color: 'white' }
        }
      >
        {following
          ? <><Check size={13} /> Volgend</>
          : <><Bell size={13} /> Volg {typeLabel}</>
        }
      </button>
    </div>,
    document.body
  )
}
