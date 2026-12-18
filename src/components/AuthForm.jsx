import { useState } from 'react';

import { supabase } from '../api/supabase.js';
import { getAuthRedirectUrl } from '../lib/auth.js';

const confirmationSent =
  'Check your inbox for a confirmation link, then log in.';

async function isUsernameAvailable(username) {
  const { data, error } = await supabase.rpc('is_username_available', {
    requested_username: username,
  });
  if (error) throw error;
  return data;
}

function getAuthError(error, registering) {
  switch (error.code) {
    case 'invalid_credentials':
      return 'Check your email and password.';
    case 'signup_disabled':
      return 'Account registration is currently disabled.';
    case 'email_address_not_authorized':
      return 'Confirmation emails are unavailable for this address.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Try again in a few minutes.';
    case 'weak_password':
      return 'Choose a stronger password and try again.';
    default:
      return registering
        ? 'Could not create your account. Please try again.'
        : 'Could not log in. Please try again.';
  }
}

export default function AuthForm() {
  const [registering, setRegistering] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmationMessage, setConfirmationMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  function switchMode() {
    setRegistering(!registering && !recovering && !confirmationMessage);
    setRecovering(false);
    setPassword('');
    setErrorMessage('');
    setConfirmationMessage('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const name = username.trim();
    if (registering && name.length < 2) {
      setErrorMessage('Enter a username with at least two characters.');
      return;
    }

    setErrorMessage('');
    setSubmitting(true);

    try {
      if (recovering) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: getAuthRedirectUrl(true),
        });
        if (error) throw error;
        setConfirmationMessage('If an account exists for this email, you will receive a password reset link.');
        return;
      }
      const credentials = { email: email.trim(), password };
      if (registering) {
        if (!(await isUsernameAvailable(name))) {
          setErrorMessage('That username is unavailable. Choose another one.');
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          ...credentials,
          options: {
            data: { username: name },
            emailRedirectTo: getAuthRedirectUrl(),
          },
        });
        if (error) throw error;
        if (!data.session) {
          setPassword('');
          setConfirmationMessage(confirmationSent);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword(credentials);
        if (error) throw error;
      }
    } catch (error) {
      if (error.code === 'email_not_confirmed') {
        setPassword('');
        setConfirmationMessage('Confirm your email before logging in.');
      } else {
        setErrorMessage(recovering
          ? error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit'
            ? getAuthError(error, false)
            : 'Could not send the reset email. Please try again.'
          : getAuthError(error, registering));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function resendConfirmation() {
    if (submitting) return;
    setErrorMessage('');
    setSubmitting(true);

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: getAuthRedirectUrl() },
      });
      if (error) throw error;
      setConfirmationMessage(confirmationSent);
    } catch (error) {
      setErrorMessage(
        error.code === 'email_address_not_authorized' ||
          error.code === 'over_email_send_rate_limit' ||
          error.code === 'over_request_rate_limit'
          ? getAuthError(error, false)
          : 'Could not resend confirmation. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <h2 id="auth-title">{recovering ? 'Reset password' : registering ? 'Create account' : 'Log in'}</h2>
      {confirmationMessage ? (
        <div className="auth-form">
          <p role="status">{confirmationMessage}</p>
          {errorMessage && (
            <p className="form-error" role="alert">{errorMessage}</p>
          )}
          {!recovering && <button type="button" disabled={submitting} onClick={resendConfirmation}>
            {submitting ? 'Sending…' : 'Resend confirmation'}
          </button>}
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          {registering && (
            <label>
              Username
              <input
                type="text"
                name="username"
                autoComplete="nickname"
                minLength={2}
                maxLength={32}
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              name="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {!recovering && <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete={registering ? 'new-password' : 'current-password'}
              minLength={registering ? 8 : undefined}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>}
          {errorMessage && (
            <p className="form-error" role="alert">
              {errorMessage}
            </p>
          )}
          <button type="submit" className="primary-button" disabled={submitting}>
            {submitting ? 'Please wait…' : recovering ? 'Send reset link' : registering ? 'Sign up' : 'Log in'}
          </button>
        </form>
      )}
      {!registering && !recovering && !confirmationMessage && (
        <button type="button" className="auth-switch" disabled={submitting}
          onClick={() => { setRecovering(true); setPassword(''); setErrorMessage(''); }}>
          Forgot password?
        </button>
      )}
      <button
        type="button"
        className="auth-switch"
        disabled={submitting}
        onClick={switchMode}
      >
        {recovering || registering || confirmationMessage ? 'Back to log in' : 'Create an account'}
      </button>
    </>
  );
}
