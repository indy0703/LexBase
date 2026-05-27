import { useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  LayoutList, Highlighter, FileText, Bookmark, Clock,
  TrendingUp, Flag, Plus, Search, BookOpen, Loader2,
} from 'lucide-react'

const TEAL     = '#4A9B8F'
const NAVY     = '#1B2A4A'
const ACTIVE_BG = 'rgba(74,155,143,0.10)'

const PREDEFINED_TOPICS = [
  { label: 'Eyewitness Testimony',  color: '#1D4ED8', bg: '#EFF6FF', activeBg: '#DBEAFE' },
  { label: 'Statement Validity',    color: '#15803D', bg: '#F0FDF4', activeBg: '#DCFCE7' },
  { label: 'Interrogation Methods', color: '#C2410C', bg: '#FFF7ED', activeBg: '#FFEDD5' },
  { label: 'Risk Assessment',       color: '#7E22CE', bg: '#FAF5FF', activeBg: '#F3E8FF' },
  { label: 'Cognitive Bias',        color: '#B91C1C', bg: '#FEF2F2', activeBg: '#FEE2E2' },
]

const COLOR_OPTIONS = [
  { color: '#1D4ED8', bg: '#EFF6FF' },
  { color: '#15803D', bg: '#F0FDF4' },
  { color: '#C2410C', bg: '#FFF7ED' },
  { color: '#7E22CE', bg: '#FAF5FF' },
  { color: '#B91C1C', bg: '#FEF2F2' },
  { color: '#0F766E', bg: '#CCFBF1' },
]

// Derive bg from stored color value (bg is not persisted in DB)
const COLOR_TO_BG = Object.fromEntries(COLOR_OPTIONS.map(o => [o.color, o.bg]))

// ─── NavItem ──────────────────────────────────────────────────────────────────

function NavItem({ icon, label, active, onClick, count }) {
  return (
    <div
      className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer text-sm font-medium transition-colors"
      style={{
        background: active ? ACTIVE_BG : 'transparent',
        color: active ? TEAL : '#6B7280',
      }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = 'rgba(0,0,0,0.04)' }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'transparent' }}
      onClick={onClick}
    >
      <span style={{ color: active ? TEAL : '#9CA3AF' }}>{icon}</span>
      <span className="flex-1">{label}</span>
      {count > 0 && (
        <span
          className="text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center"
          style={{
            background: active ? TEAL : '#E5E7EB',
            color:      active ? 'white' : '#6B7280',
          }}
        >
          {count}
        </span>
      )}
    </div>
  )
}

