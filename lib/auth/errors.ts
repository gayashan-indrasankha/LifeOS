interface AuthError {
  status?: number;
  code?: string;
  message?: string;
}

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'The email or password is incorrect. Please try again.',
  INVALID_PASSWORD: 'That is not your current password.',
  PASSWORD_MISMATCH:
    'This email was registered earlier with a different password. Reset the password to continue.',
  INVALID_OTP: 'That code is not right. Check the latest email and try again.',
  INVALID_CODE: 'That code is not right. Check the latest email and try again.',
  OTP_EXPIRED: 'That code has expired. Send a new one.',
  OTP_HAS_EXPIRED: 'That code has expired. Send a new one.',
  TOO_MANY_ATTEMPTS: 'Too many wrong codes. Send a new one.',
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: 'Too many wrong codes. Send a new one.',
  INVALID_TWO_FACTOR_COOKIE: 'This sign-in took too long. Go back and log in again.',
};

/** Say what went wrong in words the person can act on, never the raw server text. */
export function authErrorMessage(error: AuthError | null | undefined, fallback: string) {
  if (error?.status === 429) return 'Too many attempts. Wait a few minutes and try again.';
  return (error?.code && MESSAGES[error.code]) || fallback;
}
