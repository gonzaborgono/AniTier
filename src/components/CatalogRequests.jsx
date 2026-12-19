import { useEffect, useState } from 'react';
import { readCatalogRequests, submitCatalogRequest } from '../api/social';
import { normalizeMediaSource } from '../lib/mediaSource';
import { categoryLabels } from '../lib/entryLabels';

const emptyRequest = { url: '', title: '', category: '', alternativeTitles: '', year: '', img: '', message: '' };

export default function CatalogRequests() {
  const [form, setForm] = useState(emptyRequest);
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

  function changeField(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (sending) return;
    const source = normalizeMediaSource(form.url);
    if (!source) {
      setError('Enter a direct MyAnimeList or AniList anime or manga URL.');
      return;
    }
    const sourceCategory = new URL(source).pathname.split('/')[1];
    if (form.category && (form.category === 'anime') !== (sourceCategory === 'anime')) {
      setError('Choose a category that matches the source link.');
      return;
    }
    const alternativeTitles = form.alternativeTitles.split(/\r?\n/).map((title) => title.trim()).filter(Boolean);
    if (alternativeTitles.length > 20 || alternativeTitles.some((title) => title.length > 300)) {
      setError('Enter at most 20 alternative titles, with up to 300 characters each.');
      return;
    }
    const img = form.img.trim();
    if (img) {
      try {
        const cover = new URL(img);
        if (cover.protocol !== 'https:' || cover.username || cover.password) throw new Error();
      } catch {
        setError('Enter a valid HTTPS link to the cover image.');
        return;
      }
    }
    setSending(true);
    setError('');
    setFeedback('');
    try {
      await submitCatalogRequest({
        url: source, title: form.title.trim() || null, alternativeTitles,
        year: form.year ? Number(form.year) : null, img: img || null, message: form.message.trim(),
        category: form.category || null,
      });
      setForm(emptyRequest);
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
        <p className="muted">Send a link to a missing anime or manga using its main title page. If you want to help expand the catalog, feel free to fill in the optional fields too! :)</p>
        <label>MyAnimeList or AniList link
          <input type="url" name="url" required maxLength={500} placeholder="https://myanimelist.net/anime/..."
            value={form.url} onChange={changeField} />
        </label>
        <label>Category (optional)
          <select name="category" value={form.category} onChange={changeField}>
            <option value="">Infer from source link</option>
            {Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <div className="request-title-year">
          <label>Title (optional)
            <input name="title" maxLength={300} value={form.title} onChange={changeField} />
          </label>
          <label>Year (optional)
            <input type="number" name="year" min={1800} max={2100} step={1} value={form.year} onChange={changeField} />
          </label>
        </div>
        <label>Alternative titles (optional, one per line)
          <textarea name="alternativeTitles" rows={3} maxLength={6020} value={form.alternativeTitles} onChange={changeField} />
        </label>
        <label>Cover image URL (optional)
          <input type="url" name="img" maxLength={2000} placeholder="Direct HTTPS link to the cover image"
            value={form.img} onChange={changeField} />
        </label>
        <label>Message (optional)
          <textarea name="message" rows={3} maxLength={1000} value={form.message} onChange={changeField} />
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
            <div>
              {request.title && <h3>{request.title}</h3>}
              <a href={request.source_url} target="_blank" rel="noopener noreferrer">{request.source_url}</a>
              <p className="request-metadata">{categoryLabels[request.category]}{request.year && ` · ${request.year}`}</p>
              {request.alternative_titles.length > 0 && <p className="request-metadata">{request.alternative_titles.join(' · ')}</p>}
              {request.img && <p><a href={request.img} target="_blank" rel="noopener noreferrer">Cover image ↗</a></p>}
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
