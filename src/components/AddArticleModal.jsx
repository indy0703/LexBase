import { useEffect, useRef, useState } from 'react'
import {
  X, Database, PenLine, Search, Loader2, ArrowLeft,
  Star, AlertCircle, CheckCircle2,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { lookupArticle } from '../lib/lookup'
import { saveArticle } from '../lib/articles'

// ─── Constants ────────────────────────────────────────────────────────────

const NAVY = '#1B2A4A'
const TEAL = '#4A9B8F'

const TOPICS = [
  'Eyewitness Testimony',
  'Statement Validity',
  'Interrogation Methods',
  'Risk Assessment',
  'Cognitive Bias',
]

const SOURCE_STYLE = {
  'PubMed':           { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
  'CrossRef':         { bg: '#FFF7ED', color: '#C2410C', border: '#FED7AA' },
  'Semantic Scholar': { bg: '#F0FDF4', color: '#15803D', border: '#BBF7D0' },
}

const EMPTY_FORM = {
  title: '', authors: '', journal: '', year: '',
  abstract: '', topic: '', star_rating: 0, case_ref: '', doi: '',
}

// ─── Small reusables ──────────────────────────────────────────────────────

function Label({ children, required }) {
  return (
    <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: '#6B7280' }}>
      {children}{required && <span style={{ color: '#EF4444' }}> *</span>}
    </label>
  )
}

function Input({ value, onChange, placeholder, type = 'text', ...rest }) {
  return (
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full px-3 py-2.5 text-sm rounded-lg outline-none transition-all"
      style={{ border: '1.5px solid #E5E7EB', color: '#111827', background: '#FAFAFA' }}
      onFocus={e => { e.target.style.borderColor = TEAL; e.target.style.background = '#fff' }}
      onBlur={e =>  { e.target.style.borderColor = '#E5E7EB'; e.target.style.background = '#FAFAFA' }}
      {...rest}
    />
  )
}

function Textarea({ value, onChange, placeholder, rows = 3 }) {
  return (
    <textarea
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="w-full px-3 py-2.5 text-sm rounded-lg outline-none transition-all resize-none"
      style={{ border: '1.5px solid #E5E7EB', color: '#111827', background: '#FAFAFA', fontFamily: 'inherit' }}
      onFocus={e => { e.target.style.borderColor = TEAL; e.target.style.background = '#fff' }}
      onBlur={e =>  { e.target.style.borderColor = '#E5E7EB'; e.target.style.background = '#FAFAFA' }}
    />
  )
}

function StarPicker({ value, onChange }) {
  const [hovered, setHovered] = useState(0)
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(n => {
        const filled = n <= (hovered || value)
        return (
          <Star
            key={n}
            size={20}
            fill={filled ? '#F59E0B' : 'none'}
            stroke={filled ? '#F59E0B' : '#D1D5DB'}
            strokeWidth={1.5}
            className="cursor-pointer transition-colors"
            onMouseEnter={() => setHovered(n)}
            onMouseLeave={() => setHovered(0)}
            onClick={() => onChange(n === value ? 0 : n)}
          />
        )
      })}
    </div>
  )
}

function SourceBadge({ name }) {
  const s = SOURCE_STYLE[name] ?? { bg: '#F3F4F6', color: '#6B7280', border: '#E5E7EB' }
  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
      style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}
    >
      <CheckCircle2 size={10} />
      {name}
    </span>
  )
}

// ─── Picker screen ────────────────────────────────────────────────────────

