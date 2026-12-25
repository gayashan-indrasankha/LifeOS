import { afterEach, describe, expect, it, vi } from 'vitest';
import { emailDelivery, sendEmail } from '@/lib/email/delivery';
import { codeEmail, existingAccountEmail, passwordChangedEmail } from '@/lib/email/templates';

const transport = vi.hoisted(() => ({
  options: undefined as Record<string, unknown> | undefined,
  sendMail: vi.fn(),
  close: vi.fn(),
}));
vi.mock('nodemailer', () => ({
  default: {
    createTransport: (options: Record<string, unknown>) => {
      transport.options = options;
      return transport;
    },
  },
}));

const message = { to: 'a@example.test', subject: 'Hi', text: 'Hi', html: '<p>Hi</p>' };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  transport.sendMail.mockReset();
  transport.close.mockReset();
});

describe('email delivery', () => {
  it('chooses how to reach the inbox', () => {
    expect(emailDelivery({ SMTP_URL: 'smtps://mail.test' })).toBe('smtp');
    expect(emailDelivery({})).toBe('console');
    expect(emailDelivery({ LIFEOS_EMBEDDED_DB: '1', SMTP_URL: 'smtps://mail.test' })).toBe('none');
  });

  it('refuses plain text to a remote provider, but allows a local mail catcher', async () => {
    vi.stubEnv('LIFEOS_EMBEDDED_DB', '');
    vi.stubEnv('EMAIL_FROM', 'LifeOS <no-reply@example.test>');
    vi.stubEnv('SMTP_URL', 'smtp://mail.example.test:587');
    await sendEmail(message);
    expect(transport.options).toMatchObject({ requireTLS: true });
    expect(transport.sendMail).toHaveBeenCalledWith({
      from: 'LifeOS <no-reply@example.test>',
      ...message,
    });

    vi.stubEnv('SMTP_URL', 'smtp://localhost:1025');
    await sendEmail(message);
    expect(transport.options).toMatchObject({ requireTLS: false });
  });

  it('closes the connection when the provider fails', async () => {
    vi.stubEnv('LIFEOS_EMBEDDED_DB', '');
    vi.stubEnv('SMTP_URL', 'smtps://mail.example.test');
    transport.sendMail.mockRejectedValue(new Error('refused'));
    await expect(sendEmail(message)).rejects.toThrow('refused');
    expect(transport.close).toHaveBeenCalledOnce();
  });

  it('prints the message during development', async () => {
    vi.stubEnv('LIFEOS_EMBEDDED_DB', '');
    vi.stubEnv('SMTP_URL', '');
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    await sendEmail(message);
    expect(info.mock.calls[0][0]).toContain('a@example.test');
  });
});

describe('email content', () => {
  it('puts the code alone on a line of the text version and in the page', () => {
    const email = codeEmail('a@example.test', 'verify-email', '012345');
    expect(email.text).toMatch(/^012345$/m);
    expect(email.text).toContain('10 minutes');
    expect(email.html).toContain('012345');
  });

  it('warns about a known password only when a sign-in code is sent', () => {
    expect(codeEmail('a@example.test', 'sign-in', '1').text).toContain('knows your password');
    expect(codeEmail('a@example.test', 'reset-password', '1').text).not.toContain(
      'knows your password',
    );
  });

  it('escapes text in the page version', () => {
    expect(passwordChangedEmail('a@example.test').html).toContain('&quot;Forgot password?&quot;');
    expect(existingAccountEmail('a@example.test').subject).toBe(
      'You already have a LifeOS account',
    );
  });
});
