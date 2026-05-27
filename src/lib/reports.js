import { supabase } from './supabase'

// ─── Reports ──────────────────────────────────────────────────────────────────

export async function fetchReports(userId) {
  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('created_by', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function createReport(userId, title, description = '') {
  const { data, error } = await supabase
    .from('reports')
    .insert({ title, description, created_by: userId })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateReport(id, fields) {
  const { error } = await supabase.from('reports').update(fields).eq('id', id)
  if (error) throw error
}

export async function deleteReport(id) {
  const { error } = await supabase.from('reports').delete().eq('id', id)
  if (error) throw error
}

// ─── Sections ────────────────────────────────────────────────────────────────

export async function fetchSections(reportId) {
  const { data, error } = await supabase
    .from('report_sections')
    .select('*')
    .eq('report_id', reportId)
    .order('order_index', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function createSection(reportId, { name, color, order_index }) {
  const { data, error } = await supabase
    .from('report_sections')
    .insert({ report_id: reportId, name, color, order_index })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateSection(id, fields) {
  const { error } = await supabase.from('report_sections').update(fields).eq('id', id)
  if (error) throw error
}

export async function deleteSection(id) {
  const { error } = await supabase.from('report_sections').delete().eq('id', id)
  if (error) throw error
}

// ─── Report Articles ──────────────────────────────────────────────────────────

export async function fetchReportArticles(reportId) {
  const { data, error } = await supabase
    .from('report_articles')
    .select('*, article:articles(*)')
    .eq('report_id', reportId)
    .order('order_index', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function addArticleToReport({ report_id, section_id = null, article_id, relevance_note = null, order_index = 0 }) {
  const { data, error } = await supabase
    .from('report_articles')
    .insert({ report_id, section_id, article_id, relevance_note, order_index })
    .select('*, article:articles(*)')
    .single()
  if (error) throw error
  return data
}

export async function updateReportArticle(id, fields) {
  const { error } = await supabase.from('report_articles').update(fields).eq('id', id)
  if (error) throw error
}

export async function removeArticleFromReport(id) {
  const { error } = await supabase.from('report_articles').delete().eq('id', id)
  if (error) throw error
}

export async function reorderReportArticles(updates) {
  await Promise.all(
    updates.map(({ id, order_index }) =>
      supabase.from('report_articles').update({ order_index }).eq('id', id)
    )
  )
}

// ─── APA 7th Edition ─────────────────────────────────────────────────────────

export function formatAPA(article) {
  const authors = article.authors?.trim() || 'Unknown Author'
  const year    = article.year    ? `(${article.year})` : '(n.d.)'
  const title   = article.title?.trim()   || 'Untitled'
  const journal = article.journal?.trim()
  const doi     = article.doi?.trim()

  let ref = `${authors} ${year}. ${title}.`
  if (journal) ref += ` ${journal}.`
  if (doi)     ref += ` https://doi.org/${doi}`
  return ref
}

export function generateReferenceList(reportArticles) {
  return reportArticles
    .map((ra, i) => `${i + 1}. ${formatAPA(ra.article)}`)
    .join('\n\n')
}

// ─── Word Export (dynamic import to keep initial bundle lean) ─────────────────

export async function exportReportToDocx(report, sections, reportArticles) {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await import('docx')
  const { saveAs } = await import('file-saver')

  const children = []

  children.push(new Paragraph({ text: report.title, heading: HeadingLevel.HEADING_1 }))
  if (report.description) children.push(new Paragraph({ text: report.description }))
  children.push(new Paragraph({ text: '' }))

  // Sections with their articles
  for (const section of sections) {
    const arts = reportArticles.filter(ra => ra.section_id === section.id)
    if (arts.length === 0) continue

    children.push(new Paragraph({ text: section.name, heading: HeadingLevel.HEADING_2 }))

    for (const ra of arts) {
      const a = ra.article
      children.push(
        new Paragraph({ children: [new TextRun({ text: a.title ?? '', bold: true })] }),
        new Paragraph({ text: formatAPA(a) }),
      )
      if (ra.relevance_note) {
        children.push(
          new Paragraph({ children: [new TextRun({ text: ra.relevance_note, italics: true, color: '4A9B8F' })] })
        )
      }
      children.push(new Paragraph({ text: '' }))
    }
  }

  // Unsectioned articles
  const unsectioned = reportArticles.filter(ra => !ra.section_id)
  if (unsectioned.length > 0) {
    children.push(new Paragraph({ text: 'Other Sources', heading: HeadingLevel.HEADING_2 }))
    for (const ra of unsectioned) {
      const a = ra.article
      children.push(
        new Paragraph({ children: [new TextRun({ text: a.title ?? '', bold: true })] }),
        new Paragraph({ text: formatAPA(a) }),
      )
      if (ra.relevance_note) {
        children.push(
          new Paragraph({ children: [new TextRun({ text: ra.relevance_note, italics: true })] })
        )
      }
      children.push(new Paragraph({ text: '' }))
    }
  }

  // Reference list
  if (reportArticles.length > 0) {
    children.push(new Paragraph({ text: 'References', heading: HeadingLevel.HEADING_2 }))
    reportArticles.forEach((ra, i) => {
      children.push(new Paragraph({ text: `${i + 1}. ${formatAPA(ra.article)}` }))
    })
  }

  const doc  = new Document({ sections: [{ children }] })
  const blob = await Packer.toBlob(doc)
  saveAs(blob, `${report.title.replace(/[^a-z0-9]/gi, '_')}.docx`)
}
