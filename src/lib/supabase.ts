import { createClient } from '@supabase/supabase-js'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config'

const placeholder = (v: string) => v.includes('REMPLACER')
export const isConfigured = !placeholder(SUPABASE_URL) && !placeholder(SUPABASE_PUBLISHABLE_KEY)

export const supabase = createClient(
  isConfigured ? SUPABASE_URL : 'https://placeholder.supabase.co',
  isConfigured ? SUPABASE_PUBLISHABLE_KEY : 'placeholder',
)