function PickerScreen({ onImport, onManual }) {
  const cards = [
    {
      icon: <Database size={22} />,
      title: 'Importeren uit Database',
      desc: 'Plak een DOI, PubMed ID of artikeltitel. LexBase doorzoekt PubMed, CrossRef en Semantic Scholar tegelijk en vult alle velden in.',
      action: onImport,
      color: NAVY,
    },
    {
      icon: <PenLine size={22} />,
      title: 'Handmatig Toevoegen',
      desc: 'Vul de artikelgegevens zelf in — titel, auteurs, tijdschrift, jaar, samenvatting en meer.',
      action: onManual,
      color: TEAL,
    },
  ]

  return (
    <div className="flex flex-col gap-3 p-6">
      {cards.map(c => (
        <button
          key={c.title}
          onClick={c.action}
          className="flex items-start gap-4 p-4 rounded-xl text-left transition-all"
          style={{ border: '1.5px solid #E5E7EB', background: '#FAFAFA' }}
          onMouseEnter={e => {
            e.currentTarget.style.borderColor = c.color
            e.currentTarget.style.background = '#fff'
            e.currentTarget.style.boxShadow = `0 2px 12px rgba(0,0,0,0.07)`
          }}
          onMouseLeave={e => {
            e.currentTarget.style.borderColor = '#E5E7EB'
            e.currentTarget.style.background = '#FAFAFA'
            e.currentTarget.style.boxShadow = 'none'
          }}
        >
          <div
            className="shrink-0 w-10 h-10 rounded-lg flex items-center justify-center text-white"
            style={{ background: c.color }}
          >
            {c.icon}
          </div>
          <div>
            <p className="text-sm font-semibold mb-1" style={{ color: NAVY }}>{c.title}</p>
            <p className="text-xs leading-relaxed" style={{ color: '#6B7280' }}>{c.desc}</p>
          </div>
        </button>
      ))}
    </div>
  )
}

// ─── Search screen ────────────────────────────────────────────────────────

function SearchScreen({ onResult, onBack }) {
  const [query, setQuery]   = useState('')
  const [busy, setBusy]     = useState(false)
  const [error, setError]   = useState('')
  const inputRef            = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  async function handleSearch(e) {
    e.preventDefault()
    if (!query.trim()) return
    setError('')
    setBusy(true)
    try {
      const result = await lookupArticle(query)
      onResult(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5 p-6">
      {/* Sources legend */}
      <div className="flex flex-wrap gap-2">
        {['PubMed', 'CrossRef', 'Semantic Scholar'].map(s => {
          const st = SOURCE_STYLE[s]
          return (
            <span
              key={s}
              className="text-[11px] font-medium px-2.5 py-1 rounded-full"
              style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}
            >
              {s}
            </span>
          )
        })}
        <span className="text-[11px]" style={{ color: '#9CA3AF', alignSelf: 'center' }}>
          — gelijktijdig doorzocht
        </span>
      </div>

      {/* Search form */}
      <form onSubmit={handleSearch} className="flex flex-col gap-3">
        <div>
          <Label>DOI, PubMed ID of artikeltitel</Label>
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: '#C4C0BA' }}
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => { setQuery(e.target.value); setError('') }}
              placeholder="10.1037/lhb0000310  ·  25077668  ·  Eyewitness lineup sequential"
              className="w-full pl-9 pr-4 py-2.5 text-sm rounded-lg outline-none transition-all"
              style={{ border: '1.5px solid #E5E7EB', color: '#111827', background: '#FAFAFA' }}
              onFocus={e => { e.target.style.borderColor = TEAL; e.target.style.background = '#fff' }}
              onBlur={e =>  { e.target.style.borderColor = '#E5E7EB'; e.target.style.background = '#FAFAFA' }}
              disabled={busy}
            />
          </div>
          <p className="text-[11px] mt-1.5" style={{ color: '#9CA3AF' }}>
            Accepteert DOI's (10.xxxx/…), PubMed ID's (alleen cijfers), PubMed URL's of vrije-tekstzoekopdrach­ten
          </p>
        </div>

        {/* Error */}
        {error && (
          <div
            className="flex items-start gap-2 px-3 py-2.5 rounded-lg text-xs"
            style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}
          >
            <AlertCircle size={13} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy || !query.trim()}
          className="flex items-center justify-center gap-2 w-full py-2.5 text-sm font-semibold text-white rounded-lg transition-opacity disabled:opacity-50"
          style={{ background: NAVY, borderRadius: '8px' }}
        >
          {busy
            ? <><Loader2 size={15} className="animate-spin" /> 3 databases doorzoeken…</>
            : <><Search size={15} /> Zoeken</>
          }
        </button>
      </form>
    </div>
  )
}

