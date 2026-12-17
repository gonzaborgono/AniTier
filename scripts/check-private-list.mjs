import { createClient } from '@supabase/supabase-js';

const [email, rating] = process.argv.slice(2);
const password = process.env.TEST_PASSWORD;

if (!email || !password) {
  throw new Error('Falta el email o la contraseña de prueba.');
}

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const { data: login, error: loginError } =
  await supabase.auth.signInWithPassword({ email, password });

if (loginError) throw loginError;

if (rating !== undefined) {
  const { error } = await supabase.from('user_list_entries').upsert(
    {
      user_id: login.user.id,
      media_id: 1,
      rating: Number(rating),
      status: 'finished',
    },
    { onConflict: 'user_id,media_id' },
  );

  if (error) throw error;
}

const { data, error } = await supabase
  .from('user_list_entries')
  .select('media_id, rating, status')
  .eq('media_id', 1);

if (error) throw error;

console.table(data);
