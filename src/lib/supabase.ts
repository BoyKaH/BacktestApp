import { createClient } from '@supabase/supabase-js'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config'

export const isConfigured = !SUPABASE_URL.includes('REMPLACER') && SUPABASE_PUBLISHABLE_KEY !== 'REMPLACER'

export const supabase = createClient(
  isConfigured ? SUPABASE_URL : 'https://placeholder.supabase.co',
  isConfigured ? SUPABASE_PUBLISHABLE_KEY : 'placeholder',
)
