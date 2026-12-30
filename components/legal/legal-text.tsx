import type { ReactNode } from 'react';
import { privacyContact } from '@/lib/contact';

export function LegalHeading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <div className="max-w-prose text-pretty leading-7 text-muted-foreground">{children}</div>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 space-y-3">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="max-w-prose space-y-3 leading-7 [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
        {children}
      </div>
    </section>
  );
}

export function ContactLink() {
  const contact = privacyContact();
  return (
    <a href={contact.href} className="font-medium text-primary underline underline-offset-4">
      {contact.label}
    </a>
  );
}
