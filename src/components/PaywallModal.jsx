import { ExternalLink, Search, Unlock, X, AlertTriangle } from 'lucide-react'

const NAVY = '#1B2A4A'
const TEAL = '#4A9B8F'

// DOI prefix → publisher domain mapping for the five paywall targets
const PAYWALL_DOI_MAP = [
  { prefix: '10.1037/', domain: 'psycnet.apa.org' },
  { prefix: '10.1111/', domain: 'wiley.com' },
  { prefix: '10.1002/', domain: 'wiley.com' },
  { prefix: '10.1177/', domain: 'sagepub.com' },
  { prefix: '10.1080/', domain: 'tandfonline.com' },
  { prefix: '10.1007/', domain: 'springer.com' },
  { prefix: '10.1186/', domain: 'springer.com' },
]

const PAYWALL_DOMAINS = ['psycnet.apa.org', 'wiley.com', 'sagepub.com', 'tandfonline.com', 'springer.com']

/**
 * Returns the detected paywall domain for a given DOI or URL string, or null if none.
 */
export function detectPaywall(doiOrUrl) {
  if (!doiOrUrl) return null
  const s = doiOrUrl.toLowerCase()

  // Check if it looks like a URL containing a known domain
  if (s.startsWith('http')) {
    return PAYWALL_DOMAINS.find(d => s.includes(d)) ?? null
  }

  // Treat as DOI — check prefix
  for (const { prefix, domain } of PAYWALL_DOI_MAP) {
    if (s.startsWith(prefix)) return domain
  }
  return null
}

function OptionRow({ icon, title, desc, href, color = NAVY }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-start gap-4 p-4 rounded-xl transition-all group"
      style={{ border: '1.5px solid #E5E7EB', background: '#FAFAFA', textDecoration: 'none' }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = color
        e.currentTarget.style.background = '#fff'
        e.currentTarget.style.boxShadow = '0 2px 12px rgba(0,0,0,0.07)'
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = '#E5E7EB'
        e.currentTarget.style.background = '#FAFAFA'
        e.currentTarget.style.boxShadow = 'none'
      }}
    >
      <div
        className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center"
        style={{ background: color + '18', color }}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold mb-0.5" style={{ color: NAVY }}>{title}</p>
        <p className="text-xs leading-relaxed" style={{ color: '#6B7280' }}>{desc}</p>
      </div>
      <ExternalLink
        size={13}
        className="shrink-0 mt-1 opacity-0 group-hover:opacity-60 transition-opacity"
        style={{ color: '#9CA3AF' }}
      />
    </a>
  )
}

export default function PaywallModal({ doi, title, detectedDomain, onClose }) {
  const doiUrl       = doi ? `https://doi.org/${doi}` : null
  const unpaywallUrl = doi ? `https://unpaywall.org/${doi}` : null
  const scholarUrl   = `https://scholar.google.com/scholar?q=${encodeURIComponent(title ?? '')}`

  return (
    <>
      <div
        className="fixed inset-0 z-40"
        style={{ background: 'rgba(0,0,0,0.35)' }}
        onClick={onClose}
      />
      <div
        className="fixed z-50 bg-white"
        style={{
          width: '460px',
          top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          borderRadius: '16px',
          boxShadow: '0 24px 80px rgba(0,0,0,0.2)',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between px-6 py-5"
          style={{ borderBottom: '1px solid #F3F4F6' }}
        >
          <div className="flex items-start gap-3">
            <div
              className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center mt-0.5"
              style={{ background: '#FEF3C7' }}
            >
              <AlertTriangle size={17} style={{ color: '#D97706' }} />
            </div>
            <div>
              <h2 className="text-base font-bold mb-1" style={{ color: NAVY }}>
                Mogelijke betaalmuur
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: '#6B7280' }}>
                {detectedDomain
                  ? <>Dit artikel staat waarschijnlijk op <span className="font-semibold" style={{ color: '#374151' }}>{detectedDomain}</span>, dat achter een betaalmuur zit.</>
                  : 'Dit artikel is mogelijk achter een betaalmuur.'
                }
                {' '}Probeer één van deze opties:
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 ml-2"
            style={{ color: '#9CA3AF' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Options */}
        <div className="flex flex-col gap-2.5 p-5">
          {doiUrl && (
            <OptionRow
              icon={<ExternalLink size={15} />}
              title="Open via DOI"
              desc={`Opent ${doiUrl} in een nieuw tabblad`}
              href={doiUrl}
              color={NAVY}
            />
          )}
          {unpaywallUrl && (
            <OptionRow
              icon={<Unlock size={15} />}
              title="Zoek op Unpaywall"
              desc="Vindt gratis, legale versies van dit artikel (aanvaarde manuscripten, institutionele repositories)"
              href={unpaywallUrl}
              color={TEAL}
            />
          )}
          <OptionRow
            icon={<Search size={15} />}
            title="Zoek op Google Scholar"
            desc="Zoekt op basis van de artikeltitel — kan links naar vrije versies tonen"
            href={scholarUrl}
            color="#7E22CE"
          />
        </div>
      </div>
    </>
  )
}
