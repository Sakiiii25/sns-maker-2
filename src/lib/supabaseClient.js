import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

// Supabaseと通信するための「受付窓口（クライアント）」を作ります
export const supabase = createClient(supabaseUrl, supabaseAnonKey)
