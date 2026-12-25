import nodemailer from 'nodemailer';

/**
 * How this server can reach a user's inbox.
 *
 * - `smtp`: a real provider is configured.
 * - `console`: development and tests without a provider; messages go to the server log.
 * - `none`: the offline desktop and Android builds. Their database lives on the
 *   device, so there is no remote account to protect and nothing to send.
 */
export type EmailDelivery = 'smtp' | 'console' | 'none';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export function emailDelivery(
  values: Record<string, string | undefined> = process.env,
): EmailDelivery {
  if (values.LIFEOS_EMBEDDED_DB === '1') return 'none';
  return values.SMTP_URL ? 'smtp' : 'console';
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function createTransport(url: string) {
  return nodemailer.createTransport({
    url,
    // Never fall back to sending codes over plain text. A mail catcher on this
    // machine is the only case that may skip TLS.
    requireTLS: !LOCAL_HOSTS.has(new URL(url).hostname),
    // The library defaults run to minutes, longer than a serverless function lives.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

export async function sendEmail(message: EmailMessage): Promise<void> {
  const delivery = emailDelivery();
  if (delivery === 'none') return;
  if (delivery === 'console') {
    console.info(`[email] To: ${message.to}\n[email] ${message.subject}\n${message.text}`);
    return;
  }
  const transport = createTransport(process.env.SMTP_URL!);
  try {
    await transport.sendMail({ from: process.env.EMAIL_FROM, ...message });
  } finally {
    transport.close();
  }
}
