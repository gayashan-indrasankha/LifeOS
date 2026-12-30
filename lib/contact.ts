const PRIVATE_REPORT_URL = 'https://github.com/gayashan-indrasankha/LifeOS/security/advisories/new';

/** Where people send privacy requests. Without an address, a private GitHub form is used. */
export function privacyContact(values: Record<string, string | undefined> = process.env) {
  const email = values.CONTACT_EMAIL?.trim();
  return email
    ? { label: email, href: `mailto:${email}` }
    : { label: 'the private contact form on GitHub', href: PRIVATE_REPORT_URL };
}