// ─── Article form (shared by import + manual) ─────────────────────────────

function ArticleForm({ form, setField, importMeta }) {
  return (
    <div className="flex flex-col gap-4 p-6 overflow-y-auto" style={{ maxHeight: '55vh' }}>

      {/* Source badges — only shown after import */}
      {importMeta && (
        <div
          className="flex flex-wrap items-center gap-2 px-3 py-2.5 rounded-lg"
          style={{ background: '#F8F7F4', border: '1px solid #E8E5DF' }}
        >
          <span className="text-xs font-medium" style={{ color: '#6B7280' }}>Gegevens van:</span>
          {importMeta.sources.map(s => <SourceBadge key={s} name={s} />)}
          {importMeta.citationCount != null && (
            <span className="ml-auto text-xs font-medium" style={{ color: '#9CA3AF' }}>
              {importMeta.citationCount.toLocaleString()} citaties
            </span>
          )}
        </div>
      )}

      {/* Title */}
      <div>
        <Label required>Titel</Label>
        <Textarea
          value={form.title}
          onChange={v => setField('title', v)}
          placeholder="Artikeltitel"
          rows={2}
        />
      </div>

      {/* Authors */}
      <div>
        <Label>Auteurs</Label>
        <Input
          value={form.authors}
          onChange={v => setField('authors', v)}
          placeholder="Achternaam, V.; Achternaam, V."
        />
      </div>

      {/* Journal + Year */}
      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <Label>Tijdschrift</Label>
          <Input
            value={form.journal}
            onChange={v => setField('journal', v)}
            placeholder="Law and Human Behavior"
          />
        </div>
        <div>
          <Label>Jaar</Label>
          <Input
            value={form.year}
            onChange={v => setField('year', v)}
            placeholder="2021"
            type="number"
            min="1900"
            max={new Date().getFullYear() + 1}
          />
        </div>
      </div>

      {/* Abstract */}
      <div>
        <Label>Samenvatting</Label>
        <Textarea
          value={form.abstract}
          onChange={v => setField('abstract', v)}
          placeholder="Korte samenvatting van het artikel…"
          rows={4}
        />
      </div>

      {/* Topic + Star rating */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Onderwerp</Label>
          <select
            value={form.topic}
            onChange={e => setField('topic', e.target.value)}
            className="w-full px-3 py-2.5 text-sm rounded-lg outline-none transition-all appearance-none"
            style={{ border: '1.5px solid #E5E7EB', color: form.topic ? '#111827' : '#9CA3AF', background: '#FAFAFA' }}
            onFocus={e => { e.target.style.borderColor = TEAL }}
            onBlur={e =>  { e.target.style.borderColor = '#E5E7EB' }}
          >
            <option value="">Selecteer onderwerp…</option>
            {TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <Label>Sterrenbeoordeling</Label>
          <div className="flex items-center h-[42px]">
            <StarPicker
              value={form.star_rating}
              onChange={v => setField('star_rating', v)}
            />
          </div>
        </div>
      </div>

      {/* Case reference + DOI */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Zaakreferentie</Label>
          <Input
            value={form.case_ref}
            onChange={v => setField('case_ref', v)}
            placeholder="Zaak 2024-03"
          />
        </div>
        <div>
          <Label>DOI</Label>
          <Input
            value={form.doi}
            onChange={v => setField('doi', v)}
            placeholder="10.1037/lhb0000310"
          />
        </div>
      </div>
    </div>
  )
}

// ─── Main modal ───────────────────────────────────────────────────────────

export default function AddArticleModal({ onClose, onSaved }) {
  const { user } = useAuth()

  const [screen, setScreen]       = useState('picker')  // picker | search | form
  const [origin, setOrigin]       = useState(null)       // 'import' | 'manual'
  const [importMeta, setImportMeta] = useState(null)
  const [form, setForm]           = useState(EMPTY_FORM)
  const [saving, setSaving]       = useState(false)
  const [saveError, setSaveError] = useState('')

  // Close on Escape
  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  function setField(key, val) {
    setForm(f => ({ ...f, [key]: val }))
  }

  function goImport() {
    setOrigin('import')
    setScreen('search')
  }

  function goManual() {
    setForm(EMPTY_FORM)
    setImportMeta(null)
    setOrigin('manual')
    setScreen('form')
  }

  function handleSearchResult(result) {
    setForm({
      title:       result.title        ?? '',
      authors:     result.authors      ?? '',
      journal:     result.journal      ?? '',
      year:        result.year != null ? String(result.year) : '',
      abstract:    result.abstract     ?? '',
      topic:       '',
      star_rating: 0,
      case_ref:    '',
      doi:         result.doi          ?? '',
    })
    setImportMeta({ sources: result.sources, citationCount: result.citationCount })
    setScreen('form')
  }

  async function handleSave() {
    if (!form.title.trim()) return setSaveError('Titel is vereist.')
    setSaving(true)
    setSaveError('')
    try {
      await saveArticle(user.id, form)
      onSaved()
      onClose()
    } catch (err) {
      setSaveError(err.message)
      setSaving(false)
    }
  }

  function handleBack() {
    setSaveError('')
    if (screen === 'form' && origin === 'import') { setScreen('search'); setImportMeta(null) }
    else { setScreen('picker'); setOrigin(null); setImportMeta(null) }
  }

  // ── Header labels ──
  const titles = { picker: 'Artikel Toevoegen', search: 'Importeren uit Database', form: 'Controleren & Opslaan' }

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(2px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      {/* Card */}
      <div
        className="w-full bg-white flex flex-col overflow-hidden"
        style={{
          maxWidth: '560px',
          borderRadius: '12px',
          boxShadow: '0 8px 40px rgba(0,0,0,0.18)',
        }}
      >
        {/* Modal header */}
        <div
          className="flex items-center justify-between px-6 py-4 shrink-0"
          style={{ borderBottom: '1px solid #F3F4F6' }}
        >
          <h2 className="text-base font-bold" style={{ color: NAVY }}>
            {titles[screen]}
          </h2>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
            style={{ color: '#9CA3AF' }}
            onMouseEnter={e => { e.currentTarget.style.background = '#F3F4F6' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Screens */}
        {screen === 'picker' && (
          <PickerScreen onImport={goImport} onManual={goManual} />
        )}

        {screen === 'search' && (
          <SearchScreen onResult={handleSearchResult} onBack={handleBack} />
        )}

        {screen === 'form' && (
          <ArticleForm form={form} setField={setField} importMeta={importMeta} />
        )}

        {/* Footer — shown on search and form screens */}
        {screen !== 'picker' && (
          <div
            className="flex items-center justify-between gap-3 px-6 py-4 shrink-0"
            style={{ borderTop: '1px solid #F3F4F6' }}
          >
            <button
              onClick={handleBack}
              className="flex items-center gap-1.5 text-sm font-medium"
              style={{ color: '#6B7280' }}
            >
              <ArrowLeft size={14} />
              Terug
            </button>

            <div className="flex items-center gap-3">
              {saveError && (
                <p className="text-xs" style={{ color: '#B91C1C' }}>{saveError}</p>
              )}
              {screen === 'form' && (
                <button
                  onClick={handleSave}
                  disabled={saving || !form.title.trim()}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg transition-opacity disabled:opacity-50"
                  style={{ background: TEAL, borderRadius: '8px' }}
                >
                  {saving
                    ? <><Loader2 size={14} className="animate-spin" /> Opslaan…</>
                    : 'Artikel Opslaan'
                  }
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
