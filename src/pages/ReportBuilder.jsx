import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core'
import {
  SortableContext, verticalListSortingStrategy, useSortable, arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  fetchReports, createReport,
  fetchSections, createSection, updateSection, deleteSection,
  fetchReportArticles, addArticleToReport, updateReportArticle,
  removeArticleFromReport, reorderReportArticles,
  formatAPA, exportReportToDocx,
} from '../lib/reports'
import { fetchArticles, saveArticle } from '../lib/articles'
import { searchAll } from '../lib/search'
import {
  FileText, Plus, GripVertical, ChevronDown, ChevronUp, X, Copy,
  Check, FileDown, BookOpen, Search, Loader2, CheckSquare, Square,
} from 'lucide-react'

const NAVY = '#1B2A4A'
const TEAL = '#4A9B8F'
const SECTION_COLORS = ['#4A9B8F', '#7E22CE', '#C2410C', '#1D4ED8', '#B45309', '#0F766E']
const DEFAULT_SECTIONS = ['Achtergrond', 'Methoden', 'Bewijzen', 'Conclusies']

// ─── New Report Modal ────────────────────────────────────────────────────────

function NewReportModal({ onClose, onCreate }) {
  const [title, setTitle]   = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState('')

  async function handleCreate() {
    if (!title.trim()) return
    setSaving(true)
    setError('')
    try {
      await onCreate(title.trim())
    } catch (e) {
      setError(e.message || 'Aanmaken mislukt. Controleer of de tabellen bestaan in Supabase.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-40" style={{ background: 'rgba(0,0,0,0.35)' }} onClick={onClose} />
      <div
        className="fixed z-50 bg-white p-6"
        style={{
          width: '400px',
          top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          borderRadius: '16px',
          boxShadow: '0 24px 80px rgba(0,0,0,0.2)',
        }}
      >
        <h2 className="text-base font-bold mb-4" style={{ color: NAVY }}>Nieuw Rapport</h2>
        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleCreate()}
          placeholder="Rapporttitel..."
          autoFocus
          className="w-full h-10 px-3 rounded-lg text-sm mb-1 outline-none"
          style={{ border: '1.5px solid #E5E7EB', color: NAVY }}
          onFocus={e  => e.target.style.borderColor = TEAL}
          onBlur={e   => e.target.style.borderColor = '#E5E7EB'}
        />
        {error && (
          <p className="text-xs mb-4 mt-1" style={{ color: '#B91C1C' }}>{error}</p>
        )}
        {!error && <div className="mb-4" />}
        <div className="flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="text-sm font-medium px-4 py-2 rounded-lg transition-colors"
            style={{ color: '#6B7280', border: '1px solid #E5E7EB' }}
          >
            Annuleren
          </button>
          <button
            onClick={handleCreate}
            disabled={!title.trim() || saving}
            className="flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-lg text-white"
            style={{ background: TEAL, opacity: !title.trim() || saving ? 0.6 : 1 }}
          >
            {saving && <Loader2 size={13} className="animate-spin" />}
            Rapport Aanmaken
          </button>
        </div>
      </div>
    </>
  )
}

// ─── Source Picker Modal ─────────────────────────────────────────────────────

function SourcePickerModal({ userId, existingArticleIds, onClose, onAdd }) {
  const [tab,           setTab]           = useState('library')
  const [library,       setLibrary]       = useState([])
  const [searchQuery,   setSearchQuery]   = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching,     setSearching]     = useState(false)
  const [selected,      setSelected]      = useState(new Set())
  const [adding,        setAdding]        = useState(false)

  useEffect(() => {
    fetchArticles(userId).then(arts => {
      setLibrary(arts.filter(a => !existingArticleIds.has(a.id)))
    }).catch(() => {})
  }, [userId, existingArticleIds])

  async function doSearch(q) {
    if (!q.trim()) return
    setSearching(true)
    try {
      const { results } = await searchAll(q, { maxResults: 15 })
      setSearchResults(results.map((r, i) => ({ ...r, _id: `sr-${i}` })))
    } catch (e) {
      console.error(e)
    } finally {
      setSearching(false)
    }
  }

  function toggle(id) {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  async function handleAdd() {
    if (!selected.size) return
    setAdding(true)
    try {
      const toAdd = []
      if (tab === 'library') {
        for (const id of selected) {
          const art = library.find(a => a.id === id)
          if (art) toAdd.push({ articleId: art.id })
        }
      } else {
        for (const _id of selected) {
          const r = searchResults.find(x => x._id === _id)
          if (!r) continue
          const saved = await saveArticle(userId, {
            title: r.title, authors: r.authors ?? '', journal: r.journal ?? '',
            year: r.year, abstract: r.abstract ?? '', topic: '', star_rating: null, case_ref: '',
          })
          toAdd.push({ articleId: saved.id })
        }
      }
      await onAdd(toAdd)
      onClose()
    } catch (e) {
      console.error('Toevoegen mislukt:', e)
    } finally {
      setAdding(false)
    }
  }

  const TABS = [['library', 'Mijn Bibliotheek'], ['search', 'Zoeken']]

  return (
    <>
      <div className="fixed inset-0 z-40" style={{ background: 'rgba(0,0,0,0.4)' }} onClick={onClose} />
      <div
        className="fixed z-50 bg-white flex flex-col"
        style={{
          width: '640px', height: '68vh',
          top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          borderRadius: '16px',
          boxShadow: '0 24px 80px rgba(0,0,0,0.2)',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 shrink-0" style={{ borderBottom: '1px solid #F3F4F6' }}>
          <h2 className="text-base font-bold" style={{ color: NAVY }}>Bronnen Toevoegen aan Rapport</h2>
          <button onClick={onClose}><X size={17} style={{ color: '#9CA3AF' }} /></button>
        </div>

        {/* Tabs */}
        <div className="flex gap-0 px-6 shrink-0" style={{ borderBottom: '1px solid #F3F4F6' }}>
          {TABS.map(([key, label]) => (
            <button
              key={key}
              onClick={() => { setTab(key); setSelected(new Set()) }}
              className="px-4 py-2.5 text-sm font-medium transition-colors"
              style={{
                color:        tab === key ? TEAL : '#6B7280',
                borderBottom: tab === key ? `2px solid ${TEAL}` : '2px solid transparent',
                marginBottom: '-1px',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex flex-col flex-1 overflow-hidden">
          {tab === 'library' ? (
            <div className="flex-1 overflow-y-auto">
              {library.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-2">
                  <BookOpen size={28} style={{ color: '#D1D5DB' }} />
                  <p className="text-sm" style={{ color: '#9CA3AF' }}>Alle bibliotheekartikelen zitten al in dit rapport</p>
                </div>
              ) : (
                library.map(a => (
                  <div
                    key={a.id}
                    className="flex items-start gap-3 px-5 py-3.5 cursor-pointer transition-colors"
                    style={{
                      borderBottom: '1px solid #F3F4F6',
                      background:   selected.has(a.id) ? 'rgba(74,155,143,0.04)' : 'white',
                    }}
                    onClick={() => toggle(a.id)}
                  >
                    <div className="shrink-0 pt-0.5">
                      {selected.has(a.id)
                        ? <CheckSquare size={16} style={{ color: TEAL }} />
                        : <Square      size={16} style={{ color: '#D1D5DB' }} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold leading-snug" style={{ color: NAVY }}>{a.title}</p>
                      {a.authors && <p className="text-xs mt-0.5" style={{ color: '#9CA3AF' }}>{a.authors}</p>}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="flex flex-col flex-1 overflow-hidden">
              <div className="shrink-0 px-5 py-3" style={{ borderBottom: '1px solid #F3F4F6' }}>
                <form onSubmit={e => { e.preventDefault(); doSearch(searchQuery) }} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#9CA3AF' }} />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Zoek in PubMed, CrossRef, Semantic Scholar..."
                      autoFocus
                      className="w-full h-9 pl-9 pr-3 rounded-lg text-sm outline-none"
                      style={{ border: '1.5px solid #E5E7EB', color: NAVY }}
                      onFocus={e => e.target.style.borderColor = TEAL}
                      onBlur={e  => e.target.style.borderColor = '#E5E7EB'}
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-lg text-sm font-semibold text-white"
                    style={{ background: NAVY }}
                  >
                    Zoeken
                  </button>
                </form>
              </div>
              <div className="flex-1 overflow-y-auto">
                {searching ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 size={22} className="animate-spin" style={{ color: '#9CA3AF' }} />
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="flex items-center justify-center py-16">
                    <p className="text-sm" style={{ color: '#9CA3AF' }}>Voer een zoekopdracht in om te beginnen</p>
                  </div>
                ) : (
                  searchResults.map(r => (
                    <div
                      key={r._id}
                      className="flex items-start gap-3 px-5 py-3.5 cursor-pointer transition-colors"
                      style={{
                        borderBottom: '1px solid #F3F4F6',
                        background:   selected.has(r._id) ? 'rgba(74,155,143,0.04)' : 'white',
                      }}
                      onClick={() => toggle(r._id)}
                    >
                      <div className="shrink-0 pt-0.5">
                        {selected.has(r._id)
                          ? <CheckSquare size={16} style={{ color: TEAL }} />
                          : <Square      size={16} style={{ color: '#D1D5DB' }} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap gap-1 mb-1">
                          {r.sources?.map(s => (
                            <span key={s} className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: '#EFF6FF', color: '#1D4ED8' }}>{s}</span>
                          ))}
                        </div>
                        <p className="text-sm font-semibold leading-snug line-clamp-2" style={{ color: NAVY }}>{r.title}</p>
                        {r.authors && <p className="text-xs mt-0.5" style={{ color: '#9CA3AF' }}>{r.authors}</p>}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {selected.size > 0 && (
          <div
            className="shrink-0 flex items-center justify-between px-6 py-4"
            style={{ borderTop: '1px solid #F3F4F6', background: '#FAFAFA' }}
          >
            <span className="text-sm" style={{ color: '#6B7280' }}>{selected.size} artikel{selected.size > 1 ? 'en' : ''} geselecteerd</span>
            <button
              onClick={handleAdd}
              disabled={adding}
              className="flex items-center gap-2 text-sm font-semibold px-5 py-2 rounded-xl text-white"
              style={{ background: TEAL, opacity: adding ? 0.7 : 1 }}
            >
              {adding ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
              Toevoegen aan Rapport
            </button>
          </div>
        )}
      </div>
    </>
  )
}

// ─── Reference List Modal ────────────────────────────────────────────────────

function ReferenceModal({ reportArticles, onClose }) {
  const [copied, setCopied] = useState(false)

  const refText = reportArticles
    .map((ra, i) => `${i + 1}. ${formatAPA(ra.article)}`)
    .join('\n\n')

  function copy() {
    navigator.clipboard.writeText(refText).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <>
      <div className="fixed inset-0 z-40" style={{ background: 'rgba(0,0,0,0.4)' }} onClick={onClose} />
      <div
        className="fixed z-50 bg-white flex flex-col"
        style={{
          width: '640px', height: '70vh',
          top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          borderRadius: '16px',
          boxShadow: '0 24px 80px rgba(0,0,0,0.2)',
          overflow: 'hidden',
        }}
      >
        <div
          className="flex items-center justify-between px-6 py-4 shrink-0"
          style={{ borderBottom: '1px solid #F3F4F6' }}
        >
          <h2 className="text-base font-bold" style={{ color: NAVY }}>Referentielijst (APA 7e editie)</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={copy}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
              style={{ border: `1px solid ${copied ? '#10B981' : '#E5E7EB'}`, color: copied ? '#10B981' : '#6B7280' }}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? 'Gekopieerd!' : 'Alles kopiëren'}
            </button>
            <button onClick={onClose}><X size={17} style={{ color: '#9CA3AF' }} /></button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {reportArticles.length === 0 ? (
            <p className="text-sm text-center py-8" style={{ color: '#9CA3AF' }}>Nog geen artikelen in dit rapport</p>
          ) : (
            <div className="space-y-4">
              {reportArticles.map((ra, i) => (
                <div key={ra.id} className="flex gap-3">
                  <span className="shrink-0 text-sm font-bold mt-0.5" style={{ color: TEAL, minWidth: '24px' }}>{i + 1}.</span>
                  <p className="text-sm leading-relaxed" style={{ color: '#374151', fontFamily: 'Georgia, serif' }}>
                    {formatAPA(ra.article)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

// ─── Sortable Article Row ────────────────────────────────────────────────────

function SortableArticleRow({ ra, sections, onRemove, onSectionChange, onNoteChange }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: ra.id })
  const [editingNote, setEditingNote] = useState(false)
  const [noteVal,     setNoteVal]     = useState(ra.relevance_note ?? '')

  async function saveNote() {
    setEditingNote(false)
    if (noteVal !== (ra.relevance_note ?? '')) {
      await onNoteChange(ra.id, noteVal || null)
    }
  }

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      className="group flex gap-3 p-4 rounded-xl mb-2 bg-white"
      style={{
        border:     '1px solid #E8E5DF',
        transform:  CSS.Transform.toString(transform),
        transition,
        opacity:    isDragging ? 0.4 : 1,
        boxShadow:  isDragging ? '0 8px 24px rgba(0,0,0,0.12)' : 'none',
        zIndex:     isDragging ? 50 : undefined,
        position:   'relative',
      }}
    >
      {/* Drag handle */}
      <button
        {...listeners}
        className="shrink-0 pt-1 opacity-25 group-hover:opacity-60 transition-opacity cursor-grab active:cursor-grabbing"
        style={{ color: '#374151' }}
        tabIndex={-1}
      >
        <GripVertical size={15} />
      </button>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold leading-snug mb-1" style={{ color: NAVY }}>
          {ra.article?.title}
        </p>
        {ra.article?.authors && (
          <p className="text-[11px] mb-2" style={{ color: '#9CA3AF' }}>
            {ra.article.authors.split(',').slice(0, 3).join(', ')}{ra.article.authors.split(',').length > 3 ? ' et al.' : ''}
            {ra.article.year ? ` · ${ra.article.year}` : ''}
          </p>
        )}

        {/* Relevance note */}
        {editingNote ? (
          <input
            autoFocus
            value={noteVal}
            onChange={e => setNoteVal(e.target.value)}
            onBlur={saveNote}
            onKeyDown={e => e.key === 'Enter' && saveNote()}
            placeholder="Relevantienoot toevoegen..."
            className="w-full text-xs px-2 py-1.5 rounded-lg outline-none"
            style={{ border: `1.5px solid ${TEAL}`, color: TEAL, fontStyle: 'italic' }}
          />
        ) : (
          <p
            className="text-xs cursor-text"
            style={{ color: ra.relevance_note ? TEAL : '#C4C0BA', fontStyle: 'italic' }}
            onClick={() => setEditingNote(true)}
          >
            {ra.relevance_note || 'Relevantienoot toevoegen…'}
          </p>
        )}
      </div>

      {/* Right actions */}
      <div className="shrink-0 flex flex-col items-end justify-between gap-2 min-w-[120px]">
        <button
          onClick={() => onRemove(ra.id)}
          className="opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <X size={13} style={{ color: '#9CA3AF' }} />
        </button>
        <select
          value={ra.section_id ?? ''}
          onChange={e => onSectionChange(ra.id, e.target.value || null)}
          onClick={e => e.stopPropagation()}
          className="text-[11px] px-2 py-1 rounded-lg"
          style={{
            border:    '1px solid #E5E7EB',
            color:     '#6B7280',
            background: '#F9FAFB',
            cursor:    'pointer',
            maxWidth:  '120px',
          }}
        >
          <option value="">Geen sectie</option>
          {sections.map(s => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>
    </div>
  )
}

// ─── Section Block ───────────────────────────────────────────────────────────

function SectionBlock({ section, articles, onRename, onDelete, isExpanded, onToggle }) {
  const [editingName, setEditingName] = useState(false)
  const [nameVal,     setNameVal]     = useState(section.name)

  async function saveName() {
    setEditingName(false)
    const trimmed = nameVal.trim()
    if (trimmed && trimmed !== section.name) {
      await onRename(section.id, trimmed)
    } else {
      setNameVal(section.name)
    }
  }

  return (
    <div
      className="rounded-xl mb-2.5 overflow-hidden"
      style={{ border: '1px solid #E8E5DF', borderLeft: `3px solid ${section.color}` }}
    >
      {/* Header */}
      <div
        className="group flex items-center gap-2.5 px-4 py-3 cursor-pointer"
        style={{ background: '#FAFAFA' }}
        onClick={onToggle}
      >
        {editingName ? (
          <input
            autoFocus
            value={nameVal}
            onChange={e => setNameVal(e.target.value)}
            onBlur={saveName}
            onKeyDown={e => { if (e.key === 'Enter') saveName(); e.stopPropagation() }}
            onClick={e => e.stopPropagation()}
            className="flex-1 text-sm font-bold px-2 py-0.5 rounded outline-none"
            style={{ border: `1.5px solid ${section.color}`, color: NAVY }}
          />
        ) : (
          <span
            className="flex-1 text-sm font-bold select-none"
            style={{ color: NAVY }}
            onDoubleClick={e => { e.stopPropagation(); setEditingName(true) }}
          >
            {section.name}
          </span>
        )}

        <span
          className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
          style={{ background: section.color + '22', color: section.color }}
        >
          {articles.length}
        </span>

        <button
          onClick={e => { e.stopPropagation(); onDelete(section.id) }}
          className="opacity-0 group-hover:opacity-40 hover:!opacity-100 transition-opacity shrink-0"
          title="Sectie verwijderen"
        >
          <X size={12} style={{ color: '#9CA3AF' }} />
        </button>

        {isExpanded
          ? <ChevronUp   size={14} className="shrink-0" style={{ color: '#9CA3AF' }} />
          : <ChevronDown size={14} className="shrink-0" style={{ color: '#9CA3AF' }} />}
      </div>

      {/* Articles */}
      {isExpanded && (
        <div style={{ background: 'white' }}>
          {articles.length === 0 ? (
            <p className="px-4 py-3 text-xs" style={{ color: '#C4C0BA' }}>
              Wijs artikelen toe via het keuzemenu op elke bron.
            </p>
          ) : (
            articles.map((ra, i) => (
              <div
                key={ra.id}
                className="px-4 py-2.5"
                style={{ borderTop: i === 0 ? 'none' : '1px solid #F3F4F6' }}
              >
                <p className="text-xs font-semibold leading-snug" style={{ color: NAVY }}>{ra.article?.title}</p>
                {ra.article?.authors && (
                  <p className="text-[10.5px] mt-0.5" style={{ color: '#9CA3AF' }}>
                    {ra.article.authors.split(',').slice(0, 2).join(', ')}{ra.article.authors.split(',').length > 2 ? ' et al.' : ''}
                  </p>
                )}
                {ra.relevance_note && (
                  <p className="text-[10.5px] mt-0.5" style={{ color: TEAL, fontStyle: 'italic' }}>
                    {ra.relevance_note}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

// ─── Main ────────────────────────────────────────────────────────────────────

export default function ReportBuilder() {
  const { user } = useAuth()

  const [reports,          setReports]          = useState([])
  const [activeId,         setActiveId]         = useState(null)
  const [sections,         setSections]         = useState([])
  const [reportArticles,   setReportArticles]   = useState([])
  const [loading,          setLoading]          = useState(true)
  const [showNewReport,    setShowNewReport]    = useState(false)
  const [showPicker,       setShowPicker]       = useState(false)
  const [showRefModal,     setShowRefModal]     = useState(false)
  const [exporting,        setExporting]        = useState(false)
  const [expandedSections, setExpandedSections] = useState(new Set())

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  )

  // Initial load
  useEffect(() => {
    if (!user) return
    fetchReports(user.id).then(reps => {
      setReports(reps)
      if (reps.length > 0) setActiveId(reps[0].id)
    }).catch(console.error).finally(() => setLoading(false))
  }, [user])

  // Load report data when active report changes
  useEffect(() => {
    if (!activeId) { setSections([]); setReportArticles([]); return }
    Promise.all([fetchSections(activeId), fetchReportArticles(activeId)])
      .then(([secs, ras]) => {
        setSections(secs)
        setReportArticles(ras)
        setExpandedSections(new Set(secs.map(s => s.id)))
      })
      .catch(console.error)
  }, [activeId])

  // ─── Handlers ──────────────────────────────────────────────────────────────

  async function handleCreateReport(title) {
    const report = await createReport(user.id, title)
    const newSections = await Promise.all(
      DEFAULT_SECTIONS.map((name, i) =>
        createSection(report.id, { name, color: SECTION_COLORS[i], order_index: i })
      )
    )
    setReports(prev => [report, ...prev])
    setActiveId(report.id)
    setSections(newSections)
    setReportArticles([])
    setExpandedSections(new Set(newSections.map(s => s.id)))
    setShowNewReport(false)
  }

  function handleDragEnd({ active, over }) {
    if (!over || active.id === over.id) return
    const oldIndex = reportArticles.findIndex(ra => ra.id === active.id)
    const newIndex = reportArticles.findIndex(ra => ra.id === over.id)
    const reordered = arrayMove(reportArticles, oldIndex, newIndex)
    setReportArticles(reordered)
    reorderReportArticles(reordered.map((ra, i) => ({ id: ra.id, order_index: i })))
  }

  async function handleAddArticles(toAdd) {
    const base = reportArticles.length
    const added = []
    for (let i = 0; i < toAdd.length; i++) {
      try {
        const ra = await addArticleToReport({
          report_id:   activeId,
          article_id:  toAdd[i].articleId,
          order_index: base + i,
        })
        added.push(ra)
      } catch (e) {
        if (!e.message?.includes('unique')) console.error(e)
      }
    }
    setReportArticles(prev => [...prev, ...added])
  }

  async function handleRemove(raId) {
    await removeArticleFromReport(raId)
    setReportArticles(prev => prev.filter(ra => ra.id !== raId))
  }

  async function handleSectionChange(raId, sectionId) {
    await updateReportArticle(raId, { section_id: sectionId })
    setReportArticles(prev => prev.map(ra => ra.id === raId ? { ...ra, section_id: sectionId } : ra))
  }

  async function handleNoteChange(raId, note) {
    await updateReportArticle(raId, { relevance_note: note })
    setReportArticles(prev => prev.map(ra => ra.id === raId ? { ...ra, relevance_note: note } : ra))
  }

  async function handleAddSection() {
    const color = SECTION_COLORS[sections.length % SECTION_COLORS.length]
    const sec   = await createSection(activeId, { name: 'Nieuwe Sectie', color, order_index: sections.length })
    setSections(prev => [...prev, sec])
    setExpandedSections(prev => new Set([...prev, sec.id]))
  }

  async function handleRenameSection(sectionId, name) {
    await updateSection(sectionId, { name })
    setSections(prev => prev.map(s => s.id === sectionId ? { ...s, name } : s))
  }

  async function handleDeleteSection(sectionId) {
    await deleteSection(sectionId)
    setSections(prev => prev.filter(s => s.id !== sectionId))
    setReportArticles(prev => prev.map(ra => ra.section_id === sectionId ? { ...ra, section_id: null } : ra))
  }

  function toggleSection(sectionId) {
    setExpandedSections(prev => {
      const next = new Set(prev)
      next.has(sectionId) ? next.delete(sectionId) : next.add(sectionId)
      return next
    })
  }

  async function handleExportDocx() {
    const report = reports.find(r => r.id === activeId)
    if (!report) return
    setExporting(true)
    try {
      await exportReportToDocx(report, sections, reportArticles)
    } catch (e) {
      console.error('Exporteren mislukt:', e)
    } finally {
      setExporting(false)
    }
  }

  const existingArticleIds = new Set(reportArticles.map(ra => ra.article_id))

  // ─── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 animate-spin" style={{ borderColor: NAVY, borderTopColor: 'transparent' }} />
      </div>
    )
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden page-enter">

      {/* Modals */}
      {showNewReport && (
        <NewReportModal onClose={() => setShowNewReport(false)} onCreate={handleCreateReport} />
      )}
      {showPicker && (
        <SourcePickerModal
          userId={user.id}
          existingArticleIds={existingArticleIds}
          onClose={() => setShowPicker(false)}
          onAdd={handleAddArticles}
        />
      )}
      {showRefModal && (
        <ReferenceModal reportArticles={reportArticles} onClose={() => setShowRefModal(false)} />
      )}

      {/* Page header */}
      <div
        className="shrink-0 flex items-center justify-between px-8 py-6"
        style={{ borderBottom: '1px solid #E8E5DF', background: '#FAFAF8' }}
      >
        <div>
          <h1 className="text-2xl font-bold mb-1" style={{ color: NAVY }}>Rapport Samensteller</h1>
          <p className="text-sm" style={{ color: '#9CA3AF' }}>Selecteer en organiseer bronnen voor uw rapport</p>
        </div>
        <button
          onClick={() => setShowNewReport(true)}
          className="flex items-center gap-2 text-sm font-semibold px-5 py-2.5 rounded-xl text-white transition-opacity"
          style={{ background: TEAL }}
          onMouseEnter={e => e.currentTarget.style.opacity = '0.88'}
          onMouseLeave={e => e.currentTarget.style.opacity = '1'}
        >
          <Plus size={15} />
          Nieuw Rapport
        </button>
      </div>

      {/* Empty state */}
      {reports.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 gap-4">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center"
            style={{ background: '#F0EEE9' }}
          >
            <FileText size={28} style={{ color: '#C4C0BA' }} />
          </div>
          <div className="text-center">
            <p className="text-base font-semibold mb-1.5" style={{ color: NAVY }}>Nog geen rapporten</p>
            <p className="text-sm" style={{ color: '#9CA3AF' }}>Maak uw eerste rapport aan om bronnen voor een zaak of onderzoek te organiseren</p>
          </div>
          <button
            onClick={() => setShowNewReport(true)}
            className="flex items-center gap-2 text-sm font-semibold px-5 py-2.5 rounded-xl text-white mt-1"
            style={{ background: TEAL }}
          >
            <Plus size={15} />
            Rapport Aanmaken
          </button>
        </div>
      ) : (
        <div className="flex flex-1 overflow-hidden">

          {/* ── Left column (55%) ── */}
          <div
            className="flex flex-col overflow-hidden"
            style={{ flex: '55 55 0%', borderRight: '1px solid #E8E5DF' }}
          >
            {/* Report selector */}
            <div className="shrink-0 px-6 py-4" style={{ borderBottom: '1px solid #F3F4F6' }}>
              <select
                value={activeId ?? ''}
                onChange={e => setActiveId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg text-sm font-medium outline-none"
                style={{ border: '1.5px solid #E5E7EB', color: NAVY, background: 'white', cursor: 'pointer' }}
              >
                {reports.map(r => (
                  <option key={r.id} value={r.id}>{r.title}</option>
                ))}
              </select>
            </div>

            {/* Sources header */}
            <div
              className="shrink-0 flex items-center gap-2.5 px-6 py-3"
              style={{ borderBottom: '1px solid #F3F4F6' }}
            >
              <h2 className="text-sm font-bold" style={{ color: NAVY }}>
                Geselecteerde Bronnen
              </h2>
              <span
                className="text-[11px] font-bold px-2 py-0.5 rounded-full text-white"
                style={{ background: NAVY }}
              >
                {reportArticles.length}
              </span>
            </div>

            {/* Instruction */}
            <p
              className="shrink-0 text-xs px-6 py-2"
              style={{ color: '#B0ADA8', background: '#FAFAFA', borderBottom: '1px solid #F3F4F6' }}
            >
              Versleep om te herordenen · Dubbelklik op een sectienaam om te hernoemen
            </p>

            {/* Article list */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {reportArticles.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 gap-2">
                  <BookOpen size={26} style={{ color: '#D1D5DB' }} />
                  <p className="text-sm font-medium" style={{ color: '#9CA3AF' }}>Nog geen bronnen toegevoegd</p>
                  <p className="text-xs" style={{ color: '#B0ADA8' }}>Gebruik de knop hieronder om artikelen toe te voegen</p>
                </div>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={reportArticles.map(ra => ra.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {reportArticles.map(ra => (
                      <SortableArticleRow
                        key={ra.id}
                        ra={ra}
                        sections={sections}
                        onRemove={handleRemove}
                        onSectionChange={handleSectionChange}
                        onNoteChange={handleNoteChange}
                      />
                    ))}
                  </SortableContext>
                </DndContext>
              )}

              {/* Add more sources */}
              <button
                onClick={() => setShowPicker(true)}
                className="w-full flex items-center justify-center gap-2 py-3 mt-3 rounded-xl text-sm font-medium transition-all"
                style={{ border: '1.5px dashed #C4C0BA', color: '#9CA3AF', background: 'transparent' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = TEAL; e.currentTarget.style.color = TEAL }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = '#C4C0BA'; e.currentTarget.style.color = '#9CA3AF' }}
              >
                <Plus size={14} />
                Meer bronnen toevoegen
              </button>
            </div>
          </div>

          {/* ── Right column (45%) ── */}
          <div
            className="flex flex-col overflow-hidden"
            style={{ flex: '45 45 0%', background: '#FAFAF8' }}
          >
            {/* Sections header */}
            <div
              className="shrink-0 flex items-center justify-between px-6 py-4"
              style={{ borderBottom: '1px solid #E8E5DF' }}
            >
              <h2 className="text-sm font-bold" style={{ color: NAVY }}>Rapport Secties</h2>
              <button
                onClick={handleAddSection}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
                style={{ border: `1px solid ${TEAL}`, color: TEAL, background: 'transparent' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(74,155,143,0.08)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
              >
                <Plus size={11} />
                Sectie Toevoegen
              </button>
            </div>

            {/* Sections list */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {sections.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 gap-2">
                  <p className="text-sm" style={{ color: '#9CA3AF' }}>Nog geen secties</p>
                  <p className="text-xs" style={{ color: '#C4C0BA' }}>Voeg secties toe om uw bronnen te organiseren</p>
                </div>
              ) : (
                sections.map(section => (
                  <SectionBlock
                    key={section.id}
                    section={section}
                    articles={reportArticles.filter(ra => ra.section_id === section.id)}
                    onRename={handleRenameSection}
                    onDelete={handleDeleteSection}
                    isExpanded={expandedSections.has(section.id)}
                    onToggle={() => toggleSection(section.id)}
                  />
                ))
              )}
            </div>

            {/* Action buttons */}
            <div className="shrink-0 px-5 py-5 space-y-2.5" style={{ borderTop: '1px solid #E8E5DF' }}>
              <button
                onClick={() => setShowRefModal(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity"
                style={{ background: NAVY }}
                onMouseEnter={e => e.currentTarget.style.opacity = '0.88'}
                onMouseLeave={e => e.currentTarget.style.opacity = '1'}
              >
                <FileText size={14} />
                Referentielijst Genereren
              </button>
              <button
                onClick={handleExportDocx}
                disabled={exporting}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-colors"
                style={{
                  border:  `1.5px solid ${NAVY}`,
                  color:   NAVY,
                  background: 'transparent',
                  opacity: exporting ? 0.7 : 1,
                }}
                onMouseEnter={e => { if (!exporting) e.currentTarget.style.background = 'rgba(27,42,74,0.06)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
              >
                {exporting ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
                {exporting ? 'Exporteren…' : 'Exporteren naar Word'}
              </button>
            </div>
          </div>

        </div>
      )}
    </div>
  )
}
