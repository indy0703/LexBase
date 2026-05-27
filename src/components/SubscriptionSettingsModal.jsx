import { useEffect, useRef, useState } from 'react'
import { X, ChevronDown, ChevronRight, Plus, Check } from 'lucide-react'
import { KEYWORD_CATEGORIES, ALL_DEFAULT_KEYS } from '../lib/subscriptionKeywords'

const NAVY = '#1B2A4A'
const TEAL = '#4A9B8F'

const STORAGE_KEY = userId => `lexbase_sub_${userId}`

// ─── Indeterminate checkbox ────────────────────────────────────────────────

function CategoryCheckbox({ allOn, someOn, onChange }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = someOn && !allOn
  }, [someOn, allOn])
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={allOn}
      onChange={onChange}
      onClick={e => e.stopPropagation()}
      className="w-3.5 h-3.5 rounded cursor-pointer accent-teal-600"
      style={{ accentColor: TEAL }}
    />
  )
}

// ─── Keyword pill ─────────────────────────────────────────────────────────

function KeywordPill({ label, active, onToggle }) {
  return (
    <button
      onClick={onToggle}
      title={active ? 'Klik om te deactiveren' : 'Klik om te activeren'}
      className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full transition-all"
      style={active
        ? { background: 'rgba(74,155,143,0.12)', color: TEAL, border: `1px solid rgba(74,155,143,0.35)` }
        : { background: '#F3F4F6', color: '#9CA3AF', border: '1px solid #E5E7EB' }
      }
    >
      {active
        ? <><X size={9} strokeWidth={2.5} />{label}</>
        : <><Plus size={9} strokeWidth={2.5} />{label}</>
      }
    </button>
  )
}

// ─── Category section ─────────────────────────────────────────────────────

