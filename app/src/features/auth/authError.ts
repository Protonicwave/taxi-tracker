/** Turn an unknown thrown auth error into a short, friendly message. */
export function authErrorMessage(error: unknown): string {
  const code = authErrorCode(error);
  switch (code) {
    case 'auth/invalid-email':
      return 'That email address does not look right.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'The email or password is incorrect.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'No connection. Check your internet and try again.';
    case 'auth/popup-blocked':
      return 'The sign-in window was blocked. Allow pop-ups and try again.';
    default:
      return 'Could not sign in. Please try again.';
  }
}

/** Codes for pop-up flows the user cancelled themselves — not worth showing. */
export function isBenignAuthError(error: unknown): boolean {
  const code = authErrorCode(error);
  return code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
}

function authErrorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code: unknown = error.code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}
