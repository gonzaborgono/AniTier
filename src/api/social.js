import { supabase } from './supabase';
import { readAllRows } from './readAllRows';
import { historyFromRow } from '../lib/viewingHistory.js';

const avatarBucket = supabase.storage.from('avatars');

export function avatarUrl(path, version) {
  if (!path) return null;
  const url = avatarBucket.getPublicUrl(path).data.publicUrl;
  return version ? `${url}?v=${encodeURIComponent(version)}` : url;
}

export async function readProfile(userId, signal) {
  const { data, error } = await supabase.from('profiles')
    .select('user_id, username, avatar_path, avatar_version').eq('user_id', userId)
    .abortSignal(signal).single();
  if (error) throw error;
  return data;
}

export async function saveProfile(userId, changes) {
  const { data, error } = await supabase.from('profiles').update(changes)
    .eq('user_id', userId).select('user_id, username, avatar_path, avatar_version').single();
  if (error) throw error;
  return data;
}

export async function changeAvatar(profile, blob) {
  const path = `${profile.user_id}/avatar.jpg`;
  const { error } = await avatarBucket.upload(path, blob, {
    contentType: 'image/jpeg', cacheControl: '60', upsert: true,
  });
  if (error) throw error;
  const saved = await saveProfile(profile.user_id, {
    avatar_path: path, avatar_version: crypto.randomUUID(),
  });
  if (profile.avatar_path && profile.avatar_path !== path) {
    await avatarBucket.remove([profile.avatar_path]);
  }
  return saved;
}

export async function deleteOwnAccount(userId, confirmation) {
  if (confirmation !== 'DELETE') throw new Error('Confirm account deletion first.');
  for (;;) {
    const { data, error } = await avatarBucket.list(userId, { limit: 100 });
    if (error) throw error;
    if (data.length === 0) break;
    const { data: removed, error: removeError } = await avatarBucket.remove(data.map((file) => `${userId}/${file.name}`));
    if (removeError) throw removeError;
    if (!removed?.length) throw new Error('Could not remove avatar files.');
  }
  await rpc('delete_own_account', { confirmation });
}

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

export function readFriends() {
  return rpc('read_friendships');
}

export function searchMembers(text) {
  return rpc('search_members', { search_text: text });
}

export function sendFriendRequest(id) {
  return rpc('send_friend_request', { target_id: id });
}

export function respondFriendRequest(id, accept) {
  return rpc('respond_friend_request', { target_id: id, accept_request: accept });
}

function toRankedEntry(row) {
  return {
    id: row.id, title: row.title, category: row.category, year: row.year,
    image: row.img, sourceUrl: row.source_url,
    alternativeTitles: row.alternative_titles ?? [],
    myRating: row.rating == null ? null : Number(row.rating), myStatus: row.status,
    tiebreakerOrder: row.tiebreaker_order,
    ...historyFromRow(row),
    rating: Number(row.rating), position: Number(row.position),
  };
}

export async function readProfileSummary(id) {
  const summary = await rpc('read_profile_summary_with_history', { target_id: id });
  if (!summary) throw new Error('Profile not found.');
  return { ...summary, top: summary.top.map(toRankedEntry) };
}

export async function readFriendRanking(id) {
  const rows = await readAllRows(() => supabase.rpc('read_friend_titles_with_history', { target_id: id, planning_view: false }).order('id'));
  return rows.map(toRankedEntry);
}

export async function readFriendPlanning(id) {
  const rows = await readAllRows(() => supabase.rpc('read_friend_titles_with_history', { target_id: id, planning_view: true }).order('id'));
  return rows.map(toRankedEntry);
}

export async function readCatalogRequests() {
  const { data, error } = await supabase.from('catalog_requests')
    .select('id, source_url, title, category, alternative_titles, year, img, message, status, created_at').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return data;
}

export function submitCatalogRequest({ url, message, title, alternativeTitles, year, img, category }) {
  return rpc('submit_catalog_request', {
    request_url: url, request_message: message, request_title: title,
    request_alternative_titles: alternativeTitles, request_year: year, request_img: img, request_category: category,
  });
}