function SectionLabel({ children }) {
  return (
    <p className="text-[10.5px] font-semibold uppercase tracking-wider mb-2" style={{ color: '#A8A29E' }}>
      {children}
    </p>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function Sidebar({ activeFilter, onFilterChange, counts = {}, customTopics = [], onAddTopic }) {
  const navigate  = useNavigate()
  const location  = useLocation()
  const onSearch  = location.pathname === '/search'
  const onReports = location.pathname === '/reports'
  const onDash    = location.pathname === '/'

  const [showTopicForm, setShowTopicForm] = useState(false)
  const [newTopicName,  setNewTopicName]  = useState('')
  const [pickedColor,   setPickedColor]   = useState(COLOR_OPTIONS[0])
  const [savingTopic,   setSavingTopic]   = useState(false)
  const [topicError,    setTopicError]    = useState(null)
  const inputRef = useRef(null)

  function isActive(type, value) {
    return activeFilter?.type === type && activeFilter?.value === value
  }

  function filterActive(type) {
    return activeFilter?.type === type
  }

  function handleFilterClick(filter) {
    onFilterChange?.(filter)
  }

  async function handleSaveTopic() {
    const name = newTopicName.trim()
    if (!name || savingTopic) return
    setSavingTopic(true)
    setTopicError(null)
    try {
      await onAddTopic?.(name, pickedColor.color)
      setNewTopicName('')
      setShowTopicForm(false)
      setPickedColor(COLOR_OPTIONS[0])
      setTopicError(null)
    } catch (e) {
      setTopicError(e.message || 'Opslaan mislukt. Controleer of de tabel bestaat in Supabase.')
    } finally {
      setSavingTopic(false)
    }
  }

  function openTopicForm() {
    setTopicError(null)
    setShowTopicForm(true)
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  function cancelTopicForm() {
    setShowTopicForm(false)
    setNewTopicName('')
    setPickedColor(COLOR_OPTIONS[0])
    setTopicError(null)
  }

  const allTopics = [
    ...PREDEFINED_TOPICS,
    ...customTopics.map(t => {
      const bg = COLOR_TO_BG[t.color] ?? '#F3F4F6'
      return { label: t.name, color: t.color, bg, activeBg: bg }
    }),
  ]

  const activeTopicFilter = activeFilter?.type === 'topic'

  return (
    <aside
      className="w-60 shrink-0 flex flex-col py-5 overflow-y-auto"
      style={{ background: '#F0EEE9', borderRight: '1px solid #E8E5DF' }}
    >
      {/* Ontdekken */}
      <div className="px-4 mb-5">
        <SectionLabel>Ontdekken</SectionLabel>
        <nav className="space-y-0.5">
          <NavItem
            icon={<Search size={15} />}
            label="Zoeken & Ontdekken"
            active={onSearch}
            onClick={() => navigate('/search')}
          />
          <NavItem
            icon={<BookOpen size={15} />}
            label="Rapport Samensteller"
            active={onReports}
            onClick={() => navigate('/reports')}
          />
        </nav>
      </div>

      <div className="mx-4 mb-5" style={{ borderTop: '1px solid #E0DDD8' }} />

      {/* Bibliotheek */}
      <div className="px-4 mb-5">
        <SectionLabel>Bibliotheek</SectionLabel>
        <nav className="space-y-0.5">
          <NavItem
            icon={<LayoutList size={15} />}
            label="Alle Artikelen"
            active={onDash && !activeFilter}
            onClick={() => { navigate('/'); handleFilterClick(null) }}
          />
          <NavItem
            icon={<Highlighter size={15} />}
            label="Mijn Markeringen"
            active={onDash && filterActive('markeringen')}
            onClick={() => { navigate('/'); handleFilterClick({ type: 'markeringen' }) }}
            count={counts.markeringen}
          />
          <NavItem
            icon={<FileText size={15} />}
            label="Mijn Notities"
            active={onDash && filterActive('notities')}
            onClick={() => { navigate('/'); handleFilterClick({ type: 'notities' }) }}
            count={counts.notities}
          />
          <NavItem
            icon={<Bookmark size={15} />}
            label="Leeslijst"
            active={onDash && filterActive('leeslijst')}
            onClick={() => { navigate('/'); handleFilterClick({ type: 'leeslijst' }) }}
            count={counts.leeslijst}
          />
        </nav>
      </div>

      <div className="mx-4 mb-5" style={{ borderTop: '1px solid #E0DDD8' }} />

      {/* Onderwerpen */}
      <div className="px-4 mb-5">
        <SectionLabel>Onderwerpen</SectionLabel>
        <div className="flex flex-wrap gap-1.5">
          {allTopics.map(t => {
            const active = isActive('topic', t.label)
            return (
              <span
                key={t.label}
                onClick={() => { navigate('/'); handleFilterClick({ type: 'topic', value: t.label }) }}
                className="text-[11px] font-medium px-2.5 py-1 rounded-full cursor-pointer transition-all"
                style={{
                  background: active ? (t.activeBg ?? t.bg) : t.bg,
                  color:      t.color,
                  outline:    active ? `2px solid ${t.color}` : 'none',
                  fontWeight: active ? 600 : 500,
                }}
              >
                {t.label}
              </span>
            )
          })}

          {!showTopicForm && (
            <button
              onClick={openTopicForm}
              className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full cursor-pointer transition-colors"
              style={{ border: '1.5px dashed #C4C0BA', color: '#9CA3AF', background: 'transparent' }}
            >
              <Plus size={10} />
              Onderwerp Toevoegen
            </button>
          )}
        </div>

        {/* Inline topic creation form */}
        {showTopicForm && (
          <div
            className="mt-2.5 p-3 rounded-xl flex flex-col gap-2"
            style={{ background: 'white', border: '1px solid #E5E7EB' }}
          >
            <input
              ref={inputRef}
              value={newTopicName}
              onChange={e => setNewTopicName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') handleSaveTopic()
                if (e.key === 'Escape') cancelTopicForm()
              }}
              placeholder="Onderwerpnaam…"
              className="w-full text-[12px] px-2.5 py-1.5 rounded-lg outline-none"
              style={{ border: '1.5px solid #E5E7EB', color: NAVY }}
              onFocus={e => e.target.style.borderColor = TEAL}
              onBlur={e  => e.target.style.borderColor = '#E5E7EB'}
            />

            {/* Color picker */}
            <div className="flex items-center gap-1.5">
              {COLOR_OPTIONS.map(opt => (
                <button
                  key={opt.color}
                  onClick={() => setPickedColor(opt)}
                  className="w-5 h-5 rounded-full shrink-0 transition-transform"
                  style={{
                    background:  opt.color,
                    transform:   pickedColor.color === opt.color ? 'scale(1.25)' : 'scale(1)',
                    boxShadow:   pickedColor.color === opt.color ? `0 0 0 2px white, 0 0 0 3px ${opt.color}` : 'none',
                  }}
                />
              ))}
            </div>

            {/* Preview pill */}
            {newTopicName.trim() && (
              <span
                className="self-start text-[11px] font-semibold px-2.5 py-1 rounded-full"
                style={{ background: pickedColor.bg, color: pickedColor.color }}
              >
                {newTopicName.trim()}
              </span>
            )}

            {/* Error message */}
            {topicError && (
              <p className="text-[11px] leading-snug" style={{ color: '#B91C1C' }}>
                {topicError}
              </p>
            )}

            {/* Buttons */}
            <div className="flex gap-1.5">
              <button
                onClick={handleSaveTopic}
                disabled={!newTopicName.trim() || savingTopic}
                className="flex-1 flex items-center justify-center gap-1 text-[11px] font-semibold py-1.5 rounded-lg text-white transition-opacity"
                style={{ background: TEAL, opacity: !newTopicName.trim() || savingTopic ? 0.5 : 1 }}
              >
                {savingTopic ? <Loader2 size={10} className="animate-spin" /> : 'Opslaan'}
              </button>
              <button
                onClick={cancelTopicForm}
                className="text-[11px] px-2.5 py-1.5 rounded-lg transition-colors"
                style={{ color: '#6B7280', border: '1px solid #E5E7EB' }}
              >
                Annuleren
              </button>
            </div>
          </div>
        )}

        {activeTopicFilter && (
          <button
            onClick={() => handleFilterClick(activeFilter)}
            className="mt-2 text-[10.5px] font-medium"
            style={{ color: TEAL }}
          >
            × Filter wissen
          </button>
        )}
      </div>

      <div className="mx-4 mb-5" style={{ borderTop: '1px solid #E0DDD8' }} />

      {/* Snelle Filters */}
      <div className="px-4">
        <SectionLabel>Snelle Filters</SectionLabel>
        <nav className="space-y-0.5">
          <NavItem
            icon={<Clock size={15} />}
            label="Recent Toegevoegd"
            active={onDash && filterActive('recent')}
            onClick={() => { navigate('/'); handleFilterClick({ type: 'recent' }) }}
          />
          <NavItem
            icon={<TrendingUp size={15} />}
            label="Meest Geciteerd"
            active={onDash && filterActive('geciteerd')}
            onClick={() => { navigate('/'); handleFilterClick({ type: 'geciteerd' }) }}
          />
          <NavItem
            icon={<Flag size={15} />}
            label="Gemarkeerd voor Rapport"
            active={onDash && filterActive('rapport')}
            onClick={() => { navigate('/'); handleFilterClick({ type: 'rapport' }) }}
            count={counts.rapport}
          />
        </nav>
      </div>
    </aside>
  )
}
