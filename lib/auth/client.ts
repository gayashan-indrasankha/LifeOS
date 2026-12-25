import { emailOTPClient, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  plugins: [emailOTPClient(), twoFactorClient()],
});

export const { signIn, signUp, signOut } = authClient;
