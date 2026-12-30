import { describe, expect, it } from 'vitest';
import { privacyContact } from '@/lib/contact';

describe('privacy contact', () => {
  it('shows the configured address', () => {
    expect(privacyContact({ CONTACT_EMAIL: ' help@example.test ' })).toEqual({
      label: 'help@example.test',
      href: 'mailto:help@example.test',
    });
  });

  it.each([undefined, '', ' '])('falls back to the private form for %j', (CONTACT_EMAIL) => {
    expect(privacyContact({ CONTACT_EMAIL }).href).toMatch(/^https:\/\/github\.com\/.*advisories/);
  });
});
