// ─── PubMed ──────────────────────────────────────────────────────────────────

async function searchPubMed(query, { maxResults = 20 } = {}) {
  const base = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils'

  const searchRes = await fetch(
    `${base}/esearch.fcgi?db=pubmed&term=${encodeURIComponent(query)}&retmax=${maxResults}&retmode=json`
  )
  const searchJson = await searchRes.json()
  const ids = searchJson.esearchresult?.idlist ?? []
  if (!ids.length) return []

  const fetchRes = await fetch(
    `${base}/efetch.fcgi?db=pubmed&id=${ids.join(',')}&retmode=json`
  )
  const fetchJson = await fetchRes.json()
  const articles  = fetchJson.PubmedArticleSet?.PubmedArticle ?? []

  return articles.map(a => {
    const med     = a.MedlineCitation?.Article ?? {}
    const pmid    = a.MedlineCitation?.PMID?.['#text'] ?? a.MedlineCitation?.PMID ?? ''
    const rawTitle = med.ArticleTitle
    const title   = typeof rawTitle === 'string' ? rawTitle : (rawTitle?.['#text'] ?? '')

    const rawAbstract = med.Abstract?.AbstractText
    let abstract = ''
    if (typeof rawAbstract === 'string') {
      abstract = rawAbstract
    } else if (Array.isArray(rawAbstract)) {
      abstract = rawAbstract.map(t => (typeof t === 'string' ? t : (t?.['#text'] ?? ''))).join(' ')
    } else if (rawAbstract?.['#text']) {
      abstract = rawAbstract['#text']
    }

    const authList = med.AuthorList?.Author ?? []
    const authors  = authList
      .map(au => {
        const last  = au.LastName ?? ''
        const init  = au.Initials ?? ''
        return init ? `${last} ${init}` : last
      })
      .filter(Boolean)
      .join(', ')

    const journal = med.Journal?.Title ?? med.Journal?.ISOAbbreviation ?? ''
    const year    = med.Journal?.JournalIssue?.PubDate?.Year
      ?? med.Journal?.JournalIssue?.PubDate?.MedlineDate?.slice(0, 4)
      ?? ''

    const doi = a.PubmedData?.ArticleIdList?.ArticleId
      ?.find(x => x.IdType === 'doi')?.['#text'] ?? null

    return { source: 'PubMed', pmid: String(pmid), doi, title, authors, journal, year: Number(year) || null, abstract, citationCount: null }
  }).filter(r => r.title)
}

// ─── CrossRef ────────────────────────────────────────────────────────────────

async function searchCrossRef(query, { maxResults = 20 } = {}) {
  const res  = await fetch(
    `https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=${maxResults}&select=DOI,title,author,container-title,published,abstract,is-referenced-by-count`
  )
  const json = await res.json()
  const items = json.message?.items ?? []

  return items.map(item => {
    const title   = item.title?.[0] ?? ''
    const authors = (item.author ?? [])
      .map(a => `${a.family ?? ''} ${(a.given ?? '').split(' ').map(p => p[0]).join('')}`.trim())
      .filter(Boolean)
      .join(', ')
    const journal = item['container-title']?.[0] ?? ''
    const year    = item.published?.['date-parts']?.[0]?.[0] ?? null
    const doi     = item.DOI ?? null
    let abstract  = item.abstract ?? ''
    // Strip JATS XML tags
    abstract = abstract.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

    return {
      source: 'CrossRef', pmid: null, doi, title, authors, journal,
      year: year ? Number(year) : null, abstract, citationCount: item['is-referenced-by-count'] ?? null,
    }
  }).filter(r => r.title)
}

// ─── Semantic Scholar ─────────────────────────────────────────────────────────

async function searchSemanticScholar(query, { maxResults = 20 } = {}) {
  const fields = 'title,authors,year,abstract,externalIds,citationCount,venue'
  const res    = await fetch(
    `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&limit=${maxResults}&fields=${fields}`
  )
  const json = await res.json()
  const data = json.data ?? []

  return data.map(p => ({
    source:        'Semantic Scholar',
    pmid:          p.externalIds?.PubMed ? String(p.externalIds.PubMed) : null,
    doi:           p.externalIds?.DOI ?? null,
    title:         p.title ?? '',
    authors:       (p.authors ?? []).map(a => a.name).join(', '),
    journal:       p.venue ?? '',
    year:          p.year ?? null,
    abstract:      p.abstract ?? '',
    citationCount: p.citationCount ?? null,
  })).filter(r => r.title)
}

// ─── Deduplication ───────────────────────────────────────────────────────────

function normalizeTitle(t) {
  return t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()
}

function deduplicateResults(all) {
  const byDoi   = new Map()
  const byTitle = new Map()
  const out     = []

  for (const r of all) {
    // DOI match
    if (r.doi) {
      const key = r.doi.toLowerCase()
      if (byDoi.has(key)) {
        const existing = byDoi.get(key)
        // Merge: prefer longer abstract, highest citation count, collect sources
        if (r.abstract.length > existing.abstract.length) existing.abstract = r.abstract
        if (r.citationCount != null && (existing.citationCount == null || r.citationCount > existing.citationCount))
          existing.citationCount = r.citationCount
        if (!existing.sources.includes(r.source)) existing.sources.push(r.source)
        continue
      }
      byDoi.set(key, r)
    }

    // Title match (for items without DOI)
    const titleKey = normalizeTitle(r.title)
    if (titleKey && byTitle.has(titleKey)) {
      const existing = byTitle.get(titleKey)
      if (r.abstract.length > existing.abstract.length) existing.abstract = r.abstract
      if (r.citationCount != null && (existing.citationCount == null || r.citationCount > existing.citationCount))
        existing.citationCount = r.citationCount
      if (!existing.sources.includes(r.source)) existing.sources.push(r.source)
      continue
    }

    const entry = { ...r, sources: [r.source] }
    out.push(entry)
    if (r.doi) byDoi.set(r.doi.toLowerCase(), entry)
    if (titleKey) byTitle.set(titleKey, entry)
  }

  return out
}

// ─── Public API ──────────────────────────────────────────────────────────────

export async function searchAll(query, { maxResults = 20, sources } = {}) {
  const active = sources ?? ['PubMed', 'CrossRef', 'Semantic Scholar']
  const tasks  = []

  if (active.includes('PubMed'))           tasks.push(searchPubMed(query, { maxResults }))
  if (active.includes('CrossRef'))         tasks.push(searchCrossRef(query, { maxResults }))
  if (active.includes('Semantic Scholar')) tasks.push(searchSemanticScholar(query, { maxResults }))

  const settled = await Promise.allSettled(tasks)
  const errors  = []
  const all     = []

  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') all.push(...r.value)
    else errors.push({ source: active[i], error: r.reason?.message ?? 'Unknown error' })
  })

  const results = deduplicateResults(all)

  return { results, count: results.length, errors }
}
