import { createClient } from '@supabase/supabase-js';

const clean = (value) => String(value || '').trim().replace(/['"]$/g, '');
const supabaseUrl = clean(import.meta.env.VITE_SUPABASE_URL);
const supabaseAnonKey = clean(import.meta.env.VITE_SUPABASE_ANON_KEY);
const placeholderValues = ['YOUR_PROJECT.supabase.co', 'YOUR_SUPABASE_ANON_KEY'];

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  !placeholderValues.some((placeholder) => supabaseUrl.includes(placeholder) || supabaseAnonKey.includes(placeholder)) &&
  /^https:\/\//.test(supabaseUrl)
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
