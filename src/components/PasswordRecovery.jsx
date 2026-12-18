import PasswordForm from './PasswordForm';

export default function PasswordRecovery({ session, onSuccess, onCancel }) {
  return (
    <main className="site-main signed-out">
      <section className="panel recovery-panel">
        <h1>Reset password</h1>
        {session ? <>
          <p className="muted">Choose a new password for your AniTier account.</p>
          <PasswordForm recovery onSuccess={onSuccess} onCancel={onCancel} />
        </> : <>
          <p role="alert">This reset link is invalid or expired. Request a new one from the log-in form.</p>
          <button className="primary-button" type="button" onClick={onCancel}>Back to AniTier</button>
        </>}
      </section>
    </main>
  );
}
