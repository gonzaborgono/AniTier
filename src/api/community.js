import { readAllRows } from './readAllRows.js';
import { supabase } from './supabase.js';

export const communityCheckInterval = 30 * 1000;
let cachedRanking = null;
let pendingRanking = null;
let revision = 0;

export function getCachedRanking() {
  return cachedRanking?.result ?? null;
}

export function invalidateCommunityRanking() {
  revision += 1;
  if (cachedRanking) cachedRanking.checkedAt = 0;
  pendingRanking = null;
}

export function readCommunityRanking() {
  if (pendingRanking) return pendingRanking;
  if (cachedRanking && Date.now() - cachedRanking.checkedAt < communityCheckInterval) {
    return Promise.resolve(cachedRanking.result);
  }

  const requestRevision = revision;
  const checkedAt = Date.now();
  const request = fetchCommunityRanking(cachedRanking).then(({ result, version }) => {
    if (revision === requestRevision) cachedRanking = { result, version, checkedAt };
    return result;
  }).finally(() => {
    if (pendingRanking === request) pendingRanking = null;
  });
  pendingRanking = request;
  return request;
}

async function fetchCommunityRanking(cached) {
  const settings = await supabase.from('community_settings')
    .select('minimum_votes, ranking_revision').single();
  if (settings.error) throw settings.error;

  const version = settings.data.ranking_revision;
  if (cached?.version === version) return { result: cached.result, version };
  const rows = await readAllRows(() => supabase.rpc('read_community_ranking').order('rank_position'));
  return {
    version,
    result: {
      minimumVotes: settings.data.minimum_votes,
      entries: rows.map((row) => ({
        id: row.id,
        title: row.title,
        year: row.year,
        category: row.category,
        image: row.img,
        sourceUrl: row.source_url,
        alternativeTitles: row.alternative_titles,
        rating: Number(row.average_rating),
        voteCount: Number(row.vote_count),
        finishedVotes: Number(row.finished_votes),
        position: Number(row.rank_position),
      })),
    },
  };
}
