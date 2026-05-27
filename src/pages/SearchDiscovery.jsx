import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useSubscriptions } from '../context/SubscriptionContext'
import { searchAll } from '../lib/search'
import { fetchArticles, saveArticle } from '../lib/articles'
import {
  Search, X, SlidersHorizontal, ExternalLink, CheckSquare, Square,
  Plus, ChevronLeft, ChevronRight, BookOpen, Loader2,
} from 'lucide-react'
import FollowPopover from '../components/FollowPopover'

const NAVY = '#1B2A4A'
const TEAL = '#4A9B8F'

const SOURCE_STYLE = {
  'PubMed':           { bg: '#EFF6FF', color: '#1D4ED8' },
  'CrossRef':         { bg: '#F0FDF4', color: '#15803D' },
  'Semantic Scholar': { bg: '#FAF5FF', color: '#7E22CE' },
}

const YEAR_OPTIONS = [
  { label: 'Elk jaar',       value: null },
  { label: 'Vorig jaar',     value: new Date().getFullYear() - 1 },
  { label: 'Laatste 5 jaar', value: new Date().getFullYear() - 5 },
  { label: 'Laatste 10 jaar',value: new Date().getFullYear() - 10 },
]

const TOPIC_OPTIONS = [
  'Elk onderwerp',
  'Eyewitness Testimony',
  'Statement Validity',
  'Interrogation Methods',
  'Risk Assessment',
  'Cognitive Bias',
]

const SUGGESTED = [
  'Cognitive Interview techniques',
  'False confessions interrogation',
  'Eyewitness reliability factors',
  'Risk assessment recidivism',
  'Statement validity analysis',
  'Memory and trauma forensic',
]

const PAGE_SIZE = 10

// ─── Helpers ─────────────────────────────────────────────────────────────────

function SourceBadge({ source }) {
  const s = SOURCE_STYLE[source] ?? { bg: '#F3F4F6', color: '#6B7280' }
  return (
    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: s.bg, color: s.color }}>
      {source}
    </span>
  )
}

