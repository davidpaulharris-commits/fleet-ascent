// Online play goes through a Supabase project's Realtime "broadcast" channels. No database tables are used.
// Paste the project's URL and its anon (public) key here. Both are safe to publish: they're meant for browsers.
// Supabase dashboard -> your project -> Project Settings -> API (or "Data API").
// Netlify environment variables VITE_SUPABASE_URL / VITE_SUPABASE_KEY override these if set.
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL || 'https://lhvjvmsnsmfesytbyuos.supabase.co';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_oZ2m2Oq9w0ZhX_Ez8nSVtg_TvzkwEjj';
