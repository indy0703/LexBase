import { supabase } from './supabase'

// ─── Reads ────────────────────────────────────────────────────────────────

export async function fetchNotifications(userId) {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function fetchUnreadCount(userId) {
  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false)
  if (error) return 0
  return count ?? 0
}

// ─── Mutations ────────────────────────────────────────────────────────────

export async function markAsRead(id) {
  const { error } = await supabase
    .from('notifications').update({ is_read: true }).eq('id', id)
  if (error) throw error
}

export async function markAllAsRead(userId) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false)
  if (error) throw error
}

// ─── Real-time ────────────────────────────────────────────────────────────

export function subscribeToNotifications(userId, onInsert) {
  return supabase
    .channel(`notifs-${userId}`)
    .on('postgres_changes', {
      event:  'INSERT',
      schema: 'public',
      table:  'notifications',
      filter: `user_id=eq.${userId}`,
    }, payload => onInsert(payload.new))
    .subscribe()
}

// ─── Seeding ──────────────────────────────────────────────────────────────
// Auto-seeds sample notifications on first open if the table is empty.

export async function seedIfEmpty(userId) {
  const { count } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)

  if ((count ?? 0) > 0) return null

  const { data: articles } = await supabase
    .from('articles')
    .select('id, title, journal')
    .order('created_at', { ascending: true })
    .limit(6)

  if (!articles?.length) return null

  const ago = ms => new Date(Date.now() - ms).toISOString()

  const seeds = [
    {
      user_id:    userId,
      type:       'new_publication',
      title:      `New article in Eyewitness Testimony`,
      message:    `"${articles[0]?.title}" was added to the shared library by a colleague`,
      is_read:    false,
      article_id: articles[0]?.id ?? null,
      created_at: ago(2   * 3_600_000),
    },
    {
      user_id:    userId,
      type:       'community_update',
      title:      'New highlight saved by colleague',
      message:    `dr.vandenbergh@nfi.nl highlighted key text in "${articles[1]?.title}"`,
      is_read:    false,
      article_id: articles[1]?.id ?? null,
      created_at: ago(8   * 3_600_000),
    },
    {
      user_id:    userId,
      type:       'report_reminder',
      title:      '3 articles flagged for Zaak 2024-01',
      message:    'Review is overdue — 3 articles are pending expert assessment before the hearing',
      is_read:    false,
      article_id: null,
      created_at: ago(1.5 * 86_400_000),
    },
    {
      user_id:    userId,
      type:       'new_publication',
      title:      'New article in Risk Assessment',
      message:    `"${articles[3]?.title ?? articles[0]?.title}" was added matching your saved topics`,
      is_read:    true,
      article_id: articles[3]?.id ?? articles[0]?.id ?? null,
      created_at: ago(2   * 86_400_000),
    },
    {
      user_id:    userId,
      type:       'community_update',
      title:      'New research note added',
      message:    `j.smeets@rechtbank.nl added a note to "${articles[2]?.title}"`,
      is_read:    true,
      article_id: articles[2]?.id ?? null,
      created_at: ago(3   * 86_400_000),
    },
    {
      user_id:    userId,
      type:       'report_reminder',
      title:      'Weekly digest — Interrogation Methods',
      message:    'Your Interrogation Methods collection has 2 new citations this week',
      is_read:    true,
      article_id: null,
      created_at: ago(5   * 86_400_000),
    },
  ]

  const { data } = await supabase.from('notifications').insert(seeds).select()
  return data ?? []
}
