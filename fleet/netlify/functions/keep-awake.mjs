// Keeps the online-play project awake. Supabase pauses free projects after a week with too little database activity, and
// online play only uses Realtime, so four times a day this reads one row from the public, read-only table `keep_awake`.
// The address and key are the public ones from src/net/config.ts; Netlify settings override them in the same way.
const URL_ = process.env.VITE_SUPABASE_URL || 'https://lhvjvmsnsmfesytbyuos.supabase.co';
const KEY = process.env.VITE_SUPABASE_KEY || 'sb_publishable_oZ2m2Oq9w0ZhX_Ez8nSVtg_TvzkwEjj';

export default async () => {
  const res = await fetch(`${URL_}/rest/v1/keep_awake?select=note&limit=1`, { headers: { apikey: KEY }, signal: AbortSignal.timeout(20000) });
  const text = await res.text();
  if (!res.ok) throw new Error(`keep-awake: Supabase answered ${res.status}. ${text.slice(0, 200)}`);
  const rows = JSON.parse(text);
  if (!rows.length) throw new Error('keep-awake: the keep_awake table is empty or not readable. Run the setup SQL in the README.');
  console.log(`keep-awake: ${rows[0].note}`);
};

export const config = { schedule: '17 */6 * * *' };
