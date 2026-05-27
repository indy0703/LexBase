import { supabase } from './supabase'

export async function fetchTopics(userId) {
  const { data, error } = await supabase
    .from('topics')
    .select('*')
    .eq('created_by', userId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function createTopic(userId, { name, color }) {
  const { data, error } = await supabase
    .from('topics')
    .insert({ created_by: userId, name, color })
    .select()
    .single()
  if (error) throw error
  return data
}
