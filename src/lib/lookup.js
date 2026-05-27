// Parallel lookup across PubMed, CrossRef, and Semantic Scholar.
// No API keys required for any of these endpoints.

function stripHtml(s) {
  return s ? String(s).replace(/<[^>]*>/g, '').trim() : ''
}

function first(...vals) {
  return vals.find(v => v != null && String(v).trim() !== '') ?? null
}

function longest(...vals) {
  return vals
    .filter(v => v && String(v).trim())
    .sort((a, b) => b.length - a.length)[0] ?? ''
}

// ─── Input type detection ──────────────────────────────────────────────────

export function detectInputType(raw) {
  const s = raw.trim()
  if (/^\d{5,9}$/.test(s))             return 'pmid'
  if (/^10\.\d{4,}\/\S+/.test(s))      return 'doi'
  const pmidUrl = s.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/)
  if (pmidUrl)                          return 'pmid'
  const doiUrl  = s.match(/(?:doi\.org|dx\.doi\.org)\/(.+)/)
  if (doiUrl)                           return 'doi'
  return 'title'
}

function normalizePmid(s) {
  const m = s.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/)
  return m ? m[1] : s.trim()
}

function normalizeDoi(s) {
  const m = s.match(/(?:doi\.org|dx\.doi\.org)\/(.+)/)
  return m ? m[1].trim() : s.trim()
}

// ─── PubMed E-utilities ────────────────────────────────────────────────────

async function pubmedFetch(query, type) {
  const BASE = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils'

  let pmid
  if (type === 'pmid') {
    pmid = normalizePmid(query)
  } else {
    // esearch: DOI field query or title keyword
    const term = type === 'doi'
      ? `${normalizeDoi(query)}[doi]`
      : `${query}[Title]`
    const sr = await fetch(
      `${BASE}/esearch.fcgi?db=pubmed&term=${encodeURIComponent(term)}&retmax=1&retmode=json`
    )
    if (!sr.ok) return null
    const sj = await sr.json()
    pmid = sj.esearchresult?.idlist?.[0]
    if (!pmid) return null
  }

  const fr = await fetch(`${BASE}/efetch.fcgi?db=pubmed&id=${pmid}&retmode=json`)
  if (!fr.ok) return null
  const fj = await fr.json()

  const art = fj?.PubmedArticleSet?.PubmedArticle?.[0]?.MedlineCitation?.Article
  if (!art) return null

  // Title may be a plain string or { '#text': '...' } when it has sub-tags
  const rawTitle = art.ArticleTitle
  const title = stripHtml(
    typeof rawTitle === 'object' ? rawTitle['#text'] ?? '' : rawTitle ?? ''
  )

  // Abstract: plain string, object with #text, or structured array
  const rawAbs = art.Abstract?.AbstractText
  let abstract = ''
  if (typeof rawAbs === 'string') {
    abstract = rawAbs
  } else if (Array.isArray(rawAbs)) {
    abstract = rawAbs
      .map(t => (typeof t === 'string' ? t : t['#text'] ?? ''))
      .join(' ')
  } else if (rawAbs && typeof rawAbs === 'object') {
    abstract = rawAbs['#text'] ?? ''
  }

  const authors = (art.AuthorList?.Author ?? [])
    .map(a =>
      a.CollectiveName ||
      (a.LastName ? `${a.LastName}, ${a.Initials ?? ''}`.trim() : '')
    )
    .filter(Boolean)
    .join('; ')

  const pd  = art.Journal?.JournalIssue?.PubDate
  const year = pd?.Year
    ? parseInt(pd.Year)
    : pd?.MedlineDate
    ? parseInt(pd.MedlineDate.slice(0, 4))
    : null

  return {
    title,
    authors,
    journal: art.Journal?.Title ?? '',
    year,
    abstract: stripHtml(abstract),
  }
}

// ─── CrossRef ─────────────────────────────────────────────────────────────

const CR_FIELDS = 'title,author,container-title,published,abstract,is-referenced-by-count,DOI'

