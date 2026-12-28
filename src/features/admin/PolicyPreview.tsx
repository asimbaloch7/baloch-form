import { useState } from 'react';
import type { LegalDocuments } from '../../../supabase/functions/_shared/legal';

/** Render the exact plain-text documents that will be sent to the server. */
export function PolicyPreview({ documents }: { documents: LegalDocuments }) {
  const [language, setLanguage] = useState<'en' | 'ur'>('en');
  const urdu = language === 'ur';
  return <details className="policy-preview" open>
    <summary>Preview both languages</summary>
    <div className="policy-language" aria-label="Policy preview language">
      <button type="button" className={`button ${!urdu ? 'primary' : 'outline'}`} aria-pressed={!urdu} onClick={() => setLanguage('en')}>English</button>
      <button type="button" className={`button ${urdu ? 'primary' : 'outline'}`} aria-pressed={urdu} onClick={() => setLanguage('ur')}>اردو</button>
    </div>
    <div className="legal-review-grid" lang={language} dir={urdu ? 'rtl' : 'ltr'}>
      <article className="policy-preview-document">
        <h3>{urdu ? 'رازداری کا نوٹس' : 'Privacy notice'}</h3>
        <p className="policy-copy">{urdu ? documents.privacyUr : documents.privacyEn}</p>
      </article>
      <article className="policy-preview-document">
        <h3>{urdu ? 'قرعہ اندازی کے اصول' : 'Prize draw rules'}</h3>
        <p className="policy-copy">{urdu ? documents.rulesUr : documents.rulesEn}</p>
      </article>
    </div>
  </details>;
}
