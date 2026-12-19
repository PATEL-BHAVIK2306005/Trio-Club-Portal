import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.REACT_APP_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.REACT_APP_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  const missing = [
    !SUPABASE_URL ? 'REACT_APP_SUPABASE_URL' : null,
    !SUPABASE_ANON_KEY ? 'REACT_APP_SUPABASE_ANON_KEY' : null
  ]
    .filter(Boolean)
    .join(', ');

  throw new Error(
    `[Supabase Config Error] Missing required environment variable(s): ${missing}. ` +
    'Copy .env.example to .env and configure your Supabase project credentials.'
  );
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});
