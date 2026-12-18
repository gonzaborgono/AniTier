import { useState } from 'react';
import { supabase } from '../api/supabase';
import { passwordError } from '../lib/auth';

export default function PasswordForm({ recovery = false, onSuccess, onCancel }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    if (password !== confirmation) {
      setError('The new passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const attributes = recovery ? { password } : { password, current_password: currentPassword };
      const { error } = await supabase.auth.updateUser(attributes);
      if (error) throw error;
      setCurrentPassword('');
      setPassword('');
      setConfirmation('');
      await onSuccess();
    } catch (error) {
      setError(passwordError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      {!recovery && <label>Current password
        <input type="password" name="current-password" autoComplete="current-password" required
          value={currentPassword} disabled={busy} onChange={(event) => setCurrentPassword(event.target.value)} />
      </label>}
      <label>New password
        <input type="password" name="new-password" autoComplete="new-password" minLength={8} required
          value={password} disabled={busy} onChange={(event) => setPassword(event.target.value)} />
      </label>
      <label>Confirm new password
        <input type="password" name="confirm-password" autoComplete="new-password" minLength={8} required
          value={confirmation} disabled={busy} onChange={(event) => setConfirmation(event.target.value)} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions password-actions">
        <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
      </div>
    </form>
  );
}
