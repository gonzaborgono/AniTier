export function getAuthRedirectUrl(recovery = false) {
  const url = new URL(window.location.pathname, window.location.origin);
  if (recovery) url.searchParams.set('recovery', '1');
  return url.href;
}

export function isRecoveryRedirect() {
  return new URLSearchParams(window.location.search).get('recovery') === '1' ||
    new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery';
}

export function passwordError(error) {
  switch (error.code) {
    case 'same_password':
      return 'Choose a different password.';
    case 'weak_password':
      return 'Choose a stronger password.';
    case 'invalid_credentials':
    case 'invalid_current_password':
      return 'Your current password is incorrect.';
    case 'reauthentication_needed':
      return 'Please sign in again before changing your password.';
    case 'over_request_rate_limit':
      return 'Too many attempts. Try again in a few minutes.';
    default:
      if (/current password|password is incorrect/i.test(error.message ?? '')) {
        return 'Check your current password.';
      }
      return 'Could not change your password. Please try again.';
  }
}
