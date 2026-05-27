import { useMemo, useState } from 'react'
import { ChevronDown, LayoutGrid, AlignJustify, Plus, Bookmark } from 'lucide-react'
import ArticleCard from '../components/ArticleCard'
import AddArticleModal from '../components/AddArticleModal'

const TEAL = '#4A9B8F'
const NAVY = '#1B2A4A'

const VIEW_LABELS = {
  markeringen: 'Mijn Markeringen',
  notities:    'Mijn Notities',
  leeslijst:   'Leeslijst',
  recent:      'Recent Toegevoegd',
  geciteerd:   'Meest Geciteerd',
  rapport:     'Gemarkeerd voor Rapport',
}

function SkeletonCard() {
  return (
    <div
      className="bg-white flex flex-col gap-3 p-5 animate-pulse"
      style={{ borderRadius: '8px', boxShadow: '0px 2px 8px rgba(0,0,0,0.08)' }}
    >
      <div className="h-4 rounded" style={{ background: '#E5E7EB', width: '85%' }} />
      <div className="h-4 rounded" style={{ background: '#E5E7EB', width: '60%' }} />
      <div className="h-3 rounded" style={{ background: '#E5E7EB', width: '40%' }} />
      <div className="h-3 rounded" style={{ background: '#E5E7EB', width: '95%' }} />
      <div className="h-3 rounded" style={{ background: '#E5E7EB', width: '75%' }} />
      <div className="mt-auto pt-3 flex justify-between" style={{ borderTop: '1px solid #F3F4F6' }}>
        <div className="h-5 w-24 rounded-full" style={{ background: '#E5E7EB' }} />
        <div className="h-5 w-28 rounded"      style={{ background: '#E5E7EB' }} />
      </div>
    </div>
  )
}

export default function Dashboard({ articles, loading, error, onReload, activeFilter, onBookmarkToggle }) {
  const [showModal, setShowModal] = useState(false)

  const displayed = useMemo(() => {
    if (!activeFilter) return articles
    switch (activeFilter.type) {
      case 'topic':       return articles.filter(a => a.topic === activeFilter.value)
      case 'markeringen': return articles.filter(a => a.highlighted)
      case 'notities':    return articles.filter(a => a.hasNotes)
      case 'leeslijst':   return articles.filter(a => a.inReadingList)
      case 'rapport':     return articles.filter(a => a.inReport)
      case 'recent':      return [...articles].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      case 'geciteerd':   return [...articles]
        .filter(a => a.citationCount != null)
        .sort((a, b) => b.citationCount - a.citationCount)
      default:            return articles
    }
  }, [articles, activeFilter])

  const viewTitle = !activeFilter
    ? 'Mijn Bibliotheek'
    : activeFilter.type === 'topic'
    ? activeFilter.value
    : VIEW_LABELS[activeFilter.type] ?? 'Mijn Bibliotheek'

  const isSorted    = activeFilter?.type === 'recent' || activeFilter?.type === 'geciteerd'
  const isFiltered  = activeFilter && !isSorted
  const subtitle    = loading
    ? 'Laden…'
    : `${displayed.length} artikel${displayed.length !== 1 ? 'en' : ''}${isFiltered ? ' · filter actief' : isSorted ? ' · gesorteerd' : ''}`

  return (
    <>
      <main
        className="flex-1 overflow-y-auto px-8 py-7"
        style={{ background: '#F8F7F4' }}
      >
        {/* Page header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold mb-0.5" style={{ color: NAVY }}>{viewTitle}</h1>
            <p className="text-sm" style={{ color: '#9CA3AF' }}>{subtitle}</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg transition-opacity hover:opacity-90"
              style={{ background: TEAL, borderRadius: '8px' }}
            >
              <Plus size={15} />
              Artikel Toevoegen
            </button>

            <button
              className="flex items-center gap-2 text-sm font-medium px-3.5 py-2 bg-white transition-colors"
              style={{ border: '1px solid #E5E7EB', borderRadius: '8px', color: '#374151' }}
            >
              Sorteer op: Recent Toegevoegd
              <ChevronDown size={14} style={{ color: '#9CA3AF' }} />
            </button>

            <div className="flex overflow-hidden" style={{ border: '1px solid #E5E7EB', borderRadius: '8px' }}>
              <button className="px-2.5 py-2 bg-white flex items-center" style={{ color: TEAL }}>
                <LayoutGrid size={16} />
              </button>
              <button
                className="px-2.5 py-2 bg-white flex items-center"
                style={{ color: '#D1D5DB', borderLeft: '1px solid #E5E7EB' }}
              >
                <AlignJustify size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div
            className="mb-6 px-4 py-3 rounded-lg text-sm"
            style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}
          >
            Laden van artikelen mislukt: {error}
          </div>
        )}

        {/* Grid */}
        <div className="grid grid-cols-3 gap-5">
          {loading
            ? Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />)
            : displayed.map(article => (
                <ArticleCard
                  key={article.id}
                  article={article}
                  onBookmarkToggle={onBookmarkToggle}
                />
              ))
          }
        </div>

        {/* Empty state */}
        {!loading && !error && displayed.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center"
              style={{ background: '#F0EEE9' }}
            >
              {activeFilter?.type === 'leeslijst'
                ? <Bookmark size={24} style={{ color: '#C4C0BA' }} />
                : <Plus size={24} style={{ color: '#C4C0BA' }} />
              }
            </div>
            <p className="text-sm font-medium text-center max-w-xs" style={{ color: '#9CA3AF' }}>
              {activeFilter?.type === 'leeslijst'
                ? 'Nog geen artikelen in je leeslijst. Klik op het bladwijzer-icoon op een artikel om het op te slaan.'
                : activeFilter
                ? 'Geen artikelen gevonden voor dit filter'
                : 'Uw bibliotheek is leeg'}
            </p>
            {!activeFilter && (
              <button
                onClick={() => setShowModal(true)}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg"
                style={{ background: TEAL, borderRadius: '8px' }}
              >
                <Plus size={15} />
                Voeg uw eerste artikel toe
              </button>
            )}
          </div>
        )}
      </main>

      {showModal && (
        <AddArticleModal
          onClose={() => setShowModal(false)}
          onSaved={onReload}
        />
      )}
    </>
  )
}
