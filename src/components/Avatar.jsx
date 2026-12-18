import { useState } from 'react';
import { avatarUrl } from '../api/social';

export default function Avatar({ profile, className = '' }) {
  const url = avatarUrl(profile?.avatar_path, profile?.avatar_version);
  const [failedUrl, setFailedUrl] = useState(null);
  return (
    <span className={`avatar ${className}`} aria-hidden="true">
      {url && failedUrl !== url ? (
        <img src={url} alt="" decoding="async" onError={() => setFailedUrl(url)} />
      ) : (profile?.username?.slice(0, 1).toUpperCase() || '?')}
    </span>
  );
}
