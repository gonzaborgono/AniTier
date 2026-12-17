import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);

const { data, error } = await supabase
  .from('media')
  .select('id, title, category')
  .order('id');

if (error) throw error;

console.table(data);
