import { supabase } from './supabase'

export async function fetchArticle(id) {
  const { data, error } = await supabase.from('articles').select('*').eq('id', id).single()
  if (error) throw error
  return {
    id:         data.id,
    title:      data.title,
    authors:    data.authors,
    journal:    data.journal,
    year:       data.year,
    abstract:   data.abstract,
    topic:      data.topic,
    topicColor: TOPIC_COLOR[data.topic] ?? 'blue',
    stars:      data.star_rating ?? 0,
    caseRef:    data.case_ref,
    doi:        data.doi ?? null,
    createdAt:  data.created_at,
    tags:       data.tags ?? [],
  }
}

export async function updateArticleTags(id, tags) {
  const { error } = await supabase.from('articles').update({ tags }).eq('id', id)
  if (error) throw error
}

export async function fetchNotes(articleId, userId) {
  const { data, error } = await supabase
    .from('notes').select('*')
    .eq('article_id', articleId).eq('created_by', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function saveNote(articleId, userId, content) {
  const { data, error } = await supabase
    .from('notes').insert({ article_id: articleId, content, created_by: userId })
    .select().single()
  if (error) throw error
  return data
}

export async function deleteNote(id) {
  const { error } = await supabase.from('notes').delete().eq('id', id)
  if (error) throw error
}

export async function fetchHighlights(articleId, userId) {
  const { data, error } = await supabase
    .from('highlights').select('*')
    .eq('article_id', articleId).eq('created_by', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function saveHighlight(articleId, userId, text) {
  const { data, error } = await supabase
    .from('highlights').insert({ article_id: articleId, text, created_by: userId })
    .select().single()
  if (error) throw error
  return data
}

export async function deleteHighlight(id) {
  const { error } = await supabase.from('highlights').delete().eq('id', id)
  if (error) throw error
}

export async function saveArticle(userId, form) {
  const { data, error } = await supabase.from('articles').insert({
    title:       form.title?.trim() || '',
    authors:     form.authors?.trim() || '',
    journal:     form.journal?.trim() || null,
    year:        form.year ? parseInt(form.year) : null,
    abstract:    form.abstract?.trim() || null,
    topic:       form.topic || null,
    star_rating: form.star_rating ? parseInt(form.star_rating) : null,
    case_ref:    form.case_ref?.trim() || null,
    doi:         form.doi?.trim().toLowerCase() || null,
    added_by:    userId,
  }).select().single()
  if (error) throw error
  return data
}

const TOPIC_COLOR = {
  'Eyewitness Testimony':  'blue',
  'Statement Validity':    'green',
  'Interrogation Methods': 'orange',
  'Risk Assessment':       'purple',
  'Cognitive Bias':        'red',
}

export async function fetchArticles(userId) {
  const [
    { data: rows, error },
    { data: highlightRows },
    { data: noteRows },
    { data: readingListRows, error: rlError },
    { data: userReports, error: reportsError },
  ] = await Promise.all([
    supabase.from('articles').select('*').order('created_at', { ascending: false }),
    supabase.from('highlights').select('article_id').eq('created_by', userId),
    supabase.from('notes').select('article_id').eq('created_by', userId),
    supabase.from('reading_list').select('article_id').eq('user_id', userId),
    supabase.from('reports').select('id').eq('created_by', userId),
  ])

  if (error) throw error

  const highlighted   = new Set(highlightRows?.map(h => h.article_id) ?? [])
  const hasNotesSet   = new Set(noteRows?.map(n => n.article_id) ?? [])
  const inReadingList = new Set(rlError ? [] : (readingListRows?.map(r => r.article_id) ?? []))

  let inReport = new Set()
  if (!reportsError && userReports?.length) {
    const reportIds = userReports.map(r => r.id)
    const { data: raRows } = await supabase
      .from('report_articles')
      .select('article_id')
      .in('report_id', reportIds)
    inReport = new Set(raRows?.map(r => r.article_id) ?? [])
  }

  return (rows ?? []).map(a => ({
    id:            a.id,
    title:         a.title,
    authors:       a.authors,
    journal:       a.journal,
    year:          a.year,
    abstract:      a.abstract,
    topic:         a.topic,
    topicColor:    TOPIC_COLOR[a.topic] ?? 'blue',
    stars:         a.star_rating ?? 0,
    caseRef:       a.case_ref,
    highlighted:   highlighted.has(a.id),
    hasNotes:      hasNotesSet.has(a.id),
    inReadingList: inReadingList.has(a.id),
    inReport:      inReport.has(a.id),
    createdAt:     a.created_at,
    citationCount: a.citation_count ?? null,
  }))
}

export async function fetchArticlesByAuthor(authorName) {
  const { data, error } = await supabase
    .from('articles')
    .select('id, title, journal, year')
    .ilike('authors', `%${authorName}%`)
    .order('year', { ascending: false })
    .limit(12)
  if (error) throw error
  return data ?? []
}

export async function isInReadingList(userId, articleId) {
  const { data } = await supabase
    .from('reading_list')
    .select('id')
    .eq('user_id', userId)
    .eq('article_id', articleId)
    .maybeSingle()
  return !!data
}

export async function addToReadingList(userId, articleId) {
  const { error } = await supabase
    .from('reading_list')
    .insert({ user_id: userId, article_id: articleId })
  if (error) throw error
}

export async function removeFromReadingList(userId, articleId) {
  const { error } = await supabase
    .from('reading_list')
    .delete()
    .eq('user_id', userId)
    .eq('article_id', articleId)
  if (error) throw error
}
