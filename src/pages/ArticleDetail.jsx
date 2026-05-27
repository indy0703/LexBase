import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, ExternalLink, FileText, Share2,
  Highlighter, Trash2, Plus, Loader2, X,
  BookOpen, Star, Bookmark, Bell, Check,
} from 'lucide-react'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useSubscriptions } from '../context/SubscriptionContext'
import {
  fetchArticle, fetchNotes, fetchHighlights,
  saveNote, deleteNote, saveHighlight, deleteHighlight, saveArticle,
  updateArticleTags, isInReadingList, addToReadingList, removeFromReadingList,
  fetchArticlesByAuthor,
} from '../lib/articles'
import { fetchRelatedArticles } from '../lib/lookup'
import PaywallModal, { detectPaywall } from '../components/PaywallModal'

function parseAuthors(str) {
  if (!str) return []
  const bySemi = str.split(';').map(s => s.trim()).filter(Boolean)
  return bySemi.length > 1 ? bySemi : [str.trim()]
}

// ─── Constants ────────────────────────────────────────────────────────────

const NAVY = '#1B2A4A'
const TEAL = '#4A9B8F'

const TOPIC_STYLE = {
  'Eyewitness Testimony':  { background: '#EFF6FF', color: '#1D4ED8' },
  'Statement Validity':    { background: '#F0FDF4', color: '#15803D' },
  'Interrogation Methods': { background: '#FFF7ED', color: '#C2410C' },
  'Risk Assessment':       { background: '#FAF5FF', color: '#7E22CE' },
  'Cognitive Bias':        { background: '#FEF2F2', color: '#B91C1C' },
}

// ─── Helpers ──────────────────────────────────────────────────────────────

function extractKeyFindings(abstract) {
  if (!abstract || abstract.length < 80) return []
  const sentences = abstract.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length > 40)
  if (sentences.length <= 3) return sentences
  const kw = [
    'found','showed','demonstrated','indicated','revealed','suggest','result',
    'significant','accuracy','valid','reliab','predict','associat','higher',
    'lower','increase','decrease','AUC','%','effect',
  ]
  const scored = sentences.map((text, idx) => {
    const sl = text.toLowerCase()
    let score = kw.filter(k => sl.includes(k)).length + ((/\d/.test(text)) ? 2 : 0)
    score += (idx / sentences.length) * 0.5
    return { text, score, idx }
  })
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.idx - b.idx)
    .map(s => s.text)
}

function renderWithHighlights(text, highlights) {
  if (!text) return null
  if (!highlights.length) return <>{text}</>
  const ranges = []
  for (const h of highlights) {
    let pos = 0
    while (true) {
      const idx = text.indexOf(h.text, pos)
      if (idx === -1) break
      ranges.push({ start: idx, end: idx + h.text.length, key: `${h.id}-${idx}` })
      pos = idx + h.text.length
    }
  }
  ranges.sort((a, b) => a.start - b.start)
  const parts = []
  let cursor = 0
  for (const r of ranges) {
    if (r.start < cursor) continue
    if (r.start > cursor) parts.push(<span key={`t-${cursor}`}>{text.slice(cursor, r.start)}</span>)
    parts.push(
      <mark key={r.key} style={{ background: '#FEF08A', borderRadius: '2px', padding: '0 1px' }}>
        {text.slice(r.start, r.end)}
      </mark>
    )
    cursor = r.end
  }
  if (cursor < text.length) parts.push(<span key="tail">{text.slice(cursor)}</span>)
  return <>{parts}</>
}

function fmtDate(ts) {
  return new Date(ts).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' })
}

// ─── Section header ────────────────────────────────────────────────────────

function SectionHead({ children, action }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <p className="text-xs font-bold uppercase tracking-wider" style={{ color: '#9CA3AF' }}>{children}</p>
      {action}
    </div>
  )
}

// ─── Abstract tab ─────────────────────────────────────────────────────────

