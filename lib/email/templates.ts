import type { EmailMessage } from './delivery';

export type CodePurpose = 'verify-email' | 'reset-password' | 'change-email' | 'sign-in';

/** Shown in the message, so it has to match the lifetime configured in auth. */
export const CODE_LIFETIME_MINUTES = 10;

const CODE_COPY: Record<CodePurpose, { subject: string; heading: string; intro: string }> = {
  'verify-email': {
    subject: 'Verify your email for LifeOS',
    heading: 'Verify your email',
    intro: 'Enter this code in LifeOS to finish setting up your account.',
  },
  'reset-password': {
    subject: 'Reset your LifeOS password',
    heading: 'Reset your password',
    intro: 'Enter this code in LifeOS to choose a new password.',
  },
  'change-email': {
    subject: 'Confirm your new LifeOS email',
    heading: 'Confirm your new email',
    intro: 'Enter this code in LifeOS to start using this address for your account.',
  },
  'sign-in': {
    subject: 'Your LifeOS sign-in code',
    heading: 'Finish signing in',
    intro: 'Enter this code in LifeOS to finish signing in.',
  },
};

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// Inline styles and a table-free layout: mail clients drop <style> and scripts.
function layout(heading: string, body: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(heading)}</title></head><body style="margin:0;padding:32px 16px;background:#f6f8fd;color:#07112d;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.55"><div style="max-width:440px;margin:0 auto;padding:32px;background:#ffffff;border:1px solid #e1e7f1;border-radius:14px"><p style="margin:0 0 24px;font-weight:700;color:#1043d6">LifeOS</p><h1 style="margin:0 0 12px;font-size:22px;line-height:1.3">${escapeHtml(heading)}</h1>${body}</div></body></html>`;
}

function paragraph(text: string, muted = false) {
  return `<p style="margin:0 0 16px;font-size:${muted ? 13 : 15}px;color:${muted ? '#647087' : '#07112d'}">${escapeHtml(text)}</p>`;
}

export function codeEmail(to: string, purpose: CodePurpose, code: string): EmailMessage {
  const { subject, heading, intro } = CODE_COPY[purpose];
  const expiry = `The code expires in ${CODE_LIFETIME_MINUTES} minutes and works once.`;
  const warning =
    purpose === 'sign-in'
      ? 'If this was not you, someone knows your password. Change it in Settings.'
      : 'If you did not ask for this, you can ignore this email. Never share the code.';
  return {
    to,
    subject,
    text: `${heading}\n\n${intro}\n\n${code}\n\n${expiry}\n${warning}\n`,
    html: layout(
      heading,
      `${paragraph(intro)}<p style="margin:0 0 16px;padding:16px;border-radius:10px;background:#eef3ff;text-align:center;font-size:30px;font-weight:700;letter-spacing:8px">${escapeHtml(code)}</p>${paragraph(expiry)}${paragraph(warning, true)}`,
    ),
  };
}

function noticeEmail(to: string, heading: string, lines: string[]): EmailMessage {
  return {
    to,
    subject: heading,
    text: `${heading}\n\n${lines.join('\n\n')}\n`,
    html: layout(heading, lines.map((line) => paragraph(line)).join('')),
  };
}

export function passwordChangedEmail(to: string): EmailMessage {
  return noticeEmail(to, 'Your LifeOS password was changed', [
    'The password for your LifeOS account was just changed, and other devices were signed out.',
    'If this was not you, use "Forgot password?" on the sign-in page to take your account back.',
  ]);
}

/** Goes to the previous address, the only one a hijacked session cannot read. */
export function emailChangedEmail(to: string): EmailMessage {
  return noticeEmail(to, 'Your LifeOS email was changed', [
    'Your LifeOS account now uses a different email address, so this one no longer signs in.',
    'If this was not you, contact the person who runs this LifeOS server right away.',
  ]);
}

/** Sent instead of telling the person at the form that the address is taken. */
export function existingAccountEmail(to: string): EmailMessage {
  return noticeEmail(to, 'You already have a LifeOS account', [
    'Someone tried to create a LifeOS account with this email, but one already exists.',
    'If it was you, sign in instead, or use "Forgot password?" on the sign-in page. If it was not you, nothing has changed and you can ignore this email.',
  ]);
}
