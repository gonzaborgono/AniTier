import { supabase } from './supabase.js';
import { readAllRows } from './readAllRows.js';

const entryColumns = 'media_id, rating, status, tiebreaker_order, media(title, year, category, img, source_url)';
const catalogColumns = 'id, title, year, category, img, source_url';
function toWatchlistEntry(row) {
  return {
    id: row.media_id,
    title: row.media?.title ?? 'Unknown title',
    year: row.media?.year ?? null,
    category: row.media?.category,
    image: row.media?.img ?? null,
    sourceUrl: row.media?.source_url ?? null,
    myRating: row.rating,
    myStatus: row.status,
    tiebreakerOrder: row.tiebreaker_order,
  };
}

export async function readAccountList(userId, signal) {
  const rows = await readAllRows(() =>
    supabase
      .from('user_list_entries')
      .select(entryColumns)
      .eq('user_id', userId)
      .order('media_id')
      .abortSignal(signal),
  );

  return rows.map(toWatchlistEntry);
}

export async function saveAccountEntry(userId, id, rating, status) {
  const { data, error } = await supabase
    .from('user_list_entries')
    .update(rating === 10 ? { rating, status } : { rating, status, tiebreaker_order: null })
    .eq('user_id', userId)
    .eq('media_id', id)
    .select('rating, status, tiebreaker_order')
    .single();

  if (error) throw error;

  return {
    myRating: data.rating,
    myStatus: data.status,
    tiebreakerOrder: data.tiebreaker_order,
  };
}

export async function saveAccountTenOrder(ids) {
  const { error } = await supabase.rpc('reorder_my_tens', {
    ordered_media_ids: ids,
  });

  if (error) throw error;
}

export async function removeAccountEntry(userId, id) {
  const { error } = await supabase
    .from('user_list_entries')
    .delete()
    .eq('user_id', userId)
    .eq('media_id', id)
    .select('media_id')
    .single();

  if (error) throw error;
}

export async function clearAccountList(userId) {
  const { error } = await supabase
    .from('user_list_entries')
    .delete()
    .eq('user_id', userId);

  if (error) throw error;
}

export async function searchAccountCatalog(title, type, signal) {
  const { data, error } = await supabase
    .rpc('search_catalog', {
      search_text: title,
      media_category: type.toLowerCase(),
    })
    .abortSignal(signal);

  if (error) throw error;

  return data.map(({ img, ...media }) => ({ ...media, image: img }));
}

export async function addAccountEntry(userId, mediaId, rating, status) {
  const { data, error } = await supabase
    .from('user_list_entries')
    .insert({ user_id: userId, media_id: mediaId, rating, status })
    .select(entryColumns)
    .single();

  if (error) throw error;

  return toWatchlistEntry(data);
}

export async function readBackupCatalog() {
  return readAllRows(() => supabase.from('media').select(catalogColumns).order('id'));
}

export async function importAccountEntries(userId, entries) {
  const rows = entries.map((entry) => ({
    user_id: userId,
    media_id: entry.id,
    rating: entry.myRating,
    status: entry.myStatus,
    tiebreaker_order: entry.tiebreakerOrder,
  }));
  const { error } = await supabase
    .from('user_list_entries')
    .upsert(rows, { onConflict: 'user_id,media_id' });

  if (error) throw error;
}
