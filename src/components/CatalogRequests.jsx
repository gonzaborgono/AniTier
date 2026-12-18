import { useEffect, useState } from 'react';
import { readCatalogRequests, submitCatalogRequest } from '../api/social';
import { normalizeMediaSource } from '../lib/mediaSource';

export default function CatalogRequests() {
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('');
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    readCatalogRequests().then(
      (rows) => { if (active) setRequests(rows); },
      () => { if (active) setError('Could not load your requests.'); },
    );
    return () => { active = false; };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    if (sending) return;
    const source = normalizeMediaSource(url);
    if (!source) {
      setError('Enter a direct MyAnimeList or AniList anime or manga URL.');
      return;
    }
    setSending(true);
    setError('');
    setFeedback('');
    try {
      await submitCatalogRequest(source, message.trim());
      setUrl('');
      setMessage('');
      setFeedback('Request sent.');
      setRequests(await readCatalogRequests());
    } catch (error) {
      setError(error.message || 'Could not send the request.');
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="catalog-requests">
      <h1>Requests</h1>
      <form className="panel request-form" onSubmit={handleSubmit}>
        <h2>Request a title</h2>
        <p className="muted">Send a link to a missing anime or manga. Use the main title page.</p>
        <label>MyAnimeList or AniList link
          <input type="url" required maxLength={500} placeholder="https://myanimelist.net/anime/..."
            value={url} onChange={(event) => setUrl(event.target.value)} />
        </label>
        <label>Message (optional)
          <textarea rows={4} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <button className="primary-button" disabled={sending} type="submit">{sending ? 'Sending…' : 'Send request'}</button>
      </form>
      {feedback && <p role="status">{feedback}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <h2>My requests</h2>
      {requests === null ? (!error && <p role="status">Loading requests…</p>) : requests.length === 0 ? (
        <p className="empty-state">No requests yet.</p>
      ) : <ul className="social-list">
        {requests.map((request) => (
          <li className="panel request-row" key={request.id}>
            <div><a href={request.source_url} target="_blank" rel="noopener noreferrer">{request.source_url}</a>
              {request.message && <p>{request.message}</p>}
              <small>{new Date(request.created_at).toLocaleDateString()}</small>
            </div>
            <span className="request-status">{request.status}</span>
          </li>
        ))}
      </ul>}
    </section>
  );
}
