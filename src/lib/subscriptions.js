import { supabase } from './supabase'

export async function fetchSubscriptions(userId) {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
  if (error) throw error
  return data ?? []
}

export async function followItem(userId, type, value) {
  const { error } = await supabase
    .from('subscriptions')
    .upsert({ user_id: userId, type, value }, { onConflict: 'user_id,type,value' })
  if (error) throw error
}

export async function unfollowItem(userId, type, value) {
  const { error } = await supabase
    .from('subscriptions')
    .delete()
    .eq('user_id', userId)
    .eq('type', type)
    .eq('value', value)
  if (error) throw error
}
