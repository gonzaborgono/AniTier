import { useRef, useState } from 'react';
import { supabase } from '../api/supabase';
import { changeAvatar, saveProfile } from '../api/social';
import Avatar from './Avatar';
import AvatarCropDialog from './AvatarCropDialog';
import DismissibleDialog from './DismissibleDialog';
import PasswordForm from './PasswordForm';
import { getAuthRedirectUrl } from '../lib/auth';

export default function ProfileSettings({ profile, user, onChange, onToast, onSignOut, onDeleteAccount }) {
  const [username, setUsername] = useState(profile.username);
  const [email, setEmail] = useState(user.email ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const inputRef = useRef(null);
  const passwordDialogRef = useRef(null);
  const [passwordOpen, setPasswordOpen] = useState(false);

  async function run(action, success) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
      onToast({ message: success });
    } catch (error) {
      setError(error.code === '23505' ? 'This username is already taken.' : error.message || 'Could not save your changes.');
    } finally {
      setBusy(false);
    }
  }

  function saveName(event) {
    event.preventDefault();
    run(async () => onChange(await saveProfile(user.id, { username: username.trim() })), 'Username updated.');
  }

  function saveEmail(event) {
    event.preventDefault();
    run(async () => {
      const { error } = await supabase.auth.updateUser({ email: email.trim() }, {
        emailRedirectTo: getAuthRedirectUrl(),
      });
      if (error) throw error;
    }, 'Check your current and new email inboxes to confirm the change.');
  }

  return (
    <section className="profile-settings panel">
      <h2>Profile settings</h2>
      <div className="avatar-settings">
        <Avatar profile={profile} className="avatar-large" />
        <button type="button" disabled={busy} onClick={() => inputRef.current?.click()}>Change avatar</button>
          <input ref={inputRef} hidden type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
            onChange={(event) => {
              const file = event.target.files[0];
              event.target.value = '';
              if (!file) return;
              setError('');
              if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
                setError('Choose a JPG, PNG or WebP image under 10 MB.');
                return;
              }
              setAvatarFile(file);
            }} />
      </div>
      {avatarFile && <AvatarCropDialog file={avatarFile}
        onClose={() => setAvatarFile(null)}
        onSave={async (blob) => {
          onChange(await changeAvatar(profile, blob));
          onToast({ message: 'Avatar updated.' });
        }} />}
      <form className="settings-form" onSubmit={saveName}>
        <label>Username<input required minLength={2} maxLength={32} value={username}
          onChange={(event) => setUsername(event.target.value)} /></label>
        <button type="submit" disabled={busy || username.trim() === profile.username}>Save username</button>
      </form>
      <form className="settings-form" onSubmit={saveEmail}>
        <label>Email<input type="email" required value={email} autoComplete="email"
          onChange={(event) => setEmail(event.target.value)} /></label>
        <button type="submit" disabled={busy || email.trim() === user.email}>Change email</button>
      </form>
      {user.new_email && <p className="muted" role="status">Email change pending. Confirm the links sent to both inboxes.</p>}
      <div className="settings-password">
        <button type="button" disabled={busy} onClick={() => {
          setPasswordOpen(true);
          passwordDialogRef.current?.showModal();
        }}>Change password</button>
      </div>
      <DismissibleDialog ref={passwordDialogRef} className="details-dialog auth-dialog"
        dismissible={false} aria-labelledby="change-password-title" onClose={() => setPasswordOpen(false)}>
        <h2 id="change-password-title">Change password</h2>
        {passwordOpen && <PasswordForm onCancel={() => passwordDialogRef.current?.close()}
          onSuccess={() => {
            passwordDialogRef.current?.close();
            onToast({ message: 'Password updated.' });
          }} />}
      </DismissibleDialog>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="profile-account-actions">
        <button type="button" disabled={busy} onClick={onSignOut}>Sign out</button>
        <button type="button" className="text-danger" disabled={busy} onClick={onDeleteAccount}>Delete account</button>
      </div>
    </section>
  );
}
