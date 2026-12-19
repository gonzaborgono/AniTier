import { useCallback, useEffect, useRef, useState } from 'react';
import { readFriends } from '../api/social';

export function useFriends(setToast) {
  const [friends, setFriends] = useState(null);
  const [error, setError] = useState('');
  const lastIncoming = useRef(null);
  const requestState = useRef({ sequence: 0 });

  const refresh = useCallback(async () => {
    const state = requestState.current;
    const request = ++state.sequence;
    try {
      const rows = await readFriends();
      if (request !== state.sequence) return;
      const incoming = new Set(rows.filter((row) => row.relationship === 'incoming').map((row) => row.user_id));
      if (lastIncoming.current) {
        const count = [...incoming].filter((id) => !lastIncoming.current.has(id)).length;
        if (count) setToast({ message: `You have ${count} new friend ${count === 1 ? 'request' : 'requests'}.` });
      }
      lastIncoming.current = incoming;
      setFriends(rows);
      setError('');
    } catch {
      if (request === state.sequence) setError('Could not load your friends. Retrying automatically.');
    }
  }, [setToast]);

  useEffect(() => {
    const state = requestState.current;
    const initial = setTimeout(refresh, 0);
    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') refresh();
    }
    const timer = setInterval(refreshWhenVisible, 30000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      ++state.sequence;
      clearTimeout(initial);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [refresh]);

  return {
    friends, error, refresh,
    incomingCount: friends?.filter((row) => row.relationship === 'incoming').length ?? 0,
  };
}
