import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Star, Highlighter, FileText, Bookmark, Bell } from 'lucide-react'
import FollowPopover from './FollowPopover'
import { useSubscriptions } from '../context/SubscriptionContext'

const topicStyles = {
  blue:   { bg: '#EFF6FF', color: '#1D4ED8' },
  green:  { bg: '#F0FDF4', color: '#15803D' },
  orange: { bg: '#FFF7ED', color: '#C2410C' },
  purple: { bg: '#FAF5FF', color: '#7E22CE' },
  red:    { bg: '#FEF2F2', color: '#B91C1C' },
}

function StarRating({ count, max = 5 }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: max }, (_, i) => (
        <Star
          key={i}
          size={12}
          fill={i < count ? '#F59E0B' : 'none'}
          stroke={i < count ? '#F59E0B' : '#D1D5DB'}
          strokeWidth={1.5}
        />
      ))}
    </div>
  )
}

function parseAuthors(str) {
  if (!str) return []
  const bySemi = str.split(';').map(s => s.trim()).filter(Boolean)
  return bySemi.length > 1 ? bySemi : [str.trim()]
}

export default function ArticleCard({ article, onBookmarkToggle }) {
  const navigate = useNavigate()
  const { isFollowing } = useSubscriptions()
  const { title, authors, journal, year, caseRef, topic, topicColor, abstract, stars, highlighted, hasNotes, inReadingList } = article
  const pill = topicStyles[topicColor] ?? topicStyles.blue

  const [popover, setPopover] = useState(null) // { type, value, anchor }

  function handleCardClick() {
    navigate(`/article/${article.id}`)
  }

  function handleBookmark(e) {
    e.stopPropagation()
    onBookmarkToggle?.(article.id, inReadingList)
  }

  function handleReportClick(e) {
    e.stopPropagation()
  }

  function openPopover(e, type, value) {
    e.stopPropagation()
    const anchor = e.currentTarget.getBoundingClientRect()
    setPopover(prev =>
      prev?.type === type && prev?.value === value ? null : { type, value, anchor }
    )
  }

  const parsedAuthors = parseAuthors(authors)

  return (
    <>
      <div
        onClick={handleCardClick}
        className="bg-white flex flex-col gap-3 p-5 cursor-pointer transition-shadow hover:shadow-md"
        style={{ borderRadius: '8px', boxShadow: '0px 2px 8px rgba(0,0,0,0.08)' }}
      >
        {/* Title */}
        <h3
          className="font-semibold text-sm leading-snug"
          style={{
            color: '#1B2A4A',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {title}
        </h3>

        {/* Authors — each name is clickable */}
        <p className="text-xs leading-relaxed" style={{ color: '#9CA3AF' }}>
          {parsedAuthors.map((name, i) => (
            <span key={name + i}>
              <button
                onClick={e => openPopover(e, 'author', name)}
                className="transition-colors hover:underline"
                style={{
                  color: isFollowing('author', name) ? '#4A9B8F' : '#9CA3AF',
                  fontWeight: isFollowing('author', name) ? 600 : 400,
                }}
                title={`Klik om ${name} te volgen`}
              >
                {name}
              </button>
              {i < parsedAuthors.length - 1 && '; '}
            </span>
          ))}
        </p>

        {/* Journal + year + case ref */}
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium truncate" style={{ color: '#4A9B8F' }}>
            {journal} · {year}
          </p>
          {caseRef && (
            <span
              className="text-[10.5px] font-medium shrink-0 px-1.5 py-0.5 rounded"
              style={{ background: '#F3F4F6', color: '#9CA3AF' }}
            >
              {caseRef}
            </span>
          )}
        </div>

        {/* Abstract */}
        <p
          className="text-xs leading-relaxed"
          style={{
            color: '#6B7280',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {abstract}
        </p>

        {/* Bottom row */}
        <div
          className="flex items-center justify-between pt-3 mt-auto"
          style={{ borderTop: '1px solid #F3F4F6' }}
        >
          {/* Topic pill — clickable to follow */}
          {topic ? (
            <button
              onClick={e => openPopover(e, 'topic', topic)}
              className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full transition-opacity hover:opacity-80"
              style={{ background: pill.bg, color: pill.color }}
              title="Klik om dit onderwerp te volgen"
            >
              <Bell
                size={9}
                fill={isFollowing('topic', topic) ? 'currentColor' : 'none'}
                strokeWidth={isFollowing('topic', topic) ? 0 : 2}
              />
              {topic}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <StarRating count={stars} />
            <Highlighter size={13} style={{ color: highlighted ? '#FCD34D' : '#D1D5DB' }} />
            <FileText    size={13} style={{ color: hasNotes  ? '#93C5FD' : '#D1D5DB' }} />
            <button
              onClick={handleBookmark}
              className="flex items-center"
              title={inReadingList ? 'Verwijderen uit Leeslijst' : 'Toevoegen aan Leeslijst'}
            >
              <Bookmark
                size={13}
                fill={inReadingList ? '#4A9B8F' : 'none'}
                style={{ color: inReadingList ? '#4A9B8F' : '#D1D5DB' }}
              />
            </button>
            <button
              onClick={handleReportClick}
              className="text-[11px] font-medium px-2.5 py-1 transition-colors"
              style={{
                borderRadius: '6px',
                border: '1px solid #E5E7EB',
                color: '#6B7280',
                background: 'transparent',
                cursor: 'pointer',
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = '#4A9B8F'; e.currentTarget.style.color = '#4A9B8F' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = '#E5E7EB'; e.currentTarget.style.color = '#6B7280' }}
            >
              Gebruik in Rapport
            </button>
          </div>
        </div>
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
