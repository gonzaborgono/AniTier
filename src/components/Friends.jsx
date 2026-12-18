import { useEffect, useState } from 'react';
import { readFriends, respondFriendRequest, searchMembers, sendFriendRequest } from '../api/social';
import Avatar from './Avatar';

export default function Friends() {
  const [friends, setFriends] = useState(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    readFriends().then((rows) => { if (active) setFriends(rows); },
      () => { if (active) setError('Could not load your friends.'); });
    return () => { active = false; };
  }, []);

  async function handleSearch(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      setResults(await searchMembers(query.trim()));
    } catch {
      setError('Could not search for members.');
    } finally {
      setBusy(false);
    }
  }

  async function changeRelationship(action) {
    setBusy(true);
    setError('');
    try {
      await action();
      setFriends(await readFriends());
    } catch (error) {
      setError(error.message || 'Could not update friendship.');
    } finally {
      setBusy(false);
    }
  }

  const relationships = new Map(friends?.map((friend) => [friend.user_id, friend.relationship]));
  const groups = [
    ['Friends', 'friend'],
    ['Received requests', 'incoming'],
    ['Sent requests', 'outgoing'],
  ];

  function actions(member) {
    const id = member.user_id;
    const relationship = relationships.get(id);
    if (relationship === 'incoming') return <>
      <button disabled={busy} type="button" onClick={() => changeRelationship(() => respondFriendRequest(id, true))}>Accept</button>
      <button disabled={busy} type="button" onClick={() => changeRelationship(() => respondFriendRequest(id, false))}>Decline</button>
    </>;
    if (relationship) return <>
      <span className="muted">{relationship === 'friend' ? 'Friends' : 'Pending'}</span>
      <button disabled={busy} type="button" onClick={() => changeRelationship(() => respondFriendRequest(id, false))}>
        {relationship === 'friend' ? 'Remove' : 'Cancel'}
      </button>
    </>;
    return <button disabled={busy || friends === null} className="primary-button" type="button"
      onClick={() => changeRelationship(() => sendFriendRequest(id))}>Add friend</button>;
  }

  function rows(members) {
    return <ul className="social-list">{members.map((member) => (
      <li key={member.user_id} className="panel member-row">
        <a className="member-link" href={`#member/${member.user_id}`}>
          <Avatar profile={member} /><strong>{member.username}</strong>
        </a>
        <div className="member-actions">{actions(member)}</div>
      </li>
    ))}</ul>;
  }

  return (
    <section className="friends-page">
      <h1>Friends</h1>
      <form className="member-search" onSubmit={handleSearch}>
        <input aria-label="Search by username" placeholder="Search by username…" value={query}
          onChange={(event) => setQuery(event.target.value)} required minLength={2} maxLength={32} />
        <button type="submit" disabled={busy || query.trim().length < 2}>Search</button>
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}
      {results !== null && <section><h2>Search results</h2>
        {results.length ? rows(results) : <p className="muted">No matching users.</p>}
      </section>}
      {friends === null ? (!error && <p role="status">Loading friends…</p>) : groups.map(([label, relationship]) => {
        const members = friends.filter((member) => member.relationship === relationship);
        return <section key={relationship}><h2>{label} ({members.length})</h2>
          {members.length ? rows(members) : <p className="muted">Nothing here yet.</p>}
        </section>;
      })}
    </section>
  );
}
