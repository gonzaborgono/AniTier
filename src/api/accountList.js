import { supabase } from './supabase.js';
import { readAllRows } from './readAllRows.js';
import { historyFromRow, historyToRow } from '../lib/viewingHistory.js';

const entryColumns = 'media_id, rating, status, tiebreaker_order, added_at, started_on, finished_on, rewatches, media(title, year, category, img, source_url, alternative_titles)';
const catalogColumns = 'id, title, year, category, img, source_url, alternative_titles';
function toWatchlistEntry(row) {
  return {
    id: row.media_id,
    title: row.media?.title ?? 'Unknown title',
    year: row.media?.year ?? null,
    category: row.media?.category,
    image: row.media?.img ?? null,
    sourceUrl: row.media?.source_url ?? null,
    alternativeTitles: row.media?.alternative_titles ?? [],
    addedAt: row.added_at,
    ...historyFromRow(row),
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

export async function saveAccountEntry(userId, id, rating, status, history) {
  const { data, error } = await supabase
    .from('user_list_entries')
    .update({
      rating, status, ...historyToRow(history),
      ...(rating !== 10 && { tiebreaker_order: null }),
    })
    .eq('user_id', userId)
    .eq('media_id', id)
    .select('rating, status, tiebreaker_order, started_on, finished_on, rewatches')
    .single();

  if (error) throw error;

  return {
    myRating: data.rating,
    myStatus: data.status,
    tiebreakerOrder: data.tiebreaker_order,
    ...historyFromRow(data),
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

export async function addAccountEntry(userId, mediaId, rating, status, history) {
  const { data, error } = await supabase
    .from('user_list_entries')
    .insert({ user_id: userId, media_id: mediaId, rating, status, ...historyToRow(history) })
    .select(entryColumns)
    .single();

  if (error) throw error;

  return toWatchlistEntry(data);
}

export async function readBackupCatalog() {
  return readAllRows(() => supabase.from('media').select(catalogColumns).order('id'));
}

export async function importAccountEntries(entries) {
  const rows = entries.map((entry) => ({
    media_id: entry.id,
    rating: entry.myRating,
    status: entry.myStatus,
    tiebreaker_order: entry.tiebreakerOrder,
    added_at: entry.addedAt,
    ...historyToRow(entry),
  }));
  const { data, error } = await supabase.rpc('import_my_watchlist_with_history', { entries_json: rows });

  if (error) throw error;
  const saved = new Map(data.map((row) => [row.media_id, row]));
  return entries.map((entry) => {
    const row = saved.get(entry.id);
    return { ...entry, addedAt: row.added_at, ...historyFromRow(row) };
  });
}
