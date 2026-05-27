import { useEffect } from 'react'
import { CheckCircle, AlertCircle, X } from 'lucide-react'

export default function Toast({ message, type = 'success', onDismiss, actions }) {
  useEffect(() => {
    if (actions?.length) return
    const t = setTimeout(onDismiss, 3200)
    return () => clearTimeout(t)
  }, [onDismiss, actions])

  const ok = type === 'success'

  return (
    <div
      className="fixed bottom-5 right-5 z-[90] flex flex-col gap-2.5 px-4 py-3 rounded-xl shadow-lg text-sm font-medium"
      style={{
        background:  ok ? '#F0FDF4' : '#FEF2F2',
        border:      `1px solid ${ok ? '#BBF7D0' : '#FECACA'}`,
        color:       ok ? '#15803D' : '#B91C1C',
        minWidth:    '220px',
        maxWidth:    '360px',
        animation:   'slideInUp 0.18s ease-out',
      }}
    >
      <div className="flex items-center gap-3">
        {ok
          ? <CheckCircle size={16} strokeWidth={2} style={{ flexShrink: 0 }} />
          : <AlertCircle size={16} strokeWidth={2} style={{ flexShrink: 0 }} />
        }
        <span className="flex-1">{message}</span>
        <button onClick={onDismiss} style={{ opacity: 0.5 }}>
          <X size={13} />
        </button>
      </div>

      {actions?.length > 0 && (
        <div className="flex gap-2 pt-0.5">
          {actions.map((a, i) => (
            <button
              key={i}
              onClick={() => { a.onClick(); onDismiss() }}
              className="flex-1 text-xs font-semibold py-1.5 rounded-lg transition-opacity hover:opacity-80"
              style={i === 0
                ? { background: ok ? '#15803D' : '#B91C1C', color: 'white' }
                : { border: '1px solid currentColor', background: 'transparent' }
              }
            >
              {a.label}
            </button>
          ))}
        </div>
      )}

      <style>{`
        @keyframes slideInUp {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}