function CategorySection({ category, enabledKeys, onToggleKey, onToggleAll }) {
  const [open, setOpen] = useState(false)
  const keys   = category.keywords.map(k => k.en)
  const allOn  = keys.every(k => enabledKeys.has(k))
  const someOn = keys.some(k => enabledKeys.has(k))
  const enabledCount = keys.filter(k => enabledKeys.has(k)).length

  return (
    <div style={{ borderBottom: '1px solid #F3F4F6' }}>
      {/* Category header */}
      <div
        className="flex items-center gap-3 px-5 py-3 cursor-pointer select-none"
        style={{ background: open ? '#FAFAF8' : 'white' }}
        onClick={() => setOpen(o => !o)}
        onMouseEnter={e => { e.currentTarget.style.background = '#FAFAF8' }}
        onMouseLeave={e => { e.currentTarget.style.background = open ? '#FAFAF8' : 'white' }}
      >
        <span style={{ color: '#9CA3AF', flexShrink: 0 }}>
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </span>

        <div className="flex-1 min-w-0">
          <span className="text-sm font-semibold" style={{ color: NAVY }}>{category.en}</span>
          <span className="ml-2 text-[11px]" style={{ color: '#9CA3AF' }}>{category.nl}</span>
        </div>

        <span className="text-[11px] shrink-0" style={{ color: enabledCount > 0 ? TEAL : '#9CA3AF' }}>
          {enabledCount}/{keys.length}
        </span>

        <label
          className="flex items-center gap-1.5 shrink-0 cursor-pointer"
          onClick={e => e.stopPropagation()}
        >
          <CategoryCheckbox
            allOn={allOn}
            someOn={someOn}
            onChange={e => { e.stopPropagation(); onToggleAll(category.id, e.target.checked) }}
          />
          <span className="text-[11px] font-medium" style={{ color: '#6B7280' }}>Selecteer alles</span>
        </label>
      </div>

      {/* Keyword pills */}
      {open && (
        <div className="px-5 pb-4 flex flex-wrap gap-1.5">
          {category.keywords.map(kw => (
            <KeywordPill
              key={kw.en}
              label={kw.en}
              active={enabledKeys.has(kw.en)}
              onToggle={() => onToggleKey(kw.en)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Main modal ───────────────────────────────────────────────────────────

export default function SubscriptionSettingsModal({ userId, onClose }) {
  const [enabledKeys,    setEnabledKeys]    = useState(null)
  const [customKeywords, setCustomKeywords] = useState([])
  const [customInput,    setCustomInput]    = useState('')
  const [saved,          setSaved]          = useState(false)

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY(userId))
    if (raw) {
      try {
        const { enabledKeys: keys, customKeywords: custom } = JSON.parse(raw)
        setEnabledKeys(new Set(keys))
        setCustomKeywords(custom ?? [])
        return
      } catch { /* fallthrough to default */ }
    }
    setEnabledKeys(new Set(ALL_DEFAULT_KEYS))
  }, [userId])

  function toggleKey(en) {
    setEnabledKeys(prev => {
      const next = new Set(prev)
      next.has(en) ? next.delete(en) : next.add(en)
      return next
    })
  }

  function toggleAll(categoryId, enable) {
    const cat = KEYWORD_CATEGORIES.find(c => c.id === categoryId)
    if (!cat) return
    setEnabledKeys(prev => {
      const next = new Set(prev)
      cat.keywords.forEach(k => enable ? next.add(k.en) : next.delete(k.en))
      return next
    })
  }

  function addCustom() {
    const val = customInput.trim()
    if (!val || customKeywords.includes(val)) { setCustomInput(''); return }
    setCustomKeywords(prev => [...prev, val])
    setCustomInput('')
  }

  function removeCustom(kw) {
    setCustomKeywords(prev => prev.filter(k => k !== kw))
  }

  function handleSave() {
    localStorage.setItem(STORAGE_KEY(userId), JSON.stringify({
      enabledKeys:    [...(enabledKeys ?? [])],
      customKeywords,
    }))
    setSaved(true)
    setTimeout(onClose, 600)
  }

  const totalEnabled = (enabledKeys?.size ?? 0) + customKeywords.length

  if (!enabledKeys) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[60]"
        style={{ background: 'rgba(0,0,0,0.35)' }}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className="fixed z-[70] bg-white flex flex-col"
        style={{
          width:        '740px',
          top:          '50%',
          left:         '50%',
          transform:    'translate(-50%, -50%)',
          maxHeight:    '88vh',
          borderRadius: '14px',
          boxShadow:    '0 12px 48px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.07)',
          overflow:     'hidden',
        }}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-4 px-6 py-5 shrink-0"
          style={{ borderBottom: '1px solid #F0EEE9' }}
        >
          <div>
            <h2 className="text-base font-bold" style={{ color: NAVY }}>Meldingsinstellingen</h2>
            <p className="text-xs mt-0.5" style={{ color: '#9CA3AF' }}>
              Selecteer de trefwoorden waarvoor u meldingen wil ontvangen bij nieuwe publicaties.
              Elke zoekopdracht gebruikt zowel de Engelse als Nederlandse term.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span
              className="text-xs font-semibold px-2.5 py-1 rounded-full"
              style={{ background: 'rgba(74,155,143,0.12)', color: TEAL }}
            >
              {totalEnabled} actief
            </span>
            <button onClick={onClose} style={{ color: '#9CA3AF' }}>
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1">

          {/* Category label */}
          <div
            className="px-5 py-2.5"
            style={{ background: '#F8F7F4', borderBottom: '1px solid #F0EEE9' }}
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: '#A8A29E' }}>
              Categorieën — klik om uit te klappen
            </p>
          </div>

          {KEYWORD_CATEGORIES.map(cat => (
            <CategorySection
              key={cat.id}
              category={cat}
              enabledKeys={enabledKeys}
              onToggleKey={toggleKey}
              onToggleAll={toggleAll}
            />
          ))}

          {/* Custom keywords */}
          <div className="px-5 py-5" style={{ borderTop: '2px solid #F0EEE9' }}>
            <p
              className="text-[10.5px] font-semibold uppercase tracking-wider mb-3"
              style={{ color: '#A8A29E' }}
            >
              Aangepaste trefwoorden
            </p>

            <div className="flex flex-wrap gap-1.5 mb-3">
              {customKeywords.map(kw => (
                <button
                  key={kw}
                  onClick={() => removeCustom(kw)}
                  className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full"
                  style={{ background: 'rgba(74,155,143,0.12)', color: TEAL, border: `1px solid rgba(74,155,143,0.35)` }}
                  title="Verwijderen"
                >
                  <X size={9} strokeWidth={2.5} />
                  {kw}
                </button>
              ))}
              {customKeywords.length === 0 && (
                <p className="text-xs" style={{ color: '#C4C0BA' }}>
                  Nog geen aangepaste trefwoorden toegevoegd.
                </p>
              )}
            </div>

            <div className="flex gap-2">
              <input
                value={customInput}
                onChange={e => setCustomInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') addCustom() }}
                placeholder="Trefwoord toevoegen (NL of EN)…"
                className="flex-1 text-sm px-3 py-2 rounded-lg outline-none"
                style={{ border: '1.5px solid #E5E7EB', color: NAVY }}
                onFocus={e  => { e.target.style.borderColor = TEAL }}
                onBlur={e   => { e.target.style.borderColor = '#E5E7EB' }}
              />
              <button
                onClick={addCustom}
                disabled={!customInput.trim()}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg transition-opacity disabled:opacity-40"
                style={{ background: TEAL, color: 'white' }}
              >
                <Plus size={13} /> Toevoegen
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between px-6 py-4 shrink-0"
          style={{ borderTop: '1px solid #F0EEE9', background: '#FAFAF8' }}
        >
          <p className="text-xs" style={{ color: '#9CA3AF' }}>
            Instellingen worden lokaal opgeslagen en gebruikt bij de volgende zoekronde.
          </p>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="text-sm font-medium px-4 py-2 rounded-lg transition-colors"
              style={{ color: '#6B7280', border: '1px solid #E5E7EB', background: 'white' }}
            >
              Annuleren
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 text-sm font-semibold px-5 py-2 rounded-lg text-white transition-all"
              style={{ background: saved ? '#15803D' : NAVY }}
            >
              {saved ? <><Check size={14} /> Opgeslagen</> : 'Opslaan'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