async function crossrefFetch(query, type) {
  let res
  if (type === 'doi') {
    res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(normalizeDoi(query))}`)
    if (!res.ok) return null
    const j = await res.json()
    return parseCrWork(j.message)
  }

  // title or pmid keyword search
  const q = type === 'pmid' ? `pubmed ${query}` : query
  res = await fetch(
    `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(q)}&rows=1&select=${CR_FIELDS}`
  )
  if (!res.ok) return null
  const j = await res.json()
  return parseCrWork(j.message?.items?.[0])
}

function parseCrWork(w) {
  if (!w) return null
  const title = Array.isArray(w.title) ? w.title[0] : w.title
  if (!title) return null

  const authors = (w.author ?? [])
    .map(a => [a.family, a.given ? a.given[0] + '.' : ''].filter(Boolean).join(', '))
    .join('; ')

  const journal = Array.isArray(w['container-title'])
    ? w['container-title'][0]
    : w['container-title'] ?? ''

  const year = w.published?.['date-parts']?.[0]?.[0] ?? null

  return {
    title:         stripHtml(title),
    authors,
    journal,
    year,
    abstract:      stripHtml(w.abstract ?? ''),
    citationCount: w['is-referenced-by-count'] ?? null,
    doi:           w.DOI?.toLowerCase() ?? null,
  }
}

// ─── Semantic Scholar ──────────────────────────────────────────────────────

const SS_FIELDS = 'title,authors,year,abstract,citationCount,journal,externalIds'

async function semanticFetch(query, type) {
  let res
  if (type === 'pmid') {
    res = await fetch(
      `https://api.semanticscholar.org/graph/v1/paper/PMID:${normalizePmid(query)}?fields=${SS_FIELDS}`
    )
    if (!res.ok) return null
    return parseSsPaper(await res.json())
  }
  if (type === 'doi') {
    res = await fetch(
      `https://api.semanticscholar.org/graph/v1/paper/DOI:${encodeURIComponent(normalizeDoi(query))}?fields=${SS_FIELDS}`
    )
    if (!res.ok) return null
    return parseSsPaper(await res.json())
  }
  // free-text title search
  res = await fetch(
    `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&fields=${SS_FIELDS}&limit=1`
  )
  if (!res.ok) return null
  const j = await res.json()
  return parseSsPaper(j.data?.[0])
}

function parseSsPaper(p) {
  if (!p?.title) return null
  return {
    title:         p.title,
    authors:       (p.authors ?? []).map(a => a.name).join('; '),
    journal:       p.journal?.name ?? '',
    year:          p.year ?? null,
    abstract:      p.abstract ?? '',
    citationCount: p.citationCount ?? null,
    doi:           p.externalIds?.DOI?.toLowerCase() ?? null,
  }
}

// ─── Public combined lookup ────────────────────────────────────────────────

export async function fetchRelatedArticles(title) {
  if (!title) return []
  try {
    const res = await fetch(
      `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(title)}&fields=title,authors,year,citationCount,journal&limit=5`
    )
    if (!res.ok) return []
    const j = await res.json()
    return (j.data ?? [])
      .filter(p => p.title?.toLowerCase() !== title.toLowerCase())
      .slice(0, 3)
  } catch {
    return []
  }
}

export async function lookupArticle(query) {
  const type = detectInputType(query)

  const [pmR, crR, ssR] = await Promise.allSettled([
    pubmedFetch(query, type).catch(() => null),
    crossrefFetch(query, type).catch(() => null),
    semanticFetch(query, type).catch(() => null),
  ])

  const pm = pmR.value ?? null
  const cr = crR.value ?? null
  const ss = ssR.value ?? null

  const sources = [
    pm ? 'PubMed'           : null,
    cr ? 'CrossRef'         : null,
    ss ? 'Semantic Scholar' : null,
  ].filter(Boolean)

  if (sources.length === 0) {
    throw new Error(
      'No article found across PubMed, CrossRef, or Semantic Scholar. ' +
      'Try a different DOI, PubMed ID, or title.'
    )
  }

  return {
    // prefer PubMed author format (Last, I.), fall back to Semantic Scholar, then CrossRef
    title:         first(pm?.title,   cr?.title,   ss?.title),
    authors:       first(pm?.authors, ss?.authors, cr?.authors),
    journal:       first(pm?.journal, cr?.journal, ss?.journal),
    year:          first(pm?.year,    cr?.year,    ss?.year),
    abstract:      longest(pm?.abstract, cr?.abstract, ss?.abstract),
    citationCount: first(cr?.citationCount, ss?.citationCount),
    doi:           first(cr?.doi, ss?.doi),
    sources,
  }
}
