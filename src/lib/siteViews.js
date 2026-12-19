export const libraryViews = [
  { id: 'list', label: 'My List' },
  { id: 'ranking', label: 'Ranking' },
  { id: 'planning', label: 'Planning' },
];

export const communityViews = [
  { id: 'global-ranking', label: 'Global Ranking' },
  { id: 'global-tier-list', label: 'Global Tier List' },
];

export function isCommunityView(view) {
  return communityViews.some(({ id }) => id === view);
}

export function isProfileView(view) {
  return view === 'profile' || view === 'friends' || /^member\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(view);
}

export function readViewFromHash() {
  const view = window.location.hash.slice(1);
  return view === 'requests' || isProfileView(view) || [...libraryViews, ...communityViews].some(({ id }) => id === view)
    ? view
    : 'list';
}

export function rememberView(previous, view) {
  if (view === 'requests' || isProfileView(view)) return { ...previous, activeView: view };
  return {
    ...previous,
    activeView: view,
    [isCommunityView(view) ? 'communityView' : 'libraryView']: view,
  };
}

export function initialNavigation() {
  return rememberView(
    { libraryView: 'list', communityView: 'global-ranking' },
    readViewFromHash(),
  );
}