function InLibraryBadge() {
  return (
    <span
      className="text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1"
      style={{ background: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0' }}
    >
      <BookOpen size={9} strokeWidth={2.5} />
      In Bibliotheek
    </span>
  )
}

// ─── Result row ───────────────────────────────────────────────────────────────

function parseAuthors(str) {
  if (!str) return []
  const bySemi = str.split(';').map(s => s.trim()).filter(Boolean)
  return bySemi.length > 1 ? bySemi : [str.trim()]
}

function ResultRow({ result, selected, onToggle, onPreview, previewOpen, inLibrary, addingId, onAddSingle }) {
  const { isFollowing } = useSubscriptions()
  const [popover, setPopover] = useState(null)
  const isSelected = selected.has(result._id)
  const isPreview  = previewOpen === result._id

  function openAuthorPopover(e, name) {
    e.stopPropagation()
    const anchor = e.currentTarget.getBoundingClientRect()
    setPopover(prev => prev?.value === name ? null : { type: 'author', value: name, anchor })
  }

  const parsedAuthors = parseAuthors(result.authors)

  return (
    <>
      <div
        className="flex gap-3 px-5 py-4 transition-colors cursor-pointer"
        style={{
          borderBottom: '1px solid #F3F4F6',
          background:   isPreview ? 'rgba(74,155,143,0.04)' : (isSelected ? 'rgba(74,155,143,0.03)' : 'white'),
          borderLeft:   isPreview ? `3px solid ${TEAL}` : '3px solid transparent',
        }}
        onClick={() => onPreview(isPreview ? null : result._id)}
      >
        <div className="shrink-0 pt-0.5" onClick={e => { e.stopPropagation(); onToggle(result._id) }}>
          {isSelected
            ? <CheckSquare size={16} style={{ color: TEAL }} />
            : <Square size={16} style={{ color: '#D1D5DB' }} />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            {result.sources.map(s => <SourceBadge key={s} source={s} />)}
            {inLibrary && <InLibraryBadge />}
            {result.citationCount != null && (
              <span className="text-[10px] font-medium" style={{ color: '#9CA3AF' }}>
                {result.citationCount.toLocaleString()} citaties
              </span>
            )}
          </div>
          <p className="text-sm font-semibold leading-snug mb-1 line-clamp-2" style={{ color: NAVY }}>{result.title}</p>
          {(result.authors || result.journal || result.year) && (
            <p className="text-xs mb-1.5" style={{ color: '#6B7280' }}>
              {parsedAuthors.slice(0, 3).map((name, i) => (
                <span key={name + i}>
                  <button
                    onClick={e => openAuthorPopover(e, name)}
                    className="transition-colors"
                    style={{ color: isFollowing('author', name) ? TEAL : '#6B7280', fontWeight: isFollowing('author', name) ? 600 : 400 }}
                    title={`Volg ${name}`}
                  >
                    {name}
                  </button>
                  {i < Math.min(parsedAuthors.length, 3) - 1 && '; '}
                </span>
              ))}
              {parsedAuthors.length > 3 && ' et al.'}
              {(result.journal || result.year) && ' · '}
              {[result.journal, result.year].filter(Boolean).join(' · ')}
            </p>
          )}
          {result.abstract && (
            <p className="text-xs leading-relaxed line-clamp-2" style={{ color: '#9CA3AF' }}>{result.abstract}</p>
          )}
        </div>

        {!inLibrary && (
          <div className="shrink-0 self-start pt-0.5" onClick={e => e.stopPropagation()}>
            <button
              onClick={() => onAddSingle(result)}
              disabled={addingId === result._id}
              className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition-colors"
              style={{
                border: `1px solid ${TEAL}`, color: TEAL, background: 'transparent',
                cursor: addingId === result._id ? 'default' : 'pointer',
                opacity: addingId === result._id ? 0.5 : 1,
              }}
            >
              {addingId === result._id ? <Loader2 size={10} className="animate-spin" /> : <Plus size={10} />}
              Toevoegen
            </button>
          </div>
        )}
      </div>

      {popover && (
        <FollowPopover
          type={popover.type}
          value={popover.value}
          anchor={popover.anchor}
          onClose={() => setPopover(null)}
        />
      )}
    </>
  )
}

// ─── Preview panel ────────────────────────────────────────────────────────────

function PreviewPanel({ result, inLibrary, onClose, onAdd, adding }) {
  if (!result) return null
  return (
    <div
      className="flex flex-col bg-white overflow-hidden"
      style={{ width: '340px', minWidth: '340px', borderLeft: '1px solid #E8E5DF', height: '100%', overflowY: 'auto' }}
    >
      <div className="flex items-start justify-between gap-3 p-5 shrink-0" style={{ borderBottom: '1px solid #F3F4F6' }}>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap gap-1.5 mb-2">
            {result.sources.map(s => <SourceBadge key={s} source={s} />)}
            {inLibrary && <InLibraryBadge />}
          </div>
          <p className="text-sm font-bold leading-snug" style={{ color: NAVY }}>{result.title}</p>
        </div>
        <button onClick={onClose} className="shrink-0 mt-0.5">
          <X size={15} style={{ color: '#9CA3AF' }} />
        </button>
      </div>

      <div className="px-5 py-4 space-y-3" style={{ borderBottom: '1px solid #F3F4F6' }}>
        {result.authors && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider mb-0.5" style={{ color: '#A8A29E' }}>Auteurs</p>
            <p className="text-xs" style={{ color: '#374151' }}>{result.authors}</p>
          </div>
        )}
        <div className="flex gap-6">
          {result.journal && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider mb-0.5" style={{ color: '#A8A29E' }}>Tijdschrift</p>
              <p className="text-xs" style={{ color: '#374151' }}>{result.journal}</p>
            </div>
          )}
          {result.year && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider mb-0.5" style={{ color: '#A8A29E' }}>Jaar</p>
              <p className="text-xs" style={{ color: '#374151' }}>{result.year}</p>
            </div>
          )}
          {result.citationCount != null && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider mb-0.5" style={{ color: '#A8A29E' }}>Citaties</p>
              <p className="text-xs" style={{ color: '#374151' }}>{result.citationCount.toLocaleString()}</p>
            </div>
          )}
        </div>
        {result.doi && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider mb-0.5" style={{ color: '#A8A29E' }}>DOI</p>
            <p className="text-xs font-mono break-all" style={{ color: '#6B7280' }}>{result.doi}</p>
          </div>
        )}
      </div>

      {result.abstract && (
        <div className="px-5 py-4 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: '#A8A29E' }}>Samenvatting</p>
          <p className="text-xs leading-relaxed" style={{ color: '#374151' }}>{result.abstract}</p>
        </div>
      )}

      <div className="p-5 shrink-0 flex gap-2" style={{ borderTop: '1px solid #F3F4F6' }}>
        {!inLibrary && (
          <button
            onClick={onAdd}
            disabled={adding}
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg transition-colors flex-1 justify-center"
            style={{ background: TEAL, color: 'white', opacity: adding ? 0.6 : 1, cursor: adding ? 'default' : 'pointer' }}
          >
            {adding ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
            Toevoegen aan Bibliotheek
          </button>
        )}
        {result.doi && (
          <a
            href={`https://doi.org/${result.doi}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
            style={{ border: '1px solid #E5E7EB', color: '#6B7280', background: 'transparent' }}
          >
            <ExternalLink size={12} />
            Bekijken
          </a>
        )}
      </div>
    </div>
  )
}

// ─── Bulk action bar ─────────────────────────────────────────────────────────

function BulkBar({ count, onAdd, adding, onClear }) {
  if (count === 0) return null
  return (
    <div
      className="flex items-center justify-between px-5 py-3 shrink-0"
      style={{ background: NAVY, borderBottom: '1px solid rgba(255,255,255,0.08)' }}
    >
      <span className="text-sm text-white font-medium">{count} geselecteerd</span>
      <div className="flex items-center gap-2">
        <button
          onClick={onClear}
          className="text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
          style={{ color: 'rgba(255,255,255,0.7)', border: '1px solid rgba(255,255,255,0.2)' }}
        >
          Wissen
        </button>
        <button
          onClick={onAdd}
          disabled={adding}
          className="flex items-center gap-1.5 text-xs font-semibold px-4 py-1.5 rounded-lg transition-colors"
          style={{ background: TEAL, color: 'white', opacity: adding ? 0.7 : 1 }}
        >
          {adding ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
          {count} Toevoegen aan Bibliotheek
        </button>
      </div>
    </div>
  )
}

// ─── Empty / suggested ────────────────────────────────────────────────────────

function SuggestedSearches({ onSearch }) {
  return (
    <div className="flex flex-col items-center justify-center flex-1 py-16 px-8">
      <div className="w-14 h-14 rounded-full flex items-center justify-center mb-4" style={{ background: '#F0EEE9' }}>
        <Search size={24} style={{ color: '#C4C0BA' }} />
      </div>
      <p className="text-sm font-semibold mb-1" style={{ color: NAVY }}>Zoek door PubMed, CrossRef & Semantic Scholar</p>
      <p className="text-xs text-center mb-8" style={{ color: '#9CA3AF' }}>
        Voer een onderwerp, auteur, DOI of PubMed ID in om relevante artikelen te vinden
      </p>
      <div className="w-full max-w-md">
        <p className="text-[10.5px] font-semibold uppercase tracking-wider mb-3" style={{ color: '#A8A29E' }}>Suggesties</p>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED.map(s => (
            <button
              key={s}
              onClick={() => onSearch(s)}
              className="text-xs font-medium px-3 py-1.5 rounded-full transition-colors"
              style={{ background: '#F3F4F6', color: '#374151', border: '1px solid #E5E7EB' }}
              onMouseEnter={e => { e.currentTarget.style.background = '#E5E7EB' }}
              onMouseLeave={e => { e.currentTarget.style.background = '#F3F4F6' }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function SearchDiscovery() {
  const { user } = useAuth()

  const [query,        setQuery]        = useState('')
  const [inputVal,     setInputVal]     = useState('')
  const [results,      setResults]      = useState([])
  const [loading,      setLoading]      = useState(false)
  const [errors,       setErrors]       = useState([])
  const [searched,     setSearched]     = useState(false)

  const [filterSource, setFilterSource] = useState('All')
  const [filterYear,   setFilterYear]   = useState(null)
  const [filterTopic,  setFilterTopic]  = useState('Elk onderwerp')
  const [showFilters,  setShowFilters]  = useState(false)

  const [selected,     setSelected]     = useState(new Set())
  const [addingId,     setAddingId]     = useState(null)
  const [bulkAdding,   setBulkAdding]   = useState(false)
  const [previewId,    setPreviewId]    = useState(null)
  const [page,         setPage]         = useState(1)
  const [libraryTitles, setLibraryTitles] = useState(new Set())
  const { show: showToast } = useToast()
  const { follow } = useSubscriptions()

  useEffect(() => {
    if (!user) return
    fetchArticles(user.id).then(arts => {
      setLibraryTitles(new Set(arts.map(a => a.title?.toLowerCase().trim())))
    }).catch(() => {})
  }, [user])

  async function doSearch(q) {
    const trimmed = q?.trim()
    if (!trimmed) return
    setLoading(true)
    setResults([])
    setErrors([])
    setSelected(new Set())
    setPreviewId(null)
    setPage(1)
    setSearched(true)
    setQuery(trimmed)
    try {
      const { results: res, errors: errs } = await searchAll(trimmed, { maxResults: 20 })
      setResults(res.map((r, i) => ({ ...r, _id: `${i}-${r.doi ?? r.title ?? i}` })))
      setErrors(errs)
    } catch (e) {
      setErrors([{ source: 'All', error: e.message }])
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    doSearch(inputVal)
  }

  function handleSuggested(s) {
    setInputVal(s)
    doSearch(s)
  }

  const filtered = results.filter(r => {
    if (filterSource !== 'All' && !r.sources.includes(filterSource)) return false
    if (filterYear && (!r.year || r.year < filterYear)) return false
    if (filterTopic !== 'Elk onderwerp') {
      const haystack = `${r.title} ${r.abstract}`.toLowerCase()
      if (!haystack.includes(filterTopic.toLowerCase())) return false
    }
    return true
  })

  const pageCount   = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated   = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const previewItem = results.find(r => r._id === previewId) ?? null

  function inLibrary(r) {
    return libraryTitles.has(r.title?.toLowerCase().trim())
  }

  function toggleSelect(id) {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  async function addSingle(r) {
    setAddingId(r._id)
    try {
      await saveArticle(user.id, {
        title: r.title, authors: r.authors ?? '', journal: r.journal ?? '',
        year: r.year, abstract: r.abstract ?? '', topic: '', star_rating: null, case_ref: '',
      })
      setLibraryTitles(prev => new Set([...prev, r.title?.toLowerCase().trim()]))
      const firstAuthor = r.authors?.split(';')[0]?.trim()
      if (firstAuthor) {
        const shortName = firstAuthor.length > 22 ? firstAuthor.slice(0, 22) + '…' : firstAuthor
        showToast(`Artikel toegevoegd aan bibliotheek`, 'success', [
          { label: `Volg ${shortName}`, onClick: () => follow('author', firstAuthor) },
          { label: 'Nee, bedankt',       onClick: () => {} },
        ])
      } else {
        showToast('Artikel toegevoegd aan bibliotheek')
      }
    } catch {
      showToast('Toevoegen mislukt, probeer opnieuw', 'error')
    } finally {
      setAddingId(null)
    }
  }

  async function addBulk() {
    const toAdd = results.filter(r => selected.has(r._id) && !inLibrary(r))
    if (!toAdd.length) return
    setBulkAdding(true)
    try {
      const settled = await Promise.allSettled(toAdd.map(r => saveArticle(user.id, {
        title: r.title, authors: r.authors ?? '', journal: r.journal ?? '',
        year: r.year, abstract: r.abstract ?? '', topic: '', star_rating: null, case_ref: '',
      })))
      const added = toAdd.filter((_, i) => settled[i].status === 'fulfilled')
      setLibraryTitles(prev => new Set([...prev, ...added.map(r => r.title?.toLowerCase().trim())]))
      setSelected(new Set())
      if (added.length > 0) showToast(`${added.length} artikel${added.length !== 1 ? 'en' : ''} toegevoegd aan bibliotheek`)
      if (added.length < toAdd.length) showToast('Sommige artikelen konden niet worden toegevoegd', 'error')
    } finally {
      setBulkAdding(false)
    }
  }

  const sourceOptions = ['All', 'PubMed', 'CrossRef', 'Semantic Scholar']

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* Search header */}
      <div className="shrink-0 px-8 py-5" style={{ borderBottom: '1px solid #E8E5DF', background: '#FAFAF8' }}>
        <form onSubmit={handleSubmit} className="flex gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2" style={{ color: '#9CA3AF' }} />
            <input
              type="text"
              value={inputVal}
              onChange={e => setInputVal(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); doSearch(inputVal) } }}
              placeholder="Zoek op onderwerp, auteur, DOI of PubMed ID..."
              className="w-full h-11 pl-10 pr-4 rounded-xl text-sm outline-none transition-shadow"
              style={{ background: 'white', border: '1.5px solid #E5E7EB', color: NAVY }}
              onFocus={e  => { e.target.style.borderColor = TEAL; e.target.style.boxShadow = `0 0 0 3px rgba(74,155,143,0.10)` }}
              onBlur={e   => { e.target.style.borderColor = '#E5E7EB'; e.target.style.boxShadow = 'none' }}
            />
            {inputVal && (
              <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2" onClick={() => setInputVal('')}>
                <X size={14} style={{ color: '#9CA3AF' }} />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="h-11 px-6 rounded-xl text-sm font-semibold text-white transition-opacity"
            style={{ background: NAVY }}
            onMouseEnter={e => e.currentTarget.style.opacity = '0.88'}
            onMouseLeave={e => e.currentTarget.style.opacity = '1'}
          >
            Zoeken
          </button>
          <button
            type="button"
            className="h-11 px-4 rounded-xl transition-colors"
            style={{ border: '1.5px solid #E5E7EB', background: showFilters ? NAVY : 'white', color: showFilters ? 'white' : '#6B7280' }}
            onClick={() => setShowFilters(f => !f)}
          >
            <SlidersHorizontal size={15} />
          </button>
        </form>

        {showFilters && (
          <div className="flex flex-wrap gap-3 mt-4 pt-4" style={{ borderTop: '1px solid #F3F4F6' }}>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: '#A8A29E' }}>Bron</span>
              {sourceOptions.map(s => (
                <button key={s}
                  onClick={() => setFilterSource(s)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-full transition-colors"
                  style={{ background: filterSource === s ? NAVY : '#F3F4F6', color: filterSource === s ? 'white' : '#6B7280' }}
                >
                  {s === 'All' ? 'Alle' : s}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: '#A8A29E' }}>Jaar</span>
              {YEAR_OPTIONS.map(y => (
                <button key={y.label}
                  onClick={() => setFilterYear(y.value)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-full transition-colors"
                  style={{ background: filterYear === y.value ? NAVY : '#F3F4F6', color: filterYear === y.value ? 'white' : '#6B7280' }}
                >
                  {y.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: '#A8A29E' }}>Onderwerp</span>
              {TOPIC_OPTIONS.map(t => (
                <button key={t}
                  onClick={() => setFilterTopic(t)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-full transition-colors"
                  style={{ background: filterTopic === t ? NAVY : '#F3F4F6', color: filterTopic === t ? 'white' : '#6B7280' }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <BulkBar count={selected.size} onAdd={addBulk} adding={bulkAdding} onClear={() => setSelected(new Set())} />

      <div className="flex flex-1 overflow-hidden">
        <div className="flex flex-col flex-1 overflow-hidden">
          {!searched && !loading ? (
            <SuggestedSearches onSearch={handleSuggested} />
          ) : loading ? (
            <div className="flex flex-col items-center justify-center flex-1 gap-3">
              <div className="w-8 h-8 rounded-full border-2 animate-spin" style={{ borderColor: NAVY, borderTopColor: 'transparent' }} />
              <p className="text-sm" style={{ color: '#9CA3AF' }}>Zoeken in PubMed, CrossRef, Semantic Scholar…</p>
            </div>
          ) : (
            <>
              {/* Result count + errors (always shown after search) */}
              <div
                className="flex items-center justify-between px-5 py-2.5 shrink-0"
                style={{ borderBottom: '1px solid #F3F4F6', background: '#FAFAFA' }}
              >
                <span className="text-xs" style={{ color: '#9CA3AF' }}>
                  {filtered.length} resultaat{filtered.length !== 1 ? 'en' : ''} voor <strong style={{ color: '#6B7280' }}>"{query}"</strong>
                </span>
                {errors.length > 0 && (
                  <span className="text-[10.5px]" style={{ color: '#EF4444' }}>
                    {errors.map(e => e.source).join(', ')} niet beschikbaar
                  </span>
                )}
              </div>

              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center flex-1 gap-2">
                  <p className="text-sm font-medium" style={{ color: '#6B7280' }}>Geen resultaten gevonden</p>
                  <p className="text-xs" style={{ color: '#9CA3AF' }}>Probeer andere zoektermen of verwijder filters</p>
                </div>
              ) : (
                <>
                  <div className="flex-1 overflow-y-auto">
                    {paginated.map(r => (
                      <ResultRow
                        key={r._id}
                        result={r}
                        selected={selected}
                        onToggle={toggleSelect}
                        onPreview={setPreviewId}
                        previewOpen={previewId}
                        inLibrary={inLibrary(r)}
                        addingId={addingId}
                        onAddSingle={addSingle}
                      />
                    ))}
                  </div>

                  {pageCount > 1 && (
                    <div className="flex items-center justify-center gap-3 py-3 shrink-0" style={{ borderTop: '1px solid #F3F4F6' }}>
                      <button
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        disabled={page === 1}
                        className="flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
                        style={{ color: page === 1 ? '#D1D5DB' : '#6B7280', border: '1px solid #E5E7EB' }}
                      >
                        <ChevronLeft size={13} /> Vorige
                      </button>
                      <span className="text-xs" style={{ color: '#9CA3AF' }}>
                        Pagina {page} van {pageCount}
                      </span>
                      <button
                        onClick={() => setPage(p => Math.min(pageCount, p + 1))}
                        disabled={page === pageCount}
                        className="flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
                        style={{ color: page === pageCount ? '#D1D5DB' : '#6B7280', border: '1px solid #E5E7EB' }}
                      >
                        Volgende <ChevronRight size={13} />
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>

        {previewItem && (
          <PreviewPanel
            result={previewItem}
            inLibrary={inLibrary(previewItem)}
            onClose={() => setPreviewId(null)}
            onAdd={() => addSingle(previewItem)}
            adding={addingId === previewItem._id}
          />
        )}
      </div>
    </div>
  )
}
