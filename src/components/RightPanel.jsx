import { ChevronLeft } from 'lucide-react'

export default function RightPanel() {
  return (
    <aside
      className="shrink-0 flex flex-col items-center pt-5 cursor-pointer transition-colors"
      style={{
        width: '44px',
        background: '#FFFFFF',
        borderLeft: '1px solid #E8E5DF',
      }}
      title="Artikeldetails uitvouwen"
    >
      {/* Expand arrow */}
      <div
        className="w-7 h-7 rounded-full flex items-center justify-center mb-4"
        style={{ background: '#F3F4F6' }}
      >
        <ChevronLeft size={14} style={{ color: '#9CA3AF' }} />
      </div>

      {/* Rotated label */}
      <span
        className="text-[11px] font-semibold uppercase tracking-widest select-none"
        style={{
          color: '#C4C0BA',
          writingMode: 'vertical-rl',
          transform: 'rotate(180deg)',
        }}
      >
        Artikeldetails
      </span>
    </aside>
  )
}