function AbstractTab({ article, highlights, onNewHighlight }) {
  const abstractRef = useRef(null)
  const [tooltip, setTooltip] = useState(null)

  useEffect(() => {
    function dismiss(e) {
      if (!e.target.closest('[data-highlight-btn]')) setTooltip(null)
    }
    document.addEventListener('mousedown', dismiss)
    return () => document.removeEventListener('mousedown', dismiss)
  }, [])

  function handleMouseUp() {
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed) return
    const text = sel.toString().trim()
    if (text.length < 5) return
    if (!abstractRef.current?.contains(sel.anchorNode)) return
    const rect = sel.getRangeAt(0).getBoundingClientRect()
    setTooltip({ text, x: rect.left + rect.width / 2, y: rect.top })
  }

  async function handleSave() {
    if (!tooltip) return
    await onNewHighlight(tooltip.text)
    window.getSelection()?.removeAllRanges()
    setTooltip(null)
  }

  const keyFindings = extractKeyFindings(article.abstract)

  return (
    <div className="flex flex-col gap-6">
      {/* Floating highlight tooltip */}
      {tooltip && (
        <button
          data-highlight-btn="true"
          onClick={handleSave}
          className="flex items-center gap-1.5 text-xs font-semibold text-white px-3 py-1.5 rounded-full shadow-lg"
          style={{
            position: 'fixed',
            left: tooltip.x,
            top: tooltip.y - 40,
            transform: 'translateX(-50%)',
            zIndex: 1000,
            background: '#F59E0B',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          <Highlighter size={11} />
          Markeren
        </button>
      )}

      {/* Abstract */}
      <div>
        <p className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: '#9CA3AF' }}>Samenvatting</p>
        <p
          ref={abstractRef}
          onMouseUp={handleMouseUp}
          className="text-sm leading-relaxed select-text"
          style={{ color: '#374151', cursor: 'text' }}
        >
          {renderWithHighlights(article.abstract ?? '', highlights)}
        </p>
        {highlights.length > 0 && (
          <p className="text-[11px] mt-2" style={{ color: '#9CA3AF' }}>
            {highlights.length} markering{highlights.length !== 1 ? 'en' : ''} opgeslagen · Selecteer tekst om meer toe te voegen
          </p>
        )}
        {highlights.length === 0 && (
          <p className="text-[11px] mt-2" style={{ color: '#C4C0BA' }}>
            Selecteer tekst hierboven om een markering op te slaan
          </p>
        )}
      </div>

      {/* Key Findings */}
      {keyFindings.length > 0 && (
        <div
          className="p-5 rounded-xl"
          style={{ background: 'rgba(74,155,143,0.07)', border: '1px solid rgba(74,155,143,0.18)' }}
        >
          <p className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: TEAL }}>
            Belangrijkste Bevindingen
          </p>
          <ul className="flex flex-col gap-2.5">
            {keyFindings.map((f, i) => (
              <li key={i} className="flex items-start gap-3 text-sm" style={{ color: '#374151' }}>
                <span
                  className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold mt-0.5"
                  style={{ background: 'rgba(74,155,143,0.15)', color: TEAL }}
                >
                  {i + 1}
                </span>
                <span className="leading-relaxed">{f}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// ─── Notes tab ────────────────────────────────────────────────────────────

function NotesTab({ notes, onAdd, onDelete }) {
  const [draft, setDraft]   = useState('')
  const [saving, setSaving] = useState(false)

  async function handleAdd() {
    if (!draft.trim()) return
    setSaving(true)
    await onAdd(draft.trim())
    setDraft('')
    setSaving(false)
  }

  return (
    <div className="flex flex-col gap-4">
      {notes.length === 0 && (
        <p className="text-sm" style={{ color: '#9CA3AF' }}>Nog geen notities. Voeg hieronder een toe.</p>
      )}
      {notes.map(n => (
        <div
          key={n.id}
          className="group p-4 rounded-xl"
          style={{ background: '#FFFBEB', border: '1px solid #FDE68A' }}
        >
          <p className="text-sm leading-relaxed mb-2" style={{ color: '#374151' }}>{n.content}</p>
          <div className="flex items-center justify-between">
            <span className="text-[11px]" style={{ color: '#9CA3AF' }}>{fmtDate(n.created_at)}</span>
            <button
              onClick={() => onDelete(n.id)}
              className="opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ color: '#EF4444' }}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      ))}

      {/* Add note */}
      <div className="flex flex-col gap-2">
        <textarea
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder="Schrijf een notitie over dit artikel…"
          rows={3}
          className="w-full px-3 py-2.5 text-sm rounded-xl resize-none outline-none transition-all"
          style={{
            border: '1.5px solid #E5E7EB',
            fontFamily: 'inherit',
            color: '#111827',
            background: '#FAFAFA',
          }}
          onFocus={e => { e.target.style.borderColor = TEAL }}
          onBlur={e =>  { e.target.style.borderColor = '#E5E7EB' }}
        />
        <button
          onClick={handleAdd}
          disabled={saving || !draft.trim()}
          className="self-end flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded-lg disabled:opacity-50"
          style={{ background: TEAL }}
        >
          {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
          Notitie Opslaan
        </button>
      </div>
    </div>
  )
}

// ─── Highlights tab ───────────────────────────────────────────────────────

function HighlightsTab({ highlights, onDelete }) {
  if (highlights.length === 0) {
    return (
      <p className="text-sm" style={{ color: '#9CA3AF' }}>
        Nog geen markeringen. Selecteer tekst in het Samenvatting-tabblad om er een toe te voegen.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {highlights.map(h => (
        <div
          key={h.id}
          className="group flex items-start justify-between gap-3 p-4 rounded-xl"
          style={{ background: '#FFFDE7', border: '1px solid #FEF08A' }}
        >
          <p className="text-sm leading-relaxed" style={{ color: '#374151' }}>
            <span style={{ background: '#FEF08A', borderRadius: '2px', padding: '1px 2px' }}>
              {h.text}
            </span>
          </p>
          <button
            onClick={() => onDelete(h.id)}
            className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-0.5"
            style={{ color: '#EF4444' }}
          >
            <Trash2 size={13} />
          </button>
        </div>
      ))}
    </div>
  )
}

// ─── Related tab ──────────────────────────────────────────────────────────

function RelatedTab({ papers, loading, addedIds, onAdd }) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm" style={{ color: '#9CA3AF' }}>
        <Loader2 size={15} className="animate-spin" /> Gerelateerde artikelen ophalen…
      </div>
    )
  }
  if (!papers.length) {
    return <p className="text-sm" style={{ color: '#9CA3AF' }}>Geen gerelateerde artikelen gevonden.</p>
  }
  return (
    <div className="flex flex-col gap-4">
      {papers.map(p => (
        <RelatedCard key={p.paperId ?? p.title} paper={p} added={addedIds.has(p.paperId)} onAdd={onAdd} />
      ))}
    </div>
  )
}

function RelatedCard({ paper, added, onAdd }) {
  const authors = paper.authors?.slice(0, 2).map(a => a.name).join(', ')
  const more    = (paper.authors?.length ?? 0) > 2 ? ` +${paper.authors.length - 2}` : ''
  return (
    <div
      className="p-4 rounded-xl bg-white"
      style={{ boxShadow: '0 1px 6px rgba(0,0,0,0.07)', border: '1px solid #F3F4F6' }}
    >
      <p className="text-sm font-semibold leading-snug mb-1.5" style={{ color: NAVY }}>{paper.title}</p>
      <p className="text-xs mb-1" style={{ color: '#9CA3AF' }}>
        {authors}{more} {paper.year ? `· ${paper.year}` : ''}
      </p>
      {paper.journal?.name && (
        <p className="text-xs mb-2" style={{ color: TEAL }}>{paper.journal.name}</p>
      )}
      <div className="flex items-center justify-between">
        {paper.citationCount != null && (
          <span className="text-[11px]" style={{ color: '#9CA3AF' }}>
            {paper.citationCount.toLocaleString()} citaties
          </span>
        )}
        <button
          onClick={() => !added && onAdd(paper)}
          disabled={added}
          className="ml-auto flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors"
          style={added
            ? { background: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0' }
            : { background: 'transparent', color: TEAL, border: `1px solid ${TEAL}`, cursor: 'pointer' }
          }
        >
          {added ? '✓ In Bibliotheek' : <><Plus size={10} /> Toevoegen aan Bibliotheek</>}
        </button>
      </div>
    </div>
  )
}

// ─── Right column ─────────────────────────────────────────────────────────

function RightColumn({ article, notes, highlights, related, relatedLoading, onAddNote, onDeleteNote, addedIds, onAdd }) {
  const [tagInput, setTagInput]   = useState('')
  const [showTagInput, setShowTagInput] = useState(false)
  const [tags, setTags]           = useState(article.tags ?? [])
  const [noteInput, setNoteInput] = useState('')
  const [showNoteInput, setShowNoteInput] = useState(false)
  const [saving, setSaving]       = useState(false)

  async function handleAddNote() {
    if (!noteInput.trim()) return
    setSaving(true)
    await onAddNote(noteInput.trim())
    setNoteInput('')
    setShowNoteInput(false)
    setSaving(false)
  }

  async function addTag(val) {
    const v = val.trim()
    setTagInput('')
    setShowTagInput(false)
    if (!v || tags.includes(v)) return
    const newTags = [...tags, v]
    setTags(newTags)
    await updateArticleTags(article.id, newTags)
  }

  async function removeTag(t) {
    const newTags = tags.filter(x => x !== t)
    setTags(newTags)
    await updateArticleTags(article.id, newTags)
  }

  return (
    <aside
      className="w-full h-full overflow-y-auto flex flex-col gap-6 p-6"
      style={{ background: '#F0EEE9' }}
    >
      {/* Mijn Notities */}
      <div>
        <SectionHead action={
          <button
            onClick={() => setShowNoteInput(v => !v)}
            className="flex items-center gap-1 text-[11px] font-semibold"
            style={{ color: TEAL }}
          >
            <Plus size={11} /> Notitie Toevoegen
          </button>
        }>
          Mijn Notities
        </SectionHead>

        {showNoteInput && (
          <div className="mb-3 flex flex-col gap-2">
            <textarea
              autoFocus
              value={noteInput}
              onChange={e => setNoteInput(e.target.value)}
              rows={3}
              placeholder="Schrijf een notitie…"
              className="w-full px-3 py-2 text-sm rounded-xl resize-none outline-none"
              style={{
                border: `1.5px solid ${TEAL}`,
                background: 'white',
                fontFamily: 'inherit',
                color: '#111827',
              }}
            />
            <div className="flex gap-2">
              <button
                onClick={handleAddNote}
                disabled={saving || !noteInput.trim()}
                className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white disabled:opacity-50"
                style={{ background: TEAL }}
              >
                {saving ? <Loader2 size={11} className="animate-spin" /> : 'Opslaan'}
              </button>
              <button
                onClick={() => { setShowNoteInput(false); setNoteInput('') }}
                className="text-xs px-3 py-1.5 rounded-lg"
                style={{ color: '#6B7280' }}
              >
                Annuleren
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          {notes.length === 0 && !showNoteInput && (
            <p className="text-xs" style={{ color: '#9CA3AF' }}>Nog geen notities.</p>
          )}
          {notes.slice(0, 3).map(n => (
            <div
              key={n.id}
              className="group p-3 rounded-xl"
              style={{ background: '#FFFBEB', border: '1px solid #FDE68A' }}
            >
              <p className="text-xs leading-relaxed line-clamp-3" style={{ color: '#374151' }}>
                {n.content}
              </p>
              <div className="flex items-center justify-between mt-1.5">
                <span className="text-[10px]" style={{ color: '#9CA3AF' }}>{fmtDate(n.created_at)}</span>
                <button
                  onClick={() => onDeleteNote(n.id)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ color: '#EF4444' }}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          ))}
          {notes.length > 3 && (
            <p className="text-[11px]" style={{ color: TEAL }}>+{notes.length - 3} meer in notitie-tabblad</p>
          )}
        </div>
      </div>

      <div style={{ borderTop: '1px solid #E0DDD8' }} />

      {/* Mijn Labels */}
      <div>
        <SectionHead>Mijn Labels</SectionHead>
        <div className="flex flex-wrap gap-1.5">
          {tags.map(t => (
            <span
              key={t}
              className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full"
              style={TOPIC_STYLE[t] ?? { background: '#F3F4F6', color: '#374151' }}
            >
              {t}
              <button
                onClick={() => removeTag(t)}
                style={{ color: 'inherit', opacity: 0.6 }}
              >
                <X size={10} />
              </button>
            </span>
          ))}
          {showTagInput ? (
            <input
              autoFocus
              value={tagInput}
              onChange={e => setTagInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addTag(tagInput); if (e.key === 'Escape') setShowTagInput(false) }}
              onBlur={() => addTag(tagInput)}
              className="text-[11px] px-2 py-1 rounded-full outline-none w-24"
              style={{ border: `1.5px solid ${TEAL}`, color: '#374151' }}
              placeholder="Nieuw label…"
            />
          ) : (
            <button
              onClick={() => setShowTagInput(true)}
              className="flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-full"
              style={{ border: '1.5px dashed #C4C0BA', color: '#9CA3AF' }}
            >
              <Plus size={10} /> Label toevoegen
            </button>
          )}
        </div>
      </div>

      <div style={{ borderTop: '1px solid #E0DDD8' }} />

      {/* Rapportgebruik */}
      <div>
        <SectionHead>Rapportgebruik</SectionHead>
        <p className="text-xs mb-2" style={{ color: '#9CA3AF' }}>Nog niet gebruikt in rapporten.</p>
        <button
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg"
          style={{ background: 'rgba(27,42,74,0.07)', color: NAVY }}
        >
          <FileText size={12} /> Toevoegen aan Rapport
        </button>
      </div>

      <div style={{ borderTop: '1px solid #E0DDD8' }} />

      {/* Gerelateerde Artikelen */}
      <div>
        <SectionHead>Gerelateerde Artikelen</SectionHead>
        {relatedLoading ? (
          <div className="flex items-center gap-2 text-xs" style={{ color: '#9CA3AF' }}>
            <Loader2 size={13} className="animate-spin" /> Laden…
          </div>
        ) : related.length === 0 ? (
          <p className="text-xs" style={{ color: '#9CA3AF' }}>Geen gevonden.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {related.map(p => (
              <div
                key={p.paperId ?? p.title}
                className="p-3 rounded-xl bg-white"
                style={{ border: '1px solid #E8E5DF', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}
              >
                <p className="text-xs font-semibold leading-snug mb-1" style={{ color: NAVY }}>
                  {p.title}
                </p>
                <p className="text-[10.5px] mb-2 line-clamp-1" style={{ color: '#9CA3AF' }}>
                  {p.authors?.slice(0, 2).map(a => a.name).join(', ')}
                  {(p.authors?.length ?? 0) > 2 ? ' et al.' : ''}
                  {p.year ? ` · ${p.year}` : ''}
                </p>
                <button
                  onClick={() => !addedIds.has(p.paperId) && onAdd(p)}
                  disabled={addedIds.has(p.paperId)}
                  className="text-[10.5px] font-semibold flex items-center gap-0.5 transition-colors"
                  style={addedIds.has(p.paperId)
                    ? { color: '#15803D' }
                    : { color: TEAL, cursor: 'pointer' }
                  }
                >
                  {addedIds.has(p.paperId) ? '✓ In Bibliotheek' : <><Plus size={10} /> Toevoegen aan Bibliotheek</>}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}

// ─── Author side panel ────────────────────────────────────────────────────

function AuthorPanel({ authorName, onClose }) {
  const { isFollowing, follow, unfollow } = useSubscriptions()
  const { show: showToast } = useToast()
  const navigate = useNavigate()
  const [articles, setArticles] = useState([])
  const [loading,  setLoading]  = useState(true)
  const following = isFollowing('author', authorName)

  useEffect(() => {
    setLoading(true)
    fetchArticlesByAuthor(authorName)
      .then(setArticles)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [authorName])

  async function handleToggle() {
    if (following) {
      await unfollow('author', authorName)
      showToast(`Niet meer volgend op ${authorName}`)
    } else {
      await follow('author', authorName)
      showToast(`Volgend op ${authorName}`)
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-[65]"
        style={{ background: 'rgba(0,0,0,0.20)' }}
        onClick={onClose}
      />
      <div
        className="fixed right-0 top-0 h-full z-[65] bg-white flex flex-col"
        style={{ width: '380px', boxShadow: '-4px 0 28px rgba(0,0,0,0.12)', borderLeft: '1px solid #E8E5DF' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 py-5 shrink-0" style={{ borderBottom: '1px solid #F0EEE9' }}>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider mb-0.5" style={{ color: '#A8A29E' }}>
              Auteursprofiel
            </p>
            <h3 className="text-base font-bold leading-snug" style={{ color: NAVY }}>{authorName}</h3>
          </div>
          <button onClick={onClose} style={{ color: '#9CA3AF', flexShrink: 0, marginTop: '2px' }}>
            <X size={17} />
          </button>
        </div>

        {/* Follow button */}
        <div className="px-6 py-4 shrink-0" style={{ borderBottom: '1px solid #F0EEE9' }}>
          <button
            onClick={handleToggle}
            className="flex items-center justify-center gap-2 text-sm font-semibold w-full py-2.5 rounded-xl transition-colors"
            style={following
              ? { background: 'rgba(74,155,143,0.10)', color: TEAL, border: `1.5px solid ${TEAL}` }
              : { background: TEAL, color: 'white' }
            }
          >
            {following
              ? <><Check size={14} /> Volgend</>
              : <><Bell size={14} /> Volg auteur</>
            }
          </button>
          {following && (
            <p className="text-[11px] text-center mt-1.5" style={{ color: '#9CA3AF' }}>
              U ontvangt meldingen bij nieuwe publicaties
            </p>
          )}
        </div>

        {/* Articles list */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {loading ? (
            <div className="flex items-center gap-2 text-sm" style={{ color: '#9CA3AF' }}>
              <Loader2 size={14} className="animate-spin" /> Artikelen laden…
            </div>
          ) : (
            <>
              <p className="text-[11px] font-semibold mb-3" style={{ color: '#9CA3AF' }}>
                {articles.length} artikel{articles.length !== 1 ? 'en' : ''} in uw bibliotheek
              </p>
              {articles.length === 0 ? (
                <p className="text-xs" style={{ color: '#C4C0BA' }}>
                  Geen artikelen van deze auteur in uw bibliotheek.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {articles.map(a => (
                    <button
                      key={a.id}
                      onClick={() => { navigate(`/article/${a.id}`); onClose() }}
                      className="text-left p-3 rounded-xl transition-colors"
                      style={{ background: '#F8F7F4', border: '1px solid #E8E5DF' }}
                      onMouseEnter={e => { e.currentTarget.style.background = '#F0EEE9' }}
                      onMouseLeave={e => { e.currentTarget.style.background = '#F8F7F4' }}
                    >
                      <p className="text-xs font-semibold leading-snug mb-1" style={{ color: NAVY }}>
                        {a.title}
                      </p>
                      <p className="text-[10.5px]" style={{ color: '#9CA3AF' }}>
                        {[a.journal, a.year].filter(Boolean).join(' · ')}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────

const TABS = ['Samenvatting', 'Mijn Notities', 'Markeringen', 'Gerelateerd']

export default function ArticleDetail() {
  const { id }       = useParams()
  const navigate     = useNavigate()
  const { user }     = useAuth()

  const { isFollowing, follow, unfollow } = useSubscriptions()
  const { show: showToast } = useToast()

  const [article, setArticle]               = useState(null)
  const [notes, setNotes]                   = useState([])
  const [highlights, setHighlights]         = useState([])
  const [related, setRelated]               = useState([])
  const [relatedLoading, setRelatedLoading] = useState(true)
  const [addedIds, setAddedIds]             = useState(new Set())
  const [activeTab, setActiveTab]           = useState('Samenvatting')
  const [loading, setLoading]               = useState(true)
  const [error, setError]                   = useState(null)
  const [showPaywall, setShowPaywall]       = useState(false)
  const [inReadingList, setInReadingList]   = useState(false)
  const [authorPanel, setAuthorPanel]       = useState(null)

  // Load article + notes + highlights in parallel
  const load = useCallback(async () => {
    if (!user || !id) return
    setLoading(true)
    try {
      const [art, n, h, irl] = await Promise.all([
        fetchArticle(id),
        fetchNotes(id, user.id),
        fetchHighlights(id, user.id),
        isInReadingList(user.id, id),
      ])
      setArticle(art)
      setNotes(n)
      setHighlights(h)
      setInReadingList(irl)
      // Fetch related separately (slower API)
      setRelatedLoading(true)
      fetchRelatedArticles(art.title)
        .then(setRelated)
        .finally(() => setRelatedLoading(false))
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [id, user])

  useEffect(() => { load() }, [load])

  // Note handlers
  async function handleAddNote(content) {
    const note = await saveNote(id, user.id, content)
    setNotes(prev => [note, ...prev])
  }
  async function handleDeleteNote(noteId) {
    await deleteNote(noteId)
    setNotes(prev => prev.filter(n => n.id !== noteId))
  }

  // Highlight handlers
  async function handleAddHighlight(text) {
    const h = await saveHighlight(id, user.id, text)
    setHighlights(prev => [h, ...prev])
  }
  async function handleDeleteHighlight(hId) {
    await deleteHighlight(hId)
    setHighlights(prev => prev.filter(h => h.id !== hId))
  }

  async function handleBookmarkToggle() {
    const next = !inReadingList
    setInReadingList(next)
    showToast(next ? 'Toegevoegd aan Leeslijst' : 'Verwijderd uit Leeslijst')
    try {
      if (next) await addToReadingList(user.id, id)
      else      await removeFromReadingList(user.id, id)
    } catch {
      setInReadingList(!next)
      showToast('Opslaan mislukt, probeer opnieuw', 'error')
    }
  }

  // Add related to library
  async function handleAddToLibrary(paper) {
    if (addedIds.has(paper.paperId)) return
    try {
      await saveArticle(user.id, {
        title:       paper.title ?? '',
        authors:     paper.authors?.map(a => a.name).join('; ') ?? '',
        journal:     paper.journal?.name ?? '',
        year:        paper.year ? String(paper.year) : '',
        abstract:    '',
        topic:       '',
        star_rating: 0,
        case_ref:    '',
      })
      setAddedIds(prev => new Set([...prev, paper.paperId]))
      showToast('Artikel toegevoegd aan bibliotheek')
    } catch {
      showToast('Toevoegen mislukt, probeer opnieuw', 'error')
    }
  }

  function handleOpenPdf() {
    if (!article) return
    const domain = detectPaywall(article.doi)
    if (domain) {
      setShowPaywall(true)
      return
    }
    if (article.doi) {
      window.open(`https://doi.org/${article.doi}`, '_blank', 'noopener,noreferrer')
    } else {
      // No DOI stored — fall back to Google Scholar search
      window.open(
        `https://scholar.google.com/scholar?q=${encodeURIComponent(article.title ?? '')}`,
        '_blank', 'noopener,noreferrer'
      )
    }
  }

  // ── Loading / error states ──
  if (loading) {
    return (
      <div className="flex flex-col h-screen" style={{ maxWidth: '1440px', margin: '0 auto' }}>
        <Navbar />
        <div className="flex-1 flex items-center justify-center" style={{ background: '#F8F7F4' }}>
          <div
            className="w-8 h-8 rounded-full border-2 animate-spin"
            style={{ borderColor: NAVY, borderTopColor: 'transparent' }}
          />
        </div>
      </div>
    )
  }

  if (error || !article) {
    return (
      <div className="flex flex-col h-screen" style={{ maxWidth: '1440px', margin: '0 auto' }}>
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center gap-4" style={{ background: '#F8F7F4' }}>
          <p className="text-sm" style={{ color: '#EF4444' }}>{error ?? 'Artikel niet gevonden.'}</p>
          <button onClick={() => navigate('/')} className="text-sm font-medium" style={{ color: TEAL }}>
            ← Terug naar bibliotheek
          </button>
        </div>
      </div>
    )
  }

  const topicStyle = TOPIC_STYLE[article.topic] ?? { background: '#F3F4F6', color: '#6B7280' }

  return (
    <div
      className="flex flex-col h-screen overflow-hidden mx-auto page-enter"
      style={{ maxWidth: '1440px', background: '#F8F7F4' }}
    >
      <Navbar />

      {showPaywall && (
        <PaywallModal
          doi={article.doi}
          title={article.title}
          detectedDomain={detectPaywall(article.doi)}
          onClose={() => setShowPaywall(false)}
        />
      )}

      <div className="flex flex-1 overflow-hidden">
        {/* ── Left column (60%) ── */}
        <div className="overflow-y-auto px-10 py-8 flex flex-col gap-6" style={{ flex: '3' }}>

          {/* Breadcrumb */}
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-sm font-medium self-start"
            style={{ color: '#9CA3AF' }}
            onMouseEnter={e => e.currentTarget.style.color = NAVY}
            onMouseLeave={e => e.currentTarget.style.color = '#9CA3AF'}
          >
            <ArrowLeft size={15} />
            Mijn Bibliotheek
          </button>

          {/* Title + meta */}
          <div className="flex flex-col gap-3">
            <h1 className="text-2xl font-bold leading-snug" style={{ color: NAVY }}>
              {article.title}
            </h1>
            {/* Authors — each name opens the author side panel */}
            <p className="text-sm" style={{ color: '#6B7280' }}>
              {parseAuthors(article.authors).map((name, i, arr) => (
                <span key={name + i}>
                  <button
                    onClick={() => setAuthorPanel(name)}
                    className="transition-colors"
                    style={{
                      color: isFollowing('author', name) ? TEAL : '#4A9B8F',
                      textDecoration: 'underline',
                      textDecorationStyle: 'dotted',
                      textDecorationColor: 'rgba(74,155,143,0.5)',
                      fontWeight: isFollowing('author', name) ? 600 : 400,
                    }}
                    title="Klik voor auteursprofiel"
                  >
                    {name}
                  </button>
                  {i < arr.length - 1 && '; '}
                </span>
              ))}
            </p>

            {/* Badge pills */}
            <div className="flex flex-wrap gap-2">
              {article.journal && (
                <span
                  className="text-xs font-medium px-3 py-1 rounded-full"
                  style={{ background: '#F3F4F6', color: '#374151' }}
                >
                  <BookOpen size={11} className="inline mr-1 -mt-0.5" />
                  {article.journal}
                </span>
              )}
              {article.year && (
                <span
                  className="text-xs font-medium px-3 py-1 rounded-full"
                  style={{ background: '#F3F4F6', color: '#374151' }}
                >
                  {article.year}
                </span>
              )}
              {article.topic && (
                <span
                  className="flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full"
                  style={{ background: topicStyle.background, color: topicStyle.color }}
                >
                  {article.topic}
                  <button
                    onClick={async () => {
                      if (isFollowing('topic', article.topic)) {
                        await unfollow('topic', article.topic)
                        showToast(`Niet meer volgend op ${article.topic}`)
                      } else {
                        await follow('topic', article.topic)
                        showToast(`Volgend op ${article.topic}`)
                      }
                    }}
                    title={isFollowing('topic', article.topic) ? 'Ontvolg dit onderwerp' : 'Volg dit onderwerp'}
                    style={{ lineHeight: 0, opacity: isFollowing('topic', article.topic) ? 1 : 0.5 }}
                    onMouseEnter={e => { e.currentTarget.style.opacity = '1' }}
                    onMouseLeave={e => { e.currentTarget.style.opacity = isFollowing('topic', article.topic) ? '1' : '0.5' }}
                  >
                    <Bell
                      size={11}
                      fill={isFollowing('topic', article.topic) ? 'currentColor' : 'none'}
                      strokeWidth={isFollowing('topic', article.topic) ? 0 : 2}
                    />
                  </button>
                </span>
              )}
              {article.caseRef && (
                <span
                  className="text-xs font-medium px-3 py-1 rounded-full"
                  style={{ background: '#F3F4F6', color: '#9CA3AF' }}
                >
                  {article.caseRef}
                </span>
              )}
              {/* Star rating */}
              {article.stars > 0 && (
                <span className="flex items-center gap-0.5 px-2 py-1">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star
                      key={i}
                      size={12}
                      fill={i < article.stars ? '#F59E0B' : 'none'}
                      stroke={i < article.stars ? '#F59E0B' : '#D1D5DB'}
                      strokeWidth={1.5}
                    />
                  ))}
                </span>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleOpenPdf}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg transition-opacity hover:opacity-90"
              style={{ background: NAVY }}
            >
              <ExternalLink size={14} /> PDF Openen
            </button>
            <button
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg"
              style={{ background: TEAL }}
            >
              <FileText size={14} /> Toevoegen aan Rapport
            </button>
            <button
              onClick={handleBookmarkToggle}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors"
              style={inReadingList
                ? { background: 'rgba(74,155,143,0.10)', color: TEAL, border: `1.5px solid ${TEAL}` }
                : { border: '1.5px solid #E5E7EB', color: '#374151', background: 'white' }
              }
            >
              <Bookmark size={14} fill={inReadingList ? TEAL : 'none'} stroke={inReadingList ? TEAL : 'currentColor'} />
              {inReadingList ? 'In Leeslijst' : 'Leeslijst'}
            </button>
            <button
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg"
              style={{ border: '1.5px solid #E5E7EB', color: '#374151', background: 'white' }}
            >
              <Share2 size={14} /> Delen
            </button>
          </div>

          {/* Tabs */}
          <div>
            <div
              className="flex gap-1"
              style={{ borderBottom: '2px solid #E5E7EB' }}
            >
              {TABS.map(tab => {
                const active = tab === activeTab
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className="px-4 py-2.5 text-sm font-semibold transition-colors relative"
                    style={{ color: active ? NAVY : '#9CA3AF', background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    {tab}
                    {/* Badge counts */}
                    {tab === 'Mijn Notities' && notes.length > 0 && (
                      <span
                        className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: active ? NAVY : '#E5E7EB', color: active ? 'white' : '#6B7280' }}
                      >
                        {notes.length}
                      </span>
                    )}
                    {tab === 'Markeringen' && highlights.length > 0 && (
                      <span
                        className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: '#FEF08A', color: '#92400E' }}
                      >
                        {highlights.length}
                      </span>
                    )}
                    {/* Active underline */}
                    {active && (
                      <span
                        className="absolute bottom-[-2px] left-0 right-0 h-0.5 rounded-full"
                        style={{ background: TEAL }}
                      />
                    )}
                  </button>
                )
              })}
            </div>

            {/* Tab content */}
            <div className="pt-6">
              {activeTab === 'Samenvatting' && (
                <AbstractTab
                  article={article}
                  highlights={highlights}
                  onNewHighlight={handleAddHighlight}
                />
              )}
              {activeTab === 'Mijn Notities' && (
                <NotesTab
                  notes={notes}
                  onAdd={handleAddNote}
                  onDelete={handleDeleteNote}
                />
              )}
              {activeTab === 'Markeringen' && (
                <HighlightsTab
                  highlights={highlights}
                  onDelete={handleDeleteHighlight}
                />
              )}
              {activeTab === 'Gerelateerd' && (
                <RelatedTab
                  papers={related}
                  loading={relatedLoading}
                  addedIds={addedIds}
                  onAdd={handleAddToLibrary}
                />
              )}
            </div>
          </div>
        </div>

        {/* ── Right column (40%) ── */}
        <div className="overflow-hidden shrink-0" style={{ flex: '2', borderLeft: '1px solid #E8E5DF' }}>
          <RightColumn
            article={article}
            notes={notes}
            highlights={highlights}
            related={related}
            relatedLoading={relatedLoading}
            onAddNote={handleAddNote}
            onDeleteNote={handleDeleteNote}
            addedIds={addedIds}
            onAdd={handleAddToLibrary}
          />
        </div>
      </div>

      {authorPanel && (
        <AuthorPanel authorName={authorPanel} onClose={() => setAuthorPanel(null)} />
      )}
    </div>
  )
}
