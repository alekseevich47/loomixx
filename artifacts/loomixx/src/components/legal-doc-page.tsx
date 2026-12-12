import { Link } from 'wouter';
import { ArrowLeft } from 'lucide-react';

import { LEGAL, type LegalDoc } from '@/legal';

export function LegalDocPage({ doc }: { doc: LegalDoc }) {
  return (
    <main className="container-wide legal-doc">
      <section className="page-hero">
        <Link href="/" className="back-link">
          <ArrowLeft size={15} />На главную
        </Link>
        <h1>{doc.title}</h1>
        <p className="page-lead legal-doc__meta">
          {LEGAL.fullName} · ОГРНИП {LEGAL.ogrnip} · ИНН {LEGAL.inn}
          <br />
          Редакция от {doc.updated}
        </p>
      </section>
      <div className="legal-doc__body">
        {doc.sections.map((section) => (
          <section key={section.heading} className="legal-doc__section">
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 64)}>{paragraph}</p>
            ))}
          </section>
        ))}
      </div>
      <nav className="legal-doc__nav" aria-label="Юридические документы">
        <Link href="/privacy">Политика ПД</Link>
        <Link href="/consent">Согласие</Link>
        <Link href="/offer">Оферта</Link>
      </nav>
    </main>
  );
}
