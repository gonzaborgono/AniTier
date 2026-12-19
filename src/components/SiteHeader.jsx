import { communityViews, isCommunityView, isProfileView, libraryViews } from '../lib/siteViews';
import NotificationCount from './NotificationCount';

export default function SiteHeader({ navigation, signedIn, incomingCount = 0, children }) {
  const { activeView, libraryView, communityView } = navigation;
  const inCommunity = isCommunityView(activeView);
  const inProfile = isProfileView(activeView);
  const inRequests = activeView === 'requests';
  const views = inCommunity ? communityViews : libraryViews;

  return (
    <header className="site-header">
      <div className="header-inner">
        <a href={signedIn ? '#list' : '#global-ranking'} className="site-logo">
          AniTier
        </a>
        <nav className="site-nav" aria-label="Main navigation">
          {signedIn && <a
            href={`#${libraryView}`}
            aria-current={!inCommunity && !inRequests && !inProfile ? 'location' : undefined}
          >
            My Library
          </a>}
          <a
            href={`#${communityView}`}
            aria-current={inCommunity ? 'location' : undefined}
          >
            Community
          </a>
          <a href="#requests" aria-current={inRequests ? 'location' : undefined}>Requests</a>
        </nav>
        <div className="header-account">{children}</div>
      </div>
      {!inRequests && !inProfile && (signedIn || inCommunity) && (
        <nav
          className="site-subnav"
          aria-label={inCommunity ? 'Community' : 'My Library'}
        >
          {views.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={activeView === id ? 'page' : undefined}
            >
              {label}
            </a>
          ))}
        </nav>
      )}
      {signedIn && inProfile && (
        <nav className="site-subnav" aria-label="Profile navigation">
          <a href="#profile" aria-current={activeView === 'profile' ? 'page' : undefined}>My Profile</a>
          <a href="#friends" aria-current={activeView === 'friends' ? 'page' : undefined}>Friends <NotificationCount count={incomingCount} /></a>
        </nav>
      )}
    </header>
  );
}
